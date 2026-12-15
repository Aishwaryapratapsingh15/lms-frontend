// Shared building blocks so every page uses the same buttons, fields, cards
// and headers. Style only: none of these hold data or call the API.
import Link from "next/link";
import Icon from "@/components/Icons";
import { PageTitle } from "@/components/Interactive";

export function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

const BUTTON_BASE =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-colors disabled:pointer-events-none disabled:opacity-55";

const BUTTON_VARIANTS = {
  primary: "bg-blue-600 text-white shadow-sm hover:bg-blue-700",
  secondary: "border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700",
  "danger-soft": "border border-red-200 bg-white text-red-600 hover:bg-red-50",
  success: "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700",
  link: "text-blue-600 hover:text-blue-700",
};

const BUTTON_SIZES = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm",
  icon: "h-9 w-9",
};

export function buttonClass({ variant = "secondary", size = "md", className } = {}) {
  return cx(BUTTON_BASE, BUTTON_VARIANTS[variant], variant === "link" ? "px-0" : BUTTON_SIZES[size], className);
}

export function Button({ variant, size, icon, className, children, type = "button", ...props }) {
  return (
    <button type={type} className={buttonClass({ variant, size, className })} {...props}>
      {icon && <Icon name={icon} size={size === "sm" ? 14 : 16} />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant, size, icon, className, children, ...props }) {
  return (
    <Link className={buttonClass({ variant, size, className })} {...props}>
      {icon && <Icon name={icon} size={size === "sm" ? 14 : 16} />}
      {children}
    </Link>
  );
}

const FIELD_BASE =
  "w-full rounded-lg border border-slate-200 bg-white text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-400 focus:ring-3 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500";

export const inputClass = cx(FIELD_BASE, "h-10 px-3");
export const selectClass = cx(FIELD_BASE, "h-10 cursor-pointer px-3 pr-8");
export const textareaClass = cx(FIELD_BASE, "px-3 py-2.5");
export const inputSmClass = cx(FIELD_BASE, "h-9 px-3 text-[13px]");
export const selectSmClass = cx(FIELD_BASE, "h-9 cursor-pointer px-3 pr-8 text-[13px]");

export function Field({ label, htmlFor, hint, required, className, children }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-red-600">*</span>}
        </label>
      )}
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Card({ as: Tag = "section", className, children, ...props }) {
  return (
    <Tag className={cx("rounded-2xl border border-slate-200 bg-white shadow-[var(--shadow-soft)]", className)} {...props}>
      {children}
    </Tag>
  );
}

export function CardHeader({ title, description, actions, className }) {
  return (
    <div className={cx("flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 md:px-6", className)}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageHeader({ title, description, actions, breadcrumb, children }) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      {typeof title === "string" && <PageTitle title={title} />}
      <div className="min-w-0">
        {breadcrumb}
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950 md:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Alert({ tone = "error", children, className }) {
  const tones = {
    error: "border-red-200 bg-red-50 text-red-700",
    success: "border-emerald-200 bg-emerald-50 text-emerald-700",
    info: "border-blue-200 bg-blue-50 text-blue-800",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm", tones[tone], className)}>
      <Icon name={tone === "success" ? "check" : tone === "info" ? "bell" : "close"} size={16} className="mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Avatar({ name, size = "md", className }) {
  const initials = String(name ?? "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";
  const palette = ["bg-blue-100 text-blue-700", "bg-violet-100 text-violet-700", "bg-emerald-100 text-emerald-700", "bg-amber-100 text-amber-700", "bg-cyan-100 text-cyan-700", "bg-rose-100 text-rose-700"];
  const tone = palette[[...String(name ?? "")].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % palette.length];
  const sizes = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-14 w-14 text-lg" };
  return (
    <span aria-hidden="true" className={cx("inline-flex shrink-0 items-center justify-center rounded-full font-semibold", sizes[size], tone, className)}>
      {initials}
    </span>
  );
}

export function Chip({ children, className }) {
  return (
    <span className={cx("inline-flex items-center whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600", className)}>
      {children}
    </span>
  );
}
