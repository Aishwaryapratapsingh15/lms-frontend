import { apiFetch } from "./client";

const query = (params) => {
  const search = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
  const text = search.toString();
  return text ? `?${text}` : "";
};

export const sendHeartbeat = () => apiFetch("/activity/heartbeat", { method: "POST" });
export const getActivityOverview = (date) => apiFetch(`/activity/overview${query({ date })}`);
export const getUserActivity = (id, { from, to } = {}) => apiFetch(`/activity/users/${id}${query({ from, to })}`);
