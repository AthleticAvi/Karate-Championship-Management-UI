// The shape useSyncExternalStore reads: https://react.dev/reference/react/useSyncExternalStore

export type ReadableStore<T> = {
  /** Adds the listener and returns the function that removes it. */
  readonly subscribe: (listener: () => void) => () => void;
  /** The same immutable value until the store changes. */
  readonly getSnapshot: () => T;
};

export type Store<T> = ReadableStore<T> & {
  readonly set: (next: T) => void;
};

export function createStore<T>(initial: T): Store<T> {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  return {
    subscribe: (listener) => {
      // Wrapped, so the same function subscribed twice is two subscriptions.
      const notify = () => {
        listener();
      };
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    getSnapshot: () => snapshot,
    set: (next) => {
      if (Object.is(next, snapshot)) {
        return;
      }
      snapshot = next;
      listeners.forEach((notify) => {
        notify();
      });
    },
  };
}
