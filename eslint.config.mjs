// Lint real (A107, 17/12/2026): regras recomendadas do ESLint 9.
import js from "@eslint/js";
import globals from "globals";

export default [
  js.configs.recommended,
  {
    files: ["src/**/*.js", "src/**/*.mjs", "scripts/**/*.mjs", "tests/**/*.js"],
    languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: { ...globals.browser, ...globals.node } },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      // innerHTML proibido (piso A85): estrutura nasce de createElement
      // + textContent; payload de usuário nunca vira HTML.
      "no-restricted-properties": ["error",
        { object: "document", property: "write", message: "document.write proibido" }],
      "no-restricted-syntax": ["error",
        { selector: "AssignmentExpression[left.property.name='innerHTML']", message: "innerHTML proibido: use createElement + textContent" },
        { selector: "AssignmentExpression[left.property.name='outerHTML']", message: "outerHTML proibido" },
        { selector: "CallExpression[callee.property.name='insertAdjacentHTML']", message: "insertAdjacentHTML proibido" }],
    },
  },
];
