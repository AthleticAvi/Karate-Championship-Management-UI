import { expect, test, vi } from "vitest";
import { createListingStore } from "./listingStore.ts";

type Load = {
  readonly resolve: (items: readonly string[]) => void;
  readonly reject: (error: Error) => void;
};

function aStore() {
  const loads: Load[] = [];
  const reportError = vi.fn();
  const store = createListingStore(
    () =>
      new Promise<readonly string[]>((resolve, reject) => {
        loads.push({ resolve, reject });
      }),
    reportError,
  );
  return { store, loads, reportError };
}

test("listing_new_isLoading", () => {
  expect(aStore().store.getSnapshot()).toEqual({ kind: "loading" });
});

test("reload_answered_holdsTheItems", async () => {
  const { store, loads } = aStore();

  const done = store.reload();
  loads[0]?.resolve(["a"]);
  await done;

  const loaded = store.getSnapshot();
  expect(loaded).toEqual({ kind: "loaded", items: ["a"], isStale: false });
  expect(store.getSnapshot()).toBe(loaded);
});

test("reload_firstFails_isFailedAndReported", async () => {
  const { store, loads, reportError } = aStore();
  const error = new Error("no answer");

  const done = store.reload();
  loads[0]?.reject(error);
  await done;

  expect(store.getSnapshot()).toEqual({ kind: "failed" });
  expect(reportError).toHaveBeenCalledWith(error);
});

test("reload_afterAFailure_isLoadingAgain", async () => {
  const { store, loads } = aStore();
  const done = store.reload();
  loads[0]?.reject(new Error("no answer"));
  await done;

  void store.reload();

  expect(store.getSnapshot()).toEqual({ kind: "loading" });
});

test("reload_failsLater_keepsTheItemsAsStale", async () => {
  const { store, loads } = aStore();
  const first = store.reload();
  loads[0]?.resolve(["a"]);
  await first;

  const second = store.reload();
  expect(store.getSnapshot()).toMatchObject({ items: ["a"], isStale: false });
  loads[1]?.reject(new Error("no answer"));
  await second;

  expect(store.getSnapshot()).toEqual({
    kind: "loaded",
    items: ["a"],
    isStale: true,
  });
});

test.each(["answer", "failure"])(
  "reload_earlierLoadEndsLast_its%sIsIgnored",
  async (ending) => {
    const { store, loads } = aStore();
    const first = store.reload();
    const second = store.reload();
    loads[1]?.resolve(["new"]);
    await second;

    if (ending === "answer") {
      loads[0]?.resolve(["old"]);
    } else {
      loads[0]?.reject(new Error("no answer"));
    }
    await first;

    expect(store.getSnapshot()).toEqual({
      kind: "loaded",
      items: ["new"],
      isStale: false,
    });
  },
);
