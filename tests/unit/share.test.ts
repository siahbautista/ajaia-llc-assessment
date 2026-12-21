import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkShareTarget } from "@/lib/domain/share";

const idArb = fc.uuid();
const existingArb = fc.array(fc.record({ userId: idArb }), { maxLength: 8 });

describe("share", () => {
  // Feature: docshare-app, Property 3: Share target rules
  // Validates: Requirements 5.2, 9.1
  it("Feature: docshare-app, Property 3: Share target rules", () => {
    fc.assert(
      fc.property(
        idArb,
        idArb,
        existingArb,
        fc.boolean(),
        (ownerId, targetId, existing, targetMissing) => {
          const owner = { id: ownerId };
          const target = targetMissing ? null : { id: targetId };
          const expected =
            target === null
              ? "unknown_user"
              : target.id === owner.id
                ? "self"
                : existing.some((s) => s.userId === target.id)
                  ? "already_shared"
                  : null;
          expect(checkShareTarget(owner, target, existing)).toBe(expected);
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: docshare-app, Property 3: Share target rules (each rejection is distinct)
  it("Property 3: each rejection is distinct", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(idArb, { minLength: 3, maxLength: 3 }),
        existingArb,
        ([ownerId, sharedId, freshId], others) => {
          const owner = { id: ownerId };
          const existing = [
            ...others.filter((s) => ![ownerId, freshId].includes(s.userId)),
            { userId: sharedId },
          ];
          const results = [
            checkShareTarget(owner, null, existing),
            checkShareTarget(owner, { id: ownerId }, existing),
            checkShareTarget(owner, { id: sharedId }, existing),
            checkShareTarget(owner, { id: freshId }, existing),
          ];
          expect(results).toEqual([
            "unknown_user",
            "self",
            "already_shared",
            null,
          ]);
          expect(new Set(results).size).toBe(4);
        },
      ),
      { numRuns: 100 },
    );
  });

  it("rejects a duplicate share of the same user", () => {
    const owner = { id: "alice" };
    const bob = { id: "bob" };
    expect(checkShareTarget(owner, bob, [])).toBeNull();
    expect(checkShareTarget(owner, bob, [{ userId: "bob" }])).toBe(
      "already_shared",
    );
  });
});
