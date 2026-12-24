import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Divider,
  Loader,
  PasswordInput,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import { api } from "../api.js";
import { SectionCard } from "../components/SectionCard.jsx";
import { useApp } from "../context.js";
import { nested } from "../utils.js";

const GENERAL_TEXT_FIELDS = [
  ["general.user_agent", "User-Agent"],
  ["general.proxy_url", "Прокси HH"],
  ["general.base_url", "Базовый URL сайта"],
  ["general.github_profile_url", "GitHub"],
  ["general.telegram_personal_account", "Telegram"],
  ["api_client.delay", "Задержка API"],
  ["smtp.host", "SMTP host"],
  ["smtp.port", "SMTP port"],
  ["smtp.user", "SMTP user"],
];

const DEFAULT_AI_TEXT_FIELDS = [
  ["openai.default.base_url", "OpenAI base_url", "URL до /chat/completions. Для Ollama обычно http://localhost:11434/v1"],
  ["openai.default.model", "Модель"],
  ["openai.default.proxy_url", "Прокси AI"],
];

const CAPTCHA_OVERRIDE_FIELDS = [
  ["openai.captcha.base_url", "openai.default.base_url", "Base URL капчи"],
  ["openai.captcha.model", "openai.default.model", "Модель капчи"],
  ["openai.captcha.proxy_url", "openai.default.proxy_url", "Прокси капчи"],
];

const SECRET_FIELDS = [
  ["openai.default.api_key", "API key"],
  ["smtp.password", "SMTP password"],
];

const AREA_FIELDS = [
  ["general.cover_letter", "Шаблон письма без AI"],
  ["general.cover_letter_prompt", "Промпт сопроводительного"],
  ["general.ai_filter_prompt", "Промпт AI-фильтра"],
  ["general.reply_chat_user_prompt", "Промпт ответа в чате"],
];

const CHECK_FIELDS = [
  ["openai.cover_letter.enabled", "AI для писем", true],
  ["openai.test_solver.enabled", "AI для тестов", true],
  ["openai.vacancy_filter.enabled", "AI-фильтр", true],
  ["openai.reply_chat.enabled", "AI для чатов", true],
  ["general.reply_chat_bots_only", "В чатах отвечать только ботам", false],
];

const CAPTCHA_CLEARABLE_KEYS = [
  "openai.captcha.base_url",
  "openai.captcha.model",
  "openai.captcha.api_key",
  "openai.captcha.proxy_url",
];

function fieldValue(data, key) {
  const fallback = key === "general.base_url" ? "https://hh.ru" : key === "api_client.delay" ? 5 : "";
  return nested(data, key, fallback) ?? "";
}

function formFromConfig(data) {
  const values = {};
  for (const [key] of GENERAL_TEXT_FIELDS) values[key] = fieldValue(data, key);
  for (const [key] of DEFAULT_AI_TEXT_FIELDS) values[key] = fieldValue(data, key);
  for (const [key] of CAPTCHA_OVERRIDE_FIELDS) values[key] = nested(data, key, "") ?? "";
  values["openai.captcha.api_key"] = nested(data, "openai.captcha.api_key", "") ?? "";
  values["openai.captcha.enabled"] = nested(data, "openai.captcha.enabled", true) !== false;
  for (const [key] of SECRET_FIELDS) values[key] = nested(data, key, "");
  for (const [key] of AREA_FIELDS) values[key] = nested(data, key, "");
  for (const [key, , defaultOn] of CHECK_FIELDS) {
    values[key] = defaultOn ? nested(data, key, true) !== false : !!nested(data, key, false);
  }
  return values;
}

function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === "";
}

function inheritedValue(form, ownKey, defaultKey) {
  const own = form[ownKey];
  if (!isBlank(own)) return String(own).trim();
  const fallback = form[defaultKey];
  return isBlank(fallback) ? "" : String(fallback).trim();
}

function overridePlaceholder(form, defaultKey) {
  const fallback = form[defaultKey];
  return isBlank(fallback) ? "как в openai.default" : `по умолчанию: ${fallback}`;
}

export function ConfigPage() {
  const { notifyError, notifyOk } = useApp();
  const [loading, setLoading] = useState(true);
  const [path, setPath] = useState("");
  const [text, setText] = useState("");
  const [form, setForm] = useState({});

  async function load() {
    setLoading(true);
    try {
      const config = await api("/api/config");
      setPath(config.path || "");
      setText(config.text || "");
      setForm(formFromConfig(config.data || {}));
    } catch (err) {
      notifyError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function saveForm(event) {
    event.preventDefault();
    const payload = {};
    for (const [key, value] of Object.entries(form)) {
      if (CAPTCHA_CLEARABLE_KEYS.includes(key)) {
        payload[key] = isBlank(value) ? null : value;
        continue;
      }
      if (typeof value === "boolean") payload[key] = value;
      else if (value !== "") payload[key] = key.endsWith("delay") || key.endsWith("port") ? Number(value) : value;
    }
    try {
      await api("/api/config/values", { method: "PUT", body: JSON.stringify({ values: payload }) });
      notifyOk("Настройки сохранены");
      await load();
    } catch (err) {
      notifyError(err.message);
    }
  }

  async function saveToml() {
    try {
      await api("/api/config/text", { method: "PUT", body: JSON.stringify({ text }) });
      notifyOk("TOML сохранён");
      await load();
    } catch (err) {
      notifyError(err.message);
    }
  }

  if (loading) return <Loader />;

  const captchaEnabled = !!form["openai.captcha.enabled"];
  const captchaBaseUrl = inheritedValue(form, "openai.captcha.base_url", "openai.default.base_url");
  const captchaModel = inheritedValue(form, "openai.captcha.model", "openai.default.model");
  const captchaHasOwnKey = !isBlank(form["openai.captcha.api_key"]);
  const captchaHasDefaultKey = !isBlank(form["openai.default.api_key"]);
  const captchaKeySource = captchaHasOwnKey ? "отдельный ключ капчи" : captchaHasDefaultKey ? "ключ из openai.default" : "без API key";

  return (
    <SimpleGrid cols={{ base: 1, lg: 2 }} style={{ alignItems: "start" }}>
      <SectionCard title="Основные параметры">
        <form onSubmit={saveForm}>
          <Stack>
            {GENERAL_TEXT_FIELDS.map(([key, label]) => (
              <TextInput
                key={key}
                label={label}
                value={form[key] ?? ""}
                onChange={(event) => setField(key, event.currentTarget.value)}
              />
            ))}

            <Divider label="AI по умолчанию" labelPosition="left" />
            <Text size="sm" c="dimmed">
              Эти значения CLI использует для писем, фильтра, тестов и чатов. Капча наследует их, пока для неё не заданы свои.
            </Text>
            {DEFAULT_AI_TEXT_FIELDS.map(([key, label, description]) => (
              <TextInput
                key={key}
                label={label}
                description={description}
                value={form[key] ?? ""}
                onChange={(event) => setField(key, event.currentTarget.value)}
              />
            ))}
            {SECRET_FIELDS.filter(([key]) => key === "openai.default.api_key").map(([key, label]) => (
              <PasswordInput
                key={key}
                label={label}
                value={form[key] ?? ""}
                onChange={(event) => setField(key, event.currentTarget.value)}
              />
            ))}

            <Divider label="Капча" labelPosition="left" />
            <Text size="sm" c="dimmed">
              Секция [openai.captcha] в CLI переопределяет openai.default. Пустое поле берёт значение из настроек AI по
              умолчанию. Для распознавания нужна модель с vision.
            </Text>
            <Checkbox
              label="AI для капчи"
              description="Если выключить, CLI будет спрашивать капчу вручную"
              checked={captchaEnabled}
              onChange={(event) => setField("openai.captcha.enabled", event.currentTarget.checked)}
            />
            {CAPTCHA_OVERRIDE_FIELDS.map(([key, defaultKey, label]) => (
              <TextInput
                key={key}
                label={label}
                placeholder={overridePlaceholder(form, defaultKey)}
                value={form[key] ?? ""}
                onChange={(event) => setField(key, event.currentTarget.value)}
              />
            ))}
            <PasswordInput
              label="API key капчи"
              placeholder={captchaHasDefaultKey ? "по умолчанию: ключ из openai.default" : "как в openai.default"}
              value={form["openai.captcha.api_key"] ?? ""}
              onChange={(event) => setField("openai.captcha.api_key", event.currentTarget.value)}
            />
            <Alert color={captchaEnabled ? "blue" : "yellow"} variant="light">
              {captchaEnabled
                ? `Сейчас капча пойдёт в ${captchaBaseUrl || "не заданный base_url"}, модель ${captchaModel || "не задана"}, ${captchaKeySource}.`
                : "AI для капчи выключен: движок будет ждать ручной ввод."}
            </Alert>

            <Divider label="Остальное" labelPosition="left" />
            {SECRET_FIELDS.filter(([key]) => key !== "openai.default.api_key").map(([key, label]) => (
              <PasswordInput
                key={key}
                label={label}
                value={form[key] ?? ""}
                onChange={(event) => setField(key, event.currentTarget.value)}
              />
            ))}
            {AREA_FIELDS.map(([key, label]) => (
              <Textarea
                key={key}
                label={label}
                minRows={4}
                value={form[key] ?? ""}
                onChange={(event) => setForm((prev) => ({ ...prev, [key]: event.currentTarget.value }))}
              />
            ))}
            {CHECK_FIELDS.map(([key, label]) => (
              <Checkbox
                key={key}
                label={label}
                checked={!!form[key]}
                onChange={(event) => setForm((prev) => ({ ...prev, [key]: event.currentTarget.checked }))}
              />
            ))}
            <Button type="submit">Сохранить форму в config.toml</Button>
          </Stack>
        </form>
      </SectionCard>
      <SectionCard title="Полный TOML">
        <Stack>
          <Text size="sm" c="dimmed">
            {path}
          </Text>
          <Textarea className="toml-editor" value={text} onChange={(event) => setText(event.currentTarget.value)} />
          <Button onClick={saveToml}>Сохранить TOML как есть</Button>
        </Stack>
      </SectionCard>
    </SimpleGrid>
  );
}
