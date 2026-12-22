from __future__ import annotations

import asyncio
import hashlib
import json
import re
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, func, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from .config import settings
from .database import engine, get_session, init_database
from .gateway import GatewayError, GatewayNotConfigured, get_model_registry
from .importer import (
    ImportValidationError,
    memory_candidates,
    memory_fingerprint,
    memory_title,
    read_chatgpt_zip,
)
from .models import Conversation, Folder, ImportBatch, MemoryItem, Message, TaskRun
from .orchestration import run_group_chat, run_task, stream_task
from .schemas import FolderRequest, GroupChatRequest, MemoryReviewRequest, RunRequest, RunUpdateRequest
from .search import search_web


@asynccontextmanager
async def lifespan(_: FastAPI):
    await init_database()
    settings.private_dir.mkdir(parents=True, exist_ok=True)
    (settings.private_dir / "import" / "exports").mkdir(parents=True, exist_ok=True)
    yield
    await engine.dispose()


app = FastAPI(title="pergus API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)


def _run_json(run: TaskRun) -> dict[str, Any]:
    return {
        "id": run.id,
        "prompt": run.prompt,
        "mode": run.mode,
        "model_strategy": run.model_strategy,
        "status": run.status,
        "plan": run.plan,
        "worker_results": run.worker_results,
        "events": run.events,
        "sources": run.sources,
        "critique": run.critique,
        "answer": run.answer,
        "error": run.error,
        "included_memory_count": run.included_memory_count,
        "pinned": bool(run.pinned),
        "archived": bool(run.archived),
        "folder": run.folder or "",
        "created_at": run.created_at.isoformat() if run.created_at else None,
        "finished_at": run.finished_at.isoformat() if run.finished_at else None,
    }


def _folder_json(folder: Folder, run_count: int = 0) -> dict[str, Any]:
    return {
        "id": folder.id,
        "name": folder.name,
        "run_count": run_count,
        "created_at": folder.created_at.isoformat() if folder.created_at else None,
    }


async def _find_folder(session: AsyncSession, name: str) -> Folder | None:
    return (await session.execute(
        select(Folder).where(func.lower(Folder.name) == name.casefold())
    )).scalars().first()


async def _ensure_folder(session: AsyncSession, name: str) -> Folder:
    existing = await _find_folder(session, name)
    if existing:
        return existing
    folder = Folder(name=name)
    session.add(folder)
    await session.flush()
    return folder


async def _mark_run_interrupted(run: TaskRun, session: AsyncSession) -> None:
    run.status = "failed"
    run.error = "Run interrupted because the client disconnected or cancelled the request."
    run.finished_at = datetime.now(timezone.utc)
    try:
        await session.commit()
    except Exception:
        try:
            await session.rollback()
        except Exception:
            pass


async def _database_reachable(database_engine: Any = engine, timeout_seconds: float = 3.0) -> bool:
    try:
        async with asyncio.timeout(timeout_seconds):
            async with database_engine.connect() as connection:
                await connection.execute(text("SELECT 1"))
    except Exception:
        return False
    return True


@app.get("/health")
async def health() -> dict[str, str]:
    if not await _database_reachable():
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {"status": "ok", "service": "pergus-api", "database": "connected"}


@app.get("/api/status")
async def status() -> dict[str, Any]:
    database_status = "connected" if await _database_reachable() else "disconnected"
    try:
        registry = await get_model_registry()
    except GatewayError as error:
        return {
            "app": "Pergus",
            "database": database_status,
            "gateway": {
                "configured": True,
                "reachable": False,
                "ready_models": 0,
                "error": str(error),
                "gateways": [],
            },
            "search": {"configured": bool(settings.searxng_url.strip())},
            "privacy": {"local_only_binding": True, "archive_auto_shared": False},
        }

    gateways = registry["gateways"]
    reachable = any(item["reachable"] for item in gateways)
    errors = [f'{item["name"]}: {item["error"]}' for item in gateways if item.get("error")]
    return {
        "app": "Pergus",
        "database": database_status,
        "gateway": {
            "configured": registry["configured"],
            "reachable": reachable,
            "ready_models": sum(1 for model in registry["data"] if model.get("available", True)),
            "error": "; ".join(errors) if registry["configured"] and not reachable else "",
            "gateways": gateways,
        },
        "search": {"configured": bool(settings.searxng_url.strip())},
        "privacy": {"local_only_binding": True, "archive_auto_shared": False},
    }


@app.get("/api/models")
async def models() -> dict[str, Any]:
    try:
        registry = await get_model_registry()
        return registry
    except GatewayError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


@app.get("/api/gateways")
async def gateways() -> dict[str, Any]:
    try:
        registry = await get_model_registry()
        return {"configured": registry["configured"], "data": registry["gateways"]}
    except GatewayError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


async def _select_approved_memory(session: AsyncSession, prompt: str) -> list[dict[str, str]]:
    statement = (
        select(MemoryItem)
        .where(MemoryItem.status == "approved", MemoryItem.external_allowed.is_(True))
        .order_by(desc(MemoryItem.created_at))
        .limit(250)
    )
    memory_rows = (await session.execute(statement)).scalars().all()
    query_terms = set(re.findall(r"[a-z0-9]{3,}", prompt.casefold()))
    scored: list[tuple[int, MemoryItem]] = []
    for item in memory_rows:
        terms = set(re.findall(r"[a-z0-9]{3,}", f"{item.title} {item.content}".casefold()))
        overlap = len(query_terms & terms)
        if overlap:
            scored.append((overlap, item))
    scored.sort(key=lambda row: row[0], reverse=True)
    return [{"title": item.title, "content": item.content} for _, item in scored[:8]]


@app.post("/api/runs")
async def create_run(payload: RunRequest, session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    approved_memory = await _select_approved_memory(session, payload.prompt) if payload.include_memory else []

    run = TaskRun(
        prompt=payload.prompt,
        mode=payload.mode,
        model_strategy=payload.model_strategy,
        status="running",
        included_memory_count=len(approved_memory),
    )
    session.add(run)
    await session.commit()
    try:
        result = await run_task(
            prompt=payload.prompt,
            mode=payload.mode,
            strategy=payload.model_strategy,
            approved_memory=approved_memory,
        )
        run.plan = result.get("plan", [])
        run.worker_results = result.get("worker_results", [])
        run.events = result.get("events", [])
        run.sources = result.get("sources", [])
        run.critique = result.get("critique", "")
        run.answer = result.get("answer", "")
        run.status = "completed"
    except (GatewayNotConfigured, GatewayError) as error:
        run.status = "failed"
        run.error = str(error)
    except asyncio.CancelledError:
        await _mark_run_interrupted(run, session)
        raise
    except Exception as error:
        run.status = "failed"
        run.error = f"Run failed: {str(error)[:500]}"
    run.finished_at = datetime.now(timezone.utc)
    await session.commit()
    await session.refresh(run)
    return _run_json(run)


@app.post("/api/runs/stream")
async def stream_run(payload: RunRequest, session: AsyncSession = Depends(get_session)) -> StreamingResponse:
    approved_memory = await _select_approved_memory(session, payload.prompt) if payload.include_memory else []
    run = TaskRun(
        prompt=payload.prompt,
        mode=payload.mode,
        model_strategy=payload.model_strategy,
        status="running",
        included_memory_count=len(approved_memory),
    )
    session.add(run)
    await session.commit()
    await session.refresh(run)

    async def event_stream():
        def sse(event: str, data: dict[str, Any]) -> str:
            return f"event: {event}\ndata: {json.dumps(data)}\n\n"

        final_state: dict[str, Any] = {}
        try:
            async for stage, state in stream_task(
                prompt=payload.prompt,
                mode=payload.mode,
                strategy=payload.model_strategy,
                approved_memory=approved_memory,
            ):
                final_state = state
                yield sse("stage", {
                    "run_id": run.id,
                    "stage": stage,
                    "plan": state.get("plan", []),
                    "worker_results": state.get("worker_results", []),
                    "events": state.get("events", []),
                    "sources": state.get("sources", []),
                    "critique": state.get("critique", ""),
                    "answer": state.get("answer", ""),
                })
            run.plan = final_state.get("plan", [])
            run.worker_results = final_state.get("worker_results", [])
            run.events = final_state.get("events", [])
            run.sources = final_state.get("sources", [])
            run.critique = final_state.get("critique", "")
            run.answer = final_state.get("answer", "")
            run.status = "completed"
        except (GatewayNotConfigured, GatewayError) as error:
            run.status = "failed"
            run.error = str(error)
        except asyncio.CancelledError:
            await _mark_run_interrupted(run, session)
            raise
        except Exception as error:
            run.status = "failed"
            run.error = f"Run failed: {str(error)[:500]}"
        run.finished_at = datetime.now(timezone.utc)
        await session.commit()
        await session.refresh(run)
        yield sse("complete", _run_json(run))

    return StreamingResponse(event_stream(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.post("/api/group-chat")
async def create_group_chat(
    payload: GroupChatRequest, session: AsyncSession = Depends(get_session)
) -> dict[str, Any]:
    approved_memory = await _select_approved_memory(session, payload.prompt) if payload.include_memory else []

    run = TaskRun(prompt=payload.prompt, mode="group", model_strategy=payload.model_strategy, status="running", included_memory_count=len(approved_memory))
    session.add(run)
    await session.commit()
    try:
        result = await run_group_chat(
            prompt=payload.prompt,
            strategy=payload.model_strategy,
            discussion_rounds=payload.discussion_rounds,
            approved_memory=approved_memory,
            model_ids=payload.model_ids,
            use_web_search=payload.use_web_search,
        )
        run.plan = result.get("plan", [])
        run.worker_results = result.get("worker_results", [])
        run.events = result.get("events", [])
        run.sources = result.get("sources", [])
        run.critique = result.get("critique", "")
        run.answer = result.get("answer", "")
        run.status = "completed"
    except (GatewayNotConfigured, GatewayError) as error:
        run.status = "failed"
        run.error = str(error)
    except asyncio.CancelledError:
        await _mark_run_interrupted(run, session)
        raise
    except Exception as error:
        run.status = "failed"
        run.error = f"Group chat failed: {str(error)[:500]}"
    run.finished_at = datetime.now(timezone.utc)
    await session.commit()
    await session.refresh(run)
    return _run_json(run)


@app.get("/api/runs")
async def list_runs(
    archived: bool = False, limit: int = 100, session: AsyncSession = Depends(get_session)
) -> dict[str, Any]:
    bounded_limit = max(1, min(limit, 200))
    statement = (
        select(TaskRun)
        .where(TaskRun.archived.is_(archived))
        .order_by(desc(TaskRun.pinned), desc(TaskRun.created_at))
        .limit(bounded_limit)
    )
    rows = (await session.execute(statement)).scalars().all()
    return {"data": [_run_json(row) for row in rows]}


@app.get("/api/runs/{run_id}")
async def get_run(run_id: str, session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await session.get(TaskRun, run_id)
    if not row:
        raise HTTPException(status_code=404, detail="Run not found")
    return _run_json(row)


@app.patch("/api/runs/{run_id}")
async def update_run(
    run_id: str, payload: RunUpdateRequest, session: AsyncSession = Depends(get_session)
) -> dict[str, Any]:
    row = await session.get(TaskRun, run_id)
    if not row:
        raise HTTPException(status_code=404, detail="Run not found")
    if payload.pinned is not None:
        row.pinned = payload.pinned
    if payload.archived is not None:
        row.archived = payload.archived
    if payload.folder is not None:
        row.folder = (await _ensure_folder(session, payload.folder)).name if payload.folder else ""
    await session.commit()
    await session.refresh(row)
    return _run_json(row)


@app.delete("/api/runs/{run_id}")
async def delete_run(run_id: str, session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await session.get(TaskRun, run_id)
    if not row:
        raise HTTPException(status_code=404, detail="Run not found")
    await session.delete(row)
    await session.commit()
    return {"id": run_id, "deleted": True}


@app.get("/api/folders")
async def list_folders(session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    folders = (await session.execute(select(Folder).order_by(Folder.name))).scalars().all()
    counts = dict((await session.execute(
        select(TaskRun.folder, func.count(TaskRun.id)).group_by(TaskRun.folder)
    )).all())
    return {"data": [_folder_json(folder, counts.get(folder.name, 0)) for folder in folders]}


@app.post("/api/folders")
async def create_folder(payload: FolderRequest, session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    if await _find_folder(session, payload.name):
        raise HTTPException(status_code=409, detail="A folder with that name already exists")
    folder = Folder(name=payload.name)
    session.add(folder)
    await session.commit()
    await session.refresh(folder)
    return _folder_json(folder)


@app.patch("/api/folders/{folder_id}")
async def rename_folder(
    folder_id: str, payload: FolderRequest, session: AsyncSession = Depends(get_session)
) -> dict[str, Any]:
    folder = await session.get(Folder, folder_id)
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")
    clash = await _find_folder(session, payload.name)
    if clash and clash.id != folder.id:
        raise HTTPException(status_code=409, detail="A folder with that name already exists")
    previous = folder.name
    folder.name = payload.name
    if previous != payload.name:
        await session.execute(update(TaskRun).where(TaskRun.folder == previous).values(folder=payload.name))
    await session.commit()
    await session.refresh(folder)
    count = (await session.execute(
        select(func.count(TaskRun.id)).where(TaskRun.folder == folder.name)
    )).scalar_one()
    return _folder_json(folder, count)


@app.delete("/api/folders/{folder_id}")
async def delete_folder(folder_id: str, session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    folder = await session.get(Folder, folder_id)
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")
    await session.execute(update(TaskRun).where(TaskRun.folder == folder.name).values(folder=""))
    name = folder.name
    await session.delete(folder)
    await session.commit()
    return {"id": folder_id, "name": name, "deleted": True}


@app.get("/api/memories")
async def list_memories(
    status_filter: str = "pending", session: AsyncSession = Depends(get_session)
) -> dict[str, Any]:
    allowed = {"pending", "approved", "rejected", "all"}
    if status_filter not in allowed:
        raise HTTPException(status_code=400, detail="Invalid memory status filter")
    statement = select(MemoryItem).order_by(desc(MemoryItem.created_at)).limit(500)
    if status_filter != "all":
        statement = statement.where(MemoryItem.status == status_filter)
    rows = (await session.execute(statement)).scalars().all()
    return {
        "data": [
            {
                "id": item.id,
                "title": item.title,
                "content": item.content,
                "status": item.status,
                "external_allowed": item.external_allowed,
                "created_at": item.created_at.isoformat() if item.created_at else None,
            }
            for item in rows
        ]
    }


@app.post("/api/memories/{memory_id}/review")
async def review_memory(
    memory_id: str,
    payload: MemoryReviewRequest,
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    item = await session.get(MemoryItem, memory_id)
    if not item:
        raise HTTPException(status_code=404, detail="Memory candidate not found")
    item.status = "approved" if payload.approved else "rejected"
    item.external_allowed = bool(payload.approved and payload.external_allowed)
    item.reviewed_at = datetime.now(timezone.utc)
    await session.commit()
    return {"id": item.id, "status": item.status, "external_allowed": item.external_allowed}


@app.get("/api/imports")
async def list_imports(session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    rows = (await session.execute(select(ImportBatch).order_by(desc(ImportBatch.created_at)).limit(25))).scalars().all()
    return {
        "data": [
            {
                "id": row.id,
                "filename": row.original_filename,
                "conversation_count": row.conversation_count,
                "message_count": row.message_count,
                "candidate_count": row.candidate_count,
                "created_at": row.created_at.isoformat() if row.created_at else None,
            }
            for row in rows
        ]
    }


@app.post("/api/import/chatgpt")
async def import_chatgpt(
    file: UploadFile = File(...), session: AsyncSession = Depends(get_session)
) -> dict[str, Any]:
    filename = Path(file.filename or "chatgpt-export.zip").name
    if not filename.casefold().endswith(".zip"):
        raise HTTPException(status_code=400, detail="Choose the ZIP file from your ChatGPT export.")

    max_bytes = settings.import_max_bytes
    export_dir = settings.private_dir / "import" / "exports"
    export_dir.mkdir(parents=True, exist_ok=True)
    safe_name = re.sub(r"[^A-Za-z0-9._-]+", "_", filename)[:80] or "chatgpt-export.zip"
    archive_name = f"{uuid.uuid4().hex}_{safe_name}"
    archive_path = export_dir / archive_name
    digest = hashlib.sha256()
    total_bytes = 0

    try:
        with archive_path.open("wb") as target:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > max_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail="The ZIP exceeds the configured 512 MiB upload limit.",
                    )
                digest.update(chunk)
                target.write(chunk)
    except Exception:
        archive_path.unlink(missing_ok=True)
        raise
    finally:
        await file.close()

    sha = digest.hexdigest()
    existing = (await session.execute(select(ImportBatch).where(ImportBatch.sha256 == sha))).scalar_one_or_none()
    if existing:
        archive_path.unlink(missing_ok=True)
        return {
            "status": "already_imported",
            "batch_id": existing.id,
            "conversation_count": existing.conversation_count,
            "message_count": existing.message_count,
            "candidate_count": existing.candidate_count,
        }

    try:
        parsed = read_chatgpt_zip(archive_path)
    except ImportValidationError as error:
        archive_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(error)) from error

    batch = ImportBatch(
        sha256=sha,
        original_filename=filename[:255],
        archive_relative_path=f"import/exports/{archive_name}",
    )
    session.add(batch)
    await session.flush()

    message_count = 0
    candidate_count = 0
    imported_conversation_count = 0
    for conversation in parsed.conversations:
        export_id = conversation.export_id
        already = (await session.execute(select(Conversation.id).where(Conversation.export_id == export_id))).scalar_one_or_none()
        if already:
            continue
        imported = Conversation(
            export_id=export_id,
            import_batch_id=batch.id,
            title=conversation.title,
            created_epoch=conversation.created_epoch,
            updated_epoch=conversation.updated_epoch,
            message_count=len(conversation.messages),
        )
        session.add(imported)
        await session.flush()
        imported_conversation_count += 1
        for message in conversation.messages:
            session.add(
                Message(
                    conversation_id=imported.id,
                    source_message_id=message.source_message_id,
                    role=message.role,
                    content=message.content,
                    created_epoch=message.created_epoch,
                    ordinal=message.ordinal,
                )
            )
            message_count += 1
            for candidate in memory_candidates(message):
                fingerprint = memory_fingerprint(candidate)
                existing_candidate = (
                    await session.execute(
                        select(MemoryItem.id).where(MemoryItem.fingerprint == fingerprint)
                    )
                ).scalar_one_or_none()
                if existing_candidate:
                    continue
                session.add(
                    MemoryItem(
                        fingerprint=fingerprint,
                        title=memory_title(candidate),
                        content=candidate,
                        status="pending",
                        external_allowed=False,
                        source_conversation_id=imported.id,
                        source_message_id=message.source_message_id,
                    )
                )
                candidate_count += 1

    batch.conversation_count = imported_conversation_count
    batch.message_count = message_count
    batch.candidate_count = candidate_count
    try:
        await session.commit()
    except IntegrityError as error:
        await session.rollback()
        raise HTTPException(status_code=409, detail="Import conflicted with an existing item. No duplicate archive was indexed.") from error

    return {
        "status": "imported",
        "batch_id": batch.id,
        "conversation_count": batch.conversation_count,
        "message_count": batch.message_count,
        "candidate_count": batch.candidate_count,
        "archive_retained_locally": True,
        "models_called": False,
    }


@app.get("/api/search")
async def search(query: str) -> dict[str, Any]:
    if not query.strip():
        raise HTTPException(status_code=400, detail="Search query is required")
    return {"configured": bool(settings.searxng_url.strip()), "results": await search_web(query[:400])}
