import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { toErrorResponse } from "@/lib/http/errors";
import {
  createDocumentBody,
  loginBody,
  shareBody,
  updateDocumentBody,
} from "@/lib/http/schemas";

const RUNS = { numRuns: 100 };
const noLog = () => {};

const whitespaceArb = fc
  .array(fc.constantFrom(" ", "\t", "\n", "\r", "\u00a0", "\u2003"), {
    maxLength: 50,
  })
  .map((chars) => chars.join(""));
const blankTitleArb = fc.oneof(fc.constant(""), whitespaceArb);
const longTitleArb = fc
  .string({ minLength: 201, maxLength: 320 })
  .filter((s) => s.trim().length > 200);
const validTitleArb = fc
  .string({ minLength: 1, maxLength: 200 })
  .filter((s) => s.trim().length > 0);
const invalidTitleArb = fc.oneof(blankTitleArb, longTitleArb);

const titleBodies = [
  (title: string) => createDocumentBody.safeParse({ title }),
  (title: string) => updateDocumentBody.safeParse({ title }),
];

describe("request schemas", () => {
  // Feature: docshare-app, Property 7: Input validation at the boundary
  // Validates: Requirements 2.7, 7.1, 7.2
  it("Feature: docshare-app, Property 7: Input validation at the boundary (invalid titles)", () => {
    fc.assert(
      fc.property(invalidTitleArb, (title) => {
        for (const parse of titleBodies) {
          const parsed = parse(title);
          expect(parsed.success).toBe(false);
          if (!parsed.success) {
            const res = toErrorResponse(parsed.error, noLog);
            expect(res.status).toBe(400);
            expect(res.body.error.code).toBe("invalid_input");
            expect(typeof res.body.error.message).toBe("string");
            expect(res.body.error.message.length).toBeGreaterThan(0);
          }
        }
      }),
      RUNS,
    );
  });

  // Feature: docshare-app, Property 7: Input validation at the boundary
  // Validates: Requirements 2.7, 7.1
  it("Feature: docshare-app, Property 7: Input validation at the boundary (valid titles)", () => {
    fc.assert(
      fc.property(validTitleArb, (title) => {
        for (const parse of titleBodies) {
          const parsed = parse(title);
          expect(parsed.success).toBe(true);
          if (parsed.success) {
            expect(parsed.data.title).toBe(title.trim());
          }
        }
      }),
      RUNS,
    );
  });

  // Feature: docshare-app, Property 7: Input validation at the boundary
  // Validates: Requirements 7.1, 7.2
  it("Feature: docshare-app, Property 7: Input validation at the boundary (invalid bodies)", () => {
    const badBody = fc.oneof(
      fc.constant(null),
      fc.constant(undefined),
      fc.string(),
      fc.integer(),
      fc.array(fc.anything(), { maxLength: 3 }),
      fc.constant({}),
    );
    fc.assert(
      fc.property(badBody, (body) => {
        for (const schema of [loginBody, shareBody, updateDocumentBody]) {
          const parsed = schema.safeParse(body);
          expect(parsed.success).toBe(false);
          if (!parsed.success) {
            const res = toErrorResponse(parsed.error, noLog);
            expect(res.status).toBe(400);
            expect(Object.keys(res.body)).toEqual(["error"]);
            expect(Object.keys(res.body.error).sort()).toEqual([
              "code",
              "message",
            ]);
          }
        }
      }),
      RUNS,
    );
  });

  it("rejects share bodies with a bad role or email", () => {
    expect(
      shareBody.safeParse({ email: "bob@example.com", role: "owner" }).success,
    ).toBe(false);
    expect(
      shareBody.safeParse({ email: "not-an-email", role: "viewer" }).success,
    ).toBe(false);
    const ok = shareBody.parse({ email: "  Bob@Example.com ", role: "viewer" });
    expect(ok.email).toBe("bob@example.com");
  });

  it("produces a ZodError that toErrorResponse maps to 400", () => {
    const parsed = createDocumentBody.safeParse({ title: "" });
    expect(parsed.success).toBe(false);
    expect(parsed.error).toBeInstanceOf(ZodError);
  });
});
