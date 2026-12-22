import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOCAL_VAULT_ROOT = '/Users/davidstockman/Documents/Synced/Cookbook';
const DEST_ROOT = path.resolve(__dirname, '..', 'cookbook-data');
const WEB_ASSETS_DIR = path.join(DEST_ROOT, 'Assets-web');

const SYNC_TARGETS = [
  { folder: 'Recipes', ext: '.md' },
  { folder: 'Tips', ext: '.md' },
  { folder: 'Assets', ext: '.png' },
];

const SYNC_ROOT_FILES = ['Cookbook Overview.md'];

function syncRootFile(filename) {
  const srcPath = path.join(LOCAL_VAULT_ROOT, filename);
  const destPath = path.join(DEST_ROOT, filename);

  if (!fs.existsSync(srcPath) || !fs.statSync(srcPath).isFile()) {
    return { exists: false, copied: false };
  }

  fs.mkdirSync(DEST_ROOT, { recursive: true });
  const srcStat = fs.statSync(srcPath);
  let needsCopy = true;

  if (fs.existsSync(destPath)) {
    const destStat = fs.statSync(destPath);
    if (
      destStat.isFile() &&
      destStat.size === srcStat.size &&
      Math.abs(destStat.mtimeMs - srcStat.mtimeMs) < 1000
    ) {
      needsCopy = false;
    }
  }

  if (needsCopy) {
    fs.copyFileSync(srcPath, destPath);
    fs.chmodSync(destPath, 0o644);
    fs.utimesSync(destPath, srcStat.atime, srcStat.mtime);
  } else {
    const mode = fs.statSync(destPath).mode & 0o777;
    if (mode !== 0o644) {
      fs.chmodSync(destPath, 0o644);
    }
  }

  return { exists: true, copied: needsCopy };
}

function syncFolder(folder, ext) {
  const srcDir = path.join(LOCAL_VAULT_ROOT, folder);
  const destDir = path.join(DEST_ROOT, folder);

  if (!fs.existsSync(srcDir)) {
    return { total: 0, copied: 0, removed: 0 };
  }

  fs.mkdirSync(destDir, { recursive: true });

  const srcEntries = fs
    .readdirSync(srcDir)
    .filter((name) => {
      if (name.startsWith('.')) return false;
      if (!name.toLowerCase().endsWith(ext)) return false;
      const full = path.join(srcDir, name);
      return fs.statSync(full).isFile();
    })
    .sort((a, b) => a.localeCompare(b));

  const srcSet = new Set(srcEntries);
  let copied = 0;

  for (const name of srcEntries) {
    const srcPath = path.join(srcDir, name);
    const destPath = path.join(destDir, name);
    const srcStat = fs.statSync(srcPath);

    let needsCopy = true;
    if (fs.existsSync(destPath)) {
      const destStat = fs.statSync(destPath);
      if (
        destStat.isFile() &&
        destStat.size === srcStat.size &&
        Math.abs(destStat.mtimeMs - srcStat.mtimeMs) < 1000
      ) {
        needsCopy = false;
      }
    }

    if (needsCopy) {
      fs.copyFileSync(srcPath, destPath);
      fs.chmodSync(destPath, 0o644);
      fs.utimesSync(destPath, srcStat.atime, srcStat.mtime);
      copied += 1;
    } else {
      const mode = fs.statSync(destPath).mode & 0o777;
      if (mode !== 0o644) {
        fs.chmodSync(destPath, 0o644);
      }
    }
  }

  // Remove stale files that no longer exist in the local Obsidian vault
  let removed = 0;
  for (const existing of fs.readdirSync(destDir)) {
    if (existing.startsWith('.')) continue;
    if (!existing.toLowerCase().endsWith(ext)) continue;
    if (!srcSet.has(existing)) {
      const stalePath = path.join(destDir, existing);
      if (fs.statSync(stalePath).isFile()) {
        fs.unlinkSync(stalePath);
        removed += 1;
      }
    }
  }

  return { total: srcEntries.length, copied, removed };
}

function buildWebpAssets() {
  const assetsDir = path.join(DEST_ROOT, 'Assets');
  if (!fs.existsSync(assetsDir)) return { total: 0, generated: 0, removed: 0 };
  fs.mkdirSync(WEB_ASSETS_DIR, { recursive: true });

  const pngFiles = fs
    .readdirSync(assetsDir)
    .filter((f) => !f.startsWith('.') && /\.(png|jpe?g)$/i.test(f))
    .sort((a, b) => a.localeCompare(b));

  const expectedWebps = new Set(pngFiles.map((f) => f.replace(/\.[^.]+$/, '.webp')));
  const toConvert = [];

  for (const file of pngFiles) {
    const srcPath = path.join(assetsDir, file);
    const webpName = file.replace(/\.[^.]+$/, '.webp');
    const destPath = path.join(WEB_ASSETS_DIR, webpName);
    const srcStat = fs.statSync(srcPath);
    if (!fs.existsSync(destPath) || fs.statSync(destPath).mtimeMs < srcStat.mtimeMs) {
      toConvert.push([srcPath, destPath]);
    }
  }

  if (toConvert.length > 0) {
    const pyScript = `
import sys, json
from PIL import Image, ImageOps
pairs = json.loads(sys.argv[1])
for src, dst in pairs:
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im)
        if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
            im = im.convert("RGBA")
        else:
            im = im.convert("RGB")
        im.thumbnail((1400, 1400), Image.Resampling.LANCZOS)
        im.save(dst, "WEBP", quality=82, method=4)
`;
    execFileSync('python3', ['-c', pyScript, JSON.stringify(toConvert)], { stdio: 'inherit' });
  }

  let removed = 0;
  for (const existing of fs.readdirSync(WEB_ASSETS_DIR)) {
    if (!expectedWebps.has(existing)) {
      fs.unlinkSync(path.join(WEB_ASSETS_DIR, existing));
      removed += 1;
    }
  }

  return { total: pngFiles.length, generated: toConvert.length, removed };
}

function main() {
  if (!fs.existsSync(LOCAL_VAULT_ROOT)) {
    console.log(
      `[sync-cookbook] Local vault not found at ${LOCAL_VAULT_ROOT}; leaving bundled cookbook-data/ untouched.`,
    );
    process.exit(0);
  }

  const summary = SYNC_TARGETS.map(({ folder, ext }) => {
    const stats = syncFolder(folder, ext);
    return `${folder}: ${stats.total} (${stats.copied} updated${stats.removed ? `, ${stats.removed} removed` : ''})`;
  });

  const webpStats = buildWebpAssets();
  summary.push(`Assets-web: ${webpStats.total} (${webpStats.generated} converted${webpStats.removed ? `, ${webpStats.removed} removed` : ''})`);

  for (const rootFile of SYNC_ROOT_FILES) {
    const stats = syncRootFile(rootFile);
    if (stats.exists) {
      summary.push(`${rootFile}: 1 (${stats.copied ? '1 updated' : '0 updated'})`);
    }
  }

  console.log(`[sync-cookbook] Synced from ${LOCAL_VAULT_ROOT} -> ${DEST_ROOT}`);
  console.log(`[sync-cookbook] ${summary.join(' | ')}`);
}

main();
