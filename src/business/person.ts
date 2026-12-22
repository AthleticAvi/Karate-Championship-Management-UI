// An athlete or a referee as the admin registers them, and how one is found by name.

export type PersonKind = "athletes" | "referees";

/** What the admin enters. `weightKg` is an athlete's only, and absent while it is not known. */
export type PersonDetails = {
  readonly name: string;
  readonly weightKg?: number | undefined;
};

export type Person = PersonDetails & { readonly id: string };

/** `unavailable`: no usable answer, so whether it was saved is not known. */
export type SaveOutcome = "saved" | "refused" | "notFound" | "unavailable";

/** `inUse`: a bout names them, so they stay. */
export type DeleteOutcome = "deleted" | "inUse" | "unavailable";

// The backend's limits, in its API description.
const longestName = 100;
const heaviestKg = 250;

export function nameProblem(name: string): "missing" | "tooLong" | undefined {
  const { length } = name.trim();
  if (length === 0) {
    return "missing";
  }
  return length > longestName ? "tooLong" : undefined;
}

/** `kg` is undefined for an empty field: the weight is optional. */
export type WeightReading =
  | { readonly kind: "read"; readonly kg: number | undefined }
  | { readonly kind: "invalid" };

/** Reads a weight typed with Western or Arabic digits, and any of their decimal marks. */
export function readWeight(typed: string): WeightReading {
  const text = typed
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x06_60))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06_f0))
    .replace(/[,،٫]/, ".");
  if (text === "") {
    return { kind: "read", kg: undefined };
  }
  const kg = /^\d+(\.\d+)?$/.test(text) ? Number(text) : 0;
  return kg > 0 && kg <= heaviestKg
    ? { kind: "read", kg }
    : { kind: "invalid" };
}

/**
 * A name as it is compared: the ways one Arabic name is commonly typed come out the same. Hamza
 * and vowel marks go, as do the stretch mark, letter case and spaces, so عبد الرحمن is عبدالرحمن.
 */
export function comparableName(name: string): string {
  return (
    name
      // Splits أ into ا and a mark: https://www.unicode.org/reports/tr15/
      .normalize("NFKD")
      .replace(/[\p{M}\s\u0640]/gu, "")
      .replace(/ٱ/g, "ا")
      .replace(/[ىی]/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ک/g, "ك")
      .toLowerCase()
  );
}

/**
 * The items whose name holds every word typed, in any order. Those starting with what was typed
 * come first; the order is otherwise kept.
 */
export function findByName<T>(
  items: readonly T[],
  typed: string,
  nameOf: (item: T) => string,
): readonly T[] {
  const whole = comparableName(typed);
  if (whole === "") {
    return items;
  }
  const words = typed
    .split(/\s+/)
    .map(comparableName)
    .filter((word) => word !== "");
  const found = items
    .map((item) => ({ item, name: comparableName(nameOf(item)) }))
    .filter(({ name }) => words.every((word) => name.includes(word)));
  return [
    ...found.filter(({ name }) => name.startsWith(whole)),
    ...found.filter(({ name }) => !name.startsWith(whole)),
  ].map(({ item }) => item);
}

/** Someone else already registered under this name, however it was typed. */
export function findNamesake(
  people: readonly Person[],
  name: string,
  exceptId?: string,
): Person | undefined {
  const compared = comparableName(name);
  return compared === ""
    ? undefined
    : people.find(
        (person) =>
          person.id !== exceptId && comparableName(person.name) === compared,
      );
}

const alphabet = new Intl.Collator(["ar", "en"], { numeric: true });

/** In alphabetical order, Arabic first. The backend's order follows character codes. */
export function inNameOrder(people: readonly Person[]): readonly Person[] {
  return people.toSorted((one, other) =>
    alphabet.compare(one.name, other.name),
  );
}
