import { useEffect, useRef, useState } from "react";
import { Badge, Button, Drawer, Group, Stack, Text, TextInput } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { api } from "../api.js";
import { jobStatusColor } from "../utils.js";

export function JobDrawer({ jobId, opened, onClose, onFinished, onError }) {
  const [job, setJob] = useState(null);
  const [prompt, setPrompt] = useState("");
  const outputRef = useRef(null);
  const onFinishedRef = useRef(onFinished);

  useEffect(() => {
    onFinishedRef.current = onFinished;
  }, [onFinished]);

  useEffect(() => {
    if (!jobId || !opened) return undefined;
    const source = new EventSource(`/api/jobs/${jobId}/stream`);
    source.onmessage = (event) => {
      const next = JSON.parse(event.data);
      setJob(next);
      if (!["running", "waiting_input"].includes(next.status)) {
        source.close();
        onFinishedRef.current?.();
      }
    };
    source.onerror = () => {
      source.close();
    };
    return () => source.close();
  }, [jobId, opened]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [job?.output]);

  async function stopJob() {
    if (!jobId) return;
    try {
      await api(`/api/jobs/${jobId}/stop`, { method: "POST" });
    } catch (err) {
      onError?.(err.message);
    }
  }

  async function sendPrompt(event) {
    event.preventDefault();
    if (!jobId) return;
    try {
      await api(`/api/jobs/${jobId}/input`, {
        method: "POST",
        body: JSON.stringify({ text: prompt }),
      });
      setPrompt("");
    } catch (err) {
      onError?.(err.message);
    }
  }

  const waiting = job?.status === "waiting_input" && job?.prompt;
  const compact = useMediaQuery("(max-width: 62em)");

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position={compact ? "bottom" : "right"}
      size={compact ? "46%" : 420}
      offset={compact ? 0 : 12}
      radius={compact ? 0 : "lg"}
      withOverlay={false}
      lockScroll={false}
      trapFocus={false}
      closeOnClickOutside={false}
      closeOnEscape={false}
      returnFocus={false}
      padding="md"
      shadow="xl"
      classNames={{ content: "job-drawer" }}
      title={
        <Group gap="sm">
          <Text fw={700}>{job ? `${job.operation} · ${job.id}` : "Задача"}</Text>
          {job ? (
            <Badge color={jobStatusColor(job.status)} variant="light">
              {job.status}
            </Badge>
          ) : null}
        </Group>
      }
    >
      <Stack gap="md" h="100%">
        <Group>
          <Button color="red" variant="light" onClick={stopJob}>
            Остановить
          </Button>
          <Button variant="default" onClick={onClose}>
            Скрыть
          </Button>
        </Group>
        <pre ref={outputRef} className="terminal tall" style={{ flex: 1 }}>
          {job?.output || ""}
        </pre>
        {waiting ? (
          <form onSubmit={sendPrompt}>
            <Stack gap="sm">
              <Text size="sm">{job.prompt.prompt}</Text>
              <Group align="flex-end">
                <TextInput
                  style={{ flex: 1 }}
                  value={prompt}
                  onChange={(event) => setPrompt(event.currentTarget.value)}
                />
                <Button type="submit">Отправить</Button>
              </Group>
            </Stack>
          </form>
        ) : null}
      </Stack>
    </Drawer>
  );
}
