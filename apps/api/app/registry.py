from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation
from typing import Any, Mapping
from urllib.parse import urlsplit


class GatewayConfigurationError(ValueError):
    """Raised when the configured gateway list is invalid."""


@dataclass(frozen=True)
class GatewayConnection:
    id: str
    name: str
    base_url: str
    api_key: str = field(default="", repr=False)
    enabled: bool = True
    configured: bool = True
    error: str = ""
    priority: int = 100
    timeout_seconds: float = 20.0
    models_params: dict[str, Any] = field(default_factory=dict)
    headers: dict[str, str] = field(default_factory=dict)
    pricing_mode: str = "unknown"


_ID_PATTERN = re.compile(r"^[a-z0-9][a-z0-9._-]{0,63}$")
_ENV_PATTERN = re.compile(r"^(FLEEDAI|PERGUS)_[A-Z0-9_]+$")
_SAFE_STATIC_HEADERS = {"http-referer", "x-title", "user-agent"}
_UNSAFE_PARAMETER_NAMES = {"key", "api_key", "token", "secret", "password", "authorization"}
_PRICE_FIELDS = {
    "prompt", "completion", "input", "output", "request", "image", "image_output",
    "audio", "input_audio", "output_audio", "video", "web_search",
    "input_cache_read", "input_cache_write", "cache_read", "cache_write",
}


def classify_pricing_status(pricing: Any) -> str:
    """Classify price only when the gateway reports enough explicit pricing data.

    A model is free only when a complete input/output price pair is present and
    every reported cost field is zero. Missing or partial pricing stays unknown.
    """
    if isinstance(pricing, bool) or pricing is None:
        return "unknown"

    if isinstance(pricing, (int, float, str)):
        value = _parse_price(pricing)
        if value is None:
            return "unknown"
        return "paid" if value > 0 else "unknown"

    if not isinstance(pricing, dict):
        return "unknown"

    parsed: dict[str, Decimal] = {}
    for key, value in pricing.items():
        field_name = str(key).casefold()
        if field_name not in _PRICE_FIELDS:
            continue
        amount = _parse_price(value)
        if amount is None:
            return "unknown"
        parsed[field_name] = amount

    if any(value > 0 for value in parsed.values()):
        return "paid"

    has_prompt_pair = "prompt" in parsed and "completion" in parsed
    has_input_output_pair = "input" in parsed and "output" in parsed
    return "free" if has_prompt_pair or has_input_output_pair else "unknown"


def _parse_price(value: Any) -> Decimal | None:
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        return None
    raw = str(value).strip()
    if raw.startswith("$"):
        raw = raw[1:].strip()
    try:
        amount = Decimal(raw)
    except (InvalidOperation, ValueError):
        return None
    if not amount.is_finite() or amount < 0:
        return None
    return amount


def load_gateway_connections(
    gateways_json: str,
    legacy_base_url: str,
    legacy_api_key: str,
    environ: Mapping[str, str] | None = None,
) -> list[GatewayConnection]:
    """Load named OpenAI-compatible connections without embedding credentials in JSON.

    If PERGUS_GATEWAYS_JSON is empty, the original single-gateway settings remain
    supported so existing installations keep working unchanged.
    """
    env = os.environ if environ is None else environ
    raw = (gateways_json or "").strip()
    if not raw:
        base_url = (legacy_base_url or "").strip().rstrip("/")
        if not base_url:
            return []
        configured = bool((legacy_api_key or "").strip())
        return [
            GatewayConnection(
                id="default",
                name="Default gateway",
                base_url=base_url,
                api_key=(legacy_api_key or "").strip(),
                configured=configured,
                error="" if configured else "Set PERGUS_GATEWAY_API_KEY to enable this gateway.",
                # Preserve FreeLLMAPI's ready-only discovery behaviour in legacy mode.
                models_params={"execution_status": "ready"},
                pricing_mode="free" if urlsplit(base_url).hostname == "freellmapi" else "unknown",
            )
        ]

    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as error:
        raise GatewayConfigurationError(f"PERGUS_GATEWAYS_JSON is not valid JSON: {error.msg}") from error

    if isinstance(payload, dict):
        payload = payload.get("gateways")
    if not isinstance(payload, list):
        raise GatewayConfigurationError("PERGUS_GATEWAYS_JSON must be a JSON array or an object containing a gateways array.")

    connections: list[GatewayConnection] = []
    seen_ids: set[str] = set()
    for index, item in enumerate(payload):
        if not isinstance(item, dict):
            raise GatewayConfigurationError(f"Gateway entry {index + 1} must be an object.")

        gateway_id = str(item.get("id", "")).strip().lower()
        if not _ID_PATTERN.fullmatch(gateway_id):
            raise GatewayConfigurationError(f"Gateway entry {index + 1} has an invalid id.")
        if gateway_id in seen_ids:
            raise GatewayConfigurationError(f"Duplicate gateway id: {gateway_id}")
        seen_ids.add(gateway_id)

        name = str(item.get("name") or gateway_id).strip()[:80]
        base_url = str(item.get("base_url") or "").strip().rstrip("/")
        parsed_url = urlsplit(base_url)
        if parsed_url.scheme not in {"http", "https"} or not parsed_url.hostname:
            raise GatewayConfigurationError(f"Gateway '{gateway_id}' needs an http(s) base_url.")
        if parsed_url.username or parsed_url.password or parsed_url.query or parsed_url.fragment:
            raise GatewayConfigurationError(f"Gateway '{gateway_id}' base_url must not contain credentials, a query, or a fragment.")

        if "api_key" in item:
            raise GatewayConfigurationError(
                f"Gateway '{gateway_id}' must reference an api_key_env variable; credentials cannot be embedded in gateway JSON."
            )

        api_key_env = item.get("api_key_env")
        if api_key_env is not None:
            api_key_env = str(api_key_env).strip()
            if not _ENV_PATTERN.fullmatch(api_key_env):
                raise GatewayConfigurationError(
                    f"Gateway '{gateway_id}' api_key_env must reference a PERGUS_-prefixed environment variable."
                )
            api_key = str(env.get(api_key_env, "")).strip()
            configured = bool(api_key)
            error = "" if configured else f"Missing credential for gateway '{gateway_id}'."
        else:
            api_key = ""
            configured = True
            error = ""

        enabled = bool(item.get("enabled", True))
        pricing_mode = str(item.get("pricing_mode", "unknown")).strip().lower()
        if pricing_mode not in {"free", "paid", "unknown"}:
            raise GatewayConfigurationError(f"Gateway '{gateway_id}' pricing_mode must be free, paid, or unknown.")
        params = item.get("models_params") or {}
        headers = item.get("headers") or {}
        if not isinstance(params, dict):
            raise GatewayConfigurationError(f"Gateway '{gateway_id}' models_params must be an object.")
        if any(any(part in str(key).casefold() for part in _UNSAFE_PARAMETER_NAMES) for key in params):
            raise GatewayConfigurationError(f"Gateway '{gateway_id}' models_params must not contain credential-like query parameters.")
        if not isinstance(headers, dict) or any(not isinstance(k, str) or not isinstance(v, str) for k, v in headers.items()):
            raise GatewayConfigurationError(f"Gateway '{gateway_id}' headers must be a string-to-string object.")
        if any(key.casefold() not in _SAFE_STATIC_HEADERS for key in headers):
            raise GatewayConfigurationError(
                f"Gateway '{gateway_id}' may only set non-secret identification headers; use api_key_env for credentials."
            )

        try:
            priority = int(item.get("priority", 100))
            timeout_seconds = float(item.get("timeout_seconds", 20))
        except (TypeError, ValueError) as error:
            raise GatewayConfigurationError(f"Gateway '{gateway_id}' priority and timeout_seconds must be numeric.") from error
        if not 1 <= timeout_seconds <= 180:
            raise GatewayConfigurationError(f"Gateway '{gateway_id}' timeout_seconds must be between 1 and 180.")

        connections.append(
            GatewayConnection(
                id=gateway_id,
                name=name,
                base_url=base_url,
                api_key=api_key,
                enabled=enabled,
                configured=configured,
                error=error,
                priority=priority,
                timeout_seconds=timeout_seconds,
                models_params=dict(params),
                headers=dict(headers),
                pricing_mode=pricing_mode,
            )
        )

    return connections


def normalise_model(connection: GatewayConnection, raw: dict[str, Any], index: int) -> dict[str, Any] | None:
    """Convert an upstream model card into Pergus's provider-neutral model record."""
    model_id = raw.get("id")
    if not isinstance(model_id, str) or not model_id.strip():
        return None
    model_id = model_id.strip()

    metadata = raw.get("metadata") if isinstance(raw.get("metadata"), dict) else {}
    architecture = raw.get("architecture") if isinstance(raw.get("architecture"), dict) else {}
    supported = raw.get("supported_parameters")
    supported_parameters = [str(value) for value in supported] if isinstance(supported, list) else []

    supplied_capabilities = raw.get("capabilities", metadata.get("capabilities", []))
    if isinstance(supplied_capabilities, dict):
        capabilities = {str(key).lower() for key, value in supplied_capabilities.items() if value}
    elif isinstance(supplied_capabilities, list):
        capabilities = {str(value).lower() for value in supplied_capabilities}
    else:
        capabilities = set()

    modalities = raw.get("input_modalities", raw.get("modalities", architecture.get("input_modalities", [])))
    if isinstance(modalities, str):
        modality_text = modalities.lower()
    elif isinstance(modalities, list):
        modality_text = " ".join(str(value).lower() for value in modalities)
    else:
        modality_text = str(architecture.get("modality", "")).lower()

    if (
        raw.get("supports_vision") is True
        or raw.get("vision") is True
        or "vision" in capabilities
        or "image" in modality_text
    ):
        capabilities.add("vision")
    if (
        raw.get("supports_tools") is True
        or raw.get("tools") is True
        or {"tools", "tool_choice", "functions"}.intersection(supported_parameters)
    ):
        capabilities.add("tools")
    if "response_format" in supported_parameters or raw.get("supports_json") is True:
        capabilities.add("json")

    context_length = None
    for key in ("context_length", "context_window", "max_context_window", "max_context_length"):
        value = raw.get(key)
        if isinstance(value, (int, float)) and not isinstance(value, bool) and value > 0:
            context_length = int(value)
            break

    status = str(raw.get("execution_status") or ("ready" if raw.get("available", True) else "unavailable"))
    available = raw.get("available") is not False and status.casefold() not in {
        "disabled", "unavailable", "failed", "error", "offline", "not_ready", "cooldown", "rate_limited", "rate-limited"
    }

    provider_id = (
        raw.get("provider_id")
        or raw.get("provider_slug")
        or raw.get("upstream_provider")
        or metadata.get("provider_id")
    )
    provider = (
        raw.get("provider_name")
        or raw.get("provider")
        or metadata.get("provider")
        or raw.get("owned_by")
        or connection.name
    )
    scores: dict[str, float] = {}
    for output_key, possible_keys in {
        "score": ("score", "overall_score"),
        "reliability_score": ("reliability_score", "reliability"),
        "speed_score": ("speed_score", "speed"),
        "intelligence_score": ("intelligence_score", "intelligence"),
    }.items():
        value = next((raw.get(key, metadata.get(key)) for key in possible_keys if raw.get(key, metadata.get(key)) is not None), None)
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            scores[output_key] = float(value)

    record: dict[str, Any] = {
        "id": f"{connection.id}::{model_id}",
        "model_id": model_id,
        "name": str(raw.get("name") or model_id),
        "gateway_id": connection.id,
        "gateway_name": connection.name,
        "provider": str(provider),
        "provider_id": str(provider_id) if provider_id else None,
        "available": available,
        "execution_status": status,
        "context_length": context_length,
        "capabilities": sorted(capabilities),
        "supported_parameters": supported_parameters,
        "gateway_priority": connection.priority,
        "catalog_index": index,
    }
    record.update(scores)

    limits = raw.get("limits", metadata.get("limits"))
    pricing = raw.get("pricing")
    if pricing is None:
        pricing = metadata.get("pricing")
    record["pricing_status"] = classify_pricing_status(pricing) if pricing is not None else connection.pricing_mode
    if isinstance(limits, (dict, str, int, float)):
        record["limits"] = limits
    if isinstance(pricing, (dict, str, int, float)) and not isinstance(pricing, bool):
        record["pricing"] = pricing
    description = raw.get("description")
    if isinstance(description, str) and description.strip():
        record["description"] = description[:500]
    return record


def rank_models(
    models: list[dict[str, Any]],
    strategy: str = "balanced",
    required_capabilities: set[str] | None = None,
    min_context_length: int | None = None,
) -> list[dict[str, Any]]:
    """Rank available models using upstream scores only; missing metrics are not invented."""
    weights = {
        "fast": {"speed_score": 0.55, "reliability_score": 0.30, "intelligence_score": 0.15},
        "balanced": {"speed_score": 0.25, "reliability_score": 0.35, "intelligence_score": 0.40},
        "smart": {"speed_score": 0.10, "reliability_score": 0.30, "intelligence_score": 0.60},
        "reliable": {"speed_score": 0.15, "reliability_score": 0.70, "intelligence_score": 0.15},
    }.get(strategy, {"speed_score": 0.25, "reliability_score": 0.35, "intelligence_score": 0.40})
    required = {value.lower() for value in (required_capabilities or set())}

    def key(model: dict[str, Any]) -> tuple[float, int, int]:
        values = [((float(model[field]) * 100 if 0 <= float(model[field]) <= 1 else float(model[field])), weight) for field, weight in weights.items() if isinstance(model.get(field), (int, float))]
        if not values and isinstance(model.get("score"), (int, float)):
            score = float(model["score"])
        elif values:
            score = sum(value * weight for value, weight in values) / sum(weight for _, weight in values)
        else:
            score = -1.0
        return (
            score,
            -int(model.get("gateway_priority", 100)),
            -int(model.get("catalog_index", 0)),
        )

    eligible = [
        model for model in models
        if model.get("available", True)
        and required.issubset({str(value).lower() for value in model.get("capabilities", [])})
        and (min_context_length is None or (isinstance(model.get("context_length"), int) and model["context_length"] >= min_context_length))
    ]
    return sorted(eligible, key=key, reverse=True)
