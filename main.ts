import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDeliverables(srcRoot: string, destRoot: string): void {
  mkdirSync(destRoot, { recursive: true });
  const gameSrc = join(srcRoot, 'game');
  if (existsSync(gameSrc)) {
    cpSync(gameSrc, join(destRoot, 'game'), { recursive: true });
  }
  const shotsDest = join(destRoot, 'screenshots');
  mkdirSync(shotsDest, { recursive: true });
  const shotsSrc = join(srcRoot, 'screenshots');
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, shotsDest, { recursive: true });
  }
}

function emitSubmission(): void {
  copyDeliverables(REPO_ROOT, OUTPUT_DIR);
  try {
    const dossierJson = buildDossier(OUTPUT_DIR, SCORER_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierJson);
  } catch (err) {
    if (err instanceof DossierError) {
      const limitNote = err.limit ? ` [limit: ${err.limit}]` : '';
      console.error(`main.ts: failed to build dossier.json${limitNote}: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

emitSubmission();
