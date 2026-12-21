function SkeletonSection() {
  return (
    <div className="mt-8">
      <div className="h-6 w-40 animate-pulse rounded-control bg-slate-200 motion-reduce:animate-none" />
      <div className="mt-3 divide-y divide-slate-200 rounded-surface border border-slate-200 bg-white">
        {[0, 1].map((i) => (
          <div key={i} className="px-4 py-3">
            <div className="h-5 w-1/3 animate-pulse rounded-control bg-slate-200 motion-reduce:animate-none" />
            <div className="mt-2 h-4 w-1/4 animate-pulse rounded-control bg-slate-100 motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div role="status" aria-label="Loading documents">
      <div className="h-8 w-40 animate-pulse rounded-control bg-slate-200 motion-reduce:animate-none" />
      <SkeletonSection />
      <SkeletonSection />
    </div>
  );
}
