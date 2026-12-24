import { Group, Paper, Stack, Text, Title } from "@mantine/core";

export function SectionCard({ title, description, actions, children, ...props }) {
  return (
    <Paper withBorder p="lg" shadow="xs" {...props}>
      {(title || description || actions) && (
        <Group justify="space-between" align="flex-start" mb="md" wrap="wrap">
          <Stack gap={4}>
            {title ? <Title order={3}>{title}</Title> : null}
            {description ? (
              <Text size="sm" c="dimmed">
                {description}
              </Text>
            ) : null}
          </Stack>
          {actions}
        </Group>
      )}
      {children}
    </Paper>
  );
}
