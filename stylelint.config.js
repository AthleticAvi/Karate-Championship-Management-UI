// https://stylelint.io/user-guide/configure. `npm run lint:css` runs it over every stylesheet.
// No preset: each rule here holds a rule of the src/ READMEs.

import logicalCss from "stylelint-plugin-logical-css";

// Absolute and font-relative lengths: a size that belongs in a token. A percentage, a flex
// fraction and a viewport unit are layout relative to the box around them, so they stay.
const sizeUnits = [
  ["px", "cm", "mm", "q", "in", "pt", "pc"],
  [
    "em",
    "rem",
    "ex",
    "rex",
    "cap",
    "rcap",
    "ch",
    "rch",
    "ic",
    "ric",
    "lh",
    "rlh",
  ],
].flat();

const colorFunctions = [
  "rgb",
  "rgba",
  "hsl",
  "hsla",
  "hwb",
  "lab",
  "lch",
  "oklab",
  "oklch",
  "color",
  "device-cmyk",
];

/** @type {import("stylelint").Config} */
export default {
  plugins: [logicalCss],
  reportDescriptionlessDisables: true,
  reportNeedlessDisables: true,
  rules: {
    // Right to left comes from logical properties, values and units.
    // https://github.com/yuschick/stylelint-plugin-logical-css
    "logical-css/require-logical-keywords": true,
    "logical-css/require-logical-properties": true,
    "logical-css/require-logical-units": true,

    // No raw color or size outside the base values.
    "color-no-hex": true,
    "color-named": "never",
    "function-disallowed-list": colorFunctions,
    "unit-disallowed-list": sizeUnits,

    "selector-class-pattern": "^[a-z][a-z0-9]*(-[a-z0-9]+)*$",
  },
  overrides: [
    {
      // The one file that holds raw values.
      files: ["src/design-system/base.css"],
      rules: {
        "color-no-hex": null,
        "color-named": null,
        "function-disallowed-list": null,
        "unit-disallowed-list": null,
      },
    },
    {
      // A theme's own arrangement of the board holds its lines as they are.
      files: ["src/app/themes/*.css"],
      rules: {
        "unit-disallowed-list": [
          sizeUnits,
          { ignoreProperties: { px: ["--board-rows", "--half-columns"] } },
        ],
      },
    },
  ],
};
