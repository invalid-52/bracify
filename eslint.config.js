import js from "@eslint/js";
import hooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  {
    ignores: [
      "Bracify*/**",
      "dist/**",
      "handoff*/**",
      "release/**",
      "test-output/**",
      ".vercel/**",
      "json.test.js",
      "portable.mjs",
    ],
  },
  js.configs.recommended,
  { files: ["tests/*.mjs"], languageOptions: { globals: globals.browser } },
  {
    files: ["**/*.{js,jsx,mjs}"],
    languageOptions: {
      globals: globals.node,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
  {
    files: ["src/**/*.{js,jsx}"],
    plugins: { "react-hooks": hooks },
    languageOptions: { globals: globals.browser },
    rules: { "react-hooks/rules-of-hooks": "error" },
  },
];
