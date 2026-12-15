"use client";

import { useState } from "react";
import { Alert, buttonClass, inputClass, selectClass, textareaClass } from "@/components/ui";

const FIELD_CLASS = inputClass;
const ATTENDANCE_OPTIONS = ["ATTENDED", "VIRTUAL_MEETING"];
const ATTENDANCE_LABELS = { ATTENDED: "Attended", VIRTUAL_MEETING: "Virtual meeting" };

export default function VendorEventForm({ onSubmit, onCancel }) {
  const [form, setForm] = useState({ productName: "", eventDate: "", attendance: "", notes: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) { setForm((prev) => ({ ...prev, [field]: value })); }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = { ...form };
      if (!payload.eventDate) delete payload.eventDate;
      if (!payload.attendance) delete payload.attendance;
      await onSubmit(payload);
    } catch (err) {
      setError(err.message || "Failed to save vendor event");
    } finally {
      setSubmitting(false);
    }
  }

  return <form onSubmit={handleSubmit} className="space-y-4">
    <div><label htmlFor="ve-product" className="mb-1.5 block text-sm font-medium text-slate-700">Product<span className="ml-0.5 text-red-600">*</span></label><input id="ve-product" required className={FIELD_CLASS} value={form.productName} onChange={(e) => update("productName", e.target.value)} /></div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div><label htmlFor="ve-date" className="mb-1.5 block text-sm font-medium text-slate-700">Event date</label><input id="ve-date" type="date" className={FIELD_CLASS} value={form.eventDate} onChange={(e) => update("eventDate", e.target.value)} /></div>
      <div><label htmlFor="ve-attendance" className="mb-1.5 block text-sm font-medium text-slate-700">Attendance</label><select id="ve-attendance" className={selectClass} value={form.attendance} onChange={(e) => update("attendance", e.target.value)}><option value="">Unspecified</option>{ATTENDANCE_OPTIONS.map((v) => <option key={v} value={v}>{ATTENDANCE_LABELS[v]}</option>)}</select></div>
    </div>
    <div><label htmlFor="ve-notes" className="mb-1.5 block text-sm font-medium text-slate-700">Notes</label><textarea id="ve-notes" rows={3} className={textareaClass} value={form.notes} onChange={(e) => update("notes", e.target.value)} /></div>
    {error && <Alert>{error}</Alert>}
    <div className="flex justify-end gap-2 pt-2"><button type="button" data-dismiss onClick={onCancel} className={buttonClass({ variant: "secondary" })}>Cancel</button><button type="submit" disabled={submitting} className={buttonClass({ variant: "primary" })}>{submitting ? "Saving…" : "Save event"}</button></div>
  </form>;
}
