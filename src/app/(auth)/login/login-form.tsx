"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Account = { readonly name: string; readonly email: string };

export function LoginForm({
  accounts,
  demoPassword,
}: {
  accounts: readonly Account[];
  demoPassword: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        router.replace("/");
        router.refresh();
        return;
      }
      const body = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      setError(body?.error?.message ?? "Something went wrong. Try again.");
    } catch {
      setError("Could not reach the server. Check your connection.");
    }
    setLoading(false);
  }

  return (
    <>
      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div aria-live="polite" role="status" className="min-h-5 text-sm text-red-700">
          {error}
        </div>
        <Button type="submit" loading={loading} className="w-full">
          {loading ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <section aria-labelledby="demo-heading" className="mt-8 rounded-surface border border-slate-200 bg-white p-4">
        <h2 id="demo-heading" className="text-sm font-semibold text-slate-900">
          Demo accounts
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Password for all: <code className="rounded bg-slate-100 px-1">{demoPassword}</code>
        </p>
        <ul className="mt-3 space-y-2">
          {accounts.map((account) => (
            <li key={account.email}>
              <Button
                variant="secondary"
                onClick={() => {
                  setEmail(account.email);
                  setPassword(demoPassword);
                  setError("");
                }}
                className="w-full justify-between text-left text-sm"
              >
                <span className="font-medium text-slate-900">{account.name}</span>
                <span className="text-slate-600">{account.email}</span>
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
