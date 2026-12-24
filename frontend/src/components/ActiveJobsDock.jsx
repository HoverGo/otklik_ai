import { Badge, Button, Group, Paper, Stack, Text } from "@mantine/core";
import { jobStatusColor } from "../utils.js";

const ACTIVE = new Set(["running", "waiting_input"]);

const STATUS_LABEL = {
  running: "выполняется",
  waiting_input: "нужен ввод",
};

export function activeJobs(jobs = []) {
  return jobs.filter((job) => ACTIVE.has(job.status));
}

export function ActiveJobsDock({ jobs, onOpen, onStop, floating = false }) {
  const items = activeJobs(jobs);
  if (!items.length) return null;

  return (
    <Paper
      className={floating ? "active-jobs-dock" : "active-jobs-panel"}
      withBorder
      shadow={floating ? "md" : undefined}
      p="sm"
      radius="lg"
    >
      <Stack gap="xs">
        <Text size="sm" fw={700}>
          Запущенные задачи
        </Text>
        {items.map((job) => (
          <Stack key={job.id} gap={6}>
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Text size="sm" fw={600} truncate>
                {job.operation}
              </Text>
              <Badge size="sm" color={jobStatusColor(job.status)} variant="light">
                {STATUS_LABEL[job.status] || job.status}
              </Badge>
            </Group>
            <Group gap={6} grow>
              <Button size="xs" variant="default" onClick={() => onOpen(job.id)}>
                Смотреть
              </Button>
              <Button size="xs" color="red" variant="light" onClick={() => onStop(job.id)}>
                Стоп
              </Button>
            </Group>
          </Stack>
        ))}
      </Stack>
    </Paper>
  );
}
