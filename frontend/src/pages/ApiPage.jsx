import { useState } from "react";
import { Button, Checkbox, Select, Stack, Textarea, TextInput } from "@mantine/core";
import { SectionCard } from "../components/SectionCard.jsx";
import { useApp } from "../context.js";

export function ApiPage() {
  const { startJob } = useApp();
  const [method, setMethod] = useState("GET");
  const [endpoint, setEndpoint] = useState("/me");
  const [args, setArgs] = useState("");
  const [rawJson, setRawJson] = useState("");
  const [json, setJson] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    await startJob("call-api", {
      method,
      endpoint,
      args,
      raw_json: rawJson,
      json,
    });
  }

  return (
    <SectionCard>
      <form onSubmit={onSubmit}>
        <Stack>
          <Select
            label="Метод"
            data={["GET", "POST", "PUT", "PATCH", "DELETE"]}
            value={method}
            onChange={(value) => setMethod(value || "GET")}
            allowDeselect={false}
          />
          <TextInput
            label="Endpoint, например /me или /vacancies"
            value={endpoint}
            onChange={(event) => setEndpoint(event.currentTarget.value)}
          />
          <TextInput
            label="Параметры key=value через пробел"
            value={args}
            onChange={(event) => setArgs(event.currentTarget.value)}
          />
          <Textarea
            label="JSON-тело, если нужно"
            minRows={5}
            value={rawJson}
            onChange={(event) => setRawJson(event.currentTarget.value)}
          />
          <Checkbox
            label="Принудительно JSON -j"
            checked={json}
            onChange={(event) => setJson(event.currentTarget.checked)}
          />
          <Button type="submit">Вызвать API</Button>
        </Stack>
      </form>
    </SectionCard>
  );
}
