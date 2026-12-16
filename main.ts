// Submission builder for THE QUIET ORRERY. Runs on Node 22.18+ with no dependencies.
// It copies the static game and its browser-taken screenshots into the output directory,
// then asks the kit's own buildDossier to write dossier.json in one deterministic pass.
import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DossierError, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const ownedOutputs = ['game', 'screenshots', 'dossier.json'];

const dossierLimits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function prepareOutputDirectory(directory: string): void {
  if (directory === root || directory === resolve(join(root, 'game')) || directory === resolve(join(root, 'screenshots'))) {
    throw new Error(`Refusing to use the source directory as output: ${directory}`);
  }
  mkdirSync(directory, { recursive: true });
  for (const name of ownedOutputs) {
    const previous = join(directory, name);
    if (existsSync(previous)) rmSync(previous, { recursive: true, force: true });
  }
}

function copyExhibit(): void {
  const fromGame = join(root, 'game');
  const fromShots = join(root, 'screenshots');
  if (!statSync(fromGame).isDirectory()) throw new Error('game/ is missing beside main.ts');
  if (!statSync(fromShots).isDirectory()) throw new Error('screenshots/ is missing beside main.ts');
  cpSync(fromGame, join(destination, 'game'), { recursive: true, force: true });
  cpSync(fromShots, join(destination, 'screenshots'), { recursive: true, force: true });
}

function publishDossier(): number {
  try {
    const bytes = buildDossier(destination, dossierLimits);
    writeFileSync(join(destination, 'dossier.json'), bytes);
    return bytes.byteLength;
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`THE QUIET ORRERY could not write dossier.json: ${error.message}`);
      process.exitCode = 1;
      return 0;
    }
    throw error;
  }
}

prepareOutputDirectory(destination);
copyExhibit();
const written = publishDossier();
if (written > 0) {
  console.log(`THE QUIET ORRERY handed in: ${written} bytes of canonical dossier written to ${destination}`);
}
