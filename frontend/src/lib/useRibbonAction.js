import { useEffect, useRef } from "react";

/**
 * Subscribes to the global "esm:action" CustomEvent emitted by RibbonBar.
 * Handler is kept fresh via ref so stale closures don't fire.
 *
 * Usage:
 *   useRibbonAction((key, evt) => {
 *     if (key === "studies.new") openDialog();
 *     if (key.startsWith("studies.view.")) setView(key);
 *   });
 */
export function useRibbonAction(handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const fn = (e) => ref.current?.(e.detail?.key, e);
    document.addEventListener("esm:action", fn);
    return () => document.removeEventListener("esm:action", fn);
  }, []);
}
