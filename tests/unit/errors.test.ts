import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  AppError,
  handle,
  parseJsonBody,
  toErrorResponse,
} from "@/lib/http/errors";

const RUNS = { numRuns: 100 };
const noLog = () => {};

function expectStandardShape(res: ReturnType<typeof toErrorResponse>) {
  expect(Object.keys(res.body)).toEqual(["error"]);
  expect(Object.keys(res.body.error).sort()).toEqual(["code", "message"]);
  expect(typeof res.body.error.code).toBe("string");
  expect(typeof res.body.error.message).toBe("string");
}

describe("toErrorResponse", () => {
  // Feature: docshare-app, Property 13: Error shape and secrecy
  // Validates: Requirements 7.2, 7.4
  it("Feature: docshare-app, Property 13: Error shape and secrecy (AppError)", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 400, max: 599 }),
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        (status, code, message) => {
          const res = toErrorResponse(new AppError(status, code, message), noLog);
          expectStandardShape(res);
          expect(res.status).toBe(status);
          expect(res.body.error).toEqual({ code, message });
        },
      ),
      RUNS,
    );
  });

  // Feature: docshare-app, Property 13: Error shape and secrecy
  // Validates: Requirements 7.2, 7.4
  it("Feature: docshare-app, Property 13: Error shape and secrecy (ZodError)", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }).filter((k) => k !== "__proto__"),
        fc.anything(),
        (key, value) => {
          const schema = z.object({ [key]: z.string().min(1) });
          const parsed = schema.safeParse({ [key]: value === "" ? 0 : value });
          fc.pre(!parsed.success);
          const res = toErrorResponse(parsed.error, noLog);
          expectStandardShape(res);
          expect(res.status).toBe(400);
          expect(res.body.error.code).toBe("invalid_input");
        },
      ),
      RUNS,
    );
  });

  // Feature: docshare-app, Property 13: Error shape and secrecy
  // Validates: Requirements 7.2, 7.4
  it("Feature: docshare-app, Property 13: Error shape and secrecy (unknown errors)", () => {
    const secret = fc
      .string({ minLength: 6, maxLength: 30 })
      .map((s) => `SECRET_${s}`);
    const throwable = fc.oneof(
      fc
        .tuple(secret, secret)
        .map(([message, frame]) => {
          const e = new Error(message);
          e.stack = `Error: ${message}\n    at ${frame} (/srv/app/file.ts:1:1)`;
          return { thrown: e as unknown, secrets: [message, frame] };
        }),
      secret.map((s) => ({ thrown: s as unknown, secrets: [s] })),
      secret.map((s) => ({ thrown: { message: s, stack: s } as unknown, secrets: [s] })),
      fc.constantFrom(null, undefined, 42, true).map((t) => ({
        thrown: t as unknown,
        secrets: [] as string[],
      })),
    );
    fc.assert(
      fc.property(throwable, ({ thrown, secrets }) => {
        const log = vi.fn();
        const res = toErrorResponse(thrown, log);
        expectStandardShape(res);
        expect(res.status).toBe(500);
        expect(res.body.error.code).toBe("internal_error");
        expect(res.body.error.message).toBe("Something went wrong");
        const serialized = JSON.stringify(res.body);
        for (const s of secrets) expect(serialized).not.toContain(s);
        expect(serialized).not.toMatch(/\bat\s.*\(/);
        expect(log).toHaveBeenCalledWith(thrown);
      }),
      RUNS,
    );
  });

  it("handle() returns a JSON Response with the standard shape", async () => {
    const wrapped = handle(async () => {
      throw new AppError(404, "not_found", "Not found");
    });
    const res = await wrapped();
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: "not_found", message: "Not found" },
    });
  });
});

describe("parseJsonBody", () => {
  const post = (body: string) =>
    new Request("http://localhost/api", { method: "POST", body });

  it("returns parsed JSON for valid bodies", async () => {
    await expect(parseJsonBody(post('{"a":1}'))).resolves.toEqual({ a: 1 });
  });

  it("turns malformed or empty JSON into AppError 400 invalid_json", async () => {
    for (const body of ["", "{", "not json", '{"a":']) {
      const err = await parseJsonBody(post(body)).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(AppError);
      expect(err).toMatchObject({ status: 400, code: "invalid_json" });
      expect(toErrorResponse(err, noLog).status).toBe(400);
    }
  });
});
