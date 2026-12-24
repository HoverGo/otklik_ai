import { useState } from "react";
import { Button, PasswordInput, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { SectionCard } from "../components/SectionCard.jsx";
import { useApp } from "../context.js";
import { emptyToNull } from "../utils.js";

export function AuthPage() {
  const { startJob } = useApp();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  async function onSubmit(event) {
    event.preventDefault();
    await startJob("authorize", {
      username,
      password: emptyToNull(password),
    });
  }

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }}>
      <SectionCard title="Вход">
        <form onSubmit={onSubmit}>
          <Stack>
            <TextInput
              label="Телефон или email"
              value={username}
              onChange={(event) => setUsername(event.currentTarget.value)}
              required
            />
            <PasswordInput
              label="Пароль, если вход не по коду"
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
            />
            <Text size="sm" c="dimmed">
              Если пароль пустой, CLI запросит одноразовый код. Его можно ввести в панели задачи.
            </Text>
            <Button type="submit">Авторизоваться</Button>
          </Stack>
        </form>
      </SectionCard>
      <SectionCard title="Сессия">
        <Stack>
          <Button onClick={() => startJob("whoami")}>Проверить whoami</Button>
          <Button color="red" variant="light" onClick={() => startJob("logout")}>
            Выйти logout
          </Button>
        </Stack>
      </SectionCard>
    </SimpleGrid>
  );
}
