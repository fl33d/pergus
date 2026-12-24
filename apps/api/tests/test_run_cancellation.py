import asyncio

import pytest

from app import main
from app.schemas import GroupChatRequest, RunRequest


class FakeSession:
    def __init__(self):
        self.run = None
        self.commit_count = 0

    def add(self, run):
        self.run = run

    async def commit(self):
        self.commit_count += 1

    async def refresh(self, _run):
        return None

    async def rollback(self):
        return None


@pytest.mark.asyncio
async def test_create_run_marks_cancelled_run_as_failed(monkeypatch):
    session = FakeSession()

    async def cancelled(**_kwargs):
        raise asyncio.CancelledError()

    monkeypatch.setattr(main, "run_task", cancelled)

    with pytest.raises(asyncio.CancelledError):
        await main.create_run(RunRequest(prompt="test run"), session)

    assert session.run.status == "failed"
    assert "interrupted" in session.run.error.lower()
    assert session.run.finished_at is not None
    assert session.commit_count == 2


@pytest.mark.asyncio
async def test_stream_disconnect_marks_run_as_failed(monkeypatch):
    session = FakeSession()

    async def cancelled_stream(**_kwargs):
        raise asyncio.CancelledError()
        yield "unreachable", {}

    monkeypatch.setattr(main, "stream_task", cancelled_stream)
    response = await main.stream_run(RunRequest(prompt="stream test"), session)

    with pytest.raises(asyncio.CancelledError):
        async for _chunk in response.body_iterator:
            pass

    assert session.run.status == "failed"
    assert "interrupted" in session.run.error.lower()
    assert session.run.finished_at is not None
    assert session.commit_count == 2


@pytest.mark.asyncio
async def test_group_chat_marks_cancelled_run_as_failed(monkeypatch):
    session = FakeSession()

    async def cancelled(**_kwargs):
        raise asyncio.CancelledError()

    monkeypatch.setattr(main, "run_group_chat", cancelled)

    with pytest.raises(asyncio.CancelledError):
        await main.create_group_chat(GroupChatRequest(prompt="group test"), session)

    assert session.run.status == "failed"
    assert "interrupted" in session.run.error.lower()
    assert session.run.finished_at is not None
    assert session.commit_count == 2
