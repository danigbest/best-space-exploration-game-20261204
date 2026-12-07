// ASTRA DRIFT — entry program (Node 22, standard library only).
// Hands the game in: empties /output entry by entry, copies game/ and
// screenshots/ from beside this file, and writes /output/dossier.json with
// the vendored make.fun library, exactly as the gate rebuilds it.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The grader runs with a read-only /bot, working directory / (not /bot), and
// a writable /output whose own directory can NOT be removed, renamed or
// chmodded — so this program never touches /output itself, only its entries.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (from the kit's RULES.txt): only text_max_bytes shapes
// the dossier's bytes; the rest refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * Empty `dir` entry by entry, leaving the directory itself alone. Files,
 * directories and links are removed one at a time; the directory is created
 * when it does not exist yet.
 */
function clearDirContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

/**
 * Normalise modes under `dir` to what the grader expects: 0644 for files,
 * 0755 for directories. A copy keeps its source's mode, and a read-only
 * source would hand the grader a read-only output file.
 */
function normaliseModes(dir: string): void {
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        chmodSync(path, 0o755);
        stack.push(path);
      } else if (entry.isFile()) {
        chmodSync(path, 0o644);
      }
    }
  }
  chmodSync(dir, 0o755);
}

clearDirContents(out);
if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing — nothing to hand in');
  process.exitCode = 1;
} else {
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
}
if (!existsSync(join(here, 'screenshots'))) {
  console.error('main.ts: screenshots/ is missing — the entry needs 3 or 4 screenshots');
  process.exitCode = 1;
} else {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
normaliseModes(out);

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  chmodSync(join(out, 'dossier.json'), 0o644);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
