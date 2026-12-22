import { apiFetch } from "./client";

export const getEmailSettings = () => apiFetch("/settings/email");
export const updateEmailSettings = (payload) =>
  apiFetch("/settings/email", { method: "PATCH", body: payload });
export const getCompanyProfile = () => apiFetch("/settings/company");
export const updateCompanyProfile = (payload) => apiFetch("/settings/company", { method: "PATCH", body: payload });
