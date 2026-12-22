import { expect, test, vi } from "vitest";
import { createChosenBoutStore } from "./chosenBoutStore.ts";

test("chosenBout_new_isNone", () => {
  expect(createChosenBoutStore().getSnapshot()).toBeUndefined();
});

test("choose_aBout_holdsItsIdAndTellsTheReaders", () => {
  const store = createChosenBoutStore();
  const listener = vi.fn();
  store.subscribe(listener);

  store.choose("bout-1");

  expect(store.getSnapshot()).toBe("bout-1");
  expect(listener).toHaveBeenCalledOnce();
});

test("clear_chosen_isNoneAgain", () => {
  const store = createChosenBoutStore();
  store.choose("bout-1");

  store.clear();

  expect(store.getSnapshot()).toBeUndefined();
});
