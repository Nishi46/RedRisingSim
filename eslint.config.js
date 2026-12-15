import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules/', 'dist/', 'coverage/'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['*.js'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['**/*.js'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: { globals: globals.node },
  },

  // The engine is a pure, deterministic function (ARCHITECTURE.md §1, §5).
  {
    files: ['src/sim/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-*', 'react/*'], message: 'src/sim must not depend on React.' },
            {
              group: ['**/content', '**/content/*'],
              message: 'src/sim never imports content; it is injected via newGame({ content }).',
            },
            {
              group: ['**/viewer', '**/viewer/*', '**/ui', '**/ui/*', '**/store', '**/store/*'],
              message: 'src/sim must not import UI layers.',
            },
            { group: ['node:*', 'fs', 'path'], message: 'src/sim does no I/O.' },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'Date', message: 'Non-deterministic: time comes from GameState.turn.' },
        { name: 'performance', message: 'Non-deterministic.' },
        { name: 'window', message: 'src/sim runs headless.' },
        { name: 'document', message: 'src/sim runs headless.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded RNG streams (rngFor).' },
        { object: 'crypto', property: 'getRandomValues', message: 'Use the seeded RNG streams (rngFor).' },
        { object: 'crypto', property: 'randomUUID', message: 'Use the seeded RNG streams (rngFor).' },
      ],
    },
  },

  // Content is data: it may use types and helpers from sim, never the viewer or UI.
  {
    files: ['src/content/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/viewer', '**/viewer/*', '**/ui', '**/ui/*', '**/store', '**/store/*'],
              message: 'Content must not import UI layers.',
            },
          ],
        },
      ],
    },
  },
);
