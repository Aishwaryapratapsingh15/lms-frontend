import { timeAgo } from "@/lib/activity-format";

// Green "Online" pill, or when the person was last active.
export default function PresenceBadge({ online, lastSeenAt }) {
  if (online) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
        <span className="h-2 w-2 rounded-full bg-emerald-500" /> Online
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
      <span className="h-2 w-2 rounded-full bg-slate-400" /> {lastSeenAt ? `Seen ${timeAgo(lastSeenAt)}` : "Never seen"}
    </span>
  );
}
