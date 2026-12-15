import Icon from "@/components/Icons";

// Placeholder rows shown while a list loads, so the page keeps its shape.
export function ListSkeleton({ label = "Loading…", rows = 5 }) {
  return (
    <div role="status" aria-label={label} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[var(--shadow-soft)]">
      <div className="h-11 border-b border-slate-100 bg-slate-50/70" />
      <ul className="divide-y divide-slate-100">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="flex items-center gap-4 px-5 py-4">
            <span className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-slate-200/70" />
            <span className="flex-1 space-y-2">
              <span className="block h-3 w-1/3 animate-pulse rounded bg-slate-200/70" />
              <span className="block h-3 w-1/2 animate-pulse rounded bg-slate-100" />
            </span>
            <span className="hidden h-6 w-20 animate-pulse rounded-full bg-slate-100 sm:block" />
          </li>
        ))}
      </ul>
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function EmptyState({ icon = "search", title, hint, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon name={icon} size={22} />
      </span>
      <p className="mt-4 text-base font-semibold text-slate-800">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-slate-500">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
