"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/client/api";

type Mode = "view" | "renaming";

export function OwnedDocumentRow({
  id,
  title,
  updatedLabel,
  updatedIso,
}: {
  id: string;
  title: string;
  updatedLabel: string;
  updatedIso: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("view");
  const [draft, setDraft] = useState(title);
  const [renameError, setRenameError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function startRename() {
    setDraft(title);
    setRenameError(undefined);
    setMode("renaming");
  }

  async function submitRename(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setRenameError(undefined);
    const result = await apiRequest(`/api/documents/${id}`, "PATCH", {
      title: draft,
    });
    setSaving(false);
    if (!result.ok) {
      setRenameError(result.message);
      return;
    }
    setMode("view");
    router.refresh();
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError(null);
    const result = await apiRequest(`/api/documents/${id}`, "DELETE");
    if (!result.ok) {
      setDeleteError(result.message);
      setDeleting(false);
      return;
    }
    setConfirmingDelete(false);
    setDeleting(false);
    router.refresh();
  }

  function closeDeleteDialog() {
    setConfirmingDelete(false);
    setDeleteError(null);
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      {mode === "renaming" ? (
        <form
          onSubmit={submitRename}
          className="flex min-w-0 flex-1 flex-wrap items-end gap-2"
        >
          <div className="min-w-48 flex-1">
            <Input
              label="Document title"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              error={renameError}
              autoFocus
              required
            />
          </div>
          <Button type="submit" loading={saving}>
            Save
          </Button>
          <Button
            variant="secondary"
            size="md"
            disabled={saving}
            onClick={() => setMode("view")}
          >
            Cancel
          </Button>
        </form>
      ) : (
        <>
          <Link
            href={`/documents/${id}`}
            className="focus-ring -mx-2 flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-control px-2 hover:bg-slate-50"
          >
            <span className="truncate font-medium text-slate-900">{title}</span>
            <span className="text-sm text-slate-600">
              Updated <time dateTime={updatedIso}>{updatedLabel}</time>
            </span>
          </Link>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={startRename}>
              Rename
              <span className="sr-only"> {title}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-danger"
              onClick={() => setConfirmingDelete(true)}
            >
              Delete
              <span className="sr-only"> {title}</span>
            </Button>
          </div>
        </>
      )}
      <Dialog
        open={confirmingDelete}
        onClose={closeDeleteDialog}
        title="Delete document?"
      >
        <p className="mt-2 text-slate-700">
          “{title}” and everyone’s access to it will be permanently removed.
        </p>
        <p role="alert" className="mt-2 text-sm text-danger">
          {deleteError}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" disabled={deleting} onClick={closeDeleteDialog}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={confirmDelete}>
            Delete
          </Button>
        </div>
      </Dialog>
    </li>
  );
}
