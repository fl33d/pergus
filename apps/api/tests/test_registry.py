import pytest

from app.registry import (
    GatewayConfigurationError,
    classify_pricing_status,
    load_gateway_connections,
    normalise_model,
    rank_models,
)


def test_legacy_single_gateway_settings_remain_supported():
    connections = load_gateway_connections(
        "",
        "http://freellmapi:3001/v1",
        "local-unified-key",
        environ={},
    )

    assert len(connections) == 1
    assert connections[0].id == "default"
    assert connections[0].configured is True
    assert connections[0].models_params == {"execution_status": "ready"}
    assert connections[0].pricing_mode == "free"


def test_multiple_gateways_resolve_keys_from_environment_and_hide_secrets():
    raw = (
        '[{"id":"freellmapi","base_url":"http://freellmapi:3001/v1",'
        '"api_key_env":"FLEEDAI_GATEWAY_API_KEY","models_params":{"execution_status":"ready"},"pricing_mode":"free"},'
        '{"id":"openrouter","base_url":"https://openrouter.ai/api/v1",'
        '"api_key_env":"FLEEDAI_OPENROUTER_API_KEY"}]'
    )
    connections = load_gateway_connections(
        raw,
        "",
        "",
        environ={
            "FLEEDAI_GATEWAY_API_KEY": "local-secret",
            "FLEEDAI_OPENROUTER_API_KEY": "router-secret",
        },
    )

    assert [item.id for item in connections] == ["freellmapi", "openrouter"]
    assert connections[0].api_key == "local-secret"
    assert connections[1].api_key == "router-secret"
    assert connections[0].pricing_mode == "free"
    assert connections[1].pricing_mode == "unknown"
    assert "local-secret" not in repr(connections[0])
    assert "router-secret" not in repr(connections[1])


def test_gateway_without_its_required_key_is_not_configured():
    connections = load_gateway_connections(
        '[{"id":"openrouter","base_url":"https://openrouter.ai/api/v1",'
        '"api_key_env":"FLEEDAI_OPENROUTER_API_KEY","pricing_mode":"free"}]',
        "",
        "",
        environ={},
    )

    assert connections[0].enabled is True
    assert connections[0].configured is False
    assert connections[0].pricing_mode == "free"
    assert "Missing credential" in connections[0].error


@pytest.mark.parametrize(
    "raw",
    [
        '[{"id":"bad id","base_url":"https://example.com/v1"}]',
        '[{"id":"same","base_url":"https://one.example/v1"},{"id":"same","base_url":"https://two.example/v1"}]',
        '[{"id":"unsafe","base_url":"https://user:pass@example.com/v1"}]',
        '[{"id":"badkey","base_url":"https://example.com/v1","api_key_env":"OPENROUTER_API_KEY"}]',
        '[{"id":"badprice","base_url":"https://example.com/v1","pricing_mode":"maybe"}]',
        '[{"id":"inline","base_url":"https://example.com/v1","api_key":"do-not-embed"}]',
        '[{"id":"header","base_url":"https://example.com/v1","headers":{"x-api-key":"do-not-embed"}}]',
        '[{"id":"query","base_url":"https://example.com/v1","models_params":{"api_key":"do-not-embed"}}]',
    ],
)
def test_invalid_gateway_configuration_is_rejected(raw):
    with pytest.raises(GatewayConfigurationError):
        load_gateway_connections(raw, "", "", environ={})


def test_model_normalisation_namespaces_id_and_extracts_capabilities():
    connection = load_gateway_connections(
        '[{"id":"openrouter","name":"OpenRouter","base_url":"https://openrouter.ai/api/v1"}]',
        "",
        "",
        environ={},
    )[0]
    model = normalise_model(
        connection,
        {
            "id": "qwen/qwen3.5-32b",
            "name": "Qwen 3.5 32B",
            "provider_id": "qwen",
            "context_length": 131072,
            "input_modalities": ["text", "image"],
            "supported_parameters": ["tools", "tool_choice", "response_format"],
            "available": True,
            "reliability_score": 82,
            "speed_score": 91,
            "intelligence_score": 95,
        },
        4,
    )

    assert model is not None
    assert model["id"] == "openrouter::qwen/qwen3.5-32b"
    assert model["model_id"] == "qwen/qwen3.5-32b"
    assert model["provider_id"] == "qwen"
    assert model["context_length"] == 131072
    assert {"vision", "tools", "json"}.issubset(set(model["capabilities"]))


def test_ranker_filters_unavailable_and_capabilities_and_uses_strategy_scores():
    models = [
        {
            "id": "fast-model",
            "available": True,
            "capabilities": ["tools"],
            "speed_score": 98,
            "reliability_score": 65,
            "intelligence_score": 45,
        },
        {
            "id": "smart-model",
            "available": True,
            "capabilities": ["tools", "vision"],
            "speed_score": 55,
            "reliability_score": 88,
            "intelligence_score": 99,
        },
        {
            "id": "offline-model",
            "available": False,
            "capabilities": ["tools", "vision"],
            "speed_score": 100,
            "reliability_score": 100,
            "intelligence_score": 100,
        },
    ]

    fast = rank_models(models, strategy="fast", required_capabilities={"tools"})
    smart_vision = rank_models(models, strategy="smart", required_capabilities={"vision"})

    assert [item["id"] for item in fast] == ["fast-model", "smart-model"]
    assert [item["id"] for item in smart_vision] == ["smart-model"]


def test_ranker_can_require_minimum_context_and_normalises_fraction_scores():
    models = [
        {
            "id": "short-context",
            "available": True,
            "context_length": 32768,
            "capabilities": ["tools"],
            "speed_score": 0.95,
            "reliability_score": 0.90,
            "intelligence_score": 0.85,
        },
        {
            "id": "long-context",
            "available": True,
            "context_length": 131072,
            "capabilities": ["tools"],
            "speed_score": 95,
            "reliability_score": 90,
            "intelligence_score": 85,
        },
        {
            "id": "unknown-context",
            "available": True,
            "context_length": None,
            "capabilities": ["tools"],
            "speed_score": 100,
            "reliability_score": 100,
            "intelligence_score": 100,
        },
    ]

    ranked = rank_models(models, strategy="balanced", min_context_length=131072)

    assert [item["id"] for item in ranked] == ["long-context"]
    comparable_scores = rank_models(models[:2], strategy="balanced")
    assert [item["id"] for item in comparable_scores] == ["short-context", "long-context"]

    all_ranked = rank_models(models, strategy="balanced")
    assert {item["id"] for item in all_ranked} == {"short-context", "long-context", "unknown-context"}


@pytest.mark.parametrize(
    ("pricing", "expected"),
    [
        ({"prompt": "0", "completion": "0"}, "free"),
        ({"input": 0, "output": 0}, "free"),
        ({"prompt": "0", "completion": "0", "image": "0.01"}, "paid"),
        ({"prompt": "0", "completion": "0.000001"}, "paid"),
        ({"prompt": "0"}, "unknown"),
        ({}, "unknown"),
        (None, "unknown"),
        ({"prompt": "unknown", "completion": "0"}, "unknown"),
        (0, "unknown"),
        (0.01, "paid"),
    ],
)
def test_pricing_status_never_guesses_missing_or_partial_prices(pricing, expected):
    assert classify_pricing_status(pricing) == expected


def test_model_normalisation_includes_pricing_status():
    connection = load_gateway_connections(
        '[{"id":"local","base_url":"http://localhost:3001/v1"}]',
        "",
        "",
        environ={},
    )[0]

    model = normalise_model(
        connection,
        {
            "id": "free-chat-model",
            "pricing": {"prompt": "0", "completion": "0"},
        },
        0,
    )

    assert model is not None
    assert model["pricing_status"] == "free"


def test_legacy_generic_gateway_does_not_assume_free_pricing():
    connections = load_gateway_connections(
        "",
        "https://api.example.com/v1",
        "secret",
        environ={},
    )
    assert connections[0].pricing_mode == "unknown"


def test_free_gateway_marks_catalogue_models_free_when_price_is_not_supplied():
    connection = load_gateway_connections(
        "",
        "http://freellmapi:3001/v1",
        "local-unified-key",
        environ={},
    )[0]
    model = normalise_model(connection, {"id": "ready-free-model"}, 0)
    assert model is not None
    assert model["pricing_status"] == "free"


def test_explicit_model_pricing_takes_precedence_over_free_gateway_default():
    connection = load_gateway_connections(
        "",
        "http://freellmapi:3001/v1",
        "local-unified-key",
        environ={},
    )[0]
    model = normalise_model(
        connection,
        {"id": "paid-exception", "pricing": {"prompt": "0.1", "completion": "0.2"}},
        0,
    )
    assert model is not None
    assert model["pricing_status"] == "paid"
