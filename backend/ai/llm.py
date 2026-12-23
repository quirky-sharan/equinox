"""Talks to the language models.

Free quotas are per model, so work is spread over several models from more than one company. If one is busy, broken
or slow the next one answers, and a model that just failed goes to the back of the queue for a while.
"""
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
_CLOUDFLARE = "https://api.cloudflare.com/client/v4/accounts/{}/ai/v1"
_MAX_WAIT = 6  # seconds we are willing to pause for a per-minute limit before trying the next model
_BUDGET = 50   # seconds for the whole chain: the server stops a request after 60
_resting: dict[tuple[str, str], float] = {}  # models that recently failed, and until when to avoid them


class ModelsUnavailable(Exception):
    """Every model failed or is out of quota."""


@dataclass(frozen=True)
class Model:
    url: str
    key: str
    name: str
    strict: bool  # supports guaranteed-schema output


def _chain(quality: bool) -> list[Model]:
    def groq(name: str, strict: bool = True) -> Model:
        return Model(_GROQ, settings.GROQ_API_KEY, name, strict)

    # Qwen asks the most natural questions; the large model is saved for the summaries.
    big, small, qwen = groq("openai/gpt-oss-120b"), groq("openai/gpt-oss-20b"), groq("qwen/qwen3.8-27b", False)
    chain = [m for m in ([big, qwen, small] if quality else [qwen, small, big]) if m.key]
    if settings.CLOUDFLARE_ACCOUNT_ID and settings.CLOUDFLARE_API_TOKEN:
        url = _CLOUDFLARE.format(settings.CLOUDFLARE_ACCOUNT_ID)
        chain += [Model(url, settings.CLOUDFLARE_API_TOKEN, name, False) for name in (
            "@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/mistralai/mistral-small-3.1-24b-instruct")]
    if settings.FALLBACK_LLM_URL and settings.FALLBACK_LLM_KEY:
        chain += [Model(settings.FALLBACK_LLM_URL.rstrip("/"), settings.FALLBACK_LLM_KEY, name.strip(), False)
                  for name in settings.FALLBACK_LLM_MODEL.split(",") if name.strip()]
    # Resting models stay in the list, last, so there is always something left to try.
    now = time.monotonic()
    return sorted(chain, key=lambda m: _resting.get((m.url, m.name), 0) > now)


def _rest(model: Model, seconds: float) -> None:
    _resting[(model.url, model.name)] = time.monotonic() + min(seconds, 3600)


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


def _request(model: Model, messages: list[dict], schema: dict, max_tokens: int, timeout: float, plain: bool) -> httpx.Response:
    # Groq is phasing out max_tokens; other providers only know that name.
    limit = "max_completion_tokens" if model.url == _GROQ else "max_tokens"
    body = {"model": model.name, "messages": messages, "temperature": 0.3, limit: max_tokens}
    if model.strict:
        body["reasoning_effort"] = "low"
        body["response_format"] = {
            "type": "json_schema", "json_schema": {"name": "reply", "strict": True, "schema": schema}}
    else:
        if model.url == _GROQ:
            body["reasoning_effort"] = "none"
        if not plain:
            body["response_format"] = {"type": "json_object"}
        body["messages"] = [*messages, {
            "role": "system", "content": "Answer with one JSON object matching this JSON Schema, and nothing else:\n" + json.dumps(schema)}]
    return httpx.post(f"{model.url}/chat/completions", json=body, timeout=timeout,
                      headers={"Authorization": f"Bearer {model.key}"})


def _read(response: httpx.Response, shape: type[T]) -> T:
    content = response.json()["choices"][0]["message"]["content"]
    if isinstance(content, dict):
        return shape.model_validate(content)
    # Some models wrap the object in a code fence or a sentence.
    return shape.model_validate_json(content[content.index("{"):content.rindex("}") + 1])


def _code(response: httpx.Response) -> str:
    try:
        return str(response.json()["error"]["code"])
    except (ValueError, KeyError, TypeError):
        return ""


def _seconds(value: str | None) -> float:
    try:
        return max(0.0, float(value))
    except (TypeError, ValueError):
        return 60.0


def ask(messages: list[dict], shape: type[T], *, quality: bool = False, max_tokens: int = 900) -> T:
    schema = _strict_schema(shape.model_json_schema())
    deadline = time.monotonic() + _BUDGET
    for model in _chain(quality):
        for attempt in range(2):
            left = deadline - time.monotonic()
            if left < 3:
                raise ModelsUnavailable
            try:
                response = _request(model, messages, schema, max_tokens, min(25, left), plain=attempt > 0)
                if response.status_code == 429:
                    wait = _seconds(response.headers.get("retry-after"))
                    if attempt == 0 and wait <= _MAX_WAIT:
                        time.sleep(wait)
                        continue
                    _rest(model, wait)
                response.raise_for_status()
                return _read(response, shape)
            except httpx.HTTPStatusError as error:
                status = error.response.status_code
                # Never log the prompt: it contains health information.
                log.warning("model %s returned %s %s", model.name, status, _code(error.response))
                if status in (401, 403, 404):  # wrong key or retired model: retrying soon is pointless
                    _rest(model, 600)
                if status < 500 and status != 400:
                    break
            except httpx.TimeoutException:
                log.warning("model %s timed out", model.name)
                _rest(model, 120)
                break  # a second wait would use up the time the next model needs
            except (httpx.HTTPError, ValidationError, KeyError, IndexError, TypeError, ValueError, AttributeError) as error:
                log.warning("model %s failed: %s", model.name, type(error).__name__)
    raise ModelsUnavailable
