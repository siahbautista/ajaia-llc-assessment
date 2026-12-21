import { useId, type SelectHTMLAttributes } from "react";

export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
  label: string;
};

export function Select({ label, className = "", children, ...props }: SelectProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <select
        id={id}
        className={`focus-ring mt-1 block min-h-11 w-full cursor-pointer rounded-control border border-slate-300 bg-white px-3 text-slate-900 ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
