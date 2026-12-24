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

export interface RecipeDoc {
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

export interface ScrapbookEntry {
  filename: string;
  url: string;
  caption: string;
  kind: 'dish' | 'memory';
  width: number;
  height: number;
  linkedRecipes: Array<{
    filename: string;
    title: string;
    folder: 'Recipes' | 'Tips';
  }>;
}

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

export interface CookbookPayload {
  vaultPath: string;
  lastLoaded: string;
  overview: CookbookOverview;
  recipes: RecipeDoc[];
  tips: RecipeDoc[];
  assets: string[];
  assetVersions?: Record<string, string>;
  scrapbook: ScrapbookEntry[];
}

export type ActiveTab = 'recipes' | 'wisdom' | 'scrapbook';

export type ScaleMultiplier = 0.5 | 1 | 2 | 3;

export const CATEGORIES = [
  'All',
  'Breakfast',
  'Main',
  'Soup',
  'Side',
  'Sauce / Condiment',
  'Dessert',
  'Beverage',
] as const;

export function isCookableRecipe(doc: RecipeDoc): boolean {
  if (doc.folder === 'Tips') return false;
  const lowerCat = doc.category.toLowerCase();
  const lowerFile = doc.filename.toLowerCase();
  if (lowerCat.includes('tips') || lowerCat.includes('wisdom')) return false;
  if (lowerFile.includes('pantry') || lowerFile.includes('wisdom')) return false;
  return true;
}

let assetVersionsMap: Record<string, string> = {};

export function setAssetVersions(versions?: Record<string, string>): void {
  if (versions) {
    assetVersionsMap = versions;
  }
}

export function assetUrl(filename: string | null | undefined): string | null {
  if (!filename) return null;
  const clean = filename.replace(/^Assets\//i, '');
  const version = assetVersionsMap[clean];
  const base = `/api/assets/${encodeURIComponent(clean)}`;
  return version ? `${base}?v=${encodeURIComponent(version)}` : base;
}
