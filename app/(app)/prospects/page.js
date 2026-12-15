"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { listLeads, unmarkProspect } from "@/lib/api/leads";
import { listUsers } from "@/lib/api/users";
import { LEAD_STATUSES, LEAD_STATUS_LABELS, LEAD_TYPES, ROLES } from "@/lib/constants";
import StatusBadge from "@/components/StatusBadge";
import Icon from "@/components/Icons";
import { ListSkeleton, EmptyState } from "@/components/StateViews";
import { useToast } from "@/components/Toast";
import { Alert, Avatar, Button, Card, Chip, PageHeader, buttonClass, selectSmClass } from "@/components/ui";
import { formatDateTime } from "@/lib/format";

const INPUT = selectSmClass;
const INITIAL_FILTERS = { status: "", leadType: "", assignedToId: "" };
const formatCreatedAt = (createdAt) => formatDateTime(createdAt);
const monthRange = (value) => {
  if (!value) return { prospectedFrom: "", prospectedTo: "" };
  const [year, month] = value.split("-").map(Number);
  const from = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const to = new Date(year, month, 0, 23, 59, 59, 999);
  return { prospectedFrom: from.toISOString(), prospectedTo: to.toISOString() };
};

export default function ProspectsPage() {
  const { hasFullAccess } = useAuth();
  const [leads, setLeads] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [salesUsers, setSalesUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [month, setMonth] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const toast = useToast();

  useEffect(() => { const timer = setTimeout(() => { setDebouncedSearch(search.trim()); setPage(1); }, 350); return () => clearTimeout(timer); }, [search]);
  useEffect(() => { if (hasFullAccess) listUsers().then((rows) => setSalesUsers(rows.filter((u) => u.role === ROLES.SALES || u.role === ROLES.ADMIN))).catch(() => {}); }, [hasFullAccess]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await listLeads({ page, limit: 20, search: debouncedSearch, ...filters, ...monthRange(month), prospect: "only" });
      const rows = Array.isArray(result) ? result : result.data ?? [];
      setLeads([...rows].sort((a, b) => new Date(b.prospectedAt ?? b.createdAt).getTime() - new Date(a.prospectedAt ?? a.createdAt).getTime()));
      setMeta(Array.isArray(result) ? { page: 1, limit: result.length, total: result.length, pages: result.length ? 1 : 0 } : result.meta ?? { page, limit: 20, total: 0, pages: 0 });
    } catch (err) { setError(err.status === 403 ? "You do not have permission to view these leads." : err.message || "Failed to load prospects"); }
    finally { setLoading(false); }
  }, [page, debouncedSearch, filters, month]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  useEffect(() => {
    window.addEventListener("lms:data-invalidated", load);
    return () => window.removeEventListener("lms:data-invalidated", load);
  }, [load]);
  function changeFilter(key, value) { setFilters((prev) => ({ ...prev, [key]: value })); setPage(1); }
  async function handleUnprospect(lead) { try { await unmarkProspect(lead.id); await load(); toast.show("Moved back to Leads"); } catch (err) { setError(err.message || "Could not move this lead back to Leads"); } }

  const activeFilterCount = [filters.status, filters.leadType, filters.assignedToId, month].filter(Boolean).length;
  const typeChip = (lead) => <Chip className={lead.leadType === "INTERNAL" ? "border-violet-200 bg-violet-50 text-violet-700" : lead.leadType === "EXTERNAL" ? "border-cyan-200 bg-cyan-50 text-cyan-700" : ""}>{lead.leadType === "INTERNAL" ? "Internal" : lead.leadType === "EXTERNAL" ? "External" : "Unspecified"}</Chip>;

  return <div className="space-y-5">
    <PageHeader title="Prospects" description="Leads a salesperson has qualified as worth pursuing after a first call or meeting."/>

    <Card className="p-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1"><Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><label htmlFor="prospect-search" className="sr-only">Search prospects</label><input id="prospect-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, phone or company…" className={`${INPUT} w-full pl-9`}/></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex">
          <select aria-label="Status" value={filters.status} onChange={(e) => changeFilter("status", e.target.value)} className={INPUT}><option value="">All statuses</option>{LEAD_STATUSES.map((v) => <option key={v} value={v}>{LEAD_STATUS_LABELS[v] ?? v}</option>)}</select>
          <select aria-label="Lead type" value={filters.leadType} onChange={(e) => changeFilter("leadType", e.target.value)} className={INPUT}><option value="">All lead types</option>{LEAD_TYPES.map((v) => <option key={v} value={v}>{v === "INTERNAL" ? "Internal" : "External"}</option>)}</select>
          {hasFullAccess && <select aria-label="Salesperson" value={filters.assignedToId} onChange={(e) => changeFilter("assignedToId", e.target.value)} className={INPUT}><option value="">All salespeople</option>{salesUsers.map((u) => <option key={u.id} value={u.id}>{u.name ?? u.email}</option>)}</select>}
          <input type="month" aria-label="Moved to Prospect in month" title="Moved to Prospect in month" value={month} onChange={(e) => { setMonth(e.target.value); setPage(1); }} className={INPUT}/>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-1 pt-3 text-sm">
        <span className="text-slate-500"><b className="font-semibold text-slate-800">{meta.total}</b> {meta.total === 1 ? "prospect" : "prospects"}{activeFilterCount > 0 && <> · {activeFilterCount} {activeFilterCount === 1 ? "filter" : "filters"} applied</>}</span>
        {(activeFilterCount > 0 || search) && <button onClick={() => { setFilters(INITIAL_FILTERS); setMonth(""); setSearch(""); setPage(1); }} className={buttonClass({ variant: "link", className: "text-sm" })}>Clear filters</button>}
      </div>
    </Card>

    {error && <Alert>{error}</Alert>}
    {loading ? <ListSkeleton label="Loading prospects…"/> : leads.length === 0 ? <EmptyState icon="star" title="No prospects match these filters" hint="Leads you move to Prospect from a lead page will show up here."/> : <>
      <ul className="space-y-3 md:hidden">{leads.map((lead) => <li key={lead.id}><Card as="div" className="p-4">
        <Link href={`/leads/${lead.id}`} className="flex items-start gap-3"><Avatar name={lead.fullName} size="sm"/><div className="min-w-0 flex-1"><p className="truncate font-semibold text-slate-900">{lead.fullName}</p><p className="truncate text-sm text-slate-500">{lead.company || lead.email || "No email"}</p></div><StatusBadge status={lead.status}/></Link>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">{typeChip(lead)}<span className="inline-flex items-center gap-1 text-xs text-slate-500"><Icon name="star" size={12}/>{formatCreatedAt(lead.prospectedAt)}</span></div>
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">{hasFullAccess ? <span className="flex min-w-0 items-center gap-1.5 text-slate-500"><Icon name="users" size={14}/><span className="truncate">{lead.assignedTo?.name ?? lead.assignedTo?.email ?? "Unassigned"}</span></span> : <span/>}<button onClick={() => handleUnprospect(lead)} className={buttonClass({ variant: "link", className: "text-sm" })}>Move back to Leads</button></div>
      </Card></li>)}</ul>

      <Card className="hidden overflow-hidden md:block"><div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500"><tr><th scope="col" className="px-5 py-3">Lead</th><th scope="col" className="px-5 py-3">Company</th><th scope="col" className="px-5 py-3">Type</th><th scope="col" className="px-5 py-3">Status</th><th scope="col" className="px-5 py-3">Moved to Prospect</th>{hasFullAccess && <th scope="col" className="px-5 py-3">Assigned to</th>}<th scope="col" className="px-5 py-3 text-right"><span className="sr-only">Actions</span></th></tr></thead><tbody className="divide-y divide-slate-100">{leads.map((lead) => <tr key={lead.id} className="group transition-colors hover:bg-slate-50/80"><td className="px-5 py-3.5"><Link href={`/leads/${lead.id}`} className="flex items-center gap-3"><Avatar name={lead.fullName} size="sm"/><span className="min-w-0"><span className="block font-semibold text-slate-800 group-hover:text-blue-700">{lead.fullName}</span><span className="block text-xs text-slate-500">{lead.email || "No email"}</span></span></Link></td><td className="px-5 py-3.5 text-slate-600">{lead.company || <span className="text-slate-400">—</span>}</td><td className="px-5 py-3.5">{typeChip(lead)}</td><td className="px-5 py-3.5"><StatusBadge status={lead.status}/></td><td className="whitespace-nowrap px-5 py-3.5 text-slate-600"><time dateTime={lead.prospectedAt}>{formatCreatedAt(lead.prospectedAt)}</time></td>{hasFullAccess && <td className="px-5 py-3.5 text-slate-600">{lead.assignedTo?.name ?? lead.assignedTo?.email ?? <span className="text-slate-400">Unassigned</span>}</td>}<td className="px-5 py-3.5 text-right"><Button size="sm" variant="ghost" icon="leads" onClick={() => handleUnprospect(lead)}>Move back to Leads</Button></td></tr>)}</tbody></table></div></Card>
    </>}
    <nav aria-label="Pagination" className="flex items-center justify-between"><p className="text-sm text-slate-500">Page <b className="font-semibold text-slate-800">{meta.page || page}</b> of {Math.max(meta.pages || 0, 1)}</p><div className="flex gap-2"><Button size="sm" variant="secondary" icon="chevronLeft" disabled={page <= 1 || loading} onClick={() => setPage((v) => v - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= meta.pages || loading} onClick={() => setPage((v) => v + 1)}>Next<Icon name="chevronRight" size={14}/></Button></div></nav>
  </div>;
}
