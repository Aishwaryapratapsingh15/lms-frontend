"use client";

import { useState } from "react";
import { FOLLOW_UP_TYPES } from "@/lib/constants";
import Icon from "@/components/Icons";

const FIELD_CLASS =
  "w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-blue-400 focus:bg-white focus:ring-3 focus:ring-blue-100";

const TYPE_META = {
  CALL: { label: "Call", icon: "phone" },
  EMAIL: { label: "Email", icon: "mail" },
  MEETING: { label: "Meeting", icon: "users" },
  NOTE: { label: "Note", icon: "note" },
};

// Value for a datetime-local input, in the user's own timezone.
function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function daysFromNowAt10(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(10, 0, 0, 0);
  return toLocalInputValue(d);
}

const QUICK_DATES = [
  { label: "Tomorrow, 10 AM", days: 1 },
  { label: "In 3 days", days: 3 },
  { label: "Next week", days: 7 },
];

export default function FollowUpForm({ onSubmit }) {
  const [type, setType] = useState(FOLLOW_UP_TYPES[0]);
  const [notes, setNotes] = useState("");
  const [nextFollowUpAt, setNextFollowUpAt] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = { type, notes };
      if (nextFollowUpAt) payload.nextFollowUpAt = new Date(nextFollowUpAt).toISOString();
      await onSubmit(payload);
      setNotes("");
      setNextFollowUpAt("");
    } catch (err) {
      setError(err.message || "Failed to add follow-up");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <fieldset>
        <legend className="mb-1.5 block text-sm font-medium text-slate-700">Type</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {FOLLOW_UP_TYPES.map((t) => {
            const meta = TYPE_META[t] ?? { label: t, icon: "note" };
            const selected = type === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                aria-pressed={selected}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  selected
                    ? "border-blue-300 bg-blue-50 text-blue-700 ring-2 ring-blue-100"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <Icon name={meta.icon} size={16} />
                {meta.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="follow-up-notes" className="mb-1.5 block text-sm font-medium text-slate-700">
          Notes <span className="text-red-600">*</span>
        </label>
        <textarea
          id="follow-up-notes"
          required
          rows={3}
          className={FIELD_CLASS}
          placeholder="What happened, and what's the next step?"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="follow-up-next" className="mb-1.5 block text-sm font-medium text-slate-700">
          Next follow-up <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <div className="mb-2 flex flex-wrap gap-2">
          {QUICK_DATES.map(({ label, days }) => {
            const value = daysFromNowAt10(days);
            const selected = nextFollowUpAt === value;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setNextFollowUpAt(selected ? "" : value)}
                aria-pressed={selected}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  selected
                    ? "border-blue-300 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <input
          id="follow-up-next"
          type="datetime-local"
          className={FIELD_CLASS}
          value={nextFollowUpAt}
          onChange={(e) => setNextFollowUpAt(e.target.value)}
        />
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
      >
        <Icon name="check" size={16} />
        {submitting ? "Adding…" : "Add follow-up"}
      </button>
    </form>
  );
}
