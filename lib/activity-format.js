// Display helpers for the Super Admin activity tracker pages.

export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(seconds ?? 0));
  if (total === 0) return "0m";
  if (total < 60) return "<1m";
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

export function formatTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

// "2026-12-15" -> "Tue, 15 Dec". Parsed as a calendar day, not an instant,
// so the browser's time zone cannot shift it to a neighbouring day.
export function formatDay(day, options = { weekday: "short", day: "2-digit", month: "short" }) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, options);
}

export function timeAgo(value) {
  if (!value) return "Never";
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

// Today's date as YYYY-MM-DD in the browser's time zone.
export function localToday() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function shiftDay(day, days) {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

// A short "Chrome on Windows" from a user-agent string.
export function describeDevice(userAgent) {
  if (!userAgent) return "Unknown device";
  const browser = /Edg\//.test(userAgent) ? "Edge"
    : /OPR\/|Opera/.test(userAgent) ? "Opera"
    : /Chrome\//.test(userAgent) ? "Chrome"
    : /Firefox\//.test(userAgent) ? "Firefox"
    : /Safari\//.test(userAgent) ? "Safari"
    : /curl\//.test(userAgent) ? "curl"
    : "Browser";
  const os = /Windows/.test(userAgent) ? "Windows"
    : /iPhone|iPad/.test(userAgent) ? "iOS"
    : /Android/.test(userAgent) ? "Android"
    : /Mac OS X|Macintosh/.test(userAgent) ? "macOS"
    : /Linux/.test(userAgent) ? "Linux"
    : null;
  return os ? `${browser} on ${os}` : browser;
}

export const SESSION_END_LABELS = {
  LOGOUT: "Logged out",
  LOGOUT_ALL: "Logged out of all devices",
  PASSWORD_CHANGED: "Password changed",
  REVOKED: "Session revoked (security)",
  DISMISSED: "Removed from team",
};

export const LEAD_ACTION_LABELS = {
  CREATED: "Lead created",
  UPDATED: "Lead updated",
  ASSIGNED: "Lead assigned",
  AUTO_ASSIGNED: "Auto assigned",
  SLA_REMINDER_SENT: "SLA reminder sent",
  SLA_ESCALATED: "SLA escalated",
  STATUS_CHANGED: "Status changed",
  FOLLOW_UP_ADDED: "Follow-up added",
  FOLLOW_UP_COMPLETED: "Follow-up completed",
  EMAIL_SENT: "Email sent",
  ARCHIVED: "Lead archived",
  RESTORED: "Lead restored",
  MARKED_PROSPECT: "Moved to Prospect",
  UNMARKED_PROSPECT: "Moved back to Leads",
  MEETING_RESCHEDULED: "Meeting rescheduled",
  MEETING_CANCELLED: "Meeting cancelled",
  EMAIL_REPLY_RECEIVED: "Client replied by email",
};
