import { Button, Group, Stack, Table, Text } from "@mantine/core";
import { SectionCard } from "../components/SectionCard.jsx";
import { useApp } from "../context.js";

export function ResumesPage() {
  const { resumes, resumesError, loadResumes, startJob } = useApp();

  return (
    <SectionCard>
      <Stack>
        <Group>
          <Button variant="default" onClick={() => loadResumes({ force: true })}>
            Обновить список
          </Button>
          <Button onClick={() => startJob("list-resumes")}>Показать резюме</Button>
          <Button variant="default" onClick={() => startJob("update-resumes")}>
            Обновить все резюме
          </Button>
        </Group>
        <div style={{ overflowX: "auto" }}>
        <Table striped highlightOnHover style={{ minWidth: 520 }}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Название</Table.Th>
              <Table.Th>Статус</Table.Th>
              <Table.Th>ID</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {resumes.length ? (
              resumes.map((resume) => (
                <Table.Tr key={resume.id}>
                  <Table.Td>{resume.title}</Table.Td>
                  <Table.Td>{resume.status || ""}</Table.Td>
                  <Table.Td>{resume.id}</Table.Td>
                </Table.Tr>
              ))
            ) : (
              <Table.Tr>
                <Table.Td colSpan={3}>
                  <Text c="dimmed">{resumesError || "Резюме пока не загружены"}</Text>
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
        </div>
        <Text size="sm" c="dimmed">
          Эти резюме подтягиваются с HH и доступны для выбора на страницах откликов и автоответчика.
        </Text>
      </Stack>
    </SectionCard>
  );
}
