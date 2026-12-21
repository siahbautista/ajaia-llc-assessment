import Link from "next/link";
import { notFound } from "next/navigation";
import { DocumentView } from "@/components/editor/document-view";
import { EMPTY_CONTENT, safeParseContent } from "@/lib/domain/content";
import { AppError } from "@/lib/http/errors";
import { uuidParam } from "@/lib/http/schemas";
import { requireUser } from "@/server/auth/session";
import {
  getDocumentForUser,
  type DocumentDetail,
} from "@/server/documents/queries";

async function loadOrNotFound(
  userId: string,
  id: string,
): Promise<DocumentDetail> {
  try {
    return await getDocumentForUser(userId, id);
  } catch (error) {
    if (error instanceof AppError && (error.status === 404 || error.status === 403)) {
      notFound();
    }
    throw error;
  }
}

export default async function DocumentPage({
  params,
}: PageProps<"/documents/[id]">) {
  const user = await requireUser();
  const parsedId = uuidParam.safeParse((await params).id);
  if (!parsedId.success) notFound();

  const doc = await loadOrNotFound(user.id, parsedId.data);
  const parsedContent = safeParseContent(doc.content);

  return (
    <>
      <Link
        href="/"
        className="focus-ring -mx-2 mb-4 inline-flex min-h-11 items-center rounded-control px-2 text-sm font-medium text-accent hover:bg-slate-100"
      >
        ← Back to documents
      </Link>
      <DocumentView
        key={doc.id}
        documentId={doc.id}
        initialTitle={doc.title}
        initialContent={parsedContent.success ? parsedContent.data : EMPTY_CONTENT}
        role={doc.role}
        shares={doc.shares}
      />
    </>
  );
}
