from __future__ import annotations

import asyncio
import json
import webbrowser
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .cli import CliError, run_cli, validate_cli
from .jobs import jobs
from .scheduler import Scheduler
from .settings import settings
from .store import (
    clear_log,
    create_profile,
    delete_profile,
    list_profiles,
    read_config_data,
    read_config_text,
    read_log,
    read_presets,
    read_wrapper_state,
    token_status,
    update_config_values,
    write_config_text,
    write_presets,
    write_wrapper_state,
)


class JobStartRequest(BaseModel):
    operation: str
    params: dict[str, Any] = Field(default_factory=dict)
    global_options: dict[str, Any] = Field(default_factory=dict)
    profile_id: str | None = None


class JobInputRequest(BaseModel):
    text: str


class ConfigTextRequest(BaseModel):
    text: str
    profile_id: str | None = None


class ConfigValuesRequest(BaseModel):
    values: dict[str, Any]
    profile_id: str | None = None


class ProfileRequest(BaseModel):
    id: str


class StateRequest(BaseModel):
    active_profile: str | None = None
    global_options: dict[str, Any] | None = None


class PresetRequest(BaseModel):
    name: str | None = None
    params: dict[str, Any] = Field(default_factory=dict)


class SchedulerRequest(BaseModel):
    profile_id: str | None = None
    jobs: dict[str, Any] | None = None


def active_profile(explicit: str | None = None) -> str:
    if explicit:
        return explicit
    return read_wrapper_state().get("active_profile") or "."


def merged_globals(payload: dict[str, Any] | None) -> dict[str, Any]:
    state = read_wrapper_state()
    options = dict(state.get("global_options") or {})
    options.update(payload or {})
    return options


scheduler = Scheduler(
    start_job=lambda **kwargs: jobs.start(
        operation=kwargs["operation"],
        params=kwargs.get("params"),
        global_options=merged_globals({}),
        profile_id=kwargs.get("profile_id") or ".",
    ),
    list_jobs=jobs.list_jobs,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.ensure_data_dir()
    settings.config_dir.mkdir(parents=True, exist_ok=True)
    scheduler.start()
    yield
    scheduler.stop()


app = FastAPI(title="Отклик", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=settings.static_dir), name="static")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(settings.static_dir / "index.html")


@app.get("/api/status")
def api_status() -> dict[str, Any]:
    profile = active_profile()
    cli = validate_cli()
    help_text = ""
    if cli["ok"]:
        try:
            result = run_cli(extra_argv=["-h"], timeout=20)
            help_text = (result["stdout"] or "") + (result["stderr"] or "")
        except Exception as ex:
            cli["ok"] = False
            cli["problems"] = cli.get("problems") or []
            cli["problems"].append(str(ex))
    return {
        "cli": cli,
        "config_dir": str(settings.config_dir),
        "profile": profile,
        "profiles": list_profiles(),
        "session": token_status(profile),
        "state": read_wrapper_state(),
        "jobs": jobs.list_jobs(),
        "scheduler": scheduler.snapshot(),
        "help": help_text,
        "wrapper": {
            "host": settings.host,
            "port": settings.port,
            "root": str(settings.root_dir),
        },
    }


def _extract_json_object(text: str) -> Any:
    start = text.find("{")
    end = text.rfind("}")
    if start < 0 or end < start:
        raise ValueError("CLI не вернул JSON со списком резюме")
    return json.loads(text[start : end + 1])


def fetch_resumes(profile_id: str) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    page = 0
    while True:
        result = run_cli(
            operation="call-api",
            params={
                "method": "GET",
                "endpoint": "/resumes/mine",
                "args": [f"per_page=100", f"page={page}"],
            },
            global_options=merged_globals({"verbosity": 0, "profile_id": profile_id}),
            timeout=60,
        )
        if not result["ok"]:
            detail = (result["stderr"] or result["stdout"] or "Не удалось получить резюме").strip()
            raise CliError(detail)
        payload = _extract_json_object(result["stdout"] or "")
        page_items = payload.get("items") or []
        for item in page_items:
            status = item.get("status") or {}
            items.append(
                {
                    "id": str(item.get("id") or ""),
                    "title": item.get("title") or "Без названия",
                    "status": status.get("name") or status.get("id") or "",
                    "status_id": status.get("id") or "",
                }
            )
        pages = int(payload.get("pages") or 1)
        page += 1
        if page >= pages or not page_items:
            break
    return [item for item in items if item["id"]]


@app.get("/api/resumes")
def api_resumes() -> dict[str, Any]:
    profile = active_profile()
    if not token_status(profile)["authorized"]:
        raise HTTPException(401, "Нужна авторизация, чтобы загрузить резюме с HH")
    try:
        items = fetch_resumes(profile)
    except (CliError, ValueError, json.JSONDecodeError) as ex:
        raise HTTPException(400, str(ex)) from ex
    return {"profile": profile, "items": items}


@app.get("/api/help")
def api_help(operation: str | None = None) -> dict[str, Any]:

    extra = [operation, "-h"] if operation else ["-h"]
    try:
        result = run_cli(extra_argv=extra, timeout=20)
    except CliError as ex:
        raise HTTPException(400, str(ex)) from ex
    return result


@app.post("/api/jobs")
def api_start_job(payload: JobStartRequest) -> dict[str, Any]:
    profile = active_profile(payload.profile_id)
    try:
        job = jobs.start(
            operation=payload.operation,
            params=payload.params,
            global_options=merged_globals(payload.global_options),
            profile_id=profile,
        )
    except (CliError, ValueError) as ex:
        raise HTTPException(400, str(ex)) from ex
    if payload.operation in {"apply-vacancies", "apply"}:
        presets = read_presets()
        presets["last_apply"] = payload.params
        write_presets(presets)
    return job.snapshot()


@app.get("/api/jobs")
def api_list_jobs() -> list[dict[str, Any]]:
    return jobs.list_jobs()


@app.get("/api/jobs/{job_id}")
def api_get_job(job_id: str) -> dict[str, Any]:
    try:
        return jobs.get(job_id).snapshot()
    except KeyError as ex:
        raise HTTPException(404, "Задача не найдена") from ex


@app.post("/api/jobs/{job_id}/input")
def api_job_input(job_id: str, payload: JobInputRequest) -> dict[str, Any]:
    try:
        return jobs.send_input(job_id, payload.text).snapshot()
    except KeyError as ex:
        raise HTTPException(404, "Задача не найдена") from ex
    except RuntimeError as ex:
        raise HTTPException(400, str(ex)) from ex


@app.post("/api/jobs/{job_id}/stop")
def api_stop_job(job_id: str) -> dict[str, Any]:
    try:
        job = jobs.stop(job_id)
        job.status = "stopped" if job.status == "running" or job.status == "waiting_input" else job.status
        return job.snapshot()
    except KeyError as ex:
        raise HTTPException(404, "Задача не найдена") from ex


@app.get("/api/jobs/{job_id}/stream")
async def api_job_stream(job_id: str, request: Request) -> StreamingResponse:
    try:
        job = jobs.get(job_id)
    except KeyError as ex:
        raise HTTPException(404, "Задача не найдена") from ex

    async def events():
        last = None
        while True:
            if await request.is_disconnected():
                break
            snapshot = job.snapshot()
            packed = json.dumps(snapshot, ensure_ascii=False)
            if packed != last:
                yield f"data: {packed}\n\n"
                last = packed
            if snapshot["status"] not in {"running", "waiting_input"}:
                break
            await asyncio.to_thread(jobs.wait_for_update, job, 1.0)

    return StreamingResponse(events(), media_type="text/event-stream")


@app.get("/api/config")
def api_get_config(profile_id: str | None = None) -> dict[str, Any]:
    profile = active_profile(profile_id)
    return {
        "profile_id": profile,
        "text": read_config_text(profile),
        "data": read_config_data(profile),
        "path": token_status(profile)["config_path"],
    }


@app.put("/api/config/text")
def api_put_config_text(payload: ConfigTextRequest) -> dict[str, Any]:
    profile = active_profile(payload.profile_id)
    try:
        write_config_text(profile, payload.text)
    except Exception as ex:
        raise HTTPException(400, f"Некорректный TOML: {ex}") from ex
    return api_get_config(profile)


@app.put("/api/config/values")
def api_put_config_values(payload: ConfigValuesRequest) -> dict[str, Any]:
    profile = active_profile(payload.profile_id)
    try:
        data = update_config_values(profile, payload.values)
    except Exception as ex:
        raise HTTPException(400, str(ex)) from ex
    return {"profile_id": profile, "data": data, "text": read_config_text(profile)}


@app.get("/api/logs")
def api_logs(profile_id: str | None = None, tail: int = 500) -> dict[str, Any]:
    profile = active_profile(profile_id)
    return {"profile_id": profile, "text": read_log(profile, tail=tail)}


@app.post("/api/logs/clear")
def api_clear_logs(profile_id: str | None = None) -> dict[str, Any]:
    profile = active_profile(profile_id)
    clear_log(profile)
    return {"ok": True}


@app.get("/api/profiles")
def api_profiles() -> dict[str, Any]:
    return {"active": active_profile(), "items": list_profiles()}


@app.post("/api/profiles")
def api_create_profile(payload: ProfileRequest) -> dict[str, Any]:
    try:
        created = create_profile(payload.id)
    except ValueError as ex:
        raise HTTPException(400, str(ex)) from ex
    write_wrapper_state({"active_profile": created["id"]})
    return {"active": created["id"], "items": list_profiles()}


@app.post("/api/profiles/active")
def api_set_profile(payload: ProfileRequest) -> dict[str, Any]:
    write_wrapper_state({"active_profile": payload.id or "."})
    return {"active": active_profile(), "items": list_profiles()}


@app.delete("/api/profiles/{profile_id}")
def api_delete_profile(profile_id: str) -> dict[str, Any]:
    try:
        delete_profile(profile_id)
    except (ValueError, FileNotFoundError) as ex:
        raise HTTPException(400, str(ex)) from ex
    if active_profile() == profile_id:
        write_wrapper_state({"active_profile": "."})
    return {"active": active_profile(), "items": list_profiles()}


@app.get("/api/state")
def api_get_state() -> dict[str, Any]:
    return read_wrapper_state()


@app.put("/api/state")
def api_put_state(payload: StateRequest) -> dict[str, Any]:
    data: dict[str, Any] = {}
    if payload.active_profile is not None:
        data["active_profile"] = payload.active_profile
    if payload.global_options is not None:
        data["global_options"] = payload.global_options
    return write_wrapper_state(data)


@app.get("/api/presets")
def api_get_presets() -> dict[str, Any]:
    return read_presets()


@app.put("/api/presets")
def api_put_presets(payload: PresetRequest) -> dict[str, Any]:
    presets = read_presets()
    if payload.name:
        presets.setdefault("apply", {})[payload.name] = payload.params
    else:
        presets["last_apply"] = payload.params
    return write_presets(presets)


@app.delete("/api/presets/{name}")
def api_delete_preset(name: str) -> dict[str, Any]:
    presets = read_presets()
    presets.get("apply", {}).pop(name, None)
    return write_presets(presets)


@app.get("/api/scheduler")
def api_get_scheduler() -> dict[str, Any]:
    return scheduler.snapshot()


@app.put("/api/scheduler")
def api_put_scheduler(payload: SchedulerRequest) -> dict[str, Any]:
    return scheduler.update(payload.model_dump())


@app.exception_handler(CliError)
async def cli_error_handler(_request: Request, exc: CliError) -> JSONResponse:
    return JSONResponse({"detail": str(exc)}, status_code=400)


def main() -> None:
    import uvicorn

    url = f"http://{settings.host}:{settings.port}"
    print(f"Отклик: {url}")
    print(f"CLI: {settings.cli_dir}")
    print(f"Конфиг: {settings.config_dir}")
    try:
        webbrowser.open(url)
    except Exception:
        pass
    uvicorn.run(
        "otklik.main:app",
        host=settings.host,
        port=settings.port,
        reload=False,
        log_level="info",
    )


if __name__ == "__main__":
    main()
