import type { RecipeDoc } from '../types/cookbook';

export {
  buildIngredientStepMap,
  getStepIngredientsForRecipe,
  matchStepIngredients,
  sanitizeStepForMatching,
  stemWord,
  type MatchedStepIngredient,
} from './stepIngredientMatcher';

export interface StepTimerSuggestion {
  label: string;
  rawText: string;
  seconds: number;
}

export interface RecipeEffortInfo {
  totalMinutes: number;
  totalLabel: string;
  tier: 'quick' | 'weeknight' | 'weekend';
  badgeLabel: string;
  isOnePan: boolean;
}

const FRAC_MAP: Record<string, number> = {
  '¼': 0.25,
  '½': 0.5,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
};

function parseNum(raw: string): number {
  const s = raw.trim();
  const mixed = s.match(/^(\d+)\s*([¼½¾⅓⅔])$/);
  if (mixed) return parseInt(mixed[1], 10) + FRAC_MAP[mixed[2]];
  if (s in FRAC_MAP) return FRAC_MAP[s];
  const ascii = s.match(/^(\d+)\/(\d+)$/);
  if (ascii) return parseInt(ascii[1], 10) / parseInt(ascii[2], 10);
  return parseFloat(s);
}

function formatTimerLabel(totalSeconds: number): string {
  const mins = Math.round(totalSeconds / 60);
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${Math.max(1, mins)}m`;
}

const NUM_PAT = '(?:\\d+\\s*[¼½¾⅓⅔]|\\d+(?:\\.\\d+)?|[¼½¾⅓⅔])';
const RANGE_PAT = `(?:\\s*(?:[-–—]|to)\\s*${NUM_PAT})?`;
const COMPOUND_TIME_RE = new RegExp(
  `(?:\\b(${NUM_PAT})${RANGE_PAT}\\s*(?:hours?|hrs?)\\s*(?:,|and)?\\s*(${NUM_PAT})${RANGE_PAT}\\s*(?:minutes?|mins?))` +
    `|(?:\\b(${NUM_PAT})${RANGE_PAT}\\s*(?:hours?|hrs?)\\b)` +
    `|(?:\\b(${NUM_PAT})${RANGE_PAT}\\s*(?:minutes?|mins?)\\b)`,
  'gi',
);

export interface InlineTimeMatch {
  index: number;
  length: number;
  text: string;
  seconds: number;
  label: string;
}

export function findFirstTimeMatch(stepText: string): InlineTimeMatch | null {
  COMPOUND_TIME_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = COMPOUND_TIME_RE.exec(stepText)) !== null) {
    let seconds = 0;
    if (match[1] && match[2]) {
      seconds = Math.round(parseNum(match[1]) * 3600 + parseNum(match[2]) * 60);
    } else if (match[3]) {
      seconds = Math.round(parseNum(match[3]) * 3600);
    } else if (match[4]) {
      seconds = Math.round(parseNum(match[4]) * 60);
    }
    if (seconds >= 30) {
      return {
        index: match.index,
        length: match[0].length,
        text: match[0],
        seconds,
        label: formatTimerLabel(seconds),
      };
    }
  }
  return null;
}

export function extractStepTimers(stepText: string): StepTimerSuggestion[] {
  const results: StepTimerSuggestion[] = [];
  const seenSeconds = new Set<number>();
  let match: RegExpExecArray | null;
  COMPOUND_TIME_RE.lastIndex = 0;

  while ((match = COMPOUND_TIME_RE.exec(stepText)) !== null) {
    let seconds = 0;
    if (match[1] && match[2]) {
      seconds = Math.round(parseNum(match[1]) * 3600 + parseNum(match[2]) * 60);
    } else if (match[3]) {
      seconds = Math.round(parseNum(match[3]) * 3600);
    } else if (match[4]) {
      seconds = Math.round(parseNum(match[4]) * 60);
    }
    if (seconds >= 30 && !seenSeconds.has(seconds)) {
      seenSeconds.add(seconds);
      results.push({
        label: formatTimerLabel(seconds),
        rawText: match[0].trim(),
        seconds,
      });
    }
  }
  return results;
}

const EQUIPMENT_RULES: Array<{ label: string; pattern: RegExp }> = [
  { label: '12-Cup Bundt Pan', pattern: /\bbundt\b/i },
  { label: 'Candy Thermometer', pattern: /\bcandy thermometer\b/i },
  { label: 'Waffle Iron', pattern: /\bwaffle (?:iron|maker)\b/i },
  { label: 'Electric Mixer', pattern: /\b(?:electric|stand|hand) mixer\b/i },
  { label: 'Dutch Oven', pattern: /\bdutch oven\b/i },
  { label: 'Blender', pattern: /\b(?:immersion )?blender\b/i },
  { label: 'Potato Masher / Ricer', pattern: /\b(?:potato masher|ricer)\b/i },
  { label: 'Cheesecloth / Strainer', pattern: /\b(?:cheesecloth|fine[- ]mesh|strainer|colander|tea leaf holder)\b/i },
  { label: '9x13 Baking Dish', pattern: /\b(?:9\s*[x×]\s*13|baking dish|baking pan|casserole dish|9-inch square)\b/i },
  { label: 'Sheet Pan', pattern: /\b(?:sheet pan|baking sheet)\b/i },
  { label: 'Large Skillet', pattern: /\b(?:skillet|frying pan|saut[eé] pan|nonstick pan|cast[- ]iron)\b/i },
  { label: 'Large Soup Pot', pattern: /\b(?:soup pot|stockpot|stock pot|large pot|heavy kettle|heavy[- ]bottomed pot)\b/i },
];

export function extractRecipeEquipment(recipe: RecipeDoc): string[] {
  const corpus = [
    recipe.title,
    recipe.yieldText,
    recipe.story,
    ...recipe.ingredients.flatMap((g) => [g.name, ...g.items]),
    ...recipe.instructions.flatMap((s) => [s.title ?? '', s.body]),
    ...recipe.notes,
  ].join('\n');

  const found: string[] = [];
  for (const rule of EQUIPMENT_RULES) {
    if (rule.pattern.test(corpus)) {
      found.push(rule.label);
    }
  }
  return found;
}

function parseTimeFieldToMinutes(text: string): number {
  if (!text || /included/i.test(text)) return 0;
  const cleaned = text.replace(/\([^)]*\)/g, ' ');
  const timers = extractStepTimers(cleaned);
  return timers.reduce((sum, t) => sum + Math.round(t.seconds / 60), 0);
}

function formatTotalMinutes(mins: number): string {
  if (mins <= 0) return 'Quick prep';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h} hr ${m} min` : `${h} hr`;
}

export function getRecipeEffortBadge(recipe: RecipeDoc): RecipeEffortInfo {
  const prepMins = parseTimeFieldToMinutes(recipe.prepTime);
  const cookMins = parseTimeFieldToMinutes(recipe.cookTime);
  const headerTotal = prepMins + cookMins;

  // Check realistic step durations (e.g. marinating, caramelizing, braising)
  let stepPassiveOrCookMins = 0;
  for (const step of recipe.instructions) {
    const text = `${step.title ?? ''} ${step.body}`;
    const timers = extractStepTimers(text);
    if (timers.length > 0) {
      stepPassiveOrCookMins += Math.round(timers[0].seconds / 60);
    }
  }

  const totalMinutes = Math.max(headerTotal, prepMins + stepPassiveOrCookMins);
  const totalLabel = formatTotalMinutes(totalMinutes);

  let tier: RecipeEffortInfo['tier'] = 'weeknight';
  let badgeLabel = 'Weeknight Friendly';
  if (totalMinutes <= 30) {
    tier = 'quick';
    badgeLabel = 'Quick ≤ 30m';
  } else if (totalMinutes > 75) {
    tier = 'weekend';
    badgeLabel = 'Weekend Project';
  }

  const fullText = recipe.instructions.map((s) => `${s.title ?? ''} ${s.body}`).join(' ').toLowerCase();
  const equipment = extractRecipeEquipment(recipe);
  const usesMultiplePans = /\bseparate (?:pan|skillet|pot)\b/.test(fullText);
  const onePanVessels = equipment.filter((e) =>
    ['Sheet Pan', '9x13 Baking Dish', 'Dutch Oven', 'Large Soup Pot', 'Large Skillet'].includes(e),
  );
  const isOnePan =
    !usesMultiplePans &&
    (onePanVessels.length === 1 ||
      recipe.tags.some((t) => /one-pot|sheet-pan|casserole|soup|chili/i.test(t)));

  return { totalMinutes, totalLabel, tier, badgeLabel, isOnePan };
}
