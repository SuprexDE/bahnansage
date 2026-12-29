import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";

function matches(): boolean {
  return "matchMedia" in window && window.matchMedia(query).matches;
}

function subscribe(changed: () => void) {
  if (!("matchMedia" in window)) {
    return () => undefined;
  }
  const list = window.matchMedia(query);
  list.addEventListener("change", changed);
  return () => {
    list.removeEventListener("change", changed);
  };
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, matches);
}
