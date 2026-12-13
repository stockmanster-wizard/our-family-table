export interface IngredientGroup {
  name: string;
  items: string[];
}

export interface InstructionStep {
  number: number;
  title?: string;
  body: string;
}

export interface EmbeddedPhoto {
  filename: string;
  rawRef: string;
  caption?: string;
  exists: boolean;
}

export interface WisdomTipItem {
  title: string;
  body: string;
  bullets: string[];
}

export interface WisdomSection {
  heading: string;
  items: WisdomTipItem[];
}

export interface ParsedDocument {
  id: string;
  filename: string;
  folder: 'Recipes' | 'Tips';
  title: string;
  category: string;
  source: string;
  prepTime: string;
  cookTime: string;
  yieldText: string;
  kidFavorite: string[];
  tags: string[];
  image: string;
  photo: string;
  primaryAsset: string | null;
  galleryAssets: string[];
  quote: string;
  story: string;
  ingredients: IngredientGroup[];
  instructions: InstructionStep[];
  notes: string[];
  embeddedPhotos: EmbeddedPhoto[];
  wisdomSections: WisdomSection[];
  rawMarkdown: string;
  updatedAt: string;
}

export interface RecipeWritePayload {
  title: string;
  category: string;
  source?: string;
  prepTime?: string;
  cookTime?: string;
  yieldText?: string;
  kidFavorite?: string[];
  tags?: string[];
  image?: string;
  photo?: string;
  quote?: string;
  story?: string;
  ingredients?: IngredientGroup[];
  instructions?: InstructionStep[];
  notes?: string[];
  rawMarkdown?: string;
  folder?: 'Recipes' | 'Tips';
}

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

function parseYamlArray(val: string): string[] {
  const trimmed = val.trim();
  if (!trimmed) return [];
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) {
    const single = stripQuotes(trimmed);
    return single ? [single] : [];
  }

  const inner = trimmed.slice(1, -1).trim();
  if (!inner) return [];

  const items: string[] = [];
  let current = '';
  let inQuote: '"' | "'" | null = null;
  let escaped = false;

  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];

    if (inQuote === '"') {
      current += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inQuote = null;
      }
      continue;
    }

    if (inQuote === "'") {
      current += ch;
      if (ch === "'" && inner[i + 1] === "'") {
        current += inner[i + 1];
        i += 1;
      } else if (ch === "'") {
        inQuote = null;
      }
      continue;
    }

    if ((ch === '"' || ch === "'") && current.trim() === '') {
      inQuote = ch;
      current += ch;
    } else if (ch === ',') {
      const parsed = stripQuotes(current);
      if (parsed) items.push(parsed);
      current = '';
    } else {
      current += ch;
    }
  }

  const last = stripQuotes(current);
  if (last) items.push(last);

  return items;
}

export function extractFrontmatter(markdown: string): {
  data: Record<string, string | string[]>;
  body: string;
} {
  const normalized = markdown.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---')) {
    return { data: {}, body: normalized };
  }

  // Tolerate optional missing newline right after opening ---
  const afterOpen = normalized.slice(3);
  const closingMatch = afterOpen.match(/\n---[ \t]*(?:\n|$)/);
  if (!closingMatch || closingMatch.index === undefined) {
    return { data: {}, body: normalized };
  }

  const fmBlock = afterOpen.slice(0, closingMatch.index).trim();
  const body = afterOpen.slice(closingMatch.index + closingMatch[0].length);
  const data: Record<string, string | string[]> = {};

  for (const rawLine of fmBlock.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const key = line.slice(0, colonIdx).trim();
    const rawVal = line.slice(colonIdx + 1).trim();

    if (key === 'tags' || key === 'kid_favorite') {
      data[key] = parseYamlArray(rawVal);
    } else {
      data[key] = stripQuotes(rawVal);
    }
  }

  return { data, body };
}

function normalizeAssetFilename(ref: string | undefined): string | null {
  if (!ref) return null;
  const cleaned = ref.trim().replace(/^Assets\//i, '').replace(/^\/+/, '');
  return cleaned || null;
}

function extractEmbeddedPhotos(
  text: string,
  availableAssets: Set<string>,
): EmbeddedPhoto[] {
  const lines = text.split('\n');
  const results: EmbeddedPhoto[] = [];

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/!\[\[([^\]]+)\]\]/);
    if (!match) continue;
    const rawRef = match[1].trim();
    const filename = normalizeAssetFilename(rawRef) ?? rawRef;
    let caption: string | undefined;

    // Look ahead to the next non-empty line for italic caption
    for (let j = i + 1; j < Math.min(lines.length, i + 3); j++) {
      const nextLine = lines[j].trim();
      if (!nextLine) continue;
      if (nextLine.startsWith('*') && nextLine.endsWith('*') && !nextLine.startsWith('**')) {
        caption = nextLine.replace(/^\*+|\*+$/g, '').trim();
      }
      break;
    }

    results.push({
      filename,
      rawRef,
      caption,
      exists: availableAssets.has(filename),
    });
  }

  return results;
}

function parseIngredientsSection(content: string): IngredientGroup[] {
  const groups: IngredientGroup[] = [];
  let current: IngredientGroup = { name: '', items: [] };

  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line || line === '---') continue;

    if (line.startsWith('### ')) {
      if (current.items.length > 0 || current.name) {
        groups.push(current);
      }
      current = { name: line.replace(/^###\s+/, '').trim(), items: [] };
      continue;
    }

    const itemMatch = line.match(/^[-*]\s+(?:\[[ xX]\]\s+)?(.+)$/);
    if (itemMatch) {
      current.items.push(itemMatch[1].trim());
    }
  }

  if (current.items.length > 0 || current.name) {
    groups.push(current);
  }

  return groups;
}

function parseInstructionsSection(content: string): InstructionStep[] {
  const steps: InstructionStep[] = [];
  const lines = content.split('\n');
  const hasSubheadings = lines.some((l) => /^###\s+/.test(l.trim()));

  if (hasSubheadings) {
    let currentTitle: string | undefined;
    let currentBodyLines: string[] = [];

    const flush = () => {
      const body = currentBodyLines.join('\n').trim();
      if (currentTitle || body) {
        const cleanTitle = currentTitle?.replace(/^\d+\.\s*/, '').trim();
        steps.push({
          number: steps.length + 1,
          title: cleanTitle || undefined,
          body,
        });
      }
      currentTitle = undefined;
      currentBodyLines = [];
    };

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (trimmed.startsWith('### ')) {
        flush();
        currentTitle = trimmed.replace(/^###\s+/, '').trim();
      } else if (trimmed !== '---') {
        currentBodyLines.push(rawLine);
      }
    }
    flush();
    return steps;
  }

  // Numbered list style (1. **Title:** Body...)
  let currentStep: InstructionStep | null = null;
  let pendingBlankLine = false;
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (currentStep && currentStep.body) {
        pendingBlankLine = true;
      }
      continue;
    }
    if (trimmed === '---') continue;

    const numbered = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (numbered) {
      if (currentStep) steps.push(currentStep);
      pendingBlankLine = false;
      const rest = numbered[2].trim();
      const boldTitleMatch = rest.match(/^\*\*([^*]+?)(?::)?\*\*:?\s*(.*)$/);
      if (boldTitleMatch) {
        currentStep = {
          number: steps.length + 1,
          title: boldTitleMatch[1].replace(/:$/, '').trim(),
          body: boldTitleMatch[2].trim(),
        };
      } else {
        currentStep = {
          number: steps.length + 1,
          body: rest,
        };
      }
    } else if (currentStep) {
      const joiner = pendingBlankLine ? '\n\n' : '\n';
      currentStep.body = currentStep.body ? `${currentStep.body}${joiner}${trimmed}` : trimmed;
      pendingBlankLine = false;
    }
  }
  if (currentStep) steps.push(currentStep);

  return steps;
}

function parseBulletList(content: string): string[] {
  const items: string[] = [];
  for (const rawLine of content.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed === '---') continue;
    const match = trimmed.match(/^[-*]\s+(.+)$/);
    if (match) {
      items.push(match[1].trim());
    } else if (items.length > 0) {
      items[items.length - 1] += ` ${trimmed}`;
    } else {
      items.push(trimmed);
    }
  }
  return items;
}

function parseWisdomSections(sections: Array<{ heading: string; content: string }>): WisdomSection[] {
  const wisdom: WisdomSection[] = [];

  for (const sec of sections) {
    const lower = sec.heading.toLowerCase();
    if (lower.includes('memento') || lower.includes('photo')) continue;
    if (lower.includes('notes') && lower.includes('tip')) continue;

    const lines = sec.content.split('\n');
    const hasH3 = lines.some((l) => /^###\s+/.test(l.trim()));

    if (hasH3) {
      const items: WisdomTipItem[] = [];
      let current: WisdomTipItem | null = null;

      for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (!trimmed || trimmed === '---') continue;

        if (trimmed.startsWith('### ')) {
          if (current) items.push(current);
          current = {
            title: trimmed.replace(/^###\s+(?:\d+\.\s*)?/, '').trim(),
            body: '',
            bullets: [],
          };
        } else if (current) {
          const bullet = trimmed.match(/^[-*]\s+(.+)$/);
          if (bullet) {
            current.bullets.push(bullet[1].trim());
          } else {
            current.body = current.body ? `${current.body}\n${trimmed}` : trimmed;
          }
        }
      }
      if (current) items.push(current);
      if (items.length > 0) {
        wisdom.push({ heading: sec.heading, items });
      }
    } else {
      const bullets = parseBulletList(sec.content);
      if (bullets.length > 0) {
        const items: WisdomTipItem[] = bullets.map((b) => {
          const boldMatch = b.match(/^\*\*([^*]+?):?\*\*:?\s*(.+)$/);
          if (boldMatch) {
            return {
              title: boldMatch[1].replace(/:$/, '').trim(),
              body: boldMatch[2].trim(),
              bullets: [],
            };
          }
          return { title: '', body: b, bullets: [] };
        });
        wisdom.push({ heading: sec.heading, items });
      }
    }
  }

  return wisdom;
}

export function parseMarkdownDocument(
  rawMarkdown: string,
  filename: string,
  folder: 'Recipes' | 'Tips',
  availableAssets: Set<string>,
  updatedAt: string,
): ParsedDocument {
  const { data, body } = extractFrontmatter(rawMarkdown);
  const fallbackTitle = filename.replace(/\.md$/i, '');

  // Split by ## headings while preserving intro (H1 + quote)
  const lines = body.split('\n');
  let h1Title = '';
  const introLines: string[] = [];
  const sections: Array<{ heading: string; content: string }> = [];
  let currentSec: { heading: string; lines: string[] } | null = null;

  for (const line of lines) {
    if (!currentSec && /^#\s+/.test(line.trim())) {
      h1Title = line.trim().replace(/^#\s+/, '').trim();
      continue;
    }
    if (/^##\s+/.test(line.trim())) {
      if (currentSec) {
        sections.push({
          heading: currentSec.heading,
          content: currentSec.lines.join('\n').trim(),
        });
      }
      currentSec = {
        heading: line.trim().replace(/^##\s+/, '').trim(),
        lines: [],
      };
      continue;
    }

    if (currentSec) {
      currentSec.lines.push(line);
    } else {
      introLines.push(line);
    }
  }
  if (currentSec) {
    sections.push({
      heading: currentSec.heading,
      content: currentSec.lines.join('\n').trim(),
    });
  }

  // Extract opening quote from intro lines
  const quoteLines = introLines
    .map((l) => l.trim())
    .filter((l) => l.startsWith('>'))
    .map((l) =>
      l
        .replace(/^>\s*/, '')
        .replace(/^\*+|\*+$/g, '')
        .replace(/^[“"]|[”"]$/g, '')
        .trim(),
    );
  const quote = quoteLines.join(' ').trim();

  const category = (typeof data.category === 'string' && data.category) || (folder === 'Tips' ? 'Tips & Wisdom' : 'Main');
  const isWisdom =
    category.toLowerCase().includes('tips') ||
    category.toLowerCase().includes('wisdom') ||
    filename.toLowerCase().includes('wisdom') ||
    filename.toLowerCase().includes('pantry');

  let story = '';
  let ingredients: IngredientGroup[] = [];
  let instructions: InstructionStep[] = [];
  let notes: string[] = [];

  for (const sec of sections) {
    const h = sec.heading.toLowerCase();
    if (h.includes('story') || h.includes('memor')) {
      story = sec.content.replace(/\n---\s*$/, '').trim();
    } else if (h.includes('ingredient')) {
      ingredients = parseIngredientsSection(sec.content);
    } else if (h.includes('instruction')) {
      instructions = parseInstructionsSection(sec.content);
    } else if (
      h.includes('note') ||
      (!isWisdom && (h.includes('tip') || h.includes('tweak') || h.includes('enhancement')))
    ) {
      notes = parseBulletList(sec.content);
    }
  }

  const embeddedPhotos = extractEmbeddedPhotos(body, availableAssets);
  const fmImage = typeof data.image === 'string' ? data.image : '';
  const fmPhoto = typeof data.photo === 'string' ? data.photo : '';

  const candidateAssets: string[] = [];
  const addIfValid = (ref: string | null) => {
    if (ref && availableAssets.has(ref) && !candidateAssets.includes(ref)) {
      candidateAssets.push(ref);
    }
  };

  // Prefer actual dish photo (`photo`) or frontmatter `image`, then valid embeds
  addIfValid(normalizeAssetFilename(fmPhoto));
  addIfValid(normalizeAssetFilename(fmImage));
  for (const ep of embeddedPhotos) {
    if (ep.exists) addIfValid(ep.filename);
  }

  return {
    id: `${folder.toLowerCase()}/${filename}`,
    filename,
    folder,
    title: (typeof data.title === 'string' && data.title) || h1Title || fallbackTitle,
    category,
    source: typeof data.source === 'string' ? data.source : '',
    prepTime: typeof data.prep_time === 'string' ? data.prep_time : '',
    cookTime: typeof data.cook_time === 'string' ? data.cook_time : '',
    yieldText: typeof data.yield === 'string' ? data.yield : '',
    kidFavorite: Array.isArray(data.kid_favorite) ? data.kid_favorite : [],
    tags: Array.isArray(data.tags) ? data.tags : [],
    image: fmImage,
    photo: fmPhoto,
    primaryAsset: candidateAssets[0] ?? null,
    galleryAssets: candidateAssets,
    quote,
    story,
    ingredients,
    instructions,
    notes,
    embeddedPhotos,
    wisdomSections: isWisdom ? parseWisdomSections(sections) : [],
    rawMarkdown,
    updatedAt,
  };
}

function escapeYamlString(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function formatYamlArrayItem(val: string): string {
  const trimmed = val.trim();
  if (/^[A-Za-z0-9_/-]+$/.test(trimmed)) {
    return trimmed;
  }
  return `"${escapeYamlString(trimmed)}"`;
}

interface ExistingDocStructure {
  hasImageField: boolean;
  hasPhotoField: boolean;
  fmImage: string;
  fmPhoto: string;
  primaryAsset: string | null;
  photoHeading: string | null;
  photoContent: string;
  storyHeading: string | null;
  ingredientsHeading: string | null;
  instructionsHeading: string | null;
  instructionsUseH3: boolean;
  notesHeading: string | null;
}

function isPhotoSectionHeading(heading: string): boolean {
  const h = heading.toLowerCase();
  return (
    heading.includes('📸') ||
    h.includes('photo') ||
    h.includes('memento') ||
    h.includes('recipe page') ||
    h.includes('recipe card') ||
    h.includes('handwritten') ||
    h.includes('original recipe')
  );
}

function extractExistingDocStructure(existingRawMarkdown: string): ExistingDocStructure {
  const { data, body } = extractFrontmatter(existingRawMarkdown);
  const hasImageField = 'image' in data;
  const hasPhotoField = 'photo' in data;
  const fmImage = typeof data.image === 'string' ? data.image : '';
  const fmPhoto = typeof data.photo === 'string' ? data.photo : '';

  const sections: Array<{ heading: string; content: string }> = [];
  let currentSec: { heading: string; lines: string[] } | null = null;
  for (const line of body.split('\n')) {
    if (/^##\s+/.test(line.trim())) {
      if (currentSec) {
        sections.push({
          heading: currentSec.heading,
          content: currentSec.lines.join('\n').trim(),
        });
      }
      currentSec = {
        heading: line.trim().replace(/^##\s+/, '').trim(),
        lines: [],
      };
      continue;
    }
    if (currentSec) {
      currentSec.lines.push(line);
    }
  }
  if (currentSec) {
    sections.push({
      heading: currentSec.heading,
      content: currentSec.lines.join('\n').trim(),
    });
  }

  let photoHeading: string | null = null;
  let photoContent = '';
  let storyHeading: string | null = null;
  let ingredientsHeading: string | null = null;
  let instructionsHeading: string | null = null;
  let instructionsUseH3 = false;
  let notesHeading: string | null = null;

  for (const sec of sections) {
    const h = sec.heading.toLowerCase();
    if (photoHeading === null && isPhotoSectionHeading(sec.heading)) {
      photoHeading = sec.heading;
      photoContent = sec.content;
    } else if (storyHeading === null && (h.includes('story') || h.includes('memor'))) {
      storyHeading = sec.heading;
    } else if (ingredientsHeading === null && h.includes('ingredient')) {
      ingredientsHeading = sec.heading;
    } else if (instructionsHeading === null && h.includes('instruction')) {
      instructionsHeading = sec.heading;
      instructionsUseH3 = sec.content.split('\n').some((l) => /^###\s+/.test(l.trim()));
    } else if (
      notesHeading === null &&
      (h.includes('note') || h.includes('tip') || h.includes('tweak') || h.includes('enhancement'))
    ) {
      notesHeading = sec.heading;
    }
  }

  const firstEmbedMatch = body.match(/!\[\[([^\]]+)\]\]/);
  const firstEmbedAsset = firstEmbedMatch ? normalizeAssetFilename(firstEmbedMatch[1]) : null;
  const primaryAsset =
    normalizeAssetFilename(fmPhoto) ?? normalizeAssetFilename(fmImage) ?? firstEmbedAsset;

  return {
    hasImageField,
    hasPhotoField,
    fmImage,
    fmPhoto,
    primaryAsset,
    photoHeading,
    photoContent,
    storyHeading,
    ingredientsHeading,
    instructionsHeading,
    instructionsUseH3,
    notesHeading,
  };
}

function stripRealAssetEmbedLines(
  photoContent: string,
  isRealAssetRef: (rawRef: string) => boolean,
): string {
  const remaining = photoContent.split('\n').filter((line) => {
    const match = line.trim().match(/^!\[\[([^\]]+)\]\]$/);
    if (!match) return true;
    const rawRef = match[1].trim();
    if (!/^Assets\//i.test(rawRef)) return true;
    return !isRealAssetRef(rawRef);
  });
  return remaining.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function serializeRecipeToMarkdown(
  payload: RecipeWritePayload,
  existingRawMarkdown?: string,
  availableAssets?: Set<string>,
): string {
  if (payload.rawMarkdown && payload.rawMarkdown.trim().length > 0) {
    return payload.rawMarkdown.replace(/\r\n/g, '\n');
  }

  const existing = existingRawMarkdown ? extractExistingDocStructure(existingRawMarkdown) : null;

  const title = payload.title.trim();
  const category = (payload.category || 'Main').trim();
  const source = (payload.source || 'Family Recipe').trim();
  const prepTime = (payload.prepTime || '').trim();
  const cookTime = (payload.cookTime || '').trim();
  const yieldText = (payload.yieldText || '').trim();
  const kidFavorite = Array.isArray(payload.kidFavorite) ? payload.kidFavorite : [];
  const tags =
    payload.tags && payload.tags.length > 0
      ? payload.tags
      : ['recipe', 'family-classic', 'christmas-cookbook'];

  const draftImageAsset = normalizeAssetFilename(payload.image);
  const draftPhotoAsset = normalizeAssetFilename(payload.photo);
  const draftAsset = draftPhotoAsset ?? draftImageAsset;
  const isExplicitPhotoClear = payload.image === '' && payload.photo === '';
  const isRealAssetRef = (rawRef: string): boolean => {
    const filename = normalizeAssetFilename(rawRef);
    if (!filename) return false;
    if (availableAssets) {
      return availableAssets.has(filename);
    }
    return !/^placeholder(?:\.[^.]+)?$/i.test(filename);
  };
  const imageUnchanged = Boolean(
    existing &&
      !isExplicitPhotoClear &&
      (draftAsset === existing.primaryAsset ||
        (!draftAsset && !existing.primaryAsset) ||
        (draftImageAsset === normalizeAssetFilename(existing.fmImage) &&
          draftPhotoAsset === normalizeAssetFilename(existing.fmPhoto))),
  );

  const cleanImg = payload.image ? `Assets/${payload.image.replace(/^Assets\//i, '')}` : '';
  const cleanPhoto = payload.photo ? `Assets/${payload.photo.replace(/^Assets\//i, '')}` : cleanImg;

  const lines: string[] = [
    '---',
    `title: "${escapeYamlString(title)}"`,
    `category: "${escapeYamlString(category)}"`,
    `source: "${escapeYamlString(source)}"`,
    `prep_time: "${escapeYamlString(prepTime)}"`,
    `cook_time: "${escapeYamlString(cookTime)}"`,
    `yield: "${escapeYamlString(yieldText)}"`,
    `kid_favorite: [${kidFavorite.map((k) => `"${escapeYamlString(k)}"`).join(', ')}]`,
    `tags: [${tags.map((t) => t.trim()).filter(Boolean).map(formatYamlArrayItem).join(', ')}]`,
  ];

  if (isExplicitPhotoClear) {
    lines.push('image: ""');
    if (existing?.hasPhotoField) {
      lines.push('photo: ""');
    }
  } else if (existing && imageUnchanged) {
    if (existing.hasImageField) {
      lines.push(`image: "${escapeYamlString(existing.fmImage)}"`);
    }
    if (existing.hasPhotoField) {
      lines.push(`photo: "${escapeYamlString(existing.fmPhoto)}"`);
    }
  } else {
    lines.push(`image: "${escapeYamlString(cleanImg)}"`);
    if (cleanPhoto) {
      lines.push(`photo: "${escapeYamlString(cleanPhoto)}"`);
    }
  }

  lines.push('---', '', `# ${title}`, '');

  if (payload.quote && payload.quote.trim()) {
    lines.push(`> *“${payload.quote.trim()}”*`, '');
  }

  const photoHeading = existing?.photoHeading ?? '📸 Photo & Memento';
  if (isExplicitPhotoClear) {
    if (existing && existing.photoHeading !== null && existing.photoContent) {
      const cleanedPhotoContent = stripRealAssetEmbedLines(existing.photoContent, isRealAssetRef);
      if (cleanedPhotoContent) {
        lines.push(`## ${photoHeading}`, cleanedPhotoContent, '');
      }
    }
  } else if (existing && imageUnchanged) {
    if (existing.photoHeading !== null) {
      lines.push(`## ${photoHeading}`);
      if (existing.photoContent) {
        lines.push(existing.photoContent);
      }
      lines.push('');
    }
  } else {
    const targetRef = cleanPhoto || cleanImg;
    if (existing && existing.photoHeading !== null && existing.photoContent) {
      const updatedPhotoContent = targetRef
        ? /!\[\[[^\]]+\]\]/.test(existing.photoContent)
          ? existing.photoContent.replace(/!\[\[[^\]]+\]\]/, `![[${targetRef}]]`)
          : `![[${targetRef}]]\n${existing.photoContent}`
        : existing.photoContent;
      lines.push(`## ${photoHeading}`, updatedPhotoContent, '');
    } else if (targetRef) {
      lines.push(`## ${photoHeading}`, `![[${targetRef}]]`, '');
    }
  }

  const storyHeading = existing?.storyHeading ?? "📖 Dad's Story & Memories";
  if (payload.story && payload.story.trim()) {
    lines.push(`## ${storyHeading}`, payload.story.trim(), '');
  }

  const ingredientsHeading = existing?.ingredientsHeading ?? '🍳 Ingredients';
  lines.push(`## ${ingredientsHeading}`);
  const groups = payload.ingredients && payload.ingredients.length > 0 ? payload.ingredients : [];
  for (const group of groups) {
    if (group.name.trim()) {
      lines.push('', `### ${group.name.trim()}`);
    }
    for (const item of group.items) {
      if (item.trim()) {
        lines.push(`- [ ] ${item.trim()}`);
      }
    }
  }
  lines.push('');

  const instructionsHeading = existing?.instructionsHeading ?? '👩‍🍳 Instructions';
  const useH3Steps = existing?.instructionsUseH3 ?? false;
  lines.push(`## ${instructionsHeading}`, '');
  const steps = (payload.instructions ?? []).filter(
    (step) => step.body.trim() || step.title?.trim(),
  );

  if (useH3Steps) {
    steps.forEach((step, idx) => {
      const body = step.body.trim();
      const stepTitle = step.title?.trim();
      lines.push(stepTitle ? `### ${idx + 1}. ${stepTitle}` : `### ${idx + 1}.`);
      if (body) {
        lines.push(body);
      }
      lines.push('');
    });
  } else {
    steps.forEach((step, idx) => {
      const body = step.body.trim();
      const stepTitle = step.title?.trim();
      const bodyLines = body ? body.split('\n') : [''];
      const firstLine = bodyLines[0];

      if (stepTitle) {
        lines.push(
          firstLine
            ? `${idx + 1}. **${stepTitle}:** ${firstLine}`
            : `${idx + 1}. **${stepTitle}:**`,
        );
      } else {
        lines.push(`${idx + 1}. ${firstLine}`);
      }

      for (let i = 1; i < bodyLines.length; i++) {
        lines.push(bodyLines[i].trim() === '' ? '' : `   ${bodyLines[i]}`);
      }
    });
    lines.push('');
  }

  const notesHeading = existing?.notesHeading ?? '💡 Notes & Family Tips';
  if (payload.notes && payload.notes.some((n) => n.trim())) {
    lines.push(`## ${notesHeading}`);
    for (const note of payload.notes) {
      if (note.trim()) {
        lines.push(`- ${note.trim()}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}
