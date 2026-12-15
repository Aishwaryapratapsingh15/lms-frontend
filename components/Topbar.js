"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { listReminders, getUnreadReminderCount, markRemindersSeen, listLeads } from "@/lib/api/leads";
import { listUsers } from "@/lib/api/users";
import { ROLE_LABELS, humanize } from "@/lib/constants";
import { Brand } from "@/components/Sidebar";
import MobileNav from "@/components/MobileNav";
import Icon from "@/components/Icons";
import { shouldIgnoreShortcut } from "@/lib/keyboard";
import { formatDateTime, formatRelative, formatTime } from "@/lib/format";

// Splits reminders into Overdue / Today / Upcoming for the bell panel,
// keeping the API's order inside each group. Display only.
function groupReminders(items, dateOf) {
  const now = Date.now();
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const groups = [
    { key: "overdue", label: "Overdue", items: [] },
    { key: "today", label: "Today", items: [] },
    { key: "upcoming", label: "Upcoming", items: [] },
  ];
  for (const item of items) {
    const due = dateOf(item) ? new Date(dateOf(item)).getTime() : NaN;
    if (due < now) groups[0].items.push(item);
    else if (due <= endOfToday.getTime()) groups[1].items.push(item);
    else groups[2].items.push(item);
  }
  return groups.filter((g) => g.items.length);
}

const reminderDate = (item) => item.nextFollowUpAt ?? item.reminderAt;

export default function Topbar() {
  const { user, logout, hasFullAccess } = useAuth();
  const router = useRouter();
  const notificationsRef = useRef(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);

  const searchRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchRequestIdRef = useRef(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLeads, setSearchLeads] = useState([]);
  const [searchTeam, setSearchTeam] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  const loadNotifications = useCallback(async () => {
    setNotificationsLoading(true);
    setNotificationsError("");
    try {
      const data = await listReminders("all", 6);
      const items = Array.isArray(data) ? data : data?.data ?? data?.reminders ?? [];
      setNotifications(items);
      const unseenIds = items.filter((item) => !item.seenAt).map((item) => item.id);
      if (unseenIds.length) {
        await markRemindersSeen(unseenIds);
        setUnreadCount((count) => Math.max(0, count - unseenIds.length));
      }
    } catch (error) {
      setNotificationsError(error.message || "Could not load notifications");
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  useEffect(() => {
    getUnreadReminderCount()
      .then((data) => setUnreadCount(data?.count ?? 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!notificationsOpen) return;
    function closeOnOutsideClick(event) {
      if (!notificationsRef.current?.contains(event.target)) setNotificationsOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setNotificationsOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [notificationsOpen]);

  async function toggleNotifications() {
    const nextOpen = !notificationsOpen;
    setNotificationsOpen(nextOpen);
    if (nextOpen) await loadNotifications();
  }

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSearchLeads([]);
      setSearchTeam([]);
      setSearchLoading(false);
      setSearchError("");
      return;
    }
    const requestId = ++searchRequestIdRef.current;
    setSearchLoading(true);
    setSearchError("");
    const timer = setTimeout(async () => {
      try {
        const [leadsResult, usersResult] = await Promise.all([
          listLeads({ search: trimmed, limit: 5, prospect: "all" }),
          hasFullAccess ? listUsers(trimmed) : Promise.resolve([]),
        ]);
        if (requestId !== searchRequestIdRef.current) return;
        const leadRows = Array.isArray(leadsResult) ? leadsResult : leadsResult?.data ?? [];
        setSearchLeads(leadRows.slice(0, 5));
        setSearchTeam((usersResult ?? []).slice(0, 5));
      } catch (error) {
        if (requestId !== searchRequestIdRef.current) return;
        setSearchError(error.message || "Search failed");
      } finally {
        if (requestId === searchRequestIdRef.current) setSearchLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, hasFullAccess]);

  useEffect(() => {
    if (!searchOpen) return;
    function closeOnOutsideClick(event) {
      if (!searchRef.current?.contains(event.target)) setSearchOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setSearchOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [searchOpen]);

  useEffect(() => {
    function focusOnShortcut(event) {
      const slash = event.key === "/" && !shouldIgnoreShortcut(event);
      if (slash || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) {
        event.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
    }
    document.addEventListener("keydown", focusOnShortcut);
    return () => document.removeEventListener("keydown", focusOnShortcut);
  }, []);

  function goToSearchResult(path) {
    setSearchOpen(false);
    setMobileSearchOpen(false);
    setSearchQuery("");
    router.push(path);
  }

  const showSearchResults = searchOpen && searchQuery.trim().length > 0;
  const hasSearchResults = searchLeads.length > 0 || searchTeam.length > 0;

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return <><header className="sticky top-0 z-30 h-[72px] border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md md:px-7"><div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4">
    <div className={`lg:hidden ${mobileSearchOpen ? "invisible" : ""}`}><div className="sm:hidden"><Brand compact /></div><div className="hidden sm:block"><Brand /></div></div>
    <div ref={searchRef} className={`${mobileSearchOpen ? "absolute inset-x-3 top-3.5 z-40 block" : "hidden"} lg:relative lg:inset-auto lg:top-auto lg:z-auto lg:block w-auto lg:w-full lg:max-w-md`}>
      <Icon name="search" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        ref={searchInputRef}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onFocus={() => setSearchOpen(true)}
        className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-14 text-[13px] text-slate-700 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-3 focus:ring-blue-100"
        placeholder="Search leads, companies or team members"
        aria-label="Search leads, companies or team members"
      />
      {mobileSearchOpen && <button type="button" onClick={() => { setMobileSearchOpen(false); setSearchOpen(false); }} aria-label="Close search" className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"><Icon name="close" size={15} /></button>}
      {!searchQuery && <kbd className="absolute right-3 hidden lg:block top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-400">⌘ K</kbd>}
      {showSearchResults && <div className="absolute left-0 top-full z-50 mt-2 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_18px_50px_rgba(15,23,42,0.18)]">
        <div className="max-h-96 overflow-y-auto">
          {searchLoading ? <p className="px-4 py-8 text-center text-xs text-slate-400">Searching…</p>
            : searchError ? <p className="px-4 py-6 text-center text-xs text-red-600">{searchError}</p>
            : !hasSearchResults ? <p className="px-4 py-8 text-center text-xs text-slate-500">No matches for &quot;{searchQuery.trim()}&quot;.</p>
            : <>
              {searchLeads.length > 0 && <div>
                <p className="px-4 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Leads</p>
                <ul>{searchLeads.map((lead) => <li key={lead.id}><button type="button" onClick={() => goToSearchResult(`/leads/${lead.id}`)} className="block w-full px-4 py-2.5 text-left transition hover:bg-blue-50/50"><p className="truncate text-xs font-semibold text-slate-800">{lead.fullName}</p><p className="mt-0.5 truncate text-xs text-slate-500">{lead.company || lead.email || "No company"}</p></button></li>)}</ul>
              </div>}
              {searchTeam.length > 0 && <div>
                <p className="px-4 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Team members</p>
                <ul>{searchTeam.map((member) => <li key={member.id}><button type="button" onClick={() => goToSearchResult("/users")} className="block w-full px-4 py-2.5 text-left transition hover:bg-blue-50/50"><p className="truncate text-xs font-semibold text-slate-800">{member.name ?? member.email}</p><p className="mt-0.5 truncate text-xs text-slate-500">{ROLE_LABELS[member.role] ?? member.role}</p></button></li>)}</ul>
              </div>}
            </>}
        </div>
      </div>}
    </div>
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => { setMobileSearchOpen(true); setSearchOpen(true); setTimeout(() => searchInputRef.current?.focus(), 0); }} aria-label="Search" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 lg:hidden"><Icon name="search" size={18} /></button>
      <div ref={notificationsRef} className="relative">
        <button type="button" onClick={toggleNotifications} aria-label="Notifications" aria-expanded={notificationsOpen} aria-controls="notifications-panel" className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition ${notificationsOpen ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"}`}><Icon name="bell" size={18} />{unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}</button>
        {notificationsOpen && <div id="notifications-panel" className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_18px_50px_rgba(15,23,42,0.18)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><div><p className="text-sm font-semibold text-slate-900">Notifications</p><p className="text-xs text-slate-500">Your follow-up reminders</p></div><button type="button" onClick={loadNotifications} disabled={notificationsLoading} className="text-xs font-semibold text-blue-600 disabled:opacity-50">Refresh</button></div>
          <div className="max-h-80 overflow-y-auto">
            {notificationsLoading ? <p className="px-4 py-8 text-center text-xs text-slate-400">Loading notifications…</p> : notificationsError ? <div className="px-4 py-6 text-center"><p className="text-xs text-red-600">{notificationsError}</p><button type="button" onClick={loadNotifications} className="mt-2 text-xs font-semibold text-blue-600">Try again</button></div> : notifications.length === 0 ? <p className="px-4 py-8 text-center text-xs text-slate-500">You have no pending reminders.</p> : <div>{groupReminders(notifications, reminderDate).map((group) => <section key={group.key} aria-label={group.label}>
              <p className={`sticky top-0 z-[1] flex items-center gap-1.5 border-b border-slate-100 bg-slate-50/95 px-4 py-1.5 text-xs font-semibold ${group.key === "overdue" ? "text-red-600" : "text-slate-500"}`}>{group.key === "overdue" && <Icon name="alert" size={12}/>}{group.label}<span className="font-medium text-slate-400">{group.items.length}</span></p>
              <ul className="divide-y divide-slate-100">{group.items.map((item) => { const lead = item.lead ?? {}; const due = reminderDate(item); return <li key={item.id}><Link href={`/leads/${lead.id ?? item.leadId}`} onClick={() => setNotificationsOpen(false)} className={`block px-4 py-3 transition hover:bg-blue-50/50 ${group.key === "overdue" ? "border-l-2 border-red-400" : ""}`}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-800">{lead.fullName ?? item.leadName ?? "Lead follow-up"}</p><p className="mt-1 truncate text-xs text-slate-500">{humanize(item.type ?? "Reminder")}{item.notes ? ` · ${item.notes}` : ""}</p></div>{due && <time dateTime={due} title={formatDateTime(due)} className={`shrink-0 text-xs ${group.key === "overdue" ? "font-medium text-red-600" : "text-slate-400"}`}>{group.key === "today" ? formatTime(due) : formatRelative(due)}</time>}</div></Link></li>; })}</ul>
            </section>)}</div>}
          </div>
          <Link href="/reminders" onClick={() => setNotificationsOpen(false)} className="block border-t border-slate-100 px-4 py-3 text-center text-xs font-semibold text-blue-600 hover:bg-slate-50">View all reminders →</Link>
        </div>}
      </div>
      <div className="mx-1 hidden h-7 w-px bg-slate-200 sm:block" />{user && <div className="flex items-center gap-2.5 px-1.5 py-1"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-sm font-semibold text-white ring-2 ring-white shadow-sm">{String(user.name ?? user.email ?? "U").slice(0, 1).toUpperCase()}</div><div className="hidden text-left md:block"><p className="max-w-32 truncate text-xs font-semibold text-slate-800">{user.name ?? user.email}</p><p className="text-xs text-slate-500">{ROLE_LABELS[user.role] ?? user.role}</p></div></div>}<button onClick={handleLogout} aria-label="Log out" title="Log out" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600"><Icon name="logout" size={17} /></button>
    </div>
  </div></header><MobileNav /></>;
}
