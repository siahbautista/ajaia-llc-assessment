"use client";

import { useState } from "react";
import { useDocumentSave } from "./use-document-save";
import { SaveStatus } from "./save-status";
import { Badge } from "@/components/ui/badge";
import type { Content } from "@/lib/domain/content";
import type { Role } from "@/lib/domain/access";
import { MAX_TITLE_LENGTH } from "@/lib/domain/content";
import { EditorLoader } from "./editor-loader";
import { ShareDialog } from "@/components/share/share-dialog";
import type { ShareEntry } from "@/server/documents/queries";

export type DocumentViewProps = {
  documentId: string;
  initialTitle: string;
  initialContent: Content;
  role: Role;
  shares?: ShareEntry[];
};

const roleLabels: Record<Role, string> = {
  owner: "Owner",
  editor: "Editor",
  viewer: "Viewer",
};

export function DocumentView({
  documentId,
  initialTitle,
  initialContent,
  role,
  shares = [],
}: DocumentViewProps) {
  const [title, setTitle] = useState(initialTitle);
  const editable = role === "owner" || role === "editor";
  const { status, pushContent, pushTitle, retry, latestTitle } = useDocumentSave(
    documentId,
    { title: initialTitle, content: initialContent },
    editable,
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {role === "owner" ? (
          <>
            <h1 className="sr-only">{title.trim() || "Untitled document"}</h1>
            <input
            type="text"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (event.target.value.trim() !== "") pushTitle(event.target.value);
            }}
            onBlur={() => {
              if (title.trim() === "") setTitle(latestTitle());
            }}
            maxLength={MAX_TITLE_LENGTH}
            aria-label="Document title"
            className="focus-ring min-h-11 min-w-0 flex-1 rounded-control border border-transparent bg-transparent px-2 text-2xl font-semibold text-slate-900 hover:border-slate-300 focus:border-slate-300"
            />
          </>
        ) : (
          <h1 className="min-w-0 flex-1 truncate px-2 text-2xl font-semibold text-slate-900">
            {title}
          </h1>
        )}
        {role === "owner" && title.trim() === "" ? (
          <span role="alert" className="text-sm text-red-700">
            Title can&apos;t be empty
          </span>
        ) : null}
        <Badge tone={role === "viewer" ? "neutral" : "accent"}>
          {roleLabels[role]}
        </Badge>
        {role === "owner" ? (
          <ShareDialog documentId={documentId} initialShares={shares} />
        ) : null}
        {editable ? <SaveStatus status={status} onRetry={retry} /> : null}
      </div>
      <EditorLoader
        initialContent={initialContent}
        editable={editable}
        onChange={pushContent}
      />
    </>
  );
}
