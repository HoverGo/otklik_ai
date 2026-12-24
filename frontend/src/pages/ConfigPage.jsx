import { useEffect, useState } from "react";
import {
  Button,
  Checkbox,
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

const TEXT_FIELDS = [
  ["general.user_agent", "User-Agent"],
  ["general.proxy_url", "Прокси HH"],
  ["general.base_url", "Базовый URL сайта"],
  ["general.github_profile_url", "GitHub"],
  ["general.telegram_personal_account", "Telegram"],
  ["openai.default.base_url", "OpenAI base_url"],
  ["openai.default.model", "Модель"],
  ["openai.default.proxy_url", "Прокси AI"],
  ["openai.captcha.model", "Модель капчи"],
  ["api_client.delay", "Задержка API"],
  ["smtp.host", "SMTP host"],
  ["smtp.port", "SMTP port"],
  ["smtp.user", "SMTP user"],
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
  ["openai.captcha.enabled", "AI для капчи", true],
  ["openai.cover_letter.enabled", "AI для писем", true],
  ["openai.test_solver.enabled", "AI для тестов", true],
  ["openai.vacancy_filter.enabled", "AI-фильтр", true],
  ["openai.reply_chat.enabled", "AI для чатов", true],
  ["general.reply_chat_bots_only", "В чатах отвечать только ботам", false],
];

function formFromConfig(data) {
  const values = {};
  for (const [key] of TEXT_FIELDS) {
    const fallback = key === "general.base_url" ? "https://hh.ru" : key === "api_client.delay" ? 5 : "";
    values[key] = nested(data, key, fallback) ?? "";
  }
  for (const [key] of SECRET_FIELDS) values[key] = nested(data, key, "");
  for (const [key] of AREA_FIELDS) values[key] = nested(data, key, "");
  for (const [key, , defaultOn] of CHECK_FIELDS) {
    values[key] = defaultOn ? nested(data, key, true) !== false : !!nested(data, key, false);
  }
  return values;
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

  async function saveForm(event) {
    event.preventDefault();
    const payload = {};
    for (const [key, value] of Object.entries(form)) {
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

  return (
    <SimpleGrid cols={{ base: 1, lg: 2 }} style={{ alignItems: "start" }}>
      <SectionCard title="Основные параметры">
        <form onSubmit={saveForm}>
          <Stack>
            {TEXT_FIELDS.map(([key, label]) => (
              <TextInput
                key={key}
                label={label}
                value={form[key] ?? ""}
                onChange={(event) => setForm((prev) => ({ ...prev, [key]: event.currentTarget.value }))}
              />
            ))}
            {SECRET_FIELDS.map(([key, label]) => (
              <PasswordInput
                key={key}
                label={label}
                value={form[key] ?? ""}
                onChange={(event) => setForm((prev) => ({ ...prev, [key]: event.currentTarget.value }))}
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
