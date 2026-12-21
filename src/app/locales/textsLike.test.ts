import { expect, test } from "vitest";
import type { TextsLike } from "./textsLike.ts";

// The checks are tsc's: npm run typecheck fails when a directive below has no error to expect,
// and when a line without one has an error. The run only shows the texts reach the caller as
// written.
type ArabicForm = "zero" | "one" | "two" | "few" | "many" | "other";
type Source = {
  readonly group: { readonly first: "أ"; readonly second: "ب" };
} & { readonly [Key in `athletes_${ArabicForm}`]: "لاعب" };

const group = { first: "a", second: "b" } as const;
const one = { athletes_one: "1 athlete" } as const;
const other = { athletes_other: "{{count}} athletes" } as const;

test("textsLike_whenKeysMatch_takesTheTwoEnglishPluralForms", () => {
  const texts = {
    group,
    ...one,
    ...other,
  } as const satisfies TextsLike<Source>;

  expect(texts.athletes_one).toBe("1 athlete");
});

test("textsLike_whenANestedKeyIsMissing_failsTsc", () => {
  const texts = {
    // @ts-expect-error -- `second` is missing.
    group: { first: "a" },
    ...one,
    ...other,
  } as const satisfies TextsLike<Source>;

  expect(texts.group.first).toBe("a");
});

test("textsLike_whenAKeyIsNotInTheSource_failsTsc", () => {
  const texts = {
    // @ts-expect-error -- the source has no `third`.
    group: { first: "a", second: "b", third: "c" },
    ...one,
    ...other,
  } as const satisfies TextsLike<Source>;

  expect(texts.group.first).toBe("a");
});

test("textsLike_whenAPluralFormIsMissing_failsTsc", () => {
  // @ts-expect-error -- `athletes_other` is missing.
  const texts = { group, ...one } as const satisfies TextsLike<Source>;

  expect(texts.athletes_one).toBe("1 athlete");
});
