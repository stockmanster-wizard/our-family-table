import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const VAULT_ROOT = process.env.COOKBOOK_VAULT_PATH?.trim() || '/Users/davidstockman/Documents/Synced/Cookbook';
const RECIPES_DIR = path.join(VAULT_ROOT, 'Recipes');
const TIPS_DIR = path.join(VAULT_ROOT, 'Tips');
const ASSETS_DIR = path.join(VAULT_ROOT, 'Assets');
const ASSETS_LULU_DIR = path.join(VAULT_ROOT, 'Assets_Lulu_300dpi');
const OVERVIEW_PATH = path.join(VAULT_ROOT, 'Cookbook Overview.md');

const COVER_HTML_PATH = path.join(VAULT_ROOT, 'Family_Cookbook_Lulu_Cover.html');
const INTERIOR_HTML_PATH = path.join(VAULT_ROOT, 'Family_Cookbook_Lulu_Interior.html');
const COVER_PDF_PATH = path.join(VAULT_ROOT, 'Our_Family_Table_Lulu_Cover.pdf');
const INTERIOR_PDF_PATH = path.join(VAULT_ROOT, 'Our_Family_Table_Lulu_Interior.pdf');

const CHROME_BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// ---------------------------------------------------------------------------
// Text, Slug & Markdown Utilities
// ---------------------------------------------------------------------------

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(str) {
  return String(str ?? '')
    .toLowerCase()
    .replace(/[’']/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeLookupKey(str) {
  return String(str ?? '')
    .replace(/\.md$/i, '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .trim()
    .toLowerCase();
}

function stripQuotes(val) {
  const trimmed = String(val ?? '').trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\(["\\])/g, '$1').trim();
  }
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'").trim();
  }
  return trimmed;
}

function stripItalicMarkers(str) {
  const trimmed = String(str ?? '').trim();
  if (trimmed.length >= 2 && trimmed.startsWith('*') && trimmed.endsWith('*')) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function renderInlineMarkdown(text) {
  let clean = String(text ?? '')
    // Strip any Obsidian embeds if somehow present in prose
    .replace(/!\[\[[^\]]+\]\]/g, '')
    // Convert [[Target|Label]] or [[Target]] to plain label text
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .trim();

  let escaped = escapeHtml(clean);
  // Bold (**text**)
  escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic (*text*)
  escaped = escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return escaped;
}

// ---------------------------------------------------------------------------
// Frontmatter & Overview Parser
// ---------------------------------------------------------------------------

function parseFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, '\n');
  const fields = {};
  if (!normalized.startsWith('---')) {
    return { fields, body: normalized };
  }
  const endIdx = normalized.indexOf('\n---', 3);
  if (endIdx === -1) {
    return { fields, body: normalized };
  }

  const header = normalized.slice(3, endIdx);
  const body = normalized.slice(endIdx + 4).replace(/^\n+/, '');
  const lines = header.split('\n');
  let currentArrayKey = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const arrMatch = rawLine.match(/^\s+-\s+(.+)$/);
    if (arrMatch && currentArrayKey) {
      if (!Array.isArray(fields[currentArrayKey])) fields[currentArrayKey] = [];
      const val = stripQuotes(arrMatch[1]);
      if (val) fields[currentArrayKey].push(val);
      continue;
    }

    const kv = trimmed.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) {
      currentArrayKey = null;
      continue;
    }

    const key = kv[1].trim();
    const rawVal = kv[2].trim();
    if (rawVal === '') {
      currentArrayKey = key;
      fields[key] = [];
    } else if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
      currentArrayKey = null;
      const inner = rawVal.slice(1, -1).trim();
      fields[key] = inner
        ? inner.split(',').map((s) => stripQuotes(s)).filter(Boolean)
        : [];
    } else {
      currentArrayKey = null;
      fields[key] = stripQuotes(rawVal);
    }
  }

  return { fields, body };
}

function extractH2Sections(body) {
  const sections = [];
  const lines = body.split('\n');
  let current = null;

  for (const line of lines) {
    const m = line.match(/^##\s+(.+)$/);
    if (m) {
      if (current) sections.push(current);
      current = { heading: m[1].trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) sections.push(current);

  return sections.map((s) => ({
    heading: s.heading,
    content: s.lines.join('\n').trim(),
  }));
}

function parseOverview(raw) {
  const { fields, body } = parseFrontmatter(raw);
  const sections = extractH2Sections(body);
  const findSec = (kw) =>
    sections.find((s) => s.heading.toLowerCase().includes(kw.toLowerCase()))?.content || '';

  // Letter from Dad
  const letterRaw = findSec('letter from dad');
  const letterBlocks = letterRaw
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  let signoff = '— Dad';
  const paragraphs = [];
  for (let i = 0; i < letterBlocks.length; i++) {
    const block = letterBlocks[i];
    if (i === letterBlocks.length - 1 && /^(?:—|--|-)\s*\S/.test(block)) {
      signoff = block.replace(/^--/, '—');
    } else {
      paragraphs.push(block.replace(/\n+/g, ' ').trim());
    }
  }

  // Chapters
  const chaptersRaw = findSec('chapters');
  const chapters = [];
  let current = null;
  let lastPhoto = null;

  for (const rawLine of chaptersRaw.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const h3 = trimmed.match(/^###\s+(.+)$/);
    if (h3) {
      const heading = h3[1].trim();
      const colonIdx = heading.indexOf(':');
      current = {
        partNumber: colonIdx !== -1 ? heading.slice(0, colonIdx).trim() : heading,
        title: colonIdx !== -1 ? heading.slice(colonIdx + 1).trim() : heading,
        dividerPhoto: '',
        dividerCaption: '',
        items: [],
      };
      chapters.push(current);
      lastPhoto = null;
      continue;
    }
    if (!current) continue;

    if (/^\s+/.test(rawLine) && /^\*[^*].*\*$/.test(trimmed) && lastPhoto) {
      lastPhoto.caption = stripItalicMarkers(trimmed);
      lastPhoto = null;
      continue;
    }

    const embedOnly = trimmed.match(/^!\[\[([^\]]+)\]\]$/);
    if (embedOnly && current.items.length === 0 && !current.dividerPhoto) {
      current.dividerPhoto = embedOnly[1].split('|')[0].trim();
      lastPhoto = null;
      continue;
    }

    if (
      current.items.length === 0 &&
      current.dividerPhoto &&
      !current.dividerCaption &&
      /^\*[^*].*\*$/.test(trimmed)
    ) {
      current.dividerCaption = stripItalicMarkers(trimmed);
      lastPhoto = null;
      continue;
    }

    const bullet = trimmed.match(/^-\s+(.+)$/);
    if (!bullet) {
      lastPhoto = null;
      continue;
    }

    const content = bullet[1].trim();
    if (/^\[glossary\s+page\]$/i.test(content)) {
      current.items.push({ kind: 'glossary' });
      lastPhoto = null;
      continue;
    }

    const photoBullet = content.match(/^!\[\[([^\]]+)\]\]$/);
    if (photoBullet) {
      const item = { kind: 'photo', asset: photoBullet[1].split('|')[0].trim(), caption: '' };
      current.items.push(item);
      lastPhoto = item;
      continue;
    }

    const links = [...content.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1].split('|')[0].trim());
    if (links.length > 1) {
      current.items.push({ kind: 'combined', targets: links });
    } else if (links.length === 1) {
      current.items.push({ kind: 'doc', target: links[0] });
    }
    lastPhoto = null;
  }

  // Glossary
  const glossaryRaw = findSec('kitchen terms') || findSec('what this means');
  const glossary = [];
  for (const rawLine of glossaryRaw.split('\n')) {
    const trimmed = rawLine.trim();
    const m = trimmed.match(/^-\s+\*\*([^*]+)\*\*\s*(?:\(\*([^*]+)\*\))?\s*:\s*(.+)$/);
    if (m) {
      glossary.push({
        term: m[1].trim(),
        matchers: m[2] ? m[2].split(',').map((s) => s.trim()).filter(Boolean) : [m[1].trim()],
        definition: m[3].trim(),
      });
    }
  }

  return {
    title: typeof fields.title === 'string' && fields.title ? fields.title : 'Our Family Table',
    kicker: typeof fields.kicker === 'string' && fields.kicker ? fields.kicker : 'Stockman Family Cookbook',
    subtitle:
      typeof fields.subtitle === 'string' && fields.subtitle
        ? fields.subtitle
        : 'Recipes, Kitchen Wisdom & Family Memories',
    coverDedication:
      typeof fields.cover_dedication === 'string' && fields.cover_dedication
        ? fields.cover_dedication
        : 'Compiled with Love for My Kids',
    edition: typeof fields.edition === 'string' && fields.edition ? fields.edition : 'Christmas 2026',
    heroPhoto:
      typeof fields.hero_photo === 'string' && fields.hero_photo
        ? fields.hero_photo
        : 'Assets/dad-and-boys-kitchen-counter.png',
    backCoverPhotos: Array.isArray(fields.back_cover_photos) ? fields.back_cover_photos : [],
    letterFromDad: { paragraphs, signoff },
    chapters,
    glossary,
  };
}

// ---------------------------------------------------------------------------
// Asset Resolution (300dpi Lulu JPEG -> Assets PNG fallback)
// ---------------------------------------------------------------------------

function extractAssetFilename(ref) {
  if (!ref) return '';
  const cleaned = String(ref).replace(/^!\[\[/, '').replace(/\]\]$/, '').split('|')[0].trim();
  if (!cleaned) return '';
  return path.basename(cleaned);
}

function resolvePrintAsset(assetRef, { preferCover = false, preferStacked = false } = {}) {
  const filename = extractAssetFilename(assetRef);
  if (!filename || filename.toLowerCase().includes('placeholder')) return null;

  const base = filename.replace(/\.[^.]+$/, '');

  if (preferStacked) {
    const stackedJpg = `stacked_${base}.jpg`;
    if (fs.existsSync(path.join(ASSETS_LULU_DIR, stackedJpg))) {
      return `Assets_Lulu_300dpi/${stackedJpg}`;
    }
  }

  if (preferCover) {
    const coverJpg = `cover_${base}.jpg`;
    if (fs.existsSync(path.join(ASSETS_LULU_DIR, coverJpg))) {
      return `Assets_Lulu_300dpi/${coverJpg}`;
    }
  }

  const luluJpg = `${base}.jpg`;
  if (fs.existsSync(path.join(ASSETS_LULU_DIR, luluJpg))) {
    return `Assets_Lulu_300dpi/${luluJpg}`;
  }

  if (fs.existsSync(path.join(ASSETS_DIR, filename))) {
    return `Assets/${filename}`;
  }

  const pngFallback = `${base}.png`;
  if (fs.existsSync(path.join(ASSETS_DIR, pngFallback))) {
    return `Assets/${pngFallback}`;
  }

  return null;
}

// ---------------------------------------------------------------------------
// Recipe, Wisdom & Memory Caption Parsers
// ---------------------------------------------------------------------------

function loadMemoryCaptions() {
  const captions = new Map();
  const memoriesPath = path.join(TIPS_DIR, 'Kitchen Memories & Photos.md');
  if (!fs.existsSync(memoriesPath)) return captions;

  const lines = fs.readFileSync(memoriesPath, 'utf8').replace(/\r\n/g, '\n').split('\n');
  let lastFile = null;
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const embed = trimmed.match(/^!\[\[([^\]]+)\]\]$/);
    if (embed) {
      lastFile = extractAssetFilename(embed[1]);
      continue;
    }
    if (lastFile && /^\*[^*].*\*$/.test(trimmed)) {
      captions.set(lastFile, stripItalicMarkers(trimmed));
      lastFile = null;
    } else {
      lastFile = null;
    }
  }
  return captions;
}

function parseMarkdownDoc(filePath, folder) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const filename = path.basename(filePath);
  const { fields, body } = parseFrontmatter(raw);
  const sections = extractH2Sections(body);

  const titleFromH1 = body.match(/^#\s+(.+)$/m)?.[1]?.trim() || '';
  const title =
    (typeof fields.title === 'string' && fields.title) ||
    titleFromH1 ||
    filename.replace(/\.md$/i, '');

  const findSection = (pred) => sections.find((s) => pred(s.heading.toLowerCase()));

  const storySec = findSection((h) => h.includes('story') || h.includes('memor'));
  const ingredientsSec = findSection((h) => h.includes('ingredient'));
  const instructionsSec = findSection((h) => h.includes('instruction'));
  const notesSec = findSection((h) => h.includes('note') || h.includes('tip') || h.includes('enhancement'));

  // Story paragraphs
  const storyParagraphs = storySec
    ? storySec.content
        .split(/\n{2,}/)
        .map((p) => p.replace(/\n+/g, ' ').trim())
        .filter((p) => p && !p.startsWith('![['))
    : [];

  // Ingredients (with optional ### subheadings)
  const ingredientGroups = [];
  if (ingredientsSec) {
    let group = { name: '', items: [] };
    for (const rawLine of ingredientsSec.content.split('\n')) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      const h3 = trimmed.match(/^###\s+(.+)$/);
      if (h3) {
        if (group.name || group.items.length > 0) ingredientGroups.push(group);
        group = { name: h3[1].trim(), items: [] };
        continue;
      }
      const itemMatch = trimmed.match(/^(?:-\s*\[[ xX]\]|[-*•])\s+(.+)$/);
      if (itemMatch) {
        group.items.push(itemMatch[1].trim());
      }
    }
    if (group.name || group.items.length > 0) ingredientGroups.push(group);
  }

  // Instructions: supports both "1. **Title:** body" lists and "### 1. Title\nbody" blocks
  const instructions = [];
  if (instructionsSec) {
    const lines = instructionsSec.content.split('\n');
    let currentStep = null;

    const flushStep = () => {
      if (currentStep) {
        currentStep.body = currentStep.body.trim();
        if (currentStep.title || currentStep.body) instructions.push(currentStep);
        currentStep = null;
      }
    };

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;

      const h3Step = trimmed.match(/^###\s+(?:\d+\.\s*)?(.+)$/);
      if (h3Step) {
        flushStep();
        currentStep = { title: h3Step[1].trim().replace(/:$/, ''), body: '' };
        continue;
      }

      const numStep = trimmed.match(/^\d+\.\s+(.+)$/);
      if (numStep) {
        flushStep();
        const rest = numStep[1].trim();
        const boldLead = rest.match(/^\*\*([^*]+?)(?::)?\*\*\s*:?\s*(.*)$/);
        if (boldLead) {
          currentStep = { title: boldLead[1].trim().replace(/:$/, ''), body: boldLead[2].trim() };
        } else {
          currentStep = { title: '', body: rest };
        }
        continue;
      }

      if (currentStep) {
        currentStep.body = currentStep.body ? `${currentStep.body} ${trimmed}` : trimmed;
      }
    }
    flushStep();
  }

  // Notes
  const notesHeading = notesSec
    ? notesSec.heading.replace(/^[\p{Emoji}\p{Extended_Pictographic}\uFE0F\s]+/u, '').trim()
    : 'Notes & Tips';
  const notes = [];
  if (notesSec) {
    for (const rawLine of notesSec.content.split('\n')) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      const m = trimmed.match(/^(?:-\s*\[[ xX]\]|[-*•])\s+(.+)$/);
      if (m) notes.push(m[1].trim());
      else if (!trimmed.startsWith('![[')) notes.push(trimmed);
    }
  }

  const ingredientsHeading = ingredientsSec
    ? ingredientsSec.heading.replace(/^[\p{Emoji}\p{Extended_Pictographic}\uFE0F\s]+/u, '').trim()
    : 'Ingredients';

  // Collect distinct valid dish photos from frontmatter: `image` first (top), then `photo` (bottom)
  const fmImage = typeof fields.image === 'string' ? fields.image.trim() : '';
  const fmPhoto = typeof fields.photo === 'string' ? fields.photo.trim() : '';
  const photos = [];
  const seenAssets = new Set();
  for (const ref of [fmImage, fmPhoto]) {
    const asset = resolvePrintAsset(ref);
    if (asset && !seenAssets.has(asset)) {
      seenAssets.add(asset);
      photos.push({
        asset,
        filename: extractAssetFilename(ref),
      });
    }
  }
  const resolvedPhoto = photos[0]?.asset || null;
  const resolvedPhotoFilename = photos[0]?.filename || '';

  return {
    filename,
    folder,
    title,
    prepTime: typeof fields.prep_time === 'string' ? fields.prep_time : '',
    cookTime: typeof fields.cook_time === 'string' ? fields.cook_time : '',
    yieldText: typeof fields.yield === 'string' ? fields.yield : '',
    source: typeof fields.source === 'string' ? fields.source : '',
    photos,
    photoAsset: resolvedPhoto,
    photoFilename: resolvedPhotoFilename,
    storyParagraphs,
    ingredientsHeading: ingredientsHeading || 'Ingredients',
    ingredientGroups,
    instructions,
    notesHeading: notesHeading || 'Notes & Tips',
    notes,
    sections,
  };
}

function loadAllDocs() {
  const map = new Map();
  for (const [folder, dir] of [
    ['Recipes', RECIPES_DIR],
    ['Tips', TIPS_DIR],
  ]) {
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('.'))) {
      const doc = parseMarkdownDoc(path.join(dir, file), folder);
      map.set(normalizeLookupKey(file), doc);
      map.set(normalizeLookupKey(doc.title), doc);
    }
  }
  return map;
}

// ---------------------------------------------------------------------------
// HTML Rendering Helpers
// ---------------------------------------------------------------------------

function renderFooter(bookTitle, pageLabel, side) {
  if (side === 'recto') {
    return `<div class="page-footer"><span>${escapeHtml(bookTitle)}</span><span>Page ${escapeHtml(pageLabel)}</span></div>`;
  }
  return `<div class="page-footer"><span>Page ${escapeHtml(pageLabel)}</span><span>${escapeHtml(bookTitle)}</span></div>`;
}

function renderWisdomBlockHtml(sectionContent) {
  const lines = sectionContent.split('\n');
  const html = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      html.push('</ul>');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed === '---') {
      closeList();
      continue;
    }
    const h3 = trimmed.match(/^###\s+(.+)$/);
    if (h3) {
      closeList();
      html.push(`<h3>${escapeHtml(h3[1].trim())}</h3>`);
      continue;
    }
    const li = trimmed.match(/^(?:[-*•])\s+(.+)$/);
    if (li) {
      if (!inList) {
        html.push('<ul>');
        inList = true;
      }
      html.push(`<li>${renderInlineMarkdown(li[1])}</li>`);
      continue;
    }
    closeList();
    html.push(`<p>${renderInlineMarkdown(trimmed)}</p>`);
  }
  closeList();
  return html.join('\n');
}

function renderIngredientsHtml(doc) {
  const parts = [`<h2>${escapeHtml(doc.ingredientsHeading)}</h2>`];
  for (const group of doc.ingredientGroups) {
    if (group.name) {
      parts.push(`<h3>${escapeHtml(group.name)}</h3>`);
    }
    parts.push('<ul class="ingredient-list">');
    for (const item of group.items) {
      parts.push(`<li><span class="chk">☐</span> <span>${renderInlineMarkdown(item)}</span></li>`);
    }
    parts.push('</ul>');
  }
  return parts.join('\n');
}

function renderInstructionsHtml(steps) {
  const parts = ['<ol class="instruction-list">'];
  for (const step of steps) {
    if (step.title) {
      parts.push(
        `<li><strong>${escapeHtml(step.title)}:</strong> ${renderInlineMarkdown(step.body)}</li>`,
      );
    } else {
      parts.push(`<li>${renderInlineMarkdown(step.body)}</li>`);
    }
  }
  parts.push('</ol>');
  return parts.join('\n');
}

function renderRecipePageBody(doc, chapter) {
  const id = slugify(doc.title);
  const kicker = `${chapter.partNumber} · ${chapter.title}`;

  const metaParts = [];
  if (doc.prepTime) metaParts.push(`<span><strong>Prep:</strong> ${escapeHtml(doc.prepTime)}</span>`);
  if (doc.cookTime) metaParts.push(`<span><strong>Cook:</strong> ${escapeHtml(doc.cookTime)}</span>`);
  if (doc.yieldText) metaParts.push(`<span><strong>Yield:</strong> ${escapeHtml(doc.yieldText)}</span>`);
  const metaHtml =
    metaParts.length > 0
      ? `<div class="meta-bar">${metaParts.join(' <span class="meta-sep">•</span> ')}</div>`
      : '';

  const ingredientCount = doc.ingredientGroups.reduce((acc, g) => acc + g.items.length, 0);
  const instructionChars = doc.instructions.reduce(
    (acc, s) => acc + (s.title?.length || 0) + s.body.length,
    0,
  );
  const storyChars = doc.storyParagraphs.reduce((acc, p) => acc + p.length, 0);
  const notesChars = doc.notes.reduce((acc, n) => acc + n.length, 0);
  const isDense =
    ingredientCount >= 18 ||
    instructionChars >= 2100 ||
    storyChars + instructionChars + notesChars >= 3100;

  const storyHtml =
    doc.storyParagraphs.length > 0
      ? `<div class="story-card">
      <div class="story-label">Dad’s Story &amp; Memories</div>
      ${doc.storyParagraphs.map((p) => `<p>${renderInlineMarkdown(p)}</p>`).join('\n      ')}
    </div>`
      : '';

  const heroHtml = storyHtml
    ? `<div class="hero-row story-only-hero">
    ${storyHtml}
  </div>`
    : '';

  const notesHtml =
    doc.notes.length > 0
      ? `<div class="notes-box"><h3>${escapeHtml(doc.notesHeading)}</h3><ul>\n${doc.notes
          .map((n) => `<li>${renderInlineMarkdown(n)}</li>`)
          .join('\n')}\n</ul></div>`
      : '';

  return {
    id,
    tocTitle: doc.title,
    pageClasses: `recipe-page layout-no-photo${isDense ? ' recipe-dense' : ''}`,
    innerHtml: `  <div class="page-header">
    <div class="part-kicker">${escapeHtml(kicker)}</div>
    <h1>${escapeHtml(doc.title)}</h1>
    ${metaHtml}
  </div>
  ${heroHtml}
  <div class="recipe-columns">
    <div class="col-ingredients">
      ${renderIngredientsHtml(doc)}
    </div>
    <div class="col-instructions">
      <h2>Instructions</h2>
      ${renderInstructionsHtml(doc.instructions)}
      ${notesHtml}
    </div>
  </div>`,
  };
}

function renderRecipeCompanionPhotoPage(doc, photoSide, memoryCaptions) {
  const id = `${slugify(doc.title)}-photo`;
  const labelText = photoSide === 'verso' ? `${doc.title} →` : `← ${doc.title}`;
  const validPhotos = doc.photos.slice(0, 2);

  if (validPhotos.length >= 2) {
    const slotsHtml = validPhotos
      .map((p) => {
        const stackedSrc = resolvePrintAsset(p.filename, { preferStacked: true }) || p.asset;
        return `        <div class="stacked-photo-slot">
          <img src="${escapeHtml(stackedSrc)}" alt="${escapeHtml(doc.title)}">
        </div>`;
      })
      .join('\n');

    return {
      id,
      pageClasses: 'photo-only-page recipe-companion-photo',
      innerHtml: `  <div class="photo-only-frame">
    <div class="photo-only-mat stacked-companion-mat">
      <div class="stacked-photo-stack">
${slotsHtml}
      </div>
      <div class="photo-companion-label">${escapeHtml(labelText)}</div>
    </div>
  </div>`,
    };
  }

  const primary = validPhotos[0];
  const caption = primary.filename ? memoryCaptions.get(primary.filename) || '' : '';
  return {
    id,
    pageClasses: 'photo-only-page recipe-companion-photo',
    innerHtml: `  <div class="photo-only-frame">
    <div class="photo-only-mat">
      <img src="${escapeHtml(primary.asset)}" alt="${escapeHtml(doc.title)}">${
        caption ? `\n      <div class="photo-only-caption">${escapeHtml(caption)}</div>` : ''
      }
      <div class="photo-companion-label">${escapeHtml(labelText)}</div>
    </div>
  </div>`,
  };
}

function renderWisdomDocPage(doc, chapter) {
  const id = slugify(doc.title);
  const kicker = `${chapter.partNumber} · ${chapter.title}`;
  const basicSec = doc.sections.find((s) => s.heading.toLowerCase().includes('basic'));
  const knifeSec = doc.sections.find((s) => s.heading.toLowerCase().includes('knife'));
  const safetySec = doc.sections.find((s) => s.heading.toLowerCase().includes('safety'));

  return {
    id,
    tocTitle: doc.title,
    pageClasses: 'recipe-page',
    innerHtml: `  <div class="page-header">
    <div class="part-kicker">${escapeHtml(kicker)}</div>
    <h1>${escapeHtml(doc.title)}</h1>
  </div>

  <div class="wisdom-grid" style="margin-top: 6px;">
    <div class="wisdom-col">
      <div class="wisdom-block">
        <h2>${escapeHtml(basicSec?.heading || 'Basic Tips')}</h2>
        ${renderWisdomBlockHtml(basicSec?.content || '')}
      </div>
    </div>
    <div class="wisdom-col">
      <div class="wisdom-block">
        <h2>${escapeHtml(knifeSec?.heading || 'Knife Skills & Technique Hacks')}</h2>
        ${renderWisdomBlockHtml(knifeSec?.content || '')}
      </div>
    </div>
  </div>

  ${
    safetySec
      ? `<div class="notes-box safety-callout" style="margin-top: 16px;">
    <h3>${escapeHtml(safetySec.heading)}</h3>
    ${renderWisdomBlockHtml(safetySec.content)}
  </div>`
      : ''
  }`,
  };
}

function renderPantryDocPage(doc, chapter) {
  const id = slugify(doc.title);
  const kicker = `${chapter.partNumber} · ${chapter.title}`;
  const mainSec = doc.sections.find((s) => !s.heading.toLowerCase().includes('memento'));
  const pantryPhoto = doc.photoFilename
    ? resolvePrintAsset(doc.photoFilename, { preferStacked: true }) || doc.photoAsset
    : doc.photoAsset;
  const photoHtml = pantryPhoto
    ? `<div class="photo-card pantry-large-photo">
      <img src="${escapeHtml(pantryPhoto)}" alt="${escapeHtml(doc.title)}">
    </div>`
    : '';

  return {
    id,
    tocTitle: doc.title,
    pageClasses: 'recipe-page',
    innerHtml: `  <div class="page-header">
    <div class="part-kicker">${escapeHtml(kicker)}</div>
    <h1>${escapeHtml(doc.title)}</h1>
  </div>

  <div class="${photoHtml ? 'pantry-feature-layout' : 'pantry-text-only'}">
    ${photoHtml}
    <div class="pantry-text-col">
      <div class="wisdom-block">
        <h2>${escapeHtml(mainSec?.heading || "Dad's Essential Pantry Staples")}</h2>
        ${renderWisdomBlockHtml(mainSec?.content || '')}
      </div>
      <div class="notes-box" style="margin-top: 16px;">
        <h3>Notes &amp; Tips</h3>
        <ul>
          <li><em>Good cooking isn&apos;t about following rules blindly; it&apos;s about understanding how salt, fat, acid, and heat work together.</em></li>
        </ul>
      </div>
    </div>
  </div>`,
  };
}

function renderGlossaryPage(glossary, chapter) {
  const id = 'kitchen-terms-translated';
  const kicker = `${chapter.partNumber} · ${chapter.title}`;
  const cards = glossary
    .map(
      (entry) => `    <div class="glossary-card">
      <h3>${escapeHtml(entry.term)}</h3>
      <p>${renderInlineMarkdown(entry.definition)}</p>
    </div>`,
    )
    .join('\n');

  return {
    id,
    tocTitle: 'Kitchen Terms Translated',
    pageClasses: 'recipe-page glossary-page',
    innerHtml: `  <div class="page-header">
    <div class="part-kicker">${escapeHtml(kicker)}</div>
    <h1>Kitchen Terms Translated</h1>
    <p class="recipe-quote" style="margin-bottom: 0;">Plain-English translations for the cooking lingo that pops up across these recipes.</p>
  </div>

  <div class="glossary-grid">
${cards}
  </div>`,
  };
}

function renderCombinedBreakfastPage(docs, chapter) {
  const fried = docs[0];
  const scrambled = docs[1];
  const bacon = docs[2];
  const kicker = `${chapter.partNumber} · ${chapter.title}`;
  const combinedTitle = 'Breakfast Basics: Eggs & Oven-Fried Bacon';
  const validPhoto = docs.find((d) => d.photoAsset)?.photoAsset || null;

  const baconStoryHtml = (bacon?.storyParagraphs || [])
    .map((p) => `<p>${renderInlineMarkdown(p)}</p>`)
    .join('\n      ');

  const heroHtml = validPhoto
    ? `<div class="hero-row">
    <div class="story-card" id="oven-fried-bacon">
      <div class="story-label">Dad’s Story &amp; The Bacon Foil Cleanup Hack</div>
      ${baconStoryHtml}
    </div>
    <div class="photo-card">
      <img src="${escapeHtml(validPhoto)}" alt="${escapeHtml(combinedTitle)}">
    </div>
  </div>`
    : `<div class="hero-row story-only-hero">
    <div class="story-card" id="oven-fried-bacon">
      <div class="story-label">Dad’s Story &amp; The Bacon Foil Cleanup Hack</div>
      ${baconStoryHtml}
    </div>
  </div>`;

  const baconLeadIngredient = bacon?.ingredientGroups?.[0]?.items?.[0] || 'Thick-cut bacon';

  return {
    id: 'fried-egg',
    tocTitle: combinedTitle,
    pageClasses: `recipe-page ${validPhoto ? 'layout-photo-top-right' : 'layout-no-photo'}`,
    innerHtml: `  <div class="page-header">
    <div class="part-kicker">${escapeHtml(kicker)}</div>
    <h1>${escapeHtml(combinedTitle)}</h1>
    <div class="meta-bar"><span><strong>Eggs Prep/Cook:</strong> 5 minutes</span> <span class="meta-sep">•</span> <span><strong>Oven Bacon:</strong> 400°F for 15–18 minutes</span> <span class="meta-sep">•</span> <span><strong>Ingredients:</strong> Eggs, Unsalted Butter, Salt &amp; Pepper, Thick-Cut Bacon</span></div>
  </div>
  ${heroHtml}
  <div class="wisdom-grid" style="margin-bottom: 12px;">
    <div class="col-ingredients" style="background: #fdfbf8;">
      <h2>${escapeHtml(fried?.title || 'Fried Egg')}</h2>
      ${renderInstructionsHtml(fried?.instructions || [])}
    </div>
    <div class="col-ingredients" id="scrambled-eggs" style="background: #fdfbf8;">
      <h2>${escapeHtml(scrambled?.title || 'Scrambled Eggs')}</h2>
      ${renderInstructionsHtml(scrambled?.instructions || [])}
    </div>
  </div>

  <div class="bacon-feature-card">
    <h2>${escapeHtml(bacon?.title || 'Oven-Fried Bacon')} (${escapeHtml(baconLeadIngredient)})</h2>
    ${renderInstructionsHtml(bacon?.instructions || [])}
  </div>`,
  };
}

// ---------------------------------------------------------------------------
// Cover HTML Compiler
// ---------------------------------------------------------------------------

function buildCoverHtml(overview) {
  const frontPhoto = resolvePrintAsset(overview.heroPhoto, { preferCover: true });
  if (!frontPhoto) {
    throw new Error(`Front cover hero_photo could not be resolved: ${overview.heroPhoto}`);
  }

  const backCards = overview.backCoverPhotos.slice(0, 4).map((ref) => {
    const resolved = resolvePrintAsset(ref, { preferStacked: true });
    if (!resolved) {
      throw new Error(`Back cover photo could not be resolved: ${ref}`);
    }
    const alt = extractAssetFilename(ref)
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\bboys\b/gi, 'kids');
    return `        <div class="back-photo-card">
          <img src="${escapeHtml(resolved)}" alt="${escapeHtml(alt)}">
        </div>`;
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(overview.title)} — Lulu 17.25x11.25 Coil Cover</title>
<style>
  :root {
    --ink: #231f20;
    --muted: #5c5552;
    --accent: #7a2e22;
    --gold: #c69c53;
    --parchment: #faf5ed;
    --parchment-deep: #f3eadc;
    --border: #dfd5c6;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  @page {
    size: 17.25in 11.25in;
    margin: 0;
  }

  html, body {
    width: 17.25in;
    height: 11.25in;
    margin: 0;
    padding: 0;
    background: var(--parchment-deep);
    font-family: "Georgia", "Garamond", "Times New Roman", serif;
    color: var(--ink);
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
    overflow: hidden;
  }

  /* Full 17.25" x 11.25" Spread Canvas (includes 0.125" bleed on all outer edges; center line at 8.625") */
  .cover-spread {
    width: 17.25in;
    height: 11.25in;
    display: grid;
    grid-template-columns: 8.625in 8.625in;
    background: #f2e9dc;
    position: relative;
  }

  /* Back Cover (Left Half: 0" to 8.625") */
  .back-cover {
    width: 8.625in;
    height: 11.25in;
    padding: 0.72in 0.75in 0.72in 0.72in;
    display: flex;
    flex-direction: column;
  }

  /* Front Cover (Right Half: 8.625" to 17.25") */
  .front-cover {
    width: 8.625in;
    height: 11.25in;
    padding: 0.72in 0.72in 0.72in 0.75in;
    display: flex;
    flex-direction: column;
  }

  .heirloom-frame {
    width: 100%;
    height: 100%;
    background: #fffdf9;
    border: 2.5px solid var(--accent);
    outline: 1.2px solid var(--gold);
    outline-offset: -9px;
    padding: 0.52in 0.50in;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    text-align: center;
  }

  .front-top {
    margin-top: 0.12in;
  }
  .ornament {
    color: var(--gold);
    font-size: 16pt;
    letter-spacing: 0.2em;
    margin-bottom: 10pt;
  }
  .front-title {
    font-size: 46pt;
    line-height: 1.1;
    color: var(--ink);
    font-weight: bold;
    letter-spacing: -0.01em;
    margin-bottom: 10pt;
  }
  .front-subtitle {
    font-size: 17pt;
    font-style: italic;
    color: var(--muted);
  }
  .title-rule {
    width: 1.8in;
    height: 2px;
    background: var(--gold);
    margin: 16pt auto 0 auto;
  }

  .front-photo-mat {
    width: 5.55in;
    background: #ffffff;
    border: 1.5px solid #d8cbb8;
    padding: 0.16in;
    border-radius: 4px;
  }
  .front-photo-mat img {
    width: 100%;
    height: 3.95in;
    object-fit: cover;
    display: block;
    border-radius: 2px;
  }

  .front-bottom {
    margin-bottom: 0.08in;
  }
  .front-dedication {
    font-size: 13.5pt;
    font-weight: bold;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--accent);
    margin-bottom: 6pt;
  }
  .front-year {
    font-size: 12pt;
    font-style: italic;
    color: var(--muted);
  }

  .back-photo-grid {
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    gap: 0.24in;
    align-items: stretch;
  }
  .back-photo-card {
    background: #ffffff;
    border: 1.5px solid #d8cbb8;
    padding: 0.12in;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .back-photo-card img {
    width: 100%;
    height: 3.75in;
    object-fit: contain;
    background: #faf6f0;
    display: block;
    border-radius: 2px;
  }
</style>
</head>
<body>

<div class="cover-spread">
  <!-- LEFT HALF: BACK COVER (0" to 8.625") -->
  <section class="back-cover">
    <div class="heirloom-frame" style="justify-content: center;">
      <div class="back-photo-grid">
${backCards.join('\n')}
      </div>
    </div>
  </section>

  <!-- RIGHT HALF: FRONT COVER (8.625" to 17.25") -->
  <section class="front-cover">
    <div class="heirloom-frame">
      <div class="front-top">
        <div class="ornament">✦ ✦ ✦</div>
        <h1 class="front-title">${escapeHtml(overview.title)}</h1>
        <p class="front-subtitle">${escapeHtml(overview.subtitle)}</p>
        <div class="title-rule"></div>
      </div>

      <div class="front-photo-mat">
        <img src="${escapeHtml(frontPhoto)}" alt="${escapeHtml(overview.title)}">
      </div>

      <div class="front-bottom">
        <div class="front-dedication">${escapeHtml(overview.coverDedication)}</div>
        <div class="front-year">${escapeHtml(overview.edition)}</div>
      </div>
    </div>
  </section>
</div>

</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// Interior HTML Compiler
// ---------------------------------------------------------------------------

const INTERIOR_CSS = `  :root {
    --ink: #231f20;
    --muted: #5c5552;
    --accent: #7a2e22;
    --accent-soft: #b85d43;
    --gold: #c69c53;
    --paper: #ffffff;
    --parchment: #faf6f0;
    --border: #e4dcd0;
    --bg: #ece7df;
  }

  * {
    box-sizing: border-box;
  }

  body {
    font-family: "Georgia", "Garamond", "Times New Roman", serif;
    color: var(--ink);
    background: var(--bg);
    margin: 0;
    padding: 68px 20px 60px 20px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }

  /* Screen Review Toolbar */
  .review-toolbar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 1000;
    background: #231f20;
    color: #fff;
    padding: 10px 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 13px;
  }
  .review-toolbar .brand {
    font-weight: 700;
    letter-spacing: 0.03em;
    color: #f3e9dc;
    white-space: nowrap;
  }
  .review-toolbar .nav-links {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    align-items: center;
  }
  .review-toolbar a {
    color: #e4dcd0;
    text-decoration: none;
    transition: color 0.15s;
  }
  .review-toolbar a:hover {
    color: #fff;
    text-decoration: underline;
  }
  .review-toolbar .print-btn {
    background: var(--accent);
    color: #fff;
    border: 1px solid #9e4738;
    padding: 6px 14px;
    border-radius: 6px;
    cursor: pointer;
    font-weight: 600;
    font-size: 13px;
    white-space: nowrap;
  }
  .review-toolbar .print-btn:hover {
    background: #91382a;
  }

  /* Book Page Container (8.5in x 11in proportion on screen & print) */
  .book-page {
    max-width: 816px;
    min-height: 1056px;
    margin: 0 auto 36px auto;
    background: var(--paper);
    padding: 44px 52px 48px 52px;
    border-radius: 6px;
    position: relative;
    display: flex;
    flex-direction: column;
  }

  /* Double-Sided Book Pagination: Recto (Right/Odd) & Verso (Left/Even) */
  .book-page.recto {
    padding-left: 64px;
    padding-right: 44px;
    border-left: 4px solid #dcd3c6;
  }
  .book-page.verso {
    padding-left: 44px;
    padding-right: 64px;
    border-right: 4px solid #dcd3c6;
  }

  .page-footer {
    width: 100%;
    margin-top: auto;
    padding-top: 12px;
    border-top: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
    color: #8c827a;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  /* Intro Page */
  .intro-page {
    justify-content: flex-start;
    padding: 64px 72px;
  }
  .intro-box {
    background: var(--parchment);
    border: 1px solid var(--border);
    border-left: 4px solid var(--accent);
    padding: 28px 32px;
    border-radius: 6px;
    margin-top: 24px;
    font-size: 16px;
    line-height: 1.75;
  }
  .intro-box p {
    margin: 0 0 14px 0;
  }
  .intro-box p:last-child {
    margin-bottom: 0;
  }

  /* Table of Contents */
  .toc-page .page-header {
    margin-bottom: 10px;
    padding-bottom: 8px;
  }
  .toc-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px 28px;
    margin-top: 8px;
  }
  .toc-group h3 {
    font-size: 13px;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--accent);
    border-bottom: 1.5px solid var(--accent);
    padding-bottom: 4px;
    margin: 0 0 6px 0;
  }
  .toc-list {
    list-style: none;
    padding: 0;
    margin: 0 0 6px 0;
  }
  .toc-list li {
    margin-bottom: 3.5px;
    font-size: 12.2px;
  }
  .toc-section-entry {
    margin-top: 4px;
  }
  .toc-list a {
    display: flex;
    align-items: baseline;
    text-decoration: none;
    color: var(--ink);
  }
  .toc-list a:hover .toc-title {
    color: var(--accent);
    text-decoration: underline;
  }
  .toc-title {
    font-weight: 500;
  }
  .toc-dots {
    flex: 1;
    border-bottom: 1px dotted #c7bdb1;
    margin: 0 6px;
  }
  .toc-page {
    font-variant-numeric: tabular-nums;
    color: var(--muted);
    font-size: 12px;
    font-weight: 600;
  }

  /* Page Header */
  .page-header {
    margin-bottom: 14px;
    border-bottom: 2px solid var(--ink);
    padding-bottom: 10px;
  }
  .part-kicker {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--accent);
    margin-bottom: 3px;
  }
  h1 {
    font-size: 27px;
    line-height: 1.15;
    color: var(--ink);
    margin: 0 0 6px 0;
  }
  .recipe-quote {
    font-size: 13.5px;
    font-style: italic;
    color: var(--muted);
    margin: 0 0 8px 0;
  }
  .meta-bar {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 11.5px;
    color: #4a4340;
    background: var(--parchment);
    border: 1px solid var(--border);
    padding: 5px 10px;
    border-radius: 4px;
    display: inline-block;
  }
  .meta-sep {
    color: var(--gold);
    margin: 0 4px;
  }

  /* Hero Row: Story + Photo */
  .hero-row {
    display: grid;
    grid-template-columns: 1.15fr 0.85fr;
    gap: 16px;
    align-items: stretch;
    margin-bottom: 16px;
  }
  .hero-row.story-only-hero {
    grid-template-columns: 1fr;
  }
  .story-card {
    background: var(--parchment);
    border: 1px solid var(--border);
    border-left: 3.5px solid var(--accent);
    border-radius: 5px;
    padding: 12px 15px;
    font-size: 12.8px;
    line-height: 1.52;
    color: #2f2a28;
  }
  .story-card p {
    margin: 0 0 8px 0;
  }
  .story-card p:last-child {
    margin-bottom: 0;
  }
  .story-label {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--accent);
    margin-bottom: 6px;
  }
  .photo-card {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }
  .photo-card img {
    width: auto;
    max-width: 100%;
    max-height: 215px;
    object-fit: contain;
    border-radius: 3px;
    display: block;
    margin: 0 auto;
  }
  .photo-caption {
    font-size: 11.5px;
    font-style: italic;
    color: var(--muted);
    text-align: center;
    margin-top: 6px;
    line-height: 1.35;
  }

  /* Two-Column Recipe Body */
  .recipe-columns {
    display: grid;
    grid-template-columns: 0.38fr 0.62fr;
    gap: 22px;
    align-items: start;
  }
  .col-ingredients {
    background: #fdfbf8;
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 12px 14px;
  }
  .col-ingredients h2, .col-instructions h2, .wisdom-block h2, .bacon-feature-card h2 {
    font-size: 15px;
    color: var(--accent);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    margin: 0 0 8px 0;
    padding-bottom: 4px;
    border-bottom: 1px solid var(--border);
  }
  .col-ingredients h3, .col-instructions h3, .wisdom-block h3 {
    font-size: 13px;
    color: var(--ink);
    margin: 10px 0 4px 0;
    font-weight: 700;
  }
  .ingredient-list {
    list-style: none;
    padding: 0;
    margin: 0 0 8px 0;
    font-size: 12.5px;
    line-height: 1.42;
  }
  .ingredient-list li {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    margin-bottom: 5px;
  }
  .ingredient-list .chk {
    color: var(--accent-soft);
    font-size: 12px;
    line-height: 1.4;
    user-select: none;
  }
  .col-instructions {
    font-size: 12.8px;
    line-height: 1.48;
  }
  .col-instructions p {
    margin: 0 0 7px 0;
  }
  .instruction-list {
    margin: 0 0 10px 0;
    padding-left: 18px;
  }
  .instruction-list li {
    margin-bottom: 6px;
  }
  .notes-box {
    margin-top: 10px;
    background: var(--parchment);
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 9px 12px;
    font-size: 12px;
    line-height: 1.42;
  }
  .notes-box h3 {
    margin: 0 0 4px 0 !important;
    font-size: 12px !important;
    color: var(--accent) !important;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .notes-box ul {
    margin: 4px 0 0 0;
    padding-left: 16px;
  }
  .notes-box li {
    margin-bottom: 3px;
  }
  .bacon-feature-card {
    background: #fdfbf8;
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 12px 16px;
    font-size: 12.4px;
    line-height: 1.45;
  }
  .safety-callout {
    border-left: 3.5px solid var(--accent);
    margin-top: 12px;
  }

  /* Wisdom & Pantry Pages */
  .wisdom-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px 22px;
    font-size: 12.4px;
    line-height: 1.46;
  }
  .wisdom-block p {
    margin: 0 0 6px 0;
  }
  .wisdom-block ul, .wisdom-block ol {
    margin: 4px 0 8px 0;
    padding-left: 18px;
  }
  .wisdom-block li {
    margin-bottom: 4px;
  }
  .pantry-feature-layout {
    display: grid;
    grid-template-columns: 0.95fr 1.05fr;
    gap: 24px;
    align-items: start;
    margin-top: 10px;
  }
  .pantry-large-photo img {
    max-height: 360px !important;
  }

  /* Kitchen Terms Translated (1-Page Glossary) */
  .glossary-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px 16px;
    margin-top: 12px;
  }
  .glossary-card {
    background: var(--parchment);
    border: 1px solid var(--border);
    border-left: 3.5px solid var(--accent);
    border-radius: 5px;
    padding: 10px 13px;
  }
  .glossary-card h3 {
    margin: 0 0 4px 0;
    font-size: 13px;
    color: var(--accent);
    letter-spacing: 0.02em;
  }
  .glossary-card p {
    margin: 0;
    font-size: 11.4px;
    line-height: 1.42;
    color: #2f2a28;
  }

  /* Intentional Blank Verso Pages */
  .blank-page {
    justify-content: center;
    align-items: center;
    background: #fcfaf7;
  }
  .blank-page-inner {
    margin: auto;
    text-align: center;
    color: #b5aba0;
    padding: 40px;
  }
  .blank-ornament {
    font-size: 22px;
    color: var(--gold);
    margin-bottom: 10px;
  }
  .blank-caption {
    font-size: 12px;
    font-style: italic;
    letter-spacing: 0.04em;
    max-width: 340px;
    line-height: 1.5;
  }

  /* Section Divider Pages */
  .section-divider-page {
    justify-content: center;
    align-items: center;
  }
  .divider-frame {
    border: 2px solid var(--accent);
    outline: 1px solid var(--gold);
    outline-offset: -8px;
    padding: 38px 36px;
    width: 100%;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    text-align: center;
    background: #fffdf9;
    margin-bottom: 14px;
  }
  .divider-kicker {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--accent);
    margin-bottom: 8px;
  }
  .section-divider-page h1 {
    font-size: 36px;
    line-height: 1.15;
    color: var(--ink);
    margin: 0 0 10px 0;
    max-width: 580px;
  }
  .divider-photo-wrap {
    width: 92%;
    max-width: 580px;
    background: #fff;
    border: 1px solid var(--border);
    padding: 12px;
    border-radius: 5px;
    margin-bottom: 22px;
  }
  .divider-photo-wrap img {
    width: auto;
    max-width: 100%;
    max-height: 410px;
    object-fit: contain;
    display: block;
    margin: 0 auto;
    border-radius: 3px;
  }
  .divider-photo-caption {
    font-size: 13px;
    font-style: italic;
    color: var(--muted);
    margin-top: 10px;
  }

  /* Standardized Recipe Page Sizing */
  .recipe-page .page-header {
    margin-bottom: 7px;
    border-bottom: 2px solid var(--ink);
    padding-bottom: 5px;
  }
  .recipe-page .part-kicker {
    font-size: 10px;
    margin-bottom: 2px;
  }
  .recipe-page h1 {
    font-size: 23px;
    line-height: 1.15;
    margin: 0 0 4px 0;
  }
  .recipe-page .meta-bar {
    font-size: 10.5px;
    padding: 3px 9px;
  }
  .recipe-page .hero-row {
    display: grid;
    grid-template-columns: 1.15fr 0.85fr;
    gap: 14px;
    align-items: stretch;
    margin-bottom: 9px;
  }
  .recipe-page .hero-row.story-only-hero {
    grid-template-columns: 1fr;
  }
  .recipe-page .story-card {
    padding: 7px 11px;
    font-size: 10.7px;
    line-height: 1.31;
  }
  .recipe-page .story-card p {
    margin: 0 0 3.5px 0;
  }
  .recipe-page .story-card p:last-child {
    margin-bottom: 0;
  }
  .recipe-page .story-label {
    font-size: 10px;
    margin-bottom: 3px;
  }
  .recipe-page .photo-card {
    padding: 6px;
  }
  .recipe-page .hero-row .photo-card img {
    max-height: 185px;
    width: auto;
    max-width: 100%;
    object-fit: contain;
    display: block;
    margin: 0 auto;
  }
  .recipe-page .photo-caption {
    font-size: 10px;
    margin-top: 4px;
    line-height: 1.25;
  }
  .recipe-page .recipe-columns {
    display: grid;
    grid-template-columns: 0.38fr 0.62fr;
    gap: 16px;
    align-items: start;
  }
  .recipe-page .col-ingredients {
    padding: 7px 10px;
  }
  .recipe-page .col-ingredients h2,
  .recipe-page .col-instructions h2,
  .recipe-page .wisdom-block h2,
  .recipe-page .bacon-feature-card h2 {
    font-size: 12.5px;
    margin: 0 0 4px 0;
    padding-bottom: 2px;
  }
  .recipe-page .col-ingredients h3,
  .recipe-page .col-instructions h3,
  .recipe-page .wisdom-block h3 {
    font-size: 11px;
    margin: 4px 0 2px 0;
  }
  .recipe-page .ingredient-list {
    font-size: 10.3px;
    line-height: 1.22;
    margin: 0 0 3px 0;
  }
  .recipe-page .ingredient-list li {
    margin-bottom: 1.5px;
    gap: 5px;
  }
  .recipe-page .col-instructions,
  .recipe-page .wisdom-grid,
  .recipe-page .bacon-feature-card {
    font-size: 11px;
    line-height: 1.32;
  }
  .recipe-page .instruction-list {
    margin: 0 0 6px 0;
    padding-left: 16px;
  }
  .recipe-page .instruction-list li {
    margin-bottom: 3.5px;
  }
  .recipe-page .notes-box {
    margin-top: 6px;
    padding: 6px 9px;
    font-size: 10.2px;
    line-height: 1.28;
  }
  .recipe-page .notes-box li {
    margin-bottom: 1.5px;
  }
  .recipe-page .after-recipe-photo {
    margin-top: 12px;
    margin-bottom: 4px;
    display: flex;
    justify-content: center;
    align-items: center;
    width: 100%;
  }
  .recipe-page .after-recipe-photo .photo-card {
    width: auto;
    max-width: 84%;
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 9px;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }
  .recipe-page .after-recipe-photo .photo-card img {
    max-height: 225px;
    width: auto;
    max-width: 100%;
    object-fit: contain;
    display: block;
    margin: 0 auto;
  }

  /* Spacious Typography for Clean Photo-Free Recipe Pages */
  .recipe-page.layout-no-photo .page-header {
    margin-bottom: 11px;
    padding-bottom: 7px;
  }
  .recipe-page.layout-no-photo h1 {
    font-size: 25px;
    margin-bottom: 5px;
  }
  .recipe-page.layout-no-photo .meta-bar {
    font-size: 11px;
    padding: 4px 10px;
  }
  .recipe-page.layout-no-photo .hero-row {
    margin-bottom: 13px;
  }
  .recipe-page.layout-no-photo .story-card {
    padding: 10px 14px;
    font-size: 11.6px;
    line-height: 1.42;
  }
  .recipe-page.layout-no-photo .story-card p {
    margin: 0 0 5px 0;
  }
  .recipe-page.layout-no-photo .story-label {
    font-size: 10.5px;
    margin-bottom: 4px;
  }
  .recipe-page.layout-no-photo .recipe-columns {
    gap: 18px;
  }
  .recipe-page.layout-no-photo .col-ingredients {
    padding: 10px 13px;
  }
  .recipe-page.layout-no-photo .col-ingredients h2,
  .recipe-page.layout-no-photo .col-instructions h2 {
    font-size: 13.5px;
    margin: 0 0 6px 0;
    padding-bottom: 3px;
  }
  .recipe-page.layout-no-photo .col-ingredients h3,
  .recipe-page.layout-no-photo .col-instructions h3 {
    font-size: 11.8px;
    margin: 7px 0 3px 0;
  }
  .recipe-page.layout-no-photo .ingredient-list {
    font-size: 11.2px;
    line-height: 1.34;
    margin: 0 0 5px 0;
  }
  .recipe-page.layout-no-photo .ingredient-list li {
    margin-bottom: 3px;
    gap: 6px;
  }
  .recipe-page.layout-no-photo .col-instructions {
    font-size: 11.8px;
    line-height: 1.42;
  }
  .recipe-page.layout-no-photo .instruction-list {
    margin: 0 0 8px 0;
    padding-left: 18px;
  }
  .recipe-page.layout-no-photo .instruction-list li {
    margin-bottom: 5px;
  }
  .recipe-page.layout-no-photo .notes-box {
    margin-top: 9px;
    padding: 8px 11px;
    font-size: 11px;
    line-height: 1.36;
  }
  .recipe-page.layout-no-photo .notes-box li {
    margin-bottom: 2.5px;
  }

  /* Gentle Density Adjustment for Extra-Long Single-Page Recipes */
  .recipe-page.layout-no-photo.recipe-dense .page-header {
    margin-bottom: 8px;
    padding-bottom: 5px;
  }
  .recipe-page.layout-no-photo.recipe-dense h1 {
    font-size: 23px;
    margin-bottom: 4px;
  }
  .recipe-page.layout-no-photo.recipe-dense .hero-row {
    margin-bottom: 9px;
  }
  .recipe-page.layout-no-photo.recipe-dense .story-card {
    padding: 7px 11px;
    font-size: 10.9px;
    line-height: 1.34;
  }
  .recipe-page.layout-no-photo.recipe-dense .col-ingredients {
    padding: 8px 11px;
  }
  .recipe-page.layout-no-photo.recipe-dense .ingredient-list {
    font-size: 10.5px;
    line-height: 1.25;
  }
  .recipe-page.layout-no-photo.recipe-dense .ingredient-list li {
    margin-bottom: 1.8px;
  }
  .recipe-page.layout-no-photo.recipe-dense .col-instructions {
    font-size: 11.1px;
    line-height: 1.33;
  }
  .recipe-page.layout-no-photo.recipe-dense .instruction-list li {
    margin-bottom: 3.5px;
  }
  .recipe-page.layout-no-photo.recipe-dense .notes-box {
    margin-top: 6px;
    padding: 6px 9px;
    font-size: 10.4px;
    line-height: 1.28;
  }

  /* Full-Page Photo-Only Showcase Pages */
  .photo-only-page {
    justify-content: center;
    align-items: center;
  }
  .photo-only-frame {
    width: 100%;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    padding: 20px;
  }
  .photo-only-mat {
    background: #fffdf9;
    border: 2px solid var(--accent);
    outline: 1px solid var(--gold);
    outline-offset: -8px;
    padding: 24px;
    border-radius: 5px;
    max-width: 92%;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .photo-only-mat img {
    width: auto;
    max-width: 100%;
    max-height: 620px;
    object-fit: contain;
    display: block;
    border-radius: 3px;
  }
  .photo-only-caption {
    font-size: 14px;
    font-style: italic;
    color: var(--muted);
    margin-top: 12px;
    text-align: center;
  }

  /* Full-Page Facing Dish Companion Photo Spreads */
  .photo-only-page.recipe-companion-photo .photo-only-frame {
    padding: 12px 16px;
  }
  .photo-only-page.recipe-companion-photo .photo-only-mat {
    max-width: 96%;
    padding: 20px 22px 16px 22px;
  }
  .photo-only-page.recipe-companion-photo .photo-only-mat > img {
    max-height: 680px;
    width: auto;
    max-width: 100%;
    object-fit: contain;
  }
  .photo-only-page.recipe-companion-photo .stacked-companion-mat {
    padding: 18px 20px 14px 20px;
    max-width: 96%;
  }
  .stacked-photo-stack {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    width: 100%;
  }
  .stacked-photo-slot {
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 5px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .stacked-photo-slot img {
    max-height: 335px;
    width: auto;
    max-width: 100%;
    object-fit: contain;
    display: block;
    border-radius: 2px;
  }
  .photo-companion-label {
    margin-top: 14px;
    padding-top: 10px;
    border-top: 1px solid var(--border);
    width: 100%;
    text-align: center;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--accent);
  }

  /* Print Rules: Lulu.com 8.5x11 US Letter Specification (0.55in Safety Margin + 0.70in Binding Gutter) */
  @media print {
    @page {
      size: 8.75in 11.25in;
      margin-top: 0.645in;
      margin-bottom: 0.645in;
    }
    @page :left {
      margin-left: 0.675in;
      margin-right: 0.825in;
    }
    @page :right {
      margin-left: 0.825in;
      margin-right: 0.675in;
    }
    body {
      background: #fff !important;
      padding: 0 !important;
      margin: 0 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .review-toolbar,
    .folio-side,
    .true-blank .blank-page-inner,
    .true-blank .page-footer {
      display: none !important;
    }
    .book-page,
    .book-page.recto,
    .book-page.verso {
      max-width: 100% !important;
      width: 100% !important;
      min-height: 9.75in !important;
      margin: 0 !important;
      padding: 0.05in 0.05in 0.08in 0.05in !important;
      border: none !important;
      outline: none !important;
      page-break-after: always;
      break-after: page;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .book-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
  }`;

function buildInteriorHtml(overview, docsMap, memoryCaptions) {
  const bodyPages = [];
  const tocGroups = [];
  const navChapters = [];
  const facingSpreads = [];

  let pageNumber = 1; // Body starts on Physical Page 3 (Page 1, Recto)
  let photoSpreadIndex = 0; // Alternates 0,2,4.. (Photo Left / Recipe Right) vs 1,3,5.. (Recipe Left / Photo Right)

  for (const chapter of overview.chapters) {
    const chapterId = slugify(`${chapter.partNumber}-${chapter.title}`);
    const tocEntries = [];
    navChapters.push({ id: chapterId, label: `${chapter.partNumber}: ${chapter.title.split(/[,&]/)[0].trim()}` });

    // 1. Section Divider Page
    const dividerPhoto = resolvePrintAsset(chapter.dividerPhoto, { preferCover: true });
    if (!dividerPhoto) {
      throw new Error(`Divider photo could not be resolved for ${chapter.partNumber}: ${chapter.dividerPhoto}`);
    }
    const dividerCaption =
      chapter.dividerCaption || memoryCaptions.get(extractAssetFilename(chapter.dividerPhoto)) || '';

    tocEntries.push({
      id: chapterId,
      title: `${chapter.partNumber} Section Divider`,
      pageNum: pageNumber,
      isDivider: true,
    });

    bodyPages.push({
      pageNumber,
      id: chapterId,
      pageClasses: 'section-divider-page',
      innerHtml: `  <div class="divider-frame">
    <div class="divider-kicker">${escapeHtml(chapter.partNumber)}</div>
    <h1>${escapeHtml(chapter.title)}</h1>
    <div class="divider-photo-wrap">
      <img src="${escapeHtml(dividerPhoto)}" alt="${escapeHtml(chapter.title)}">${
        dividerCaption ? `\n      <div class="divider-photo-caption">${escapeHtml(dividerCaption)}</div>` : ''
      }
    </div>
  </div>`,
    });
    pageNumber += 1;

    // 2. Classify Chapter Items into 1-page items vs 2-page Facing Photo+Recipe Spreads
    const queue = chapter.items.map((item) => {
      if (item.kind === 'doc') {
        const doc = docsMap.get(normalizeLookupKey(item.target));
        if (!doc) {
          throw new Error(`Document target not found in vault: "${item.target}"`);
        }
        const lowerName = doc.filename.toLowerCase();
        const isWisdom = lowerName.includes('wisdom');
        const isPantry = lowerName.includes('pantry');
        const isSpread = !isWisdom && !isPantry && doc.photos.length > 0;
        return { item, doc, isWisdom, isPantry, isSpread };
      }
      return { item, doc: null, isWisdom: false, isPantry: false, isSpread: false };
    });

    const emitSingleEntry = (entry) => {
      const { item, doc, isWisdom, isPantry } = entry;

      if (item.kind === 'glossary') {
        const rendered = renderGlossaryPage(overview.glossary, chapter);
        tocEntries.push({ id: rendered.id, title: rendered.tocTitle, pageNum: pageNumber, isDivider: false });
        bodyPages.push({ pageNumber, ...rendered });
        pageNumber += 1;
        return;
      }

      if (item.kind === 'photo') {
        const resolved = resolvePrintAsset(item.asset);
        if (!resolved) {
          throw new Error(`Chapter photo spread could not be resolved: ${item.asset}`);
        }
        const caption = item.caption || memoryCaptions.get(extractAssetFilename(item.asset)) || '';
        const photoPageId = `photo-page-${pageNumber}`;
        bodyPages.push({
          pageNumber,
          id: photoPageId,
          pageClasses: 'photo-only-page',
          innerHtml: `  <div class="photo-only-frame">
    <div class="photo-only-mat">
      <img src="${escapeHtml(resolved)}" alt="${escapeHtml(caption || 'Family Kitchen Memory')}">${
        caption ? `\n      <div class="photo-only-caption">${escapeHtml(caption)}</div>` : ''
      }
    </div>
  </div>`,
        });
        pageNumber += 1;
        return;
      }

      if (item.kind === 'combined') {
        const docs = item.targets.map((target) => {
          const d = docsMap.get(normalizeLookupKey(target));
          if (!d) throw new Error(`Combined recipe target not found in vault: "${target}"`);
          return d;
        });
        const rendered = renderCombinedBreakfastPage(docs, chapter);
        tocEntries.push({ id: rendered.id, title: rendered.tocTitle, pageNum: pageNumber, isDivider: false });
        bodyPages.push({ pageNumber, ...rendered });
        pageNumber += 1;
        return;
      }

      if (item.kind === 'doc') {
        let rendered;
        if (isWisdom) {
          rendered = renderWisdomDocPage(doc, chapter);
        } else if (isPantry) {
          rendered = renderPantryDocPage(doc, chapter);
        } else {
          rendered = renderRecipePageBody(doc, chapter);
        }
        tocEntries.push({ id: rendered.id, title: rendered.tocTitle, pageNum: pageNumber, isDivider: false });
        bodyPages.push({ pageNumber, ...rendered });
        pageNumber += 1;
      }
    };

    // 3. Smart Chapter Ordering (Zero Blank Filler Pages unless no 1-page item remains)
    while (queue.length > 0) {
      if (!queue[0].isSpread) {
        emitSingleEntry(queue.shift());
        continue;
      }

      const nextPhysicalPage = 2 + pageNumber;
      if (nextPhysicalPage % 2 === 1) {
        // Currently on ODD (Recto / Right): pull up next 1-page item in this chapter so the 2-page spread starts on EVEN (Verso / Left)
        const pullIdx = queue.findIndex((entry, idx) => idx > 0 && !entry.isSpread);
        if (pullIdx !== -1) {
          const [pulled] = queue.splice(pullIdx, 1);
          emitSingleEntry(pulled);
        } else {
          bodyPages.push({
            pageNumber,
            id: `ornamental-blank-${pageNumber}`,
            pageClasses: 'blank-page',
            innerHtml: `  <div class="blank-page-inner">
    <div class="blank-ornament">✦</div>
    <div class="blank-caption">${escapeHtml(chapter.partNumber)} · ${escapeHtml(chapter.title)}</div>
  </div>`,
          });
          pageNumber += 1;
        }
      }

      // Now next physical page (2 + pageNumber) is guaranteed EVEN (Verso / Left)
      const spreadEntry = queue.shift();
      const { doc } = spreadEntry;
      const spreadIndex = photoSpreadIndex;
      const photoOnLeft = spreadIndex % 2 === 0;
      photoSpreadIndex += 1;

      const leftPhysicalPage = 2 + pageNumber;
      const rightPhysicalPage = leftPhysicalPage + 1;
      const recipeRendered = renderRecipePageBody(doc, chapter);
      const photoRendered = renderRecipeCompanionPhotoPage(
        doc,
        photoOnLeft ? 'verso' : 'recto',
        memoryCaptions,
      );

      let photoPageNum;
      let recipePageNum;

      if (photoOnLeft) {
        photoPageNum = pageNumber;
        bodyPages.push({ pageNumber, ...photoRendered });
        pageNumber += 1;

        recipePageNum = pageNumber;
        tocEntries.push({
          id: recipeRendered.id,
          title: recipeRendered.tocTitle,
          pageNum: recipePageNum,
          isDivider: false,
        });
        bodyPages.push({ pageNumber, ...recipeRendered });
        pageNumber += 1;
      } else {
        recipePageNum = pageNumber;
        tocEntries.push({
          id: recipeRendered.id,
          title: recipeRendered.tocTitle,
          pageNum: recipePageNum,
          isDivider: false,
        });
        bodyPages.push({ pageNumber, ...recipeRendered });
        pageNumber += 1;

        photoPageNum = pageNumber;
        bodyPages.push({ pageNumber, ...photoRendered });
        pageNumber += 1;
      }

      facingSpreads.push({
        spreadIndex,
        title: doc.title,
        photoCount: Math.min(2, doc.photos.length),
        photoOnLeft,
        leftPhysicalPage,
        rightPhysicalPage,
        photoPageNum,
        recipePageNum,
      });
    }

    tocGroups.push({
      heading: `${chapter.partNumber}: ${chapter.title}`,
      entries: tocEntries,
    });
  }

  // Total physical pages: Page i + Page ii + bodyPages
  let totalPhysicalPages = 2 + bodyPages.length;
  let trailingBlankHtml = '';
  if (totalPhysicalPages % 2 === 1) {
    totalPhysicalPages += 1;
    trailingBlankHtml = `
<section class="book-page blank-page true-blank verso" id="endleaf-blank">
  <div class="blank-page-inner">
    <div class="blank-ornament">✦</div>
    <div class="blank-caption">Intentional blank endleaf for double-sided printing</div>
  </div>
  ${renderFooter(overview.title, String(pageNumber), 'verso')}
</section>`;
  }

  // Render Page i (Recto)
  const letterHtml = overview.letterFromDad.paragraphs
    .map((p) => `    <p>${renderInlineMarkdown(p)}</p>`)
    .join('\n');

  const introPageHtml = `<!-- PHYSICAL PAGE 1 (PAGE i, RECTO / RIGHT): INTERIOR TITLE & INTRODUCTION -->
<section class="book-page intro-page recto" id="intro">
  <div class="page-header" style="text-align: center; padding-bottom: 18px; margin-bottom: 22px;">
    <div class="part-kicker" style="font-size: 11px; letter-spacing: 0.18em; margin-bottom: 6px;">${escapeHtml(overview.coverDedication)} · ${escapeHtml(overview.edition)}</div>
    <h1 style="font-size: 38px; margin-bottom: 6px;">${escapeHtml(overview.title)}</h1>
    <p class="recipe-quote" style="font-size: 16px; margin-bottom: 0;">${escapeHtml(overview.subtitle)}</p>
  </div>

  <div class="intro-box" style="margin-top: 8px;">
    <div class="story-label" style="font-size: 12px; margin-bottom: 12px;">Letter from Dad</div>
${letterHtml}
    <p style="text-align: right; margin-top: 36px; font-style: italic; font-size: 18px;">${escapeHtml(overview.letterFromDad.signoff)}</p>
  </div>
  ${renderFooter(overview.title, 'i', 'recto')}
</section>`;

  // Render Page ii (Verso)
  const tocGroupsHtml = tocGroups
    .map((group) => {
      const itemsHtml = group.entries
        .map((e) => {
          const pStr = String(e.pageNum).padStart(2, '0');
          const titleSpan = e.isDivider
            ? `<span class="toc-title"><strong>${escapeHtml(e.title)}</strong></span>`
            : `<span class="toc-title">${escapeHtml(e.title)}</span>`;
          const liClass = e.isDivider ? ' class="toc-section-entry"' : '';
          return `        <li${liClass}><a href="#${escapeHtml(e.id)}">${titleSpan}<span class="toc-dots"></span><span class="toc-page">${pStr}</span></a></li>`;
        })
        .join('\n');

      return `    <div class="toc-group">
      <h3>${escapeHtml(group.heading)}</h3>
      <ul class="toc-list">
${itemsHtml}
      </ul>
    </div>`;
    })
    .join('\n\n');

  const tocPageHtml = `<!-- PHYSICAL PAGE 2 (PAGE ii, VERSO / LEFT): TABLE OF CONTENTS -->
<section class="book-page toc-page verso" id="toc">
  <div class="page-header">
    <div class="part-kicker">Inside This Book</div>
    <h1>Table of Contents</h1>
  </div>
  <div class="toc-grid">
${tocGroupsHtml}
  </div>
  ${renderFooter(overview.title, 'ii', 'verso')}
</section>`;

  // Render Body Pages with strict recto/verso alternation
  // Physical page = 2 + pageNumber; odd physical = recto, even physical = verso
  const renderedBodyPages = bodyPages
    .map((p) => {
      const physicalPage = 2 + p.pageNumber;
      const side = physicalPage % 2 === 1 ? 'recto' : 'verso';
      return `<section class="book-page ${p.pageClasses} ${side}" id="${escapeHtml(p.id)}">
${p.innerHtml}
  ${renderFooter(overview.title, String(p.pageNumber), side)}
</section>`;
    })
    .join('\n\n');

  const navLinksHtml = navChapters
    .map((c) => `    <a href="#${escapeHtml(c.id)}">${escapeHtml(c.label)}</a>`)
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(overview.title)}: ${escapeHtml(overview.subtitle)}</title>
<style>
${INTERIOR_CSS}
</style>
</head>
<body>

<nav class="review-toolbar">
  <div class="brand">${escapeHtml(overview.title)} — Lulu Interior (${totalPhysicalPages} Pages)</div>
  <div class="nav-links">
    <a href="#intro">Letter from Dad</a>
    <a href="#toc">Contents</a>
${navLinksHtml}
  </div>
  <button class="print-btn" onclick="window.print()">🖨️ Print / Save PDF Preview</button>
</nav>

${introPageHtml}

${tocPageHtml}

${renderedBodyPages}${trailingBlankHtml}

</body>
</html>
`;

  return { html, totalPhysicalPages, facingSpreads, tocGroups };
}

// ---------------------------------------------------------------------------
// Verification & Chrome PDF Rendering
// ---------------------------------------------------------------------------

function verifyGeneratedHtml(html, label) {
  const errors = [];

  // Verify every <img src="..."> exists on disk
  const imgMatches = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)];
  for (const m of imgMatches) {
    const src = m[1];
    const resolved = path.resolve(VAULT_ROOT, src);
    if (!fs.existsSync(resolved)) {
      errors.push(`[${label}] Broken image src: ${src}`);
    }
  }

  // Verify 0 raw checkboxes or Obsidian embeds
  if (/-\s*\[\s*[xX ]?\s*\]/.test(html)) {
    errors.push(`[${label}] Found raw markdown checkbox "- [ ]" in rendered HTML`);
  }
  if (/!\[\[[^\]]+\]\]/.test(html)) {
    errors.push(`[${label}] Found raw Obsidian embed "![[...]]" in rendered HTML`);
  }

  return { imgCount: imgMatches.length, errors };
}

function verifyRectoVersoAlternation(interiorHtml, expectedTotalPages) {
  const sections = [...interiorHtml.matchAll(/<section\s+class="book-page\s+([^"]+)"/g)].map(
    (m) => m[1],
  );
  const errors = [];

  if (sections.length !== expectedTotalPages) {
    errors.push(`Expected ${expectedTotalPages} book-page sections, found ${sections.length}`);
  }
  if (sections.length % 2 !== 0) {
    errors.push(`Total physical pages (${sections.length}) must be EVEN for Lulu coil binding`);
  }

  sections.forEach((cls, idx) => {
    const expectedSide = idx % 2 === 0 ? 'recto' : 'verso';
    const hasSide = new RegExp(`\\b${expectedSide}\\b`).test(cls);
    if (!hasSide) {
      errors.push(`Physical page ${idx + 1} expected "${expectedSide}", got "${cls}"`);
    }
  });

  return errors;
}

function verifyFacingSpreadsAndToc(facingSpreads, tocGroups, interiorHtml) {
  const errors = [];

  // 1. Verify every photo-recipe facing spread is (Even Verso Left, Odd Recto Right) and alternates
  facingSpreads.forEach((s, idx) => {
    if (s.leftPhysicalPage % 2 !== 0) {
      errors.push(
        `Spread "${s.title}" starts on ODD physical page ${s.leftPhysicalPage} (must be EVEN / Verso Left)`,
      );
    }
    if (s.rightPhysicalPage !== s.leftPhysicalPage + 1) {
      errors.push(
        `Spread "${s.title}" pages are not consecutive: ${s.leftPhysicalPage}–${s.rightPhysicalPage}`,
      );
    }
    const expectedPhotoOnLeft = idx % 2 === 0;
    if (s.photoOnLeft !== expectedPhotoOnLeft) {
      errors.push(
        `Spread #${idx} "${s.title}" expected photoOnLeft=${expectedPhotoOnLeft}, got ${s.photoOnLeft}`,
      );
    }
  });

  // 2. Verify no cookable recipe page (layout-no-photo) contains any inline <img>
  const sectionRegex = /<section\s+class="book-page\s+([^"]+)"\s+id="([^"]+)">([\s\S]*?)<\/section>/g;
  const pageById = new Map();
  let physicalIdx = 0;
  for (const m of interiorHtml.matchAll(sectionRegex)) {
    physicalIdx += 1;
    const classes = m[1];
    const id = m[2];
    const content = m[3];
    pageById.set(id, { physicalPage: physicalIdx, bodyPage: physicalIdx - 2, classes });

    if (/\blayout-no-photo\b/.test(classes) && /<img\b/i.test(content)) {
      errors.push(`Recipe page "#${id}" (physical ${physicalIdx}) still contains an inline <img>`);
    }
  }

  // 3. Verify every TOC entry points to the exact body page number of its target section
  for (const group of tocGroups) {
    for (const entry of group.entries) {
      const target = pageById.get(entry.id);
      if (!target) {
        errors.push(`TOC entry "${entry.title}" (#${entry.id}) not found in rendered HTML`);
      } else if (target.bodyPage !== entry.pageNum) {
        errors.push(
          `TOC mismatch for "${entry.title}": TOC says page ${entry.pageNum}, actual body page is ${target.bodyPage}`,
        );
      }
    }
  }

  return errors;
}

function countPdfPages(pdfPath) {
  const buf = fs.readFileSync(pdfPath);
  const text = buf.toString('latin1');
  // Match leaf /Type /Page objects (not /Type /Pages)
  const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
}

function renderPdfWithChrome(htmlPath, pdfPath) {
  if (!fs.existsSync(CHROME_BIN)) {
    throw new Error(`Google Chrome not found at ${CHROME_BIN}`);
  }
  const url = pathToFileURL(htmlPath).href;
  execFileSync(
    CHROME_BIN,
    [
      '--headless',
      '--disable-gpu',
      '--no-pdf-header-footer',
      `--print-to-pdf=${pdfPath}`,
      url,
    ],
    { stdio: 'pipe' },
  );

  if (!fs.existsSync(pdfPath) || fs.statSync(pdfPath).size === 0) {
    throw new Error(`Failed to generate PDF at ${pdfPath}`);
  }
}

function main() {
  if (!fs.existsSync(OVERVIEW_PATH)) {
    throw new Error(`Cookbook Overview.md not found at ${OVERVIEW_PATH}`);
  }

  console.log(`[build-print] Reading live vault from ${VAULT_ROOT}...`);
  const overview = parseOverview(fs.readFileSync(OVERVIEW_PATH, 'utf8'));
  const docsMap = loadAllDocs();
  const memoryCaptions = loadMemoryCaptions();

  const coverHtml = buildCoverHtml(overview);
  const { html: interiorHtml, totalPhysicalPages, facingSpreads, tocGroups } = buildInteriorHtml(
    overview,
    docsMap,
    memoryCaptions,
  );

  fs.writeFileSync(COVER_HTML_PATH, coverHtml, 'utf8');
  fs.writeFileSync(INTERIOR_HTML_PATH, interiorHtml, 'utf8');

  // Verify generated HTML
  const coverCheck = verifyGeneratedHtml(coverHtml, 'Cover HTML');
  const interiorCheck = verifyGeneratedHtml(interiorHtml, 'Interior HTML');
  const alternationErrors = verifyRectoVersoAlternation(interiorHtml, totalPhysicalPages);
  const spreadTocErrors = verifyFacingSpreadsAndToc(facingSpreads, tocGroups, interiorHtml);
  const allErrors = [
    ...coverCheck.errors,
    ...interiorCheck.errors,
    ...alternationErrors,
    ...spreadTocErrors,
  ];

  if (allErrors.length > 0) {
    for (const err of allErrors) console.error(`[build-print] ERROR: ${err}`);
    process.exit(1);
  }

  console.log(
    `[build-print] HTML verified: Cover (${coverCheck.imgCount} imgs) | Interior (${totalPhysicalPages} physical pages, ${interiorCheck.imgCount} imgs, ${facingSpreads.length} facing spreads, 0 broken, 0 raw markdown).`,
  );
  for (const s of facingSpreads) {
    const orient = s.photoOnLeft ? 'Photo Left (Verso) → Recipe Right (Recto)' : 'Recipe Left (Verso) ← Photo Right (Recto)';
    const photosTag = s.photoCount > 1 ? ` [${s.photoCount} stacked photos]` : '';
    console.log(
      `  Spread ${s.spreadIndex + 1}: Phys ${s.leftPhysicalPage}–${s.rightPhysicalPage} | ${s.title}${photosTag} | ${orient} | TOC p.${String(s.recipePageNum).padStart(2, '0')}`,
    );
  }

  // Render PDFs via Headless Chrome
  console.log('[build-print] Rendering Lulu Cover PDF via headless Chrome...');
  renderPdfWithChrome(COVER_HTML_PATH, COVER_PDF_PATH);
  const coverPdfPages = countPdfPages(COVER_PDF_PATH);

  console.log('[build-print] Rendering Lulu Interior PDF via headless Chrome...');
  renderPdfWithChrome(INTERIOR_HTML_PATH, INTERIOR_PDF_PATH);
  const interiorPdfPages = countPdfPages(INTERIOR_PDF_PATH);

  const coverSizeMb = (fs.statSync(COVER_PDF_PATH).size / (1024 * 1024)).toFixed(2);
  const interiorSizeMb = (fs.statSync(INTERIOR_PDF_PATH).size / (1024 * 1024)).toFixed(2);

  console.log(
    `[build-print] Cover PDF:    ${COVER_PDF_PATH} (${coverPdfPages} page, ${coverSizeMb} MB)`,
  );
  console.log(
    `[build-print] Interior PDF: ${INTERIOR_PDF_PATH} (${interiorPdfPages} pages, ${interiorSizeMb} MB)`,
  );

  if (coverPdfPages !== 1) {
    console.warn(`[build-print] WARNING: Cover PDF has ${coverPdfPages} pages (expected 1).`);
  }
  if (interiorPdfPages !== totalPhysicalPages) {
    console.warn(
      `[build-print] WARNING: Interior PDF rendered ${interiorPdfPages} pages vs ${totalPhysicalPages} expected sections — check for single-page overflow!`,
    );
  } else {
    console.log(
      `[build-print] SUCCESS: Exact 1-to-1 page fit verified (${interiorPdfPages}/${totalPhysicalPages} pages, even page count).`,
    );
  }
}

main();
