// Mirrors the enums documented in the backend's swagger.json (CreateUserDto,
// CreateLeadDto, UpdateLeadStatusDto, FollowUpDto).

export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  ADMIN: "ADMIN",
  SALES: "SALES",
};

export const ROLE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  SALES: "Sales",
};

// Both Super Admin and Admin can see every lead and manage users; Sales can
// only see leads assigned to them.
export const FULL_ACCESS_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN];

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "FOLLOW_UP",
  "QUALIFIED",
  "PROPOSAL",
  "PO_RECEIVED",
  "WON",
  "LOST",
  "PROJECT_IS_OURS",
];

export const LEAD_STATUS_LABELS = {
  NEW: "New",
  CONTACTED: "Contacted",
  FOLLOW_UP: "Follow-up",
  QUALIFIED: "Qualified",
  PROPOSAL: "Proposal",
  PO_RECEIVED: "PO Received",
  WON: "Won",
  LOST: "Lost",
  PROJECT_IS_OURS: "Project Is Ours",
};

export const LEAD_SOURCES = [
  "WEBSITE",
  "CALL",
  "SOCIAL_MEDIA",
  "REFERENCE",
  "PARTNER",
  "EMAIL",
  "OTHER",
];

export const LEAD_TYPES = ["INTERNAL", "EXTERNAL"];

export const LEAD_PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

export const FOLLOW_UP_TYPES = ["CALL", "EMAIL", "MEETING", "NOTE"];

// Display text for backend enum values ("SOCIAL_MEDIA" -> "Social media").
// Only for showing values; anything sent to the API keeps the raw enum.
export const ENUM_LABELS = {
  WEBSITE: "Website",
  CALL: "Call",
  SOCIAL_MEDIA: "Social media",
  REFERENCE: "Reference",
  PARTNER: "Partner",
  EMAIL: "Email",
  OTHER: "Other",
  INTERNAL: "Internal",
  EXTERNAL: "External",
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  MEETING: "Meeting",
  NOTE: "Note",
};

export function humanize(value) {
  if (value === undefined || value === null || value === "") return "";
  const key = String(value);
  if (ENUM_LABELS[key]) return ENUM_LABELS[key];
  if (LEAD_STATUS_LABELS[key]) return LEAD_STATUS_LABELS[key];
  if (ROLE_LABELS[key]) return ROLE_LABELS[key];
  const words = key.replaceAll("_", " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
