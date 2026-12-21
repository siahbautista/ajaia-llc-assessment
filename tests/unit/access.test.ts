import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  authorize,
  resolveRole,
  type Action,
  type Role,
} from "@/lib/domain/access";

const ACTIONS: readonly Action[] = ["view", "edit", "rename", "share", "delete"];

const EXPECTED: Record<Role, readonly Action[]> = {
  owner: ["view", "edit", "rename", "share", "delete"],
  editor: ["view", "edit"],
  viewer: ["view"],
};

const roleArb = fc.constantFrom<Role | null>("owner", "editor", "viewer", null);
const actionArb = fc.constantFrom<Action>(...ACTIONS);
const shareRoleArb = fc.constantFrom<"editor" | "viewer">("editor", "viewer");
const idArb = fc.uuid();

const sharesArb = fc.array(fc.record({ userId: idArb, role: shareRoleArb }), {
  maxLength: 8,
});

describe("access", () => {
  // Feature: docshare-app, Property 1: Authorization matrix
  // Validates: Requirements 5.7, 5.8, 5.9, 7.3
  it("Property 1: Authorization matrix", () => {
    fc.assert(
      fc.property(roleArb, actionArb, (role, action) => {
        const decision = authorize(role, action);
        if (role === null) {
          expect(decision).toEqual({ ok: false, status: 404 });
        } else if (EXPECTED[role].includes(action)) {
          expect(decision).toEqual({ ok: true, role });
        } else {
          expect(decision).toEqual({ ok: false, status: 403 });
        }
      }),
      { numRuns: 100 },
    );
  });

  // Feature: docshare-app, Property 2: Role resolution
  // Validates: Requirements 5.4, 5.6
  it("Property 2: Role resolution", () => {
    fc.assert(
      fc.property(idArb, idArb, sharesArb, (userId, ownerId, shares) => {
        // Unique share rows per user, as the database enforces.
        const unique = shares.filter(
          (s, i) => shares.findIndex((o) => o.userId === s.userId) === i,
        );
        const doc = { ownerId };
        const role = resolveRole(userId, doc, unique);
        const share = unique.find((s) => s.userId === userId);

        if (userId === ownerId) expect(role).toBe("owner");
        else if (share) expect(role).toBe(share.role);
        else expect(role).toBeNull();

        if (userId !== ownerId) {
          const without = unique.filter((s) => s.userId !== userId);
          expect(resolveRole(userId, doc, without)).toBeNull();
        }
      }),
      { numRuns: 100 },
    );
  });

  describe("scenarios", () => {
    const doc = { ownerId: "alice" };
    const shares = [{ userId: "bob", role: "editor" as const }];
    const can = (user: string, action: Action) =>
      authorize(resolveRole(user, doc, shares), action).ok;

    it("owner can view, edit, share, and delete", () => {
      for (const action of ["view", "edit", "share", "delete"] as const) {
        expect(can("alice", action)).toBe(true);
      }
    });

    it("shared editor can view and edit but not share or delete", () => {
      expect(can("bob", "view")).toBe(true);
      expect(can("bob", "edit")).toBe(true);
      expect(authorize(resolveRole("bob", doc, shares), "share")).toEqual({
        ok: false,
        status: 403,
      });
      expect(authorize(resolveRole("bob", doc, shares), "delete")).toEqual({
        ok: false,
        status: 403,
      });
    });

    it("unshared user has no access to any action", () => {
      for (const action of ACTIONS) {
        expect(authorize(resolveRole("carol", doc, shares), action)).toEqual({
          ok: false,
          status: 404,
        });
      }
    });
  });
});
