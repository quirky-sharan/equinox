"""Talks to the language models. Spreads work over several models because free quotas are per model."""
import json
import logging
import time
from dataclasses import dataclass
from typing import TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from ..config import settings

log = logging.getLogger("pulse.llm")
T = TypeVar("T", bound=BaseModel)
_GROQ = "https://api.groq.com/openai/v1"
_MAX_WAIT = 6  # seconds we are willing to pause for a per-minute limit before trying the next model


class ModelsUnavailable(Exception):
    """Every model failed or is out of quota."""


@dataclass(frozen=True)
class Model:
    url: str
    key: str
    name: str
    strict: bool  # supports guaranteed-schema output


def _chain(quality: bool) -> list[Model]:
    # Qwen asks the most natural questions; the large model is saved for the summaries.
    big, small = (Model(_GROQ, settings.GROQ_API_KEY, f"openai/gpt-oss-{size}", True) for size in ("120b", "20b"))
    qwen = Model(_GROQ, settings.GROQ_API_KEY, "qwen/qwen3.8-27b", False)
    chain = [m for m in ([big, qwen, small] if quality else [qwen, small, big]) if m.key]
    if settings.FALLBACK_LLM_URL and settings.FALLBACK_LLM_KEY and settings.FALLBACK_LLM_MODEL:
        chain.append(Model(settings.FALLBACK_LLM_URL.rstrip("/"), settings.FALLBACK_LLM_KEY,
                           settings.FALLBACK_LLM_MODEL, False))
    return chain


def _strict_schema(schema: dict) -> dict:
    """Strict mode wants every property required and no extras, and rejects length/range keywords."""
    def walk(node):
        if isinstance(node, list):
            return [walk(item) for item in node]
        if not isinstance(node, dict):
            return node
        out = {k: walk(v) for k, v in node.items()
               if k not in {"title", "default", "maxLength", "minLength", "maxItems", "minItems", "minimum", "maximum"}
               or isinstance(v, dict)}
        if out.get("type") == "object":
            out["additionalProperties"] = False
            out["required"] = list(out.get("properties", {}))
        return out
    return walk(schema)


def _request(model: Model, messages: list[dict], schema: dict, max_tokens: int) -> httpx.Response:
    body = {"model": model.name, "messages": messages, "temperature": 0.3, "max_completion_tokens": max_tokens}
    if model.strict:
        body["reasoning_effort"] = "low"
        body["response_format"] = {
            "type": "json_schema", "json_schema": {"name": "reply", "strict": True, "schema": schema}}
    else:
        if "qwen" in model.name:
            body["reasoning_effort"] = "none"
        body["response_format"] = {"type": "json_object"}
        body["messages"] = [*messages, {
            "role": "system", "content": "Answer with one JSON object matching this JSON Schema:\n" + json.dumps(schema)}]
    return httpx.post(f"{model.url}/chat/completions", json=body, timeout=30,
                      headers={"Authorization": f"Bearer {model.key}"})


def _code(response: httpx.Response) -> str:
    try:
        return str(response.json()["error"]["code"])
    except (ValueError, KeyError, TypeError):
        return ""


def ask(messages: list[dict], shape: type[T], *, quality: bool = False, max_tokens: int = 900) -> T:
    schema = _strict_schema(shape.model_json_schema())
    for model in _chain(quality):
        for attempt in range(2):
            try:
                response = _request(model, messages, schema, max_tokens)
                if response.status_code == 429 and attempt == 0:
                    wait = float(response.headers.get("retry-after") or 60)
                    if wait <= _MAX_WAIT:
                        time.sleep(wait)
                        continue
                response.raise_for_status()
                return shape.model_validate_json(response.json()["choices"][0]["message"]["content"])
            except httpx.HTTPStatusError as error:
                # Never log the prompt: it contains health information.
                log.warning("model %s returned %s %s", model.name, error.response.status_code, _code(error.response))
                if error.response.status_code < 500 and error.response.status_code != 400:
                    break
            except (httpx.HTTPError, ValidationError, KeyError, TypeError, ValueError) as error:
                log.warning("model %s failed: %s", model.name, type(error).__name__)
    raise ModelsUnavailable
