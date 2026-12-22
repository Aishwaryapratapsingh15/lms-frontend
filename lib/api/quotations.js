import { apiFetch, apiFetchBlob } from "./client";

export const listQuotations = (leadId) => apiFetch(`/quotations?leadId=${encodeURIComponent(leadId)}`);
export const getQuotation = (id) => apiFetch(`/quotations/${id}`);
export const createQuotation = (payload) => apiFetch("/quotations", { method: "POST", body: payload });
export const updateQuotation = (id, payload) => apiFetch(`/quotations/${id}`, { method: "PATCH", body: payload });
export const duplicateQuotation = (id) => apiFetch(`/quotations/${id}/duplicate`, { method: "POST" });
export const updateQuotationStatus = (id, status) => apiFetch(`/quotations/${id}/status`, { method: "PATCH", body: { status } });
export const deleteQuotation = (id) => apiFetch(`/quotations/${id}`, { method: "DELETE" });
export const sendQuotation = (id, payload) => apiFetch(`/quotations/${id}/send`, { method: "POST", body: payload });
export const getQuotationPdf = (id) => apiFetchBlob(`/quotations/${id}/pdf`);
