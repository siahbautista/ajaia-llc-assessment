"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-slate-700">
        We could not load this page. Try again, or go back to your documents.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Link
          href="/"
          className="focus-ring inline-flex min-h-11 items-center rounded-control border border-slate-300 bg-white px-4 font-medium text-slate-900 hover:bg-slate-50"
        >
          Back to documents
        </Link>
      </div>
    </div>
  );
}
