"use client";

// Small client-only UI helpers (display behaviour only — no API calls).
import { useState } from "react";
import Icon from "@/components/Icons";
import { useToast } from "@/components/Toast";
import { formatDateTime, formatRelative } from "@/lib/format";

const cx = (...parts) => parts.filter(Boolean).join(" ");

const APP_NAME = "EICE LeadFlow";

/** Sets the browser tab title, e.g. "Leads · EICE LeadFlow". */
export function PageTitle({ title }) {
  return <title>{title ? `${title} · ${APP_NAME}` : APP_NAME}</title>;
}

/** "2 hours ago", with the full date and time on hover. */
export function TimeAgo({ value, className }) {
  if (!value) return null;
  return (
    <time dateTime={new Date(value).toISOString()} title={formatDateTime(value)} className={className}>
      {formatRelative(value)}
    </time>
  );
}

/** Copies text to the clipboard and confirms with a toast. */
export function CopyButton({ value, label = "Copy", className }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        // Older browsers / non-HTTPS pages: fall back to a hidden textarea.
        const area = document.createElement("textarea");
        area.value = value;
        area.setAttribute("readonly", "");
        area.style.cssText = "position:fixed;opacity:0;pointer-events:none";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        if (!ok) throw new Error("copy failed");
      }
      setCopied(true);
      toast.show(`${label.replace(/^Copy /, "")} copied`);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.show("Could not copy — select the text instead", "error");
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      title={label}
      className={cx("inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700", className)}
    >
      <Icon name={copied ? "check" : "copy"} size={14} />
    </button>
  );
}

/** A password input with a show / hide toggle. Pass the same props as <input>. */
export function PasswordInput({ className, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} className={cx(className, "pr-10")} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-slate-400 transition hover:text-slate-700"
      >
        <Icon name={visible ? "eyeOff" : "eye"} size={16} />
      </button>
    </div>
  );
}
