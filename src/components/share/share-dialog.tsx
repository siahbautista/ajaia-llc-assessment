"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { apiRequest } from "@/lib/client/api";
import type { ShareEntry, ShareRole } from "@/server/documents/queries";

const ERROR_COPY: Record<string, string> = {
  unknown_user: "No user with that email exists. Check the address and try again.",
  self_share: "You own this document, so you can't share it with yourself.",
  already_shared:
    "This document is already shared with that user. Revoke their access first to change their role.",
};

const ROLE_LABELS: Record<ShareRole, string> = {
  editor: "Editor",
  viewer: "Viewer",
};

export function ShareDialog({
  documentId,
  initialShares,
}: {
  documentId: string;
  initialShares: ShareEntry[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [shares, setShares] = useState(initialShares);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [confirmingRevoke, setConfirmingRevoke] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  function openDialog() {
    setError(undefined);
    setNotice(null);
    setRevokeError(null);
    setConfirmingRevoke(null);
    setOpen(true);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(undefined);
    setNotice(null);
    const result = await apiRequest<ShareEntry>(
      `/api/documents/${documentId}/share`,
      "POST",
      { email, role },
    );
    setSubmitting(false);
    if (!result.ok) {
      setError((result.code && ERROR_COPY[result.code]) || result.message);
      return;
    }
    const entry = result.data;
    setShares((current) => [...current, entry]);
    setEmail("");
    setNotice(`Shared with ${entry.name} as ${ROLE_LABELS[entry.role]}.`);
    router.refresh();
  }

  async function revoke(share: ShareEntry) {
    setConfirmingRevoke(null);
    setRevoking(share.userId);
    setRevokeError(null);
    setNotice(null);
    const result = await apiRequest(
      `/api/documents/${documentId}/share/${share.userId}`,
      "DELETE",
    );
    setRevoking(null);
    if (!result.ok) {
      setRevokeError(result.message);
      return;
    }
    setShares((current) => current.filter((s) => s.userId !== share.userId));
    setNotice(`Revoked access for ${share.name}.`);
    router.refresh();
  }

  return (
    <>
      <Button variant="secondary" onClick={openDialog}>
        Share
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Share document">
        <form onSubmit={submit} className="mt-4 space-y-3" noValidate>
          <Input
            label="Email"
            type="email"
            name="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={error}
            required
          />
          <Select
            label="Role"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value as ShareRole)}
          >
            <option value="editor">Editor (can edit)</option>
            <option value="viewer">Viewer (read only)</option>
          </Select>
          <Button type="submit" loading={submitting} className="w-full">
            Share
          </Button>
        </form>
        <p role="status" className="mt-3 min-h-5 text-sm text-green-800">
          {notice}
        </p>
        <h3 className="mt-2 text-sm font-semibold text-slate-900">
          People with access
        </h3>
        {revokeError ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {revokeError}
          </p>
        ) : null}
        {shares.length === 0 ? (
          <p className="mt-2 rounded-control border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-700">
            Not shared with anyone yet.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-200 rounded-control border border-slate-200">
            {shares.map((share) => (
              <li
                key={share.userId}
                className="flex items-center justify-between gap-3 px-3 py-2"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-slate-900">
                    {share.name}
                  </span>
                  <span className="truncate text-sm text-slate-600">
                    {share.email}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <Badge tone={share.role === "editor" ? "accent" : "neutral"}>
                    {ROLE_LABELS[share.role]}
                  </Badge>
                  {confirmingRevoke === share.userId ? (
                    <>
                      <Button
                        variant="danger"
                        size="sm"
                        aria-label={`Confirm revoking access for ${share.name}`}
                        onClick={() => revoke(share)}
                      >
                        Confirm
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setConfirmingRevoke(null)}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={revoking === share.userId}
                      disabled={revoking !== null}
                      aria-label={`Revoke access for ${share.name}`}
                      onClick={() => setConfirmingRevoke(share.userId)}
                    >
                      Revoke
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
      </Dialog>
    </>
  );
}
