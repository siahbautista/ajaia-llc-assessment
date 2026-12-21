"use client";
import { Button } from "@/components/ui/button";
import type { SaveStatus as Status } from "@/lib/domain/save-queue";

export function SaveStatus({
  status,
  onRetry,
}: {
  status: Status;
  onRetry: () => void;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-9 items-center gap-2 text-sm"
    >
      {status === "saving" ? (
        <span className="text-slate-600">Saving…</span>
      ) : null}
      {status === "saved" ? (
        <span className="text-slate-600">Saved</span>
      ) : null}
      {status === "error" ? (
        <>
          <span className="font-medium text-danger">Could not save</span>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </>
      ) : null}
    </div>
  );
}
