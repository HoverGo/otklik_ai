from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT_DIR / "data"
STATIC_DIR = Path(__file__).resolve().parent / "static"


def _load_env() -> None:
    load_dotenv(ROOT_DIR / ".env")


_load_env()


def _resolve_path(raw: str | None, *, default: Path | None = None) -> Path | None:
    if not raw:
        return default
    path = Path(raw).expanduser()
    if not path.is_absolute():
        path = (ROOT_DIR / path).resolve()
    else:
        path = path.resolve()
    return path


def default_cli_config_dir() -> Path:
    env_dir = os.getenv("HH_CONFIG_DIR") or os.getenv("CONFIG_DIR")
    if env_dir:
        return Path(env_dir).expanduser().resolve()
    if sys.platform == "win32":
        appdata = os.getenv("APPDATA") or str(Path.home() / "AppData" / "Roaming")
        return Path(appdata) / "hh-applicant-tool"
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "hh-applicant-tool"
    xdg = os.getenv("XDG_CONFIG_HOME")
    if xdg:
        return Path(xdg) / "hh-applicant-tool"
    return Path.home() / ".config" / "hh-applicant-tool"


class Settings:
    def __init__(self) -> None:
        self.root_dir = ROOT_DIR
        self.data_dir = DATA_DIR
        self.static_dir = STATIC_DIR
        self.cli_dir = _resolve_path(
            os.getenv("HH_CLI_DIR"),
            default=(ROOT_DIR.parent / "hh-applicant-tool").resolve(),
        )
        python_raw = os.getenv("HH_CLI_PYTHON", "").strip()
        self.cli_python = Path(python_raw).expanduser() if python_raw else Path(sys.executable)
        self.config_dir = default_cli_config_dir()
        self.host = os.getenv("HH_WEB_HOST", "127.0.0.1")
        self.port = int(os.getenv("HH_WEB_PORT", "8787"))

    @property
    def cli_src(self) -> Path:
        assert self.cli_dir is not None
        return self.cli_dir / "src"

    @property
    def cli_package(self) -> Path:
        return self.cli_src / "hh_applicant_tool"

    def profile_dir(self, profile_id: str) -> Path:
        pid = (profile_id or ".").strip() or "."
        return (self.config_dir / pid).resolve()

    def ensure_data_dir(self) -> Path:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        return self.data_dir


settings = Settings()
