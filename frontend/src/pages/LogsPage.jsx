import { useEffect, useState } from "react";
import { Button, Group, Loader, Stack } from "@mantine/core";
import { api } from "../api.js";
import { SectionCard } from "../components/SectionCard.jsx";
import { useApp } from "../context.js";

export function LogsPage() {
  const { notifyError, notifyOk } = useApp();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const logs = await api("/api/logs");
      setText(logs.text || "Лог пуст");
    } catch (err) {
      notifyError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function clearLogs() {
    try {
      await api("/api/logs/clear", { method: "POST" });
      notifyOk("Лог очищен");
      await load();
    } catch (err) {
      notifyError(err.message);
    }
  }

  return (
    <SectionCard>
      <Stack>
        <Group>
          <Button variant="default" onClick={load}>
            Обновить
          </Button>
          <Button color="red" variant="light" onClick={clearLogs}>
            Очистить лог
          </Button>
        </Group>
        {loading ? <Loader /> : <pre className="terminal tall">{text}</pre>}
      </Stack>
    </SectionCard>
  );
}
