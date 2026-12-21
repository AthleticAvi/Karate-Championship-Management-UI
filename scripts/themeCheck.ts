// Keeps the app's theme in step with the decided tokens, and every tier of tokens pointing at the
// one below: the theme at roles and base values, roles at base values, and only base values raw.
// The record is the [tokens] section of README.md; its tables list each name and its value.

export const sources = {
  record: "README.md",
  base: "src/design-system/base.css",
  roles: "src/design-system/roles.css",
  theme: "src/app/theme.css",
} as const;

/** The text of each source, by its key in `sources`. */
export type Sources = { readonly [key in keyof typeof sources]: string };

type Token = { readonly name: string; readonly value: string };
type Declaration = Token & { readonly file: string };

const basePrefix = "--base-";
const rolePrefix = "--role-";

// One var() of a custom property, with no fallback: a fallback would be a raw value.
const reference = /^var\(\s*(--[\w-]+)\s*\)$/;

const paletteGroup = "--base-color-";
const familyGroup = "--base-font-family-";

// A string or a comment. Comments go; strings are set aside, so a brace or a semicolon in one
// does not end a block or a declaration.
const stringOrComment = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\//g;
// A string set aside, by its index, between two private-use characters no stylesheet holds.
const setAside = /\d+/g;

/** The packages the base values import from, such as font faces: bare paths, not relative. */
export function packageImports(base: string): string[] {
  return [
    ...base
      .replace(stringOrComment, (token) =>
        token.startsWith("/*") ? "" : token,
      )
      .matchAll(/@import\s+["']([^"'./][^"']*)["']/g),
  ].map((match) => String(match[1]));
}

/**
 * Every reason the theme or the design system's tiers differ from the record and the rules.
 * `faces` holds the text of each stylesheet `packageImports` names.
 */
export function problems(text: Sources, faces: readonly string[]): string[] {
  const record = recorded(text.record);
  const parsed = {
    base: declarations(sources.base, text.base),
    roles: declarations(sources.roles, text.roles),
    theme: declarations(sources.theme, text.theme),
  };
  const base = parsed.base.declared;
  const roles = parsed.roles.declared;
  const theme = parsed.theme.declared;
  return [
    ...record.problems,
    ...Object.values(parsed).flatMap((file) => file.problems),
    ...unregistered(base, faces),
    ...duplicates([...base, ...roles, ...theme]),
    ...namedOutside(base, (name) => name.startsWith(basePrefix), "--base-*"),
    ...raw(base),
    ...namedOutside(roles, (name) => name.startsWith(rolePrefix), "--role-*"),
    ...pointing(roles, base, "a base value"),
    ...pointing(theme, [...base, ...roles], "a role or base value"),
    ...heldTwice(base),
    // Without a record, the tiers are still checked; the names and values are not.
    ...(record.tokens === undefined
      ? []
      : [
          ...names(record.tokens, theme),
          ...values(record.tokens, [...base, ...roles, ...theme]),
        ]),
  ];
}

/** The tokens the [tokens] section lists, none when it cannot be read, and why. */
function recorded(readme: string): {
  tokens: Token[] | undefined;
  problems: string[];
} {
  const section = /^## \[tokens\][^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(
    readme,
  );
  if (section?.[1] === undefined) {
    return {
      tokens: undefined,
      problems: [
        `${sources.record}: no [tokens] section, so no name or value was checked`,
      ],
    };
  }
  const rows = section[1]
    .split("\n")
    .map((line) => line.split("|").map((cell) => cell.trim()))
    // A token row starts with a backticked name; the settings table's rows do not.
    .filter(([, first]) => first?.startsWith("`--") === true);
  if (rows.length === 0) {
    return {
      tokens: undefined,
      problems: [
        `${sources.record}: the [tokens] section lists no token, so no name or value was checked`,
      ],
    };
  }
  const read = rows.map(([, first = "", second = ""]) => row(first, second));
  return {
    tokens: read.flatMap((tokens) => (Array.isArray(tokens) ? tokens : [])),
    problems: read.filter((tokens) => typeof tokens === "string"),
  };
}

/** One table row: a name, or a range such as `--a-1` to `--a-6`, and as many values. */
function row(nameCell: string, valueCell: string): Token[] | string {
  const values = [...valueCell.matchAll(/`([^`]+)`/g)].map((match) =>
    String(match[1]),
  );
  const range = /^`(--[\w-]*?)(\d+)` to `\1(\d+)`$/.exec(nameCell);
  const names = range
    ? steps(String(range[1]), Number(range[2]), Number(range[3]))
    : [...nameCell.matchAll(/`(--[\w-]+)`/g)].map((match) => String(match[1]));
  if (names.length !== values.length) {
    return `${sources.record}: the [tokens] row '${nameCell}' names ${String(names.length)} tokens and ${String(values.length)} values`;
  }
  return names.map((name, index) => ({ name, value: String(values[index]) }));
}

function steps(prefix: string, from: number, to: number): string[] {
  return [...Array(Math.max(0, to - from + 1)).keys()].map(
    (index) => `${prefix}${String(from + index)}`,
  );
}

/** The custom properties declared on :root, and any declared elsewhere, which is refused. */
function declarations(
  file: string,
  css: string,
): { declared: Declaration[]; problems: string[] } {
  const strings: string[] = [];
  const stripped = css.replace(stringOrComment, (token) => {
    if (token.startsWith("/*")) {
      return "";
    }
    strings.push(token);
    return `${String(strings.length - 1)}`;
  });
  // Each innermost block. One inside another, such as :root inside @media, is not on :root.
  const blocks = [...stripped.matchAll(/([^{};]*)\{([^{}]*)\}/g)].map(
    (match) => ({
      selector:
        depth(stripped.slice(0, match.index)) === 0
          ? String(match[1]).trim()
          : "",
      found: String(match[2])
        .split(";")
        .flatMap((part) => {
          const declaration = /^\s*(--[\w-]+)\s*:([\s\S]*)$/.exec(part);
          return declaration
            ? [
                {
                  file,
                  name: String(declaration[1]),
                  value: String(declaration[2])
                    .trim()
                    .replace(setAside, (token) =>
                      String(strings[Number(token.slice(1, -1))]),
                    ),
                },
              ]
            : [];
        }),
    }),
  );
  return {
    declared: blocks
      .filter((block) => block.selector === ":root")
      .flatMap((block) => block.found),
    problems: blocks
      .filter((block) => block.selector !== ":root")
      .flatMap((block) => block.found)
      .map(
        (declaration) =>
          `${file}: declares ${declaration.name} outside :root, where tokens are not read`,
      ),
  };
}

function depth(css: string): number {
  return css.split("{").length - css.split("}").length;
}

function duplicates(declared: readonly Declaration[]): string[] {
  return declared.flatMap((declaration, index) => {
    const first = declared.find(
      (other, before) => before < index && other.name === declaration.name,
    );
    return first
      ? [
          `${declaration.file}: declares ${declaration.name} again, first in ${first.file}`,
        ]
      : [];
  });
}

function namedOutside(
  declared: readonly Declaration[],
  allowed: (name: string) => boolean,
  pattern: string,
): string[] {
  return declared
    .filter((declaration) => !allowed(declaration.name))
    .map(
      (declaration) =>
        `${declaration.file}: ${declaration.name} is not named ${pattern}`,
    );
}

function raw(base: readonly Declaration[]): string[] {
  return base
    .filter((declaration) => /\bvar\(/i.test(declaration.value))
    .map(
      (declaration) =>
        `${declaration.file}: ${declaration.name} holds '${declaration.value}', but a base value is raw`,
    );
}

/** Each declaration is one var() of a name the tier below declares. */
function pointing(
  declared: readonly Declaration[],
  below: readonly Declaration[],
  tier: string,
): string[] {
  return declared.flatMap((declaration) => {
    const target = reference.exec(declaration.value)?.[1];
    if (target === undefined) {
      return [
        `${declaration.file}: ${declaration.name} holds '${declaration.value}', not var() of ${tier}`,
      ];
    }
    return below.some((other) => other.name === target)
      ? []
      : [
          `${declaration.file}: ${declaration.name} points at ${target}, which is not ${tier}`,
        ];
  });
}

function names(
  tokens: readonly Token[],
  theme: readonly Declaration[],
): string[] {
  return [
    ...tokens
      .filter((token) => !theme.some((other) => other.name === token.name))
      .map(
        (token) =>
          `${sources.theme}: misses ${token.name}, which [tokens] in ${sources.record} lists`,
      ),
    ...theme
      .filter((declaration) =>
        tokens.every((token) => token.name !== declaration.name),
      )
      .map(
        (declaration) =>
          `${sources.theme}: declares ${declaration.name}, which [tokens] in ${sources.record} does not list`,
      ),
  ];
}

/** Each theme name, followed through var() to its raw value, holds the recorded value. */
function values(
  tokens: readonly Token[],
  declared: readonly Declaration[],
): string[] {
  return tokens.flatMap((token) => {
    const held = resolved(token.name, declared, []);
    return held === undefined || same(held, token.value)
      ? []
      : [
          `${sources.theme}: ${token.name} comes to '${held}', but [tokens] in ${sources.record} gives '${token.value}'`,
        ];
  });
}

/** The raw value a name comes to, or undefined when it is not declared or loops. */
function resolved(
  name: string,
  declared: readonly Declaration[],
  seen: readonly string[],
): string | undefined {
  const value = declared.find(
    (declaration) => declaration.name === name,
  )?.value;
  if (value === undefined || seen.includes(name)) {
    return undefined;
  }
  const target = reference.exec(value)?.[1];
  return target === undefined
    ? value
    : resolved(target, declared, [...seen, name]);
}

/**
 * A color is held once in the palette. Other groups may repeat a value across their scales, as a
 * text size and a space step can; that is reviewed, not checked.
 */
function heldTwice(base: readonly Declaration[]): string[] {
  const palette = base.filter((declaration) =>
    declaration.name.startsWith(paletteGroup),
  );
  return palette.flatMap((declaration, index) => {
    const first = palette.find(
      (other, before) => before < index && same(other.value, declaration.value),
    );
    return first
      ? [
          `${declaration.file}: ${declaration.name} holds the color of ${first.name}`,
        ]
      : [];
  });
}

/**
 * The first family of each font names a face an imported stylesheet registers, or the browser
 * falls back without a word. The families after it are that fallback, from the machine.
 */
function unregistered(
  base: readonly Declaration[],
  faces: readonly string[],
): string[] {
  const registered = faces.flatMap((face) =>
    [...face.matchAll(/font-family:\s*(["'])(.*?)\1/g)].map((match) =>
      String(match[2]),
    ),
  );
  return base
    .filter((declaration) => declaration.name.startsWith(familyGroup))
    .filter(
      (declaration) => !registered.includes(firstFamily(declaration.value)),
    )
    .map(
      (declaration) =>
        `${declaration.file}: ${declaration.name} names ${declaration.value}, which no imported font face registers`,
    );
}

/** The first name of a font-family list, without its quotes. */
function firstFamily(list: string): string {
  const quoted = /^(["'])(.*?)\1/.exec(list)?.[2];
  return quoted ?? String(list.split(",")[0]).trim();
}

/** Two values are the same regardless of case, as a hex color is. */
function same(held: string, value: string): boolean {
  return held.toLowerCase() === value.toLowerCase();
}
