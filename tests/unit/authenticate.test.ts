import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { authenticate } from "@/server/auth/authenticate";
import { hashPassword } from "@/server/auth/password";

const emailArb = fc.emailAddress();
const passwordArb = fc.string({ minLength: 1, maxLength: 32 });

describe("authenticate", () => {
  // Feature: docshare-app, Property 14: Login failure is uniform
  // **Validates: Requirements 1.3**
  it("returns the same result for unknown emails and wrong passwords", async () => {
    await fc.assert(
      fc.asyncProperty(
        emailArb,
        passwordArb,
        passwordArb,
        passwordArb,
        async (email, actual, attempt, attemptUnknown) => {
          fc.pre(attempt !== actual);
          const hash = hashPassword(actual);
          const known = async () => ({ id: "user-1", passwordHash: hash });
          const unknown = async () => null;

          const wrongPassword = await authenticate(email, attempt, known);
          const noSuchUser = await authenticate(email, attemptUnknown, unknown);

          expect(wrongPassword).toBeNull();
          expect(noSuchUser).toBeNull();
          expect(wrongPassword).toEqual(noSuchUser);
        },
      ),
      { numRuns: 20 },
    );
  });

  it("returns the user id for correct credentials", async () => {
    await fc.assert(
      fc.asyncProperty(emailArb, passwordArb, async (email, password) => {
        const hash = hashPassword(password);
        const result = await authenticate(email, password, async () => ({
          id: "user-1",
          passwordHash: hash,
        }));
        expect(result).toEqual({ id: "user-1" });
      }),
      { numRuns: 20 },
    );
  });
});
