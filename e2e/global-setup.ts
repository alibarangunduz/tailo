// Brings the e2e database to the current Prisma schema from a clean slate.
// Runs once before the suite; the database is the Docker one from
// compose.e2e.yml (or the CI service container), never Neon.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { assertLocalDatabase, E2E_DATABASE_URL } from './env';

// The project's own Prisma CLI, run with the current Node binary: no lookup
// through PATH, so nothing earlier on PATH can stand in for it.
const PRISMA_CLI = join(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js');

export default function globalSetup() {
  assertLocalDatabase(E2E_DATABASE_URL);
  execFileSync(process.execPath, [PRISMA_CLI, 'db', 'push', '--force-reset', '--skip-generate'], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL },
  });
}
