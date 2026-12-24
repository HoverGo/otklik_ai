import { useState } from "react";
import { Button, Checkbox, Stack, TextInput } from "@mantine/core";
import { ResumeSelect } from "../components/ResumeSelect.jsx";
import { SectionCard } from "../components/SectionCard.jsx";
import { useApp } from "../context.js";
import { emptyToNull } from "../utils.js";

export function ChatsPage() {
  const { status, resumes, resumesError, loadResumes, startJob } = useApp();
  const [resumeId, setResumeId] = useState("");
  const [maxPages, setMaxPages] = useState("20");
  const [loop, setLoop] = useState(true);
  const [dryRun, setDryRun] = useState(false);
  const [botsOnly, setBotsOnly] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    await startJob("reply-chats", {
      resume_id: emptyToNull(resumeId),
      max_pages: emptyToNull(maxPages),
      loop,
      dry_run: dryRun,
      reply_chat_bots_only: botsOnly,
    });
  }

  return (
    <SectionCard>
      <form onSubmit={onSubmit}>
        <Stack>
          <ResumeSelect
            value={resumeId}
            onChange={setResumeId}
            allowAll
            resumes={resumes}
            resumesError={resumesError}
            authorized={!!status.session?.authorized}
            onReload={() => loadResumes({ force: true })}
          />
          <TextInput
            label="Максимум страниц чатов"
            type="number"
            value={maxPages}
            onChange={(event) => setMaxPages(event.currentTarget.value)}
          />
          <Checkbox label="Крутиться в цикле" checked={loop} onChange={(event) => setLoop(event.currentTarget.checked)} />
          <Checkbox label="Dry-run" checked={dryRun} onChange={(event) => setDryRun(event.currentTarget.checked)} />
          <Checkbox
            label="Отвечать только ботам"
            checked={botsOnly}
            onChange={(event) => setBotsOnly(event.currentTarget.checked)}
          />
          <Button type="submit">Запустить автоответчик</Button>
        </Stack>
      </form>
    </SectionCard>
  );
}
