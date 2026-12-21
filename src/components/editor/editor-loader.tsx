"use client";

import dynamic from "next/dynamic";

function EditorSkeleton() {
  return (
    <div
      className="doc-surface animate-pulse space-y-3"
      role="status"
      aria-label="Loading editor"
    >
      <div className="h-8 w-1/2 rounded-control bg-slate-200" />
      <div className="h-4 w-full rounded-control bg-slate-200" />
      <div className="h-4 w-11/12 rounded-control bg-slate-200" />
      <div className="h-4 w-4/5 rounded-control bg-slate-200" />
    </div>
  );
}

export const EditorLoader = dynamic(
  () => import("./editor").then((mod) => mod.Editor),
  { ssr: false, loading: EditorSkeleton },
);
