"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { apiRequest } from "@/lib/client/api";
import type { Content } from "@/lib/domain/content";
import {
  createSaveQueue,
  type SaveQueue,
  type SaveStatus,
} from "@/lib/domain/save-queue";

type Snapshot = { title: string; content: Content };

const noopSubscribe = () => () => {};

export function useDocumentSave(
  documentId: string,
  initial: Snapshot,
  enabled: boolean,
) {
  const [queue, setQueue] = useState<SaveQueue<Snapshot> | null>(null);
  const latest = useRef<Snapshot>(initial);
  const saved = useRef<Snapshot>(initial);
  const leaving = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const created = createSaveQueue<Snapshot>({
      send: async (snapshot) => {
        const changes: Partial<Snapshot> = {};
        if (snapshot.title !== saved.current.title) changes.title = snapshot.title;
        if (snapshot.content !== saved.current.content) {
          changes.content = snapshot.content;
        }
        if (Object.keys(changes).length === 0) return;
        const result = await apiRequest(
          `/api/documents/${documentId}`,
          "PATCH",
          changes,
          { keepalive: leaving.current },
        );
        if (!result.ok) throw new Error(result.message);
        saved.current = { ...saved.current, ...changes };
      },
    });
    setQueue(created);

    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    const flush = () => {
      leaving.current = true;
      void created.flush().finally(() => {
        leaving.current = false;
      });
    };
    document.addEventListener("visibilitychange", flushWhenHidden);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", flushWhenHidden);
      window.removeEventListener("pagehide", flush);
      flush();
      created.dispose();
      setQueue(null);
    };
  }, [documentId, enabled]);

  const subscribe = useCallback(
    (onChange: () => void) =>
      queue ? queue.subscribe(onChange) : noopSubscribe(),
    [queue],
  );
  const status: SaveStatus = useSyncExternalStore(
    subscribe,
    () => queue?.getStatus() ?? "idle",
    () => "idle",
  );

  useEffect(() => {
    if (status !== "saving" && status !== "error") return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  const pushContent = useCallback(
    (content: Content) => {
      latest.current = { ...latest.current, content };
      queue?.push(latest.current);
    },
    [queue],
  );
  const pushTitle = useCallback(
    (title: string) => {
      latest.current = { ...latest.current, title };
      queue?.push(latest.current);
    },
    [queue],
  );
  const latestTitle = useCallback(() => latest.current.title, []);
  const retry = useCallback(() => queue?.retry(), [queue]);

  return { status, pushContent, pushTitle, retry, latestTitle };
}
