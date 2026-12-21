"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function onClick() {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        router.replace("/login");
        router.refresh();
        return;
      }
    } catch {}
    setFailed(true);
    setLoading(false);
  }

  return (
    <>
      <Button variant="secondary" loading={loading} onClick={onClick}>
        Log out
      </Button>
      <span role="status" className="sr-only">
        {failed ? "Could not log out. Try again." : ""}
      </span>
    </>
  );
}
