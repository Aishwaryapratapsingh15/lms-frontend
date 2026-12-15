const LABELS = { LOW: "Low", MEDIUM: "Medium", HIGH: "High" };

const COLORS = {
  LOW: "border-slate-200 bg-slate-50 text-slate-600",
  MEDIUM: "border-amber-200 bg-amber-50 text-amber-700",
  HIGH: "border-red-200 bg-red-50 text-red-700",
};

export default function PriorityBadge({ priority }) {
  if (!priority) return null;
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        COLORS[priority] ?? "border-slate-200 bg-slate-50 text-slate-600"
      }`}
    >
      {LABELS[priority] ?? priority}
    </span>
  );
}
