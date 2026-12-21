import { createHmac, timingSafeEqual } from "node:crypto";

export type SessionPayload = { uid: string; exp: number };

function sign(body: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(body).digest();
}

export function signToken(payload: SessionPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, secret).toString("base64url")}`;
}

function isPayload(value: unknown): value is SessionPayload {
  if (typeof value !== "object" || value === null) return false;
  const { uid, exp } = value as Record<string, unknown>;
  return typeof uid === "string" && typeof exp === "number" && Number.isFinite(exp);
}

export function verifyToken(
  token: string,
  secret: string,
  now: number,
): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [body, mac] = parts;
    const given = Buffer.from(mac, "base64url");
    const expected = sign(body, secret);
    if (
      given.toString("base64url") !== mac ||
      given.length !== expected.length ||
      !timingSafeEqual(given, expected)
    ) {
      return null;
    }
    const payload: unknown = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    );
    if (!isPayload(payload) || payload.exp <= now) return null;
    return payload;
  } catch {
    return null;
  }
}
