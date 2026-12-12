import pytest

from app import orchestration


@pytest.mark.asyncio
async def test_group_chat_uses_distinct_models_and_fusion_for_synthesis(monkeypatch):
    calls = []
    async def fake_registry():
        return _registry()

    monkeypatch.setattr(orchestration, "get_model_registry", fake_registry)

    async def fake_complete(**kwargs):
        calls.append(kwargs)
        model = kwargs["model"]
        return {
            "content": f"Response from {model}",
            "model": model,
            "provider": "test-provider",
            "gateway": "test-gateway",
            "usage": {},
        }

    monkeypatch.setattr(orchestration, "complete", fake_complete)
    result = await orchestration.run_group_chat(
        prompt="Compare three approaches", strategy="smart", discussion_rounds=2
    )

    assert len(calls) == 7  # three independent, three discussion, one Fusion synthesis
    assert len({call["model"] for call in calls[:3]}) == 3
    assert calls[-1]["model"] == "default::fusion"
    assert len(result["worker_results"]) == 6
    assert result["answer"] == "Response from default::fusion"
    assert "Fusion" in result["events"][-1]["detail"]


@pytest.mark.asyncio
async def test_group_chat_can_run_one_round(monkeypatch):
    calls = []
    async def fake_registry():
        return _registry()

    monkeypatch.setattr(orchestration, "get_model_registry", fake_registry)

    async def fake_complete(**kwargs):
        calls.append(kwargs)
        return {"content": "ok", "model": kwargs["model"], "usage": {}}

    monkeypatch.setattr(orchestration, "complete", fake_complete)
    result = await orchestration.run_group_chat(
        prompt="Explain the trade-offs", strategy="balanced", discussion_rounds=1
    )

    assert len(calls) == 4  # three independent plus Fusion synthesis
    assert len(result["worker_results"]) == 3


def _registry():
    return {
        "data": [
            {"id": "default::model-a", "model_id": "model-a", "name": "Model A", "available": True},
            {"id": "default::model-b", "model_id": "model-b", "name": "Model B", "available": True},
            {"id": "default::model-c", "model_id": "model-c", "name": "Model C", "available": True},
            {"id": "default::fusion", "model_id": "fusion", "name": "Fusion", "available": True},
            {"id": "default::auto", "model_id": "auto", "name": "Auto", "available": True},
        ],
        "gateways": [],
        "configured": True,
    }
