// https://eslint.org/docs/latest/use/configure/configuration-files
// JavaScript, not TypeScript: ESLint loads a .ts config only through jiti or an unstable flag.
// Rules that enforce context/workflow/languages/typescript/standards/standards.md say so there.

import js from "@eslint/js";
import prettier from "eslint-config-prettier/flat";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores, includeIgnoreFile } from "eslint/config";
import globals from "globals";
import { fileURLToPath } from "node:url";
import tseslint from "typescript-eslint";

// [naming] and the owner's house style: no _ prefix or suffix anywhere.
const naming = [
  {
    selector: "default",
    format: ["camelCase"],
    leadingUnderscore: "forbid",
    trailingUnderscore: "forbid",
  },
  // Components are PascalCase functions, and so are a module-level lazy component or
  // context used as a JSX tag. An import keeps the name its module gives it.
  {
    selector: ["function", "import"],
    format: ["camelCase", "PascalCase"],
    leadingUnderscore: "forbid",
    trailingUnderscore: "forbid",
  },
  {
    selector: "variable",
    modifiers: ["const", "global"],
    format: ["camelCase", "PascalCase"],
    leadingUnderscore: "forbid",
    trailingUnderscore: "forbid",
  },
  {
    selector: "typeLike",
    format: ["PascalCase"],
    // No I prefix.
    custom: { regex: "^I[A-Z]", match: false },
    leadingUnderscore: "forbid",
    trailingUnderscore: "forbid",
  },
  // A key that needs quotes, such as a path, is data, not a name, so it is not checked.
  { selector: "property", modifiers: ["requiresQuotes"], format: null },
];

export default defineConfig([
  // What git ignores, such as dist/ and coverage/, and context/, which the workflow library owns.
  includeIgnoreFile(fileURLToPath(new URL(".gitignore", import.meta.url)), {
    gitignoreResolution: true,
  }),
  // Generated from the API spec copy by openapi-typescript; its --check compares it byte for byte.
  globalIgnores(["context/", "src/gateways/apiSchema.ts"]),

  js.configs.recommended,

  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      // Set, not left to its default: the default is lost when the parser is installed twice.
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/naming-convention": ["error", ...naming],
      // House style: type, not interface.
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      // [style]: a switch over a union handles every member.
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      // verbatimModuleSyntax keeps `import { type A } from "m"` as a side-effect import.
      "@typescript-eslint/no-import-type-side-effects": "error",
      // tsc owns fallthrough: noFallthroughCasesInSwitch.
      "no-fallthrough": "off",
    },
  },

  // Translation keys: a plural form is the key plus the suffix i18next looks up for the language's
  // Intl.PluralRules category. The key before it stays camelCase.
  // https://www.i18next.com/translation-function/plurals
  {
    files: ["src/app/locales/*.ts"],
    rules: {
      "@typescript-eslint/naming-convention": [
        "error",
        ...naming,
        {
          selector: "objectLiteralProperty",
          filter: { regex: "_(zero|one|two|few|many|other)$", match: true },
          suffix: ["_zero", "_one", "_two", "_few", "_many", "_other"],
          format: ["camelCase"],
          leadingUnderscore: "forbid",
          trailingUnderscore: "forbid",
        },
      ],
    },
  },

  // House style and [functional-first], for every source file.
  {
    files: ["**/*.{js,ts,tsx}"],
    rules: {
      // Named exports only.
      "no-restricted-exports": [
        "error",
        {
          restrictDefaultExports: {
            direct: true,
            named: true,
            defaultFrom: true,
            namedFrom: true,
            namespaceFrom: true,
          },
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            ":matches(Program, ExportNamedDeclaration) > VariableDeclaration > VariableDeclarator > :matches(ArrowFunctionExpression, FunctionExpression)",
          message: "A top-level function is a function declaration.",
        },
        {
          selector:
            ":matches(ClassDeclaration, ClassExpression):not([superClass])",
          message:
            "Functions and plain data, not classes. A class only where an API requires one, such as an error type.",
        },
        {
          // no-restricted-imports below sees static imports only.
          selector:
            "ImportExpression[source.value=/^(motion\\u002F(react|react-client|react-sync|remix)|framer-motion)(\\u002F|$)/]",
          message:
            "Import Motion statically: a dynamic import of this entry can reach the eager `motion` component. The features load through src/app/motionFeatures.ts.",
        },
      ],
      // const bindings; set here so .js files get it too, not only the TypeScript preset's files.
      "prefer-const": "error",
      // Arrow functions for callbacks.
      "prefer-arrow-callback": "error",
      // Return a new value instead of changing an argument.
      "no-param-reassign": ["error", { props: true }],
      "no-restricted-properties": [
        "error",
        {
          property: "sort",
          message: "Use toSorted, which returns a new array.",
        },
        {
          property: "reverse",
          message: "Use toReversed, which returns a new array.",
        },
        {
          property: "splice",
          message: "Use toSpliced, which returns a new array.",
        },
      ],
    },
  },

  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.strict],
    rules: {
      // Motion stays lazy: `m` components inside the LazyMotion of src/app/main.tsx. A `motion`
      // component loads its features eagerly. LazyMotion's strict mode throws on one in
      // development only, so this rule is the check that holds in every build.
      // https://motion.dev/docs/react-reduce-bundle-size
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "motion/react",
              importNames: ["motion", "Reorder"],
              message:
                'Use `m`, or `Reorder`, from "motion/react-m": these render `motion` components, which load every feature eagerly.',
            },
            ...["motion/react-client", "motion/react-sync", "motion/remix"].map(
              (name) => ({
                name,
                message:
                  'Use `m` from "motion/react-m": this entry exports `motion` components, which load every feature eagerly.',
              }),
            ),
          ],
          patterns: [
            {
              group: ["framer-motion", "framer-motion/*"],
              message:
                'Import from "motion", the approved dependency, never the package it is built on.',
            },
          ],
        },
      ],
    },
  },

  // These run in Node and are in no tsconfig, so they are linted without type information.
  {
    files: ["**/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.nodeBuiltin },
  },

  // The tools load these by their default export.
  {
    files: [
      "eslint.config.js",
      "vite.config.ts",
      "playwright.config.js",
      ".dependency-cruiser.js",
    ],
    rules: { "no-restricted-exports": "off" },
  },

  // Last, so it turns off every rule that would fight the formatter.
  prettier,
]);
