const state = {
  status: null,
  view: "dashboard",
  jobId: null,
  eventSource: null,
  presets: { apply: {}, last_apply: {} },
  config: { text: "", data: {} },
};

const titles = {
  dashboard: ["Главная", "Статус сессии, движка и быстрые действия"],
  auth: ["Авторизация", "Вход по SMS/email или паролю, проверка whoami и выход"],
  resumes: ["Резюме", "Список резюме и обновление даты публикации"],
  apply: ["Отклики", "Все параметры apply-vacancies, пресеты и dry-run"],
  chats: ["Автоответчик", "reply-chats: цикл, dry-run и фильтр по резюме"],
  clear: ["Очистка откликов", "Удаление отказов и старых переговоров"],
  config: ["Настройки", "Форма и TOML-редактор config.toml с сохранением комментариев при точечных правках"],
  logs: ["Логи", "Просмотр и очистка log.txt текущего профиля"],
  api: ["API", "Произвольные запросы через call-api"],
  schedule: ["Расписание", "Автозапуск откликов, обновления резюме и автоответчика"],
  console: ["Консоль", "Свободный запуск любой команды CLI"],
};

const $ = (id) => document.getElementById(id);

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { detail: text }; }
  if (!response.ok) {
    throw new Error(data?.detail || data?.message || text || "Ошибка запроса");
  }
  return data;
}

function showBanner(message, kind = "bad") {
  const banner = $("banner");
  if (!message) {
    banner.classList.add("hidden");
    banner.textContent = "";
    return;
  }
  banner.className = `banner ${kind}`;
  banner.textContent = message;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function field(name, label, value = "", extra = "") {
  return `<label class="field">${label}<input name="${name}" value="${value ?? ""}" ${extra}></label>`;
}

function area(name, label, value = "") {
  return `<label class="field">${label}<textarea name="${name}">${value ?? ""}</textarea></label>`;
}

function selectField(name, label, options, value = "") {
  const items = options.map(([val, text]) => `<option value="${val}" ${String(value) === String(val) ? "selected" : ""}>${text}</option>`).join("");
  return `<label class="field">${label}<select name="${name}">${items}</select></label>`;
}

function check(name, label, checked = false) {
  return `<label class="check"><input type="checkbox" name="${name}" ${checked ? "checked" : ""}> ${label}</label>`;
}

function checkGroup(name, options, selected = []) {
  const selectedSet = new Set(listParam(selected));
  return `<div class="checks">${options.map(([value, label]) => `
    <label class="check">
      <input type="checkbox" name="${name}" value="${value}" ${selectedSet.has(String(value)) ? "checked" : ""}>
      ${label}
    </label>
  `).join("")}</div>`;
}

function triState(value) {
  if (value === true || value === "true") return "true";
  if (value === false || value === "false") return "false";
  return "";
}

function listParam(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  return splitList(value);
}

function formValues(form) {
  const data = {};
  const fd = new FormData(form);
  for (const [key, value] of fd.entries()) data[key] = value;
  const checkboxNames = new Set(
    [...form.querySelectorAll("input[type=checkbox]")].map((input) => input.name)
  );
  checkboxNames.forEach((name) => {
    const group = [...form.querySelectorAll(`input[type=checkbox][name="${CSS.escape(name)}"]`)];
    if (group.length > 1 || (group[0] && group[0].value && group[0].value !== "on")) {
      data[name] = group.filter((input) => input.checked).map((input) => input.value);
    } else if (group[0]) {
      data[name] = group[0].checked;
    }
  });
  form.querySelectorAll("select[data-tristate]").forEach((input) => {
    data[input.name] = input.value === "" ? null : input.value === "true";
  });
  return data;
}

function emptyToNull(value) {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  return value;
}

function splitList(value) {
  if (!value) return [];
  return String(value).split(/[,\s]+/).map((item) => item.trim()).filter(Boolean);
}

function nested(data, path, fallback = "") {
  return path.split(".").reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), data) ?? fallback;
}

async function refreshStatus() {
  state.status = await api("/api/status");
  state.presets = await api("/api/presets");
  renderChrome();
  renderView();
}

function renderChrome() {
  const cli = state.status.cli;
  const session = state.status.session;
  $("cliBadge").textContent = cli.ok ? "CLI подключён" : "CLI не найден";
  $("cliBadge").className = `badge ${cli.ok ? "ok" : "bad"}`;
  $("authBadge").textContent = session.authorized ? "авторизован" : "нет токена";
  $("authBadge").className = `badge ${session.authorized ? "ok" : "warn"}`;
  if (!cli.ok) showBanner((cli.problems || []).join(" "));
  else showBanner("");

  const select = $("profileSelect");
  select.innerHTML = state.status.profiles.map((profile) => {
    const selected = profile.id === state.status.profile ? "selected" : "";
    return `<option value="${profile.id}" ${selected}>${profile.name}</option>`;
  }).join("");
}

function setView(view) {
  state.view = view;
  document.querySelectorAll("#nav button").forEach((btn) => btn.classList.toggle("active", btn.dataset.view === view));
  document.querySelectorAll(".view").forEach((section) => section.classList.add("hidden"));
  $(`view-${view}`).classList.remove("hidden");
  $("pageTitle").textContent = titles[view][0];
  $("pageSubtitle").textContent = titles[view][1];
  renderView();
}

function renderView() {
  const view = state.view;
  const renderers = {
    dashboard: renderDashboard,
    auth: renderAuth,
    resumes: renderResumes,
    apply: renderApply,
    chats: renderChats,
    clear: renderClear,
    config: renderConfig,
    logs: renderLogs,
    api: renderApi,
    schedule: renderSchedule,
    console: renderConsole,
  };
  renderers[view]();
}

function jobButtons() {
  return (state.status.jobs || []).map((job) => `
    <tr>
      <td>${job.operation}</td>
      <td>${job.status}</td>
      <td>${job.created_at}</td>
      <td><button class="ghost" data-open-job="${job.id}">Открыть</button></td>
    </tr>
  `).join("") || `<tr><td colspan="4" class="muted">Задач пока нет</td></tr>`;
}

function renderDashboard() {
  const session = state.status.session;
  const globals = state.status.state.global_options || {};
  $("view-dashboard").innerHTML = `
    <div class="grid cols-3">
      <article class="card">
        <h3>CLI</h3>
        <p class="muted">${state.status.cli.cli_dir || ""}</p>
        <p>Python: ${state.status.cli.cli_python || ""}</p>
      </article>
      <article class="card">
        <h3>Профиль</h3>
        <p>${session.profile_path}</p>
        <p>Конфиг: ${session.config_path}</p>
      </article>
      <article class="card">
        <h3>Сессия</h3>
        <p>${session.authorized ? "Токен найден" : "Нужна авторизация"}</p>
        <p>${session.has_cookies ? "Cookies сохранены" : "Cookies нет"}</p>
      </article>
    </div>
    <div class="grid cols-2" style="margin-top:16px">
      <article class="card stack">
        <h3>Быстрые действия</h3>
        <div class="row">
          <button data-run="whoami">whoami</button>
          <button data-run="list-resumes">Список резюме</button>
          <button data-run="update-resumes">Обновить резюме</button>
          <button class="secondary" data-run="reply-chats">Автоответчик</button>
        </div>
        <p class="help">Команды выполняются тем же CLI, что лежит в HH_CLI_DIR. Вывод появится в панели внизу справа.</p>
      </article>
      <article class="card">
        <h3>Глобальные флаги</h3>
        <form id="globalForm" class="stack">
          ${selectField("verbosity", "Подробность логов -v", [["0","обычный"],["1","-v"],["2","-vv"]], globals.verbosity ?? 1)}
          ${selectField("use_ai", "AI", [["true","включён"],["false","--no-use-ai"]], String(globals.use_ai ?? true))}
          ${field("proxy_url", "Прокси --proxy-url", globals.proxy_url || "")}
          ${selectField("captcha_lang", "Язык капчи", [["","по умолчанию"],["RU","RU"],["EN","EN"]], globals.captcha_lang || "")}
          <div class="checks">
            ${check("captcha_manual", "Ручная капча --manual-captcha", !!globals.captcha_manual)}
            ${check("use_kitty", "Kitty", !!globals.use_kitty)}
          </div>
          <button type="submit">Сохранить флаги</button>
        </form>
      </article>
    </div>
    <article class="card" style="margin-top:16px">
      <h3>Задачи</h3>
      <table class="table"><thead><tr><th>Операция</th><th>Статус</th><th>Старт</th><th></th></tr></thead><tbody>${jobButtons()}</tbody></table>
    </article>
  `;
  $("globalForm").onsubmit = async (event) => {
    event.preventDefault();
    const values = formValues(event.target);
    values.verbosity = Number(values.verbosity || 0);
    values.use_ai = values.use_ai === "true";
    await api("/api/state", { method: "PUT", body: JSON.stringify({ global_options: values }) });
    await refreshStatus();
  };
}

function renderAuth() {
  $("view-auth").innerHTML = `
    <div class="grid cols-2">
      <article class="card">
        <h3>Вход</h3>
        <form id="authForm" class="stack">
          ${field("username", "Телефон или email", "", "required")}
          ${field("password", "Пароль, если вход не по коду", "", "type=password")}
          <p class="help">Если пароль пустой, CLI запросит одноразовый код. Его можно ввести в панели задачи.</p>
          <button type="submit">Авторизоваться</button>
        </form>
      </article>
      <article class="card stack">
        <h3>Сессия</h3>
        <button data-run="whoami">Проверить whoami</button>
        <button class="danger" data-run="logout">Выйти logout</button>
      </article>
    </div>
  `;
  $("authForm").onsubmit = async (event) => {
    event.preventDefault();
    const values = formValues(event.target);
    await startJob("authorize", {
      username: values.username,
      password: emptyToNull(values.password),
    });
  };
}

function renderResumes() {
  $("view-resumes").innerHTML = `
    <article class="card stack">
      <div class="row">
        <button data-run="list-resumes">Показать резюме</button>
        <button class="secondary" data-run="update-resumes">Обновить все резюме</button>
      </div>
      <p class="help">Список и результат обновления появятся в панели вывода. ID резюме можно скопировать для откликов и автоответчика.</p>
    </article>
  `;
}

function applyFormHtml(params = {}) {
  const ids = (value) => listParam(value).join(" ");
  return `
    <form id="applyForm" class="stack">
      <section class="form-section">
        <h3>Основные параметры</h3>
        <div class="grid cols-2">
          ${field("text", "Поиск", params.text || "")}
          ${field("resume_id", "ID резюме", params.resume_id || "")}
          ${field("excluded_filter", "Исключающая регулярка по названию и описанию", params.excluded_filter || "")}
          ${field("max_responses", "Максимум откликов", params.max_responses || "", "type=number")}
          ${field("total_pages", "Страниц поиска", params.total_pages || 20, "type=number")}
          ${field("per_page", "Вакансий на странице", params.per_page || 100, "type=number")}
        </div>
      </section>

      <section class="form-section">
        <h3>Фильтры поиска</h3>
        <div class="grid cols-2">
          ${selectField("order_by", "Сортировка", [["","по умолчанию"],["publication_time","дата"],["salary_desc","зарплата ↓"],["salary_asc","зарплата ↑"],["relevance","релевантность"],["distance","расстояние"]], params.order_by || "")}
          ${selectField("experience", "Опыт", [["","любой"],["noExperience","нет опыта"],["between1And3","1–3 года"],["between3And6","3–6 лет"],["moreThan6","больше 6 лет"]], params.experience || "")}
          ${selectField("schedule", "График", [["","любой"],["fullDay","полный день"],["shift","сменный"],["flexible","гибкий"],["remote","удалёнка"],["flyInFlyOut","вахта"]], params.schedule || "")}
          ${field("salary", "Зарплата от", params.salary || "", "type=number")}
          ${selectField("currency", "Валюта", [["","любая"],["RUR","RUR"],["USD","USD"],["EUR","EUR"]], params.currency || "")}
          ${field("period", "За N дней", params.period || "", "type=number")}
          ${field("area", "Регионы, id через пробел", ids(params.area))}
          ${field("metro", "Метро, id через пробел", ids(params.metro))}
          ${field("date_from", "Дата публикации с", params.date_from || "", "type=date")}
          ${field("date_to", "Дата публикации по", params.date_to || "", "type=date")}
        </div>
        <p class="field-hint">Регионы: 113 — Россия, 1 — Москва, 2 — Санкт-Петербург. ID метро можно взять из справочника HH.</p>
        <div class="grid cols-2">
          <div>
            <div class="field-hint" style="margin-bottom:8px">Формат работы</div>
            ${checkGroup("work_format", [["REMOTE","Удалённо"],["HYBRID","Гибрид"],["ON_SITE","На месте работодателя"],["FIELD_WORK","Разъездная"]], params.work_format)}
          </div>
          <div>
            <div class="field-hint" style="margin-bottom:8px">Тип занятости</div>
            ${checkGroup("employment", [["full","Полная"],["part","Частичная"],["project","Проектная"],["volunteer","Волонтёрство"],["probation","Стажировка"]], params.employment)}
          </div>
        </div>
        <div class="grid cols-2">
          <div>
            <div class="field-hint" style="margin-bottom:8px">Где искать текст запроса</div>
            ${checkGroup("search_field", [["name","В названии вакансии"],["company_name","В названии компании"],["description","В описании"]], params.search_field)}
          </div>
          <div>
            <div class="field-hint" style="margin-bottom:8px">Метки вакансий</div>
            ${checkGroup("label", [
              ["not_from_agency","Без агентств"],
              ["with_address","Только с адресом"],
              ["accept_handicapped","Для людей с инвалидностью"],
              ["accredited_it","Аккредитованные ИТ-компании"],
              ["low_performance","Меньше 10 откликов"],
              ["internship","Только стажировки"],
              ["accept_kids","Доступно с 14 лет"],
              ["accept_teens","Доступно с 16 лет"],
            ], params.label)}
          </div>
        </div>
      </section>

      <section class="form-section">
        <h3>Компании и специализации</h3>
        <div class="grid cols-2">
          ${field("employer_id", "Только эти работодатели, id через пробел", ids(params.employer_id))}
          ${field("excluded_employer_id", "Исключить компании, id через пробел", ids(params.excluded_employer_id))}
          ${field("professional_role", "Профессиональные роли, id через пробел", ids(params.professional_role))}
          ${field("industry", "Индустрии, id через пробел", ids(params.industry))}
        </div>
        <p class="field-hint">ID компании есть в адресе страницы работодателя на hh.ru, например hh.ru/employer/1455.</p>
      </section>

      <section class="form-section">
        <h3>Как откликаться</h3>
        <div class="grid cols-3">
          ${selectField("ai_filter", "AI-фильтр вакансий", [["","из конфига"],["true","да"],["false","нет"]], triState(params.ai_filter))}
          ${selectField("ai_letter", "AI-письмо", [["","из конфига"],["true","да"],["false","нет"]], triState(params.ai_letter))}
          ${selectField("ai_solver", "AI-решение тестов", [["","из конфига"],["true","да"],["false","нет"]], triState(params.ai_solver))}
        </div>
        <div class="checks">
          ${check("dry_run", "Dry-run, без реальных откликов", !!params.dry_run)}
          ${check("send_email", "Письмо работодателю на email", !!params.send_email)}
          ${check("skip_tests", "Пропускать тесты", !!params.skip_tests)}
          ${check("force_cover_letter", "Всегда слать сопроводительное", params.force_cover_letter !== false)}
          ${check("only_with_salary", "Только с зарплатой", !!params.only_with_salary)}
          ${check("premium", "Только премиум", !!params.premium)}
          ${check("no_magic", "Отключить авторазбор запроса", !!params.no_magic)}
        </div>
      </section>

      <details>
        <summary>Геофильтр и сортировка по расстоянию</summary>
        <div class="grid cols-2" style="margin-top:12px">
          ${field("top_lat", "Верхняя широта", params.top_lat || "")}
          ${field("bottom_lat", "Нижняя широта", params.bottom_lat || "")}
          ${field("left_lng", "Левая долгота", params.left_lng || "")}
          ${field("right_lng", "Правая долгота", params.right_lng || "")}
          ${field("sort_point_lat", "Точка сортировки, широта", params.sort_point_lat || "")}
          ${field("sort_point_lng", "Точка сортировки, долгота", params.sort_point_lng || "")}
        </div>
      </details>
      <div class="row">
        <button type="submit">Запустить отклики</button>
        <input id="presetName" placeholder="Имя пресета" style="max-width:220px">
        <button type="button" id="savePresetBtn" class="secondary">Сохранить пресет</button>
      </div>
    </form>
  `;
}

function collectApplyParams(form) {
  const values = formValues(form);
  return {
    text: emptyToNull(values.text),
    resume_id: emptyToNull(values.resume_id),
    excluded_filter: emptyToNull(values.excluded_filter),
    max_responses: emptyToNull(values.max_responses),
    total_pages: emptyToNull(values.total_pages),
    per_page: emptyToNull(values.per_page),
    order_by: emptyToNull(values.order_by),
    experience: emptyToNull(values.experience),
    schedule: emptyToNull(values.schedule),
    salary: emptyToNull(values.salary),
    currency: emptyToNull(values.currency),
    area: listParam(values.area),
    metro: listParam(values.metro),
    period: emptyToNull(values.period),
    work_format: listParam(values.work_format),
    employment: listParam(values.employment),
    professional_role: listParam(values.professional_role),
    industry: listParam(values.industry),
    employer_id: listParam(values.employer_id),
    excluded_employer_id: listParam(values.excluded_employer_id),
    label: listParam(values.label),
    search_field: listParam(values.search_field),
    date_from: emptyToNull(values.date_from),
    date_to: emptyToNull(values.date_to),
    top_lat: emptyToNull(values.top_lat),
    bottom_lat: emptyToNull(values.bottom_lat),
    left_lng: emptyToNull(values.left_lng),
    right_lng: emptyToNull(values.right_lng),
    sort_point_lat: emptyToNull(values.sort_point_lat),
    sort_point_lng: emptyToNull(values.sort_point_lng),
    dry_run: !!values.dry_run,
    send_email: !!values.send_email,
    skip_tests: !!values.skip_tests,
    force_cover_letter: !!values.force_cover_letter,
    only_with_salary: values.only_with_salary ? true : null,
    premium: values.premium ? true : null,
    no_magic: !!values.no_magic,
    ai_filter: values.ai_filter === "" ? null : values.ai_filter === "true",
    ai_letter: values.ai_letter === "" ? null : values.ai_letter === "true",
    ai_solver: values.ai_solver === "" ? null : values.ai_solver === "true",
  };
}

function applyPresetButtons() {
  const names = Object.keys(state.presets.apply || {});
  if (!names.length) return '<span class="muted">Пресетов пока нет</span>';
  return names.map((name) => {
    const safe = escapeHtml(name);
    return `<span class="preset-chip">
      <button type="button" class="ghost" data-preset="${safe}">${safe}</button>
      <button type="button" class="ghost preset-delete" data-delete-preset="${safe}" title="Удалить пресет" aria-label="Удалить пресет ${safe}">×</button>
    </span>`;
  }).join("");
}

function refreshPresetRow() {
  const row = $("view-apply").querySelector(".card > .row");
  if (row) row.innerHTML = applyPresetButtons();
}

function bindApplyForm() {
  $("applyForm").onsubmit = async (event) => {
    event.preventDefault();
    await startJob("apply-vacancies", collectApplyParams(event.target));
  };
  $("savePresetBtn").onclick = async () => {
    const name = $("presetName").value.trim();
    if (!name) return alert("Укажите имя пресета");
    state.presets = await api("/api/presets", { method: "PUT", body: JSON.stringify({ name, params: collectApplyParams($("applyForm")) }) });
    refreshPresetRow();
  };
}

function renderApply() {
  const last = state.presets.last_apply || {};
  $("view-apply").innerHTML = `
    <article class="card stack">
      <div class="row">${applyPresetButtons()}</div>
      ${applyFormHtml(last)}
    </article>
  `;
  bindApplyForm();
}

function renderChats() {
  $("view-chats").innerHTML = `
    <article class="card">
      <form id="chatsForm" class="stack">
        ${field("resume_id", "ID резюме, пусто = все")}
        ${field("max_pages", "Максимум страниц чатов", 20, "type=number")}
        <div class="checks">
          ${check("loop", "Крутиться в цикле", true)}
          ${check("dry_run", "Dry-run", false)}
          ${check("reply_chat_bots_only", "Отвечать только ботам", false)}
        </div>
        <button type="submit">Запустить автоответчик</button>
      </form>
    </article>
  `;
  $("chatsForm").onsubmit = async (event) => {
    event.preventDefault();
    const values = formValues(event.target);
    await startJob("reply-chats", {
      resume_id: emptyToNull(values.resume_id),
      max_pages: emptyToNull(values.max_pages),
      loop: !!values.loop,
      dry_run: !!values.dry_run,
      reply_chat_bots_only: !!values.reply_chat_bots_only,
    });
  };
}

function renderClear() {
  $("view-clear").innerHTML = `
    <article class="card">
      <form id="clearForm" class="stack">
        ${field("older_than", "Удалять отклики старше N дней, иначе только отказы", "", "type=number")}
        <div class="checks">
          ${check("blacklist_discard", "Блокировать работодателя за отказ", false)}
          ${check("delete_chat", "Удалять чат", false)}
          ${check("dry_run", "Dry-run", true)}
        </div>
        <button type="submit">Запустить очистку</button>
      </form>
    </article>
  `;
  $("clearForm").onsubmit = async (event) => {
    event.preventDefault();
    const values = formValues(event.target);
    await startJob("clear-negotiations", {
      older_than: emptyToNull(values.older_than),
      blacklist_discard: !!values.blacklist_discard,
      delete_chat: !!values.delete_chat,
      dry_run: !!values.dry_run,
    });
  };
}

async function renderConfig() {
  state.config = await api("/api/config");
  const data = state.config.data || {};
  $("view-config").innerHTML = `
    <div class="grid cols-2 config-layout">
      <article class="card">
        <h3>Основные параметры</h3>
        <form id="configForm" class="stack">
          ${field("general.user_agent", "User-Agent", nested(data, "general.user_agent"))}
          ${field("general.proxy_url", "Прокси HH", nested(data, "general.proxy_url"))}
          ${field("general.base_url", "Базовый URL сайта", nested(data, "general.base_url", "https://hh.ru"))}
          ${field("general.github_profile_url", "GitHub", nested(data, "general.github_profile_url"))}
          ${field("general.telegram_personal_account", "Telegram", nested(data, "general.telegram_personal_account"))}
          ${field("openai.default.base_url", "OpenAI base_url", nested(data, "openai.default.base_url"))}
          ${field("openai.default.model", "Модель", nested(data, "openai.default.model"))}
          ${field("openai.default.api_key", "API key", nested(data, "openai.default.api_key"), "type=password")}
          ${field("openai.default.proxy_url", "Прокси AI", nested(data, "openai.default.proxy_url"))}
          ${field("openai.captcha.model", "Модель капчи", nested(data, "openai.captcha.model"))}
          ${field("api_client.delay", "Задержка API", nested(data, "api_client.delay", 5))}
          ${field("smtp.host", "SMTP host", nested(data, "smtp.host"))}
          ${field("smtp.port", "SMTP port", nested(data, "smtp.port"))}
          ${field("smtp.user", "SMTP user", nested(data, "smtp.user"))}
          ${field("smtp.password", "SMTP password", nested(data, "smtp.password"), "type=password")}
          ${area("general.cover_letter", "Шаблон письма без AI", nested(data, "general.cover_letter"))}
          ${area("general.cover_letter_prompt", "Промпт сопроводительного", nested(data, "general.cover_letter_prompt"))}
          ${area("general.ai_filter_prompt", "Промпт AI-фильтра", nested(data, "general.ai_filter_prompt"))}
          ${area("general.reply_chat_user_prompt", "Промпт ответа в чате", nested(data, "general.reply_chat_user_prompt"))}
          <div class="checks">
            ${check("openai.captcha.enabled", "AI для капчи", nested(data, "openai.captcha.enabled", true) !== false)}
            ${check("openai.cover_letter.enabled", "AI для писем", nested(data, "openai.cover_letter.enabled", true) !== false)}
            ${check("openai.test_solver.enabled", "AI для тестов", nested(data, "openai.test_solver.enabled", true) !== false)}
            ${check("openai.vacancy_filter.enabled", "AI-фильтр", nested(data, "openai.vacancy_filter.enabled", true) !== false)}
            ${check("openai.reply_chat.enabled", "AI для чатов", nested(data, "openai.reply_chat.enabled", true) !== false)}
            ${check("general.reply_chat_bots_only", "В чатах отвечать только ботам", !!nested(data, "general.reply_chat_bots_only", false))}
          </div>
          <button type="submit">Сохранить форму в config.toml</button>
        </form>
      </article>
      <article class="card stack">
        <h3>Полный TOML</h3>
        <p class="help">${state.config.path}</p>
        <textarea id="configText" class="toml-editor">${state.config.text.replaceAll("<", "&lt;")}</textarea>
        <button id="saveTomlBtn">Сохранить TOML как есть</button>
      </article>
    </div>
  `;
  $("configForm").onsubmit = async (event) => {
    event.preventDefault();
    const values = formValues(event.target);
    const payload = {};
    for (const [key, value] of Object.entries(values)) {
      if (typeof value === "boolean") payload[key] = value;
      else if (value !== "") payload[key] = key.endsWith("delay") || key.endsWith("port") ? Number(value) : value;
    }
    await api("/api/config/values", { method: "PUT", body: JSON.stringify({ values: payload }) });
    await renderConfig();
  };
  $("saveTomlBtn").onclick = async () => {
    await api("/api/config/text", { method: "PUT", body: JSON.stringify({ text: $("configText").value }) });
    await renderConfig();
  };
}

async function renderLogs() {
  const logs = await api("/api/logs");
  $("view-logs").innerHTML = `
    <article class="card stack">
      <div class="row">
        <button id="reloadLogsBtn" class="secondary">Обновить</button>
        <button id="clearLogsBtn" class="danger">Очистить лог</button>
      </div>
      <pre class="terminal">${(logs.text || "Лог пуст").replaceAll("<", "&lt;")}</pre>
    </article>
  `;
  $("reloadLogsBtn").onclick = renderLogs;
  $("clearLogsBtn").onclick = async () => {
    await api("/api/logs/clear", { method: "POST" });
    await renderLogs();
  };
}

function renderApi() {
  $("view-api").innerHTML = `
    <article class="card">
      <form id="apiForm" class="stack">
        ${selectField("method", "Метод", [["GET","GET"],["POST","POST"],["PUT","PUT"],["PATCH","PATCH"],["DELETE","DELETE"]], "GET")}
        ${field("endpoint", "Endpoint, например /me или /vacancies", "/me")}
        ${field("args", "Параметры key=value через пробел")}
        ${area("raw_json", "JSON-тело, если нужно")}
        ${check("json", "Принудительно JSON -j", false)}
        <button type="submit">Вызвать API</button>
      </form>
    </article>
  `;
  $("apiForm").onsubmit = async (event) => {
    event.preventDefault();
    const values = formValues(event.target);
    await startJob("call-api", {
      method: values.method,
      endpoint: values.endpoint,
      args: values.args,
      raw_json: values.raw_json,
      json: !!values.json,
    });
  };
}

function renderSchedule() {
  const scheduler = state.status.scheduler || { jobs: {} };
  const jobs = scheduler.jobs || {};
  const block = (name, title) => {
    const item = jobs[name] || {};
    return `
      <article class="card stack">
        <h3>${title}</h3>
        ${check(`${name}.enabled`, "Включено", !!item.enabled)}
        ${name === "reply-chats" ? `<p class="help">Автоответчик перезапускается, если процесс остановился.</p>` : field(`${name}.interval_minutes`, "Интервал, минуты", item.interval_minutes || 60, "type=number")}
      </article>
    `;
  };
  $("view-schedule").innerHTML = `
    <form id="scheduleForm" class="grid">
      <div class="grid cols-3">
        ${block("apply-vacancies", "Отклики")}
        ${block("update-resumes", "Обновление резюме")}
        ${block("reply-chats", "Автоответчик")}
      </div>
      <p class="help">Для откликов используются последние параметры со страницы «Отклики». Сначала проверьте dry-run.</p>
      <button type="submit">Сохранить расписание</button>
    </form>
  `;
  $("scheduleForm").onsubmit = async (event) => {
    event.preventDefault();
    const values = formValues(event.target);
    const payload = {
      profile_id: state.status.profile,
      jobs: {
        "apply-vacancies": {
          enabled: !!values["apply-vacancies.enabled"],
          interval_minutes: Number(values["apply-vacancies.interval_minutes"] || 1440),
          params: state.presets.last_apply || { dry_run: true, total_pages: 1, per_page: 3 },
        },
        "update-resumes": {
          enabled: !!values["update-resumes.enabled"],
          interval_minutes: Number(values["update-resumes.interval_minutes"] || 240),
          params: {},
        },
        "reply-chats": {
          enabled: !!values["reply-chats.enabled"],
          keep_running: true,
          interval_minutes: 0,
          params: { loop: true },
        },
      },
    };
    await api("/api/scheduler", { method: "PUT", body: JSON.stringify(payload) });
    await refreshStatus();
  };
}

function renderConsole() {
  $("view-console").innerHTML = `
    <article class="card stack">
      <form id="consoleForm" class="stack">
        ${field("operation", "Операция", "whoami")}
        ${area("params", "JSON параметров операции", "{}")}
        <button type="submit">Запустить</button>
      </form>
      <pre class="terminal">${(state.status.help || "").replaceAll("<", "&lt;")}</pre>
    </article>
  `;
  $("consoleForm").onsubmit = async (event) => {
    event.preventDefault();
    const values = formValues(event.target);
    let params = {};
    try { params = JSON.parse(values.params || "{}"); } catch { return alert("Некорректный JSON"); }
    await startJob(values.operation, params);
  };
}

async function startJob(operation, params = {}) {
  const job = await api("/api/jobs", {
    method: "POST",
    body: JSON.stringify({ operation, params, profile_id: state.status.profile }),
  });
  openJob(job.id);
}

function openJob(jobId) {
  state.jobId = jobId;
  $("jobDrawer").classList.remove("hidden");
  if (state.eventSource) state.eventSource.close();
  state.eventSource = new EventSource(`/api/jobs/${jobId}/stream`);
  state.eventSource.onmessage = (event) => {
    const job = JSON.parse(event.data);
    $("jobTitle").textContent = `${job.operation} · ${job.id}`;
    $("jobStatus").textContent = job.status;
    $("jobStatus").className = `badge ${job.status === "succeeded" ? "ok" : job.status === "failed" ? "bad" : "warn"}`;
    $("jobOutput").textContent = job.output || "";
    $("jobOutput").scrollTop = $("jobOutput").scrollHeight;
    const waiting = job.status === "waiting_input" && job.prompt;
    $("promptForm").classList.toggle("hidden", !waiting);
    if (waiting) {
      $("promptLabel").textContent = job.prompt.prompt;
      $("promptInput").focus();
    }
    if (!["running", "waiting_input"].includes(job.status)) {
      state.eventSource.close();
      refreshStatus().catch(() => {});
    }
  };
}

async function sendPrompt(event) {
  event.preventDefault();
  if (!state.jobId) return;
  await api(`/api/jobs/${state.jobId}/input`, {
    method: "POST",
    body: JSON.stringify({ text: $("promptInput").value }),
  });
  $("promptInput").value = "";
}

document.addEventListener("click", async (event) => {
  const viewBtn = event.target.closest("#nav button");
  if (viewBtn) setView(viewBtn.dataset.view);

  const runBtn = event.target.closest("[data-run]");
  if (runBtn) {
    const operation = runBtn.dataset.run;
    const params = operation === "reply-chats" ? { loop: true } : {};
    await startJob(operation, params);
  }

  const openBtn = event.target.closest("[data-open-job]");
  if (openBtn) openJob(openBtn.dataset.openJob);

  const deletePresetBtn = event.target.closest("[data-delete-preset]");
  if (deletePresetBtn) {
    const name = deletePresetBtn.dataset.deletePreset;
    if (!confirm(`Удалить пресет «${name}»?`)) return;
    state.presets = await api(`/api/presets/${encodeURIComponent(name)}`, { method: "DELETE" });
    refreshPresetRow();
    return;
  }

  const presetBtn = event.target.closest("[data-preset]");
  if (presetBtn) {
    const params = state.presets.apply[presetBtn.dataset.preset] || {};
    $("view-apply").querySelector(".card").innerHTML = `<div class="row">${applyPresetButtons()}</div>${applyFormHtml(params)}`;
    bindApplyForm();
  }
});

$("refreshBtn").onclick = () => refreshStatus().catch((err) => showBanner(err.message));
$("profileSelect").onchange = async (event) => {
  await api("/api/profiles/active", { method: "POST", body: JSON.stringify({ id: event.target.value }) });
  await refreshStatus();
};
$("addProfileBtn").onclick = async () => {
  const id = prompt("Имя нового профиля");
  if (!id) return;
  await api("/api/profiles", { method: "POST", body: JSON.stringify({ id }) });
  await refreshStatus();
};
$("delProfileBtn").onclick = async () => {
  const id = $("profileSelect").value;
  if (id === ".") return alert("Основной профиль удалить нельзя");
  if (!confirm(`Удалить профиль ${id}?`)) return;
  await api(`/api/profiles/${id}`, { method: "DELETE" });
  await refreshStatus();
};
$("closeJobBtn").onclick = () => $("jobDrawer").classList.add("hidden");
$("stopJobBtn").onclick = async () => {
  if (!state.jobId) return;
  await api(`/api/jobs/${state.jobId}/stop`, { method: "POST" });
};
$("promptForm").onsubmit = sendPrompt;

refreshStatus().catch((err) => showBanner(err.message));
setInterval(() => {
  if (state.view === "dashboard") refreshStatus().catch(() => {});
}, 8000);
