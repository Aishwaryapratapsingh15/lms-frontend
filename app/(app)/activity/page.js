"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { getActivityOverview } from "@/lib/api/activity";
import { ROLES, ROLE_LABELS } from "@/lib/constants";
import { formatDay, formatDuration, formatTime, shiftDay } from "@/lib/activity-format";
import Icon from "@/components/Icons";
import PresenceBadge from "@/components/PresenceBadge";
import { ListSkeleton, EmptyState } from "@/components/StateViews";
import { Alert, Avatar, Button, Card, PageHeader, buttonClass, inputClass } from "@/components/ui";

const ROLE_FILTERS = [
  { value: "", label: "Everyone" },
  { value: ROLES.SALES, label: "Sales" },
  { value: ROLES.ADMIN, label: "Admins" },
  { value: ROLES.SUPER_ADMIN, label: "Super Admins" },
];
const REFRESH_MS = 60_000;
// A full working day; the bar in the "Active time" column fills at this mark.
const FULL_DAY_SECONDS = 8 * 3600;

function StatCard({ label, value, hint, icon = "activity", tone = "bg-slate-100 text-slate-500" }) {
  return (
    <Card as="div" className="p-4">
      <div className="flex items-start justify-between gap-2"><p className="text-sm font-medium text-slate-500">{label}</p><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone}`}><Icon name={icon} size={15} /></span></div>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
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
    return <EmptyState icon="shield" title="Super Admins only" hint="Only Super Admins can view the activity tracker." />;
  }

  const day = date ?? data?.day;
  const today = data && !date;
  const rows = (data?.users ?? []).filter((row) => !role || row.user.role === role);

  return (
    <div className="space-y-5">
      <PageHeader title="Activity tracker" description="Who signed in, and how much time each team member actively spent in LeadFlow." actions={
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Previous day" disabled={!day} onClick={() => setDate(shiftDay(day, -1))} className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40">
            <Icon name="chevronLeft" size={16} />
          </button>
          <input type="date" aria-label="Day" value={day ?? ""} max={today ? day : undefined} onChange={(e) => setDate(e.target.value || null)} className={`${inputClass} w-auto`} />
          <button type="button" aria-label="Next day" disabled={!date} onClick={() => setDate(shiftDay(date, 1))} className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40">
            <Icon name="chevronRight" size={16} />
          </button>
          {date && <Button variant="primary" onClick={() => setDate(null)}>Today</Button>}
        </div>
      } />

      {error && <Alert>{error}</Alert>}

      {data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard label="Online now" value={data.summary.onlineNow} hint="Active in the last few minutes" icon="activity" tone="bg-emerald-50 text-emerald-600" />
          <StatCard label={today ? "Active today" : "Active that day"} value={data.summary.activeUsers} hint="Team members with tracked time" icon="users" tone="bg-blue-50 text-blue-600" />
          <StatCard label="Total active time" value={formatDuration(data.summary.totalActiveSeconds)} hint="All team members together" icon="clock" tone="bg-violet-50 text-violet-600" />
          <StatCard label="Logins" value={data.summary.logins} icon="key" tone="bg-amber-50 text-amber-600" />
          <StatCard label="Lead actions" value={data.summary.actions} hint="Updates, follow-ups, emails…" icon="leads" tone="bg-cyan-50 text-cyan-600" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {ROLE_FILTERS.map((filter) => (
          <button key={filter.value} type="button" onClick={() => setRole(filter.value)} aria-pressed={role === filter.value} className={`h-8 rounded-full px-3.5 text-sm font-medium transition ${role === filter.value ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
            {filter.label}
          </button>
        ))}
        {day && <span className="w-full text-xs text-slate-500 sm:ml-auto sm:w-auto">{formatDay(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {data?.timeZone}</span>}
      </div>

      {loading && !data ? (
        <ListSkeleton label="Loading activity…" />
      ) : rows.length === 0 ? (
        <EmptyState icon="users" title="No team members match this filter" hint="Try a different role filter." />
      ) : (
        <>
        <ul className="space-y-3 md:hidden">
          {rows.map((row) => (
            <li key={row.user.id}>
              <Link href={`/activity/${row.user.id}`} className="block">
                <Card as="div" className="p-4 transition hover:border-blue-200">
                  <div className="flex items-center gap-3"><Avatar name={row.user.name} /><div className="min-w-0 flex-1"><p className="truncate font-semibold text-slate-900">{row.user.name}</p><p className="truncate text-xs text-slate-500">{ROLE_LABELS[row.user.role] ?? row.user.role}</p></div><PresenceBadge online={row.online} lastSeenAt={row.lastSeenAt} /></div>
                  <div className="mt-3 flex items-center gap-3"><p className="w-16 shrink-0 text-sm font-semibold text-slate-900">{formatDuration(row.activeSeconds)}</p><div className="h-1.5 flex-1 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${Math.min(100, (row.activeSeconds / FULL_DAY_SECONDS) * 100)}%` }} /></div></div>
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs"><div><p className="text-slate-500">First login</p><p className="font-medium text-slate-800">{formatTime(row.firstLoginAt)}</p></div><div><p className="text-slate-500">Logins</p><p className="font-medium text-slate-800">{row.logins}</p></div><div><p className="text-slate-500">Lead actions</p><p className="font-medium text-slate-800">{row.actions}</p></div></div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
        <Card className="hidden overflow-hidden md:block">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-5 py-3">Team member</th>
                  <th scope="col" className="whitespace-nowrap px-5 py-3">Status</th>
                  <th scope="col" className="whitespace-nowrap px-5 py-3">Active time</th>
                  <th scope="col" className="whitespace-nowrap px-5 py-3">First login</th>
                  <th scope="col" className="whitespace-nowrap px-5 py-3">Last active</th>
                  <th scope="col" className="whitespace-nowrap px-5 py-3">Logged out</th>
                  <th scope="col" className="whitespace-nowrap px-5 py-3 text-right">Logins</th>
                  <th scope="col" className="whitespace-nowrap px-5 py-3 text-right">Lead actions</th>
                  <th scope="col" className="whitespace-nowrap px-5 py-3"><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.user.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3"><Avatar name={row.user.name} size="sm" /><div className="min-w-0"><Link href={`/activity/${row.user.id}`} className="font-medium text-slate-800 hover:text-blue-700">{row.user.name}</Link>
                      <p className="text-xs text-slate-500">{row.user.email} · {ROLE_LABELS[row.user.role] ?? row.user.role}</p></div></div>
                    </td>
                    <td className="px-5 py-4"><PresenceBadge online={row.online} lastSeenAt={row.lastSeenAt} /></td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{formatDuration(row.activeSeconds)}</p>
                      <div className="mt-1.5 h-1.5 w-24 rounded-full bg-slate-100">
                        <div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${Math.min(100, (row.activeSeconds / FULL_DAY_SECONDS) * 100)}%` }} />
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">{formatTime(row.firstLoginAt)}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">{formatTime(row.lastSeenOnDay)}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">{formatTime(row.lastLogoutAt)}</td>
                    <td className="px-5 py-4 text-right tabular-nums text-slate-700">{row.logins}</td>
                    <td className="px-5 py-4 text-right tabular-nums text-slate-700">{row.actions}</td>
                    <td className="px-5 py-4 text-right">
                      <Link href={`/activity/${row.user.id}`} className={buttonClass({ variant: "ghost", size: "sm" })}>Details<Icon name="chevronRight" size={14} /></Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        </>
      )}

      <p className="text-xs text-slate-500">
        Active time counts only while LeadFlow is open in a visible tab and the person has used the mouse, keyboard or screen in the last 5 minutes. Idle time and closed tabs are not counted.
      </p>
    </div>
  );
}
