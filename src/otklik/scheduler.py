from __future__ import annotations

import json
import threading
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

from .settings import settings

DEFAULT_SCHEDULE = {
    "apply-vacancies": {
        "enabled": False,
        "interval_minutes": 24 * 60,
        "params": {"dry_run": True, "total_pages": 1, "per_page": 3},
    },
    "update-resumes": {
        "enabled": False,
        "interval_minutes": 4 * 60,
        "params": {},
    },
    "reply-chats": {
        "enabled": False,
        "interval_minutes": 0,
        "keep_running": True,
        "params": {"loop": True},
    },
}


class Scheduler:
    def __init__(self, start_job: Callable[..., Any], list_jobs: Callable[[], list[dict[str, Any]]]) -> None:
        self._start_job = start_job
        self._list_jobs = list_jobs
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self.path = settings.ensure_data_dir() / "scheduler.json"
        self.state = self._load()

    def _load(self) -> dict[str, Any]:
        if self.path.exists():
            data = json.loads(self.path.read_text(encoding="utf-8"))
        else:
            data = {"profile_id": ".", "jobs": DEFAULT_SCHEDULE, "last_run": {}}
        jobs = data.setdefault("jobs", {})
        for name, defaults in DEFAULT_SCHEDULE.items():
            current = jobs.get(name) or {}
            merged = dict(defaults)
            merged.update(current)
            jobs[name] = merged
        data.setdefault("last_run", {})
        data.setdefault("profile_id", ".")
        return data

    def save(self) -> None:
        self.path.write_text(json.dumps(self.state, ensure_ascii=False, indent=2), encoding="utf-8")

    def snapshot(self) -> dict[str, Any]:
        with self._lock:
            return json.loads(json.dumps(self.state))

    def update(self, payload: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            if "profile_id" in payload:
                self.state["profile_id"] = payload["profile_id"] or "."
            if "jobs" in payload and isinstance(payload["jobs"], dict):
                for name, values in payload["jobs"].items():
                    current = self.state["jobs"].setdefault(name, {})
                    current.update(values)
            self.save()
            return json.loads(json.dumps(self.state))

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._loop, daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()

    def _running_operations(self) -> set[str]:
        running = set()
        for job in self._list_jobs():
            if job.get("status") in {"running", "waiting_input"}:
                running.add(job.get("operation"))
        return running

    def _loop(self) -> None:
        while not self._stop.wait(15):
            try:
                self._tick()
            except Exception:
                continue

    def _tick(self) -> None:
        now = datetime.now(timezone.utc)
        running = self._running_operations()
        with self._lock:
            profile_id = self.state.get("profile_id") or "."
            jobs = self.state.get("jobs") or {}
            last_run = self.state.setdefault("last_run", {})
            due: list[tuple[str, dict[str, Any]]] = []
            for name, conf in jobs.items():
                if not conf.get("enabled"):
                    continue
                if name in running:
                    continue
                if conf.get("keep_running"):
                    due.append((name, conf))
                    continue
                interval = int(conf.get("interval_minutes") or 0)
                if interval <= 0:
                    continue
                previous = last_run.get(name)
                if previous:
                    prev_dt = datetime.fromisoformat(previous)
                    if now - prev_dt < timedelta(minutes=interval):
                        continue
                due.append((name, conf))
        for name, conf in due:
            self._start_job(
                operation=name,
                params=conf.get("params") or {},
                profile_id=profile_id,
            )
            with self._lock:
                self.state["last_run"][name] = datetime.now(timezone.utc).isoformat()
                self.save()
