import { createStore, type ReadableStore } from "./store.ts";

/** A list as a screen shows it. */
export type Listing<T> =
  | { readonly kind: "loading" }
  // Nothing to show: no load has succeeded yet, and the last one failed.
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly items: readonly T[];
      /** The last load failed, so the items may be old. */
      readonly isStale: boolean;
    };

export type ListingStore<T> = ReadableStore<Listing<T>> & {
  /** Reads the whole list again. Resolves once this load has ended, however it ended. */
  readonly reload: () => Promise<void>;
};

/** A list the backend owns, read whole. Items on screen stay there while it is read again. */
export function createListingStore<T>(
  load: () => Promise<readonly T[]>,
  reportError: (error: unknown) => void,
): ListingStore<T> {
  const { subscribe, getSnapshot, set } = createStore<Listing<T>>({
    kind: "loading",
  });
  let latest = 0;
  return {
    subscribe,
    getSnapshot,
    reload: async () => {
      latest += 1;
      const ticket = latest;
      if (getSnapshot().kind === "failed") {
        set({ kind: "loading" });
      }
      try {
        const items = await load();
        // A later load reads a later state, whichever answers first.
        if (ticket === latest) {
          set({ kind: "loaded", items, isStale: false });
        }
      } catch (error) {
        reportError(error);
        if (ticket === latest) {
          const current = getSnapshot();
          set(
            current.kind === "loaded"
              ? { ...current, isStale: true }
              : { kind: "failed" },
          );
        }
      }
    },
  };
}
