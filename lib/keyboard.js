// True when a single-key shortcut should be ignored: the user is typing in a
// field, holding a modifier, or a dialog is open.
export function shouldIgnoreShortcut(event) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return true;
  const el = event.target;
  if (el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return true;
  return Boolean(document.querySelector('[aria-modal="true"]'));
}
