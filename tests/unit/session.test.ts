import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { signToken, verifyToken } from "@/server/auth/token";

const secretArb = fc.string({ minLength: 1, maxLength: 64 });
const payloadArb = fc.record({
  uid: fc.string({ minLength: 1, maxLength: 40 }),
  exp: fc.integer({ min: 1000, max: 2_000_000_000_000 }),
});

describe("session token", () => {
  // Feature: docshare-app, Property 4: Session token integrity
  // **Validates: Requirements 1.2, 1.7**
  it("round-trips the payload before expiry", () => {
    fc.assert(
      fc.property(payloadArb, secretArb, (payload, secret) => {
        const token = signToken(payload, secret);
        expect(verifyToken(token, secret, payload.exp - 1)).toEqual(payload);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: docshare-app, Property 4: Session token integrity
  it("rejects any single-character change", () => {
    fc.assert(
      fc.property(
        payloadArb,
        secretArb,
        fc.nat(),
        fc.string({ minLength: 1, maxLength: 1 }),
        (payload, secret, idx, ch) => {
          const token = signToken(payload, secret);
          const i = idx % token.length;
          fc.pre(token[i] !== ch);
          const tampered = token.slice(0, i) + ch + token.slice(i + 1);
          expect(verifyToken(tampered, secret, payload.exp - 1)).toBeNull();
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: docshare-app, Property 4: Session token integrity
  it("rejects a token verified with a different secret", () => {
    fc.assert(
      fc.property(payloadArb, secretArb, secretArb, (payload, a, b) => {
        fc.pre(a !== b);
        const token = signToken(payload, a);
        expect(verifyToken(token, b, payload.exp - 1)).toBeNull();
      }),
      { numRuns: 100 },
    );
  });

  // Feature: docshare-app, Property 4: Session token integrity
  it("rejects an expired token", () => {
    fc.assert(
      fc.property(
        payloadArb,
        secretArb,
        fc.nat({ max: 1_000_000 }),
        (payload, secret, extra) => {
          const token = signToken(payload, secret);
          expect(verifyToken(token, secret, payload.exp + extra)).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: docshare-app, Property 4: Session token integrity
  it("returns null for garbage input without throwing", () => {
    fc.assert(
      fc.property(fc.string(), secretArb, (garbage, secret) => {
        expect(verifyToken(garbage, secret, 0)).toBeNull();
      }),
      { numRuns: 100 },
    );
    expect(verifyToken("", "s", 0)).toBeNull();
    expect(verifyToken("a.b.c", "s", 0)).toBeNull();
  });
});
