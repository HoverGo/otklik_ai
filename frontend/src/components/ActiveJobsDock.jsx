import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ActionIcon, Badge, Button, Group, Indicator, Paper, Stack, Text } from "@mantine/core";
import { IconBell, IconGripVertical, IconX } from "@tabler/icons-react";
import { jobStatusColor } from "../utils.js";

const ACTIVE = new Set(["running", "waiting_input"]);
const STORAGE_KEY = "otklik.activeJobsDock";
const DOCK_WIDTH = 320;
const VIEW_MARGIN = 8;

const STATUS_LABEL = {
  running: "выполняется",
  waiting_input: "нужен ввод",
};

export function activeJobs(jobs = []) {
  return jobs.filter((job) => ACTIVE.has(job.status));
}

function readStored() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

function writeStored(patch) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readStored(), ...patch }));
}

function clampPosition(pos, size) {
  const maxX = Math.max(VIEW_MARGIN, window.innerWidth - size.width - VIEW_MARGIN);
  const maxY = Math.max(VIEW_MARGIN, window.innerHeight - size.height - VIEW_MARGIN);
  return {
    x: Math.min(Math.max(VIEW_MARGIN, pos.x), maxX),
    y: Math.min(Math.max(VIEW_MARGIN, pos.y), maxY),
  };
}

function defaultPosition(size) {
  return clampPosition(
    {
      x: window.innerWidth - size.width - 16,
      y: window.innerHeight - size.height - 16,
    },
    size,
  );
}

export function useActiveJobsDock(jobs) {
  const items = activeJobs(jobs);
  const stored = useRef(readStored()).current;
  const [hidden, setHidden] = useState(!!stored.hidden);
  const [hiddenIds, setHiddenIds] = useState(() => (Array.isArray(stored.hiddenIds) ? stored.hiddenIds : []));
  const [position, setPosition] = useState(() =>
    Number.isFinite(stored.x) && Number.isFinite(stored.y) ? { x: stored.x, y: stored.y } : null,
  );

  const activeKey = items.map((job) => job.id).join(",");

  useEffect(() => {
    if (!hidden) return;
    const known = new Set(hiddenIds);
    if (items.some((job) => !known.has(job.id))) {
      setHidden(false);
      writeStored({ hidden: false });
    }
  }, [activeKey, hidden, hiddenIds]);

  function hide() {
    const ids = items.map((job) => job.id);
    setHiddenIds(ids);
    setHidden(true);
    writeStored({ hidden: true, hiddenIds: ids });
  }

  function show() {
    setHidden(false);
    writeStored({ hidden: false });
  }

  function savePosition(next) {
    setPosition(next);
    writeStored({ x: next.x, y: next.y });
  }

  return {
    items,
    hidden,
    hide,
    show,
    position,
    setPosition,
    savePosition,
    visible: items.length > 0 && !hidden,
  };
}

export function ActiveJobsBell({ dock, waiting = false }) {
  if (!dock.items.length) return null;

  return (
    <Indicator disabled={!dock.hidden} color={waiting ? "yellow" : "hh"} size={8} offset={4}>
      <ActionIcon
        variant={dock.hidden ? "filled" : "default"}
        color={dock.hidden ? (waiting ? "yellow" : "hh") : undefined}
        size="lg"
        aria-label="Показать запущенные задачи"
        onClick={dock.show}
      >
        <IconBell size={18} />
      </ActionIcon>
    </Indicator>
  );
}

export function ActiveJobsDock({ dock, onOpen, onStop }) {
  const panelRef = useRef(null);
  const dragRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  useLayoutEffect(() => {
    if (!dock.visible || !panelRef.current) return undefined;
    const rect = panelRef.current.getBoundingClientRect();
    const size = { width: rect.width || DOCK_WIDTH, height: rect.height || 180 };
    const next = dock.position ? clampPosition(dock.position, size) : defaultPosition(size);
    if (!dock.position || next.x !== dock.position.x || next.y !== dock.position.y) {
      dock.savePosition(next);
    }

    function onResize() {
      if (!panelRef.current) return;
      const box = panelRef.current.getBoundingClientRect();
      dock.savePosition(clampPosition({ x: box.left, y: box.top }, { width: box.width, height: box.height }));
    }

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [dock.visible, dock.items.length]);

  function startDrag(event) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if (event.target.closest("button")) return;
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    };
    try {
      panel.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic or already released pointers cannot always be captured.
    }
    setDragging(true);
    event.preventDefault();

    function onMove(moveEvent) {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== moveEvent.pointerId) return;
      dock.setPosition(
        clampPosition(
          { x: moveEvent.clientX - drag.offsetX, y: moveEvent.clientY - drag.offsetY },
          { width: drag.width, height: drag.height },
        ),
      );
    }

    function onUp(upEvent) {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== upEvent.pointerId) return;
      dragRef.current = null;
      setDragging(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      if (panelRef.current) {
        const box = panelRef.current.getBoundingClientRect();
        dock.savePosition(clampPosition({ x: box.left, y: box.top }, { width: box.width, height: box.height }));
      }
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  if (!dock.visible) return null;

  const position = dock.position || { x: VIEW_MARGIN, y: VIEW_MARGIN };

  return (
    <div
      ref={panelRef}
      className={`active-jobs-dock${dragging ? " is-dragging" : ""}`}
      style={{ left: position.x, top: position.y, width: DOCK_WIDTH }}
    >
    <Paper
      withBorder
      shadow="md"
      p="sm"
      radius="lg"
    >
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <Group
            className="active-jobs-dock-handle"
            gap={6}
            wrap="nowrap"
            role="button"
            tabIndex={0}
            aria-label="Переместить блок запущенных задач"
            onPointerDown={startDrag}
            style={{ flex: 1, minWidth: 0 }}
          >
            <IconGripVertical size={16} />
            <Text size="sm" fw={700}>
              Запущенные задачи
            </Text>
          </Group>
          <ActionIcon variant="subtle" color="gray" size="sm" aria-label="Скрыть запущенные задачи" onClick={dock.hide}>
            <IconX size={16} />
          </ActionIcon>
        </Group>
        {dock.items.map((job) => (
          <Stack key={job.id} gap={6}>
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Text size="sm" fw={600} truncate>
                {job.operation}
              </Text>
              <Badge size="sm" color={jobStatusColor(job.status)} variant="light">
                {STATUS_LABEL[job.status] || job.status}
              </Badge>
            </Group>
            <Group gap={6} grow>
              <Button size="xs" variant="default" onClick={() => onOpen(job.id)}>
                Смотреть
              </Button>
              <Button size="xs" color="red" variant="light" onClick={() => onStop(job.id)}>
                Стоп
              </Button>
            </Group>
          </Stack>
        ))}
      </Stack>
    </Paper>
    </div>
  );
}
