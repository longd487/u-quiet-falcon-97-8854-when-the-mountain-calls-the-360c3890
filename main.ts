// When the Mountain Calls — the entry's hand-in program (Node 22, standard
// library only). The game is this directory's game/ folder: plain static
// files a desktop browser loads offline (game/index.html and its ES modules,
// no library and no network request). The program hands it in: it copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files, in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one this scan finds,
  // each with the path and what was measured, and exit 1. The grader keeps a
  // run's output from you, so a local run (above) is where you read this.
  console.error(refusalReport(out, caps));
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the copied entry, one line each.
 * It reads only directory listings, file sizes and each screenshot's first
 * 8 bytes, and checks the caps above plus the image format the gate reads.
 */
function refusalReport(dir: string, caps: DossierCaps): string {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir).filter((f) => lstatSync(join(shotsDir, f)).isFile()).sort();
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  if (shots.length < 3) found.push(`dossier cap: screenshots has ${shots.length} files, at least 3 are needed`);
  if (shots.length > caps.screenshots.max) found.push(`dossier cap: screenshots has ${shots.length} files, at most ${caps.screenshots.max}`);
  for (const shot of shots) {
    const path = join(shotsDir, shot);
    const size = statSync(path).size;
    if (size > caps.screenshots.max_bytes) found.push(`dossier cap: screenshots/${shot} is ${n(size)} bytes, at most ${n(caps.screenshots.max_bytes)}`);
    const head = readFileSync(path).subarray(0, 8);
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) found.push(`dossier: screenshots/${shot} is neither a PNG nor a JPEG`);
  }

  const gameDir = join(dir, 'game');
  let files = 0;
  let bytes = 0;
  const walk = (path: string) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        files += 1;
        bytes += statSync(full).size;
        const rel = full.slice(gameDir.length + 1);
        if (Buffer.byteLength(rel, 'utf8') > caps.game_path_max_bytes) {
          found.push(`dossier cap: game/${rel} is over ${n(caps.game_path_max_bytes)} bytes of path`);
        }
      }
    }
  };
  try {
    walk(gameDir);
  } catch {
    found.push('dossier: game/ cannot be read');
  }
  if (files > caps.game_max_files) found.push(`dossier cap: game/ has ${n(files)} files, at most ${n(caps.game_max_files)}`);
  if (bytes > caps.game_max_bytes) found.push(`dossier cap: game/ is ${n(bytes)} bytes, at most ${n(caps.game_max_bytes)}`);

  const index = join(gameDir, 'index.html');
  try {
    if (statSync(index).size > 1048576) found.push('dossier cap: game/index.html is over 1 MiB');
  } catch {
    found.push('dossier: game/index.html is missing');
  }
  const dossier = join(dir, 'dossier.json');
  try {
    if (statSync(dossier).size > 1572864) found.push('dossier cap: dossier.json is over 1.5 MiB');
  } catch {
    // buildDossier failed before writing it; the first refusal above says why.
  }
  return found.length === 0 ? 'dossier: no refusal found by this scan' : found.join('\n');
}
