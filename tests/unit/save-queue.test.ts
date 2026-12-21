import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSaveQueue, type SaveStatus } from "@/lib/domain/save-queue";

const DELAY = 800;

interface Call {
  value: number;
  settled: boolean;
  resolve: () => void;
  reject: () => void;
}

function harness() {
  let now = 0;
  let nextId = 1;
  const timers = new Map<number, { at: number; cb: () => void }>();
  const calls: Call[] = [];
  const received: number[] = [];
  let maxInFlight = 0;

  const inFlight = () => calls.filter((c) => !c.settled).length;

  const queue = createSaveQueue<number>({
    delayMs: DELAY,
    setTimer: (cb, ms) => {
      const id = nextId++;
      timers.set(id, { at: now + ms, cb });
      return id;
    },
    clearTimer: (h) => {
      timers.delete(h as number);
    },
    send: (value) =>
      new Promise<void>((res, rej) => {
        const call: Call = {
          value,
          settled: false,
          resolve: () => {
            if (call.settled) return;
            call.settled = true;
            received.push(value);
            res();
          },
          reject: () => {
            if (call.settled) return;
            call.settled = true;
            rej(new Error("fail"));
          },
        };
        calls.push(call);
        maxInFlight = Math.max(maxInFlight, inFlight());
      }),
  });

  const tick = () => new Promise<void>((r) => setTimeout(r, 0));

  async function advance(ms: number) {
    const target = now + ms;
    for (;;) {
      const due = [...timers.entries()]
        .filter(([, t]) => t.at <= target)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      now = Math.max(now, due[1].at);
      timers.delete(due[0]);
      due[1].cb();
      await tick();
    }
    now = target;
    await tick();
  }

  async function settleOldest(ok: boolean) {
    const call = calls.find((c) => !c.settled);
    if (!call) return;
    if (ok) call.resolve();
    else call.reject();
    await tick();
  }

  return {
    queue,
    calls,
    received,
    timers,
    inFlight,
    advance,
    settleOldest,
    tick,
    maxInFlight: () => maxInFlight,
  };
}

type Action =
  | { kind: "push"; value: number }
  | { kind: "advance"; ms: number }
  | { kind: "resolve" };

const actionArb: fc.Arbitrary<Action> = fc.oneof(
  fc.record({ kind: fc.constant("push" as const), value: fc.integer() }),
  fc.record({
    kind: fc.constant("advance" as const),
    ms: fc.integer({ min: 0, max: 2000 }),
  }),
  fc.record({ kind: fc.constant("resolve" as const) }),
);

describe("save queue", () => {
  // Feature: docshare-app, Property 8: Single-flight save queue
  // Validates: Requirements 4.1, 4.3
  it("Feature: docshare-app, Property 8: Single-flight save queue", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(actionArb, { maxLength: 40 }), async (actions) => {
        const h = harness();
        let lastPushed: number | undefined;
        for (const a of actions) {
          if (a.kind === "push") {
            h.queue.push(a.value);
            lastPushed = a.value;
          } else if (a.kind === "advance") await h.advance(a.ms);
          else await h.settleOldest(true);
          expect(h.inFlight()).toBeLessThanOrEqual(1);
        }
        for (let i = 0; i < 100; i++) {
          await h.advance(DELAY);
          if (h.inFlight() === 0 && h.timers.size === 0) break;
          await h.settleOldest(true);
        }
        expect(h.maxInFlight()).toBeLessThanOrEqual(1);
        expect(h.inFlight()).toBe(0);
        if (lastPushed !== undefined) {
          expect(h.received.at(-1)).toBe(lastPushed);
          expect(h.queue.getStatus()).toBe("saved");
        }
      }),
      { numRuns: 150 },
    );
  });

  // Feature: docshare-app, Property 8: Single-flight save queue
  // Validates: Requirements 4.1
  it("Feature: docshare-app, Property 8: a burst of pushes under 800ms apart yields one send", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            value: fc.integer(),
            gap: fc.integer({ min: 0, max: DELAY - 1 }),
          }),
          { minLength: 1, maxLength: 30 },
        ),
        async (burst) => {
          const h = harness();
          for (const p of burst) {
            h.queue.push(p.value);
            await h.advance(p.gap);
          }
          expect(h.calls).toHaveLength(0);
          await h.advance(DELAY);
          expect(h.calls).toHaveLength(1);
          expect(h.calls[0]!.value).toBe(burst.at(-1)!.value);
        },
      ),
      { numRuns: 150 },
    );
  });

  // Feature: docshare-app, Property 9: Failed save retains content
  // Validates: Requirements 4.4
  it("Feature: docshare-app, Property 9: Failed save retains content", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer(),
        fc.array(fc.integer(), { maxLength: 5 }),
        async (first, during) => {
          const h = harness();
          h.queue.push(first);
          await h.advance(DELAY);
          expect(h.calls).toHaveLength(1);
          for (const v of during) h.queue.push(v);
          await h.settleOldest(false);
          expect(h.queue.getStatus()).toBe("error");
          const latest = during.length > 0 ? during.at(-1)! : first;
          const before = h.calls.length;
          h.queue.retry();
          await h.tick();
          expect(h.calls).toHaveLength(before + 1);
          expect(h.calls.at(-1)!.value).toBe(latest);
          await h.settleOldest(true);
          expect(h.queue.getStatus()).toBe("saved");
        },
      ),
      { numRuns: 150 },
    );
  });

  it("goes idle -> saving -> saved", async () => {
    const h = harness();
    const seen: SaveStatus[] = [h.queue.getStatus()];
    h.queue.subscribe((s) => seen.push(s));
    h.queue.push(1);
    await h.advance(DELAY);
    await h.settleOldest(true);
    expect(seen).toEqual(["idle", "saving", "saved"]);
  });

  it("flush sends immediately and resolves", async () => {
    const h = harness();
    h.queue.push(7);
    const p = h.queue.flush();
    await h.tick();
    expect(h.calls.map((c) => c.value)).toEqual([7]);
    await h.settleOldest(true);
    await p;
    expect(h.queue.getStatus()).toBe("saved");
    expect(h.timers.size).toBe(0);
  });

  it("flush never rejects on failure", async () => {
    const h = harness();
    h.queue.push(7);
    const p = h.queue.flush();
    await h.tick();
    await h.settleOldest(false);
    await expect(p).resolves.toBeUndefined();
    expect(h.queue.getStatus()).toBe("error");
  });

  it("dispose cancels pending sends", async () => {
    const h = harness();
    h.queue.push(1);
    h.queue.dispose();
    await h.advance(DELAY * 2);
    expect(h.calls).toHaveLength(0);
    expect(h.timers.size).toBe(0);
  });
});
