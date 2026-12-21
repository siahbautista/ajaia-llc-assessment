export type ShareRejection = "unknown_user" | "self" | "already_shared";

export function checkShareTarget(
  owner: { id: string },
  target: { id: string } | null,
  existing: readonly { userId: string }[],
): ShareRejection | null {
  if (target === null) return "unknown_user";
  if (target.id === owner.id) return "self";
  if (existing.some((s) => s.userId === target.id)) return "already_shared";
  return null;
}
