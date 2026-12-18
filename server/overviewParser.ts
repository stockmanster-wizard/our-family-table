import fs from 'node:fs';
import path from 'node:path';

export interface GlossaryTermEntry {
  term: string;
  matchers: string[];
  definition: string;
}

export interface LetterFromDad {
  paragraphs: string[];
  signoff: string;
}

export type PrintChapterItem =
  | { kind: 'doc'; target: string }
  | { kind: 'combined'; targets: string[] }
  | { kind: 'glossary' }
  | { kind: 'photo'; asset: string; caption?: string };

export interface PrintChapter {
  partNumber: string;
  title: string;
  dividerPhoto: string;
  dividerCaption?: string;
  items: PrintChapterItem[];
}

export interface CookbookOverview {
  title: string;
  kicker: string;
  subtitle: string;
  webIntro: string;
  coverDedication: string;
  edition: string;
  heroPhoto: string;
  backCoverPhotos: string[];
  wisdomBadge: string;
  wisdomHeading: string;
  scrapbookBadge: string;
  scrapbookHeading: string;
  scrapbookDescription: string;
  letterFromDad: LetterFromDad;
  chapters: PrintChapter[];
  glossary: GlossaryTermEntry[];
}

export const DEFAULT_GLOSSARY: GlossaryTermEntry[] = [
  {
    term: 'Mise en Place',
    matchers: ['mise en place'],
    definition:
      "Prepping, chopping, and measuring everything BEFORE you turn on the burner so you aren't scrambling mid-recipe.",
  },
  {
    term: 'Semi-Hard Ball Stage',
    matchers: ['semi-hard ball'],
    definition:
      'About 250°F on a candy thermometer — when you drop a little syrup into cold water, it forms a ball that holds its shape.',
  },
  {
    term: 'Shaggy Dough',
    matchers: ['shaggy dough'],
    definition:
      'Stir just until it forms rough, sticky clumps — stop mixing before it gets smooth or the dumplings will turn out tough.',
  },
  {
    term: 'Cut In',
    matchers: ['cut in'],
    definition:
      'Mash cold chunks of butter into the dry flour with a fork until it looks like crumbly little peas.',
  },
  {
    term: 'Caramelize',
    matchers: ['caramelize', 'caramelized'],
    definition:
      "Cook slow until the natural sugars turn deep brown and sweet — don't rush it or they'll just burn.",
  },
  {
    term: 'Deglaze',
    matchers: ['deglaze'],
    definition:
      'Pour liquid (wine, broth, or water) into a hot pan after browning meat and scrape up all the good browned bits stuck to the bottom.',
  },
  {
    term: 'Render',
    matchers: ['render', 'rendered'],
    definition:
      'Cook fatty meat like bacon on medium heat so the fat melts out into the pan and the meat gets crispy.',
  },
  {
    term: 'Simmer',
    matchers: ['gentle simmer', 'simmer'],
    definition:
      'Just barely bubbling — small lazy bubbles breaking the surface. A hard rolling boil will make stew meat tough.',
  },
  {
    term: 'Broil / Broiler',
    matchers: ['broiler', 'broil'],
    definition:
      'High heat straight from the top of the oven. Stand there and watch it — bread and cheese go from toasted to burnt in about 60 seconds!',
  },
  {
    term: 'Spider (Kitchen Skimmer)',
    matchers: ['spider'],
    definition:
      'A wide wire-mesh scoop on a long handle for lifting food out of hot oil or boiling water (a slotted spoon works fine too).',
  },
];

export const DEFAULT_COOKBOOK_OVERVIEW: CookbookOverview = {
  title: 'Our Family Table',
  kicker: 'Stockman Family Cookbook',
  subtitle: 'Recipes, Kitchen Wisdom & Family Memories',
  webIntro:
    "The meals you all grew up with, how to actually make them, and a few kitchen rules so you don't burn the house down.",
  coverDedication: 'Compiled with Love for My Kids',
  edition: 'Christmas 2026',
  heroPhoto: 'Assets/dad-and-boys-kitchen-counter.png',
  backCoverPhotos: [
    'Assets/kitchen-action.png',
    'Assets/waffles-berry-pecan-breakfast.png',
    'Assets/boys-crepes-bathrobes.png',
    'Assets/boys-and-friends-dinner-table.png',
  ],
  wisdomBadge: "Dad's Kitchen Rules",
  wisdomHeading: 'Kitchen Rules, Knife Hacks & What to Keep on Hand',
  scrapbookBadge: 'Photo Scrapbook',
  scrapbookHeading: 'Around the Table Over the Years',
  scrapbookDescription:
    'Photos from the kitchen, birthday cakes, and family dinners over the years.',
  letterFromDad: {
    paragraphs: [
      'Now that you kids are moving out and cooking on your own I wanted you to have the recipes that you grew up with and that I made for you. I\'ve also learned a few things cooking for you all over the years so I\'ve sprinkled that in too. Your grandparents gave me *"The Joy of Cooking"* when I was 20 so this is my take on something you can use in the kitchen.',
    ],
    signoff: '— Dad',
  },
  chapters: [],
  glossary: DEFAULT_GLOSSARY,
};

function stripQuotes(val: string): string {
  const trimmed = val.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed
      .slice(1, -1)
      .replace(/\\(["\\])/g, '$1')
      .trim();
  }
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'").trim();
  }
  return trimmed;
}

function parseInlineArray(raw: string): string[] {
  const inner = raw.trim().slice(1, -1).trim();
  if (!inner) return [];
  return inner
    .split(',')
    .map((part) => stripQuotes(part))
    .filter(Boolean);
}

function parseOverviewFrontmatter(raw: string): {
  fields: Record<string, string | string[]>;
  body: string;
} {
  const normalized = raw.replace(/\r\n/g, '\n');
  const fields: Record<string, string | string[]> = {};

  if (!normalized.startsWith('---')) {
    return { fields, body: normalized };
  }

  const endIdx = normalized.indexOf('\n---', 3);
  if (endIdx === -1) {
    return { fields, body: normalized };
  }

  const headerBlock = normalized.slice(3, endIdx);
  const body = normalized.slice(endIdx + 4).replace(/^\n+/, '');
  const lines = headerBlock.split('\n');

  let currentArrayKey: string | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    // Multi-line YAML array item: "  - value"
    const arrayItemMatch = rawLine.match(/^\s+-\s+(.+)$/);
    if (arrayItemMatch && currentArrayKey) {
      const existing = fields[currentArrayKey];
      const list = Array.isArray(existing) ? existing : [];
      const itemVal = stripQuotes(arrayItemMatch[1]);
      if (itemVal) list.push(itemVal);
      fields[currentArrayKey] = list;
      continue;
    }

    const kvMatch = trimmed.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!kvMatch) {
      currentArrayKey = null;
      continue;
    }

    const key = kvMatch[1].trim();
    const rawVal = kvMatch[2].trim();

    if (rawVal === '') {
      // Potentially a multi-line YAML array starting on following lines
      currentArrayKey = key;
      fields[key] = [];
    } else if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
      currentArrayKey = null;
      fields[key] = parseInlineArray(rawVal);
    } else {
      currentArrayKey = null;
      fields[key] = stripQuotes(rawVal);
    }
  }

  return { fields, body };
}

function extractSections(body: string): Map<string, string> {
  const sections = new Map<string, string>();
  const lines = body.split('\n');
  let currentKey: string | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (currentKey !== null) {
      sections.set(currentKey, buffer.join('\n').trim());
    }
  };

  for (const line of lines) {
    const h2Match = line.match(/^##\s+(.+)$/);
    if (h2Match) {
      flush();
      currentKey = h2Match[1].trim();
      buffer = [];
    } else if (currentKey !== null) {
      buffer.push(line);
    }
  }
  flush();

  return sections;
}

function findSectionByKeyword(sections: Map<string, string>, keyword: string): string {
  const lowerKw = keyword.toLowerCase();
  for (const [heading, content] of sections.entries()) {
    if (heading.toLowerCase().includes(lowerKw)) {
      return content;
    }
  }
  return '';
}

function parseLetterFromDad(sectionContent: string): LetterFromDad {
  if (!sectionContent.trim()) {
    return DEFAULT_COOKBOOK_OVERVIEW.letterFromDad;
  }

  const blocks = sectionContent
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 0) {
    return DEFAULT_COOKBOOK_OVERVIEW.letterFromDad;
  }

  let signoff = DEFAULT_COOKBOOK_OVERVIEW.letterFromDad.signoff;
  const paragraphs: string[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (i === blocks.length - 1 && /^(?:—|--|-)\s*\S/.test(block)) {
      signoff = block.replace(/^--/, '—');
    } else {
      paragraphs.push(block.replace(/\n+/g, ' ').trim());
    }
  }

  if (paragraphs.length === 0) {
    return DEFAULT_COOKBOOK_OVERVIEW.letterFromDad;
  }

  return { paragraphs, signoff };
}

function stripItalicMarkers(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('*') && trimmed.endsWith('*')) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseChapters(sectionContent: string): PrintChapter[] {
  if (!sectionContent.trim()) return [];

  const lines = sectionContent.split('\n');
  const chapters: PrintChapter[] = [];
  let current: PrintChapter | null = null;
  let lastPhotoItem: Extract<PrintChapterItem, { kind: 'photo' }> | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const h3Match = trimmed.match(/^###\s+(.+)$/);
    if (h3Match) {
      const heading = h3Match[1].trim();
      const colonIdx = heading.indexOf(':');
      const partNumber = colonIdx !== -1 ? heading.slice(0, colonIdx).trim() : heading;
      const title = colonIdx !== -1 ? heading.slice(colonIdx + 1).trim() : heading;
      current = {
        partNumber,
        title,
        dividerPhoto: '',
        items: [],
      };
      chapters.push(current);
      lastPhotoItem = null;
      continue;
    }

    if (!current) continue;

    // Indented caption directly under a photo bullet item
    if (/^\s+/.test(rawLine) && /^\*[^*].*\*$/.test(trimmed) && lastPhotoItem) {
      lastPhotoItem.caption = stripItalicMarkers(trimmed);
      lastPhotoItem = null;
      continue;
    }

    // Divider photo directly under ### heading (before list items)
    const standaloneEmbed = trimmed.match(/^!\[\[([^\]]+)\]\]$/);
    if (standaloneEmbed && current.items.length === 0 && !current.dividerPhoto) {
      current.dividerPhoto = standaloneEmbed[1].split('|')[0].trim();
      lastPhotoItem = null;
      continue;
    }

    // Divider caption directly under divider photo
    if (
      current.items.length === 0 &&
      current.dividerPhoto &&
      !current.dividerCaption &&
      /^\*[^*].*\*$/.test(trimmed)
    ) {
      current.dividerCaption = stripItalicMarkers(trimmed);
      lastPhotoItem = null;
      continue;
    }

    // Ordered bullet items
    const bulletMatch = trimmed.match(/^-\s+(.+)$/);
    if (!bulletMatch) {
      lastPhotoItem = null;
      continue;
    }

    const content = bulletMatch[1].trim();

    // [Glossary Page]
    if (/^\[glossary\s+page\]$/i.test(content)) {
      current.items.push({ kind: 'glossary' });
      lastPhotoItem = null;
      continue;
    }

    // Full-page photo spread: - ![[Assets/...]]
    const photoMatch = content.match(/^!\[\[([^\]]+)\]\]$/);
    if (photoMatch) {
      const photoItem: Extract<PrintChapterItem, { kind: 'photo' }> = {
        kind: 'photo',
        asset: photoMatch[1].split('|')[0].trim(),
      };
      current.items.push(photoItem);
      lastPhotoItem = photoItem;
      continue;
    }

    // Combined page: - [[Fried Egg]] + [[Scrambled Eggs]] + [[Oven-Fried Bacon]]
    const wikiMatches = [...content.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) =>
      m[1].split('|')[0].trim(),
    );
    if (wikiMatches.length > 1) {
      current.items.push({ kind: 'combined', targets: wikiMatches });
      lastPhotoItem = null;
      continue;
    }

    if (wikiMatches.length === 1) {
      current.items.push({ kind: 'doc', target: wikiMatches[0] });
      lastPhotoItem = null;
      continue;
    }

    lastPhotoItem = null;
  }

  return chapters;
}

function parseGlossary(sectionContent: string): GlossaryTermEntry[] {
  if (!sectionContent.trim()) return DEFAULT_GLOSSARY;

  const entries: GlossaryTermEntry[] = [];
  const lines = sectionContent.split('\n');

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed.startsWith('-')) continue;

    // - **Term** (*match1, match2*): Definition
    const withMatchers = trimmed.match(
      /^-\s+\*\*([^*]+)\*\*\s*\(\*([^*]+)\*\)\s*:\s*(.+)$/,
    );
    if (withMatchers) {
      const term = withMatchers[1].trim();
      const matchers = withMatchers[2]
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean);
      const definition = withMatchers[3].trim();
      if (term && definition) {
        entries.push({
          term,
          matchers: matchers.length > 0 ? matchers : [term.toLowerCase()],
          definition,
        });
      }
      continue;
    }

    // Fallback: - **Term**: Definition
    const simple = trimmed.match(/^-\s+\*\*([^*]+)\*\*\s*:\s*(.+)$/);
    if (simple) {
      const term = simple[1].trim();
      const definition = simple[2].trim();
      if (term && definition) {
        entries.push({
          term,
          matchers: [term.toLowerCase()],
          definition,
        });
      }
    }
  }

  return entries.length > 0 ? entries : DEFAULT_GLOSSARY;
}

function getStringField(
  fields: Record<string, string | string[]>,
  key: string,
  fallback: string,
): string {
  const val = fields[key];
  if (typeof val === 'string' && val.trim()) {
    return val.trim();
  }
  return fallback;
}

function getArrayField(
  fields: Record<string, string | string[]>,
  key: string,
  fallback: string[],
): string[] {
  const val = fields[key];
  if (Array.isArray(val) && val.length > 0) {
    return val;
  }
  if (typeof val === 'string' && val.trim()) {
    return [val.trim()];
  }
  return fallback;
}

export function parseCookbookOverview(rawMarkdown: string): CookbookOverview {
  const { fields, body } = parseOverviewFrontmatter(rawMarkdown);
  const sections = extractSections(body);

  const letterSection = findSectionByKeyword(sections, 'letter from dad');
  const chaptersSection = findSectionByKeyword(sections, 'chapters');
  const glossarySection =
    findSectionByKeyword(sections, 'kitchen terms') ||
    findSectionByKeyword(sections, 'what this means');

  return {
    title: getStringField(fields, 'title', DEFAULT_COOKBOOK_OVERVIEW.title),
    kicker: getStringField(fields, 'kicker', DEFAULT_COOKBOOK_OVERVIEW.kicker),
    subtitle: getStringField(fields, 'subtitle', DEFAULT_COOKBOOK_OVERVIEW.subtitle),
    webIntro: getStringField(fields, 'web_intro', DEFAULT_COOKBOOK_OVERVIEW.webIntro),
    coverDedication: getStringField(
      fields,
      'cover_dedication',
      DEFAULT_COOKBOOK_OVERVIEW.coverDedication,
    ),
    edition: getStringField(fields, 'edition', DEFAULT_COOKBOOK_OVERVIEW.edition),
    heroPhoto: getStringField(fields, 'hero_photo', DEFAULT_COOKBOOK_OVERVIEW.heroPhoto),
    backCoverPhotos: getArrayField(
      fields,
      'back_cover_photos',
      DEFAULT_COOKBOOK_OVERVIEW.backCoverPhotos,
    ),
    wisdomBadge: getStringField(fields, 'wisdom_badge', DEFAULT_COOKBOOK_OVERVIEW.wisdomBadge),
    wisdomHeading: getStringField(
      fields,
      'wisdom_heading',
      DEFAULT_COOKBOOK_OVERVIEW.wisdomHeading,
    ),
    scrapbookBadge: getStringField(
      fields,
      'scrapbook_badge',
      DEFAULT_COOKBOOK_OVERVIEW.scrapbookBadge,
    ),
    scrapbookHeading: getStringField(
      fields,
      'scrapbook_heading',
      DEFAULT_COOKBOOK_OVERVIEW.scrapbookHeading,
    ),
    scrapbookDescription: getStringField(
      fields,
      'scrapbook_description',
      DEFAULT_COOKBOOK_OVERVIEW.scrapbookDescription,
    ),
    letterFromDad: parseLetterFromDad(letterSection),
    chapters: parseChapters(chaptersSection),
    glossary: parseGlossary(glossarySection),
  };
}

export function loadCookbookOverview(vaultRoot: string): CookbookOverview {
  const overviewPath = path.join(vaultRoot, 'Cookbook Overview.md');
  if (!fs.existsSync(overviewPath)) {
    return DEFAULT_COOKBOOK_OVERVIEW;
  }
  try {
    const raw = fs.readFileSync(overviewPath, 'utf8');
    return parseCookbookOverview(raw);
  } catch {
    return DEFAULT_COOKBOOK_OVERVIEW;
  }
}
