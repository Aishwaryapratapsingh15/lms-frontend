"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { getUserActivity } from "@/lib/api/activity";
import { ROLES, ROLE_LABELS } from "@/lib/constants";
import {
  LEAD_ACTION_LABELS,
  SESSION_END_LABELS,
  describeDevice,
  formatDateTime,
  formatDay,
  formatDuration,
  formatTime,
  localToday,
  shiftDay,
} from "@/lib/activity-format";
import PresenceBadge from "@/components/PresenceBadge";
import { EmptyState } from "@/components/StateViews";
import { Alert, Avatar, inputSmClass } from "@/components/ui";
import Icon from "@/components/Icons";
import { PageTitle } from "@/components/Interactive";

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];

const SESSION_STATUS = {
  ONLINE: { label: "Online", className: "bg-emerald-50 text-emerald-700" },
  IDLE: { label: "Signed in, idle", className: "bg-amber-50 text-amber-700" },
  ENDED: { label: "Ended", className: "bg-slate-100 text-slate-600" },
  EXPIRED: { label: "Expired", className: "bg-slate-100 text-slate-500" },
};

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[var(--shadow-soft)]">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function Panel({ title, subtitle, children }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[var(--shadow-soft)]">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

// One blue bar per day, oldest on the left. Hovering a day shows its numbers;
// the same figures are in the table below for reading without the chart.
function DailyChart({ daily }) {
  const [hovered, setHovered] = useState(null);
  const days = [...daily].reverse();
  const maxSeconds = Math.max(...days.map((d) => d.activeSeconds), 0);
  const scaleHours = Math.max(1, Math.ceil(maxSeconds / 3600));
  const scaleSeconds = scaleHours * 3600;
  const tickIndexes = new Set([0, Math.floor((days.length - 1) / 2), days.length - 1]);
  const active = hovered === null ? null : days[hovered];

  return (
    <div className="px-5 pb-5 pt-4">
      <div className="relative flex">
        <div className="relative mr-2 h-44 w-8 shrink-0 text-right text-xs tabular-nums text-slate-400">
          <span className="absolute right-0 top-0 -translate-y-1/2">{scaleHours}h</span>
          <span className="absolute right-0 top-1/2 -translate-y-1/2">{formatDuration(scaleSeconds / 2)}</span>
          <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
        </div>
        <div className="relative h-44 flex-1" onMouseLeave={() => setHovered(null)}>
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-100" />
          <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-100" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-slate-200" />
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {days.map((d, i) => (
              <div key={d.day} className="flex h-full flex-1 cursor-default items-end justify-center" onMouseEnter={() => setHovered(i)}>
                <div
                  className={`w-full max-w-[28px] rounded-t-[4px] ${hovered === i ? "bg-blue-700" : "bg-blue-600"}`}
                  style={{ height: `${(d.activeSeconds / scaleSeconds) * 100}%`, minHeight: d.activeSeconds > 0 ? 2 : 0 }}
                />
              </div>
            ))}
          </div>
          {active && (
            <div className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg" style={{ left: `${((hovered + 0.5) / days.length) * 100}%` }}>
              <p className="font-semibold">{formatDay(active.day)}</p>
              <p className="mt-0.5 text-slate-200">Active {formatDuration(active.activeSeconds)} · {active.logins} login{active.logins === 1 ? "" : "s"} · {active.actions} action{active.actions === 1 ? "" : "s"}</p>
              {active.firstSeenAt && <p className="text-slate-300">{formatTime(active.firstSeenAt)} – {formatTime(active.lastSeenAt)}</p>}
            </div>
          )}
        </div>
      </div>
      <div className="ml-10 mt-2 flex text-xs text-slate-400">
        {days.map((d, i) => (
          <span key={d.day} className="flex-1 text-center">{tickIndexes.has(i) ? formatDay(d.day, { day: "numeric", month: "short" }) : ""}</span>
        ))}
      </div>
    </div>
  );
}

export default function UserActivityPage({ params }) {
  const { id } = use(params);
  const { user } = useAuth();
  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const [rangeDays, setRangeDays] = useState(7);
  const [anchor, setAnchor] = useState(null); // last day shown; null = today
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // Without an anchor, `to` is left to the backend, which uses today in
      // the company time zone.
      const from = shiftDay(anchor ?? localToday(), -(rangeDays - 1));
      setData(await getUserActivity(id, { from, to: anchor ?? undefined }));
    } catch (err) {
      setError(err.message || "Failed to load activity");
    } finally {
      setLoading(false);
    }
  }, [id, anchor, rangeDays]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [isSuperAdmin, load]);

  if (!isSuperAdmin) {
    return <EmptyState icon="shield" title="Super Admins only" hint="Only Super Admins can view the activity tracker." />;
  }

  const actionTypes = Object.entries(data?.actionsByType ?? {}).sort((a, b) => b[1] - a[1]);
  const avgPerActiveDay = data?.totals.activeDays ? data.totals.activeSeconds / data.totals.activeDays : 0;

  return (
    <div className="space-y-5">
      <Link href="/activity" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900">
        <Icon name="arrowLeft" size={16} />Activity tracker
      </Link>

      {error && <Alert>{error}</Alert>}

      {loading && !data ? (
        <div className="space-y-5" role="status" aria-label="Loading activity…"><div className="h-14 w-72 animate-pulse rounded-xl bg-slate-200/60" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200/60" />)}</div><div className="h-64 animate-pulse rounded-2xl bg-slate-200/60" /></div>
      ) : data && (
        <>
          <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex items-center gap-4"><Avatar name={data.user.name} size="lg" className="hidden sm:inline-flex" /><div>
              <div className="flex flex-wrap items-center gap-3">
                <PageTitle title={`${data.user.name} · Activity`}/><h1 className="text-2xl font-semibold tracking-tight text-slate-950 md:text-[28px]">{data.user.name}</h1>
                <PresenceBadge online={data.online} lastSeenAt={data.lastSeenAt} />
                {!data.user.isActive && <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">Removed from team</span>}
              </div>
              <p className="mt-1 text-sm text-slate-500">{data.user.email} · {ROLE_LABELS[data.user.role] ?? data.user.role}</p>
            </div></div>
            <div className="flex flex-wrap items-center gap-2">
              {RANGES.map((range) => (
                <button key={range.days} type="button" onClick={() => setRangeDays(range.days)} aria-pressed={rangeDays === range.days} className={`h-9 rounded-lg px-3.5 text-sm font-medium transition ${rangeDays === range.days ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                  {range.label}
                </button>
              ))}
              <label className="flex items-center gap-2 text-sm text-slate-500">
                ending
                <input type="date" value={anchor ?? data.range.to} onChange={(e) => setAnchor(e.target.value || null)} className={`${inputSmClass} w-auto`} />
              </label>
            </div>
          </header>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatCard label="Active time" value={formatDuration(data.totals.activeSeconds)} hint={`${formatDay(data.range.from, { day: "numeric", month: "short" })} – ${formatDay(data.range.to, { day: "numeric", month: "short" })}`} />
            <StatCard label="Avg per working day" value={formatDuration(avgPerActiveDay)} hint="Days with any active time" />
            <StatCard label="Days active" value={`${data.totals.activeDays} / ${data.daily.length}`} />
            <StatCard label="Logins" value={data.totals.logins} />
            <StatCard label="Lead actions" value={data.totals.actions} />
          </div>

          <Panel title="Active time per day" subtitle={`Hover a bar for details · days in ${data.range.timeZone}`}>
            <DailyChart daily={data.daily} />
          </Panel>

          <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <Panel title="Login sessions" subtitle="Each sign-in, newest first">
              {data.sessions.length === 0 ? (
                <p className="flex flex-col items-center gap-2 px-5 py-10 text-center text-sm text-slate-500"><Icon name="key" size={20} className="text-slate-300" />No logins in this period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-medium text-slate-500">
                      <tr>
                        <th scope="col" className="px-5 py-3">Signed in</th>
                        <th scope="col" className="px-5 py-3">Status</th>
                        <th scope="col" className="px-5 py-3">Ended</th>
                        <th scope="col" className="px-5 py-3 text-right">Active</th>
                        <th scope="col" className="px-5 py-3">Device</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.sessions.map((session) => {
                        const status = SESSION_STATUS[session.status] ?? SESSION_STATUS.ENDED;
                        return (
                          <tr key={session.id}>
                            <td className="px-5 py-3 text-slate-700">{formatDateTime(session.startedAt)}</td>
                            <td className="px-5 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${status.className}`}>{status.label}</span></td>
                            <td className="px-5 py-3 text-slate-600">
                              {session.endedAt ? <>{formatDateTime(session.endedAt)}<p className="text-xs text-slate-400">{SESSION_END_LABELS[session.endReason] ?? session.endReason}</p></> : session.lastSeenAt ? <span className="text-xs text-slate-500">Last active {formatDateTime(session.lastSeenAt)}</span> : "—"}
                            </td>
                            <td className="px-5 py-3 text-right font-medium tabular-nums text-slate-800">{formatDuration(session.activeSeconds)}</td>
                            <td className="px-5 py-3 text-slate-600">{describeDevice(session.userAgent)}<p className="text-xs text-slate-400">{session.ipAddress ?? ""}</p></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel title="Lead actions" subtitle="What they did on leads in this period">
              {actionTypes.length === 0 ? (
                <p className="flex flex-col items-center gap-2 px-5 py-10 text-center text-sm text-slate-500"><Icon name="leads" size={20} className="text-slate-300" />No lead actions in this period.</p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2 px-5 pt-4">
                    {actionTypes.map(([type, count]) => (
                      <span key={type} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700">
                        {LEAD_ACTION_LABELS[type] ?? type} <span className="font-semibold text-slate-900">{count}</span>
                      </span>
                    ))}
                  </div>
                  <ul className="mt-3 divide-y divide-slate-100">
                    {data.recentActions.map((action) => (
                      <li key={action.id} className="flex items-start justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-800">{LEAD_ACTION_LABELS[action.type] ?? action.type}</p>
                          {action.lead && <Link href={`/leads/${action.lead.id}`} className="truncate text-xs text-blue-600 hover:underline">{action.lead.fullName}{action.lead.company ? ` · ${action.lead.company}` : ""}</Link>}
                        </div>
                        <span className="shrink-0 text-xs text-slate-500">{formatDateTime(action.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Panel>
          </div>

          <Panel title="Day by day">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">Day</th>
                    <th scope="col" className="px-5 py-3 text-right">Active time</th>
                    <th scope="col" className="px-5 py-3">First active</th>
                    <th scope="col" className="px-5 py-3">Last active</th>
                    <th scope="col" className="px-5 py-3 text-right">Logins</th>
                    <th scope="col" className="px-5 py-3 text-right">Lead actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.daily.map((d) => (
                    <tr key={d.day} className={d.activeSeconds === 0 && d.logins === 0 ? "text-slate-400" : "text-slate-700"}>
                      <td className="px-5 py-3">{formatDay(d.day)}</td>
                      <td className="px-5 py-3 text-right font-medium tabular-nums">{formatDuration(d.activeSeconds)}</td>
                      <td className="px-5 py-3">{formatTime(d.firstSeenAt)}</td>
                      <td className="px-5 py-3">{formatTime(d.lastSeenAt)}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{d.logins}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{d.actions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
