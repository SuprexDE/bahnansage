import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

const rawHtmlMessage =
  "Raw HTML is forbidden: render untrusted content as text.";

const rawHtmlNames =
  "/^(dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML)$/";

const rawHtmlSelectors = [
  `JSXIdentifier[name=${rawHtmlNames}]`,
  `Identifier[name=${rawHtmlNames}]`,
  `Literal[value=${rawHtmlNames}]`,
  `TemplateElement[value.cooked=${rawHtmlNames}]`,
];

export default defineConfig(
  globalIgnores(["dist"]),
  {
    linterOptions: {
      noInlineConfig: true,
    },
  },
  {
    files: [tseslint.globs.jsts],
    extends: [js.configs.recommended],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...rawHtmlSelectors.map((selector) => ({
          selector,
          message: rawHtmlMessage,
        })),
      ],
    },
  },
  {
    files: [tseslint.globs.ts],
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["src/**/*.{ts,tsx,mts,cts}"],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
  },
);
