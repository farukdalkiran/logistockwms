function Bar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/70 ${className}`} />;
}

export function BoardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Mesai kayıtları yükleniyor" className="rounded-2xl border border-slate-200 bg-white p-5">
      <Bar className="h-5 w-56" />
      <Bar className="mt-2 h-3 w-72" />
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => <Bar key={i} className="h-14" />)}
      </div>
      <Bar className="mt-4 h-9 w-full" />
      <div className="mt-4 space-y-2">
        {Array.from({ length: 6 }, (_, i) => <Bar key={i} className="h-11 w-full" />)}
      </div>
    </div>
  );
}

export function SpecialDaysSkeleton() {
  return (
    <div aria-busy="true" aria-label="Özel günler yükleniyor" className="grid gap-3 md:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => <Bar key={i} className="h-40" />)}
    </div>
  );
}
