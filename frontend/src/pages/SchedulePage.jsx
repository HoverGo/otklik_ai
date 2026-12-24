import { useEffect, useState } from "react";
import { Button, Checkbox, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { api } from "../api.js";
import { SectionCard } from "../components/SectionCard.jsx";
import { useApp } from "../context.js";

export function SchedulePage() {
  const { status, presets, refresh, notifyError, notifyOk } = useApp();
  const jobs = status.scheduler?.jobs || {};
  const [form, setForm] = useState({
    applyEnabled: !!jobs["apply-vacancies"]?.enabled,
    applyInterval: jobs["apply-vacancies"]?.interval_minutes || 60,
    resumesEnabled: !!jobs["update-resumes"]?.enabled,
    resumesInterval: jobs["update-resumes"]?.interval_minutes || 60,
    chatsEnabled: !!jobs["reply-chats"]?.enabled,
  });

  useEffect(() => {
    const next = status.scheduler?.jobs || {};
    setForm({
      applyEnabled: !!next["apply-vacancies"]?.enabled,
      applyInterval: next["apply-vacancies"]?.interval_minutes || 60,
      resumesEnabled: !!next["update-resumes"]?.enabled,
      resumesInterval: next["update-resumes"]?.interval_minutes || 60,
      chatsEnabled: !!next["reply-chats"]?.enabled,
    });
  }, [status.scheduler]);

  async function onSubmit(event) {
    event.preventDefault();
    try {
      await api("/api/scheduler", {
        method: "PUT",
        body: JSON.stringify({
          profile_id: status.profile,
          jobs: {
            "apply-vacancies": {
              enabled: form.applyEnabled,
              interval_minutes: Number(form.applyInterval || 1440),
              params: presets.last_apply || { dry_run: true, total_pages: 1, per_page: 3 },
            },
            "update-resumes": {
              enabled: form.resumesEnabled,
              interval_minutes: Number(form.resumesInterval || 240),
              params: {},
            },
            "reply-chats": {
              enabled: form.chatsEnabled,
              keep_running: true,
              interval_minutes: 0,
              params: { loop: true },
            },
          },
        }),
      });
      notifyOk("Расписание сохранено");
      await refresh();
    } catch (err) {
      notifyError(err.message);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <Stack>
        <SimpleGrid cols={{ base: 1, md: 3 }}>
          <SectionCard title="Отклики">
            <Stack>
              <Checkbox
                label="Включено"
                checked={form.applyEnabled}
                onChange={(event) => setForm((prev) => ({ ...prev, applyEnabled: event.currentTarget.checked }))}
              />
              <TextInput
                label="Интервал, минуты"
                type="number"
                value={form.applyInterval}
                onChange={(event) => setForm((prev) => ({ ...prev, applyInterval: event.currentTarget.value }))}
              />
            </Stack>
          </SectionCard>
          <SectionCard title="Обновление резюме">
            <Stack>
              <Checkbox
                label="Включено"
                checked={form.resumesEnabled}
                onChange={(event) => setForm((prev) => ({ ...prev, resumesEnabled: event.currentTarget.checked }))}
              />
              <TextInput
                label="Интервал, минуты"
                type="number"
                value={form.resumesInterval}
                onChange={(event) => setForm((prev) => ({ ...prev, resumesInterval: event.currentTarget.value }))}
              />
            </Stack>
          </SectionCard>
          <SectionCard title="Автоответчик">
            <Stack>
              <Checkbox
                label="Включено"
                checked={form.chatsEnabled}
                onChange={(event) => setForm((prev) => ({ ...prev, chatsEnabled: event.currentTarget.checked }))}
              />
              <Text size="sm" c="dimmed">
                Автоответчик перезапускается, если процесс остановился.
              </Text>
            </Stack>
          </SectionCard>
        </SimpleGrid>
        <Text size="sm" c="dimmed">
          Для откликов используются последние параметры со страницы «Отклики». Сначала проверьте dry-run.
        </Text>
        <Button type="submit" w="fit-content">
          Сохранить расписание
        </Button>
      </Stack>
    </form>
  );
}
