import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActionIcon,
  Alert,
  AppShell,
  Badge,
  Box,
  Burger,
  Button,
  Center,
  Group,
  Loader,
  Modal,
  NavLink,
  ScrollArea,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import {
  IconApi,
  IconBriefcase,
  IconCalendar,
  IconFileText,
  IconHome,
  IconLogin,
  IconMessage,
  IconRefresh,
  IconSettings,
  IconTerminal2,
  IconTrash,
  IconUserCircle,
} from "@tabler/icons-react";
import { api } from "./api.js";
import { ActiveJobsDock, activeJobs } from "./components/ActiveJobsDock.jsx";
import { JobDrawer } from "./components/JobDrawer.jsx";
import { NAV_ITEMS, TITLES } from "./constants.js";
import { AppContext } from "./context.js";
import { ApiPage } from "./pages/ApiPage.jsx";
import { ApplyPage } from "./pages/ApplyPage.jsx";
import { AuthPage } from "./pages/AuthPage.jsx";
import { ChatsPage } from "./pages/ChatsPage.jsx";
import { ClearPage } from "./pages/ClearPage.jsx";
import { ConfigPage } from "./pages/ConfigPage.jsx";
import { ConsolePage } from "./pages/ConsolePage.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";
import { LogsPage } from "./pages/LogsPage.jsx";
import { ResumesPage } from "./pages/ResumesPage.jsx";
import { SchedulePage } from "./pages/SchedulePage.jsx";

const NAV_ICONS = {
  dashboard: IconHome,
  auth: IconLogin,
  resumes: IconFileText,
  apply: IconBriefcase,
  chats: IconMessage,
  clear: IconTrash,
  config: IconSettings,
  logs: IconFileText,
  api: IconApi,
  schedule: IconCalendar,
  console: IconTerminal2,
};

function notifyError(message) {
  notifications.show({ color: "red", title: "Ошибка", message });
}

function notifyOk(message) {
  notifications.show({ color: "teal", title: "Готово", message });
}

export default function App() {
  const [opened, { toggle, close }] = useDisclosure();
  const [status, setStatus] = useState(null);
  const [presets, setPresets] = useState({ apply: {}, last_apply: {} });
  const [view, setView] = useState("dashboard");
  const [resumes, setResumes] = useState([]);
  const [resumesProfile, setResumesProfile] = useState(null);
  const [resumesError, setResumesError] = useState("");
  const [jobId, setJobId] = useState(null);
  const [jobOpened, setJobOpened] = useState(false);
  const [addProfileOpened, setAddProfileOpened] = useState(false);
  const [newProfileId, setNewProfileId] = useState("");
  const [bootError, setBootError] = useState("");

  const refresh = useCallback(async () => {
    const nextStatus = await api("/api/status");
    const nextPresets = await api("/api/presets");
    setStatus(nextStatus);
    setPresets(nextPresets);
    setBootError("");
    return nextStatus;
  }, []);

  const loadResumes = useCallback(
    async ({ force = false, profile, authorized } = {}) => {
      const currentProfile = profile || status?.profile || ".";
      const isAuthorized = authorized ?? !!status?.session?.authorized;
      if (!isAuthorized) {
        setResumes([]);
        setResumesProfile(currentProfile);
        setResumesError("Нужна авторизация");
        return;
      }
      if (!force && resumesProfile === currentProfile) return;
      try {
        const payload = await api("/api/resumes");
        setResumes(payload.items || []);
        setResumesProfile(payload.profile || currentProfile);
        setResumesError("");
      } catch (err) {
        setResumes([]);
        setResumesProfile(currentProfile);
        setResumesError(err.message);
      }
    },
    [resumesProfile, status],
  );

  useEffect(() => {
    refresh().catch((err) => {
      setBootError(err.message);
      notifyError(err.message);
    });
  }, [refresh]);

  useEffect(() => {
    if (view === "dashboard") {
      const timer = setInterval(() => {
        refresh().catch(() => {});
      }, 8000);
      return () => clearInterval(timer);
    }
    return undefined;
  }, [refresh, view]);

  const refreshJobs = useCallback(() => {
    api("/api/jobs")
      .then((jobs) => {
        setStatus((prev) => (prev ? { ...prev, jobs } : prev));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshJobs();
    const timer = setInterval(refreshJobs, 1500);
    return () => clearInterval(timer);
  }, [refreshJobs]);

  useEffect(() => {
    if (["apply", "chats", "resumes"].includes(view) && status) {
      loadResumes({
        profile: status.profile,
        authorized: !!status.session?.authorized,
      }).catch(() => {});
    }
  }, [loadResumes, status, view]);

  const startJob = useCallback(
    async (operation, params = {}) => {
      try {
        const job = await api("/api/jobs", {
          method: "POST",
          body: JSON.stringify({
            operation,
            params,
            profile_id: status?.profile,
          }),
        });
        setStatus((prev) => {
          if (!prev) return prev;
          const jobs = [job, ...(prev.jobs || []).filter((item) => item.id !== job.id)];
          return { ...prev, jobs };
        });
        setJobId(job.id);
        setJobOpened(true);
        refreshJobs();
      } catch (err) {
        notifyError(err.message);
      }
    },
    [refreshJobs, status],
  );

  const openJob = useCallback((id) => {
    setJobId(id);
    setJobOpened(true);
  }, []);

  const stopJob = useCallback(async (id) => {
    try {
      await api(`/api/jobs/${id}/stop`, { method: "POST" });
      refreshJobs();
    } catch (err) {
      notifyError(err.message);
    }
  }, [refreshJobs]);

  async function changeProfile(id) {
    try {
      await api("/api/profiles/active", { method: "POST", body: JSON.stringify({ id }) });
      setResumes([]);
      setResumesProfile(null);
      setResumesError("");
      await refresh();
    } catch (err) {
      notifyError(err.message);
    }
  }

  async function addProfile() {
    const id = newProfileId.trim();
    if (!id) return;
    try {
      await api("/api/profiles", { method: "POST", body: JSON.stringify({ id }) });
      setAddProfileOpened(false);
      setNewProfileId("");
      await refresh();
    } catch (err) {
      notifyError(err.message);
    }
  }

  async function deleteProfile() {
    const id = status?.profile;
    if (!id || id === ".") {
      notifyError("Основной профиль удалить нельзя");
      return;
    }
    if (!window.confirm(`Удалить профиль ${id}?`)) return;
    try {
      await api(`/api/profiles/${id}`, { method: "DELETE" });
      await refresh();
    } catch (err) {
      notifyError(err.message);
    }
  }

  const contextValue = useMemo(
    () => ({
      status,
      presets,
      setPresets,
      resumes,
      resumesError,
      refresh,
      loadResumes,
      startJob,
      openJob,
      stopJob,
      notifyError,
      notifyOk,
    }),
    [status, presets, resumes, resumesError, refresh, loadResumes, startJob, openJob, stopJob],
  );

  const pages = {
    dashboard: DashboardPage,
    auth: AuthPage,
    resumes: ResumesPage,
    apply: ApplyPage,
    chats: ChatsPage,
    clear: ClearPage,
    config: ConfigPage,
    logs: LogsPage,
    api: ApiPage,
    schedule: SchedulePage,
    console: ConsolePage,
  };
  const Page = pages[view];
  const [title, subtitle] = TITLES[view];

  if (!status) {
    return (
      <Center mih="100vh">
        {bootError ? <Alert color="red">{bootError}</Alert> : <Loader />}
      </Center>
    );
  }

  const cliOk = !!status.cli?.ok;
  const authorized = !!status.session?.authorized;
  const cliProblems = (status.cli?.problems || []).join(" ");
  const runningJobs = activeJobs(status.jobs);

  const shellClass = [jobOpened ? "job-drawer-open" : "", runningJobs.length ? "has-active-jobs" : ""].filter(Boolean).join(" ") || undefined;

  return (
    <AppContext.Provider value={contextValue}>
      <div className={shellClass}>
      <AppShell
        className={shellClass}
        padding="lg"
        header={{ height: { base: 64, sm: 78 } }}
        navbar={{
          width: 280,
          breakpoint: "sm",
          collapsed: { mobile: !opened },
        }}
      >
        <AppShell.Header px="lg">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Group wrap="nowrap">
              <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
              <div>
                <Title order={2} size="h3">
                  {title}
                </Title>
                <Text size="sm" c="dimmed" visibleFrom="sm">
                  {subtitle}
                </Text>
              </div>
            </Group>
            <Group gap="xs" wrap="nowrap">
              {runningJobs.length ? (
                <Badge color={runningJobs.some((job) => job.status === "waiting_input") ? "yellow" : "hh"} variant="filled">
                  {runningJobs.length} в работе
                </Badge>
              ) : null}
              <Badge color={cliOk ? "teal" : "red"} variant="light" visibleFrom="sm">
                {cliOk ? "CLI подключён" : "CLI не найден"}
              </Badge>
              <Badge color={authorized ? "teal" : "yellow"} variant="light" visibleFrom="sm">
                {authorized ? "авторизован" : "нет токена"}
              </Badge>
              <Button
                variant="default"
                leftSection={<IconRefresh size={16} />}
                visibleFrom="sm"
                onClick={() => refresh().catch((err) => notifyError(err.message))}
              >
                Обновить
              </Button>
              <ActionIcon
                variant="default"
                size="lg"
                hiddenFrom="sm"
                aria-label="Обновить"
                onClick={() => refresh().catch((err) => notifyError(err.message))}
              >
                <IconRefresh size={18} />
              </ActionIcon>
            </Group>
          </Group>
        </AppShell.Header>

        <AppShell.Navbar p="md">
          <AppShell.Section>
            <Group gap="sm" mb="lg">
              <div className="brand-mark">О</div>
              <div>
                <Text fw={800}>Отклик</Text>
                <Text size="xs" c="dimmed">
                  кабинет соискателя
                </Text>
              </div>
            </Group>
          </AppShell.Section>
          <AppShell.Section grow component={ScrollArea}>
            <Stack gap={4}>
              {NAV_ITEMS.map((item) => {
                const Icon = NAV_ICONS[item.id];
                return (
                  <NavLink
                    key={item.id}
                    label={item.label}
                    leftSection={<Icon size={18} />}
                    active={view === item.id}
                    variant="light"
                    onClick={() => {
                      setView(item.id);
                      close();
                    }}
                  />
                );
              })}
            </Stack>
          </AppShell.Section>
          <AppShell.Section>
            <ActiveJobsDock jobs={status.jobs} onOpen={openJob} onStop={stopJob} />
          </AppShell.Section>
          <AppShell.Section>
            <Stack gap="xs" mt="md">
              <Select
                label="Профиль"
                leftSection={<IconUserCircle size={16} />}
                data={(status.profiles || []).map((profile) => ({
                  value: profile.id,
                  label: profile.name,
                }))}
                value={status.profile}
                onChange={(value) => value && changeProfile(value)}
                allowDeselect={false}
              />
              <Group grow>
                <Button variant="default" onClick={() => setAddProfileOpened(true)}>
                  Добавить
                </Button>
                <Button variant="light" color="red" onClick={deleteProfile}>
                  Удалить
                </Button>
              </Group>
            </Stack>
          </AppShell.Section>
        </AppShell.Navbar>

        <AppShell.Main>
          <Stack gap="md">
            {!cliOk && cliProblems ? <Alert color="red">{cliProblems}</Alert> : null}
            <Box key={`${view}-${status.profile}`}>
              <Page />
            </Box>
          </Stack>
        </AppShell.Main>
      </AppShell>

      <ActiveJobsDock jobs={status.jobs} onOpen={openJob} onStop={stopJob} floating />

      <JobDrawer
        jobId={jobId}
        opened={jobOpened}
        onClose={() => setJobOpened(false)}
        onFinished={() => refresh().catch(() => {})}
        onError={notifyError}
      />

      <Modal opened={addProfileOpened} onClose={() => setAddProfileOpened(false)} title="Новый профиль">
        <Stack>
          <TextInput
            label="Имя профиля"
            value={newProfileId}
            onChange={(event) => setNewProfileId(event.currentTarget.value)}
          />
          <Button onClick={addProfile}>Создать</Button>
        </Stack>
      </Modal>
      </div>
    </AppContext.Provider>
  );
}
