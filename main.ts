import { closeSync, cpSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';

const limits = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

const source = fileURLToPath(new URL('.', import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const folders = ['game', 'screenshots'] as const;

const inspect = (path: string) => {
  try {
    return lstatSync(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
};

type TreeEntry = { name: string; bytes: number; directory: boolean };

const treeEntries = (root: string) => {
  const found: TreeEntry[] = [];
  const scan = (folder: string) => {
    for (const child of readdirSync(join(root, folder), { withFileTypes: true })) {
      const name = folder ? `${folder}/${child.name}` : child.name;
      const directory = child.isDirectory();
      found.push({ name, directory, bytes: child.isFile() ? lstatSync(join(root, name)).size : 0 });
      if (directory) scan(name);
    }
  };
  scan('');
  return found;
};

const reportGame = (root: string, notes: string[]) => {
  const entry = inspect(root);
  if (!entry?.isDirectory()) {
    notes.push(entry ? 'game exists but is not a directory.' : 'The game directory is missing.');
    return;
  }

  const all = treeEntries(root);
  const longPaths = all.filter(({ name }) => Buffer.byteLength(name) > limits.game_path_max_bytes);
  if (longPaths.length) {
    const examples = longPaths.slice(0, 5).map(({ name }) => `${name} (${Buffer.byteLength(name)} bytes)`);
    const omitted = longPaths.length - examples.length;
    notes.push(`Overlong paths: ${examples.join(', ')}${omitted ? `, plus ${omitted} more` : ''}.`);
  }
  if (all.length > limits.game_max_files) {
    const counts = new Map<string, number>();
    for (const { name } of all) {
      const folder = name.slice(0, Math.max(0, name.lastIndexOf('/'))) || '.';
      counts.set(folder, (counts.get(folder) ?? 0) + 1);
    }
    const busiest = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3);
    notes.push(`The game uses ${all.length} entries (limit ${limits.game_max_files}). Busiest folders: ${busiest.map(([name, count]) => `${name} (${count})`).join(', ')}.`);
  }
  const bytes = all.reduce((total, entry) => total + entry.bytes, 0);
  if (bytes > limits.game_max_bytes) {
    const largest = all.filter((entry) => !entry.directory).sort((a, b) => b.bytes - a.bytes).slice(0, 3);
    notes.push(`The game uses ${bytes} bytes (limit ${limits.game_max_bytes}). Largest files: ${largest.map((entry) => `${entry.name} (${entry.bytes} bytes)`).join(', ')}.`);
  }
  const index = inspect(join(root, 'index.html'));
  if (!index) notes.push('game/index.html is missing.');
  else if (!index.isFile()) notes.push('game/index.html must be a regular file.');
  else if (index.size > INDEX_HTML_MAX_BYTES) notes.push(`game/index.html has ${index.size} bytes (limit ${INDEX_HTML_MAX_BYTES}).`);
};

const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const jpeg = Buffer.from([255, 216, 255]);
const allowedShot = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

const imageHeader = (path: string) => {
  const bytes = Buffer.alloc(png.length);
  const handle = openSync(path, 'r');
  try {
    const read = readSync(handle, bytes);
    return bytes.subarray(0, read);
  } finally {
    closeSync(handle);
  }
};

const reportShots = (root: string, notes: string[]) => {
  const entry = inspect(root);
  if (!entry?.isDirectory()) {
    notes.push(entry ? 'screenshots exists but is not a directory.' : 'The screenshots directory is missing.');
    return;
  }
  const images = readdirSync(root, { withFileTypes: true })
    .filter((file) => file.isFile() && !file.name.startsWith('.'));
  if (!images.length) notes.push('The screenshots directory contains no images.');
  if (images.length > limits.screenshots.max) {
    notes.push(`Found ${images.length} screenshots (limit ${limits.screenshots.max}).`);
  }
  for (const { name } of images) {
    const path = join(root, name);
    const size = lstatSync(path).size;
    if (!allowedShot.test(name)) notes.push(`Screenshot name ${JSON.stringify(name)} is outside the allowed pattern.`);
    if (size > limits.screenshots.max_bytes) {
      notes.push(`${name} has ${size} bytes (limit ${limits.screenshots.max_bytes}).`);
    }
    const header = imageHeader(path);
    if (!header.equals(png) && !header.subarray(0, jpeg.length).equals(jpeg)) {
      notes.push(`${name} does not have a PNG or JPEG signature.`);
    }
  }
};

const run = () => {
  mkdirSync(output, { recursive: true });
  for (const folder of folders) {
    const origin = join(source, folder);
    const destination = join(output, folder);
    const entry = inspect(origin);
    if (entry?.isDirectory()) {
      cpSync(origin, destination, { recursive: true, verbatimSymlinks: true });
    } else if (entry || folder === 'game') {
      throw new DossierError(`${folder}/ ${entry ? 'must be a directory' : 'is missing'}`);
    } else {
      mkdirSync(destination, { recursive: true });
    }
  }
  const dossier = buildDossier(output, limits);
  writeFileSync(join(output, 'dossier.json'), dossier);
};

try {
  run();
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  const notes: string[] = [];
  reportGame(join(source, 'game'), notes);
  reportShots(join(source, 'screenshots'), notes);
  console.error(`Dossier refused: ${error.message}`);
  for (const note of notes) console.error(`  - ${note}`);
  process.exitCode = 1;
}
