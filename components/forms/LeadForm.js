"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LEAD_SOURCES, LEAD_PRIORITIES, LEAD_STATUSES, LEAD_TYPES, humanize } from "@/lib/constants";
import { Alert, buttonClass, inputClass, selectClass, textareaClass } from "@/components/ui";

const FIELD_CLASS = inputClass;
const SELECT_CLASS = selectClass;
const EMPTY = { fullName: "", email: "", phone: "", company: "", city: "", state: "", source: LEAD_SOURCES[0], leadType: "", status: "NEW", priority: "MEDIUM", product: "", productDescription: "", spokenOn: "", notes: "", assignedToId: "" };

export default function LeadForm({ salesUsers = [], showAssignee, initialValues, onSubmit, onCancel }) {
  const initial = useMemo(() => ({ ...EMPTY, ...initialValues, leadType: initialValues?.leadType ?? "", spokenOn: initialValues?.spokenOn ? initialValues.spokenOn.slice(0, 10) : "", assignedToId: initialValues?.assignedTo?.id ?? initialValues?.assignedToId ?? "" }), [initialValues]);
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const [duplicate, setDuplicate] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const editing = Boolean(initialValues);

  function update(field, value) { setForm((prev) => ({ ...prev, [field]: value })); }
  async function handleSubmit(e) {
    e.preventDefault(); setError(""); setDuplicate(null); setSubmitting(true);
    try {
      let payload = { ...form };
      if (editing) {
        const editable = ["fullName", "email", "phone", "company", "city", "state", "source", "leadType", "priority", "product", "productDescription", "spokenOn", "notes", ...(showAssignee ? ["assignedToId"] : [])];
        payload = Object.fromEntries(editable.filter((key) => payload[key] !== initial[key]).map((key) => [key, payload[key] === "" ? null : payload[key]]));
        if (!Object.keys(payload).length) { setError("No changes to save"); return; }
      } else {
        if (!payload.assignedToId) delete payload.assignedToId;
      }
      await onSubmit(payload);
    } catch (err) {
      if (err.status === 409) setDuplicate(err.data?.duplicate);
      setError(err.message || `Failed to ${editing ? "update" : "create"} lead`);
    } finally { setSubmitting(false); }
  }

  const label = (htmlFor, text, required) => <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">{text}{required && <span className="ml-0.5 text-red-600">*</span>}</label>;
  const section = (title) => <p className="border-b border-slate-100 pb-2 text-xs font-semibold text-slate-500">{title}</p>;

  return <form onSubmit={handleSubmit} className="space-y-5">
    <fieldset className="space-y-3">
      {section("Contact")}
      <div>{label("lf-name", "Full name", true)}<input id="lf-name" required className={FIELD_CLASS} value={form.fullName} onChange={(e) => update("fullName", e.target.value)} /></div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>{label("lf-email", "Email")}<input id="lf-email" type="email" className={FIELD_CLASS} value={form.email ?? ""} onChange={(e) => update("email", e.target.value)} placeholder="name@company.com" /></div>
        <div>{label("lf-phone", "Phone")}<input id="lf-phone" className={FIELD_CLASS} value={form.phone ?? ""} onChange={(e) => update("phone", e.target.value)} placeholder="+91" /></div>
      </div>
    </fieldset>
    <fieldset className="space-y-3">
      {section("Company")}
      <div>{label("lf-company", "Company")}<input id="lf-company" className={FIELD_CLASS} value={form.company ?? ""} onChange={(e) => update("company", e.target.value)} /></div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>{label("lf-city", "City")}<input id="lf-city" className={FIELD_CLASS} value={form.city ?? ""} onChange={(e) => update("city", e.target.value)} /></div>
        <div>{label("lf-state", "State")}<input id="lf-state" className={FIELD_CLASS} value={form.state ?? ""} onChange={(e) => update("state", e.target.value)} /></div>
      </div>
    </fieldset>
    <fieldset className="space-y-3">
      {section("Lead details")}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>{label("lf-type", "Lead type", true)}<select id="lf-type" required className={SELECT_CLASS} value={form.leadType} onChange={(e) => update("leadType", e.target.value)}><option value="" disabled>Select lead type</option>{LEAD_TYPES.map((v) => <option key={v} value={v}>{v === "INTERNAL" ? "Internal" : "External"}</option>)}</select></div>
        <div>{label("lf-spoken", "Spoken on")}<input id="lf-spoken" type="date" className={FIELD_CLASS} value={form.spokenOn ?? ""} onChange={(e) => update("spokenOn", e.target.value)} /></div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>{label("lf-product", "Product")}<input id="lf-product" className={FIELD_CLASS} value={form.product ?? ""} onChange={(e) => update("product", e.target.value)} /></div>
        <div>{label("lf-product-desc", "Product description")}<input id="lf-product-desc" className={FIELD_CLASS} value={form.productDescription ?? ""} onChange={(e) => update("productDescription", e.target.value)} /></div>
      </div>
      <div className={`grid grid-cols-1 gap-3 ${editing ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
        <div>{label("lf-source", "Source")}<select id="lf-source" className={SELECT_CLASS} value={form.source} onChange={(e) => update("source", e.target.value)}>{LEAD_SOURCES.map((v) => <option key={v} value={v}>{humanize(v)}</option>)}</select></div>
        {!editing && <div>{label("lf-status", "Status")}<select id="lf-status" className={SELECT_CLASS} value={form.status} onChange={(e) => update("status", e.target.value)}>{LEAD_STATUSES.map((v) => <option key={v} value={v}>{humanize(v)}</option>)}</select></div>}
        <div>{label("lf-priority", "Priority")}<select id="lf-priority" className={SELECT_CLASS} value={form.priority} onChange={(e) => update("priority", e.target.value)}>{LEAD_PRIORITIES.map((v) => <option key={v} value={v}>{humanize(v)}</option>)}</select></div>
      </div>
      {showAssignee && <div>{label("lf-assignee", "Assigned to")}<select id="lf-assignee" className={SELECT_CLASS} value={form.assignedToId} onChange={(e) => update("assignedToId", e.target.value)}><option value="">Unassigned</option>{salesUsers.map((u) => <option key={u.id} value={u.id}>{u.name ?? u.email}</option>)}</select></div>}
      <div>{label("lf-notes", "Notes")}<textarea id="lf-notes" rows={3} className={textareaClass} value={form.notes ?? ""} onChange={(e) => update("notes", e.target.value)} /></div>
    </fieldset>
    {error && <Alert><p>{error}</p>{duplicate?.id && <Link href={`/leads/${duplicate.id}`} className="mt-1 inline-block font-semibold underline">Open existing lead{duplicate.fullName ? `: ${duplicate.fullName}` : ""}</Link>}</Alert>}
    <div className="sticky bottom-0 -mx-6 -mb-6 flex justify-end gap-2 border-t border-slate-100 bg-white px-6 py-4"><button type="button" data-dismiss onClick={onCancel} className={buttonClass({ variant: "secondary" })}>Cancel</button><button type="submit" disabled={submitting} className={buttonClass({ variant: "primary" })}>{submitting ? "Saving…" : editing ? "Save changes" : "Create lead"}</button></div>
  </form>;
}
