import { createStore, type ReadableStore } from "./store.ts";

/** The id of the bout this control window scores, or undefined while none is chosen. */
export type ChosenBoutStore = ReadableStore<string | undefined> & {
  readonly choose: (boutId: string) => void;
  readonly clear: () => void;
};

// Outside the views, so it outlives them: a 401 unmounts them all, and scoring resumes on the
// same bout after the next sign-in. In this page's memory, so a reload clears it.
export function createChosenBoutStore(): ChosenBoutStore {
  const { subscribe, getSnapshot, set } = createStore<string | undefined>(
    undefined,
  );
  return {
    subscribe,
    getSnapshot,
    choose: set,
    clear: () => {
      set(undefined);
    },
  };
}
