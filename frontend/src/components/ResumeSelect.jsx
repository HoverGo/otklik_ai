import { Button, Group, Select } from "@mantine/core";

export function ResumeSelect({
  label = "Резюме",
  value,
  onChange,
  allowAll = false,
  resumes,
  resumesError,
  authorized,
  onReload,
}) {
  const options = [];
  if (allowAll) options.push({ value: "", label: "Все резюме" });
  else if (!authorized) options.push({ value: "", label: "Сначала авторизуйтесь" });
  else if (resumesError) options.push({ value: "", label: "Не удалось загрузить резюме" });
  else if (!resumes.length) options.push({ value: "", label: "Опубликованных резюме нет" });
  else options.push({ value: "", label: "Все опубликованные резюме" });

  for (const resume of resumes) {
    const status = resume.status ? ` · ${resume.status}` : "";
    options.push({ value: resume.id, label: `${resume.title}${status}` });
  }
  if (value && !resumes.some((resume) => resume.id === value)) {
    options.push({ value, label: `Сохранённое резюме ${value}` });
  }

  return (
    <Group align="flex-end" wrap="wrap" gap="sm">
      <Select
        style={{ flex: 1 }}
        label={label}
        data={options}
        value={value || ""}
        onChange={(next) => onChange(next || "")}
        searchable
        allowDeselect={false}
      />
      <Button variant="default" onClick={onReload}>
        Обновить
      </Button>
    </Group>
  );
}
