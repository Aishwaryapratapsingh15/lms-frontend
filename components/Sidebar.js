"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import Icon from "@/components/Icons";
import { ROLES } from "@/lib/constants";
import Logo from "@/components/Logo";

export const LINKS = [
  { href: "/dashboard", label: "Overview", icon: "dashboard", section: "Workspace" },
  { href: "/leads", label: "Leads", icon: "leads", section: "Workspace" },
  { href: "/prospects", label: "Prospects", icon: "star", section: "Workspace" },
  { href: "/reminders", label: "Reminders", icon: "alarm", section: "Workspace" },
  { href: "/calendar", label: "Team calendar", icon: "calendar", section: "Workspace" },
  { href: "/form-submissions", label: "General enquiries", icon: "inbox", fullAccessOnly: true, section: "Team & admin" },
  { href: "/vendor-events", label: "Vendor events", icon: "building", section: "Team & admin" },
  { href: "/users", label: "Team members", icon: "users", fullAccessOnly: true, section: "Team & admin" },
  { href: "/activity", label: "Activity tracker", icon: "activity", superAdminOnly: true, section: "Team & admin" },
  { href: "/settings", label: "Security", icon: "shield", section: "Account" },
];

export function visibleLinks(user, hasFullAccess) {
  return LINKS.filter((link) => (!link.fullAccessOnly || hasFullAccess) && (!link.superAdminOnly || user?.role === ROLES.SUPER_ADMIN));
}

export function isActiveLink(pathname, href) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Brand({ compact = false }) {
  return <div className="flex items-center gap-3">
    <Logo className="h-9 w-8 shrink-0" />
    {!compact && <div><p className="text-[15px] font-semibold leading-tight tracking-tight text-slate-900">EICE LeadFlow</p><p className="text-xs text-slate-500">Sales workspace</p></div>}
  </div>;
}

export default function Sidebar() {
  const pathname = usePathname();
  const { user, hasFullAccess } = useAuth();
  const links = visibleLinks(user, hasFullAccess);
  const sections = [...new Set(links.map((link) => link.section))];
  return <aside className="hidden w-[248px] shrink-0 border-r border-slate-200/80 bg-white lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
    <div className="flex h-[72px] items-center border-b border-slate-100 px-5"><Brand /></div>
    <nav aria-label="Main" className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-5">
      {sections.map((section) => <div key={section}>
        <p className="mb-2 px-3 text-xs font-medium text-slate-400">{section}</p>
        <ul className="space-y-0.5">{links.filter((link) => link.section === section).map((link) => {
          const active = isActiveLink(pathname, link.href);
          return <li key={link.href}><Link href={link.href} aria-current={active ? "page" : undefined} className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}>
            {active && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-blue-600" />}
            <Icon name={link.icon} size={18} className={active ? "text-blue-600" : "text-slate-400 transition-colors group-hover:text-slate-600"} />{link.label}
          </Link></li>;
        })}</ul>
      </div>)}
    </nav>
  </aside>;
}
