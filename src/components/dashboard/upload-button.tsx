"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { validateUpload } from "@/lib/domain/import";

const FALLBACK_MESSAGE = "Something went wrong. Please try again.";
const REJECTION_MESSAGES = {
  unsupported_type: "Only .txt and .md files are supported.",
  too_large: "That file is larger than 1 MB.",
} as const;

async function errorMessage(res: Response): Promise<string> {
  const payload: unknown = await res.json().catch(() => null);
  const message = (payload as { error?: { message?: unknown } } | null)?.error?.message;
  return typeof message === "string" ? message : FALLBACK_MESSAGE;
}

export function UploadButton() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const rejection = validateUpload(file.name, file.size);
    if (rejection) {
      setError(REJECTION_MESSAGES[rejection]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/import", { method: "POST", body });
      if (res.ok) {
        const { id } = (await res.json()) as { id: string };
        router.push(`/documents/${id}`);
        return;
      }
      setError(await errorMessage(res));
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setLoading(false);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <input
        ref={inputRef}
        type="file"
        accept=".txt,.md,text/plain,text/markdown"
        className="hidden"
        tabIndex={-1}
        aria-label="Upload a .txt or .md file"
        onChange={onChange}
      />
      <Button
        variant="secondary"
        loading={loading}
        onClick={() => inputRef.current?.click()}
      >
        Upload file
      </Button>
      <p className="text-sm text-slate-600">Accepts .txt and .md files up to 1 MB</p>
      <p role="alert" aria-live="polite" className="text-sm text-danger">
        {error}
      </p>
    </div>
  );
}
