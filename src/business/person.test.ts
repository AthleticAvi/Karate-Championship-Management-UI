import { expect, test } from "vitest";
import {
  comparableName,
  findByName,
  findNamesake,
  inNameOrder,
  nameProblem,
  readWeight,
} from "./person.ts";

function people(...names: readonly string[]) {
  return names.map((name) => ({ id: `id-${name}`, name }));
}

function found(typed: string, ...names: readonly string[]) {
  return findByName(names, typed, (name) => name);
}

test.each([
  ["", "missing"],
  ["   ", "missing"],
  ["أحمد", undefined],
  ["ا".repeat(100), undefined],
  ["ا".repeat(101), "tooLong"],
])("nameProblem_%s_is%s", (name, problem) => {
  expect(nameProblem(name)).toBe(problem);
});

test.each([
  ["", undefined],
  ["  ", undefined],
  ["45", 45],
  [" 45.5 ", 45.5],
  ["45,5", 45.5],
  ["٤٥٫٥", 45.5],
  ["۴۵", 45],
  ["250", 250],
])("readWeight_%s_reads%s", (typed, kg) => {
  expect(readWeight(typed)).toEqual({ kind: "read", kg });
});

test.each(["0", "-4", "250.1", "4.", "1e2", "ثقيل", "4 5"])(
  "readWeight_%s_isInvalid",
  (typed) => {
    expect(readWeight(typed)).toEqual({ kind: "invalid" });
  },
);

test.each([
  ["أحمد", "احمد"],
  ["آدم", "ادم"],
  ["إياد", "اياد"],
  ["ٱلاء", "الاء"],
  ["فاطمة", "فاطمه"],
  ["مصطفى", "مصطفي"],
  ["علی", "علي"],
  ["کريم", "كريم"],
  ["مُحَمَّد", "محمد"],
  ["محـــمد", "محمد"],
  ["عبد الرحمن", "عبدالرحمن"],
  ["Omar", "omar"],
])("comparableName_%s_isTheSameAs%s", (one, other) => {
  expect(comparableName(one)).toBe(comparableName(other));
});

test("comparableName_differentNames_stayApart", () => {
  expect(comparableName("سالم")).not.toBe(comparableName("سليم"));
});

test("findByName_nothingTyped_keepsEveryone", () => {
  expect(found(" ", "سالم", "أحمد")).toEqual(["سالم", "أحمد"]);
});

test("findByName_wordsInAnyOrder_findsTheNameWithAll", () => {
  expect(found("علي احمد", "أحمد محمد علي", "أحمد سالم")).toEqual([
    "أحمد محمد علي",
  ]);
});

test("findByName_aNameThatStartsWithIt_comesFirst", () => {
  expect(found("علي", "أحمد علي", "سالم", "علي حسن")).toEqual([
    "علي حسن",
    "أحمد علي",
  ]);
});

test("findNamesake_sameNameTypedAnotherWay_isFound", () => {
  const [ahmad] = people("أحمد علي");

  expect(findNamesake(people("سالم", "أحمد علي"), "احمد  علي")).toEqual(ahmad);
});

test("findNamesake_theOneBeingEdited_isNotTheirOwn", () => {
  expect(findNamesake(people("أحمد"), "أحمد", "id-أحمد")).toBeUndefined();
});

test("findNamesake_nothingTyped_isNobody", () => {
  expect(findNamesake(people("أحمد", "ـ"), " ")).toBeUndefined();
});

test("inNameOrder_hamzaAndLatin_sortAsAReaderExpects", () => {
  // By character code إياد comes before أمير's neighbors and Omar before them all.
  const sorted = inNameOrder(people("Omar", "بدر", "امجد", "أنس", "احمد"));

  expect(sorted.map(({ name }) => name)).toEqual([
    "احمد",
    "امجد",
    "أنس",
    "بدر",
    "Omar",
  ]);
});
