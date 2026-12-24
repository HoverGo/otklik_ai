export const TITLES = {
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

export const NAV_ITEMS = [
  { id: "dashboard", label: "Главная" },
  { id: "auth", label: "Авторизация" },
  { id: "resumes", label: "Резюме" },
  { id: "apply", label: "Отклики" },
  { id: "chats", label: "Автоответчик" },
  { id: "clear", label: "Очистка откликов" },
  { id: "config", label: "Настройки" },
  { id: "logs", label: "Логи" },
  { id: "api", label: "API" },
  { id: "schedule", label: "Расписание" },
  { id: "console", label: "Консоль" },
];

export const ORDER_BY_OPTIONS = [
  { value: "publication_time", label: "дата" },
  { value: "salary_desc", label: "зарплата ↓" },
  { value: "salary_asc", label: "зарплата ↑" },
  { value: "relevance", label: "релевантность" },
  { value: "distance", label: "расстояние" },
];

export const EXPERIENCE_OPTIONS = [
  { value: "noExperience", label: "нет опыта" },
  { value: "between1And3", label: "1–3 года" },
  { value: "between3And6", label: "3–6 лет" },
  { value: "moreThan6", label: "больше 6 лет" },
];

export const SCHEDULE_OPTIONS = [
  { value: "fullDay", label: "полный день" },
  { value: "shift", label: "сменный" },
  { value: "flexible", label: "гибкий" },
  { value: "remote", label: "удалёнка" },
  { value: "flyInFlyOut", label: "вахта" },
];

export const CURRENCY_OPTIONS = [
  { value: "RUR", label: "RUR" },
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
];

export const WORK_FORMAT_OPTIONS = [
  ["REMOTE", "Удалённо"],
  ["HYBRID", "Гибрид"],
  ["ON_SITE", "На месте работодателя"],
  ["FIELD_WORK", "Разъездная"],
];

export const EMPLOYMENT_OPTIONS = [
  ["full", "Полная"],
  ["part", "Частичная"],
  ["project", "Проектная"],
  ["volunteer", "Волонтёрство"],
  ["probation", "Стажировка"],
];

export const SEARCH_FIELD_OPTIONS = [
  ["name", "В названии вакансии"],
  ["company_name", "В названии компании"],
  ["description", "В описании"],
];

export const LABEL_OPTIONS = [
  ["not_from_agency", "Без агентств"],
  ["with_address", "Только с адресом"],
  ["accept_handicapped", "Для людей с инвалидностью"],
  ["accredited_it", "Аккредитованные ИТ-компании"],
  ["low_performance", "Меньше 10 откликов"],
  ["internship", "Только стажировки"],
  ["accept_labor_contract", "Трудовой договор"],
  ["accept_kids", "Доступно с 14 лет"],
  ["accept_teens", "Доступно с 16 лет"],
];

export const AI_TRISTATE_OPTIONS = [
  { value: "true", label: "да" },
  { value: "false", label: "нет" },
];
