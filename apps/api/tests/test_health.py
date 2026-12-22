import pytest
from fastapi import HTTPException

from app import main
from app.gateway import GatewayError


@pytest.mark.asyncio
async def test_health_reports_database_connection(monkeypatch):
    async def reachable():
        return True

    monkeypatch.setattr(main, "_database_reachable", reachable)

    assert await main.health() == {
        "status": "ok",
        "service": "pergus-api",
        "database": "connected",
    }


@pytest.mark.asyncio
async def test_health_returns_service_unavailable_when_database_is_down(monkeypatch):
    async def unreachable():
        return False

    monkeypatch.setattr(main, "_database_reachable", unreachable)

    with pytest.raises(HTTPException) as error:
        await main.health()

    assert error.value.status_code == 503
    assert error.value.detail == "Database unavailable"


@pytest.mark.asyncio
async def test_status_does_not_claim_database_is_connected_when_it_is_down(monkeypatch):
    async def unreachable():
        return False

    async def unavailable_registry():
        raise GatewayError("gateway unavailable")

    monkeypatch.setattr(main, "_database_reachable", unreachable)
    monkeypatch.setattr(main, "get_model_registry", unavailable_registry)

    result = await main.status()

    assert result["database"] == "disconnected"
    assert result["gateway"]["reachable"] is False


@pytest.mark.asyncio
async def test_status_reports_database_connection_when_gateway_is_available(monkeypatch):
    async def reachable():
        return True

    async def available_registry():
        return {
            "configured": True,
            "gateways": [{"name": "test", "reachable": True}],
            "data": [{"model_id": "test-model", "available": True}],
        }

    monkeypatch.setattr(main, "_database_reachable", reachable)
    monkeypatch.setattr(main, "get_model_registry", available_registry)

    result = await main.status()

    assert result["database"] == "connected"
    assert result["gateway"]["reachable"] is True
    assert result["gateway"]["ready_models"] == 1


class _HealthyConnection:
    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        return False

    async def execute(self, statement):
        assert str(statement) == "SELECT 1"


class _UnavailableConnection:
    async def __aenter__(self):
        raise RuntimeError("database unavailable")

    async def __aexit__(self, *_):
        return False


class _HealthyEngine:
    def connect(self):
        return _HealthyConnection()


class _UnavailableEngine:
    def connect(self):
        return _UnavailableConnection()


@pytest.mark.asyncio
async def test_database_probe_executes_select_one():
    assert await main._database_reachable(_HealthyEngine()) is True


@pytest.mark.asyncio
async def test_database_probe_returns_false_when_connection_fails():
    assert await main._database_reachable(_UnavailableEngine()) is False

class _SlowConnection:
    async def __aenter__(self):
        import asyncio
        await asyncio.sleep(0.1)
        return self

    async def __aexit__(self, *_):
        return False

    async def execute(self, statement):
        return None


class _SlowEngine:
    def connect(self):
        return _SlowConnection()


@pytest.mark.asyncio
async def test_database_probe_has_a_timeout():
    assert await main._database_reachable(_SlowEngine(), timeout_seconds=0.001) is False
