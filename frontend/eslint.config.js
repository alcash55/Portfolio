import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import llmCore from 'eslint-plugin-llm-core';

// llm-core types its configs with typescript-eslint's FlatConfig, which
// ESLint 10's defineConfig types reject. The objects are valid at runtime.
const llmCoreRecommended = /** @type {import("eslint").Linter.Config[]} */ (
  /** @type {unknown} */ (llmCore.configs.recommended)
);

export default defineConfig([
  globalIgnores([
    'dist',
    '.wrangler',
    '.tanstack',
    'e2e/test-results',
    'e2e/playwright-report',
    'e2e/test-results-analytics',
    'e2e/playwright-report-analytics',
    'src/routeTree.gen.ts',
    'worker-configuration.d.ts',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    files: ['**/*.{js,cjs,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-refresh': reactRefresh },
    rules: {
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    // Build-time Node scripts run outside the browser bundle.
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { ...globals.node } },
  },

  // Block bypassing rules with inline comments.
  comments.recommended,

  // Rules with error messages written so an agent can fix its own code.
  // Its size limits default to 250 lines per file, 50 per function,
  // complexity 10 and nesting depth 3, so core ESLint's copies stay off.
  ...llmCoreRecommended,

  // Typed linting, needed by the floating and misused promise rules. The
  // @typescript-eslint plugin is registered for TS files only.
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      // The typed rule catches more than llm-core's syntax-only version.
      '@typescript-eslint/no-floating-promises': 'error',
      'llm-core/no-floating-promise': 'off',
      '@typescript-eslint/no-misused-promises': [
        'error',
        // Allows async handlers in JSX onClick and similar props.
        { checksVoidReturn: { attributes: false } },
      ],
    },
  },

  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    rules: {
      '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
      '@eslint-community/eslint-comments/no-unused-disable': 'error',
      '@eslint-community/eslint-comments/require-description': 'error',

      'no-console': ['error', { allow: ['warn', 'error'] }],
      // In UI code this mostly flags pixel sizes; see the src/lib block below.
      'llm-core/no-magic-numbers': 'off',
    },
  },

  // Business logic is where an unnamed number hides a rule. An error, not a
  // warning, because agents skip past warnings.
  {
    files: ['src/lib/**/*.{js,ts}'],
    ignores: ['**/*.test.ts'],
    rules: {
      'llm-core/no-magic-numbers': [
        'error',
        {
          ignore: [-1, 0, 1, 2, 100],
          ignoreArrayIndexes: true,
          ignoreDefaultValues: true,
        },
      ],
    },
  },

  // TanStack Router picks route files by path and each exports `Route`, so
  // the export name can't match the file name.
  {
    // Router files export Route next to their components by design.
    files: ['src/routes/**', 'src/test/**', '**/*.test.{ts,tsx}'],
    rules: {
      'react-refresh/only-export-components': 'off',
      'llm-core/filename-match-export': 'off',
    },
  },

  // TanStack Start loads src/router.tsx and calls its `getRouter` export.
  {
    files: ['src/router.tsx'],
    rules: { 'llm-core/filename-match-export': 'off' },
  },

  // Tool config files have fixed names, and their numbers are settings.
  {
    files: ['*.config.{js,mjs,cjs,ts}'],
    rules: {
      'llm-core/filename-match-export': 'off',
      'llm-core/no-magic-numbers': 'off',
    },
  },
]);
