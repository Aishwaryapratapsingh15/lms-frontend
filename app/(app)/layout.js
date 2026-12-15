"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { ToastProvider } from "@/components/Toast";
import ActivityHeartbeat from "@/components/ActivityHeartbeat";
import Logo from "@/components/Logo";

export default function AppLayout({ children }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      // Read the current URL directly instead of next/navigation's
      // usePathname()/useSearchParams() — this only ever runs client-side
      // post-mount, so there's no need to pull those hooks (and their
      // Suspense-boundary requirement for static prerendering) into a
      // layout that wraps every page in the app.
      const current = window.location.pathname + window.location.search;
      router.replace(`/login?next=${encodeURIComponent(current)}`);
    }
  }, [status, router]);

  if (status !== "authenticated") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[#f6f8fb]" role="status">
        <Logo className="h-14 w-12" />
        <div className="h-1 w-32 overflow-hidden rounded-full bg-slate-200"><div className="h-full w-1/3 animate-[loading-bar_1.1s_ease-in-out_infinite] rounded-full bg-blue-600" /></div>
        <p className="text-sm text-slate-500">Loading your workspace…</p>
      </div>
    );
  }

  return (
    <ToastProvider>
    <div className="min-h-screen bg-[#f6f8fb] text-slate-900">
      <ActivityHeartbeat />
      <Sidebar />
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-[248px]">
        <Topbar />
        <main className="flex-1 px-4 py-5 pb-24 md:px-7 md:py-7 lg:pb-8">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
    </ToastProvider>
  );
}
