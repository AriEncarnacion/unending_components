import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import noArbitraryValue from "./lint/no-arbitrary-value.mjs";
import noComments from "./lint/no-comments.mjs";
import noFixedTextSize from "./lint/no-fixed-text-size.mjs";

const stockFiles = [
  "components/ui/**/*.tsx",
  "hooks/use-mobile.ts",
  "hooks/use-highlighted-code.ts",
  "lib/highlighter.tsx",
];

const unending = {
  rules: { ...noArbitraryValue.rules, ...noComments.rules, ...noFixedTextSize.rules },
};

const eslintConfig = defineConfig([
  ...[...nextVitals, ...nextTs].map((config) =>
    Object.keys(config).every((key) => key === "ignores" || key === "name")
      ? config
      : { ...config, ignores: [...(config.ignores ?? []), ...stockFiles] }
  ),
  {
    ignores: stockFiles,
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { ignoreRestSiblings: true, argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}"],
    ignores: stockFiles,
    plugins: { unending },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "unending/no-comments": "error",
      "unending/no-fixed-text-size": "error",
      "unending/no-arbitrary-value": "error",
    },
  },
  {
    files: stockFiles,
    languageOptions: nextTs.find((config) => config.languageOptions?.parser)?.languageOptions,
    plugins: { unending },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "unending/no-fixed-text-size": "error",
      "unending/no-arbitrary-value": "error",
    },
  },
  {
    files: ["lint/**/*.test.mjs"],
    rules: { "unending/no-arbitrary-value": "off", "unending/no-fixed-text-size": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".claude/worktrees/**",
    ".generated/**",
    "design-systems/**",
  ]),
]);

export default eslintConfig;
