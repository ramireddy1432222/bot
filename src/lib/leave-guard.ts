/**
 * Lets a page with unsaved changes stop the dashboard from navigating away.
 *
 * The page sets a guard while it has unsaved changes; the dashboard sends every
 * move (Home, the back arrow, another module, signing out) through `leave()`.
 * The guard decides: return true to hold the move (e.g. while asking "Leave
 * without saving?") and call `proceed` later to go on; return false to let it pass.
 */
type LeaveGuard = (proceed: () => void) => boolean;

let current: LeaveGuard | null = null;

/** Sets the guard; returns a function that removes it (for a useEffect cleanup). */
export function setLeaveGuard(guard: LeaveGuard): () => void {
  current = guard;
  return () => {
    if (current === guard) current = null;
  };
}

/** Runs `go` now, or once the guard lets it. */
export function leave(go: () => void) {
  const guard = current;
  if (guard && guard(go)) return;
  go();
}
