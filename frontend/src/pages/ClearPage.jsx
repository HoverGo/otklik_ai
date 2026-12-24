import { useState } from "react";
import { Button, Checkbox, Stack, TextInput } from "@mantine/core";
import { SectionCard } from "../components/SectionCard.jsx";
import { useApp } from "../context.js";
import { emptyToNull } from "../utils.js";

export function ClearPage() {
  const { startJob } = useApp();
  const [olderThan, setOlderThan] = useState("");
  const [blacklist, setBlacklist] = useState(false);
  const [deleteChat, setDeleteChat] = useState(false);
  const [dryRun, setDryRun] = useState(true);

  async function onSubmit(event) {
    event.preventDefault();
    await startJob("clear-negotiations", {
      older_than: emptyToNull(olderThan),
      blacklist_discard: blacklist,
      delete_chat: deleteChat,
      dry_run: dryRun,
    });
  }

  return (
    <SectionCard>
      <form onSubmit={onSubmit}>
        <Stack>
          <TextInput
            label="Удалять отклики старше N дней, иначе только отказы"
            type="number"
            value={olderThan}
            onChange={(event) => setOlderThan(event.currentTarget.value)}
          />
          <Checkbox
            label="Блокировать работодателя за отказ"
            checked={blacklist}
            onChange={(event) => setBlacklist(event.currentTarget.checked)}
          />
          <Checkbox
            label="Удалять чат"
            checked={deleteChat}
            onChange={(event) => setDeleteChat(event.currentTarget.checked)}
          />
          <Checkbox label="Dry-run" checked={dryRun} onChange={(event) => setDryRun(event.currentTarget.checked)} />
          <Button type="submit">Запустить очистку</Button>
        </Stack>
      </form>
    </SectionCard>
  );
}
