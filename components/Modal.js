"use client";

import { useEffect, useId, useRef, useState } from "react";
import Icon from "@/components/Icons";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

// Typing in any field marks the dialog as "dirty". Closing a dirty dialog
// (X, Escape, or a button marked data-dismiss) first asks to discard, so a
// half-filled form is never lost by accident. Saving still closes it as before,
// because the page unmounts the dialog itself after a successful submit.
export default function Modal({ title, description = "Enter the details below to continue.", onClose, initialFocus, children }) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const dirtyRef = useRef(false);
  const keepEditingRef = useRef(null);
  const [confirming, setConfirming] = useState(false);
  const confirmingRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    confirmingRef.current = confirming;
    if (confirming) keepEditingRef.current?.focus();
  }, [confirming]);

  function requestClose() {
    if (dirtyRef.current) setConfirming(true);
    else onCloseRef.current?.();
  }
  const requestCloseRef = useRef(requestClose);
  useEffect(() => { requestCloseRef.current = requestClose; });

  // Escape closes, Tab stays inside the dialog, the page behind doesn't
  // scroll, and focus goes back where it was when the dialog closes.
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      const preferred = initialFocus ? panel.querySelector(initialFocus) : null;
      const firstField = panel.querySelector("input, select, textarea, [contenteditable='true']");
      (preferred ?? firstField ?? panel).focus({ preventScroll: true });
    }
    const markDirty = () => { dirtyRef.current = true; };
    const onDismissClick = (event) => {
      const button = event.target instanceof Element ? event.target.closest("[data-dismiss]") : null;
      if (!button || !panel?.contains(button) || !dirtyRef.current) return;
      event.preventDefault();
      event.stopPropagation();
      setConfirming(true);
    };
    const onBeforeUnload = (event) => { if (dirtyRef.current) event.preventDefault(); };
    panel?.addEventListener("input", markDirty);
    panel?.addEventListener("change", markDirty);
    panel?.addEventListener("click", onDismissClick, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.stopPropagation();
        if (confirmingRef.current) setConfirming(false);
        else requestCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      panel?.removeEventListener("input", markDirty);
      panel?.removeEventListener("change", markDirty);
      panel?.removeEventListener("click", onDismissClick, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 backdrop-blur-[2px] sm:items-center sm:px-4 sm:py-6">
    <div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.22)] outline-none animate-[toast-in_160ms_ease-out] sm:max-h-[calc(100vh-3rem)] sm:rounded-2xl">
      <div className="sticky top-0 z-10 bg-white"><div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4"><div><h2 id={titleId} className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2>{description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}</div><button type="button" onClick={requestClose} aria-label="Close" className="-mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><Icon name="close" size={17}/></button></div>
      {confirming && <div role="alertdialog" aria-label="Discard unsaved changes?" className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-6 py-3">
        <p className="flex items-center gap-2 text-sm font-medium text-amber-900"><Icon name="alert" size={16} className="shrink-0 text-amber-600"/>Discard your unsaved changes?</p>
        <div className="flex gap-2">
          <button ref={keepEditingRef} type="button" onClick={() => setConfirming(false)} className="h-8 rounded-lg border border-amber-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-amber-100">Keep editing</button>
          <button type="button" onClick={() => onCloseRef.current?.()} className="h-8 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700">Discard</button>
        </div>
      </div>}</div>
      <div className="p-6">{children}</div>
    </div>
  </div>;
}
