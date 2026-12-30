import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// three.js lives only in src/viewer/scene/ and src/places/, both lazy chunks (ARCHITECTURE.md §2, §10.4, docs/PLACES.md).
const THREE_OUTSIDE_SCENE = {
  group: ['three', 'three/*', '@react-three/*'],
  message: 'three.js and @react-three/* may be imported only in src/viewer/scene/ and src/places/.',
};

// The viewer reaches the engine only through its public barrel, src/sim/index.ts.
const SIM_DEEP_IMPORT = {
  group: ['**/sim/*', '!**/sim/index', '!**/sim/index.ts'],
  message: 'Import the engine from its barrel (src/sim), not from files inside it.',
};

const PLACES_ALONE = {
  regex: '(^|/)(viewer|ui|store|content)(/|$)',
  message: 'src/places is shared by the viewer and the game, and imports only src/sim.',
};

export default tseslint.config(
  { ignores: ['node_modules/', 'dist/', 'coverage/', '.claude/', '.planning/design/screens/places/'] },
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
            THREE_OUTSIDE_SCENE,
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
            THREE_OUTSIDE_SCENE,
          ],
        },
      ],
    },
  },

  // The viewer and the app entry: three.js only in scene/, the engine only through its barrel.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/sim/**', 'src/content/**', 'src/viewer/scene/**', 'src/places/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [THREE_OUTSIDE_SCENE, SIM_DEEP_IMPORT] }],
    },
  },
  {
    files: ['src/viewer/scene/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [SIM_DEEP_IMPORT] }],
    },
  },

  // Places are shared by the viewer and the game, so they depend on neither. What loads with the app has no three.js.
  {
    files: ['src/places/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: [PLACES_ALONE, SIM_DEEP_IMPORT] }] },
  },
  {
    files: ['src/places/{view,quality}.ts', 'src/places/PlaceStage.tsx', 'src/places/scenes/index.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [PLACES_ALONE, SIM_DEEP_IMPORT, THREE_OUTSIDE_SCENE] }] },
  },

  // The game layers (ARCHITECTURE.md §10b): ui → store → sim. The store is plain TypeScript, testable without React.
  {
    files: ['src/store/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-*', 'react/*', 'react-dom', 'react-dom/*'],
              message: 'src/store must not depend on React.',
            },
            {
              group: ['**/ui', '**/ui/*', '**/viewer', '**/viewer/*'],
              message: 'src/store sits under the UI: ui → store → sim.',
            },
            THREE_OUTSIDE_SCENE,
            SIM_DEEP_IMPORT,
          ],
        },
      ],
    },
  },
  // The game UI shares only the viewer's token styles, never its code.
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)viewer(/(?!styles/)|$)',
              message: 'src/ui may import from src/viewer only its shared styles (src/viewer/styles).',
            },
            THREE_OUTSIDE_SCENE,
            SIM_DEEP_IMPORT,
          ],
        },
      ],
    },
  },
);
