// Keeps the app's names and themes in step with the decided tokens, and every tier of tokens pointing
// at the one below: the names at roles and base values, a theme and a corner style at base values,
// and only base values raw, but for a theme's own arrangement of the board.
// A theme is whole: it fills every role the others fill.
// The record is the [tokens] section of README.md; its tables list each name and its values.

export const sources = {
  record: "README.md",
  base: "src/design-system/base.css",
  names: "src/app/theme.css",
  corners: "src/app/corners.css",
} as const;

/** Where the settings list the themes and the corner styles. */
export const settingsFile = "src/business/settings.ts";

/**
 * The options a list of the settings holds, such as `themes`, read from its text: a script may not
 * import from the app. Throws when there is no such list, or the check would pass on nothing.
 */
export function optionsIn(settings: string, list: string): string[] {
  const found = new RegExp(`^export const ${list} = \\[([^\\]]*)\\]`, "m").exec(
    settings,
  );
  const options = [...String(found?.[1]).matchAll(/"([^"]+)"/g)].map((match) =>
    String(match[1]),
  );
  if (options.length === 0) {
    throw new Error(`${settingsFile} has no list named ${list}`);
  }
  return options;
}

/** Where a theme of this name has its values. */
export function themeFile(name: string): string {
  return `src/app/themes/${name}.css`;
}

/** The text of each source, by its key in `sources`, and what is written next to them. */
export type Sources = {
  readonly [key in keyof typeof sources]: string;
} & {
  /** Each theme of the settings by its name, the default first; undefined when it has no file. */
  readonly themes: Readonly<Record<string, string | undefined>>;
  /** The corner styles of the settings, the default first. */
  readonly cornerStyles: readonly string[];
  /** The stylesheets and scripts that draw with the names, by path. */
  readonly components: Readonly<Record<string, string>>;
};

type Token = { readonly name: string; readonly value: string };
type Declaration = Token & { readonly file: string };
/** A row of the record: a name, and its value under each heading of its table. */
type Recorded = {
  readonly name: string;
  readonly values: Readonly<Record<string, string>>;
};
/** What a page can have on: a theme or a corner style, and the declarations it brings. */
type Profile = {
  readonly name: string;
  readonly declared: readonly Declaration[];
};

type Profiles = {
  readonly found: readonly Profile[];
  readonly problems: readonly string[];
};

const basePrefix = "--base-";
const rolePrefix = "--role-";
// The heading of a value that holds unless the table of what is on gives another.
const always = "Value";
// The names a theme may give a raw list of its own: the board's arrangement.
const arrangement = ["--board-rows", "--half-columns"];
const namesSelector = ":where(:root, [data-theme])";

// One var() of a custom property, with no fallback: a fallback would be a raw value.
const reference = /^var\(\s*(--[\w-]+)\s*\)$/;

const hasVar = /\bvar\(/i;

const paletteGroup = "--base-color-";
const familyGroup = "--base-font-family-";

// A string or a comment. Comments go; strings are set aside, so a brace or a semicolon in one
// does not end a block or a declaration.
const stringOrComment = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\//g;
// A string set aside, by its index, between two private-use characters no stylesheet holds.
const setAside = /\ue000\d+\ue000/g;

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
 * Every reason the names, the themes or the design system's values differ from the record and the
 * rules. `faces` holds the text of each stylesheet `packageImports` names.
 */
export function problems(text: Sources, faces: readonly string[]): string[] {
  const record = recorded(text.record);
  const baseFile = declarations(sources.base, text.base, [":root"]);
  const namesFile = declarations(sources.names, text.names, [namesSelector]);
  const base = declaredOn(baseFile, ":root");
  const names = declaredOn(namesFile, namesSelector);
  const themes = themeProfiles(text.themes);
  const corners = cornerProfiles(text.cornerStyles, text.corners);
  const roles = [...themes.found, ...corners.found].flatMap(
    ({ declared }) => declared,
  );
  return [
    ...record.problems,
    ...baseFile.problems,
    ...namesFile.problems,
    ...themes.problems,
    ...corners.problems,
    // The base values can hold a face of their own too.
    ...unregistered(base, [...faces, text.base]),
    ...duplicates([...base, ...names]),
    ...namedOutside(base, (name) => name.startsWith(basePrefix), "--base-*"),
    ...raw(base),
    ...[...themes.found, ...corners.found].flatMap(({ declared }) => [
      ...duplicates(declared),
      ...pointing(
        declared.filter((declaration) => !isOwnList(declaration)),
        base,
        "a base value",
      ),
    ]),
    // A theme may also set a component's own name; a corner style only fills roles.
    ...namedOutside(
      themes.found.flatMap(({ declared }) => declared),
      (name) =>
        name.startsWith(rolePrefix) ||
        names.some((declaration) => declaration.name === name),
      `--role-*, nor as a name of ${sources.names}`,
    ),
    ...namedOutside(
      corners.found.flatMap(({ declared }) => declared),
      (name) => name.startsWith(rolePrefix),
      "--role-*",
    ),
    ...incomplete(themes.found),
    ...unfilled(corners.found, themes.found),
    ...pointing(names, [...base, ...roles], "a role or base value"),
    ...unusedRoles(roles, names),
    ...heldTwice(base),
    ...undeclared(text.components, names),
    // Without a record, the tiers are still checked; the names and values are not.
    ...(record.tokens === undefined
      ? []
      : [
          ...listed(record.tokens, names),
          ...values(record.tokens, base, names, themes.found, corners.found),
        ]),
  ];
}

/** Each theme from its own file, and what is wrong with them. */
function themeProfiles(texts: Sources["themes"]): Profiles {
  const read = Object.entries(texts).map(([name, css], index) => {
    const file = themeFile(name);
    if (css === undefined) {
      return {
        name,
        declared: [],
        problems: [`${file}: missing, though the settings offer '${name}'`],
      };
    }
    // The first is the default, also for a page that names none.
    const selector =
      (index === 0 ? ":root:not([data-theme]), " : "") +
      `[data-theme="${name}"]`;
    const parsed = declarations(file, css, [selector]);
    return {
      name,
      declared: declaredOn(parsed, selector),
      problems: [
        ...parsed.problems,
        ...(/\bcolor-scheme\s*:/.test(css)
          ? []
          : [
              `${file}: gives no color-scheme, which the browser's own parts follow`,
            ]),
      ],
    };
  });
  return {
    found: read.map(({ name, declared }) => ({ name, declared })),
    problems: read.flatMap((profile) => profile.problems),
  };
}

/** Each corner style from its block in the one file. The first is the theme's own, with no block. */
function cornerProfiles(styles: readonly string[], css: string): Profiles {
  const selectorOf = (name: string) =>
    `:root[data-corners="${name}"], [data-corners="${name}"] [data-theme]`;
  const parsed = declarations(
    sources.corners,
    css,
    styles.slice(1).map(selectorOf),
  );
  return {
    found: styles.map((name) => ({
      name,
      declared: declaredOn(parsed, selectorOf(name)),
    })),
    problems: parsed.problems,
  };
}

/** A role a corner style changes that no theme fills: misspelled in one of them. */
function unfilled(
  corners: readonly Profile[],
  themes: readonly Profile[],
): string[] {
  const filled = themes
    .flatMap(({ declared }) => declared)
    .map(({ name }) => name);
  return corners.flatMap(({ name: style, declared }) =>
    declared
      .filter(({ name }) => name.startsWith(rolePrefix))
      .filter(({ name }) => !filled.includes(name))
      .map(({ name }) => `'${style}' changes ${name}, which no theme fills`),
  );
}

/** A role one profile fills and another does not: missed there, or misspelled in either. */
function incomplete(found: readonly Profile[]): string[] {
  const filled = found
    .flatMap(({ declared }) => declared)
    .filter(({ name }) => name.startsWith(rolePrefix));
  const roles = [...new Set(filled.map(({ name }) => name))];
  return found
    .filter(({ declared }) => declared.length > 0)
    .flatMap((profile) =>
      roles
        .filter((role) => profile.declared.every(({ name }) => name !== role))
        .map(
          (role) =>
            `'${profile.name}' gives no ${role}, which '${String(
              found.find(({ declared }) =>
                declared.some(({ name }) => name === role),
              )?.name,
            )}' does`,
        ),
    );
}

function unusedRoles(
  roles: readonly Declaration[],
  names: readonly Declaration[],
): string[] {
  const used = names.map(({ value }) => reference.exec(value)?.[1]);
  return [...new Set(roles.map(({ name }) => name))]
    .filter((role) => role.startsWith(rolePrefix) && !used.includes(role))
    .map((role) => `${sources.names}: no name points at ${role}`);
}

/**
 * A name a component draws with that the names do not hold: the browser drops the declaration
 * without a word. One a component sets itself is its own business, and one with a fallback is safe.
 */
function undeclared(
  components: Readonly<Record<string, string>>,
  names: readonly Declaration[],
): string[] {
  const own = Object.values(components).flatMap((text) =>
    [...text.matchAll(/(?<![\w-])(--[\w-]+)"?\s*:/g)].map((match) =>
      String(match[1]),
    ),
  );
  const known = new Set([...own, ...names.map(({ name }) => name)]);
  return Object.entries(components).flatMap(([file, text]) =>
    [
      ...new Set(
        [...text.matchAll(/\bvar\(\s*(--[\w-]+)\s*\)/g)].map((match) =>
          String(match[1]),
        ),
      ),
    ]
      .filter((name) => !known.has(name))
      .map((name) => `${file}: draws with ${name}, which nothing declares`),
  );
}

/** The tokens the [tokens] section lists, none when it cannot be read, and why. */
function recorded(readme: string): {
  tokens: Recorded[] | undefined;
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
  const lines = section[1]
    .split("\n")
    .map((line) => line.split("|").map((cell) => cell.trim()));
  const rows = lines
    .map(([, first = "", ...cells], index) => ({
      first,
      cells,
      // The headings of the table it is in: the last ones above it.
      headings:
        lines
          .slice(0, index)
          .findLast(([, heading]) => heading === "Token")
          ?.slice(2) ?? [],
    }))
    // A token row starts with a backticked name; the settings table's rows do not.
    .filter(({ first }) => first.startsWith("`--"));
  if (rows.length === 0) {
    return {
      tokens: undefined,
      problems: [
        `${sources.record}: the [tokens] section lists no token, so no name or value was checked`,
      ],
    };
  }
  const read = rows.map(({ first, cells, headings }) =>
    row(first, cells, headings),
  );
  return {
    tokens: read.flatMap((tokens) => (Array.isArray(tokens) ? tokens : [])),
    problems: read.filter((tokens) => typeof tokens === "string"),
  };
}

/**
 * One table row: a name, or a range such as `--a-1` to `--a-6`, and as many values under each
 * heading but the last, which says what it is for.
 */
function row(
  nameCell: string,
  cells: readonly string[],
  headings: readonly string[],
): Recorded[] | string {
  const range = /^`(--[\w-]*?)(\d+)` to `\1(\d+)`$/.exec(nameCell);
  const names = range
    ? steps(String(range[1]), Number(range[2]), Number(range[3]))
    : [...nameCell.matchAll(/`(--[\w-]+)`/g)].map((match) => String(match[1]));
  const columns = headings
    .slice(0, headings.indexOf("Use"))
    .map((heading, index) => ({
      heading,
      values: [...String(cells[index]).matchAll(/`([^`]+)`/g)].map((match) =>
        String(match[1]),
      ),
    }));
  const uneven = columns.find(({ values }) => values.length !== names.length);
  if (columns.length === 0) {
    return `${sources.record}: the [tokens] row '${nameCell}' is in no table with the headings Token and Use`;
  }
  if (uneven !== undefined) {
    return `${sources.record}: the [tokens] row '${nameCell}' names ${String(names.length)} tokens and ${String(uneven.values.length)} values`;
  }
  return names.map((name, index) => ({
    name,
    values: Object.fromEntries(
      columns.map(({ heading, values }) => [heading, String(values[index])]),
    ),
  }));
}

function steps(prefix: string, from: number, to: number): string[] {
  return [...Array(Math.max(0, to - from + 1)).keys()].map(
    (index) => `${prefix}${String(from + index)}`,
  );
}

type Parsed = {
  readonly blocks: readonly {
    readonly selector: string;
    readonly found: readonly Declaration[];
  }[];
  readonly problems: readonly string[];
};

/** The custom properties each block declares, and any outside the selectors allowed. */
function declarations(
  file: string,
  css: string,
  allowed: readonly string[],
): Parsed {
  const strings: string[] = [];
  const stripped = css.replace(stringOrComment, (token) => {
    if (token.startsWith("/*")) {
      return "";
    }
    strings.push(token);
    return `\ue000${String(strings.length - 1)}\ue000`;
  });
  const restored = (part: string) =>
    part
      .trim()
      .replace(setAside, (token) =>
        String(strings[Number(token.slice(1, -1))]),
      );
  // Each innermost block. One inside another, such as :root inside @media, is not on :root.
  const blocks = [...stripped.matchAll(/([^{};]*)\{([^{}]*)\}/g)].map(
    (match) => ({
      selector:
        depth(stripped.slice(0, match.index)) === 0
          ? restored(String(match[1])).replace(/\s+/g, " ")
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
                  value: restored(String(declaration[2])),
                },
              ]
            : [];
        }),
    }),
  );
  return {
    blocks,
    problems: blocks
      .filter(({ selector }) => !allowed.includes(selector))
      .flatMap(({ found }) => found)
      .map(
        ({ name }) =>
          `${file}: declares ${name} outside ${allowed.join(" or ")}, where it is not read`,
      ),
  };
}

function declaredOn({ blocks }: Parsed, selector: string): Declaration[] {
  return blocks
    .filter((block) => block.selector === selector)
    .flatMap(({ found }) => found);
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
    .filter((declaration) => hasVar.test(declaration.value))
    .map(
      (declaration) =>
        `${declaration.file}: ${declaration.name} holds '${declaration.value}', but a base value is raw`,
    );
}

/** A list of the board's lines written out, so with no var() in it. */
function isOwnList({ name, value }: Declaration): boolean {
  return arrangement.includes(name) && !hasVar.test(value);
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

function listed(
  tokens: readonly Recorded[],
  names: readonly Declaration[],
): string[] {
  return [
    ...tokens
      .filter((token) => !names.some((other) => other.name === token.name))
      .map(
        (token) =>
          `${sources.names}: misses ${token.name}, which [tokens] in ${sources.record} lists`,
      ),
    ...names
      .filter((declaration) =>
        tokens.every((token) => token.name !== declaration.name),
      )
      .map(
        (declaration) =>
          `${sources.names}: declares ${declaration.name}, which [tokens] in ${sources.record} does not list`,
      ),
  ];
}

/**
 * Each name, followed through var() to its raw value, holds the recorded one under every theme with
 * every corner style: the one under the corner style's heading, or else the theme's, or else the value
 * for all. So nothing changes with one of them unseen.
 */
function values(
  tokens: readonly Recorded[],
  base: readonly Declaration[],
  names: readonly Declaration[],
  themes: readonly Profile[],
  corners: readonly Profile[],
): string[] {
  // A theme with nothing in it has been told as missing.
  const looks = themes
    .filter(({ declared }) => declared.length > 0)
    .flatMap((theme) =>
      corners.map((corner) => ({
        theme,
        corner,
        // What is on comes first, since the first declaration found counts.
        declared: [...corner.declared, ...theme.declared, ...names, ...base],
      })),
    );
  return [...new Set(tokens.map(({ name }) => name))].flatMap((name) => {
    const rows = tokens.filter((token) => token.name === name);
    const recordedAs = rows.flatMap((token) => Object.entries(token.values));
    const wrong = looks.flatMap(({ theme, corner, declared }) => {
      const wanted =
        valueUnder(recordedAs, corner.name) ??
        valueUnder(recordedAs, theme.name) ??
        valueUnder(recordedAs, always);
      const held = resolved(name, declared, []);
      const isCorners =
        valueUnder(recordedAs, corner.name) !== undefined ||
        held !== resolved(name, theme.declared.concat(names, base), []);
      const on = ` with '${theme.name}'${isCorners ? `, '${corner.name}'` : ""}`;
      if (wanted === undefined) {
        return [
          {
            on,
            reason: `${sources.record}: [tokens] gives ${name} no value`,
            wanted: "",
          },
        ];
      }
      return held === undefined || same(held, wanted)
        ? []
        : [
            {
              on,
              reason: `${sources.names}: ${name} comes to '${held}'`,
              wanted: `, but [tokens] in ${sources.record} gives '${wanted}'`,
            },
          ];
    });
    // The same mistake whatever is on is told once.
    const told = new Set(wrong.map(({ reason, wanted }) => reason + wanted));
    return wrong.length === looks.length && told.size === 1
      ? [...told]
      : [
          ...new Set(
            wrong.map(({ on, reason, wanted }) => reason + on + wanted),
          ),
        ];
  });
}

function valueUnder(
  recordedAs: readonly (readonly [heading: string, value: string])[],
  name: string,
): string | undefined {
  return recordedAs.find(([heading]) => same(heading, name))?.[1];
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

/** Two values are the same regardless of case, as a hex color is, and of where a line breaks. */
function same(held: string, value: string): boolean {
  const plain = (text: string) => text.toLowerCase().replace(/\s+/g, " ");
  return plain(held) === plain(value);
}
