// Serves the app for a manual or agent browser check on the safe e2e stack:
// the local Docker database, the fake Anthropic API and a seeded test user.
// Never Neon, Google or the real Claude API (see e2e/env.ts). Plain
// `npm run dev` loads .env.local, so any write there lands in Neon.
//
//   npm run e2e:db      # once: the local Postgres
//   npm run e2e:serve   # builds (unless E2E_SKIP_BUILD=1), then serves :3100
//
// It prints a session cookie for a fresh test user. Add it to the browser
// (name authjs.session-token, domain localhost) to be signed in.
import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import globalSetup from './global-setup';
import { BASE_URL, E2E_PORT, serverEnv } from './env';
import { createUser, db } from './fixtures';

const bin = (pkg: string, file: string) => join(process.cwd(), 'node_modules', pkg, file);
const children: ChildProcess[] = [];

function run(args: string[]): ChildProcess {
  const child = spawn(process.execPath, args, {
    stdio: 'inherit',
    env: { ...process.env, ...serverEnv },
  });
  children.push(child);
  return child;
}

function stopAll() {
  for (const c of children) c.kill('SIGTERM');
}
process.on('SIGINT', () => {
  stopAll();
  process.exit(0);
});

async function main() {
  globalSetup();
  run([bin('tsx', 'dist/cli.mjs'), 'e2e/mock-anthropic.ts']);

  const next = bin('next', 'dist/bin/next');
  if (!process.env.E2E_SKIP_BUILD) {
    const build = run([next, 'build']);
    const code = await new Promise<number | null>((r) => build.on('exit', r));
    if (code !== 0) {
      stopAll();
      throw new Error(`next build failed (${code})`);
    }
  }
  run([next, 'start', '-p', String(E2E_PORT)]);

  const { token, email } = await createUser('manual');
  await db.$disconnect();
  console.log(`\nE2E app: ${BASE_URL} (local DB, fake Anthropic API)`);
  console.log(`Signed-in test user: ${email}`);
  console.log(`Cookie: authjs.session-token=${token}  (domain localhost, path /)\n`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  stopAll();
  process.exit(1);
});
