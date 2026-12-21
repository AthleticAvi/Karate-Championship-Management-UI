import { expect, test } from "vitest";
import { createStore } from "./store.ts";

test("getSnapshot_noChange_returnsTheSameValue", () => {
  const store = createStore({ count: 0 });

  expect(store.getSnapshot()).toBe(store.getSnapshot());
});

test("set_newValue_isReadByTheListenersItNotifies", () => {
  const store = createStore("old");
  const seen: string[] = [];
  store.subscribe(() => {
    seen.push(store.getSnapshot());
  });

  store.set("new");

  expect(seen).toEqual(["new"]);
});

test("set_sameValue_notifiesNobody", () => {
  const value = { count: 0 };
  const store = createStore(value);
  let calls = 0;
  store.subscribe(() => {
    calls += 1;
  });

  store.set(value);

  expect(calls).toBe(0);
});

test("subscribe_sameListenerTwice_oneUnsubscribeLeavesTheOther", () => {
  const store = createStore(0);
  let calls = 0;
  const listener = () => {
    calls += 1;
  };
  const unsubscribe = store.subscribe(listener);
  store.subscribe(listener);

  unsubscribe();
  store.set(1);

  expect(calls).toBe(1);
});
