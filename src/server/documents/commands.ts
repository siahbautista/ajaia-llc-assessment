import { Prisma } from "@/generated/prisma/client";
import { checkShareTarget } from "@/lib/domain/share";
import type { ShareRejection } from "@/lib/domain/share";
import { parseContent, EMPTY_CONTENT } from "@/lib/domain/content";
import { AppError } from "@/lib/http/errors";
import { prisma } from "@/server/db/client";
import { loadAuthorized } from "./queries";
import type { ShareEntry, ShareRole } from "./queries";

const DEFAULT_TITLE = "Untitled";

const SHARE_REJECTIONS: Record<ShareRejection, AppError> = {
  unknown_user: new AppError(404, "unknown_user", "No user has that email"),
  self: new AppError(400, "self_share", "You cannot share a document with yourself"),
  already_shared: new AppError(
    409,
    "already_shared",
    "This document is already shared with that user",
  ),
};

function isPrismaError(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

export async function createDocument(
  userId: string,
  title?: string,
  content?: unknown,
): Promise<{ id: string; title: string; updatedAt: Date }> {
  return prisma.document.create({
    data: {
      title: title ?? DEFAULT_TITLE,
      contentJson: content === undefined ? EMPTY_CONTENT : parseContent(content),
      ownerId: userId,
    },
    select: { id: true, title: true, updatedAt: true },
  });
}

export async function updateDocument(
  userId: string,
  documentId: string,
  changes: { title?: string; content?: unknown },
): Promise<{ updatedAt: Date }> {
  if (changes.title !== undefined) {
    await loadAuthorized(userId, documentId, "rename");
  }
  if (changes.content !== undefined) {
    await loadAuthorized(userId, documentId, "edit");
  }
  const content =
    changes.content === undefined ? undefined : parseContent(changes.content);
  try {
    return await prisma.document.update({
      where: { id: documentId },
      data: { title: changes.title, contentJson: content },
      select: { updatedAt: true },
    });
  } catch (error) {
    if (isPrismaError(error, "P2025")) {
      throw new AppError(404, "not_found", "Document not found");
    }
    throw error;
  }
}

export async function deleteDocument(
  userId: string,
  documentId: string,
): Promise<void> {
  await loadAuthorized(userId, documentId, "delete");
  await prisma.document.deleteMany({ where: { id: documentId } });
}

export async function addShare(
  userId: string,
  documentId: string,
  email: string,
  role: ShareRole,
): Promise<ShareEntry> {
  const { doc } = await loadAuthorized(userId, documentId, "share");
  const target = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, name: true, email: true },
  });
  const rejection = checkShareTarget({ id: doc.ownerId }, target, doc.shares);
  if (rejection || !target) {
    throw SHARE_REJECTIONS[rejection ?? "unknown_user"];
  }
  try {
    await prisma.documentShare.create({
      data: { documentId, userId: target.id, role },
    });
  } catch (error) {
    if (isPrismaError(error, "P2002")) throw SHARE_REJECTIONS.already_shared;
    throw error;
  }
  return { userId: target.id, name: target.name, email: target.email, role };
}

export async function removeShare(
  userId: string,
  documentId: string,
  targetUserId: string,
): Promise<void> {
  await loadAuthorized(userId, documentId, "share");
  const { count } = await prisma.documentShare.deleteMany({
    where: { documentId, userId: targetUserId },
  });
  if (count === 0) {
    throw new AppError(404, "not_found", "Share not found");
  }
}
