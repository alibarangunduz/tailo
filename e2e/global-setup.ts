// Brings the e2e database to the current Prisma schema from a clean slate.
// Runs once before the suite; the database is the Docker one from
// compose.e2e.yml (or the CI service container), never Neon.
import { execSync } from 'node:child_process';
import { assertLocalDatabase, E2E_DATABASE_URL } from './env';

export default function globalSetup() {
  assertLocalDatabase(E2E_DATABASE_URL);
  execSync('npx prisma db push --force-reset --skip-generate', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL },
  });
}
