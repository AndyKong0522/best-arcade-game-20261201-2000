// Package NEON BLOOM's browser game and screenshots for the make.fun judge.
// The dossier describes the staged output, including the files copied here.
import {
  closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync,
  readdirSync, readSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError,
  GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps,
} from './vendor/makefun-game.ts';

const dossierLimits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stageEntry(source: string, destination: string): void {
  mkdirSync(destination, { recursive: true });
  cpSync(join(source, 'game'), join(destination, 'game'), { recursive: true });

  // Stage an empty screenshots directory when the source folder is missing so
  // the dossier builder can report the missing images through its normal checks.
  const sourceScreenshots = join(source, 'screenshots');
  const stagedScreenshots = join(destination, 'screenshots');
  mkdirSync(stagedScreenshots, { recursive: true });
  if (existsSync(sourceScreenshots)) {
    cpSync(sourceScreenshots, stagedScreenshots, { recursive: true });
  }
}

function packageNeonBloom(): void {
  const source = fileURLToPath(new URL('.', import.meta.url));
  const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

  stageEntry(source, destination);
  try {
    const dossier = buildDossier(destination, dossierLimits);
    writeFileSync(join(destination, 'dossier.json'), dossier);
  } catch (error) {
    if (!(error instanceof DossierError)) throw error;
    console.error(formatRefusal(destination, error));
    process.exitCode = 1;
  }
}

// Expand the builder's first refusal into a local report covering both asset folders.
function formatRefusal(output: string, error: DossierError): string {
  const reasons: string[] = [];
  try {
    checkGameTree(join(output, 'game'), reasons);
    checkScreenshots(join(output, 'screenshots'), reasons);
  } catch {
    // The staged files may have changed during inspection. Keep the original error.
    reasons.length = 0;
  }

  if (reasons.length === 0) {
    return 'main.ts: no dossier.json written: ' + error.message;
  }

  const reasonLabel = reasons.length === 1 ? 'reason' : 'reasons';
  return [
    'main.ts: no dossier.json written: buildDossier refuses this entry (' + reasons.length + ' ' + reasonLabel + '):',
    ...reasons.map(reason => '  ' + reason),
    '(buildDossier stopped at the first it met: ' + error.message + ')',
  ].join('\n');
}

const formatNumber = new Intl.NumberFormat('en-US');

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function listDirectory(path: string, label: string, reasons: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    reasons.push('dossier: ' + label + ' cannot be read');
    return [];
  }
}

function checkGameTree(gameDirectory: string, reasons: string[]): void {
  if (!isDirectory(gameDirectory)) {
    reasons.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return;
  }

  const entryLimit = dossierLimits.game_max_files ?? Infinity;
  const byteLimit = dossierLimits.game_max_bytes ?? Infinity;
  const pathLimit = dossierLimits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  const pendingDirectories = [''];
  const descendantsByFolder = new Map<string, number>();
  const oversizedPaths: string[] = [];
  const regularFiles: { relativePath: string; size: number }[] = [];
  let entryCount = 0;
  let totalBytes = 0;
  let indexIsDirectory = false;

  // Keep slash-separated paths for the judge and preserve the report's traversal order.
  while (pendingDirectories.length > 0) {
    const folder = pendingDirectories.pop()!;
    const prefix = folder ? folder + '/' : '';
    const children = listDirectory(join(gameDirectory, folder), 'game/' + prefix, reasons);
    const topFolder = folder.split('/')[0]!;

    for (const child of children) {
      const relativePath = prefix + child.name;
      const pathBytes = Buffer.byteLength(relativePath);
      if (pathBytes > pathLimit) {
        oversizedPaths.push('dossier cap: game/' + relativePath + ' is a path of ' + formatNumber.format(pathBytes) + ' bytes (max ' + formatNumber.format(pathLimit) + ')');
      }

      entryCount++;
      const stats = lstatSync(join(gameDirectory, relativePath));
      if (stats.isDirectory()) {
        pendingDirectories.push(relativePath);
        if (relativePath === 'index.html') indexIsDirectory = true;
      } else if (stats.isFile()) {
        regularFiles.push({ relativePath, size: stats.size });
        totalBytes += stats.size;
      } else {
        reasons.push('dossier: game/' + relativePath + ' is a symbolic link or special file (game/ holds plain files and directories only)');
      }

      if (topFolder) {
        descendantsByFolder.set(topFolder, (descendantsByFolder.get(topFolder) ?? 0) + 1);
      }
    }
  }

  reasons.push(...oversizedPaths.slice(0, 5));
  if (oversizedPaths.length > 5) {
    reasons.push('dossier cap: ... and ' + formatNumber.format(oversizedPaths.length - 5) + ' more paths under game/ over ' + formatNumber.format(pathLimit) + ' bytes');
  }
  if (entryCount > entryLimit) {
    const busiestFolders = [...descendantsByFolder]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 3)
      .map(([folder, count]) => 'game/' + folder + '/ (' + formatNumber.format(count) + ')');
    const detail = busiestFolders.length ? '; the most in ' + busiestFolders.join(', ') : '';
    reasons.push('dossier cap: game/ has ' + formatNumber.format(entryCount) + ' files and directories (max ' + formatNumber.format(entryLimit) + ')' + detail);
  }
  if (totalBytes > byteLimit) {
    const largestFiles = regularFiles.toSorted((left, right) => right.size - left.size)
      .slice(0, 3)
      .map(file => 'game/' + file.relativePath + ' (' + formatNumber.format(file.size) + ' bytes)');
    reasons.push("dossier cap: game/'s files come to " + formatNumber.format(totalBytes) + ' bytes (max ' + formatNumber.format(byteLimit) + '); the largest: ' + largestFiles.join(', '));
  }

  const indexPage = regularFiles.find(file => file.relativePath === 'index.html');
  if (indexIsDirectory) {
    reasons.push('dossier: game/index.html is a directory, not the page');
  } else if (!indexPage) {
    reasons.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else if (indexPage.size > INDEX_HTML_MAX_BYTES) {
    reasons.push('dossier cap: game/index.html is ' + formatNumber.format(indexPage.size) + ' bytes (max ' + formatNumber.format(INDEX_HTML_MAX_BYTES) + ')');
  }
}

const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex');
const jpegPrefix = Buffer.from('ffd8ff', 'hex');
const screenshotNamePattern = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function hasScreenshotSignature(path: string): boolean {
  const signature = Buffer.alloc(pngSignature.length);
  const file = openSync(path, 'r');
  try {
    readSync(file, signature, 0, signature.length, 0);
  } finally {
    closeSync(file);
  }
  return signature.equals(pngSignature) || signature.subarray(0, jpegPrefix.length).equals(jpegPrefix);
}

function checkScreenshots(directory: string, reasons: string[]): void {
  if (!isDirectory(directory)) {
    reasons.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }

  const names = listDirectory(directory, 'screenshots/', reasons)
    .filter(entry => entry.isFile() && !entry.name.startsWith('.'))
    .map(entry => entry.name)
    .sort();
  const countLimit = Math.min(dossierLimits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const byteLimit = Math.min(dossierLimits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  if (names.length === 0) {
    reasons.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (names.length > countLimit) {
    reasons.push('dossier cap: screenshots/ has ' + formatNumber.format(names.length) + ' files (max ' + formatNumber.format(countLimit) + '): ' + names.join(', '));
  }

  for (const name of names) {
    const label = 'screenshots/' + name;
    const path = join(directory, name);
    if (!screenshotNamePattern.test(name)) {
      reasons.push('dossier: ' + label + ': a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -');
    }
    const size = lstatSync(path).size;
    if (size > byteLimit) {
      reasons.push('dossier cap: ' + label + ' is ' + formatNumber.format(size) + ' bytes (max ' + formatNumber.format(byteLimit) + ')');
    }
    if (!hasScreenshotSignature(path)) {
      reasons.push('dossier: ' + label + ' is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)');
    }
  }
}

packageNeonBloom();
