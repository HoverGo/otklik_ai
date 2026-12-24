from __future__ import annotations

import re
import threading
import uuid
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

from .cli import kill_process, popen_cli

ANSI_RE = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")
PROMPT_PATTERNS = (
    ("username", re.compile(r"Введите email или телефон:\s*$")),
    ("otp", re.compile(r"Введите полученный код из (SMS|Email):\s*$")),
    ("captcha", re.compile(r"Введите текст с картинки выше:\s*$")),
    ("generic", re.compile(r":\s*$")),
)

MAX_OUTPUT_CHARS = 400_000


def strip_ansi(text: str) -> str:
    return ANSI_RE.sub("", text)


def detect_prompt(buffer: str) -> dict[str, str] | None:
    tail = buffer[-400:]
    if "\n" in tail.split("Введите")[-1] and not tail.rstrip().endswith(":"):
        # keep checking last line
        pass
    last_line = tail.splitlines()[-1] if tail.splitlines() else tail
    candidate = last_line if last_line else tail
    for kind, pattern in PROMPT_PATTERNS:
        if pattern.search(candidate) or pattern.search(tail[-120:]):
            if kind == "generic" and "Введите" not in candidate and "Введите" not in tail[-120:]:
                continue
            return {"kind": kind, "prompt": strip_ansi(candidate).strip() or strip_ansi(tail).strip()}
    return None


@dataclass
class Job:
    id: str
    operation: str
    profile_id: str
    command: list[str]
    params: dict[str, Any]
    global_options: dict[str, Any]
    created_at: str
    status: str = "running"
    returncode: int | None = None
    output: str = ""
    prompt: dict[str, str] | None = None
    error: str | None = None
    finished_at: str | None = None
    _proc: Any = field(default=None, repr=False)
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)
    _listeners: list[threading.Event] = field(default_factory=list, repr=False)

    def snapshot(self, *, include_output: bool = True) -> dict[str, Any]:
        data = {
            "id": self.id,
            "operation": self.operation,
            "profile_id": self.profile_id,
            "command": self.command,
            "params": self.params,
            "global_options": self.global_options,
            "created_at": self.created_at,
            "finished_at": self.finished_at,
            "status": self.status,
            "returncode": self.returncode,
            "prompt": self.prompt,
            "error": self.error,
        }
        if include_output:
            data["output"] = self.output
        return data

    def notify(self) -> None:
        for event in list(self._listeners):
            event.set()


class JobManager:
    def __init__(self) -> None:
        self._jobs: dict[str, Job] = {}
        self._order: deque[str] = deque(maxlen=100)
        self._lock = threading.Lock()

    def list_jobs(self) -> list[dict[str, Any]]:
        with self._lock:
            ids = list(self._order)
        return [self._jobs[job_id].snapshot(include_output=False) for job_id in reversed(ids) if job_id in self._jobs]

    def get(self, job_id: str) -> Job:
        job = self._jobs.get(job_id)
        if not job:
            raise KeyError(job_id)
        return job

    def running_jobs(self) -> list[Job]:
        return [job for job in self._jobs.values() if job.status in {"running", "waiting_input"}]

    def start(
        self,
        *,
        operation: str,
        params: dict[str, Any] | None = None,
        global_options: dict[str, Any] | None = None,
        profile_id: str = ".",
    ) -> Job:
        params = dict(params or {})
        global_options = dict(global_options or {})
        global_options["profile_id"] = profile_id

        proc = popen_cli(operation, params, global_options)
        job = Job(
            id=uuid.uuid4().hex[:12],
            operation=operation,
            profile_id=profile_id,
            command=proc.args if isinstance(proc.args, list) else list(proc.args),
            params=params,
            global_options=global_options,
            created_at=datetime.now(timezone.utc).isoformat(),
            _proc=proc,
        )
        with self._lock:
            self._jobs[job.id] = job
            self._order.append(job.id)
        thread = threading.Thread(target=self._pump, args=(job,), daemon=True)
        thread.start()
        return job

    def send_input(self, job_id: str, text: str) -> Job:
        job = self.get(job_id)
        proc = job._proc
        if (
            job.status not in {"running", "waiting_input"}
            or proc is None
            or proc.stdin is None
            or proc.poll() is not None
        ):
            raise RuntimeError("Задача уже завершена")
        payload = text if text.endswith("\n") else text + "\n"
        proc.stdin.write(payload.encode("utf-8"))
        proc.stdin.flush()
        with job._lock:
            job.output += text + "\n"
            job.prompt = None
            if job.status == "waiting_input":
                job.status = "running"
            if len(job.output) > MAX_OUTPUT_CHARS:
                job.output = job.output[-MAX_OUTPUT_CHARS:]
        job.notify()
        return job

    def stop(self, job_id: str) -> Job:
        job = self.get(job_id)
        if job._proc is not None and job.status in {"running", "waiting_input"}:
            with job._lock:
                job.status = "stopped"
            kill_process(job._proc)
            job.notify()
        return job

    def _append(self, job: Job, chunk: str) -> None:
        with job._lock:
            job.output = strip_ansi(job.output + chunk)
            if len(job.output) > MAX_OUTPUT_CHARS:
                job.output = job.output[-MAX_OUTPUT_CHARS:]
            job.prompt = detect_prompt(job.output)
            if job.prompt:
                job.status = "waiting_input"
            elif job.status == "waiting_input":
                job.status = "running"
        job.notify()

    def _pump(self, job: Job) -> None:
        proc = job._proc
        assert proc is not None and proc.stdout is not None
        decoder_buffer = b""
        try:
            while True:
                chunk = proc.stdout.read(1)
                if not chunk:
                    break
                decoder_buffer += chunk
                try:
                    text = decoder_buffer.decode("utf-8")
                    decoder_buffer = b""
                except UnicodeDecodeError:
                    if len(decoder_buffer) < 4:
                        continue
                    text = decoder_buffer.decode("utf-8", errors="replace")
                    decoder_buffer = b""
                self._append(job, strip_ansi(text))
            if decoder_buffer:
                self._append(job, strip_ansi(decoder_buffer.decode("utf-8", errors="replace")))
            returncode = proc.wait()
        except Exception as ex:
            returncode = 1
            with job._lock:
                job.error = str(ex)
        with job._lock:
            job.returncode = returncode
            job.prompt = None
            job.finished_at = datetime.now(timezone.utc).isoformat()
            if job.status != "stopped":
                if returncode == 0:
                    job.status = "succeeded"
                elif returncode == 130:
                    job.status = "cancelled"
                else:
                    job.status = "failed"
        job.notify()

    def wait_for_update(self, job: Job, timeout: float = 15.0) -> None:
        event = threading.Event()
        job._listeners.append(event)
        try:
            event.wait(timeout)
        finally:
            if event in job._listeners:
                job._listeners.remove(event)


jobs = JobManager()
