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
_OPENROUTER = "https://openrouter.ai/api/v1"
_VERCEL = "https://ai-gateway.vercel.sh/v1"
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
    extra: tuple = ()  # provider-specific request fields, as (name, value) pairs


def _chain(quality: bool) -> list[Model]:
    """Who to ask, in order. Free daily quotas (December 2026) shape it, so 100+ checks fit in a day:

    - Groq: 100 requests a day per model. Its large model is kept for summaries, so it comes late for questions.
    - Cloudflare: 10,000 "neurons" a day. A question costs about 14 on Gemma 4 (roughly 700 a day) but 60 to 110 on
      the larger models, so Gemma carries the interview. Summaries cost about 160 on GPT-OSS 120B.
    - Vercel AI Gateway: $5 of credit a month, about 50 more checks a day if it covers these models (unconfirmed).
    - OpenRouter: about 50 requests a day.
    """
    def groq(name: str, strict: bool = True) -> Model:
        return Model(_GROQ, settings.GROQ_API_KEY, name, strict)

    def cloudflare(name: str, *extra: tuple) -> Model:
        return Model(_CLOUDFLARE.format(settings.CLOUDFLARE_ACCOUNT_ID), settings.CLOUDFLARE_API_TOKEN, name, False, extra)

    def vercel(name: str, *extra: tuple) -> Model:
        # Only providers that promise not to train on prompts; the gateway refuses the request otherwise.
        return Model(_VERCEL, settings.AI_GATEWAY_API_KEY, name, False,
                     (("providerOptions", {"gateway": {"disallowPromptTraining": True}}), *extra))

    low = ("reasoning_effort", "low")  # GPT-OSS otherwise spends most of its answer, and our quota, on thinking
    no_thinking = ("chat_template_kwargs", {"enable_thinking": False})
    big, small, qwen = groq("openai/gpt-oss-120b"), groq("openai/gpt-oss-20b"), groq("qwen/qwen3.8-27b", False)
    if quality:
        chain = [big, vercel("openai/gpt-oss-120b", low), cloudflare("@cf/openai/gpt-oss-120b", low), qwen, small,
                 cloudflare("@cf/openai/gpt-oss-20b", low), cloudflare("@cf/mistralai/mistral-small-3.1-24b-instruct"),
                 vercel("mistral/mistral-small")]
    else:
        # Qwen and Gemma ask the most natural questions, in many languages.
        chain = [qwen, cloudflare("@cf/google/gemma-4-26b-a4b-it", no_thinking), vercel("google/gemma-4-26b-a4b-it"),
                 small, vercel("openai/gpt-oss-120b", low), cloudflare("@cf/openai/gpt-oss-20b", low), big,
                 cloudflare("@cf/mistralai/mistral-small-3.1-24b-instruct")]
    has_cloudflare = settings.CLOUDFLARE_ACCOUNT_ID and settings.CLOUDFLARE_API_TOKEN
    chain = [m for m in chain if m.key and (has_cloudflare or "cloudflare" not in m.url)]
    if settings.OPENROUTER_API_KEY:
        # Free models only (a paid one would bill the account), and only providers that neither keep nor train on
        # prompts: OpenRouter refuses the request rather than send it anywhere else.
        chain += [Model(_OPENROUTER, settings.OPENROUTER_API_KEY, name.strip(), False,
                        (("provider", {"data_collection": "deny"}),))
                  for name in settings.OPENROUTER_MODELS.split(",")
                  if name.strip() == "openrouter/free" or name.strip().endswith(":free")]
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


def _request(model: Model, messages: list[dict], schema: dict, max_tokens: int, timeout: float, plain: bool,
             temperature: float) -> httpx.Response:
    # Groq is phasing out max_tokens; other providers only know that name.
    limit = "max_completion_tokens" if model.url == _GROQ else "max_tokens"
    body = {"model": model.name, "messages": messages, "temperature": temperature, limit: max_tokens, **dict(model.extra)}
    if model.strict:
        body["reasoning_effort"] = "low"
        body["response_format"] = {
            "type": "json_schema", "json_schema": {"name": "reply", "strict": True, "schema": schema}}
    else:
        if model.url == _GROQ:
            body["reasoning_effort"] = "none"
        if model.url == _OPENROUTER:
            body["reasoning"] = {"effort": "low"}  # free models otherwise think until they run out of room
            body[limit] = max_tokens * 2
        if not plain:
            body["response_format"] = {"type": "json_object"}
        # Joined to the first system message: some models refuse a system message anywhere but first.
        rule = "\n\nAnswer with one JSON object matching this JSON Schema, and nothing else:\n" + json.dumps(schema)
        first = next((i for i, m in enumerate(messages) if m["role"] == "system"), None)
        body["messages"] = ([{**m, "content": m["content"] + rule} if i == first else m for i, m in enumerate(messages)]
                            if first is not None else [{"role": "system", "content": rule.strip()}, *messages])
    return httpx.post(f"{model.url}/chat/completions", json=body, timeout=timeout,
                      headers={"Authorization": f"Bearer {model.key}"})


def _read(response: httpx.Response, shape: type[T]) -> T:
    content = response.json()["choices"][0]["message"]["content"]
    if not isinstance(content, dict):
        # Some models wrap the object in a code fence or a sentence.
        content = json.loads(content[content.index("{"):content.rindex("}") + 1])
    return shape.model_validate(_tidy(content, shape))


def _tidy(data, shape: type[BaseModel]):
    """Mend small slips weaker models make, like ["Hindi"] where a single string belongs."""
    if not isinstance(data, dict):
        return data
    for name, field in shape.model_fields.items():
        value = data.get(name)
        if field.annotation is str and isinstance(value, list) and all(isinstance(v, str) for v in value):
            data[name] = ", ".join(value)
        elif isinstance(field.annotation, type) and issubclass(field.annotation, BaseModel):
            data[name] = _tidy(value, field.annotation)
    return data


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


def ask(messages: list[dict], shape: type[T], *, quality: bool = False, max_tokens: int = 900,
        temperature: float = 0.3) -> T:
    """quality picks the strongest models first. temperature: low for steady judgements, higher for natural talk."""
    schema = _strict_schema(shape.model_json_schema())
    deadline = time.monotonic() + _BUDGET
    for model in _chain(quality):
        for attempt in range(2):
            left = deadline - time.monotonic()
            if left < 3:
                raise ModelsUnavailable
            try:
                response = _request(model, messages, schema, max_tokens, min(25, left), plain=attempt > 0,
                                    temperature=temperature)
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
                if status in (401, 402, 403, 404, 410):  # wrong key, no credit left or retired model: retrying soon is pointless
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
