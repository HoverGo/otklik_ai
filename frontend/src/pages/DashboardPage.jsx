import { useEffect, useState } from "react";
import {
  Button,
  Checkbox,
  Group,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
} from "@mantine/core";
import { api } from "../api.js";
import { SectionCard } from "../components/SectionCard.jsx";
import { useApp } from "../context.js";

export function DashboardPage() {
  const { status, refresh, startJob, openJob, stopJob, notifyError, notifyOk } = useApp();
  const session = status.session;
  const globals = status.state?.global_options || {};
  const [form, setForm] = useState({
    verbosity: String(globals.verbosity ?? 1),
    use_ai: String(globals.use_ai ?? true),
    proxy_url: globals.proxy_url || "",
    captcha_lang: globals.captcha_lang || "",
    captcha_manual: !!globals.captcha_manual,
    use_kitty: !!globals.use_kitty,
  });

  useEffect(() => {
    const next = status.state?.global_options || {};
    setForm({
      verbosity: String(next.verbosity ?? 1),
      use_ai: String(next.use_ai ?? true),
      proxy_url: next.proxy_url || "",
      captcha_lang: next.captcha_lang || "",
      captcha_manual: !!next.captcha_manual,
      use_kitty: !!next.use_kitty,
    });
  }, [status.profile]);

  async function saveGlobals(event) {
    event.preventDefault();
    try {
      await api("/api/state", {
        method: "PUT",
        body: JSON.stringify({
          global_options: {
            ...form,
            verbosity: Number(form.verbosity || 0),
            use_ai: form.use_ai === "true",
          },
        }),
      });
      notifyOk("Глобальные флаги сохранены");
      await refresh();
    } catch (err) {
      notifyError(err.message);
    }
  }

  const jobs = status.jobs || [];

  return (
    <Stack gap="lg">
      <SimpleGrid cols={{ base: 1, md: 3 }}>
        <SectionCard title="CLI">
          <Text size="sm" c="dimmed" style={{ overflowWrap: "anywhere" }}>
            {status.cli.cli_dir || "—"}
          </Text>
          <Text size="sm" mt="xs" style={{ overflowWrap: "anywhere" }}>
            Python: {status.cli.cli_python || "—"}
          </Text>
        </SectionCard>
        <SectionCard title="Профиль">
          <Text size="sm" style={{ overflowWrap: "anywhere" }}>
            {session.profile_path}
          </Text>
          <Text size="sm" mt="xs" c="dimmed" style={{ overflowWrap: "anywhere" }}>
            Конфиг: {session.config_path}
          </Text>
        </SectionCard>
        <SectionCard title="Сессия">
          <Text size="sm">{session.authorized ? "Токен найден" : "Нужна авторизация"}</Text>
          <Text size="sm" mt="xs" c="dimmed">
            {session.has_cookies ? "Cookies сохранены" : "Cookies нет"}
          </Text>
        </SectionCard>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <SectionCard title="Быстрые действия">
          <Group>
            <Button onClick={() => startJob("whoami")}>whoami</Button>
            <Button onClick={() => startJob("list-resumes")}>Список резюме</Button>
            <Button onClick={() => startJob("update-resumes")}>Обновить резюме</Button>
            <Button variant="default" onClick={() => startJob("reply-chats", { loop: true })}>
              Автоответчик
            </Button>
          </Group>
          <Text size="sm" c="dimmed" mt="md">
            Команды выполняются тем же CLI, что лежит в HH_CLI_DIR. Вывод появится в панели задачи.
          </Text>
        </SectionCard>

        <SectionCard title="Глобальные флаги">
          <form onSubmit={saveGlobals}>
            <Stack>
              <Select
                label="Подробность логов -v"
                data={[
                  { value: "0", label: "обычный" },
                  { value: "1", label: "-v" },
                  { value: "2", label: "-vv" },
                ]}
                value={form.verbosity}
                onChange={(value) => setForm((prev) => ({ ...prev, verbosity: value || "1" }))}
                allowDeselect={false}
              />
              <Select
                label="AI"
                data={[
                  { value: "true", label: "включён" },
                  { value: "false", label: "--no-use-ai" },
                ]}
                value={form.use_ai}
                onChange={(value) => setForm((prev) => ({ ...prev, use_ai: value || "true" }))}
                allowDeselect={false}
              />
              <TextInput
                label="Прокси --proxy-url"
                value={form.proxy_url}
                onChange={(event) => setForm((prev) => ({ ...prev, proxy_url: event.currentTarget.value }))}
              />
              <Select
                label="Язык капчи"
                data={[
                  { value: "RU", label: "RU" },
                  { value: "EN", label: "EN" },
                ]}
                value={form.captcha_lang || null}
                onChange={(value) => setForm((prev) => ({ ...prev, captcha_lang: value || "" }))}
                placeholder="по умолчанию"
                clearable
              />
              <Checkbox
                label="Ручная капча --manual-captcha"
                checked={form.captcha_manual}
                onChange={(event) => setForm((prev) => ({ ...prev, captcha_manual: event.currentTarget.checked }))}
              />
              <Checkbox
                label="Kitty"
                checked={form.use_kitty}
                onChange={(event) => setForm((prev) => ({ ...prev, use_kitty: event.currentTarget.checked }))}
              />
              <Button type="submit">Сохранить флаги</Button>
            </Stack>
          </form>
        </SectionCard>
      </SimpleGrid>

      <SectionCard title="Задачи">
        <div style={{ overflowX: "auto" }}>
        <Table striped highlightOnHover style={{ minWidth: 520 }}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Операция</Table.Th>
              <Table.Th>Статус</Table.Th>
              <Table.Th>Старт</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {jobs.length ? (
              jobs.map((job) => (
                <Table.Tr key={job.id}>
                  <Table.Td>{job.operation}</Table.Td>
                  <Table.Td>{job.status}</Table.Td>
                  <Table.Td>{job.created_at}</Table.Td>
                  <Table.Td>
                    <Group gap={6} wrap="nowrap">
                      <Button size="xs" variant="default" onClick={() => openJob(job.id)}>
                        Открыть
                      </Button>
                      {["running", "waiting_input"].includes(job.status) ? (
                        <Button size="xs" color="red" variant="light" onClick={() => stopJob(job.id)}>
                          Стоп
                        </Button>
                      ) : null}
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))
            ) : (
              <Table.Tr>
                <Table.Td colSpan={4}>
                  <Text c="dimmed">Задач пока нет</Text>
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
        </div>
      </SectionCard>
    </Stack>
  );
}
