export type Role = "owner" | "editor" | "viewer";
export type Action = "view" | "edit" | "rename" | "share" | "delete";

export const PERMISSIONS: Record<Role, ReadonlySet<Action>> = {
  owner: new Set<Action>(["view", "edit", "rename", "share", "delete"]),
  editor: new Set<Action>(["view", "edit"]),
  viewer: new Set<Action>(["view"]),
};

export type Decision =
  | { ok: true; role: Role }
  | { ok: false; status: 403 | 404 };

export function resolveRole(
  userId: string,
  doc: { ownerId: string },
  shares: readonly { userId: string; role: "editor" | "viewer" }[],
): Role | null {
  if (doc.ownerId === userId) return "owner";
  const share = shares.find((s) => s.userId === userId);
  return share ? share.role : null;
}

export function authorize(role: Role | null, action: Action): Decision {
  if (role === null) return { ok: false, status: 404 };
  if (!PERMISSIONS[role].has(action)) return { ok: false, status: 403 };
  return { ok: true, role };
}
