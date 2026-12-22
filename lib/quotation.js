// Quotation helpers for the editor's live preview. The server recalculates
// everything on save, so these only need to match it for display.

export const GST_STATES = [
  ["01", "Jammu and Kashmir"], ["02", "Himachal Pradesh"], ["03", "Punjab"], ["04", "Chandigarh"],
  ["05", "Uttarakhand"], ["06", "Haryana"], ["07", "Delhi"], ["08", "Rajasthan"], ["09", "Uttar Pradesh"],
  ["10", "Bihar"], ["11", "Sikkim"], ["12", "Arunachal Pradesh"], ["13", "Nagaland"], ["14", "Manipur"],
  ["15", "Mizoram"], ["16", "Tripura"], ["17", "Meghalaya"], ["18", "Assam"], ["19", "West Bengal"],
  ["20", "Jharkhand"], ["21", "Odisha"], ["22", "Chhattisgarh"], ["23", "Madhya Pradesh"], ["24", "Gujarat"],
  ["26", "Dadra and Nagar Haveli and Daman and Diu"], ["27", "Maharashtra"], ["29", "Karnataka"], ["30", "Goa"],
  ["31", "Lakshadweep"], ["32", "Kerala"], ["33", "Tamil Nadu"], ["34", "Puducherry"],
  ["35", "Andaman and Nicobar Islands"], ["36", "Telangana"], ["37", "Andhra Pradesh"], ["38", "Ladakh"],
  ["97", "Other Territory"],
].map(([code, name]) => ({ code, name }));

export const GST_RATES = [0, 5, 12, 18, 28];

export const QUOTATION_STATUS_LABELS = { DRAFT: "Draft", SENT: "Sent", ACCEPTED: "Accepted", REJECTED: "Rejected" };
export const QUOTATION_STATUS_TONES = {
  DRAFT: "border-slate-200 bg-slate-50 text-slate-700",
  SENT: "border-blue-200 bg-blue-50 text-blue-700",
  ACCEPTED: "border-emerald-200 bg-emerald-50 text-emerald-700",
  REJECTED: "border-red-200 bg-red-50 text-red-700",
};

/** Finds a state by name, e.g. the lead's "maharashtra" → { code: "27", … }. */
export function findState(name) {
  const wanted = String(name ?? "").trim().toLowerCase();
  if (!wanted) return null;
  return GST_STATES.find((s) => s.name.toLowerCase() === wanted) ?? null;
}

export function isInterState(companyStateCode, placeOfSupplyCode) {
  if (!companyStateCode || !placeOfSupplyCode) return false;
  return companyStateCode !== placeOfSupplyCode;
}

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Same paise-based maths as the server. */
export function computeTotals(items, interState) {
  let subtotal = 0, cgst = 0, sgst = 0, igst = 0;
  const rows = items.map((item) => {
    const amount = Math.round(num(item.quantity) * Math.round(num(item.rate) * 100));
    let c = 0, s = 0, i = 0;
    if (interState) i = Math.round((amount * num(item.gstRate)) / 100);
    else { c = Math.round((amount * num(item.gstRate)) / 200); s = c; }
    subtotal += amount; cgst += c; sgst += s; igst += i;
    return { amount: amount / 100, cgst: c / 100, sgst: s / 100, igst: i / 100, total: (amount + c + s + i) / 100 };
  });
  const tax = cgst + sgst + igst;
  return { rows, subtotal: subtotal / 100, cgst: cgst / 100, sgst: sgst / 100, igst: igst / 100, taxTotal: tax / 100, grandTotal: (subtotal + tax) / 100 };
}

/** "₹3,13,858.76" */
export function formatInr(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const below100 = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`);
const below1000 = (n) => [Math.floor(n / 100) ? `${ONES[Math.floor(n / 100)]} Hundred` : "", n % 100 ? below100(n % 100) : ""].filter(Boolean).join(" ");
function words(n) {
  if (n === 0) return "Zero";
  const parts = [];
  const crore = Math.floor(n / 1e7), lakh = Math.floor((n % 1e7) / 1e5), thousand = Math.floor((n % 1e5) / 1e3), rest = n % 1e3;
  if (crore) parts.push(`${words(crore)} Crore`);
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}

/** "Indian Rupees Three Lakh … Only" */
export function amountInWords(value) {
  const paiseTotal = Math.round(Number(value || 0) * 100);
  const rupees = Math.floor(paiseTotal / 100), paise = paiseTotal % 100;
  return `Indian Rupees ${words(rupees)}${paise ? ` and ${below100(paise)} Paise` : ""} Only`;
}

/** yyyy-mm-dd for <input type="date">, in local time. */
export function toDateInput(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const emptyItem = () => ({ key: Math.random().toString(36).slice(2), name: "", hsn: "", description: "", quantity: "1", rate: "", gstRate: "18" });
