from __future__ import annotations

from typing import Any


GLOBAL_BOOL_OPTIONAL = {
    "use_ai": ("--use-ai", "--no-use-ai"),
    "captcha_handling": ("--handle-captcha", "--no-handle-captcha"),
}

GLOBAL_STORE_TRUE = {
    "use_kitty": "--use-kitty",
    "use_sixel": "--use-sixel",
    "captcha_manual": "--manual-captcha",
}

GLOBAL_VALUE = {
    "config_dir": "-c",
    "profile_id": "--profile",
    "api_delay": "--api-delay",
    "base_url": "--base-url",
    "user_agent": "--user-agent",
    "proxy_url": "--proxy-url",
    "openai_proxy_url": "--openai-proxy",
    "openai_delay": "--openai-delay",
    "openai_timeout": "--openai-timeout",
    "openai_connect_timeout": "--openai-connect-timeout",
    "captcha_lang": "--captcha-lang",
}

APPLY_BOOL_OPTIONAL = {
    "force_cover_letter": ("--force-cover-letter", "--no-force-cover-letter"),
    "ai_filter": ("--ai-filter", "--no-ai-filter"),
    "ai_letter": ("--ai-letter", "--no-ai-letter"),
    "ai_solver": ("--ai-solver", "--no-ai-solver"),
    "send_email": ("--send-email", "--no-send-email"),
    "skip_tests": ("--skip-tests", "--no-skip-tests"),
    "dry_run": ("--dry-run", "--no-dry-run"),
    "only_with_salary": ("--only-with-salary", "--no-only-with-salary"),
    "premium": ("--premium", "--no-premium"),
}

APPLY_STORE_TRUE = {
    "no_magic": "--no-magic",
}

APPLY_VALUE = {
    "resume_id": "--resume-id",
    "total_pages": "--total-pages",
    "excluded_filter": "--excluded-filter",
    "max_responses": "--max-responses",
    "text": "--search",
    "per_page": "--per-page",
    "order_by": "--order-by",
    "experience": "--experience",
    "schedule": "--schedule",
    "currency": "--currency",
    "salary": "--salary",
    "period": "--period",
    "date_from": "--date-from",
    "date_to": "--date-to",
    "top_lat": "--top-lat",
    "bottom_lat": "--bottom-lat",
    "left_lng": "--left-lng",
    "right_lng": "--right-lng",
    "sort_point_lat": "--sort-point-lat",
    "sort_point_lng": "--sort-point-lng",
}

APPLY_LIST = {
    "work_format": "--work-format",
    "employment": "--employment",
    "area": "--area",
    "metro": "--metro",
    "professional_role": "--professional-role",
    "industry": "--industry",
    "employer_id": "--employer-id",
    "excluded_employer_id": "--excluded-employer-id",
    "label": "--label",
    "search_field": "--search-field",
}

REPLY_BOOL_OPTIONAL = {
    "dry_run": ("--dry-run", "--no-dry-run"),
    "loop": ("--loop", "--no-loop"),
}

REPLY_STORE_TRUE = {
    "reply_chat_bots_only": "--reply-chat-bots-only",
}

REPLY_VALUE = {
    "resume_id": "--resume-id",
    "max_pages": "--max-pages",
}

CLEAR_BOOL_OPTIONAL = {
    "blacklist_discard": ("--blacklist-discard", "--no-blacklist-discard"),
}

CLEAR_STORE_TRUE = {
    "delete_chat": "--delete-chat",
    "dry_run": "--dry-run",
}

CLEAR_VALUE = {
    "older_than": "--older-than",
}


def _is_empty(value: Any) -> bool:
    if value is None:
        return True
    if isinstance(value, str) and value.strip() == "":
        return True
    if isinstance(value, (list, tuple)) and not value:
        return True
    return False


def _append_value(argv: list[str], flag: str, value: Any) -> None:
    if _is_empty(value):
        return
    argv.extend([flag, str(value)])


def _append_list(argv: list[str], flag: str, value: Any) -> None:
    if _is_empty(value):
        return
    if isinstance(value, str):
        items = [part.strip() for part in value.replace(",", " ").split() if part.strip()]
    else:
        items = [str(item).strip() for item in value if str(item).strip()]
    if not items:
        return
    argv.append(flag)
    argv.extend(items)


def _append_bool_optional(argv: list[str], flags: tuple[str, str], value: Any) -> None:
    if value is None or value == "":
        return
    if isinstance(value, str):
        lowered = value.strip().lower()
        if lowered in {"true", "1", "yes", "on"}:
            value = True
        elif lowered in {"false", "0", "no", "off"}:
            value = False
        else:
            return
    argv.append(flags[0] if bool(value) else flags[1])


def _append_store_true(argv: list[str], flag: str, value: Any) -> None:
    if value is True or (isinstance(value, str) and value.strip().lower() in {"true", "1", "yes", "on"}):
        argv.append(flag)


def build_global_argv(options: dict[str, Any] | None) -> list[str]:
    options = options or {}
    argv: list[str] = []
    verbosity = options.get("verbosity")
    if verbosity:
        argv.extend(["-v"] * int(verbosity))
    for key, flag in GLOBAL_VALUE.items():
        _append_value(argv, flag, options.get(key))
    for key, flags in GLOBAL_BOOL_OPTIONAL.items():
        _append_bool_optional(argv, flags, options.get(key))
    for key, flag in GLOBAL_STORE_TRUE.items():
        _append_store_true(argv, flag, options.get(key))
    return argv


def build_operation_argv(operation: str, params: dict[str, Any] | None) -> list[str]:
    params = params or {}
    argv = [operation]

    if operation in {"authorize", "auth", "login"}:
        username = (params.get("username") or "").strip()
        password = params.get("password")
        if username:
            argv.append(username)
        if password:
            argv.append(str(password))
        return argv

    if operation in {"apply-vacancies", "apply"}:
        for key, flag in APPLY_VALUE.items():
            _append_value(argv, flag, params.get(key))
        for key, flag in APPLY_LIST.items():
            _append_list(argv, flag, params.get(key))
        for key, flags in APPLY_BOOL_OPTIONAL.items():
            _append_bool_optional(argv, flags, params.get(key))
        for key, flag in APPLY_STORE_TRUE.items():
            _append_store_true(argv, flag, params.get(key))
        return argv

    if operation in {"reply-chats", "respond-chats"}:
        for key, flag in REPLY_VALUE.items():
            _append_value(argv, flag, params.get(key))
        for key, flags in REPLY_BOOL_OPTIONAL.items():
            _append_bool_optional(argv, flags, params.get(key))
        for key, flag in REPLY_STORE_TRUE.items():
            _append_store_true(argv, flag, params.get(key))
        return argv

    if operation == "clear-negotiations":
        for key, flag in CLEAR_VALUE.items():
            _append_value(argv, flag, params.get(key))
        for key, flags in CLEAR_BOOL_OPTIONAL.items():
            _append_bool_optional(argv, flags, params.get(key))
        for key, flag in CLEAR_STORE_TRUE.items():
            _append_store_true(argv, flag, params.get(key))
        return argv

    if operation in {"call-api", "api"}:
        if params.get("json"):
            argv.append("--json")
        method = (params.get("method") or "").strip()
        endpoint = (params.get("endpoint") or "").strip()
        extra = params.get("args") or []
        if isinstance(extra, str):
            extra = [part for part in extra.split() if part]
        if method:
            argv.append(method)
        if not endpoint:
            raise ValueError("Не указан endpoint API")
        argv.append(endpoint)
        argv.extend(str(item) for item in extra)
        raw_json = (params.get("raw_json") or "").strip()
        if raw_json:
            argv.append(raw_json)
        return argv

    if operation == "config":
        if params.get("show_path"):
            argv.append("-p")
            return argv
        if params.get("delete"):
            argv.extend(["-d", str(params["delete"])])
            return argv
        key = params.get("key")
        value = params.get("value")
        if key:
            argv.append(str(key))
            if value is not None and str(value) != "":
                argv.append(str(value))
        return argv

    if operation == "log":
        if params.get("clear"):
            argv.append("--clear")
        return argv

    return argv
