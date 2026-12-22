import { useSyncExternalStore } from "react";

function subscribe(listener: () => void): () => void {
  window.addEventListener("focus", listener);
  window.addEventListener("blur", listener);
  return () => {
    window.removeEventListener("focus", listener);
    window.removeEventListener("blur", listener);
  };
}

function getSnapshot(): boolean {
  return document.hasFocus();
}

/** Whether the keys reach this window: with two windows open, a click on the other takes them away. */
export function useHasFocus(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot);
}
