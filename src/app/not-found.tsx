import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-slate-700">
        The page or document you are looking for does not exist, or you do not
        have access to it.
      </p>
      <Link
        href="/"
        className="focus-ring mt-6 inline-flex min-h-11 items-center rounded-control bg-accent px-4 font-medium text-white hover:bg-accent-hover"
      >
        Back to documents
      </Link>
    </main>
  );
}
