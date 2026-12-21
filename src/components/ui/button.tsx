import type { ButtonHTMLAttributes } from "react";
import { Spinner } from "./spinner";

const variants = {
  primary:
    "bg-accent text-white hover:bg-accent-hover active:bg-accent-active",
  secondary:
    "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 active:bg-slate-100",
  danger: "bg-danger text-white hover:bg-danger-hover active:bg-red-900",
  ghost: "text-slate-700 hover:bg-slate-100 active:bg-slate-200",
} as const;

const sizes = {
  sm: "min-h-9 px-3 text-sm",
  md: "min-h-11 px-4",
} as const;

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  type = "button",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const sizeClass = variant === "primary" ? sizes.md : sizes[size];
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`focus-ring inline-flex cursor-pointer items-center justify-center gap-2 rounded-control font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none ${variants[variant]} ${sizeClass} ${className}`}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
