"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import Icon from "@/components/Icons";
import { visibleLinks, isActiveLink } from "@/components/Sidebar";

// Phones only have room for a handful of tabs, so the first four links stay in
// the bar and everything else lives in a "More" sheet.
const PRIMARY_COUNT = 4;

export default function MobileNav() {
  const pathname = usePathname();
  const { user, hasFullAccess } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const links = visibleLinks(user, hasFullAccess);
  const primary = links.slice(0, PRIMARY_COUNT);
  const overflow = links.slice(PRIMARY_COUNT);
  const overflowActive = overflow.some((link) => isActiveLink(pathname, link.href));

  useEffect(() => {
    if (!moreOpen) return;
    function closeOnEscape(event) {
      if (event.key === "Escape") setMoreOpen(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [moreOpen]);

  const tabClass = (active) =>
    `flex flex-1 flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium transition-colors ${active ? "text-blue-600" : "text-slate-500"}`;

  return <>
    {moreOpen && <div className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-[2px] lg:hidden" onClick={() => setMoreOpen(false)}>
      <div role="dialog" aria-label="More pages" onClick={(e) => e.stopPropagation()} className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white px-4 pt-3 pb-[calc(5rem+env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgba(15,23,42,0.18)]">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-200" />
        <ul className="grid grid-cols-3 gap-2">{overflow.map((link) => {
          const active = isActiveLink(pathname, link.href);
          return <li key={link.href}><Link href={link.href} onClick={() => setMoreOpen(false)} aria-current={active ? "page" : undefined} className={`flex flex-col items-center gap-2 rounded-xl border px-2 py-4 text-center text-xs font-medium transition-colors ${active ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}><Icon name={link.icon} size={20} />{link.label}</Link></li>;
        })}</ul>
      </div>
    </div>}
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-50 flex h-16 items-stretch gap-1 border-t border-slate-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      {primary.map((link) => {
        const active = isActiveLink(pathname, link.href);
        return <Link key={link.href} href={link.href} onClick={() => setMoreOpen(false)} aria-current={active ? "page" : undefined} className={tabClass(active)}><Icon name={link.icon} size={20} />{link.label}</Link>;
      })}
      {overflow.length > 0 && <button type="button" onClick={() => setMoreOpen((open) => !open)} aria-expanded={moreOpen} className={tabClass(moreOpen || overflowActive)}><Icon name="dots" size={20} />More</button>}
    </nav>
  </>;
}
