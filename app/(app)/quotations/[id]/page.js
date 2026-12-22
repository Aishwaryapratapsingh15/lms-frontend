"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { getLead } from "@/lib/api/leads";
import { getCompanyProfile } from "@/lib/api/settings";
import { deleteQuotation, duplicateQuotation, getQuotation, getQuotationPdf, sendQuotation, updateQuotation, updateQuotationStatus } from "@/lib/api/quotations";
import QuotationEditor from "@/components/quotations/QuotationEditor";
import SendQuotationModal from "@/components/quotations/SendQuotationModal";
import Modal from "@/components/Modal";
import Icon from "@/components/Icons";
import { EmptyState } from "@/components/StateViews";
import { useToast } from "@/components/Toast";
import { PageTitle } from "@/components/Interactive";
import { Alert, Button, ButtonLink, Card, CardHeader, Chip, cx } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/format";
import { QUOTATION_STATUS_LABELS, QUOTATION_STATUS_TONES, amountInWords, formatInr } from "@/lib/quotation";

const isExpired = (q) => q && !["ACCEPTED", "REJECTED"].includes(q.status) && new Date(q.validUntil).setHours(23, 59, 59, 999) < Date.now();

export default function QuotationPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();
  const { user, hasFullAccess } = useAuth();
  const [quotation, setQuotation] = useState(null);
  const [lead, setLead] = useState(null);
  const [company, setCompany] = useState(null);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const pdfUrlRef = useRef("");

  const load = useCallback(async () => {
    try {
      const [q, c] = await Promise.all([getQuotation(id), getCompanyProfile()]);
      setQuotation(q); setCompany(c);
      getLead(q.leadId).then(setLead).catch(() => setLead(q.lead ?? null));
    } catch (err) {
      setLoadError(err.status === 404 ? "This quotation was not found or is not accessible to you." : err.message || "Could not load the quotation");
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  // Fresh PDF preview whenever the quotation changes.
  useEffect(() => {
    if (!quotation || editing) return;
    let cancelled = false;
    getQuotationPdf(quotation.id).then(({ blob }) => {
      if (cancelled) return;
      const url = URL.createObjectURL(blob);
      if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
      pdfUrlRef.current = url;
      setPdfUrl(url);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [quotation, editing]);
  useEffect(() => () => { if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current); }, []);

  async function run(label, action, message) {
    setBusy(label); setError("");
    try { const result = await action(); if (message) toast.show(message); return result; }
    catch (err) { setError(err.message || "Something went wrong"); return null; }
    finally { setBusy(""); }
  }

  async function download() {
    await run("download", async () => {
      const { blob, filename } = await getQuotationPdf(quotation.id);
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: filename });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    });
  }

  async function setStatus(status) {
    const updated = await run(status, () => updateQuotationStatus(quotation.id, status), `Marked as ${QUOTATION_STATUS_LABELS[status].toLowerCase()}`);
    if (updated) setQuotation(updated);
  }

  async function duplicate() {
    const copy = await run("duplicate", () => duplicateQuotation(quotation.id), "Copied into a new draft");
    if (copy) router.push(`/quotations/${copy.id}`);
  }

  async function remove() {
    const done = await run("delete", () => deleteQuotation(quotation.id), "Quotation deleted");
    if (done) router.replace(`/leads/${quotation.leadId}`);
  }

  async function send(payload) {
    const result = await sendQuotation(quotation.id, payload);
    setSendOpen(false);
    setQuotation(result.quotation);
    if (result.delivered) toast.show(`Quotation sent to ${payload.toEmail}`);
    else setError("The email could not be delivered (mail server not configured or it refused the message). It was saved on the lead's Emails tab with status Failed.");
  }

  if (loadError) return <EmptyState icon="quote" title="Couldn't open this quotation" hint={loadError} action={<ButtonLink href="/leads" variant="secondary" icon="arrowLeft">Back to leads</ButtonLink>}/>;
  if (!quotation || !company) return <div className="space-y-5" role="status" aria-label="Loading quotation…"><div className="h-5 w-40 animate-pulse rounded bg-slate-200/70"/><div className="h-28 animate-pulse rounded-2xl bg-slate-200/60"/><div className="h-[480px] animate-pulse rounded-2xl bg-slate-200/60"/></div>;

  const backLink = <Link href={`/leads/${quotation.leadId}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"><Icon name="arrowLeft" size={16}/>{lead?.fullName ?? quotation.lead?.fullName ?? "Back to lead"}</Link>;

  if (editing) {
    return <div className="space-y-5">
      <PageTitle title={`Edit ${quotation.number}`}/>
      {backLink}
      <h1 className="text-2xl font-semibold tracking-tight text-slate-950 md:text-[28px]">Edit {quotation.number}</h1>
      <QuotationEditor quotation={quotation} lead={lead} company={company} canEditCompany={hasFullAccess} saveLabel="Save changes"
        onCancel={() => setEditing(false)}
        onSave={async (payload) => { const updated = await updateQuotation(quotation.id, payload); setQuotation(updated); setEditing(false); toast.show("Quotation updated"); }}/>
    </div>;
  }

  const items = quotation.items ?? [];
  const isDraft = quotation.status === "DRAFT";
  const expired = isExpired(quotation);
  const taxRows = quotation.interState
    ? [["IGST", items.reduce((s, i) => s + Number(i.igst || 0), 0)]]
    : [["CGST", items.reduce((s, i) => s + Number(i.cgst || 0), 0)], ["SGST", items.reduce((s, i) => s + Number(i.sgst || 0), 0)]];

  return <div className="space-y-5">
    <PageTitle title={`${quotation.number} · ${quotation.clientName}`}/>
    {backLink}

    <Card className="px-5 py-4 md:px-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 sm:flex"><Icon name="quote" size={26}/></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h1 className="truncate text-xl font-semibold tracking-tight text-slate-950 md:text-2xl">{quotation.number}</h1><Chip className={QUOTATION_STATUS_TONES[quotation.status]}>{QUOTATION_STATUS_LABELS[quotation.status]}</Chip>{expired && <Chip className="border-amber-200 bg-amber-50 text-amber-700"><Icon name="clock" size={12} className="mr-1"/>Expired</Chip>}</div>
            <p className="mt-0.5 truncate text-sm text-slate-500">{quotation.clientName} · {formatDate(quotation.quotationDate)} · valid till {formatDate(quotation.validUntil)}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{formatInr(quotation.grandTotal)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" icon="send" onClick={() => setSendOpen(true)}>{quotation.sentAt ? "Send again" : "Send via LeadFlow"}</Button>
          <Button variant="secondary" size="sm" icon="download" onClick={download} disabled={busy === "download"}>{busy === "download" ? "Preparing…" : "Download PDF"}</Button>
          {isDraft && <Button variant="secondary" size="sm" icon="edit" onClick={() => setEditing(true)}>Edit</Button>}
          <Button variant="secondary" size="sm" icon="copy" onClick={duplicate} disabled={busy === "duplicate"}>{isDraft ? "Duplicate" : "Revise"}</Button>
          {isDraft && <Button variant="danger-soft" size="sm" icon="trash" onClick={() => setDeleteOpen(true)}>Delete</Button>}
        </div>
      </div>
    </Card>

    {error && <Alert>{error}</Alert>}

    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <Card className="hidden overflow-hidden lg:block">
          <CardHeader title="Preview" description="Exactly what the client receives."/>
          <div className="bg-slate-100 p-3">{pdfUrl ? <iframe title={`Quotation ${quotation.number} PDF`} src={`${pdfUrl}#view=FitH&toolbar=0`} className="h-[820px] w-full rounded-lg border border-slate-200 bg-white"/> : <div className="flex h-[400px] items-center justify-center text-sm text-slate-400">Preparing preview…</div>}</div>
        </Card>

        <Card className="lg:hidden">
          <CardHeader title={`Items (${items.length})`}/>
          <ul className="divide-y divide-slate-100">{items.map((item, i) => <li key={i} className="px-5 py-4">
            <div className="flex items-start justify-between gap-3"><p className="font-medium text-slate-800">{i + 1}. {item.name}</p><p className="shrink-0 font-semibold tabular-nums text-slate-900">{formatInr(item.total)}</p></div>
            <p className="mt-1 text-xs text-slate-500">{item.quantity} × {formatInr(item.rate)} · GST {item.gstRate}%{item.hsn ? ` · HSN ${item.hsn}` : ""}</p>
            {item.description && <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-500">{item.description}</p>}
          </li>)}</ul>
        </Card>
      </div>

      <aside className="space-y-5 xl:sticky xl:top-[92px] xl:self-start">
        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900">Amount</h2>
          <dl className="mt-3 space-y-2 text-sm tabular-nums">
            <div className="flex justify-between"><dt className="text-slate-500">Sub total</dt><dd className="font-medium text-slate-800">{formatInr(quotation.subtotal)}</dd></div>
            {taxRows.map(([label, value]) => <div key={label} className="flex justify-between"><dt className="text-slate-500">{label}</dt><dd className="font-medium text-slate-800">{formatInr(value)}</dd></div>)}
            <div className="mt-2 flex items-center justify-between rounded-xl bg-blue-600 px-4 py-3 text-white"><dt className="font-semibold">Grand total</dt><dd className="text-lg font-semibold">{formatInr(quotation.grandTotal)}</dd></div>
          </dl>
          <p className="mt-3 text-xs leading-5 text-slate-500">{amountInWords(quotation.grandTotal)}</p>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900">Client response</h2>
          {isDraft ? <>
            <p className="mt-1 text-sm text-slate-500">Still a draft. Send it from LeadFlow, or mark it as sent if you shared it another way.</p>
            <Button size="sm" variant="secondary" className="mt-3 w-full" icon="check" onClick={() => setStatus("SENT")} disabled={!!busy}>Mark as sent</Button>
          </> : <>
            <p className="mt-1 text-sm text-slate-500">{quotation.status === "SENT" ? "Waiting for the client. Record their answer:" : `Recorded as ${QUOTATION_STATUS_LABELS[quotation.status].toLowerCase()}. Change it if needed:`}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="sm" variant={quotation.status === "ACCEPTED" ? "success" : "secondary"} icon="check" onClick={() => setStatus("ACCEPTED")} disabled={!!busy || quotation.status === "ACCEPTED"}>Accepted</Button>
              <Button size="sm" variant={quotation.status === "REJECTED" ? "danger" : "secondary"} icon="close" onClick={() => setStatus("REJECTED")} disabled={!!busy || quotation.status === "REJECTED"}>Rejected</Button>
            </div>
          </>}
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900">Details</h2>
          <dl className="mt-3 space-y-2.5 text-sm">
            {[
              ["Place of supply", `${quotation.placeOfSupply}${quotation.placeOfSupplyCode ? ` (${quotation.placeOfSupplyCode})` : ""}`],
              ["Tax", quotation.interState ? "Inter-state (IGST)" : "Intra-state (CGST + SGST)"],
              ["Created by", quotation.createdBy?.name ?? "—"],
              ["Created", formatDateTime(quotation.createdAt)],
              ["Last sent", quotation.sentAt ? formatDateTime(quotation.sentAt) : "Not sent yet"],
            ].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-slate-500">{label}</dt><dd className={cx("text-right font-medium text-slate-800")}>{value}</dd></div>)}
          </dl>
          {!isDraft && <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">Sent quotations are locked. Use <b className="font-semibold">Revise</b> to make a changed copy with a new number.</p>}
        </Card>
      </aside>
    </div>

    {sendOpen && <SendQuotationModal quotation={quotation} lead={lead} company={company} senderName={user?.name} onSend={send} onClose={() => setSendOpen(false)}/>}
    {deleteOpen && <Modal title="Delete draft?" description={`${quotation.number} will be removed. This cannot be undone.`} onClose={() => setDeleteOpen(false)}>
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="danger" icon="trash" onClick={remove} disabled={busy === "delete"}>{busy === "delete" ? "Deleting…" : "Delete draft"}</Button></div>
    </Modal>}
  </div>;
}
