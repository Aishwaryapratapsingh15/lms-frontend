"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { changePassword, logoutAll } from "@/lib/api/auth";
import { getCompanyProfile, getEmailSettings, updateCompanyProfile, updateEmailSettings } from "@/lib/api/settings";
import { GST_STATES } from "@/lib/quotation";
import { ROLES } from "@/lib/constants";
import Icon from "@/components/Icons";
import { Alert, Button, Card, CardHeader, Field, PageHeader, inputClass, selectClass, textareaClass } from "@/components/ui";
import { PasswordInput } from "@/components/Interactive";

const parseEmails = (value) =>
  value.split(",").map((email) => email.trim()).filter(Boolean);

function EmailSettingsSection() {
  const [ccEmails, setCcEmails] = useState("");
  const [bccEmails, setBccEmails] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const data = await getEmailSettings();
      setCcEmails((data.ccEmails ?? []).join(", "));
      setBccEmails((data.bccEmails ?? []).join(", "));
    } catch (err) { setError(err.message || "Failed to load email settings"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function submit(e) {
    e.preventDefault();
    setError(""); setMessage(""); setSaving(true);
    try {
      await updateEmailSettings({ ccEmails: parseEmails(ccEmails), bccEmails: parseEmails(bccEmails) });
      setMessage("Saved.");
    } catch (err) { setError(err.message || "Could not save email settings"); }
    finally { setSaving(false); }
  }

  const input = inputClass;

  return <Card>
    <CardHeader title={<span className="flex items-center gap-2"><Icon name="mail" size={17} className="text-slate-400"/>Email CC/BCC defaults</span>} description="Added automatically to every email a salesperson sends to a lead, on top of anything they add themselves."/>
    {loading ? <div className="space-y-3 p-5 md:p-6" role="status" aria-label="Loading…"><div className="h-10 animate-pulse rounded-lg bg-slate-100"/><div className="h-10 animate-pulse rounded-lg bg-slate-100"/></div> : <form onSubmit={submit} className="space-y-4 p-5 md:p-6">
      <Field label="CC" htmlFor="cc-emails" hint="Separate several addresses with commas."><input id="cc-emails" className={input} value={ccEmails} onChange={(e) => setCcEmails(e.target.value)} placeholder="manager@company.com" /></Field>
      <Field label="BCC" htmlFor="bcc-emails" hint="Separate several addresses with commas."><input id="bcc-emails" className={input} value={bccEmails} onChange={(e) => setBccEmails(e.target.value)} placeholder="oversight@company.com" /></Field>
      {error && <Alert>{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}
      <Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
    </form>}
  </Card>;
}

const COMPANY_FIELDS = ["name", "address", "gstin", "pan", "email", "phone", "stateCode", "quotationPrefix", "validityDays", "defaultTerms", "bankDetails"];

// Seller details printed on every quotation ("Quotation From"), plus
// quotation defaults. Admins only.
function CompanySection() {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    getCompanyProfile()
      .then((data) => setForm(Object.fromEntries(COMPANY_FIELDS.map((key) => [key, data[key] == null ? "" : String(data[key])]))))
      .catch((err) => setError(err.message || "Failed to load company details"));
  }, []);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError(""); setMessage(""); setSaving(true);
    const state = GST_STATES.find((s) => s.code === form.stateCode);
    try {
      await updateCompanyProfile({
        name: form.name.trim(), address: form.address.trim(), gstin: form.gstin.trim().toUpperCase(), pan: form.pan.trim().toUpperCase(),
        email: form.email.trim(), phone: form.phone.trim(), stateCode: form.stateCode, state: state?.name ?? "",
        quotationPrefix: form.quotationPrefix.trim() || "EICE", validityDays: Number(form.validityDays) || 15,
        defaultTerms: form.defaultTerms.trim(), bankDetails: form.bankDetails.trim(),
      });
      setMessage("Saved. New quotations and PDFs will use these details.");
    } catch (err) { setError(err.message || "Could not save company details"); }
    finally { setSaving(false); }
  }

  return <Card id="company" className="scroll-mt-24">
    <CardHeader title={<span className="flex items-center gap-2"><Icon name="quote" size={17} className="text-slate-400"/>Company details for quotations</span>} description="Printed in the “Quotation From” box of every quotation PDF."/>
    {!form ? (error ? <div className="p-5 md:p-6"><Alert>{error}</Alert></div> : <div className="space-y-3 p-5 md:p-6" role="status" aria-label="Loading…"><div className="h-10 animate-pulse rounded-lg bg-slate-100"/><div className="h-24 animate-pulse rounded-lg bg-slate-100"/></div>) : <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-2 md:p-6">
      <Field label="Registered company name" htmlFor="co-name" className="sm:col-span-2"><input id="co-name" className={inputClass} value={form.name} onChange={set("name")} placeholder="EICE Technology Pvt Ltd"/></Field>
      <Field label="Address" htmlFor="co-address" className="sm:col-span-2"><textarea id="co-address" rows={3} className={textareaClass} value={form.address} onChange={set("address")} placeholder={"Office address\nCity, State, PIN"}/></Field>
      <Field label="GSTIN" htmlFor="co-gstin"><input id="co-gstin" className={inputClass} value={form.gstin} maxLength={20} onChange={set("gstin")}/></Field>
      <Field label="PAN" htmlFor="co-pan"><input id="co-pan" className={inputClass} value={form.pan} maxLength={20} onChange={set("pan")}/></Field>
      <Field label="Sales email" htmlFor="co-email"><input id="co-email" type="email" className={inputClass} value={form.email} onChange={set("email")}/></Field>
      <Field label="Phone" htmlFor="co-phone"><input id="co-phone" className={inputClass} value={form.phone} onChange={set("phone")}/></Field>
      <Field label="Registered state (GST)" htmlFor="co-state" hint="Clients in the same state get CGST + SGST, others IGST."><select id="co-state" className={selectClass} value={form.stateCode} onChange={set("stateCode")}><option value="">Select state</option>{GST_STATES.map((s) => <option key={s.code} value={s.code}>{s.name} ({s.code})</option>)}</select></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Number prefix" htmlFor="co-prefix" hint={`e.g. ${(form.quotationPrefix || "EICE").toUpperCase()}/SP/0001`}><input id="co-prefix" className={inputClass} value={form.quotationPrefix} maxLength={12} onChange={set("quotationPrefix")}/></Field>
        <Field label="Valid for (days)" htmlFor="co-validity"><input id="co-validity" type="number" min={1} max={365} className={inputClass} value={form.validityDays} onChange={set("validityDays")}/></Field>
      </div>
      <Field label="Default terms & conditions" htmlFor="co-terms" hint="Pre-filled on new quotations; can be changed per quotation." className="sm:col-span-2"><textarea id="co-terms" rows={5} className={textareaClass} value={form.defaultTerms} onChange={set("defaultTerms")}/></Field>
      <Field label="Bank details" htmlFor="co-bank" hint="Printed at the end of every quotation. Leave empty to hide." className="sm:col-span-2"><textarea id="co-bank" rows={3} className={textareaClass} value={form.bankDetails} onChange={set("bankDetails")} placeholder={"Bank: …\nA/C No: …\nIFSC: …"}/></Field>
      {error && <Alert className="sm:col-span-2">{error}</Alert>}
      {message && <Alert tone="success" className="sm:col-span-2">{message}</Alert>}
      <div className="sm:col-span-2"><Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving…" : "Save company details"}</Button></div>
    </form>}
  </Card>;
}

export default function SettingsPage() {
  const router = useRouter();
  const { user, hasFullAccess } = useAuth();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e) { e.preventDefault(); setError(""); setMessage(""); if (form.newPassword.length < 12) return setError("New password must be at least 12 characters."); if (form.newPassword !== form.confirm) return setError("New passwords do not match."); setBusy(true); try { await changePassword(form.currentPassword, form.newPassword); setMessage("Password changed. Please sign in again."); window.dispatchEvent(new Event("lms:unauthorized")); setTimeout(() => router.replace("/login"), 800); } catch (err) { setError(err.message || "Could not change password"); } finally { setBusy(false); } }
  async function endAllSessions() { setBusy(true); setError(""); try { await logoutAll(); window.dispatchEvent(new Event("lms:unauthorized")); router.replace("/login"); } catch (err) { setError(err.message || "Could not sign out all devices"); setBusy(false); } }
  const input = inputClass;
  const lengthOk = form.newPassword.length >= 12;
  const matchOk = form.confirm.length > 0 && form.newPassword === form.confirm;
  return <div className="max-w-2xl space-y-5">
    <PageHeader title="Security settings" description="Manage your password and active sessions."/>
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><Icon name="key" size={17} className="text-slate-400"/>Change password</span>} description="You'll be signed out and asked to sign in again with the new password."/>
      <form onSubmit={submit} className="space-y-4 p-5 md:p-6">
        <Field label="Current password" htmlFor="pw-current"><PasswordInput id="pw-current" autoComplete="current-password" required value={form.currentPassword} onChange={(e) => setForm({...form,currentPassword:e.target.value})} className={input}/></Field>
        <Field label="New password" htmlFor="pw-new"><PasswordInput id="pw-new" autoComplete="new-password" required minLength={12} value={form.newPassword} onChange={(e) => setForm({...form,newPassword:e.target.value})} className={input}/></Field>
        <Field label="Confirm new password" htmlFor="pw-confirm"><PasswordInput id="pw-confirm" autoComplete="new-password" required minLength={12} value={form.confirm} onChange={(e) => setForm({...form,confirm:e.target.value})} className={input}/></Field>
        <ul className="space-y-1 text-sm" aria-live="polite">
          <li className={`flex items-center gap-2 ${lengthOk ? "text-emerald-700" : "text-slate-500"}`}><Icon name={lengthOk ? "check" : "dots"} size={14}/>At least 12 characters</li>
          <li className={`flex items-center gap-2 ${matchOk ? "text-emerald-700" : "text-slate-500"}`}><Icon name={matchOk ? "check" : "dots"} size={14}/>Both new passwords match</li>
        </ul>
        {error && <Alert>{error}</Alert>}
        {message && <Alert tone="success">{message}</Alert>}
        <Button type="submit" variant="primary" disabled={busy}>Update password</Button>
      </form>
    </Card>
    <Card className="border-red-200">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between md:p-6"><div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"><Icon name="logout" size={18}/></span><div><h2 className="text-base font-semibold text-slate-900">Sign out everywhere</h2><p className="mt-0.5 text-sm text-slate-500">Revoke refresh tokens on every device, including this one.</p></div></div><Button variant="danger-soft" disabled={busy} onClick={endAllSessions}>Logout all devices</Button></div>
    </Card>
    {user?.role === ROLES.SUPER_ADMIN && <EmailSettingsSection />}
    {hasFullAccess && <CompanySection />}
  </div>;
}
