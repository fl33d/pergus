from __future__ import annotations

import asyncio
import copy
import time
from typing import Any

import httpx

from .config import settings
from .registry import (
    GatewayConfigurationError,
    GatewayConnection,
    load_gateway_connections,
    normalise_model,
    rank_models,
)


class GatewayNotConfigured(RuntimeError):
    pass


class GatewayError(RuntimeError):
    def __init__(self, message: str, status_code: int | None = None):
        super().__init__(message)
        self.status_code = status_code


_REGISTRY_TTL_SECONDS = 30.0
_registry_cache: dict[str, Any] | None = None
_registry_cache_time = 0.0
_registry_lock = asyncio.Lock()
_RETRYABLE_STATUS_CODES = {404, 408, 409, 425, 429, 500, 502, 503, 504}


def _connections() -> list[GatewayConnection]:
    try:
        return load_gateway_connections(
            settings.gateways_json,
            settings.gateway_base_url,
            settings.gateway_api_key,
        )
    except GatewayConfigurationError as error:
        raise GatewayError(str(error)) from error


def gateway_ready() -> bool:
    try:
        return any(item.enabled and item.configured for item in _connections())
    except GatewayError:
        return False


async def _fetch_connection_models(connection: GatewayConnection) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    status: dict[str, Any] = {
        "id": connection.id,
        "name": connection.name,
        "base_url": connection.base_url,
        "enabled": connection.enabled,
        "configured": connection.configured,
        "reachable": False,
        "model_count": 0,
        "pricing_mode": connection.pricing_mode,
        "error": connection.error,
    }
    if not connection.enabled:
        status["error"] = "Disabled in gateway configuration."
        return [], status
    if not connection.configured:
        return [], status

    headers = dict(connection.headers)
    if connection.api_key:
        headers["Authorization"] = f"Bearer {connection.api_key}"

    try:
        async with httpx.AsyncClient(timeout=connection.timeout_seconds) as client:
            response = await client.get(
                f"{connection.base_url}/models",
                params=connection.models_params,
                headers=headers,
            )
            response.raise_for_status()
            body = response.json()
        raw_models = body.get("data", body.get("models", [])) if isinstance(body, dict) else body
        if not isinstance(raw_models, list):
            raise ValueError("The models endpoint did not return a model list.")

        models = [
            model
            for index, item in enumerate(raw_models)
            if isinstance(item, dict)
            for model in [normalise_model(connection, item, index)]
            if model is not None
        ]
        status.update({"reachable": True, "model_count": len(models), "error": ""})
        return models, status
    except (httpx.HTTPError, ValueError) as error:
        message = str(error)
        if connection.api_key:
            message = message.replace(connection.api_key, "[redacted]")
        status["error"] = message[:300] or type(error).__name__
        return [], status


async def get_model_registry(force_refresh: bool = False) -> dict[str, Any]:
    """Discover models across every enabled gateway and return non-secret connection status."""
    global _registry_cache, _registry_cache_time

    if (
        not force_refresh
        and _registry_cache is not None
        and time.monotonic() - _registry_cache_time < _REGISTRY_TTL_SECONDS
    ):
        return copy.deepcopy(_registry_cache)

    async with _registry_lock:
        if (
            not force_refresh
            and _registry_cache is not None
            and time.monotonic() - _registry_cache_time < _REGISTRY_TTL_SECONDS
        ):
            return copy.deepcopy(_registry_cache)

        connections = _connections()
        results = await asyncio.gather(*(_fetch_connection_models(item) for item in connections))
        models = [model for connection_models, _ in results for model in connection_models]
        gateways = [status for _, status in results]
        snapshot = {
            "configured": any(item.enabled and item.configured for item in connections),
            "data": models,
            "gateways": gateways,
        }
        _registry_cache = snapshot
        _registry_cache_time = time.monotonic()
        return copy.deepcopy(snapshot)


def invalidate_model_registry_cache() -> None:
    global _registry_cache, _registry_cache_time
    _registry_cache = None
    _registry_cache_time = 0.0


async def list_ready_models() -> list[dict[str, Any]]:
    snapshot = await get_model_registry()
    return [model for model in snapshot["data"] if model.get("available", True)]


async def choose_model_routes(strategy: str, count: int) -> list[str]:
    """Choose distinct model routes for parallel workers, preferring provider diversity."""
    if count <= 0:
        return []
    connections = [item for item in _connections() if item.enabled and item.configured]
    if not connections:
        raise GatewayNotConfigured("No enabled model gateways are configured.")

    # Let FreeLLMAPI use its own chain scoring and quota-aware provider fallback
    # when it is the only active gateway.
    if len(connections) == 1 and (
        not settings.gateways_json.strip() or connections[0].id == "freellmapi"
    ):
        return ["auto:fast"] * count

    snapshot = await get_model_registry()
    ranked = rank_models(snapshot["data"], strategy=strategy)
    selected: list[str] = []
    selected_ids: set[str] = set()
    selected_providers: set[str] = set()

    # First pass: one model per known upstream provider. If a gateway does not
    # expose upstream provider metadata, don't pretend its gateway name is one.
    for record in ranked:
        qualified_id = str(record["id"])
        if qualified_id in selected_ids:
            continue
        provider_id = record.get("provider_id")
        provider_name = str(record.get("provider") or "")
        gateway_name = str(record.get("gateway_name") or "")
        provider_key = str(provider_id) if provider_id else (
            provider_name.casefold() if provider_name and provider_name.casefold() != gateway_name.casefold() else ""
        )
        if provider_key and provider_key in selected_providers:
            continue
        selected.append(qualified_id)
        selected_ids.add(qualified_id)
        if provider_key:
            selected_providers.add(provider_key)
        if len(selected) >= count:
            return selected

    # Second pass: fill remaining worker slots with distinct models, even when
    # the upstream gateway only reports one aggregate provider name.
    for record in ranked:
        qualified_id = str(record["id"])
        if qualified_id in selected_ids:
            continue
        selected.append(qualified_id)
        selected_ids.add(qualified_id)
        if len(selected) >= count:
            break
    return selected


async def _post_completion(
    connection: GatewayConnection,
    model_id: str,
    system: str,
    user: str,
    max_tokens: int,
    selected_model: dict[str, Any] | None = None,
) -> dict[str, Any]:
    headers = dict(connection.headers)
    headers["Content-Type"] = "application/json"
    if connection.api_key:
        headers["Authorization"] = f"Bearer {connection.api_key}"

    payload = {
        "model": model_id,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "max_tokens": max_tokens,
        "stream": False,
    }
    try:
        async with httpx.AsyncClient(timeout=90.0) as client:
            response = await client.post(
                f"{connection.base_url}/chat/completions",
                json=payload,
                headers=headers,
            )
            response.raise_for_status()
            body = response.json()
    except httpx.HTTPStatusError as error:
        detail = error.response.text[:350]
        if connection.api_key:
            detail = detail.replace(connection.api_key, "[redacted]")
        raise GatewayError(
            f"{connection.name} returned HTTP {error.response.status_code}: {detail}",
            status_code=error.response.status_code,
        ) from error
    except (httpx.HTTPError, ValueError) as error:
        message = str(error)
        if connection.api_key:
            message = message.replace(connection.api_key, "[redacted]")
        raise GatewayError(f"{connection.name} request failed: {message[:350]}") from error

    choices = body.get("choices") if isinstance(body, dict) else None
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        raise GatewayError(f"{connection.name} returned an invalid chat-completion response.")
    choice = choices[0]
    message = choice.get("message") if isinstance(choice.get("message"), dict) else {}
    content = message.get("content") or ""
    if isinstance(content, list):
        content = "".join(
            str(part.get("text", "")) for part in content if isinstance(part, dict)
        )
    elif not isinstance(content, str):
        content = str(content)

    usage = body.get("usage") if isinstance(body.get("usage"), dict) else {}
    routed_via = response.headers.get("x-routed-via", "")
    actual_model = str(body.get("model") or model_id)
    provider = (selected_model or {}).get("provider") or connection.name
    if routed_via:
        provider = routed_via

    return {
        "content": content,
        "model": actual_model,
        "gateway_id": connection.id,
        "gateway": connection.name,
        "provider": str(provider),
        "usage": {
            "prompt_tokens": int(usage.get("prompt_tokens") or 0),
            "completion_tokens": int(usage.get("completion_tokens") or 0),
            "total_tokens": int(usage.get("total_tokens") or 0),
        },
        "finish_reason": choice.get("finish_reason"),
    }


async def complete(
    *,
    model: str,
    system: str,
    user: str,
    max_tokens: int = 1800,
    fallback_strategy: str | None = None,
) -> dict[str, Any]:
    connections = [item for item in _connections() if item.enabled and item.configured]
    if not connections:
        raise GatewayNotConfigured(
            "Connect at least one enabled gateway in PERGUS_GATEWAYS_JSON or configure the legacy gateway settings."
        )

    candidates: list[tuple[GatewayConnection, str, dict[str, Any] | None]] = []
    is_automatic = model.startswith("auto:")
    allow_fallback = is_automatic or bool(fallback_strategy)
    strategy = fallback_strategy or (model.split(":", 1)[1] if is_automatic else "balanced")

    # Preserve FreeLLMAPI's own chain/ranker when it is the only configured
    # gateway. Its auto:* aliases know about its upstream provider quotas.
    if is_automatic and len(connections) == 1 and (
        not settings.gateways_json.strip() or connections[0].id == "freellmapi"
    ):
        candidates.append((connections[0], model, None))
    elif is_automatic:
        snapshot = await get_model_registry()
        by_id = {item.id: item for item in connections}
        ranked = rank_models(snapshot["data"], strategy=strategy)
        for record in ranked:
            connection = by_id.get(str(record.get("gateway_id")))
            if connection:
                candidates.append((connection, str(record["model_id"]), record))
        if not candidates:
            raise GatewayError(
                "No available models were discovered across the enabled gateways. Check their model endpoints and credentials."
            )
    elif "::" in model:
        gateway_id, model_id = model.split("::", 1)
        connection = next((item for item in connections if item.id == gateway_id), None)
        if not connection or not model_id:
            raise GatewayError(f"Unknown gateway-qualified model: {model}")
        candidates.append((connection, model_id, None))
    elif len(connections) == 1:
        candidates.append((connections[0], model, None))
    else:
        snapshot = await get_model_registry()
        matches = [item for item in snapshot["data"] if item.get("model_id") == model and item.get("available", True)]
        ranked = rank_models(matches, strategy="balanced")
        by_id = {item.id: item for item in connections}
        for record in ranked:
            connection = by_id.get(str(record.get("gateway_id")))
            if connection:
                candidates.append((connection, model, record))
        if not candidates:
            raise GatewayError(
                f"Model '{model}' was not found in the configured gateway registry. Use gateway_id::model_id to pin a specific route."
            )

    if fallback_strategy and not is_automatic:
        snapshot = await get_model_registry()
        preferred_id = candidates[0][2].get("id") if candidates and candidates[0][2] else model
        by_id = {item.id: item for item in connections}
        alternatives = rank_models(
            [item for item in snapshot["data"] if item.get("id") != preferred_id],
            strategy=strategy,
        )
        for record in alternatives:
            connection = by_id.get(str(record.get("gateway_id")))
            if connection:
                candidates.append((connection, str(record["model_id"]), record))

    if not allow_fallback:
        candidates = candidates[:1]

    max_attempts = max(1, min(settings.gateway_fallback_attempts, 8)) if allow_fallback else 1
    failures: list[str] = []
    for index, (connection, model_id, record) in enumerate(candidates[:max_attempts]):
        try:
            result = await _post_completion(connection, model_id, system, user, max_tokens, record)
            result["fallback_count"] = index
            return result
        except GatewayError as error:
            failures.append(str(error))
            if not allow_fallback or (
                error.status_code is not None and error.status_code not in _RETRYABLE_STATUS_CODES
            ):
                raise

    summary = " | ".join(failures[-max_attempts:])
    raise GatewayError(f"All {len(failures)} selected model route(s) failed: {summary}")
