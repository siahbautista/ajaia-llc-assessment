import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppError } from "@/lib/http/errors";
import { prisma } from "@/server/db/client";
import { signToken, verifyToken } from "./token";

export const SESSION_COOKIE = "docshare_session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const MIN_SECRET_BYTES = 32;

export type SessionUser = { id: string; name: string; email: string };

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < MIN_SECRET_BYTES) {
    throw new Error(
      `SESSION_SECRET must be set to at least ${MIN_SECRET_BYTES} bytes`,
    );
  }
  return secret;
}

export async function setSessionCookie(userId: string): Promise<void> {
  const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const token = signToken({ uid: userId, exp }, getSecret());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const payload = verifyToken(token, getSecret(), Date.now());
  if (!payload) return null;
  return prisma.user.findUnique({
    where: { id: payload.uid },
    select: { id: true, name: true, email: true },
  });
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireUserApi(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AppError(401, "unauthenticated", "Sign in required");
  return user;
}
