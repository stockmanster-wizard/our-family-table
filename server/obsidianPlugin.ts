import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer, PreviewServer } from 'vite';
import {
  parseMarkdownDocument,
  serializeRecipeToMarkdown,
  type ParsedDocument,
  type RecipeWritePayload,
} from './markdownParser';
import { loadCookbookOverview } from './overviewParser';

const LOCAL_OBSIDIAN_VAULT = '/Users/davidstockman/Documents/Synced/Cookbook';

function resolveVaultRoot(): string {
  const envPath = process.env.COOKBOOK_VAULT_PATH?.trim();
  if (envPath && fs.existsSync(envPath)) {
    return envPath;
  }
  if (fs.existsSync(LOCAL_OBSIDIAN_VAULT)) {
    return LOCAL_OBSIDIAN_VAULT;
  }
  return path.resolve(process.cwd(), 'cookbook-data');
}

const VAULT_ROOT = resolveVaultRoot();
const RECIPES_DIR = path.join(VAULT_ROOT, 'Recipes');
const TIPS_DIR = path.join(VAULT_ROOT, 'Tips');
const ASSETS_DIR = path.join(VAULT_ROOT, 'Assets');
const WEB_ASSETS_DIR = path.resolve(process.cwd(), 'cookbook-data', 'Assets-web');
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const MAX_COLLISION_SUFFIX = 100;

class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface ScrapbookEntry {
  filename: string;
  url: string;
  caption: string;
  kind: 'dish' | 'memory';
  width: number;
  height: number;
  linkedRecipes: Array<{ filename: string; title: string; folder: 'Recipes' | 'Tips' }>;
}

const DEFAULT_IMAGE_DIMENSIONS = { width: 1274, height: 1698 };
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const imageDimensionsCache = new Map<
  string,
  { width: number; height: number; mtimeMs: number }
>();

function parseJpegDimensions(fd: number, fileSize: number): { width: number; height: number } | null {
  const readSize = Math.min(fileSize, 65536);
  if (readSize < 12) return null;
  const buf = Buffer.alloc(readSize);
  const len = fs.readSync(fd, buf, 0, readSize, 0);
  let offset = 2;

  while (offset < len - 1) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (offset < len && buf[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= len) break;
    const marker = buf[offset];
    offset += 1;

    // Standalone markers without length
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }
    // Start of Scan — compressed image data starts here
    if (marker === 0xda) break;

    if (offset + 2 > len) break;
    const segmentLength = buf.readUInt16BE(offset);
    if (segmentLength < 2) break;

    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);

    if (isSof && offset + 7 <= len) {
      const height = buf.readUInt16BE(offset + 3);
      const width = buf.readUInt16BE(offset + 5);
      if (width > 0 && height > 0) {
        return { width, height };
      }
      break;
    }

    offset += segmentLength;
  }

  return null;
}

function getImageDimensions(filePath: string): { width: number; height: number } {
  try {
    const stat = fs.statSync(filePath);
    const cached = imageDimensionsCache.get(filePath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
      return { width: cached.width, height: cached.height };
    }

    let dimensions: { width: number; height: number } = DEFAULT_IMAGE_DIMENSIONS;
    const fd = fs.openSync(filePath, 'r');
    try {
      const header = Buffer.alloc(32);
      const bytesRead = fs.readSync(fd, header, 0, 32, 0);

      // PNG: 8-byte signature + 4-byte chunk length + 'IHDR' + uint32BE width + uint32BE height
      if (
        bytesRead >= 24 &&
        header.subarray(0, 8).equals(PNG_SIGNATURE) &&
        header.toString('ascii', 12, 16) === 'IHDR'
      ) {
        const width = header.readUInt32BE(16);
        const height = header.readUInt32BE(20);
        if (width > 0 && height > 0) {
          dimensions = { width, height };
        }
      } else if (bytesRead >= 2 && header[0] === 0xff && header[1] === 0xd8) {
        // JPEG SOF fallback
        const jpegDims = parseJpegDimensions(fd, stat.size);
        if (jpegDims) {
          dimensions = jpegDims;
        }
      }
    } finally {
      fs.closeSync(fd);
    }

    imageDimensionsCache.set(filePath, {
      width: dimensions.width,
      height: dimensions.height,
      mtimeMs: stat.mtimeMs,
    });
    return dimensions;
  } catch {
    return DEFAULT_IMAGE_DIMENSIONS;
  }
}

const IMAGE_MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        req.pause();
        fail(new HttpError(413, 'Request payload exceeds 2 MB limit'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve((raw ? JSON.parse(raw) : {}) as T);
      } catch {
        reject(new HttpError(400, 'Invalid JSON payload'));
      }
    });

    req.on('error', (err) => fail(err));
  });
}

function listAssets(): string[] {
  if (!fs.existsSync(ASSETS_DIR)) return [];
  return fs
    .readdirSync(ASSETS_DIR)
    .filter((file) => {
      const ext = path.extname(file).toLowerCase();
      return !file.startsWith('.') && ext in IMAGE_MIME_TYPES;
    })
    .sort((a, b) => a.localeCompare(b));
}

function readFolderDocs(
  dir: string,
  folder: 'Recipes' | 'Tips',
  availableAssets: Set<string>,
): ParsedDocument[] {
  if (!fs.existsSync(dir)) return [];
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md') && !f.startsWith('.'))
    .sort((a, b) => a.localeCompare(b));

  return files.map((filename) => {
    const fullPath = path.join(dir, filename);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const stat = fs.statSync(fullPath);
    return parseMarkdownDocument(raw, filename, folder, availableAssets, stat.mtime.toISOString());
  });
}

function buildScrapbook(
  assets: string[],
  recipes: ParsedDocument[],
  tips: ParsedDocument[],
): ScrapbookEntry[] {
  const memoryDoc = tips.find((t) => t.filename.toLowerCase().includes('memories'));
  const memoryCaptions = new Map<string, string>();
  const memorySet = new Set<string>();

  if (memoryDoc) {
    for (const ep of memoryDoc.embeddedPhotos) {
      if (ep.exists) {
        memorySet.add(ep.filename);
        if (ep.caption) {
          memoryCaptions.set(ep.filename, ep.caption);
        }
      }
    }
  }

  const recipeLinks = new Map<
    string,
    Array<{ filename: string; title: string; folder: 'Recipes' | 'Tips' }>
  >();

  for (const doc of [...recipes, ...tips]) {
    if (doc.filename.toLowerCase().includes('memories')) continue;
    for (const ep of doc.embeddedPhotos) {
      if (ep.exists && ep.caption && !memoryCaptions.has(ep.filename)) {
        memoryCaptions.set(ep.filename, ep.caption);
      }
    }
    for (const asset of doc.galleryAssets) {
      const list = recipeLinks.get(asset) ?? [];
      if (!list.some((item) => item.filename === doc.filename)) {
        list.push({
          filename: doc.filename,
          title: doc.title,
          folder: doc.folder,
        });
      }
      recipeLinks.set(asset, list);
    }
  }

  // Deduplicate wisdom links on kitchen-counter-chill.png
  const counterLinks = recipeLinks.get('kitchen-counter-chill.png');
  if (counterLinks && counterLinks.length > 1) {
    const isWisdomLink = (l: { filename: string; folder: 'Recipes' | 'Tips' }) =>
      l.folder === 'Tips' ||
      l.filename.toLowerCase().includes('pantry') ||
      l.filename.toLowerCase().includes('wisdom');
    const wisdomLinks = counterLinks.filter(isWisdomLink);
    if (wisdomLinks.length > 1) {
      const preferred =
        wisdomLinks.find((l) => l.folder === 'Tips') ?? wisdomLinks[0];
      recipeLinks.set('kitchen-counter-chill.png', [
        ...counterLinks.filter((l) => !isWisdomLink(l)),
        preferred,
      ]);
    }
  }

  return assets.map((filename) => {
    const linked = recipeLinks.get(filename) ?? [];
    const memoryCaption = memoryCaptions.get(filename);
    const isDirectDishPhoto =
      !memorySet.has(filename) ||
      filename.includes('waffles') ||
      linked.some((r) => r.filename.toLowerCase().replace(/[^a-z]/g, '').includes(filename.replace(/\.png$/, '').replace(/[^a-z]/g, '')));

    const kind: 'dish' | 'memory' = memorySet.has(filename) && !isDirectDishPhoto ? 'memory' : linked.length > 0 && !memorySet.has(filename) ? 'dish' : memorySet.has(filename) ? 'memory' : 'dish';

    const caption = memoryCaption ?? '';
    const fullAssetPath = path.join(ASSETS_DIR, filename);
    const { width, height } = getImageDimensions(fullAssetPath);
    const stat = fs.statSync(fullAssetPath);
    const version = `${stat.size}-${Math.floor(stat.mtimeMs)}`;

    return {
      filename,
      url: `/api/assets/${encodeURIComponent(filename)}?v=${version}`,
      caption,
      kind,
      width,
      height,
      linkedRecipes: linked.map(({ filename: f, title, folder }) => ({
        filename: f,
        title,
        folder,
      })),
    };
  });
}

function buildCookbookPayload() {
  const assets = listAssets();
  const assetSet = new Set(assets);
  const recipes = readFolderDocs(RECIPES_DIR, 'Recipes', assetSet);
  const tips = readFolderDocs(TIPS_DIR, 'Tips', assetSet);
  const scrapbook = buildScrapbook(assets, recipes, tips);
  const overview = loadCookbookOverview(VAULT_ROOT);
  const assetVersions: Record<string, string> = {};
  for (const entry of scrapbook) {
    const qIdx = entry.url.indexOf('?v=');
    if (qIdx !== -1) {
      assetVersions[entry.filename] = entry.url.slice(qIdx + 3);
    }
  }

  return {
    vaultPath: VAULT_ROOT,
    lastLoaded: new Date().toISOString(),
    overview,
    recipes,
    tips,
    assets,
    assetVersions,
    scrapbook,
  };
}

function safeResolveInDir(baseDir: string, filename: string): string | null {
  const cleanName = path.basename(filename);
  if (!cleanName || cleanName !== filename || cleanName.includes('..') || cleanName.includes('/') || cleanName.includes('\\')) {
    return null;
  }
  const resolved = path.resolve(baseDir, cleanName);
  const baseResolved = path.resolve(baseDir) + path.sep;
  if (!resolved.startsWith(baseResolved)) {
    return null;
  }
  return resolved;
}

function sanitizeNewFilename(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 80);
  const base = cleaned || 'Untitled Family Recipe';
  return base.endsWith('.md') ? base : `${base}.md`;
}

function attachCookbookMiddleware(
  server: ViteDevServer | PreviewServer,
  options: { allowWrites: boolean },
): void {
  const { allowWrites } = options;
  server.middlewares.use(async (req, res, next) => {
    const rawUrl = req.url || '';
    const parsedUrl = new URL(rawUrl, 'http://localhost:4848');
    const pathname = parsedUrl.pathname;

    try {
      // GET /api/cookbook
      if (req.method === 'GET' && pathname === '/api/cookbook') {
        const payload = buildCookbookPayload();
        sendJson(res, 200, payload);
        return;
      }

      // GET /api/assets/:filename
      if ((req.method === 'GET' || req.method === 'HEAD') && pathname.startsWith('/api/assets/')) {
        const encoded = pathname.slice('/api/assets/'.length);
        const filename = safeDecodeURIComponent(encoded);
        if (filename === null) {
          sendJson(res, 400, { error: 'Malformed asset filename encoding' });
          return;
        }
        const target = safeResolveInDir(ASSETS_DIR, filename);

        if (!target || !fs.existsSync(target)) {
          sendJson(res, 404, { error: 'Asset not found' });
          return;
        }

        const stat = fs.statSync(target);
        if (!stat.isFile()) {
          sendJson(res, 404, { error: 'Asset not found' });
          return;
        }

        const acceptsWebp = String(req.headers.accept || '').includes('image/webp');
        const webpCandidate = acceptsWebp
          ? safeResolveInDir(WEB_ASSETS_DIR, filename.replace(/\.[^.]+$/, '.webp'))
          : null;

        let servePath = target;
        let serveStat = stat;
        let ext = path.extname(target).toLowerCase();

        if (webpCandidate && fs.existsSync(webpCandidate)) {
          const wStat = fs.statSync(webpCandidate);
          if (wStat.isFile() && wStat.mtimeMs >= stat.mtimeMs - 1000) {
            servePath = webpCandidate;
            serveStat = wStat;
            ext = '.webp';
          }
        }

        const etag = `W/"${serveStat.size}-${Math.floor(serveStat.mtimeMs)}"`;
        res.setHeader('Vary', 'Accept');
        res.setHeader('ETag', etag);
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');

        if (req.headers['if-none-match'] === etag) {
          res.statusCode = 304;
          res.end();
          return;
        }

        const mime = IMAGE_MIME_TYPES[ext] || 'application/octet-stream';
        res.statusCode = 200;
        res.setHeader('Content-Type', mime);
        res.setHeader('Content-Length', serveStat.size);
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        const stream = fs.createReadStream(servePath);
        stream.on('error', () => {
          if (!res.headersSent) {
            sendJson(res, 500, { error: 'Failed to read asset' });
          } else {
            res.destroy();
          }
        });
        stream.pipe(res);
        return;
      }

      // POST /api/recipes (create new recipe)
      if (req.method === 'POST' && pathname === '/api/recipes') {
        if (!allowWrites) {
          sendJson(res, 403, { error: 'Recipe editing is disabled in read-only preview mode' });
          return;
        }
        const body = await readJsonBody<RecipeWritePayload>(req);
        if (!body.title || !body.title.trim()) {
          sendJson(res, 400, { error: 'Recipe title is required' });
          return;
        }

        let filename = sanitizeNewFilename(body.title);
        let target = safeResolveInDir(RECIPES_DIR, filename);
        if (!target) {
          sendJson(res, 400, { error: 'Invalid recipe filename' });
          return;
        }

        // Avoid silent collision when creating a brand new recipe
        if (fs.existsSync(target)) {
          const base = filename.replace(/\.md$/i, '');
          let suffix = 2;
          let resolvedTarget: string | null = null;
          while (suffix <= MAX_COLLISION_SUFFIX) {
            const candidate = `${base} (${suffix}).md`;
            const candidateTarget = safeResolveInDir(RECIPES_DIR, candidate);
            if (!candidateTarget) {
              sendJson(res, 400, { error: 'Invalid recipe filename' });
              return;
            }
            if (!fs.existsSync(candidateTarget)) {
              filename = candidate;
              resolvedTarget = candidateTarget;
              break;
            }
            suffix += 1;
          }
          if (!resolvedTarget) {
            sendJson(res, 409, { error: 'Too many recipes with the same title' });
            return;
          }
          target = resolvedTarget;
        }

        const markdown = serializeRecipeToMarkdown(body);
        fs.writeFileSync(target, markdown, 'utf8');

        const assetSet = new Set(listAssets());
        const stat = fs.statSync(target);
        const created = parseMarkdownDocument(
          markdown,
          filename,
          'Recipes',
          assetSet,
          stat.mtime.toISOString(),
        );
        sendJson(res, 201, {
          recipe: created,
          syncedAt: new Date().toISOString(),
        });
        return;
      }

      // PUT /api/recipes/:filename (update existing recipe or tip)
      if (req.method === 'PUT' && pathname.startsWith('/api/recipes/')) {
        if (!allowWrites) {
          sendJson(res, 403, { error: 'Recipe editing is disabled in read-only preview mode' });
          return;
        }
        const encoded = pathname.slice('/api/recipes/'.length);
        const filename = safeDecodeURIComponent(encoded);
        if (filename === null) {
          sendJson(res, 400, { error: 'Malformed recipe filename encoding' });
          return;
        }
        if (!filename.toLowerCase().endsWith('.md')) {
          sendJson(res, 400, { error: 'Recipe filename must end with .md' });
          return;
        }

        const body = await readJsonBody<RecipeWritePayload>(req);

        const requestedFolder = body.folder || (parsedUrl.searchParams.get('folder') as 'Recipes' | 'Tips' | null);
        let folder: 'Recipes' | 'Tips' = requestedFolder === 'Tips' ? 'Tips' : 'Recipes';
        let target = safeResolveInDir(folder === 'Tips' ? TIPS_DIR : RECIPES_DIR, filename);

        // If not found in default Recipes/, check Tips/
        if (target && !fs.existsSync(target) && !requestedFolder) {
          const altTarget = safeResolveInDir(TIPS_DIR, filename);
          if (altTarget && fs.existsSync(altTarget)) {
            folder = 'Tips';
            target = altTarget;
          }
        }

        if (!target) {
          sendJson(res, 400, { error: 'Invalid filename' });
          return;
        }

        if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
          sendJson(res, 404, { error: 'Recipe not found' });
          return;
        }

        const assetSet = new Set(listAssets());
        const existingRawMarkdown = fs.readFileSync(target, 'utf8');
        const markdown = serializeRecipeToMarkdown(body, existingRawMarkdown, assetSet);
        fs.writeFileSync(target, markdown, 'utf8');

        const stat = fs.statSync(target);
        const updated = parseMarkdownDocument(
          markdown,
          filename,
          folder,
          assetSet,
          stat.mtime.toISOString(),
        );

        sendJson(res, 200, {
          recipe: updated,
          syncedAt: new Date().toISOString(),
        });
        return;
      }

      next();
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.message });
        return;
      }
      const message = error instanceof Error ? error.message : 'Unexpected server error';
      sendJson(res, 500, { error: message });
    }
  });
}

export function obsidianCookbookPlugin(): Plugin {
  return {
    name: 'obsidian-cookbook-live-sync',
    configureServer(server) {
      attachCookbookMiddleware(server, { allowWrites: true });
    },
    configurePreviewServer(server) {
      attachCookbookMiddleware(server, { allowWrites: false });
    },
  };
}
