import Link from "next/link";
import { requireUser } from "@/server/auth/session";
import { LogoutButton } from "./logout-button";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <>
      <a
        href="#main"
        className="focus-ring sr-only rounded-control bg-white px-4 py-2 focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-4 px-6">
          <nav aria-label="Primary">
            <Link
              href="/"
              className="focus-ring -mx-2 inline-flex min-h-11 items-center rounded-control px-2 text-lg font-semibold text-slate-900"
            >
              DocShare
            </Link>
          </nav>
          <div className="flex items-center gap-4">
            <span className="truncate text-sm text-slate-700">{user.name}</span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
        {children}
      </main>
    </>
  );
}
