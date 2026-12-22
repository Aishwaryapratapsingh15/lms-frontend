"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import Icon from "@/components/Icons";
import { Alert, Button, Field, inputClass, textareaClass } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { formatInr } from "@/lib/quotation";

const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// The message is typed as plain text; send it as simple HTML paragraphs.
const toHtml = (text) => text.trim().split(/\n{2,}/).map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("");
const parseEmails = (text) => text.split(/[,;\s]+/).map((e) => e.trim()).filter(Boolean);

export default function SendQuotationModal({ quotation, lead, company, senderName, onSend, onClose }) {
  const companyName = company?.name || "EICE";
  const [toEmail, setToEmail] = useState(lead?.email ?? "");
  const [cc, setCc] = useState("");
  const [subject, setSubject] = useState(`Quotation ${quotation.number} from ${companyName}`);
  const [message, setMessage] = useState(
    `Dear ${lead?.fullName || quotation.clientName},\n\nPlease find attached our quotation ${quotation.number} for your requirement. The total comes to ${formatInr(quotation.grandTotal)} including GST, and the quotation is valid till ${formatDate(quotation.validUntil)}.\n\nDo let us know if you have any questions. We look forward to working with you.\n\nRegards,\n${senderName ?? ""}\n${companyName}`.replace(/\n{3,}/g, "\n\n"),
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const ccEmails = parseEmails(cc);
    if (!toEmail.trim()) { setError("Add the client's email address."); return; }
    setSending(true); setError("");
    try {
      await onSend({ toEmail: toEmail.trim(), ccEmails, subject: subject.trim(), body: toHtml(message) });
    } catch (err) {
      setError(err.message || "Could not send the quotation");
      setSending(false);
    }
  }

  return <Modal title="Send quotation" description="The PDF is attached automatically and the email is saved on the lead." onClose={() => { if (!sending) onClose(); }}>
    <form onSubmit={submit} className="space-y-4">
      <Field label="To" htmlFor="sq-to" required><input id="sq-to" type="email" value={toEmail} onChange={(e) => setToEmail(e.target.value)} className={inputClass} placeholder="client@company.com"/></Field>
      <Field label="CC" htmlFor="sq-cc" hint="Optional. Separate addresses with commas. Company default CC/BCC are added automatically."><input id="sq-cc" value={cc} onChange={(e) => setCc(e.target.value)} className={inputClass}/></Field>
      <Field label="Subject" htmlFor="sq-subject" required><input id="sq-subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={inputClass}/></Field>
      <Field label="Message" htmlFor="sq-message" required><textarea id="sq-message" rows={9} value={message} onChange={(e) => setMessage(e.target.value)} className={textareaClass}/></Field>
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600"><Icon name="paperclip" size={16}/></span>
        <div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">Quotation-{quotation.number.replace(/[^A-Za-z0-9-]+/g, "-")}.pdf</p><p className="text-xs text-slate-500">Attached automatically</p></div>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" data-dismiss onClick={onClose} disabled={sending}>Cancel</Button>
        <Button type="submit" variant="primary" icon="send" disabled={sending || !subject.trim() || !message.trim()}>{sending ? "Sending…" : "Send quotation"}</Button>
      </div>
    </form>
  </Modal>;
}
