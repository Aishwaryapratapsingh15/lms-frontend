"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { addFollowUp, archiveLead, assignLead, getLead, getLeadTimeline, markProspect, restoreLead, unmarkProspect, updateLead, updateLeadStatus } from "@/lib/api/leads";
import { sendLeadEmail } from "@/lib/api/emails";
import { listQuotations } from "@/lib/api/quotations";
import { QUOTATION_STATUS_LABELS, QUOTATION_STATUS_TONES, formatInr } from "@/lib/quotation";
import { listUsers } from "@/lib/api/users";
import { LEAD_STATUS_LABELS, LEAD_STATUSES, ROLES, humanize } from "@/lib/constants";
import StatusBadge from "@/components/StatusBadge";
import PriorityBadge from "@/components/PriorityBadge";
import FollowUpForm from "@/components/forms/FollowUpForm";
import EmailForm from "@/components/forms/EmailForm";
import LeadForm from "@/components/forms/LeadForm";
import Modal from "@/components/Modal";
import Icon from "@/components/Icons";
import { EmptyState } from "@/components/StateViews";
import { useToast } from "@/components/Toast";
import { Alert, Avatar, Button, ButtonLink, Card, CardHeader, Chip, buttonClass, selectClass, textareaClass } from "@/components/ui";
import { CopyButton, PageTitle, TimeAgo } from "@/components/Interactive";
import { formatDate, formatDateTime } from "@/lib/format";

const ACTIVITY_LABELS = { CREATED: "Lead created", UPDATED: "Lead updated", ASSIGNED: "Lead assigned", AUTO_ASSIGNED: "Auto assigned", SLA_REMINDER_SENT: "SLA reminder sent", SLA_ESCALATED: "SLA escalated", STATUS_CHANGED: "Status changed", FOLLOW_UP_ADDED: "Follow-up added", FOLLOW_UP_COMPLETED: "Follow-up completed", EMAIL_SENT: "Email sent", ARCHIVED: "Lead archived", RESTORED: "Lead restored", MARKED_PROSPECT: "Moved to Prospect", UNMARKED_PROSPECT: "Moved back to Leads", MEETING_RESCHEDULED: "Meeting rescheduled in Teams", MEETING_CANCELLED: "Meeting cancelled in Teams", EMAIL_REPLY_RECEIVED: "Client replied by email", QUOTATION_CREATED: "Quotation created", QUOTATION_SENT: "Quotation sent", QUOTATION_STATUS_CHANGED: "Quotation status changed" };
const FOLLOW_UP_TYPE_LABELS = { CALL: "Call", EMAIL: "Email", MEETING: "Meeting", NOTE: "Note" };
const FOLLOW_UP_ICONS = { CALL: "phone", EMAIL: "mail", MEETING: "users", NOTE: "note" };
const ACTIVITY_META = {
  DEFAULT: { icon: "activity", tone: "bg-slate-100 text-slate-500" },
  CREATED: { icon: "plus", tone: "bg-blue-100 text-blue-700" },
  UPDATED: { icon: "edit", tone: "bg-slate-100 text-slate-600" },
  ASSIGNED: { icon: "users", tone: "bg-violet-100 text-violet-700" },
  AUTO_ASSIGNED: { icon: "users", tone: "bg-violet-100 text-violet-700" },
  SLA_REMINDER_SENT: { icon: "alarm", tone: "bg-amber-100 text-amber-700" },
  SLA_ESCALATED: { icon: "alert", tone: "bg-red-100 text-red-700" },
  STATUS_CHANGED: { icon: "arrowRight", tone: "bg-cyan-100 text-cyan-700" },
  FOLLOW_UP_ADDED: { icon: "note", tone: "bg-blue-100 text-blue-700" },
  FOLLOW_UP_COMPLETED: { icon: "check", tone: "bg-emerald-100 text-emerald-700" },
  EMAIL_SENT: { icon: "send", tone: "bg-blue-100 text-blue-700" },
  EMAIL_REPLY_RECEIVED: { icon: "mail", tone: "bg-emerald-100 text-emerald-700" },
  ARCHIVED: { icon: "archive", tone: "bg-slate-200 text-slate-700" },
  RESTORED: { icon: "restore", tone: "bg-slate-100 text-slate-600" },
  MARKED_PROSPECT: { icon: "star", tone: "bg-emerald-100 text-emerald-700" },
  UNMARKED_PROSPECT: { icon: "leads", tone: "bg-slate-100 text-slate-600" },
  MEETING_RESCHEDULED: { icon: "calendar", tone: "bg-amber-100 text-amber-700" },
  MEETING_CANCELLED: { icon: "close", tone: "bg-red-100 text-red-700" },
  QUOTATION_CREATED: { icon: "quote", tone: "bg-indigo-100 text-indigo-700" },
  QUOTATION_SENT: { icon: "send", tone: "bg-indigo-100 text-indigo-700" },
  QUOTATION_STATUS_CHANGED: { icon: "quote", tone: "bg-emerald-100 text-emerald-700" },
};
const FIELD_LABELS = { fullName: "Name", email: "Email", phone: "Phone", company: "Company", source: "Source", leadType: "Lead type", priority: "Priority", notes: "Notes", status: "Status", assignedToId: "Assigned to" };
const archived = (lead) => Boolean(lead?.archivedAt ?? lead?.isArchived ?? lead?.archived);
const isProspect = (lead) => Boolean(lead?.prospectedAt);
const userLabel = (users, id) => { if (!id) return "Unassigned"; const match = users.find((u) => u.id === id); return match ? (match.name ?? match.email) : "a user"; };

function CalendarBadge({ followUp: f }) {
  if (f.completedAt) return null;
  if (f.calendarEventId) return <span title="Synced to Outlook calendar" className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700"><Icon name="calendar" size={12}/>Synced</span>;
  if (f.calendarSyncError) return <span title={f.calendarSyncError} className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700"><Icon name="calendar" size={12}/>Sync failed</span>;
  return null;
}

function describeActivity(item, salesUsers) {
  const d = item.details;
  if (d == null) return null;
  if (typeof d === "string") return d;
  switch (item.type) {
    case "CREATED":
      return `Status: ${LEAD_STATUS_LABELS[d.status] ?? d.status}${d.assignedToId ? `, assigned to ${userLabel(salesUsers, d.assignedToId)}` : ""}`;
    case "ASSIGNED":
      return `${userLabel(salesUsers, d.previousAssignedToId)} → ${userLabel(salesUsers, d.assignedToId)}`;
    case "STATUS_CHANGED":
      return `${LEAD_STATUS_LABELS[d.previousStatus] ?? d.previousStatus} → ${LEAD_STATUS_LABELS[d.status] ?? d.status}`;
    case "FOLLOW_UP_ADDED":
      return `${FOLLOW_UP_TYPE_LABELS[d.type] ?? d.type}${d.nextFollowUpAt ? `, next follow-up on ${formatDateTime(d.nextFollowUpAt)}` : ""}`;
    case "FOLLOW_UP_COMPLETED":
      return null;
    case "EMAIL_SENT":
      return `To ${d.toEmail}${d.status && d.status !== "SENT" ? ` (${d.status.toLowerCase()})` : ""}`;
    case "UPDATED":
      return d.changes && Object.keys(d.changes).length ? `Updated: ${Object.keys(d.changes).map((k) => FIELD_LABELS[k] ?? k).join(", ")}` : null;
    case "MEETING_RESCHEDULED":
      return d.previousTime && d.newTime ? `${formatDateTime(d.previousTime)} → ${formatDateTime(d.newTime)}` : null;
    case "EMAIL_REPLY_RECEIVED":
      return d.fromEmail ? `From ${d.fromEmail}` : null;
    case "MARKED_PROSPECT":
      return d.reason ? `Reason: ${d.reason}` : null;
    case "QUOTATION_CREATED":
      return [d.number, d.grandTotal != null ? formatInr(d.grandTotal) : null, d.copiedFrom ? `revised from ${d.copiedFrom}` : null].filter(Boolean).join(" · ") || null;
    case "QUOTATION_SENT":
      return d.number ? `${d.number}${d.toEmail ? ` to ${d.toEmail}` : ""}` : null;
    case "QUOTATION_STATUS_CHANGED":
      return d.number ? `${d.number}: ${QUOTATION_STATUS_LABELS[d.previousStatus] ?? d.previousStatus} → ${QUOTATION_STATUS_LABELS[d.status] ?? d.status}` : null;
    default:
      return null;
  }
}

export default function LeadDetailPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const { hasFullAccess } = useAuth();
  const [lead, setLead] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [salesUsers, setSalesUsers] = useState([]);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [editFocus, setEditFocus] = useState(null);
  const [statusDraft, setStatusDraft] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);
  const [assigneeDraft, setAssigneeDraft] = useState("");
  const [assigneeSaving, setAssigneeSaving] = useState(false);
  const [prospectModalOpen, setProspectModalOpen] = useState(false);
  const [prospectReason, setProspectReason] = useState("");
  const [prospectSaving, setProspectSaving] = useState(false);
  const [tab, setTab] = useState("activity");
  const [quotations, setQuotations] = useState([]);
  const toast = useToast();

  const load = useCallback(async () => {
    setError("");
    try {
      const [leadData, timelineData, userData] = await Promise.all([getLead(id), getLeadTimeline(id), hasFullAccess ? listUsers() : Promise.resolve([])]);
      setLead(leadData);
      setTimeline(Array.isArray(timelineData) ? timelineData : timelineData?.data ?? timelineData?.timeline ?? []);
      setSalesUsers(userData.filter((u) => u.role === ROLES.SALES || u.role === ROLES.ADMIN));
    } catch (err) { setError(err.status === 404 ? "This lead was not found or is not accessible to you." : err.status === 403 ? "You do not have permission to access this lead." : err.message || "Failed to load lead"); }
  }, [id, hasFullAccess]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  useEffect(() => {
    window.addEventListener("lms:data-invalidated", load);
    return () => window.removeEventListener("lms:data-invalidated", load);
  }, [load]);
  // Quotations load separately so a problem with them never blocks the lead.
  const loadQuotations = useCallback(() => { listQuotations(id).then((rows) => setQuotations(Array.isArray(rows) ? rows : [])).catch(() => {}); }, [id]);
  useEffect(() => {
    loadQuotations();
    window.addEventListener("lms:data-invalidated", loadQuotations);
    return () => window.removeEventListener("lms:data-invalidated", loadQuotations);
  }, [loadQuotations]);
  // lead?.id is in both dependency arrays (even though unused in the body)
  // so switching to a different lead always resets the draft — without it,
  // two leads that happen to share the same status/assignee value would
  // silently carry over an unsaved draft from whichever lead was viewed
  // previously, since the effect only reruns when the watched value changes.
  useEffect(() => { if (lead) setStatusDraft(lead.status); }, [lead?.id, lead?.status]);
  useEffect(() => { if (lead) setAssigneeDraft(lead.assignedTo?.id ?? lead.assignedToId ?? ""); }, [lead?.id, lead?.assignedTo?.id, lead?.assignedToId]);

  async function mutate(action, successMessage) { try { await action(); await load(); toast.show(successMessage); } catch (err) { setError(err.message || "Could not update lead"); } }
  async function saveStatus() {
    setStatusSaving(true);
    try { await updateLeadStatus(id, statusDraft); await load(); toast.show("Status updated"); }
    catch (err) { setError(err.message || "Could not update status"); }
    finally { setStatusSaving(false); }
  }
  async function saveAssignee() {
    setAssigneeSaving(true);
    try { await assignLead(id, assigneeDraft); await load(); toast.show("Assignment updated"); }
    catch (err) { setError(err.message || "Could not update assignment"); }
    finally { setAssigneeSaving(false); }
  }
  async function confirmMarkProspect() {
    setProspectSaving(true);
    try { await markProspect(id, prospectReason.trim()); setProspectModalOpen(false); setProspectReason(""); await load(); toast.show("Moved to Prospect"); }
    catch (err) { setError(err.message || "Could not move this lead to Prospect"); }
    finally { setProspectSaving(false); }
  }
  if (error && !lead) return <EmptyState icon="alert" title="Couldn't open this lead" hint={error} action={<Button variant="secondary" icon="arrowLeft" onClick={() => router.push("/leads")}>Back to leads</Button>}/>;
  if (!lead) return <LeadDetailSkeleton/>;
  const followUps = lead.followUps ?? [];
  const emailLogs = lead.emailLogs ?? [];
  const leadTypeLabel = lead.leadType === "INTERNAL" ? "Internal" : lead.leadType === "EXTERNAL" ? "External" : "Unspecified";
  const location = [lead.city, lead.state].filter(Boolean).join(", ");
  const assignee = lead.assignedTo ?? salesUsers.find((u) => u.id === lead.assignedToId);
  const stageIndex = Math.max(LEAD_STATUSES.indexOf(lead.status), 0);
  const openEdit = (fieldId = null) => { setEditFocus(fieldId); setEditing(true); };
  const tabs = [["activity", "Activity", timeline.length], ["follow-ups", "Follow-ups", followUps.length], ["emails", "Emails", emailLogs.length], ["quotations", "Quotations", quotations.length]];

  return <div className="space-y-5">
    <PageTitle title={lead.fullName}/>
    <Link href="/leads" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"><Icon name="arrowLeft" size={16}/>All leads</Link>

    <Card className="px-5 py-4 md:px-6 lg:sticky lg:top-[84px] lg:z-20">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={lead.fullName} size="lg" className="hidden sm:inline-flex"/>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight text-slate-950 md:text-2xl">{lead.fullName}</h1>
            <p className="mt-0.5 truncate text-sm text-slate-500">{lead.company || "Individual lead"}{lead.email ? ` · ${lead.email}` : ""}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5"><StatusBadge status={lead.status}/><PriorityBadge priority={lead.priority}/><Chip className={lead.leadType === "INTERNAL" ? "border-violet-200 bg-violet-50 text-violet-700" : lead.leadType === "EXTERNAL" ? "border-cyan-200 bg-cyan-50 text-cyan-700" : ""}>{leadTypeLabel}</Chip>{archived(lead) && <Chip className="border-slate-300 bg-slate-100 text-slate-700"><Icon name="archive" size={12} className="mr-1"/>Archived</Chip>}{isProspect(lead) && <Chip className="border-emerald-200 bg-emerald-50 text-emerald-700"><Icon name="star" size={12} className="mr-1"/>Prospect</Chip>}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {lead.phone && <a href={`tel:${lead.phone}`} className={buttonClass({ variant: "secondary", size: "sm" })}><Icon name="phone" size={14}/>Call</a>}
          <a href="#lead-tabs" onClick={() => setTab("emails")} className={buttonClass({ variant: "secondary", size: "sm" })}><Icon name="mail" size={14}/>Email</a>
          <a href="#lead-tabs" onClick={() => setTab("follow-ups")} className={buttonClass({ variant: "secondary", size: "sm" })}><Icon name="note" size={14}/>Follow-up</a>
          {!archived(lead) && <ButtonLink href={`/quotations/new?leadId=${id}`} variant="secondary" size="sm" icon="quote">Quotation</ButtonLink>}
          <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block"/>
          <Button size="sm" variant="secondary" icon="edit" onClick={() => openEdit()}>Edit</Button>
          {!archived(lead) && <Button size="sm" variant="secondary" icon={isProspect(lead) ? "leads" : "star"} onClick={() => isProspect(lead) ? mutate(() => unmarkProspect(id), "Moved back to Leads") : setProspectModalOpen(true)}>{isProspect(lead) ? "Move back to Leads" : "Move to Prospect"}</Button>}
          {hasFullAccess && <Button size="sm" variant={archived(lead) ? "secondary" : "danger-soft"} icon={archived(lead) ? "restore" : "archive"} onClick={() => mutate(() => archived(lead) ? restoreLead(id) : archiveLead(id), archived(lead) ? "Lead restored" : "Lead archived")}>{archived(lead) ? "Restore" : "Archive"}</Button>}
        </div>
      </div>
    </Card>

    {error && <Alert>{error}</Alert>}

    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <Card>
          <CardHeader title="Contact overview"/>
          <dl className="grid gap-x-6 gap-y-1 px-5 py-4 sm:grid-cols-2 md:px-6">
            <InfoRow icon="mail" label="Email" value={lead.email} href={lead.email ? `mailto:${lead.email}` : undefined} copyLabel="Copy email" onAdd={() => openEdit("#lf-email")}/>
            <InfoRow icon="phone" label="Phone" value={lead.phone} href={lead.phone ? `tel:${lead.phone}` : undefined} copyLabel="Copy phone" onAdd={() => openEdit("#lf-phone")}/>
            <InfoRow icon="building" label="Company" value={lead.company} onAdd={() => openEdit("#lf-company")}/>
            <InfoRow icon="mapPin" label="City, state" value={location} onAdd={() => openEdit("#lf-city")}/>
            <InfoRow icon="tag" label="Source" value={humanize(lead.source)}/>
            <InfoRow icon="users" label="Lead type" value={leadTypeLabel}/>
            <InfoRow icon="box" label="Product" value={lead.product} onAdd={() => openEdit("#lf-product")}/>
            <InfoRow icon="calendar" label="Spoken on" value={lead.spokenOn ? formatDate(lead.spokenOn) : null} onAdd={() => openEdit("#lf-spoken")}/>
          </dl>
          {(lead.productDescription || lead.notes) && <div className="space-y-3 border-t border-slate-100 px-5 py-4 md:px-6">
            {lead.productDescription && <div><p className="text-xs font-medium text-slate-500">Product description</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{lead.productDescription}</p></div>}
            {lead.notes && <div><p className="text-xs font-medium text-slate-500">Notes</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{lead.notes}</p></div>}
          </div>}
        </Card>

        <Card id="lead-tabs" className="scroll-mt-48">
          <div role="tablist" aria-label="Lead history" className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-100 px-3 pt-2 md:px-4">
            {tabs.map(([key, label, count]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`relative flex items-center gap-2 whitespace-nowrap px-3 py-3 text-sm font-medium transition-colors ${tab === key ? "text-blue-700" : "text-slate-500 hover:text-slate-800"}`}>{label}<span className={`rounded-full px-1.5 py-px text-xs ${tab === key ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-500"}`}>{count}</span>{tab === key && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-blue-600"/>}</button>)}
          </div>

          <div role="tabpanel" hidden={tab !== "activity"} className="px-5 py-5 md:px-6">
            {timeline.length === 0 ? <p className="py-6 text-center text-sm text-slate-400">No activity recorded yet.</p> : <ol className="relative space-y-5 before:absolute before:inset-y-2 before:left-[15px] before:w-px before:bg-slate-200">{timeline.map((item, index) => { const meta = ACTIVITY_META[item.type] ?? ACTIVITY_META.DEFAULT; return <li key={item.id ?? `${item.createdAt}-${index}`} className="relative flex gap-3.5"><span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${meta.tone}`}><Icon name={meta.icon} size={15}/></span><div className="min-w-0 flex-1 pt-1"><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"><p className="text-sm font-semibold text-slate-800">{ACTIVITY_LABELS[item.type] ?? item.type}</p><TimeAgo value={item.createdAt} className="text-xs text-slate-400"/></div>{item.actor && <p className="text-xs text-slate-500">by {item.actor.name ?? item.actor.email}</p>}{describeActivity(item, salesUsers) && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{describeActivity(item, salesUsers)}</p>}</div></li>; })}</ol>}
          </div>

          <div role="tabpanel" hidden={tab !== "follow-ups"} className="space-y-5 px-5 py-5 md:px-6">
            {followUps.length === 0 ? <p className="py-2 text-sm text-slate-400">No follow-ups yet.</p> : <ul className="space-y-3">{followUps.map((f) => <li key={f.id} className={`rounded-xl border p-4 text-sm ${f.completedAt ? "border-slate-200 bg-slate-50/60" : "border-slate-200 bg-white"}`}><div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><Icon name={FOLLOW_UP_ICONS[f.type] ?? "note"} size={14}/></span><b className="font-semibold text-slate-800">{FOLLOW_UP_TYPE_LABELS[f.type] ?? f.type}</b>{f.completedAt && <Chip className="border-emerald-200 bg-emerald-50 text-emerald-700">Done</Chip>}<CalendarBadge followUp={f}/></span>{f.nextFollowUpAt && <span className="inline-flex items-center gap-1 text-xs text-slate-500"><Icon name="clock" size={13}/>{formatDateTime(f.nextFollowUpAt)}</span>}</div><p className="mt-2 whitespace-pre-wrap text-slate-700">{f.notes}</p>{!f.completedAt && f.teamsJoinUrl && <a href={f.teamsJoinUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"><Icon name="video" size={14}/>Join Teams meeting</a>}</li>)}</ul>}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 md:p-5"><h3 className="mb-3 text-sm font-semibold text-slate-900">Log a follow-up</h3><FollowUpForm onSubmit={async (payload) => { await addFollowUp({ ...payload, leadId: id }); await load(); toast.show("Follow-up added"); }}/></div>
          </div>

          <div role="tabpanel" hidden={tab !== "emails"} className="space-y-5 px-5 py-5 md:px-6">
            {emailLogs.length === 0 ? <p className="py-2 text-sm text-slate-400">No emails sent yet.</p> : <ul className="space-y-4">{emailLogs.map((e) => { const inbound = e.direction === "INBOUND"; return <li key={e.id} className={`flex ${inbound ? "justify-start" : "justify-end"}`}><div className={`max-w-[88%] rounded-2xl border p-4 text-sm ${inbound ? "rounded-bl-md border-emerald-200 bg-emerald-50/60" : "rounded-br-md border-blue-100 bg-blue-50/50"}`}><div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"><span className={`text-xs font-semibold ${inbound ? "text-emerald-700" : "text-blue-700"}`}>{inbound ? `Client — ${e.toEmail}` : `You — to ${e.toEmail}`}</span><TimeAgo value={e.sentAt ?? e.createdAt} className="shrink-0 text-xs text-slate-400"/></div><p className="mt-1.5 font-semibold text-slate-800">{e.subject}</p>{inbound ? <p className="mt-2 whitespace-pre-wrap text-slate-700">{e.body}</p> : <div className="prose prose-sm mt-2 max-w-none text-slate-700" dangerouslySetInnerHTML={{ __html: e.body }}/>}{e.attachments?.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5">{e.attachments.map((name, i) => <li key={`${name}-${i}`} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600"><Icon name="paperclip" size={12}/>{name}</li>)}</ul>}{e.status === "FAILED" && <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-red-600"><Icon name="alert" size={13}/>Delivery failed</p>}</div></li>; })}</ul>}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 md:p-5"><h3 className="mb-3 text-sm font-semibold text-slate-900">Send an email</h3><EmailForm defaultToEmail={lead.email} onSubmit={async (payload) => { await sendLeadEmail({ ...payload, leadId: id }); await load(); toast.show("Email sent"); }}/></div>
          </div>

          <div role="tabpanel" hidden={tab !== "quotations"} className="space-y-4 px-5 py-5 md:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-500">Price quotations prepared for this lead.</p>{!archived(lead) && <ButtonLink href={`/quotations/new?leadId=${id}`} variant="primary" size="sm" icon="plus">New quotation</ButtonLink>}</div>
            {quotations.length === 0 ? <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center"><span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><Icon name="quote" size={20}/></span><p className="mt-3 text-sm font-medium text-slate-700">No quotations yet</p><p className="mt-1 text-xs text-slate-500">Create one, download the PDF or send it to the client from LeadFlow.</p></div> : <ul className="space-y-3">{quotations.map((q) => <li key={q.id}><Link href={`/quotations/${q.id}`} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-200 hover:bg-blue-50/30">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Icon name="quote" size={18}/></span>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-800">{q.number}</p><Chip className={QUOTATION_STATUS_TONES[q.status]}>{QUOTATION_STATUS_LABELS[q.status] ?? q.status}</Chip></div><p className="mt-0.5 truncate text-xs text-slate-500">{formatDate(q.quotationDate)} · valid till {formatDate(q.validUntil)}{q.createdBy?.name ? ` · by ${q.createdBy.name}` : ""}</p></div>
              <p className="shrink-0 text-right text-sm font-semibold tabular-nums text-slate-900">{formatInr(q.grandTotal)}</p>
              <Icon name="chevronRight" size={16} className="shrink-0 text-slate-300"/>
            </Link></li>)}</ul>}
          </div>
        </Card>
      </div>

      <aside className="space-y-5 xl:sticky xl:top-[232px] xl:self-start">
        <Card className="p-5">
          <div className="flex items-center justify-between"><h2 className="text-base font-semibold text-slate-900">Pipeline status</h2><span className="text-xs text-slate-500">Stage {stageIndex + 1} of {LEAD_STATUSES.length}</span></div>
          <div className="mt-3 flex gap-1" aria-hidden="true">{LEAD_STATUSES.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${lead.status === "LOST" ? (i <= stageIndex ? "bg-red-400" : "bg-slate-100") : i <= stageIndex ? "bg-blue-600" : "bg-slate-100"}`}/>)}</div>
          <label htmlFor="lead-status" className="sr-only">Pipeline status</label>
          <select id="lead-status" className={`${selectClass} mt-4`} value={statusDraft} onChange={(e) => setStatusDraft(e.target.value)}>{LEAD_STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS_LABELS[s] ?? s}</option>)}</select>
          {statusDraft !== lead.status && <Button variant="primary" className="mt-3 w-full" onClick={saveStatus} disabled={statusSaving}>{statusSaving ? "Updating…" : "Update status"}</Button>}
        </Card>
        {hasFullAccess && <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900">Assigned to</h2>
          <div className="mt-3 flex items-center gap-3">{assignee ? <><Avatar name={assignee.name ?? assignee.email} size="sm"/><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{assignee.name ?? assignee.email}</p>{assignee.email && assignee.name && <p className="truncate text-xs text-slate-500">{assignee.email}</p>}</div></> : <p className="text-sm text-slate-500">Nobody is working on this lead yet.</p>}</div>
          <label htmlFor="lead-assignee" className="sr-only">Assigned to</label>
          <select id="lead-assignee" className={`${selectClass} mt-4`} value={assigneeDraft} onChange={(e) => setAssigneeDraft(e.target.value)}><option value="">Unassigned</option>{salesUsers.map((u) => <option key={u.id} value={u.id}>{u.name ?? u.email}</option>)}</select>
          {assigneeDraft !== (lead.assignedTo?.id ?? lead.assignedToId ?? "") && <Button variant="primary" className="mt-3 w-full" onClick={saveAssignee} disabled={assigneeSaving}>{assigneeSaving ? "Updating…" : "Update assignment"}</Button>}
        </Card>}
      </aside>
    </div>

    {editing && <Modal title="Edit lead" initialFocus={editFocus} onClose={() => setEditing(false)}><LeadForm initialValues={lead} salesUsers={salesUsers} showAssignee={hasFullAccess} onSubmit={async (payload) => { const { assignedToId, ...changes } = payload; if (Object.keys(changes).length) await updateLead(id, changes); if (Object.hasOwn(payload, "assignedToId")) await assignLead(id, assignedToId); setEditing(false); await load(); toast.show("Lead updated"); }} onCancel={() => setEditing(false)}/></Modal>}
    {prospectModalOpen && <Modal title="Move to Prospect" description="Add a short reason for moving this lead into Prospect." onClose={() => setProspectModalOpen(false)}>
      <label htmlFor="prospect-reason" className="mb-1.5 block text-sm font-medium text-slate-700">Reason<span className="ml-0.5 text-red-600">*</span></label>
      <textarea id="prospect-reason" autoFocus rows={4} maxLength={1000} value={prospectReason} onChange={(e) => setProspectReason(e.target.value)} placeholder="e.g. Client confirmed budget and is ready to move forward" className={textareaClass}/>
      <p className="mt-1 text-right text-xs text-slate-400">{prospectReason.length}/1000</p>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" data-dismiss onClick={() => setProspectModalOpen(false)}>Cancel</Button>
        <Button variant="success" icon="star" onClick={confirmMarkProspect} disabled={prospectSaving || !prospectReason.trim()}>{prospectSaving ? "Moving…" : "Move to Prospect"}</Button>
      </div>
    </Modal>}
  </div>;
}

function InfoRow({ icon, label, value, href, copyLabel, onAdd }) {
  return <div className="group/info flex items-start gap-3 border-b border-slate-100 py-3 last:border-0 sm:[&:nth-last-child(2)]:border-0">
    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><Icon name={icon} size={15}/></span>
    <div className="min-w-0 flex-1"><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-0.5 flex min-w-0 items-center gap-1 break-words text-sm font-medium text-slate-800">{value ? <><span className="min-w-0 break-words">{href ? <a href={href} className="text-blue-700 hover:underline">{value}</a> : value}</span>{copyLabel && <CopyButton value={value} label={copyLabel} className="-my-1 sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover/info:opacity-100"/>}</> : <><span className="font-normal text-slate-400">Not added</span>{onAdd && <button type="button" onClick={onAdd} className="ml-1 inline-flex items-center gap-0.5 text-xs font-semibold text-blue-600 hover:text-blue-800"><Icon name="plus" size={12}/>Add</button>}</>}</dd></div>
  </div>;
}

function LeadDetailSkeleton() {
  return <div className="space-y-5" role="status" aria-label="Loading lead…"><div className="h-5 w-24 animate-pulse rounded bg-slate-200/70"/><div className="h-28 animate-pulse rounded-2xl bg-slate-200/60"/><div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]"><div className="space-y-5"><div className="h-64 animate-pulse rounded-2xl bg-slate-200/60"/><div className="h-80 animate-pulse rounded-2xl bg-slate-200/60"/></div><div className="space-y-5"><div className="h-40 animate-pulse rounded-2xl bg-slate-200/60"/><div className="h-40 animate-pulse rounded-2xl bg-slate-200/60"/></div></div><span className="sr-only">Loading lead…</span></div>;
}
