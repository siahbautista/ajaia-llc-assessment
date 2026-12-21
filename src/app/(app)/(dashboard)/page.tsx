import Link from "next/link";
import type { ReactNode } from "react";
import { NewDocumentButton } from "@/components/dashboard/new-document-button";
import { UploadButton } from "@/components/dashboard/upload-button";
import { OwnedDocumentRow } from "@/components/dashboard/owned-document-row";
import { Badge } from "@/components/ui/badge";
import { formatUpdated } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listDocuments } from "@/server/documents/queries";

function Section({
  id,
  heading,
  empty,
  isEmpty,
  children,
}: {
  id: string;
  heading: string;
  empty: ReactNode;
  isEmpty: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="text-lg font-semibold text-slate-900">
        {heading}
      </h2>
      {isEmpty ? (
        <p className="mt-3 rounded-surface border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-slate-700">
          {empty}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-200 rounded-surface border border-slate-200 bg-white">
          {children}
        </ul>
      )}
    </section>
  );
}

export default async function Dashboard() {
  const user = await requireUser();
  const { owned, shared } = await listDocuments(user.id);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Documents</h1>
        <div className="flex items-start gap-2">
          <UploadButton />
          <NewDocumentButton />
        </div>
      </div>

      <Section
        id="my-documents"
        heading="My documents"
        isEmpty={owned.length === 0}
        empty="You have no documents yet. Create a new document to get started."
      >
        {owned.map((doc) => (
          <OwnedDocumentRow
            key={doc.id}
            id={doc.id}
            title={doc.title}
            updatedLabel={formatUpdated(doc.updatedAt)}
            updatedIso={doc.updatedAt.toISOString()}
          />
        ))}
      </Section>

      <Section
        id="shared-with-me"
        heading="Shared with me"
        isEmpty={shared.length === 0}
        empty="Documents other people share with you will appear here."
      >
        {shared.map((doc) => (
          <li key={doc.id} className="px-4 py-3">
            <Link
              href={`/documents/${doc.id}`}
              className="focus-ring -mx-2 flex min-h-11 flex-wrap items-center justify-between gap-3 rounded-control px-2 hover:bg-slate-50"
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium text-slate-900">
                  {doc.title}
                </span>
                <span className="text-sm text-slate-600">
                  Owned by {doc.ownerName} · Updated{" "}
                  <time dateTime={doc.updatedAt.toISOString()}>
                    {formatUpdated(doc.updatedAt)}
                  </time>
                </span>
              </span>
              <Badge tone={doc.role === "editor" ? "accent" : "neutral"}>
                {doc.role === "editor" ? "Editor" : "Viewer"}
              </Badge>
            </Link>
          </li>
        ))}
      </Section>
    </>
  );
}
