// Runs on `git commit` (see .husky/pre-commit), only on staged files.
const config = {
  '*.{ts,tsx,mjs,js}': ['eslint --max-warnings=0 --fix', 'prettier --write'],
  '*.{json,yml,yaml,css}': ['prettier --write'],
  // The Vitest tests that import a staged source file, so a broken change is
  // caught before it is committed. vitest related takes the file list.
  'src/**/*.{ts,tsx}': (files) => `vitest related --run ${files.join(' ')}`,
};

export default config;
