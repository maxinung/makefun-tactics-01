// Hand-in program: copies the playable game and its screenshots into the
// output directory, then writes the dossier the judge reads. The dossier
// builder itself is the kit's vendor file, used exactly as supplied.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

for (const part of ['game', 'screenshots']) {
  const from = join(here, part);
  const to = join(outputDir, part);
  if (!existsSync(from)) throw new Error(`missing ${part}/ beside main.ts`);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

const dossier = buildDossier(here, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`Lanternfall handed in: game, screenshots and a ${dossier.length}-byte dossier in ${outputDir}`);
