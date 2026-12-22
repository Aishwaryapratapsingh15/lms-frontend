"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { getLead } from "@/lib/api/leads";
import { getCompanyProfile } from "@/lib/api/settings";
import { createQuotation } from "@/lib/api/quotations";
import QuotationEditor from "@/components/quotations/QuotationEditor";
import Icon from "@/components/Icons";
import { EmptyState } from "@/components/StateViews";
import { useToast } from "@/components/Toast";
import { ButtonLink, PageHeader } from "@/components/ui";

export default function NewQuotationPage() {
  const router = useRouter();
  const toast = useToast();
  const { hasFullAccess } = useAuth();
  // The (app) layout renders pages only in the browser, so reading the URL
  // directly is safe and avoids a Suspense boundary for useSearchParams.
  const [leadId] = useState(() => (typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("leadId") ?? ""));
  const [lead, setLead] = useState(null);
  const [company, setCompany] = useState(null);
  const [error, setError] = useState(leadId ? "" : "Open a lead and choose “New quotation” to start one.");

  useEffect(() => {
    if (!leadId) return;
    Promise.all([getLead(leadId), getCompanyProfile()])
      .then(([leadData, companyData]) => { setLead(leadData); setCompany(companyData); })
      .catch((err) => setError(err.status === 404 ? "This lead was not found or is not accessible to you." : err.message || "Could not load the lead"));
  }, [leadId]);

  if (error) return <EmptyState icon="quote" title="Can't start a quotation" hint={error} action={<ButtonLink href="/leads" variant="secondary" icon="arrowLeft">Back to leads</ButtonLink>}/>;
  if (!lead || !company) return <div className="space-y-5" role="status" aria-label="Loading…"><div className="h-5 w-40 animate-pulse rounded bg-slate-200/70"/><div className="h-16 w-72 animate-pulse rounded-xl bg-slate-200/60"/><div className="h-96 animate-pulse rounded-2xl bg-slate-200/60"/></div>;

  return <div className="space-y-5">
    <PageHeader title="New quotation" description={`For ${lead.fullName}${lead.company ? ` · ${lead.company}` : ""}`} breadcrumb={<Link href={`/leads/${lead.id}`} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"><Icon name="arrowLeft" size={16}/>{lead.fullName}</Link>}/>
    <QuotationEditor lead={lead} company={company} canEditCompany={hasFullAccess}
      onCancel={() => router.push(`/leads/${lead.id}`)}
      onSave={async (payload) => { const created = await createQuotation({ ...payload, leadId: lead.id }); toast.show(`Quotation ${created.number} saved`); router.replace(`/quotations/${created.id}`); }}/>
  </div>;
}
