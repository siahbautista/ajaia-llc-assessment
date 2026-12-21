import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo-accounts";
import { getSessionUser } from "@/server/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in | DocShare" };

export default async function LoginPage() {
  if (await getSessionUser()) redirect("/");
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <h1 className="text-2xl font-semibold text-slate-900">Sign in to DocShare</h1>
      <p className="mt-1 text-sm text-slate-600">
        Write, share, and import documents.
      </p>
      <LoginForm accounts={DEMO_ACCOUNTS} demoPassword={DEMO_PASSWORD} />
    </main>
  );
}
