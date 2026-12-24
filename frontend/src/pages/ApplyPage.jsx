import { useMemo, useState } from "react";
import {
  Accordion,
  Button,
  Checkbox,
  Group,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { api } from "../api.js";
import { ChipField } from "../components/ChipField.jsx";
import { ResumeSelect } from "../components/ResumeSelect.jsx";
import { SectionCard } from "../components/SectionCard.jsx";
import {
  AI_TRISTATE_OPTIONS,
  CURRENCY_OPTIONS,
  EMPLOYMENT_OPTIONS,
  EXPERIENCE_OPTIONS,
  LABEL_OPTIONS,
  ORDER_BY_OPTIONS,
  SCHEDULE_OPTIONS,
  SEARCH_FIELD_OPTIONS,
  WORK_FORMAT_OPTIONS,
} from "../constants.js";
import { useApp } from "../context.js";
import { emptyToNull, idsText, listParam, triState } from "../utils.js";

function fromParams(params = {}) {
  return {
    text: params.text || "",
    resume_id: params.resume_id || "",
    excluded_filter: params.excluded_filter || "",
    max_responses: params.max_responses ?? "",
    total_pages: params.total_pages ?? 20,
    per_page: params.per_page ?? 100,
    order_by: params.order_by || "",
    experience: params.experience || "",
    schedule: params.schedule || "",
    salary: params.salary ?? "",
    currency: params.currency || "",
    period: params.period ?? "",
    area: idsText(params.area),
    metro: idsText(params.metro),
    date_from: params.date_from || "",
    date_to: params.date_to || "",
    work_format: listParam(params.work_format),
    employment: listParam(params.employment),
    search_field: listParam(params.search_field),
    label: listParam(params.label),
    employer_id: idsText(params.employer_id),
    excluded_employer_id: idsText(params.excluded_employer_id),
    professional_role: idsText(params.professional_role),
    industry: idsText(params.industry),
    ai_filter: triState(params.ai_filter),
    ai_letter: triState(params.ai_letter),
    ai_solver: triState(params.ai_solver),
    dry_run: !!params.dry_run,
    send_email: !!params.send_email,
    skip_tests: !!params.skip_tests,
    force_cover_letter: params.force_cover_letter !== false,
    only_with_salary: !!params.only_with_salary,
    premium: !!params.premium,
    no_magic: !!params.no_magic,
    top_lat: params.top_lat || "",
    bottom_lat: params.bottom_lat || "",
    left_lng: params.left_lng || "",
    right_lng: params.right_lng || "",
    sort_point_lat: params.sort_point_lat || "",
    sort_point_lng: params.sort_point_lng || "",
  };
}

function collectApplyParams(form) {
  return {
    text: emptyToNull(form.text),
    resume_id: emptyToNull(form.resume_id),
    excluded_filter: emptyToNull(form.excluded_filter),
    max_responses: emptyToNull(form.max_responses),
    total_pages: emptyToNull(form.total_pages),
    per_page: emptyToNull(form.per_page),
    order_by: emptyToNull(form.order_by),
    experience: emptyToNull(form.experience),
    schedule: emptyToNull(form.schedule),
    salary: emptyToNull(form.salary),
    currency: emptyToNull(form.currency),
    area: listParam(form.area),
    metro: listParam(form.metro),
    period: emptyToNull(form.period),
    work_format: listParam(form.work_format),
    employment: listParam(form.employment),
    professional_role: listParam(form.professional_role),
    industry: listParam(form.industry),
    employer_id: listParam(form.employer_id),
    excluded_employer_id: listParam(form.excluded_employer_id),
    label: listParam(form.label),
    search_field: listParam(form.search_field),
    date_from: emptyToNull(form.date_from),
    date_to: emptyToNull(form.date_to),
    top_lat: emptyToNull(form.top_lat),
    bottom_lat: emptyToNull(form.bottom_lat),
    left_lng: emptyToNull(form.left_lng),
    right_lng: emptyToNull(form.right_lng),
    sort_point_lat: emptyToNull(form.sort_point_lat),
    sort_point_lng: emptyToNull(form.sort_point_lng),
    dry_run: !!form.dry_run,
    send_email: !!form.send_email,
    skip_tests: !!form.skip_tests,
    force_cover_letter: !!form.force_cover_letter,
    only_with_salary: form.only_with_salary ? true : null,
    premium: form.premium ? true : null,
    no_magic: !!form.no_magic,
    ai_filter: form.ai_filter === "" ? null : form.ai_filter === "true",
    ai_letter: form.ai_letter === "" ? null : form.ai_letter === "true",
    ai_solver: form.ai_solver === "" ? null : form.ai_solver === "true",
  };
}

export function ApplyPage() {
  const {
    status,
    presets,
    setPresets,
    resumes,
    resumesError,
    loadResumes,
    startJob,
    notifyError,
    notifyOk,
  } = useApp();
  const [form, setForm] = useState(() => fromParams(presets.last_apply || {}));
  const [presetName, setPresetName] = useState("");
  const presetNames = useMemo(() => Object.keys(presets.apply || {}), [presets.apply]);

  function patch(partial) {
    setForm((prev) => ({ ...prev, ...partial }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    await startJob("apply-vacancies", collectApplyParams(form));
  }

  async function savePreset() {
    const name = presetName.trim();
    if (!name) {
      notifyError("Укажите имя пресета");
      return;
    }
    try {
      const next = await api("/api/presets", {
        method: "PUT",
        body: JSON.stringify({ name, params: collectApplyParams(form) }),
      });
      setPresets(next);
      notifyOk(`Пресет «${name}» сохранён`);
    } catch (err) {
      notifyError(err.message);
    }
  }

  async function deletePreset(name) {
    if (!window.confirm(`Удалить пресет «${name}»?`)) return;
    try {
      const next = await api(`/api/presets/${encodeURIComponent(name)}`, { method: "DELETE" });
      setPresets(next);
    } catch (err) {
      notifyError(err.message);
    }
  }

  return (
    <SectionCard>
      <Stack gap="lg">
        <Group gap="xs">
          {presetNames.length ? (
            presetNames.map((name) => (
              <Group key={name} gap={0} wrap="nowrap">
                <Button
                  variant="default"
                  radius="md"
                  onClick={() => setForm(fromParams(presets.apply[name] || {}))}
                  styles={{ root: { borderTopRightRadius: 0, borderBottomRightRadius: 0 } }}
                >
                  {name}
                </Button>
                <Button
                  variant="default"
                  color="red"
                  onClick={() => deletePreset(name)}
                  aria-label={`Удалить пресет ${name}`}
                  styles={{ root: { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 } }}
                >
                  ×
                </Button>
              </Group>
            ))
          ) : (
            <Text c="dimmed">Пресетов пока нет</Text>
          )}
        </Group>

        <form onSubmit={onSubmit}>
          <Stack gap="xl">
            <Stack>
              <Text fw={700}>Основные параметры</Text>
              <SimpleGrid cols={{ base: 1, md: 2 }}>
                <TextInput label="Поиск" value={form.text} onChange={(e) => patch({ text: e.currentTarget.value })} />
                <ResumeSelect
                  value={form.resume_id}
                  onChange={(resume_id) => patch({ resume_id })}
                  resumes={resumes}
                  resumesError={resumesError}
                  authorized={!!status.session?.authorized}
                  onReload={() => loadResumes({ force: true })}
                />
                <TextInput
                  label="Исключающая регулярка по названию и описанию"
                  value={form.excluded_filter}
                  onChange={(e) => patch({ excluded_filter: e.currentTarget.value })}
                />
                <TextInput
                  label="Максимум откликов"
                  type="number"
                  value={form.max_responses}
                  onChange={(e) => patch({ max_responses: e.currentTarget.value })}
                />
                <TextInput
                  label="Страниц поиска"
                  type="number"
                  value={form.total_pages}
                  onChange={(e) => patch({ total_pages: e.currentTarget.value })}
                />
                <TextInput
                  label="Вакансий на странице"
                  type="number"
                  value={form.per_page}
                  onChange={(e) => patch({ per_page: e.currentTarget.value })}
                />
              </SimpleGrid>
            </Stack>

            <Stack>
              <Text fw={700}>Фильтры поиска</Text>
              <SimpleGrid cols={{ base: 1, md: 2 }}>
                <Select
                  label="Сортировка"
                  placeholder="по умолчанию"
                  data={ORDER_BY_OPTIONS}
                  value={form.order_by || null}
                  onChange={(value) => patch({ order_by: value || "" })}
                  clearable
                />
                <Select
                  label="Опыт"
                  placeholder="любой"
                  data={EXPERIENCE_OPTIONS}
                  value={form.experience || null}
                  onChange={(value) => patch({ experience: value || "" })}
                  clearable
                />
                <Select
                  label="График"
                  placeholder="любой"
                  data={SCHEDULE_OPTIONS}
                  value={form.schedule || null}
                  onChange={(value) => patch({ schedule: value || "" })}
                  clearable
                />
                <TextInput
                  label="Зарплата от"
                  type="number"
                  value={form.salary}
                  onChange={(e) => patch({ salary: e.currentTarget.value })}
                />
                <Select
                  label="Валюта"
                  placeholder="любая"
                  data={CURRENCY_OPTIONS}
                  value={form.currency || null}
                  onChange={(value) => patch({ currency: value || "" })}
                  clearable
                />
                <TextInput
                  label="За N дней"
                  type="number"
                  value={form.period}
                  onChange={(e) => patch({ period: e.currentTarget.value })}
                />
                <TextInput
                  label="Регионы, id через пробел"
                  value={form.area}
                  onChange={(e) => patch({ area: e.currentTarget.value })}
                />
                <TextInput
                  label="Метро, id через пробел"
                  value={form.metro}
                  onChange={(e) => patch({ metro: e.currentTarget.value })}
                />
                <TextInput
                  label="Дата публикации с"
                  type="date"
                  value={form.date_from}
                  onChange={(e) => patch({ date_from: e.currentTarget.value })}
                />
                <TextInput
                  label="Дата публикации по"
                  type="date"
                  value={form.date_to}
                  onChange={(e) => patch({ date_to: e.currentTarget.value })}
                />
              </SimpleGrid>
              <Text size="sm" c="dimmed">
                Регионы: 113 — Россия, 1 — Москва, 2 — Санкт-Петербург. ID метро можно взять из справочника HH.
              </Text>
              <SimpleGrid cols={{ base: 1, md: 2 }}>
                <ChipField
                  label="Формат работы"
                  options={WORK_FORMAT_OPTIONS}
                  value={form.work_format}
                  onChange={(work_format) => patch({ work_format })}
                />
                <ChipField
                  label="Тип занятости"
                  options={EMPLOYMENT_OPTIONS}
                  value={form.employment}
                  onChange={(employment) => patch({ employment })}
                />
                <ChipField
                  label="Где искать текст запроса"
                  options={SEARCH_FIELD_OPTIONS}
                  value={form.search_field}
                  onChange={(search_field) => patch({ search_field })}
                />
                <ChipField
                  label="Метки вакансий"
                  options={LABEL_OPTIONS}
                  value={form.label}
                  onChange={(label) => patch({ label })}
                />
              </SimpleGrid>
            </Stack>

            <Stack>
              <Text fw={700}>Компании и специализации</Text>
              <SimpleGrid cols={{ base: 1, md: 2 }}>
                <TextInput
                  label="Только эти работодатели, id через пробел"
                  value={form.employer_id}
                  onChange={(e) => patch({ employer_id: e.currentTarget.value })}
                />
                <TextInput
                  label="Исключить компании, id через пробел"
                  value={form.excluded_employer_id}
                  onChange={(e) => patch({ excluded_employer_id: e.currentTarget.value })}
                />
                <TextInput
                  label="Профессиональные роли, id через пробел"
                  value={form.professional_role}
                  onChange={(e) => patch({ professional_role: e.currentTarget.value })}
                />
                <TextInput
                  label="Индустрии, id через пробел"
                  value={form.industry}
                  onChange={(e) => patch({ industry: e.currentTarget.value })}
                />
              </SimpleGrid>
              <Text size="sm" c="dimmed">
                ID компании есть в адресе страницы работодателя на hh.ru, например hh.ru/employer/1455.
              </Text>
            </Stack>

            <Stack>
              <Text fw={700}>Как откликаться</Text>
              <SimpleGrid cols={{ base: 1, md: 3 }}>
                <Select
                  label="AI-фильтр вакансий"
                  placeholder="из конфига"
                  data={AI_TRISTATE_OPTIONS}
                  value={form.ai_filter || null}
                  onChange={(value) => patch({ ai_filter: value || "" })}
                  clearable
                />
                <Select
                  label="AI-письмо"
                  placeholder="из конфига"
                  data={AI_TRISTATE_OPTIONS}
                  value={form.ai_letter || null}
                  onChange={(value) => patch({ ai_letter: value || "" })}
                  clearable
                />
                <Select
                  label="AI-решение тестов"
                  placeholder="из конфига"
                  data={AI_TRISTATE_OPTIONS}
                  value={form.ai_solver || null}
                  onChange={(value) => patch({ ai_solver: value || "" })}
                  clearable
                />
              </SimpleGrid>
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <Checkbox label="Dry-run, без реальных откликов" checked={form.dry_run} onChange={(e) => patch({ dry_run: e.currentTarget.checked })} />
                <Checkbox label="Письмо работодателю на email" checked={form.send_email} onChange={(e) => patch({ send_email: e.currentTarget.checked })} />
                <Checkbox label="Пропускать тесты" checked={form.skip_tests} onChange={(e) => patch({ skip_tests: e.currentTarget.checked })} />
                <Checkbox label="Всегда слать сопроводительное" checked={form.force_cover_letter} onChange={(e) => patch({ force_cover_letter: e.currentTarget.checked })} />
                <Checkbox label="Только с зарплатой" checked={form.only_with_salary} onChange={(e) => patch({ only_with_salary: e.currentTarget.checked })} />
                <Checkbox label="Только премиум" checked={form.premium} onChange={(e) => patch({ premium: e.currentTarget.checked })} />
                <Checkbox label="Отключить авторазбор запроса" checked={form.no_magic} onChange={(e) => patch({ no_magic: e.currentTarget.checked })} />
              </SimpleGrid>
            </Stack>

            <Accordion variant="contained" radius="md">
              <Accordion.Item value="geo">
                <Accordion.Control>Геофильтр и сортировка по расстоянию</Accordion.Control>
                <Accordion.Panel>
                  <SimpleGrid cols={{ base: 1, md: 2 }}>
                    <TextInput label="Верхняя широта" value={form.top_lat} onChange={(e) => patch({ top_lat: e.currentTarget.value })} />
                    <TextInput label="Нижняя широта" value={form.bottom_lat} onChange={(e) => patch({ bottom_lat: e.currentTarget.value })} />
                    <TextInput label="Левая долгота" value={form.left_lng} onChange={(e) => patch({ left_lng: e.currentTarget.value })} />
                    <TextInput label="Правая долгота" value={form.right_lng} onChange={(e) => patch({ right_lng: e.currentTarget.value })} />
                    <TextInput label="Точка сортировки, широта" value={form.sort_point_lat} onChange={(e) => patch({ sort_point_lat: e.currentTarget.value })} />
                    <TextInput label="Точка сортировки, долгота" value={form.sort_point_lng} onChange={(e) => patch({ sort_point_lng: e.currentTarget.value })} />
                  </SimpleGrid>
                </Accordion.Panel>
              </Accordion.Item>
            </Accordion>

            <Group align="flex-end">
              <Button type="submit">Запустить отклики</Button>
              <TextInput
                placeholder="Имя пресета"
                value={presetName}
                onChange={(e) => setPresetName(e.currentTarget.value)}
                style={{ maxWidth: 220 }}
              />
              <Button variant="default" onClick={savePreset}>
                Сохранить пресет
              </Button>
            </Group>
          </Stack>
        </form>
      </Stack>
    </SectionCard>
  );
}
