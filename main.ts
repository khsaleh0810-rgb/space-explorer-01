// Starlight Survey — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library, which is the
// summary the judge reads. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in
// all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  // A hand-in with no screenshots is a hand-in the gate refuses; say so
  // here, while the fix is still cheap, instead of inside buildDossier.
  const shotNames = existsSync(join(here, 'screenshots'))
    ? readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
    : [];
  // The scorer also refuses more than 4 screenshots or any one over
  // 256 KiB, so fail here with the file named instead of inside
  // buildDossier.
  const oversize = shotNames.filter((n) => statSync(join(here, 'screenshots', n)).size > 262144);
  if (shotNames.length < 3) {
    console.error(`main.ts: screenshots/ holds ${shotNames.length} image(s); the entry needs 3 or 4.`);
    process.exitCode = 1;
  } else if (shotNames.length > 4) {
    console.error(`main.ts: screenshots/ holds ${shotNames.length} image(s); the entry allows at most 4.`);
    process.exitCode = 1;
  } else if (oversize.length > 0) {
    console.error(`main.ts: screenshot(s) over the 256 KiB cap: ${oversize.join(', ')}.`);
    process.exitCode = 1;
  } else {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log(`dossier.json written (${dossier.length} bytes); screenshots: ${shotNames.join(', ')}`);
  }
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
