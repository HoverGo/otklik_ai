from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import tomlkit
from tomlkit.items import Table

from .settings import settings

DEFAULT_CONFIG = """\
[general]
# Юзер-агент браузера для посещения hh.ru
user_agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 YaBrowser/26.8.0.0 Safari/537.36"

[openai.default]
# URL до /chat/completions. Для Ollama обычно http://localhost:11434/v1
base_url = "http://localhost:11434/v1"
model = "qwen3-vl:8b"
# api_key = "..."
# proxy_url = "socks5h://localhost:1080"

[api_client]
delay = 5.0
"""

SECRET_KEYS = {"api_key", "password", "client_secret", "access_token", "refresh_token"}


def _read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def _write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def ensure_profile_config(profile_id: str) -> Path:
    path = config_path(profile_id)
    if not path.exists():
        path.write_text(DEFAULT_CONFIG, encoding="utf-8")
    return path


def list_profiles() -> list[dict[str, Any]]:
    settings.config_dir.mkdir(parents=True, exist_ok=True)
    ensure_profile_config(".")
    profiles = [
        {
            "id": ".",
            "name": "Основной",
            "path": str(settings.profile_dir(".")),
            "has_token": (settings.profile_dir(".") / "token.json").exists(),
            "has_config": (settings.profile_dir(".") / "config.toml").exists(),
        }
    ]
    for item in sorted(settings.config_dir.iterdir()):
        if not item.is_dir() or item.name.startswith("."):
            continue
        profiles.append(
            {
                "id": item.name,
                "name": item.name,
                "path": str(item),
                "has_token": (item / "token.json").exists(),
                "has_config": (item / "config.toml").exists(),
            }
        )
    return profiles


def create_profile(profile_id: str) -> dict[str, Any]:
    pid = profile_id.strip()
    if not pid or pid in {".", ".."} or any(ch in pid for ch in r'\/:*?"<>|'):
        raise ValueError("Некорректное имя профиля")
    path = settings.profile_dir(pid)
    path.mkdir(parents=True, exist_ok=True)
    config_path = path / "config.toml"
    if not config_path.exists():
        config_path.write_text(DEFAULT_CONFIG, encoding="utf-8")
    return {"id": pid, "path": str(path)}


def delete_profile(profile_id: str) -> None:
    if profile_id in {"", "."}:
        raise ValueError("Основной профиль удалить нельзя")
    path = settings.profile_dir(profile_id)
    if not path.exists():
        raise FileNotFoundError(profile_id)
    for child in path.iterdir():
        if child.is_file():
            child.unlink()
        elif child.is_dir():
            raise ValueError("В профиле есть вложенные каталоги, удалите их вручную")
    path.rmdir()


def config_path(profile_id: str) -> Path:
    path = settings.profile_dir(profile_id)
    path.mkdir(parents=True, exist_ok=True)
    return path / "config.toml"


def read_config_text(profile_id: str) -> str:
    path = config_path(profile_id)
    if not path.exists():
        path.write_text(DEFAULT_CONFIG, encoding="utf-8")
    return path.read_text(encoding="utf-8")


def write_config_text(profile_id: str, text: str) -> None:
    tomlkit.parse(text)
    path = config_path(profile_id)
    path.write_text(text, encoding="utf-8")


def _plain(value: Any) -> Any:
    if hasattr(value, "unwrap"):
        return value.unwrap()
    return value


def read_config_data(profile_id: str) -> dict[str, Any]:
    text = read_config_text(profile_id)
    doc = tomlkit.parse(text)
    return json.loads(json.dumps(_plain(doc), ensure_ascii=False, default=str))


def _ensure_table(doc: Any, keys: list[str]) -> Any:
    current = doc
    for key in keys:
        if key not in current or not isinstance(current[key], (dict, Table)):
            current[key] = tomlkit.table()
        current = current[key]
    return current


def update_config_values(profile_id: str, values: dict[str, Any]) -> dict[str, Any]:
    path = config_path(profile_id)
    text = read_config_text(profile_id)
    doc = tomlkit.parse(text)
    for dotted, value in values.items():
        parts = dotted.split(".")
        table = _ensure_table(doc, parts[:-1]) if len(parts) > 1 else doc
        last = parts[-1]
        if value is None:
            if last in table:
                del table[last]
            continue
        table[last] = value
    path.write_text(tomlkit.dumps(doc), encoding="utf-8")
    return read_config_data(profile_id)


def token_status(profile_id: str) -> dict[str, Any]:
    token_file = settings.profile_dir(profile_id) / "token.json"
    cookies_file = settings.profile_dir(profile_id) / "cookies.txt"
    log_file = settings.profile_dir(profile_id) / "log.txt"
    authorized = False
    if token_file.exists():
        try:
            payload = json.loads(token_file.read_text(encoding="utf-8"))
            token = payload.get("token") or {}
            authorized = bool(token.get("access_token"))
        except json.JSONDecodeError:
            authorized = False
    return {
        "authorized": authorized,
        "has_cookies": cookies_file.exists() and cookies_file.stat().st_size > 0,
        "has_log": log_file.exists(),
        "config_path": str(config_path(profile_id)),
        "profile_path": str(settings.profile_dir(profile_id)),
        "log_path": str(log_file),
    }


def read_log(profile_id: str, *, tail: int = 400) -> str:
    path = settings.profile_dir(profile_id) / "log.txt"
    if not path.exists():
        return ""
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    return "\n".join(lines[-tail:])


def clear_log(profile_id: str) -> None:
    path = settings.profile_dir(profile_id) / "log.txt"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("", encoding="utf-8")


def wrapper_state_path() -> Path:
    return settings.ensure_data_dir() / "state.json"


def read_wrapper_state() -> dict[str, Any]:
    return _read_json(
        wrapper_state_path(),
        {"active_profile": ".", "global_options": {"verbosity": 1, "use_ai": True}},
    )


def write_wrapper_state(data: dict[str, Any]) -> dict[str, Any]:
    current = read_wrapper_state()
    current.update(data)
    _write_json(wrapper_state_path(), current)
    return current


def presets_path() -> Path:
    return settings.ensure_data_dir() / "presets.json"


def read_presets() -> dict[str, Any]:
    return _read_json(presets_path(), {"apply": {}, "last_apply": {}})


def write_presets(data: dict[str, Any]) -> dict[str, Any]:
    _write_json(presets_path(), data)
    return data
