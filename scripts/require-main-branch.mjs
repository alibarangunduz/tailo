// Guard for `npm run sonar`. A local scan has no pull request context, so
// SonarQube Cloud files it under `main`, whichever branch is checked out. The
// free plan has no analysis of other branches: open a pull request instead.
import { execFileSync } from 'node:child_process';

const branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim();
if (branch !== 'main') {
  console.error(
    `npm run sonar only runs on main (current branch: ${branch || 'detached HEAD'}): ` +
      'the result would overwrite the analysis of main. CI scans every pull request.',
  );
  process.exit(1);
}
