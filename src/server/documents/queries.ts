import { AppError } from "@/lib/http/errors";
import { authorize, resolveRole } from "@/lib/domain/access";
import type { Action, Role } from "@/lib/domain/access";
import { prisma } from "@/server/db/client";

export type ShareRole = "editor" | "viewer";

export type OwnedDocumentRow = {
  id: string;
  title: string;
  updatedAt: Date;
};

export type SharedDocumentRow = OwnedDocumentRow & {
  ownerName: string;
  role: ShareRole;
};

export type ShareEntry = {
  userId: string;
  name: string;
  email: string;
  role: ShareRole;
};

export type DocumentDetail = {
  id: string;
  title: string;
  content: unknown;
  updatedAt: Date;
  role: Role;
  shares?: ShareEntry[];
};

export async function loadAuthorized(
  userId: string,
  documentId: string,
  action: Action,
) {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: {
      shares: {
        include: { user: { select: { name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  const decision = authorize(
    doc ? resolveRole(userId, doc, doc.shares) : null,
    action,
  );
  if (!doc || !decision.ok) {
    const status = decision.ok ? 404 : decision.status;
    throw status === 403
      ? new AppError(403, "forbidden", "You do not have permission to do that")
      : new AppError(404, "not_found", "Document not found");
  }
  return { doc, role: decision.role };
}

export async function listDocuments(
  userId: string,
): Promise<{ owned: OwnedDocumentRow[]; shared: SharedDocumentRow[] }> {
  const [owned, shares] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: userId },
      select: { id: true, title: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.documentShare.findMany({
      where: { userId },
      select: {
        role: true,
        document: {
          select: {
            id: true,
            title: true,
            updatedAt: true,
            owner: { select: { name: true } },
          },
        },
      },
      orderBy: { document: { updatedAt: "desc" } },
    }),
  ]);
  return {
    owned,
    shared: shares.map(({ role, document }) => ({
      id: document.id,
      title: document.title,
      updatedAt: document.updatedAt,
      ownerName: document.owner.name,
      role,
    })),
  };
}

export async function getDocumentForUser(
  userId: string,
  documentId: string,
): Promise<DocumentDetail> {
  const { doc, role } = await loadAuthorized(userId, documentId, "view");
  const detail: DocumentDetail = {
    id: doc.id,
    title: doc.title,
    content: doc.contentJson,
    updatedAt: doc.updatedAt,
    role,
  };
  if (role === "owner") {
    detail.shares = doc.shares.map((s) => ({
      userId: s.userId,
      name: s.user.name,
      email: s.user.email,
      role: s.role,
    }));
  }
  return detail;
}
