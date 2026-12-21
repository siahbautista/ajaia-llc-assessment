"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/client/api";

export function NewDocumentButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setLoading(true);
    setError(null);
    const result = await apiRequest<{ id: string }>("/api/documents", "POST", {});
    if (result.ok) {
      router.push(`/documents/${result.data.id}`);
      return;
    }
    setError(result.message);
    setLoading(false);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button loading={loading} onClick={onClick}>
        New document
      </Button>
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    </div>
  );
}
