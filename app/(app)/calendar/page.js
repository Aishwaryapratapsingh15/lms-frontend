"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { getCalendarEvents } from "@/lib/api/leads";
import Icon from "@/components/Icons";
import { EmptyState } from "@/components/StateViews";
import { Alert, Button, Card, PageHeader } from "@/components/ui";
import { formatTime } from "@/lib/format";

const FOLLOW_UP_TYPE_LABELS = { CALL: "Call", EMAIL: "Email", MEETING: "Meeting", NOTE: "Note" };
const TYPE_COLORS = { CALL: "bg-blue-100 text-blue-700", EMAIL: "bg-violet-100 text-violet-700", MEETING: "bg-emerald-100 text-emerald-700", NOTE: "bg-slate-200 text-slate-700" };
const TYPE_ICONS = { CALL: "phone", EMAIL: "mail", MEETING: "users", NOTE: "note" };
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const startOfMonth = (d) => { const r = new Date(d); r.setDate(1); r.setHours(0, 0, 0, 0); return r; };

function buildMonthGrid(monthDate) {
  const first = startOfMonth(monthDate);
  const gridStart = new Date(first);
  gridStart.setDate(gridStart.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, i) => { const d = new Date(gridStart); d.setDate(gridStart.getDate() + i); return d; });
}

export default function CalendarPage() {
  const { hasFullAccess } = useAuth();
  const [monthDate, setMonthDate] = useState(() => startOfMonth(new Date()));
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const days = useMemo(() => buildMonthGrid(monthDate), [monthDate]);
  // Guards against rapid month navigation: an older month's fetch can
  // resolve after a newer one (e.g. double-clicking "Next"), and without
  // this it would silently overwrite the grid with the wrong month's data.
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true); setError("");
    try {
      const from = days[0];
      const to = new Date(days[days.length - 1]); to.setDate(to.getDate() + 1);
      const data = await getCalendarEvents(from.toISOString(), to.toISOString());
      if (requestIdRef.current !== requestId) return;
      setEvents(Array.isArray(data) ? data : data?.data ?? []);
    } catch (err) {
      if (requestIdRef.current !== requestId) return;
      setError(err.message || "Failed to load calendar");
    } finally {
      if (requestIdRef.current === requestId) setLoading(false);
    }
  }, [days]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const eventsByDay = useMemo(() => {
    const map = {};
    events.forEach((ev) => {
      if (!ev.nextFollowUpAt) return;
      const key = dayKey(new Date(ev.nextFollowUpAt));
      (map[key] ??= []).push(ev);
    });
    Object.values(map).forEach((list) => list.sort((a, b) => new Date(a.nextFollowUpAt) - new Date(b.nextFollowUpAt)));
    return map;
  }, [events]);

  const todayKey = dayKey(new Date());
  const monthLabel = monthDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const shiftMonth = (delta) => setMonthDate((prev) => { const d = new Date(prev); d.setMonth(d.getMonth() + delta); return startOfMonth(d); });

  const eventLabel = (ev) => `${ev.lead?.fullName ?? "Lead"} — ${FOLLOW_UP_TYPE_LABELS[ev.type] ?? ev.type}${hasFullAccess ? ` — ${ev.user?.name ?? ev.user?.email ?? "Unassigned"}` : ""}`;
  const agendaDays = days.filter((d) => d.getMonth() === monthDate.getMonth() && (eventsByDay[dayKey(d)] ?? []).length > 0);

  return <div className="space-y-5">
    <PageHeader title="Team calendar" description={hasFullAccess ? "Every scheduled call and meeting across the sales team." : "Your scheduled calls and meetings."} actions={<div className="flex items-center gap-2">
      <div className="flex items-center rounded-lg border border-slate-200 bg-white shadow-sm"><button onClick={() => shiftMonth(-1)} aria-label="Previous month" className="flex h-9 w-9 items-center justify-center rounded-l-lg text-slate-600 hover:bg-slate-50"><Icon name="chevronLeft" size={16}/></button><span className="min-w-[150px] border-x border-slate-200 px-3 text-center text-sm font-semibold text-slate-800" aria-live="polite">{monthLabel}</span><button onClick={() => shiftMonth(1)} aria-label="Next month" className="flex h-9 w-9 items-center justify-center rounded-r-lg text-slate-600 hover:bg-slate-50"><Icon name="chevronRight" size={16}/></button></div>
      <Button size="sm" variant="secondary" className="h-9" onClick={() => setMonthDate(startOfMonth(new Date()))}>Today</Button>
    </div>}/>

    {error && <Alert>{error}</Alert>}

    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">{Object.entries(FOLLOW_UP_TYPE_LABELS).map(([type, label]) => <span key={type} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ${TYPE_COLORS[type]}`}><Icon name={TYPE_ICONS[type]} size={12}/>{label}</span>)}</div>

    <div className="md:hidden">
      {loading ? <div className="space-y-3" role="status" aria-label="Loading calendar…">{[0,1,2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200/60"/>)}</div> : agendaDays.length === 0 ? <EmptyState icon="calendar" title="Nothing scheduled this month" hint="Follow-ups with a next date will appear here."/> : <ol className="space-y-3">{agendaDays.map((d) => { const key = dayKey(d); return <li key={key}><Card as="div" className="overflow-hidden">
        <p className={`border-b border-slate-100 px-4 py-2.5 text-sm font-semibold ${key === todayKey ? "bg-blue-50 text-blue-700" : "text-slate-700"}`}>{d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}{key === todayKey && " · Today"}</p>
        <ul className="divide-y divide-slate-100">{eventsByDay[key].map((ev) => <li key={ev.id}><Link href={`/leads/${ev.leadId}`} className={`flex items-center gap-3 px-4 py-3 ${ev.completedAt ? "opacity-50" : ""}`}><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${TYPE_COLORS[ev.type] ?? "bg-slate-100 text-slate-700"}`}><Icon name={TYPE_ICONS[ev.type] ?? "note"} size={15}/></span><span className="min-w-0 flex-1"><span className={`block truncate text-sm font-medium text-slate-800 ${ev.completedAt ? "line-through" : ""}`}>{ev.lead?.fullName ?? "Lead"}</span><span className="block truncate text-xs text-slate-500">{FOLLOW_UP_TYPE_LABELS[ev.type] ?? ev.type}{hasFullAccess && ev.user?.name ? ` · ${ev.user.name}` : ""}</span></span><span className="shrink-0 text-sm font-medium text-slate-600">{formatTime(ev.nextFollowUpAt)}</span>{ev.teamsJoinUrl && !ev.completedAt && <Icon name="video" size={15} className="shrink-0 text-blue-600"/>}</Link></li>)}</ul>
      </Card></li>; })}</ol>}
    </div>

    <Card className="hidden overflow-hidden md:block">
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">{WEEKDAYS.map((w) => <div key={w} className="px-3 py-2.5 text-center">{w}</div>)}</div>
      {loading ? <div className="grid grid-cols-7" role="status" aria-label="Loading calendar…">{days.map((d) => <div key={dayKey(d)} className="min-h-[112px] border-b border-r border-slate-100 p-2"><div className="h-5 w-5 animate-pulse rounded-full bg-slate-100"/></div>)}</div> : <div className="grid grid-cols-7">
        {days.map((d) => {
          const key = dayKey(d);
          const inMonth = d.getMonth() === monthDate.getMonth();
          const isToday = key === todayKey;
          const dayEvents = eventsByDay[key] ?? [];
          return <div key={key} className={`min-h-[120px] border-b border-r border-slate-100 p-2 transition-colors [&:nth-child(7n)]:border-r-0 ${inMonth ? "bg-white hover:bg-slate-50/50" : "bg-slate-50/60"}`}>
            <div className={`mb-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${isToday ? "bg-blue-600 text-white shadow-sm" : inMonth ? "text-slate-700" : "text-slate-300"}`}>{d.getDate()}</div>
            <div className="space-y-1">{dayEvents.map((ev) => <Link key={ev.id} href={`/leads/${ev.leadId}`} title={eventLabel(ev)} className={`flex items-center gap-1 truncate rounded-md px-1.5 py-1 text-xs font-medium transition hover:brightness-95 ${TYPE_COLORS[ev.type] ?? "bg-slate-100 text-slate-700"} ${ev.completedAt ? "opacity-50 line-through" : ""}`}><span className="shrink-0 tabular-nums opacity-80">{formatTime(ev.nextFollowUpAt)}</span><span className="truncate">{ev.lead?.fullName ?? "Lead"}{hasFullAccess && ev.user?.name ? ` (${ev.user.name})` : ""}</span>{ev.teamsJoinUrl && !ev.completedAt && <Icon name="video" size={12} className="shrink-0"/>}</Link>)}</div>
          </div>;
        })}
      </div>}
    </Card>
  </div>;
}
