"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { completeFollowUp, listReminders } from "@/lib/api/leads";
import { ListSkeleton, EmptyState } from "@/components/StateViews";
import Icon from "@/components/Icons";
import { useToast } from "@/components/Toast";
import { Alert, Button, Card, PageHeader } from "@/components/ui";
import { humanize } from "@/lib/constants";
import { formatDateTime, formatRelative } from "@/lib/format";

const RANGES = ["overdue", "today", "upcoming", "all"];
const RANGE_ICONS = { overdue: "alert", today: "clock", upcoming: "calendar", all: "alarm" };
const TYPE_ICONS = { CALL: "phone", EMAIL: "mail", MEETING: "users", NOTE: "note" };
const isPast = (date) => Date.now() > new Date(date).getTime();
function CalendarBadge({ item }) {
  if (item.calendarEventId) return <span title="Synced to Outlook calendar" className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700"><Icon name="calendar" size={12}/>Synced</span>;
  if (item.calendarSyncError) return <span title={item.calendarSyncError} className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700"><Icon name="calendar" size={12}/>Sync failed</span>;
  return null;
}
function overdueFor(date) {
  const ms = Date.now() - new Date(date).getTime();
  if (ms <= 0) return "";
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  return days ? `${days}d ${hours}h overdue` : `${Math.max(hours, 1)}h overdue`;
}

export default function RemindersPage() {
  const [range, setRange] = useState("overdue");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const toast = useToast();
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const data = await listReminders(range, 50); setRows(Array.isArray(data) ? data : data?.data ?? data?.reminders ?? []); }
    catch (err) { setError(err.message || "Failed to load reminders"); }
    finally { setLoading(false); }
  }, [range]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  async function complete(id) { try { await completeFollowUp(id); await load(); toast.show("Reminder marked complete"); } catch (err) { setError(err.message || "Could not complete reminder"); } }

  return <div className="space-y-5">
    <PageHeader title="Follow-up reminders" description="Stay ahead of every scheduled conversation."/>
    <div role="tablist" aria-label="Reminder range" className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-[var(--shadow-soft)] sm:inline-grid">{RANGES.map((item) => <button key={item} role="tab" aria-selected={range === item} onClick={() => setRange(item)} className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium capitalize transition-colors sm:px-5 ${range === item ? "bg-blue-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"}`}><Icon name={RANGE_ICONS[item]} size={15} className="hidden sm:block"/>{item}</button>)}</div>
    {error && <Alert>{error}</Alert>}
    {loading ? <ListSkeleton label="Loading reminders…" rows={4}/> : rows.length === 0 ? <EmptyState icon="alarm" title={`No ${range} reminders`} hint="You're all caught up. Set a next follow-up date on a lead to get a reminder."/> : <ul className="grid gap-3">{rows.map((item) => { const lead = item.lead ?? {}; const due = item.nextFollowUpAt ?? item.reminderAt; const late = due && isPast(due); return <li key={item.id}><Card as="article" className={`p-4 md:p-5 ${late ? "border-l-4 border-l-red-400" : ""}`}><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 gap-3.5"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Icon name={TYPE_ICONS[item.type] ?? "note"} size={18}/></span><div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5"><span className="text-xs font-medium text-slate-500">{humanize(item.type) || "Reminder"}</span><CalendarBadge item={item}/>{late && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700"><Icon name="alert" size={12}/>{overdueFor(due)}</span>}</div>
        <Link href={`/leads/${lead.id ?? item.leadId}`} className="mt-1 block truncate text-base font-semibold text-slate-900 hover:text-blue-700">{lead.fullName ?? item.leadName ?? "Lead"}</Link>
        <p className="mt-0.5 truncate text-sm text-slate-500">{lead.company || lead.email || "No company"} · Assigned to {lead.assignedTo?.name ?? "Unassigned"}</p>
        {item.notes && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{item.notes}</p>}
        {item.teamsJoinUrl && <a href={item.teamsJoinUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"><Icon name="video" size={14}/>Join Teams meeting</a>}
      </div></div>
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:flex-col sm:items-end sm:border-0 sm:pt-0"><p className={`inline-flex items-center gap-1.5 text-sm font-medium ${late ? "text-red-600" : "text-slate-700"}`}><Icon name="clock" size={14}/>{due ? <span title={formatDateTime(due)}>{formatDateTime(due)} <span className={late ? "text-red-500" : "font-normal text-slate-400"}>· {formatRelative(due)}</span></span> : "No reminder time"}</p><Button size="sm" variant="success" icon="check" onClick={() => complete(item.id)}>Mark complete</Button></div>
    </div></Card></li>; })}</ul>}
  </div>;
}
