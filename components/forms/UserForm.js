"use client";

import { useState } from "react";
import { ROLES, ROLE_LABELS } from "@/lib/constants";
import { Alert, buttonClass, inputClass, selectClass } from "@/components/ui";
import { PasswordInput } from "@/components/Interactive";

const FIELD_CLASS = inputClass;

export default function UserForm({ onSubmit, onCancel, allowedRoles = Object.values(ROLES) }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", role: ROLES.SALES });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await onSubmit(form);
    } catch (err) {
      setError(err.message || "Failed to create user");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="uf-name" className="mb-1.5 block text-sm font-medium text-slate-700">Name<span className="ml-0.5 text-red-600">*</span></label>
        <input
          id="uf-name"
          required
          className={FIELD_CLASS}
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="uf-email" className="mb-1.5 block text-sm font-medium text-slate-700">Email<span className="ml-0.5 text-red-600">*</span></label>
        <input
          id="uf-email"
          required
          type="email"
          className={FIELD_CLASS}
          value={form.email}
          onChange={(e) => update("email", e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="uf-password" className="mb-1.5 block text-sm font-medium text-slate-700">Password<span className="ml-0.5 text-red-600">*</span></label>
        <PasswordInput
          id="uf-password"
          required
          minLength={12}
          autoComplete="new-password"
          className={FIELD_CLASS}
          value={form.password}
          onChange={(e) => update("password", e.target.value)}
        />
        <p className="mt-1 text-xs text-slate-500">At least 12 characters.</p>
      </div>
      <div>
        <label htmlFor="uf-role" className="mb-1.5 block text-sm font-medium text-slate-700">Role<span className="ml-0.5 text-red-600">*</span></label>
        <select
          id="uf-role"
          className={selectClass}
          value={form.role}
          onChange={(e) => update("role", e.target.value)}
        >
          {allowedRoles.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </div>

      {error && <Alert>{error}</Alert>}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          data-dismiss
          onClick={onCancel}
          className={buttonClass({ variant: "secondary" })}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className={buttonClass({ variant: "primary" })}
        >
          {submitting ? "Creating…" : "Create user"}
        </button>
      </div>
    </form>
  );
}
