"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { getActivityOverview } from "@/lib/api/activity";
import { ROLES, ROLE_LABELS } from "@/lib/constants";
import { formatDay, formatDuration, formatTime, shiftDay } from "@/lib/activity-format";
import Icon from "@/components/Icons";
import PresenceBadge from "@/components/PresenceBadge";

const ROLE_FILTERS = [
  { value: "", label: "Everyone" },
  { value: ROLES.SALES, label: "Sales" },
  { value: ROLES.ADMIN, label: "Admins" },
  { value: ROLES.SUPER_ADMIN, label: "Super Admins" },
];
const REFRESH_MS = 60_000;
// A full working day; the bar in the "Active time" column fills at this mark.
const FULL_DAY_SECONDS = 8 * 3600;

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[var(--shadow-soft)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function ActivityTrackerPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const [date, setDate] = useState(null); // null = today, as the backend defines it
  const [data, setData] = useState(null);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      setData(await getActivityOverview(date));
    } catch (err) {
      setError(err.message || "Failed to load activity");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [isSuperAdmin, load]);

  // Keep "who is online" current while looking at today.
  useEffect(() => {
    if (!isSuperAdmin || date) return;
    const timer = setInterval(() => load({ quiet: true }), REFRESH_MS);
    return () => clearInterval(timer);
  }, [isSuperAdmin, date, load]);

  if (!isSuperAdmin) {
    return <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Only Super Admins can view the activity tracker.</div>;
  }

  const day = date ?? data?.day;
  const today = data && !date;
  const rows = (data?.users ?? []).filter((row) => !role || row.user.role === role);

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 md:text-[28px]">Activity tracker</h1>
          <p className="mt-1 text-sm text-slate-500">Who signed in, and how much time each team member actively spent in LeadFlow.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Previous day" disabled={!day} onClick={() => setDate(shiftDay(day, -1))} className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40">
            <Icon name="arrowRight" size={16} className="rotate-180" />
          </button>
          <input type="date" value={day ?? ""} max={today ? day : undefined} onChange={(e) => setDate(e.target.value || null)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-700" />
          <button type="button" aria-label="Next day" disabled={!date} onClick={() => setDate(shiftDay(date, 1))} className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40">
            <Icon name="arrowRight" size={16} />
          </button>
          {date && <button type="button" onClick={() => setDate(null)} className="h-10 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"><span className="text-xs">Today</span></button>}
        </div>
      </header>

      {error && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard label="Online now" value={data.summary.onlineNow} hint="Active in the last few minutes" />
          <StatCard label={today ? "Active today" : "Active that day"} value={data.summary.activeUsers} hint="Team members with tracked time" />
          <StatCard label="Total active time" value={formatDuration(data.summary.totalActiveSeconds)} hint="All team members together" />
          <StatCard label="Logins" value={data.summary.logins} />
          <StatCard label="Lead actions" value={data.summary.actions} hint="Updates, follow-ups, emails…" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {ROLE_FILTERS.map((filter) => (
          <button key={filter.value} type="button" onClick={() => setRole(filter.value)} className={`h-8 rounded-full px-3.5 text-xs font-semibold transition ${role === filter.value ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
            <span className="text-xs">{filter.label}</span>
          </button>
        ))}
        {day && <span className="ml-auto text-xs text-slate-500">{formatDay(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {data?.timeZone}</span>}
      </div>

      {loading && !data ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-400 shadow-sm">Loading activity…</div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No team members match this filter.</div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[var(--shadow-soft)]">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[10px] uppercase tracking-[0.1em] text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Team member</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 font-semibold">Active time</th>
                  <th className="px-5 py-4 font-semibold">First login</th>
                  <th className="px-5 py-4 font-semibold">Last active</th>
                  <th className="px-5 py-4 font-semibold">Logged out</th>
                  <th className="px-5 py-4 text-right font-semibold">Logins</th>
                  <th className="px-5 py-4 text-right font-semibold">Lead actions</th>
                  <th className="px-5 py-4"><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.user.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <Link href={`/activity/${row.user.id}`} className="font-medium text-slate-800 hover:text-blue-700">{row.user.name}</Link>
                      <p className="text-xs text-slate-500">{row.user.email} · {ROLE_LABELS[row.user.role] ?? row.user.role}</p>
                    </td>
                    <td className="px-5 py-4"><PresenceBadge online={row.online} lastSeenAt={row.lastSeenAt} /></td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{formatDuration(row.activeSeconds)}</p>
                      <div className="mt-1.5 h-1.5 w-24 rounded-full bg-slate-100">
                        <div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${Math.min(100, (row.activeSeconds / FULL_DAY_SECONDS) * 100)}%` }} />
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{formatTime(row.firstLoginAt)}</td>
                    <td className="px-5 py-4 text-slate-600">{formatTime(row.lastSeenOnDay)}</td>
                    <td className="px-5 py-4 text-slate-600">{formatTime(row.lastLogoutAt)}</td>
                    <td className="px-5 py-4 text-right tabular-nums text-slate-700">{row.logins}</td>
                    <td className="px-5 py-4 text-right tabular-nums text-slate-700">{row.actions}</td>
                    <td className="px-5 py-4 text-right">
                      <Link href={`/activity/${row.user.id}`} className="text-xs font-semibold text-blue-600 hover:underline">Details</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="text-xs text-slate-500">
        Active time counts only while LeadFlow is open in a visible tab and the person has used the mouse, keyboard or screen in the last 5 minutes. Idle time and closed tabs are not counted.
      </p>
    </div>
  );
}
