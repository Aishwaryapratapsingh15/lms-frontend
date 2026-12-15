"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { archiveLead, createLead, listLeads, restoreLead } from "@/lib/api/leads";
import { listUsers } from "@/lib/api/users";
import { LEAD_SOURCES, LEAD_STATUSES, LEAD_STATUS_LABELS, LEAD_TYPES, ROLES, humanize } from "@/lib/constants";
import StatusBadge from "@/components/StatusBadge";
import Modal from "@/components/Modal";
import LeadForm from "@/components/forms/LeadForm";
import Icon from "@/components/Icons";
import { ListSkeleton, EmptyState } from "@/components/StateViews";
import { useToast } from "@/components/Toast";
import { Alert, Avatar, Button, Card, Chip, Field, PageHeader, buttonClass, selectSmClass } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { shouldIgnoreShortcut } from "@/lib/keyboard";

const INPUT = selectSmClass;
const INITIAL_FILTERS = { status: "", source: "", leadType: "", assignedToId: "", archived: "active", createdFrom: "", createdTo: "" };
const isArchived = (lead) => Boolean(lead.archivedAt ?? lead.isArchived ?? lead.archived);
const formatCreatedAt = (createdAt) => formatDateTime(createdAt);

// Sort options the API accepts. "" = the default order (newest first), which
// sends no sort params at all, exactly like before sorting existed.
const SORTS = {
  "": { label: "Newest first" },
  "createdAt:asc": { label: "Oldest first", sortBy: "createdAt", sortOrder: "asc" },
  "fullName:asc": { label: "Name A–Z", sortBy: "fullName", sortOrder: "asc" },
  "fullName:desc": { label: "Name Z–A", sortBy: "fullName", sortOrder: "desc" },
  "company:asc": { label: "Company A–Z", sortBy: "company", sortOrder: "asc" },
  "company:desc": { label: "Company Z–A", sortBy: "company", sortOrder: "desc" },
  "status:asc": { label: "Status (pipeline order)", sortBy: "status", sortOrder: "asc" },
  "status:desc": { label: "Status (reverse)", sortBy: "status", sortOrder: "desc" },
};
// Clicking a column header: first click sorts it, second click flips it.
function nextSort(current, column) {
  const [by, dir] = current ? current.split(":") : ["createdAt", "desc"];
  if (column === "createdAt") return by === "createdAt" && dir === "desc" ? "createdAt:asc" : "";
  return by === column && dir === "asc" ? `${column}:desc` : `${column}:asc`;
}

// Filters live in the URL (?status=WON&page=2) so a filtered list can be
// bookmarked, shared, or restored with the browser's back button.
const URL_KEYS = { q: "search", status: "status", source: "source", type: "leadType", assignee: "assignedToId", archived: "archived", from: "createdFrom", to: "createdTo", age: "age", month: "month", sort: "sort", page: "page" };
function readUrlState() {
  const params = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  const state = { filters: { ...INITIAL_FILTERS }, search: "", age: "", month: "", sort: "", page: 1 };
  for (const [param, key] of Object.entries(URL_KEYS)) {
    const value = params.get(param);
    if (!value) continue;
    if (key in INITIAL_FILTERS) state.filters[key] = value;
    else if (key === "page") state.page = Math.max(1, Number.parseInt(value, 10) || 1);
    else if (key === "sort") state.sort = Object.hasOwn(SORTS, value) ? value : "";
    else state[key] = value;
  }
  return state;
}
function writeUrlState(state) {
  const params = new URLSearchParams();
  const flat = { ...state.filters, search: state.search, age: state.age, month: state.month, sort: state.sort, page: state.page > 1 ? state.page : "" };
  if (flat.archived === "active") flat.archived = "";
  if (state.age || state.month) { flat.createdFrom = ""; flat.createdTo = ""; }
  for (const [param, key] of Object.entries(URL_KEYS)) if (flat[key]) params.set(param, flat[key]);
  const next = `${window.location.pathname}${params.size ? `?${params}` : ""}`;
  if (next !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, "", next);
}
const toDateInputValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const dayOffset = (days) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return toDateInputValue(date);
};
const ageRange = (age) => {
  if (age === "new") return { createdFrom: dayOffset(0), createdTo: dayOffset(0) };
  if (age === "3-days") return { createdFrom: dayOffset(3), createdTo: dayOffset(1) };
  if (age === "7-days") return { createdFrom: dayOffset(7), createdTo: dayOffset(4) };
  if (age === "old") return { createdFrom: "", createdTo: dayOffset(8) };
  return { createdFrom: "", createdTo: "" };
};
const monthRange = (value) => {
  if (!value) return { createdFrom: "", createdTo: "" };
  const [year, month] = value.split("-").map(Number);
  return { createdFrom: toDateInputValue(new Date(year, month - 1, 1)), createdTo: toDateInputValue(new Date(year, month, 0)) };
};
const dateBoundaryIso = (dateValue, endOfDay = false) => {
  if (!dateValue) return "";
  const [year, month, day] = dateValue.split("-").map(Number);
  const date = new Date(year, month - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);
  return date.toISOString();
};
const calendarDayIndex = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
const leadAge = (createdAt) => {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return null;
  const today = new Date();
  const days = Math.max(0, calendarDayIndex(today) - calendarDayIndex(created));
  if (days === 0) return { label: "New", className: "bg-emerald-50 text-emerald-700" };
  if (days <= 3) return { label: days === 1 ? "1 day" : `${days} days`, className: "bg-blue-50 text-blue-700" };
  if (days <= 7) return { label: `${days} days`, className: "bg-amber-50 text-amber-700" };
  return { label: `${days} days`, className: "bg-slate-100 text-slate-600" };
};

export default function LeadsPage() {
  const { hasFullAccess } = useAuth();
  const router = useRouter();
  const [initial] = useState(readUrlState);
  const [leads, setLeads] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [salesUsers, setSalesUsers] = useState([]);
  const [search, setSearch] = useState(initial.search);
  const [debouncedSearch, setDebouncedSearch] = useState(initial.search.trim());
  const lastSearch = useRef(initial.search.trim());
  const [filters, setFilters] = useState(() => initial.age || initial.month ? { ...initial.filters, ...(initial.age ? ageRange(initial.age) : monthRange(initial.month)) } : initial.filters);
  const [age, setAge] = useState(initial.age);
  const [month, setMonth] = useState(initial.month);
  const [sort, setSort] = useState(initial.sort);
  const [page, setPage] = useState(initial.page);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const toast = useToast();

  useEffect(() => { const timer = setTimeout(() => { const next = search.trim(); if (next === lastSearch.current) return; lastSearch.current = next; setDebouncedSearch(next); setPage(1); }, 350); return () => clearTimeout(timer); }, [search]);
  useEffect(() => { writeUrlState({ filters, search: debouncedSearch, age, month, sort, page }); }, [filters, debouncedSearch, age, month, sort, page]);
  useEffect(() => {
    function onKey(event) { if ((event.key === "n" || event.key === "N") && !shouldIgnoreShortcut(event)) { event.preventDefault(); setShowForm(true); } }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { if (hasFullAccess) listUsers().then((rows) => setSalesUsers(rows.filter((u) => u.role === ROLES.SALES || u.role === ROLES.ADMIN))).catch(() => {}); }, [hasFullAccess]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await listLeads({
        page,
        limit: 20,
        search: debouncedSearch,
        ...filters,
        createdFrom: dateBoundaryIso(filters.createdFrom),
        createdTo: dateBoundaryIso(filters.createdTo, true),
        sortBy: SORTS[sort]?.sortBy,
        sortOrder: SORTS[sort]?.sortOrder,
      });
      const rows = Array.isArray(result) ? result : result.data ?? [];
      setLeads(sort ? rows : [...rows].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setMeta(Array.isArray(result) ? { page: 1, limit: result.length, total: result.length, pages: result.length ? 1 : 0 } : result.meta ?? { page, limit: 20, total: 0, pages: 0 });
    } catch (err) { setError(err.status === 403 ? "You do not have permission to view these leads." : err.message || "Failed to load leads"); }
    finally { setLoading(false); }
  }, [page, debouncedSearch, filters, sort]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);
  useEffect(() => {
    function refreshData() {
      load();
      if (hasFullAccess) listUsers().then((rows) => setSalesUsers(rows.filter((u) => u.role === ROLES.SALES || u.role === ROLES.ADMIN))).catch(() => {});
    }
    window.addEventListener("lms:data-invalidated", refreshData);
    return () => window.removeEventListener("lms:data-invalidated", refreshData);
  }, [load, hasFullAccess]);
  function changeSort(value) { setSort(value); setPage(1); }
  function openLead(event, lead) {
    if (event.target instanceof Element && event.target.closest("a, button, input, select, label")) return;
    if (event.metaKey || event.ctrlKey) window.open(`/leads/${lead.id}`, "_blank", "noopener");
    else router.push(`/leads/${lead.id}`);
  }
  const sortHeader = (column, label) => {
    const [by, dir] = sort ? sort.split(":") : ["createdAt", "desc"];
    const active = by === column;
    return <th scope="col" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined} className="px-5 py-3"><button type="button" onClick={() => changeSort(nextSort(sort, column))} className={`-mx-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition hover:bg-slate-200/60 hover:text-slate-800 ${active ? "text-slate-800" : ""}`}>{label}<Icon name={active ? (dir === "asc" ? "sortUp" : "sortDown") : "sort"} size={13} className={active ? "text-blue-600" : "text-slate-300"}/></button></th>;
  };
  function changeFilter(key, value) { setFilters((prev) => ({ ...prev, [key]: value })); setPage(1); }
  function changeAge(value) { setAge(value); setMonth(""); setFilters((prev) => ({ ...prev, ...ageRange(value) })); setPage(1); }
  function changeMonth(value) { setMonth(value); setAge(""); setFilters((prev) => ({ ...prev, ...monthRange(value) })); setPage(1); }
  async function handleCreate(payload) { await createLead(payload); setShowForm(false); await load(); toast.show("Lead created"); }
  async function toggleArchive(lead) { try { await (isArchived(lead) ? restoreLead(lead.id) : archiveLead(lead.id)); await load(); toast.show(isArchived(lead) ? "Lead restored" : "Lead archived"); } catch (err) { setError(err.message || "Could not update archive status"); } }

  const activeFilterCount = [filters.status, filters.source, filters.leadType, filters.assignedToId, filters.archived !== "active" ? filters.archived : "", age, month, !age && !month ? filters.createdFrom || filters.createdTo : ""].filter(Boolean).length;
  const moreFilterCount = [filters.assignedToId, filters.archived !== "active" ? filters.archived : "", age, month, !age && !month ? filters.createdFrom || filters.createdTo : ""].filter(Boolean).length;
  const typeChip = (lead) => <Chip className={lead.leadType === "INTERNAL" ? "border-violet-200 bg-violet-50 text-violet-700" : lead.leadType === "EXTERNAL" ? "border-cyan-200 bg-cyan-50 text-cyan-700" : ""}>{lead.leadType === "INTERNAL" ? "Internal" : lead.leadType === "EXTERNAL" ? "External" : "Unspecified"}</Chip>;

  return <div className="space-y-5 max-md:pb-16">
    <PageHeader title="Leads" description="Track, qualify and move opportunities through your pipeline." actions={<Button variant="primary" icon="plus" title="New lead (N)" className="max-md:hidden" onClick={() => setShowForm(true)}>New lead<kbd className="ml-1 hidden rounded border border-white/30 px-1 text-[10px] font-medium text-white/80 lg:inline">N</kbd></Button>}/>

    <Card className="p-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1"><Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><label htmlFor="lead-search" className="sr-only">Search leads</label><input id="lead-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, phone or company…" className={`${INPUT} w-full pl-9`}/></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex">
          <select aria-label="Status" value={filters.status} onChange={(e) => changeFilter("status", e.target.value)} className={INPUT}><option value="">All statuses</option>{LEAD_STATUSES.map((v) => <option key={v} value={v}>{LEAD_STATUS_LABELS[v] ?? v}</option>)}</select>
          <select aria-label="Source" value={filters.source} onChange={(e) => changeFilter("source", e.target.value)} className={INPUT}><option value="">All sources</option>{LEAD_SOURCES.map((v) => <option key={v} value={v}>{humanize(v)}</option>)}</select>
          <select aria-label="Lead type" value={filters.leadType} onChange={(e) => changeFilter("leadType", e.target.value)} className={INPUT}><option value="">All lead types</option>{LEAD_TYPES.map((v) => <option key={v} value={v}>{v === "INTERNAL" ? "Internal" : "External"}</option>)}</select>
          <Button size="sm" variant={filtersOpen || moreFilterCount ? "secondary" : "ghost"} icon="filter" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)} className={`h-9 ${moreFilterCount ? "border-blue-200 text-blue-700" : ""}`}>More filters{moreFilterCount > 0 && <span className="rounded-full bg-blue-600 px-1.5 text-[11px] text-white">{moreFilterCount}</span>}</Button>
        </div>
      </div>
      {filtersOpen && <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
        {hasFullAccess && <Field label="Salesperson" htmlFor="f-assignee"><select id="f-assignee" value={filters.assignedToId} onChange={(e) => changeFilter("assignedToId", e.target.value)} className={`${INPUT} w-full`}><option value="">All salespeople</option>{salesUsers.map((u) => <option key={u.id} value={u.id}>{u.name ?? u.email}</option>)}</select></Field>}
        {hasFullAccess && <Field label="Archive" htmlFor="f-archived"><select id="f-archived" value={filters.archived} onChange={(e) => changeFilter("archived", e.target.value)} className={`${INPUT} w-full`}><option value="active">Active</option><option value="archived">Archived</option><option value="all">Active + archived</option></select></Field>}
        <Field label="Lead age" htmlFor="f-age"><select id="f-age" value={age} onChange={(e) => changeAge(e.target.value)} className={`${INPUT} w-full`}><option value="">All ages</option><option value="new">New</option><option value="3-days">3 days</option><option value="7-days">7 days</option><option value="old">Old</option></select></Field>
        <Field label="Month" htmlFor="f-month"><input id="f-month" type="month" value={month} onChange={(e) => changeMonth(e.target.value)} className={`${INPUT} w-full`}/></Field>
        <Field label="Created between" className="sm:col-span-2"><div className="flex items-center gap-2"><input type="date" aria-label="Created from" value={filters.createdFrom} onChange={(e) => { setAge(""); setMonth(""); changeFilter("createdFrom", e.target.value); }} className={`${INPUT} min-w-0 flex-1`}/><span className="text-sm text-slate-400">to</span><input type="date" aria-label="Created to" value={filters.createdTo} onChange={(e) => { setAge(""); setMonth(""); changeFilter("createdTo", e.target.value); }} className={`${INPUT} min-w-0 flex-1`}/></div></Field>
      </div>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-1 pt-3 text-sm">
        <span className="text-slate-500"><b className="font-semibold text-slate-800">{meta.total}</b> {meta.total === 1 ? "lead" : "leads"}{activeFilterCount > 0 && <> · {activeFilterCount} {activeFilterCount === 1 ? "filter" : "filters"} applied</>}</span>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-slate-500 md:hidden"><Icon name="sort" size={13}/><span className="sr-only">Sort by</span><select value={sort} onChange={(e) => changeSort(e.target.value)} className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700">{Object.entries(SORTS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}</select></label>
          {(activeFilterCount > 0 || search) && <button onClick={() => { setFilters(INITIAL_FILTERS); setAge(""); setMonth(""); setSearch(""); setPage(1); }} className={buttonClass({ variant: "link", className: "text-sm" })}>Clear filters</button>}
        </div>
      </div>
    </Card>

    {error && <Alert>{error}</Alert>}
    {loading ? <ListSkeleton label="Loading leads…"/> : leads.length === 0 ? <EmptyState icon="leads" title="No leads match these filters" hint="Try a different search or clear the filters to see all leads."/> : <>
      <ul className="space-y-3 md:hidden">{leads.map((lead) => { const ageInfo = leadAge(lead.createdAt); return <li key={lead.id}><Card as="div" className="p-4">
        <Link href={`/leads/${lead.id}`} className="flex items-start gap-3"><Avatar name={lead.fullName} size="sm"/><div className="min-w-0 flex-1"><p className="truncate font-semibold text-slate-900">{lead.fullName}</p><p className="truncate text-sm text-slate-500">{lead.company || lead.email || "No email"}</p></div><StatusBadge status={lead.status}/></Link>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">{typeChip(lead)}{ageInfo && <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${ageInfo.className}`}>{ageInfo.label}</span>}{isArchived(lead) && <Chip className="border-slate-300 bg-slate-100">Archived</Chip>}</div>
        {hasFullAccess && <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm"><span className="flex min-w-0 items-center gap-1.5 text-slate-500"><Icon name="users" size={14}/><span className="truncate">{lead.assignedTo?.name ?? lead.assignedTo?.email ?? "Unassigned"}</span></span><button onClick={() => toggleArchive(lead)} className={buttonClass({ variant: "link", className: "text-sm" })}>{isArchived(lead) ? "Restore" : "Archive"}</button></div>}
      </Card></li>; })}</ul>

      <Card className="hidden overflow-hidden md:block"><div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500"><tr>{sortHeader("fullName", "Lead")}{sortHeader("company", "Company")}<th scope="col" className="px-5 py-3">Type</th>{sortHeader("status", "Status")}{sortHeader("createdAt", "Created")}{hasFullAccess && <th scope="col" className="px-5 py-3">Assigned to</th>}{hasFullAccess && <th scope="col" className="px-5 py-3 text-right"><span className="sr-only">Actions</span></th>}</tr></thead><tbody className="divide-y divide-slate-100">{leads.map((lead) => { const ageInfo = leadAge(lead.createdAt); return <tr key={lead.id} onClick={(event) => openLead(event, lead)} className="group cursor-pointer transition-colors hover:bg-slate-50/80"><td className="px-5 py-3.5"><Link href={`/leads/${lead.id}`} className="flex items-center gap-3"><Avatar name={lead.fullName} size="sm"/><span className="min-w-0"><span className="block font-semibold text-slate-800 group-hover:text-blue-700">{lead.fullName}</span><span className="block text-xs text-slate-500">{lead.email || "No email"}</span></span></Link>{isArchived(lead) && <Chip className="ml-11 mt-1 border-slate-300 bg-slate-100">Archived</Chip>}</td><td className="px-5 py-3.5 text-slate-600">{lead.company || <span className="text-slate-400">—</span>}</td><td className="px-5 py-3.5">{typeChip(lead)}</td><td className="px-5 py-3.5"><StatusBadge status={lead.status}/></td><td className="whitespace-nowrap px-5 py-3.5 text-slate-600"><time dateTime={lead.createdAt}>{formatCreatedAt(lead.createdAt)}</time>{ageInfo && <span className={`ml-2 inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${ageInfo.className}`}>{ageInfo.label}</span>}</td>{hasFullAccess && <td className="px-5 py-3.5 text-slate-600">{lead.assignedTo?.name ?? lead.assignedTo?.email ?? <span className="text-slate-400">Unassigned</span>}</td>}{hasFullAccess && <td className="px-5 py-3.5 text-right"><Button size="sm" variant="ghost" icon={isArchived(lead) ? "restore" : "archive"} onClick={() => toggleArchive(lead)}>{isArchived(lead) ? "Restore" : "Archive"}</Button></td>}</tr>; })}</tbody></table></div></Card>
    </>}
    <nav aria-label="Pagination" className="flex items-center justify-between"><p className="text-sm text-slate-500">Page <b className="font-semibold text-slate-800">{meta.page || page}</b> of {Math.max(meta.pages || 0, 1)}</p><div className="flex gap-2"><Button size="sm" variant="secondary" icon="chevronLeft" disabled={page <= 1 || loading} onClick={() => setPage((v) => v - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= meta.pages || loading} onClick={() => setPage((v) => v + 1)}>Next<Icon name="chevronRight" size={14}/></Button></div></nav>
    <button type="button" onClick={() => setShowForm(true)} aria-label="New lead" className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-900/30 transition active:scale-95 md:hidden"><Icon name="plus" size={24} strokeWidth={2.2}/></button>
    {showForm && <Modal title="New lead" description="Add the lead's details. You can fill in the rest later." onClose={() => setShowForm(false)}><LeadForm salesUsers={salesUsers} showAssignee={hasFullAccess} onSubmit={handleCreate} onCancel={() => setShowForm(false)}/></Modal>}
  </div>;
}
