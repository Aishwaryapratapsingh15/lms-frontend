"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { getDashboard } from "@/lib/api/leads";
import Icon from "@/components/Icons";
import { Avatar, PageHeader } from "@/components/ui";
import { humanize } from "@/lib/constants";
import { formatDate } from "@/lib/format";

// The four numbers a salesperson checks first get the large cards; the rest
// sit in a compact row below. Same fields and links as before.
const KEY_CARDS = [
  { key: "total", label: "Total leads", icon: "leads", tone: "bg-blue-50 text-blue-600" },
  { key: "won", label: "Deals won", icon: "check", tone: "bg-emerald-50 text-emerald-600" },
  { key: "conversionRate", label: "Conversion rate", icon: "arrowUp", tone: "bg-violet-50 text-violet-600", suffix: "%" },
  { key: "overdueFollowUps", label: "Overdue follow-ups", icon: "alarm", tone: "bg-red-50 text-red-600", href: "/reminders", linkLabel: "View reminders", alert: true },
];
const MINOR_CARDS = [
  { key: "assigned", label: "Assigned", icon: "users" },
  { key: "unassigned", label: "Unassigned", icon: "leads" },
  { key: "totalProspects", label: "Total prospects", icon: "star", href: "/prospects", linkLabel: "View prospects" },
  { key: "callsLogged", label: "Calls attempted", icon: "phone" },
  { key: "meetingsLogged", label: "Customer meetings", icon: "calendar" },
  { key: "followUpsLogged", label: "Follow-ups logged", icon: "note" },
];
function KeyCard({ card, value }) {
  const highlight = card.alert && Number(value) > 0;
  return <div className={`rounded-2xl border bg-white p-5 shadow-[var(--shadow-soft)] ${highlight ? "border-red-200" : "border-slate-200"}`}>
    <div className="flex items-start justify-between gap-3"><p className="text-sm font-medium text-slate-500">{card.label}</p><span className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.tone}`}><Icon name={card.icon} size={18}/></span></div>
    <p className={`mt-3 text-3xl font-semibold tracking-tight ${highlight ? "text-red-600" : "text-slate-950"}`}>{value ?? 0}{card.suffix ?? ""}</p>
    {card.href && <Link href={card.href} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700">{card.linkLabel}<Icon name="arrowRight" size={14}/></Link>}
  </div>;
}
function MinorCard({ card, value }) {
  const body = <><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><Icon name={card.icon} size={16}/></span><div className="min-w-0"><p className="text-lg font-semibold leading-tight text-slate-900">{value ?? 0}</p><p className="text-xs text-slate-500">{card.label}</p></div></>;
  const cls = "flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[var(--shadow-soft)]";
  return card.href ? <Link href={card.href} title={card.linkLabel} className={`${cls} transition hover:border-blue-200 hover:bg-blue-50/40`}>{body}</Link> : <div className={cls}>{body}</div>;
}
function DashboardSkeleton() {
  return <div className="space-y-5" aria-hidden="true"><div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{[0,1,2,3].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200/60"/>)}</div><div className="grid grid-cols-2 gap-3 md:grid-cols-3">{[0,1,2,3,4,5].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-200/60"/>)}</div><div className="grid gap-5 lg:grid-cols-3">{[0,1,2].map((i) => <div key={i} className="h-56 animate-pulse rounded-2xl bg-slate-200/60"/>)}</div></div>;
}
const COLORS = ["bg-blue-500","bg-cyan-500","bg-violet-500","bg-emerald-500","bg-amber-500","bg-rose-500"];
const STATUS_BAR_COLORS = { NEW: "bg-blue-500", CONTACTED: "bg-cyan-500", FOLLOW_UP: "bg-amber-500", QUALIFIED: "bg-violet-500", PROPOSAL: "bg-indigo-500", PO_RECEIVED: "bg-teal-500", WON: "bg-emerald-500", LOST: "bg-red-500", PROJECT_IS_OURS: "bg-emerald-600" };
function Chart({ title, values = {}, colorMap }) {
  const entries = Object.entries(values);
  const max = Math.max(...entries.map(([, value]) => Number(value)), 1);
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[var(--shadow-soft)]"><h2 className="text-base font-semibold text-slate-900">{title}</h2>{entries.length === 0 ? <p className="mt-4 text-sm text-slate-400">No data for this range.</p> : <div className="mt-5 space-y-4">{entries.map(([label,value], index) => <div key={label}><div className="mb-1.5 flex justify-between text-xs"><span className="font-medium text-slate-600">{humanize(label)}</span><b>{value}</b></div><div className="h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${colorMap?.[label] ?? COLORS[index % COLORS.length]}`} style={{ width: `${Math.max(Number(value) / max * 100, 3)}%` }}/></div></div>)}</div>}</section>;
}

export default function DashboardPage() {
  const { hasFullAccess } = useAuth();
  const [data, setData] = useState(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setData(null); setError("");
    try { setData(await getDashboard({ from: from ? new Date(`${from}T00:00:00`).toISOString() : "", to: to ? new Date(`${to}T23:59:59.999`).toISOString() : "" })); }
    catch (err) { setError(err.message || "Failed to load dashboard"); }
  }, [from, to]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  useEffect(() => {
    window.addEventListener("lms:data-invalidated", load);
    return () => window.removeEventListener("lms:data-invalidated", load);
  }, [load]);
  return <div className="space-y-6"><PageHeader title="Sales dashboard" description="A live view of your lead pipeline and follow-up health." actions={<div className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 text-sm shadow-[var(--shadow-soft)] md:w-auto"><Icon name="calendar" size={16} className="ml-1.5 hidden shrink-0 text-slate-400 sm:block"/><label className="flex min-w-0 flex-1 items-center gap-1.5 text-slate-500"><span className="sr-only sm:not-sr-only">From</span><input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 w-full min-w-0 rounded-lg border border-transparent bg-slate-50 px-2 text-slate-700 outline-none focus:border-blue-300"/></label><span className="text-slate-300">–</span><label className="flex min-w-0 flex-1 items-center gap-1.5 text-slate-500"><span className="sr-only sm:not-sr-only">To</span><input type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-full min-w-0 rounded-lg border border-transparent bg-slate-50 px-2 text-slate-700 outline-none focus:border-blue-300"/></label>{(from || to) && <button onClick={() => { setFrom(""); setTo(""); }} className="rounded-lg px-2.5 py-1 font-medium text-blue-600 hover:bg-blue-50">Clear</button>}</div>}/>
    {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    {!data ? !error && <DashboardSkeleton/> : <><section aria-label="Key metrics" className="grid grid-cols-2 gap-4 xl:grid-cols-4">{KEY_CARDS.map((card) => <KeyCard key={card.key} card={card} value={data[card.key]}/>)}</section><section aria-label="More metrics" className="grid grid-cols-2 gap-3 md:grid-cols-3">{MINOR_CARDS.map((card) => <MinorCard key={card.key} card={card} value={data[card.key]}/>)}</section><div className="grid gap-5 lg:grid-cols-3"><Chart title="By status" values={data.byStatus} colorMap={STATUS_BAR_COLORS}/><Chart title="By source" values={data.bySource}/><Chart title="By priority" values={data.byPriority}/></div>{hasFullAccess && <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[var(--shadow-soft)]"><div className="border-b border-slate-100 px-5 py-4"><h2 className="text-base font-semibold text-slate-900">Salesperson performance</h2></div><div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500"><tr><th scope="col" className="px-5 py-3">Salesperson</th><th scope="col" className="px-5 py-3">Total leads</th><th scope="col" className="px-5 py-3">Won</th><th scope="col" className="px-5 py-3">Conversion</th></tr></thead><tbody className="divide-y divide-slate-100">{(data.salesPerformance ?? []).map((row) => <tr key={row.user.id}><td className="px-5 py-3.5"><div className="flex items-center gap-3"><Avatar name={row.user.name} size="sm"/><div><p className="font-semibold text-slate-800">{row.user.name}</p><p className="text-xs text-slate-500">{row.user.email}</p></div></div></td><td className="px-5 py-4">{row.total}</td><td className="px-5 py-4">{row.won}</td><td className="px-5 py-3.5"><div className="flex items-center gap-2"><span className="w-10 font-medium text-slate-800">{row.conversionRate}%</span><span className="h-1.5 w-20 rounded-full bg-slate-100"><span className="block h-1.5 rounded-full bg-emerald-500" style={{ width: `${Math.min(Number(row.conversionRate) || 0, 100)}%` }}/></span></div></td></tr>)}</tbody></table></div>{!data.salesPerformance?.length && <p className="p-5 text-sm text-slate-400">No salesperson data for this range.</p>}</section>}<section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[var(--shadow-soft)]"><div className="border-b border-slate-100 px-5 py-4"><h2 className="text-base font-semibold text-slate-900">Recent wins</h2></div>{(data.recentWins ?? []).length === 0 ? <p className="p-5 text-sm text-slate-400">No deals won in this range yet.</p> : <ul className="divide-y divide-slate-100">{data.recentWins.map((lead) => <li key={lead.id} className="flex items-center justify-between px-5 py-3 text-sm"><Link href={`/leads/${lead.id}`} className="font-semibold text-slate-800 hover:text-blue-600">{lead.fullName}{lead.company ? ` — ${lead.company}` : ""}</Link><span className="text-xs text-slate-500">{formatDate(lead.wonAt)}</span></li>)}</ul>}</section></>}
  </div>;
}
