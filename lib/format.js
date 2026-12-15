// One place for how dates and times look across the app (display only —
// API payloads keep using ISO strings).
const LOCALE = "en-IN";

const dateFmt = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit", hour12: true });
const relFmt = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });

function toDate(value) {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "15 Dec 2026" */
export function formatDate(value, fallback = "—") {
  const date = toDate(value);
  return date ? dateFmt.format(date) : fallback;
}

/** "4:14 pm" */
export function formatTime(value, fallback = "—") {
  const date = toDate(value);
  return date ? timeFmt.format(date) : fallback;
}

/** "15 Dec 2026, 4:14 pm" */
export function formatDateTime(value, fallback = "—") {
  const date = toDate(value);
  return date ? `${dateFmt.format(date)}, ${timeFmt.format(date)}` : fallback;
}

const UNITS = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "just now", "5 minutes ago", "in 2 days"; falls back to the date after ~a week. */
export function formatRelative(value, fallback = "—") {
  const date = toDate(value);
  if (!date) return fallback;
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) return "just now";
  if (abs >= 7 * 24 * 3600) return formatDate(date);
  for (const [unit, size] of UNITS) {
    if (abs >= size) return relFmt.format(Math.round(seconds / size), unit);
  }
  return relFmt.format(Math.round(seconds / 60), "minute");
}
