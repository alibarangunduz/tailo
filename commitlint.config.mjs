// Conventional Commits, as AGENTS.md requires: type(scope): summary.
const config = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Bodies often carry long links or paths; keep the subject strict instead.
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
  },
};

export default config;
