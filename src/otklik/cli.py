from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path
from typing import Any

from .argv import build_global_argv, build_operation_argv
from .settings import settings


class CliError(RuntimeError):
    pass


def validate_cli() -> dict[str, Any]:
    cli_dir = settings.cli_dir
    python = settings.cli_python
    problems: list[str] = []
    if cli_dir is None or not cli_dir.exists():
        problems.append(f"Каталог CLI не найден: {cli_dir}")
    elif not settings.cli_package.exists():
        problems.append(
            f"В {cli_dir} нет пакета src/hh_applicant_tool. Проверьте HH_CLI_DIR."
        )
    if not python.exists():
        problems.append(f"Интерпретатор Python не найден: {python}")
    return {
        "ok": not problems,
        "cli_dir": str(cli_dir) if cli_dir else None,
        "cli_python": str(python),
        "cli_src": str(settings.cli_src),
        "problems": problems,
    }


def build_env() -> dict[str, str]:
    env = os.environ.copy()
    src = str(settings.cli_src)
    current = env.get("PYTHONPATH", "")
    env["PYTHONPATH"] = src if not current else src + os.pathsep + current
    env["PYTHONUNBUFFERED"] = "1"
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    env["CONFIG_DIR"] = str(settings.config_dir)
    return env


def build_command(
    operation: str | None = None,
    params: dict[str, Any] | None = None,
    global_options: dict[str, Any] | None = None,
    extra_argv: list[str] | None = None,
) -> list[str]:
    info = validate_cli()
    if not info["ok"]:
        raise CliError("; ".join(info["problems"]))

    cmd = [str(settings.cli_python), "-u", "-m", "hh_applicant_tool"]
    globals_ = dict(global_options or {})
    globals_.setdefault("config_dir", str(settings.config_dir))
    cmd.extend(build_global_argv(globals_))
    if extra_argv:
        cmd.extend(extra_argv)
    elif operation:
        cmd.extend(build_operation_argv(operation, params))
    return cmd


def run_cli(
    operation: str | None = None,
    params: dict[str, Any] | None = None,
    global_options: dict[str, Any] | None = None,
    extra_argv: list[str] | None = None,
    timeout: float | None = 60,
) -> dict[str, Any]:
    cmd = build_command(operation, params, global_options, extra_argv)
    completed = subprocess.run(
        cmd,
        cwd=str(settings.cli_dir),
        env=build_env(),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
    )
    return {
        "command": cmd,
        "returncode": completed.returncode,
        "stdout": completed.stdout,
        "stderr": completed.stderr,
        "ok": completed.returncode in (0, None),
    }


def popen_cli(
    operation: str,
    params: dict[str, Any] | None = None,
    global_options: dict[str, Any] | None = None,
) -> subprocess.Popen[bytes]:
    cmd = build_command(operation, params, global_options)
    kwargs: dict[str, Any] = {
        "cwd": str(settings.cli_dir),
        "env": build_env(),
        "stdin": subprocess.PIPE,
        "stdout": subprocess.PIPE,
        "stderr": subprocess.STDOUT,
        "bufsize": 0,
    }
    if sys.platform == "win32":
        kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
    return subprocess.Popen(cmd, **kwargs)


def kill_process(proc: subprocess.Popen[bytes]) -> None:
    if proc.poll() is not None:
        return
    if sys.platform == "win32":
        subprocess.run(
            ["taskkill", "/PID", str(proc.pid), "/T", "/F"],
            capture_output=True,
            check=False,
        )
        return
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()
