/** The plural categories a language can have: each is the suffix of one key per form. */
type PluralForm = "zero" | "one" | "two" | "few" | "many" | "other";

/**
 * The keys an English text module must hold to match `Source`, a text for each. A plural is the
 * exception: whatever forms the source language has, English has two, `_one` and `_other`.
 */
export type TextsLike<Source> = {
  readonly [
    Key in keyof Source as Key extends `${infer Name}_${PluralForm}`
      ? `${Name}_${"one" | "other"}`
      : Key
  ]: Source[Key] extends string ? string : TextsLike<Source[Key]>;
};
