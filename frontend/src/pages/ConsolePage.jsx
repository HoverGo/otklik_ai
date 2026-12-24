import { useState } from "react";
import { Button, Stack, Textarea, TextInput } from "@mantine/core";
import { SectionCard } from "../components/SectionCard.jsx";
import { useApp } from "../context.js";

export function ConsolePage() {
  const { status, startJob, notifyError } = useApp();
  const [operation, setOperation] = useState("whoami");
  const [params, setParams] = useState("{}");

  async function onSubmit(event) {
    event.preventDefault();
    let parsed = {};
    try {
      parsed = JSON.parse(params || "{}");
    } catch {
      notifyError("Некорректный JSON");
      return;
    }
    await startJob(operation, parsed);
  }

  return (
    <SectionCard>
      <Stack>
        <form onSubmit={onSubmit}>
          <Stack>
            <TextInput
              label="Операция"
              value={operation}
              onChange={(event) => setOperation(event.currentTarget.value)}
            />
            <Textarea
              label="JSON параметров операции"
              minRows={5}
              value={params}
              onChange={(event) => setParams(event.currentTarget.value)}
            />
            <Button type="submit">Запустить</Button>
          </Stack>
        </form>
        <pre className="terminal tall">{status.help || ""}</pre>
      </Stack>
    </SectionCard>
  );
}
