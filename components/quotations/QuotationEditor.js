"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icons";
import { Alert, Button, Card, CardHeader, Field, cx, inputClass, selectClass, textareaClass } from "@/components/ui";
import { GST_RATES, GST_STATES, amountInWords, computeTotals, emptyItem, findState, formatInr, isInterState, toDateInput } from "@/lib/quotation";

const addDays = (dateValue, days) => {
  const [y, m, d] = dateValue.split("-").map(Number);
  return toDateInput(new Date(y, m - 1, d + days));
};

// Starting values: an existing quotation, or a new one filled from the lead
// and the company defaults.
function initialForm({ quotation, lead, company }) {
  if (quotation) {
    return {
      quotationDate: toDateInput(quotation.quotationDate),
      validUntil: toDateInput(quotation.validUntil),
      clientName: quotation.clientName ?? "",
      clientAddress: quotation.clientAddress ?? "",
      clientGstin: quotation.clientGstin ?? "",
      countryOfSupply: quotation.countryOfSupply ?? "India",
      placeOfSupplyCode: quotation.placeOfSupplyCode ?? "",
      placeOfSupply: quotation.placeOfSupply ?? "",
      items: (quotation.items ?? []).map((item) => ({ ...emptyItem(), name: item.name ?? "", hsn: item.hsn ?? "", description: item.description ?? "", quantity: String(item.quantity ?? 1), rate: String(item.rate ?? ""), gstRate: String(item.gstRate ?? 18) })),
      notes: quotation.notes ?? "",
      terms: quotation.terms ?? "",
    };
  }
  const today = toDateInput(new Date());
  const state = findState(lead?.state);
  const addressLines = [lead?.company && lead?.fullName ? `Kind attention: ${lead.fullName}` : "", lead?.city, lead?.state, "India"].filter(Boolean);
  return {
    quotationDate: today,
    validUntil: addDays(today, company?.validityDays || 15),
    clientName: lead?.company || lead?.fullName || "",
    clientAddress: addressLines.join(",\n"),
    clientGstin: "",
    countryOfSupply: "India",
    placeOfSupplyCode: state?.code ?? "",
    placeOfSupply: state?.name ?? lead?.state ?? "",
    items: [{ ...emptyItem(), name: lead?.product ?? "", description: lead?.productDescription ?? "", quantity: String(lead?.quantity || 1) }],
    notes: "",
    terms: company?.defaultTerms ?? "",
  };
}

export default function QuotationEditor({ quotation, lead, company, canEditCompany, onSave, onCancel, saveLabel = "Save draft" }) {
  const [form, setForm] = useState(() => initialForm({ quotation, lead, company }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showErrors, setShowErrors] = useState(false);

  // Warn before leaving the page with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const interState = isInterState(company?.stateCode, form.placeOfSupplyCode);
  const totals = useMemo(() => computeTotals(form.items, interState), [form.items, interState]);
  const companyState = GST_STATES.find((s) => s.code === company?.stateCode);

  const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setDirty(true); };
  const setItem = (index, key, value) => { setForm((f) => ({ ...f, items: f.items.map((item, i) => (i === index ? { ...item, [key]: value } : item)) })); setDirty(true); };
  const addItem = () => { setForm((f) => ({ ...f, items: [...f.items, emptyItem()] })); setDirty(true); };
  const removeItem = (index) => { setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== index) })); setDirty(true); };
  const moveItem = (index, delta) => {
    setForm((f) => {
      const items = [...f.items];
      const target = index + delta;
      if (target < 0 || target >= items.length) return f;
      [items[index], items[target]] = [items[target], items[index]];
      return { ...f, items };
    });
    setDirty(true);
  };
  const choosePlace = (code) => {
    const state = GST_STATES.find((s) => s.code === code);
    setForm((f) => ({ ...f, placeOfSupplyCode: code, placeOfSupply: state?.name ?? f.placeOfSupply }));
    setDirty(true);
  };

  const itemErrors = form.items.map((item) => ({
    name: !item.name.trim(),
    quantity: !(Number(item.quantity) > 0),
    rate: item.rate === "" || !(Number(item.rate) >= 0),
  }));
  const invalid = !form.clientName.trim() || !form.placeOfSupply.trim() || !form.items.length || itemErrors.some((e) => e.name || e.quantity || e.rate) || form.validUntil < form.quotationDate;

  async function submit(event) {
    event.preventDefault();
    setShowErrors(true);
    if (invalid) { setError("Please fill in the highlighted fields."); return; }
    setSaving(true); setError("");
    try {
      await onSave({
        quotationDate: form.quotationDate,
        validUntil: form.validUntil,
        clientName: form.clientName.trim(),
        clientAddress: form.clientAddress.trim(),
        clientGstin: form.clientGstin.trim(),
        countryOfSupply: form.countryOfSupply.trim() || "India",
        placeOfSupply: form.placeOfSupply.trim(),
        placeOfSupplyCode: form.placeOfSupplyCode || undefined,
        items: form.items.map((item) => ({ name: item.name.trim(), hsn: item.hsn.trim(), description: item.description.trim(), quantity: Number(item.quantity), rate: Number(item.rate), gstRate: Number(item.gstRate) })),
        notes: form.notes.trim(),
        terms: form.terms.trim(),
      });
      setDirty(false);
    } catch (err) {
      setError(err.message || "Could not save the quotation");
    } finally {
      setSaving(false);
    }
  }

  const bad = (flag) => showErrors && flag ? "border-red-300 focus:border-red-400 focus:ring-red-100" : "";

  return <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div className="min-w-0 space-y-5">
      {!company?.name && <Alert tone="info">Company details (name, GSTIN, address) are not set yet, so the &quot;Quotation From&quot; box will be empty. {canEditCompany ? <Link href="/settings#company" className="font-semibold underline">Add them in Settings</Link> : "Ask an admin to add them in Settings."}</Alert>}

      <Card>
        <CardHeader title="Quotation details"/>
        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2 md:px-6">
          <Field label="Quotation date" htmlFor="q-date" required><input id="q-date" type="date" value={form.quotationDate} onChange={(e) => set("quotationDate", e.target.value)} className={inputClass}/></Field>
          <Field label="Valid till" htmlFor="q-valid" required hint={showErrors && form.validUntil < form.quotationDate ? "Must be on or after the quotation date" : undefined}>
            <input id="q-valid" type="date" value={form.validUntil} min={form.quotationDate} onChange={(e) => set("validUntil", e.target.value)} className={cx(inputClass, bad(form.validUntil < form.quotationDate))}/>
            <div className="mt-2 flex flex-wrap gap-1.5">{[7, 15, 30].map((days) => <button key={days} type="button" onClick={() => set("validUntil", addDays(form.quotationDate, days))} className={cx("rounded-full border px-2.5 py-0.5 text-xs font-medium transition", form.validUntil === addDays(form.quotationDate, days) ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-600 hover:bg-slate-50")}>{days} days</button>)}</div>
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title="Quotation for" description="Pre-filled from the lead. Change anything that should read differently on the quotation."/>
        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2 md:px-6">
          <Field label="Client / company name" htmlFor="q-client" required className="sm:col-span-2"><input id="q-client" value={form.clientName} onChange={(e) => set("clientName", e.target.value)} className={cx(inputClass, bad(!form.clientName.trim()))}/></Field>
          <Field label="Address" htmlFor="q-address" className="sm:col-span-2"><textarea id="q-address" rows={4} value={form.clientAddress} onChange={(e) => set("clientAddress", e.target.value)} className={textareaClass}/></Field>
          <Field label="Client GSTIN" htmlFor="q-gstin" hint="Optional"><input id="q-gstin" value={form.clientGstin} maxLength={20} onChange={(e) => set("clientGstin", e.target.value.toUpperCase())} className={inputClass} placeholder="e.g. 06ABCDE1234F1Z5"/></Field>
          <Field label="Place of supply" htmlFor="q-place" required hint={companyState ? (interState ? `Different state from ${companyState.name}: IGST applies` : `Same state as ${companyState.name}: CGST + SGST apply`) : "Decides CGST + SGST or IGST"}>
            <select id="q-place" value={form.placeOfSupplyCode} onChange={(e) => choosePlace(e.target.value)} className={cx(selectClass, bad(!form.placeOfSupply.trim()))}><option value="">Select state</option>{GST_STATES.map((s) => <option key={s.code} value={s.code}>{s.name} ({s.code})</option>)}</select>
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title="Items" description="Rates are per unit, before GST." actions={<Button size="sm" variant="secondary" icon="plus" onClick={addItem}>Add item</Button>}/>
        <ol className="divide-y divide-slate-100">
          {form.items.map((item, index) => { const row = totals.rows[index]; const errs = itemErrors[index]; return <li key={item.key} className="px-5 py-5 md:px-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-800"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-xs text-blue-700">{index + 1}</span>Item</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => moveItem(index, -1)} disabled={index === 0} aria-label={`Move item ${index + 1} up`} className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"><Icon name="sortUp" size={14}/></button>
                <button type="button" onClick={() => moveItem(index, 1)} disabled={index === form.items.length - 1} aria-label={`Move item ${index + 1} down`} className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"><Icon name="sortDown" size={14}/></button>
                {form.items.length > 1 && <button type="button" onClick={() => removeItem(index)} aria-label={`Remove item ${index + 1}`} className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"><Icon name="trash" size={14}/></button>}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-6">
              <Field label="Item name" htmlFor={`qi-name-${item.key}`} required className="sm:col-span-4"><input id={`qi-name-${item.key}`} value={item.name} onChange={(e) => setItem(index, "name", e.target.value)} placeholder='e.g. Apple iMac 24"' className={cx(inputClass, bad(errs.name))}/></Field>
              <Field label="HSN / SAC" htmlFor={`qi-hsn-${item.key}`} className="sm:col-span-2"><input id={`qi-hsn-${item.key}`} value={item.hsn} maxLength={20} onChange={(e) => setItem(index, "hsn", e.target.value)} className={inputClass} placeholder="Optional"/></Field>
              <Field label="Quantity" htmlFor={`qi-qty-${item.key}`} required className="sm:col-span-1"><input id={`qi-qty-${item.key}`} type="number" inputMode="decimal" min="0" step="any" value={item.quantity} onChange={(e) => setItem(index, "quantity", e.target.value)} className={cx(inputClass, bad(errs.quantity))}/></Field>
              <Field label="Rate (₹)" htmlFor={`qi-rate-${item.key}`} required className="sm:col-span-2"><input id={`qi-rate-${item.key}`} type="number" inputMode="decimal" min="0" step="0.01" value={item.rate} onChange={(e) => setItem(index, "rate", e.target.value)} placeholder="0.00" className={cx(inputClass, bad(errs.rate))}/></Field>
              <Field label="GST" htmlFor={`qi-gst-${item.key}`} className="sm:col-span-1"><select id={`qi-gst-${item.key}`} value={item.gstRate} onChange={(e) => setItem(index, "gstRate", e.target.value)} className={selectClass}>{(GST_RATES.includes(Number(item.gstRate)) ? GST_RATES : [...GST_RATES, Number(item.gstRate)]).map((r) => <option key={r} value={String(r)}>{r}%</option>)}</select></Field>
              <div className="sm:col-span-2"><p className="mb-1.5 text-sm font-medium text-slate-700">Line total</p><p className="flex h-10 items-center justify-end rounded-lg bg-slate-50 px-3 text-sm font-semibold tabular-nums text-slate-900">{formatInr(row?.total)}</p></div>
              <Field label="Description" htmlFor={`qi-desc-${item.key}`} hint="One point per line. Start a line with - to show it as a bullet." className="sm:col-span-6"><textarea id={`qi-desc-${item.key}`} rows={3} value={item.description} onChange={(e) => setItem(index, "description", e.target.value)} className={textareaClass} placeholder={"e.g. 8-core CPU, 8-core GPU\n24GB unified memory\n512GB SSD storage"}/></Field>
            </div>
            <p className="mt-2 text-right text-xs tabular-nums text-slate-500">Amount {formatInr(row?.amount)} · {interState ? `IGST ${formatInr(row?.igst)}` : `CGST ${formatInr(row?.cgst)} · SGST ${formatInr(row?.sgst)}`}</p>
          </li>; })}
        </ol>
        <div className="border-t border-slate-100 px-5 py-3 md:px-6"><Button size="sm" variant="ghost" icon="plus" onClick={addItem}>Add another item</Button></div>
      </Card>

      <Card>
        <CardHeader title="Notes & terms"/>
        <div className="grid gap-4 px-5 py-4 md:px-6">
          <Field label="Notes" htmlFor="q-notes" hint="Optional. Shown above the terms."><textarea id="q-notes" rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} className={textareaClass} placeholder="e.g. Prices include delivery within Delhi NCR."/></Field>
          <Field label="Terms & conditions" htmlFor="q-terms"><textarea id="q-terms" rows={5} value={form.terms} onChange={(e) => set("terms", e.target.value)} className={textareaClass} placeholder={"1. Payment: 50% advance, balance on delivery.\n2. Delivery within 2 weeks of PO."}/></Field>
        </div>
      </Card>
    </div>

    <aside className="xl:sticky xl:top-[92px] xl:self-start">
      <Card className="p-5">
        <h2 className="text-base font-semibold text-slate-900">Summary</h2>
        <dl className="mt-4 space-y-2 text-sm tabular-nums">
          <div className="flex justify-between"><dt className="text-slate-500">Sub total</dt><dd className="font-medium text-slate-800">{formatInr(totals.subtotal)}</dd></div>
          {interState ? <div className="flex justify-between"><dt className="text-slate-500">IGST</dt><dd className="font-medium text-slate-800">{formatInr(totals.igst)}</dd></div> : <>
            <div className="flex justify-between"><dt className="text-slate-500">CGST</dt><dd className="font-medium text-slate-800">{formatInr(totals.cgst)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">SGST</dt><dd className="font-medium text-slate-800">{formatInr(totals.sgst)}</dd></div>
          </>}
          <div className="mt-3 flex items-center justify-between rounded-xl bg-blue-600 px-4 py-3 text-white"><dt className="font-semibold">Grand total</dt><dd className="text-lg font-semibold">{formatInr(totals.grandTotal)}</dd></div>
        </dl>
        <p className="mt-3 text-xs leading-5 text-slate-500">{amountInWords(totals.grandTotal)}</p>
        <p className="mt-3 text-xs text-slate-400">{form.items.length} {form.items.length === 1 ? "item" : "items"} · {interState ? "Inter-state (IGST)" : "Intra-state (CGST + SGST)"}</p>
        {error && <Alert className="mt-4">{error}</Alert>}
        <div className="mt-5 flex flex-col gap-2">
          <Button type="submit" variant="primary" icon="check" disabled={saving}>{saving ? "Saving…" : saveLabel}</Button>
          <Button variant="secondary" onClick={() => { if (!dirty || window.confirm("Discard your unsaved changes?")) onCancel(); }} disabled={saving}>Cancel</Button>
        </div>
      </Card>
    </aside>
  </form>;
}
