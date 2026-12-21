import type { ReactNode } from "react";

const tones = {
  neutral: "bg-slate-100 text-slate-700",
  accent: "bg-indigo-50 text-indigo-700",
} as const;

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: keyof typeof tones;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
