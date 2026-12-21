import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/server/auth/password";

const passwordArb = fc.string({ minLength: 1, maxLength: 64 });

describe("password hashing", () => {
  // Feature: docshare-app, Property 5: Password hashing round trip
  // **Validates: Requirements 1.7**
  it("verifies the original password and never stores it verbatim", () => {
    fc.assert(
      fc.property(passwordArb, (password) => {
        const stored = hashPassword(password);
        expect(stored).not.toBe(password);
        expect(verifyPassword(password, stored)).toBe(true);
      }),
      { numRuns: 20 },
    );
  });

  // Feature: docshare-app, Property 5: Password hashing round trip
  it("rejects any different password", () => {
    fc.assert(
      fc.property(passwordArb, passwordArb, (password, other) => {
        fc.pre(password !== other);
        expect(verifyPassword(other, hashPassword(password))).toBe(false);
      }),
      { numRuns: 20 },
    );
  });

  // Feature: docshare-app, Property 5: Password hashing round trip
  it("returns false for malformed stored hashes", () => {
    for (const bad of ["", "garbage", "scrypt$", "scrypt$ab$cd", "bcrypt$aa$bb", "$$"]) {
      expect(verifyPassword("pw", bad)).toBe(false);
    }
  });
});
