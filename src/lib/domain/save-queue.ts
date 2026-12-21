export type SaveStatus = "idle" | "saving" | "saved" | "error";

export interface SaveQueue<T> {
  push(value: T): void;
  retry(): void;
  flush(): Promise<void>;
  subscribe(listener: (status: SaveStatus) => void): () => void;
  getStatus(): SaveStatus;
  dispose(): void;
}

export interface SaveQueueOptions<T> {
  send: (value: T) => Promise<void>;
  delayMs?: number;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

type Pending<T> = { value: T } | null;

export function createSaveQueue<T>(options: SaveQueueOptions<T>): SaveQueue<T> {
  const { send, delayMs = 800 } = options;
  const setTimer =
    options.setTimer ?? ((callback, ms) => setTimeout(callback, ms));
  const clearTimer =
    options.clearTimer ??
    ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));

  const listeners = new Set<(status: SaveStatus) => void>();
  let status: SaveStatus = "idle";
  let pending: Pending<T> = null;
  let inFlight: Promise<void> | null = null;
  let timer: unknown = null;
  let timerActive = false;
  let disposed = false;

  function setStatus(next: SaveStatus): void {
    if (next === status) return;
    status = next;
    for (const listener of [...listeners]) listener(next);
  }

  function cancelTimer(): void {
    if (!timerActive) return;
    clearTimer(timer);
    timerActive = false;
    timer = null;
  }

  async function run(value: T): Promise<void> {
    let failed = false;
    try {
      await send(value);
    } catch {
      failed = true;
      pending ??= { value };
    }
    inFlight = null;
    if (disposed) return;
    if (failed) {
      cancelTimer();
      setStatus("error");
      return;
    }
    if (pending) {
      cancelTimer();
      start();
    } else {
      setStatus(timerActive ? "saving" : "saved");
    }
  }

  function start(): void {
    if (inFlight || !pending || disposed) return;
    const { value } = pending;
    pending = null;
    setStatus("saving");
    inFlight = run(value);
  }

  function schedule(): void {
    cancelTimer();
    timerActive = true;
    timer = setTimer(() => {
      timerActive = false;
      timer = null;
      start();
    }, delayMs);
  }

  return {
    push(value) {
      if (disposed) return;
      pending = { value };
      if (status !== "error") setStatus("saving");
      schedule();
    },

    retry() {
      if (disposed) return;
      cancelTimer();
      start();
    },

    async flush() {
      if (disposed) return;
      for (;;) {
        cancelTimer();
        if (!inFlight) {
          if (!pending) return;
          start();
        }
        await inFlight;
        if (status === "error" || disposed) return;
      }
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    getStatus() {
      return status;
    },

    dispose() {
      disposed = true;
      cancelTimer();
      listeners.clear();
    },
  };
}
