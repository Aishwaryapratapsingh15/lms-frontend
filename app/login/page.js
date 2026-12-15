"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import Icon from "@/components/Icons";
import { PasswordInput } from "@/components/Interactive";
import Logo from "@/components/Logo";

// Only ever redirect back to a same-site relative path — a `next` value
// pulled straight from the URL must never be handed to router.replace()
// unvalidated, or it becomes an open-redirect vector (e.g. next=//evil.com).
function safeNextPath(next) {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//")) return "/dashboard";
  return next;
}

// useSearchParams() requires a Suspense boundary so Next.js can statically
// prerender this page instead of bailing out the whole build.
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  async function handleSubmit(e) { e.preventDefault(); setError(""); setSubmitting(true); try { await login(email, password); router.replace(safeNextPath(searchParams.get("next"))); } catch (err) { setError(err.message || "Login failed. Check your credentials."); } finally { setSubmitting(false); } }

  return <main className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_560px]">
    <section className="relative hidden overflow-hidden bg-[#f3f6fb] p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
      <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border-[64px] border-blue-100/70"/><div className="absolute -bottom-52 left-1/3 h-[500px] w-[500px] rounded-full border-[80px] border-slate-200/60"/>
      <div className="relative flex items-center gap-3"><Logo className="h-10 w-9 shrink-0"/><div><p className="text-[15px] font-semibold text-slate-900">EICE LeadFlow</p><p className="text-xs text-slate-500">Sales workspace</p></div></div>
      <div className="relative max-w-xl"><span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-medium text-blue-700"><span className="h-1.5 w-1.5 rounded-full bg-blue-500"/>Lead operations</span><h1 className="mt-6 text-4xl font-semibold leading-[1.18] tracking-tight text-slate-950 xl:text-5xl">One workspace to turn more leads into revenue.</h1><p className="mt-5 max-w-lg text-base leading-7 text-slate-600">Qualify opportunities, coordinate your team and keep every follow-up moving—without losing sight of the pipeline.</p>
        <ul className="mt-10 max-w-lg space-y-4">{[["leads","Every lead in one place","Capture, assign and track leads from first touch to won."],["alarm","Never miss a follow-up","Reminders and a shared calendar keep the whole team on time."],["dashboard","See the pipeline clearly","Live status, source and team performance at a glance."]].map(([icon,title,text])=><li key={title} className="flex items-start gap-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-white text-blue-600 shadow-sm"><Icon name={icon} size={19}/></span><div><p className="text-sm font-semibold text-slate-900">{title}</p><p className="mt-0.5 text-sm text-slate-500">{text}</p></div></li>)}</ul>
      </div>
      <p className="relative text-xs text-slate-400">© 2026 EICE. Secure sales operations platform.</p>
    </section>
    <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-12">
      <div className="w-full max-w-sm">
        <div className="mb-10 flex items-center gap-3 lg:hidden"><Logo className="h-10 w-9 shrink-0"/><p className="font-semibold text-slate-900">EICE LeadFlow</p></div>
        <div><p className="text-sm font-medium text-blue-600">Welcome back</p><h2 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight text-slate-950">Sign in to your account</h2><p className="mt-2 text-sm text-slate-500">Enter your credentials to access your workspace.</p></div>
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div><label htmlFor="email" className="mb-2 block text-xs font-semibold text-slate-700">Email address</label><div className="relative"><Icon name="mail" size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><input id="email" type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-3 focus:ring-blue-100" placeholder="you@company.com"/></div></div>
          <div><div className="mb-2 flex items-center justify-between"><label htmlFor="password" className="text-xs font-semibold text-slate-700">Password</label><Link href="/forgot-password" className="text-xs font-semibold text-blue-600 hover:text-blue-700">Forgot password?</Link></div><PasswordInput id="password" required value={password} onChange={(e)=>setPassword(e.target.value)} className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition focus:border-blue-400 focus:bg-white focus:ring-3 focus:ring-blue-100" placeholder="Enter your password"/></div>
          {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</div>}
          <button type="submit" disabled={submitting} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60">{submitting ? "Signing in…" : "Sign in"}{!submitting && <Icon name="arrowRight" size={16}/>}</button>
        </form>
        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-slate-400"><Icon name="shield" size={14}/><span>Secure sign-in for EICE team members</span></div>
      </div>
    </section>
  </main>;
}
