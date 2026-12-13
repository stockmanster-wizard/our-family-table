import type { IngredientGroup, InstructionStep, RecipeDoc, ScaleMultiplier } from '../types/cookbook';
import { scaleIngredientLine } from './quantityScaler';

export interface MatchedStepIngredient {
  key: string;
  groupName: string;
  rawLine: string;
  scaledLine: string;
  subQuantityLabel?: string;
}

const STOP_WORDS = new Set([
  'a', 'about', 'additional', 'all', 'an', 'and', 'approx', 'as', 'at', 'bag', 'be', 'beaten',
  'best', 'big', 'bite', 'blend', 'blender', 'boneless', 'bottle', 'box', 'can', 'cans',
  'choice', 'chopped', 'coarse', 'cold', 'container', 'cooked', 'cored', 'crushed', 'cubed',
  'cubes', 'cup', 'cups', 'cut', 'defrosted', 'diced', 'divided', 'dozen', 'drained', 'dried',
  'dry', 'enough', 'extra', 'fat', 'fine', 'finely', 'flat', 'food', 'for', 'fresh', 'freshly',
  'from', 'frozen', 'frying', 'full', 'generous', 'good', 'grain', 'grated', 'ground', 'halved',
  'head', 'heaping', 'hearty', 'hot', 'in', 'inch', 'into', 'is', 'jar', 'kosher', 'large',
  'larger', 'lb', 'lbs', 'leaf', 'leaves', 'light', 'lightly', 'liquid', 'little', 'loaf', 'low',
  'medium', 'melted', 'minced', 'mix', 'mixture', 'ml', 'more', 'needed', 'of', 'on', 'optional',
  'or', 'other', 'ounce', 'ounces', 'oz', 'package', 'packed', 'peeled', 'piece', 'pieces',
  'pinch', 'pint', 'plain', 'plus', 'pound', 'pounds', 'pre', 'preferably', 'processor', 'pulsed',
  'pure', 'purpose', 'quality', 'quart', 'quartered', 'raw', 'regular', 'removed', 'ripe', 'room',
  'roughly', 'scant', 'seeded', 'serving', 'shaken', 'shredded', 'side', 'size', 'sized',
  'skinless', 'slab', 'slice', 'sliced', 'slices', 'small', 'smooth', 'soft', 'softened', 'solid',
  'splash', 'spreading', 'sprinkling', 'squeezing', 'stick', 'sticks', 'store', 'suggestion',
  'table', 'tablespoon', 'tablespoons', 'taste', 'tbsp', 'teaspoon', 'teaspoons', 'temperature',
  'the', 'their', 'thick', 'thin', 'to', 'topping', 'toppings', 'total', 'trimmed', 'tsp',
  'undrained', 'unsalted', 'use', 'virgin', 'warm', 'warmed', 'well', 'whole', 'with', 'your',
]);

export function stemWord(word: string): string {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w === 'hashbrowns') return 'hashbrown';
  if (w === 'catsup') return 'ketchup';
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('oes') && w.length > 4) return w.slice(0, -2);
  if (w.endsWith('es') && /(?:sh|ch|x|z|s)es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

function normalizeCulinaryText(text: string): string {
  return text
    .toLowerCase()
    .replace(/\bhash\s+browns?\b/g, 'hashbrowns')
    .replace(/\bcatsup\b/g, 'ketchup')
    .replace(/\b(?:\d+\s*)?cloves?\s+(?:of\s+)?garlic\b/g, ' garlic ')
    .replace(/\bgarlic\s+cloves?\b/g, ' garlic ');
}

export function sanitizeStepForMatching(stepTitle: string, stepBody: string): {
  cleanTitle: string;
  cleanBody: string;
  combined: string;
} {
  const cleanTitle = normalizeCulinaryText(stepTitle);

  const body = stepBody
    // 1. Strip skip/pro-tip parentheticals & removal/transfer parentheticals
    .replace(/\([^)]*\b(?:skip this step|start right with|applies to|removing|before adding|transfer the caramelized onions)\b[^)]*\)/gi, ' ')
    // 2. Strip italic temporal warnings like "*(The spices and tea shall cook well before you add milk).*"
    .replace(/\*?\([^)]*\bbefore\s+you\s+add\b[^)]*\)\*?/gi, ' ')
    .replace(/\b(?:before|without|prior to)\s+(?:you\s+)?(?:add|adding|stirring in|pouring in)\s+[^.;,)*]+/gi, ' ')
    // 3. Strip removal/discard clauses ("remove bay leaf", "Remove and discard the spice sachet", "or remove onions")
    .replace(/\b(?:remove|removing|discard|discarding|fish out)\b(?:\s+and\s+(?:remove|discard))?\s+(?:the\s+)?(?:bay\s+leaf|bay\s+leaves(?:\s+and\s+garlic)?|spice\s+sachet|sachet|onions?|garlic)\b/gi, ' ')
    // 4. Strip equipment-greasing verb clauses ("Butter and flour a 12-cup Bundt pan", "Grease and dust a ... pan with extra butter and flour")
    .replace(/\b(?:butter\s+and\s+flour|grease\s+and\s+(?:flour|dust))\s+(?:a\s+)?[^.;]+?\bpan\b[^.;]*/gi, ' ')
    // 5. Strip doneness checks & positional references to prior layers
    .replace(/\buntil\s+(?:the\s+)?(?:eggs?|meat|chicken|rice(?:\s+and\s+milk)?)\s+(?:are|is|have|has)\s+(?:completely\s+)?(?:set|cooked|tender|amalgamated)[^.;,]*/gi, ' ')
    .replace(/\bover\s+top\s+of\s+the\s+sausage\s+and\s+hash\s*browns?\b/gi, ' ')
    .replace(/\bto\s+the\s+pan\s+with\s+the\s+caramelized\s+onions?\s+and\s+serrano\s+peppers?\b/gi, ' ')
    .replace(/\bwrap\s+each\s+burrito\s+tightly\s+in\s+aluminum\s+foil[^.;!]*/gi, ' wrap in aluminum foil ')
    // 6. Replace references to already-prepared composite sub-mixtures so raw ingredients don't re-match
    .replace(/\b(?:freshly\s+blended\s+)?chili\s+sauce\b/gi, ' blended_sauce ')
    .replace(/\bpear\s+butter\b/gi, ' pear_spread ')
    .replace(/\begg\s+mixture\b/gi, ' custard_mix ')
    .replace(/\bchicken\s+filling\b/gi, ' enchilada_filling ')
    .replace(/\bsoaked\s+bread\b/gi, ' prepped_toast ')
    .replace(/\bwarm\s+garlic[- ]cream\s+mixture\b/gi, ' warmed_dairy ')
    .replace(/\bdry\s+oat\s+mixture\b/gi, ' oat_mix ')
    .replace(/\bhelp\s+the\s+milk\s+settle\s+through\s+the\s+oats\b/gi, ' settle ');

  const cleanBody = normalizeCulinaryText(body);
  return {
    cleanTitle,
    cleanBody,
    combined: `${cleanTitle} ${cleanBody}`,
  };
}

interface RecipeMatchContext {
  hasPearlOnions: boolean;
  hasRegularOnions: boolean;
  hasCuminSeeds: boolean;
  hasGroundCumin: boolean;
  hasWhiteSugar: boolean;
  hasBrownOrRawSugar: boolean;
}

interface IngredientProfile {
  key: string;
  groupIdx: number;
  groupName: string;
  rawLine: string;
  words: string[];
  isServingOrOptionalTopping: boolean;
  isDivided: boolean;
  matchesStep: (combined: string, stepStems: Set<string>, recipeContext: RecipeMatchContext) => boolean;
}

function buildIngredientProfile(
  rawLine: string,
  groupIdx: number,
  groupName: string,
  itemIdx: number,
): IngredientProfile {
  const key = `${groupIdx}:${itemIdx}`;
  const lowerRaw = normalizeCulinaryText(rawLine);

  const isServingOrOptionalTopping =
    !/\b(?:divided|plus\s+more\s+for\s+serving)\b/i.test(rawLine) &&
    /\b(?:for serving|optional toppings?|accompaniment|serving suggestion|for leftovers|for garnish)\b/i.test(rawLine);

  const isDivided = /\bdivided\b/i.test(rawLine);

  const preCleaned = lowerRaw
    .replace(/\b(?:packed\s+)?in\s+oil\b/g, ' ')
    .replace(/\b(?:stems?\s+and\s+)?seeds?\s+(?:removed|included)\b/g, ' ');

  const outer = preCleaned
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\*[^*]*\*/g, ' ')
    .replace(/^[^a-z]*\d+(?:[\s./–-]*\d+)*[^a-z]*/g, ' ');

  let words = outer
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
    .map(stemWord);

  const parenMatches = preCleaned.match(/\(([^)]*)\)/g);
  if (parenMatches && (words.length === 0 || /\b(fruit|liquid)\b/.test(preCleaned))) {
    const innerWords = parenMatches
      .join(' ')
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
      .map(stemWord);
    words = Array.from(new Set([...words, ...innerWords]));
  } else {
    words = Array.from(new Set(words));
  }

  const matchesStep = (
    combined: string,
    stepStems: Set<string>,
    ctx: RecipeMatchContext,
  ): boolean => {
    // 1. Atomic Compound Ingredients (prevent single-word partial collisions)
    if (/\bbaking\s+powder\b/.test(lowerRaw)) {
      return /\bbaking\s+powder\b/.test(combined);
    }
    if (/\bbaking\s+soda\b/.test(lowerRaw)) {
      return /\bbaking\s+soda\b/.test(combined);
    }
    if (/\bcocoa\s+powder\b/.test(lowerRaw)) {
      return /\bcocoa\b/.test(combined);
    }
    if (/\bancho\s+chili\s+powder\b/.test(lowerRaw)) {
      return /\bancho\b/.test(combined);
    }
    if (/\bchipotle\s+powder\b/.test(lowerRaw)) {
      return /\bchipotle\b|\bsmoked\s+paprika\b/.test(combined);
    }
    if (/\bcream\s+of\s+tartar\b/.test(lowerRaw)) {
      return /\bcream\s+of\s+tartar\b|\btartar\b/.test(combined);
    }
    if (/\bcream\s+of\s+chicken\s+soup\b/.test(lowerRaw)) {
      return /\bcream\s+of\s+chicken\b|\bsoup\b/.test(combined);
    }
    if (/\bsour\s+cream\b/.test(lowerRaw)) {
      return /\bsour\s+cream\b/.test(combined);
    }
    if (/\b(?:heavy|whipping|total)\s+cream\b|\bhalf-and-half\b/.test(lowerRaw) && !/\bwhipped\s+cream\b/.test(lowerRaw)) {
      const strippedCream = combined
        .replace(/\bsour\s+cream\b/g, ' ')
        .replace(/\bcream\s+of\s+(?:tartar|chicken)\b/g, ' ')
        .replace(/\bwhipped\s+cream\b/g, ' ');
      return /\bcream\b|\bhalf-and-half\b/.test(strippedCream);
    }
    if (/\bbrown\s+sugar\b/.test(lowerRaw)) {
      return /\bbrown\s+sugar\b/.test(combined);
    }
    if (/\braw\s+sugar\b/.test(lowerRaw)) {
      return /\braw\s+sugar\b/.test(combined);
    }
    if (/\bsugar\b/.test(lowerRaw) && !/\b(?:brown|raw)\s+sugar\b/.test(lowerRaw)) {
      const strippedSugar = ctx.hasBrownOrRawSugar
        ? combined.replace(/\b(?:brown|raw)\s+sugar\b/g, ' ')
        : combined;
      return /\bsugar\b/.test(strippedSugar);
    }
    if (/\bcumin\s+seeds?\b/.test(lowerRaw)) {
      return /\bcumin\s+seeds?\b/.test(combined);
    }
    if (/\bcumin\b/.test(lowerRaw) && !/\bcumin\s+seeds?\b/.test(lowerRaw)) {
      const strippedCumin = ctx.hasCuminSeeds
        ? combined.replace(/\bcumin\s+seeds?\b/g, ' ')
        : combined;
      return /\bcumin\b/.test(strippedCumin);
    }
    if (/\bpearl\s+onions?\b/.test(lowerRaw)) {
      return /\bpearl\s+onions?\b/.test(combined);
    }
    if (/\bonions?\b/.test(lowerRaw) && !/\bpearl\s+onions?\b/.test(lowerRaw)) {
      const strippedOnion = ctx.hasPearlOnions
        ? combined.replace(/\bpearl\s+onions?\b/g, ' ')
        : combined;
      if (/\bbell\s+pepper\s+and\b/.test(lowerRaw)) {
        return /\bonions?\b|\bpeppers?\b/.test(strippedOnion);
      }
      return /\bonions?\b/.test(strippedOnion);
    }
    if (/\bbeef\s+(?:stock|broth)\b/.test(lowerRaw)) {
      return /\b(?:beef\s+)?(?:stock|broth)\b/.test(combined);
    }
    if (/\bbeef\s+chuck\b|\bground\s+beef\b/.test(lowerRaw)) {
      const strippedBeef = combined.replace(/\bbeef\s+(?:stock|broth)\b/g, ' ');
      return /\bbeef\b|\bmeats?\b/.test(strippedBeef);
    }
    if (/\bground\s+pork\b/.test(lowerRaw)) {
      return /\bpork\b|\bmeats?\b/.test(combined);
    }
    if (/\bred\s+pepper\s+flakes?\b/.test(lowerRaw)) {
      return /\bred\s+pepper\s+flakes?\b|\bpepper\s+flakes?\b/.test(combined);
    }
    if (/\bbell\s+peppers?\b/.test(lowerRaw) && !/\bonion\b/.test(lowerRaw)) {
      return /\bbell\s+peppers?\b/.test(combined);
    }
    if (/\bserrano\s+(?:pepper|chili)\b/.test(lowerRaw)) {
      return /\bserrano\b|\bdried\s+chilis?\b/.test(combined);
    }
    if (/\bancho\s+chilis?\b/.test(lowerRaw)) {
      return /\bancho\b|\bdried\s+chilis?\b/.test(combined);
    }
    if (/\bjalape[nñ]o\b/.test(lowerRaw)) {
      return /\bjalape[nñ]os?\b/.test(combined);
    }
    if (/\bblack\s+pepper\b|\bsalt\s+and\s+(?:freshly\s+ground\s+black\s+)?pepper\b|^\s*¼\s*tsp\.?\s+pepper\b/.test(lowerRaw)) {
      const strippedPepper = combined
        .replace(/\b(?:red\s+pepper\s+flakes?|bell\s+peppers?|serrano\s+peppers?|jalape[nñ]o\s+peppers?)\b/g, ' ');
      if (/\bsalt\b/.test(lowerRaw)) {
        return /\bsalt\b|\bpepper\b/.test(strippedPepper);
      }
      return /\bpepper\b/.test(strippedPepper);
    }
    if (/\bpotato(?:es)?\b|\bhashbrowns\b/.test(lowerRaw)) {
      return stepStems.has('potato') || stepStems.has('hashbrown');
    }
    if (/\bred\s+wine\b/.test(lowerRaw)) {
      return /\bwine\b/.test(combined);
    }
    if (/\bbreakfast\s+(?:sage\s+)?sausage\b|\bpolish\s+sausage\b/.test(lowerRaw)) {
      return /\bsausage\b/.test(combined);
    }
    if (/\bflour\s+tortillas?\b/.test(lowerRaw)) {
      return /\btortillas?\b/.test(combined);
    }
    if (/\bsun-dried\s+tomatoes\b/.test(lowerRaw)) {
      return /\bsun-dried\s+tomatoes\b|\btomatoes\b/.test(combined);
    }
    if (/\b(?:aromatics|spice\s+sachet)\b.*\bpeppercorns?\b/.test(lowerRaw)) {
      return /\bsachet\b|\bpeppercorns?\b|\bcheesecloth\b/.test(combined);
    }
    if (/\bwedges\s+of\s+oranges\s+or\s+lemons\b/.test(lowerRaw)) {
      return /\boranges?\b|\blemons?\b|\bcitrus\b/.test(combined);
    }
    if (/\bblueberries,\s*raspberries,\s*or\s*sliced\s*bananas\b|\bfresh\s+or\s+frozen\s+fruit\b/.test(lowerRaw)) {
      return /\bfruit\b|\bblueberr|\braspberr|\bbanana/.test(combined);
    }

    // 2. General stem match on extracted ingredient keywords
    if (words.length === 0) return false;
    return words.some((w) => stepStems.has(w));
  };

  return {
    key,
    groupIdx,
    groupName,
    rawLine,
    words,
    isServingOrOptionalTopping,
    isDivided,
    matchesStep,
  };
}

function getAllowedGroupsForStep(
  groups: IngredientGroup[],
  cleanTitle: string,
  cleanBody: string,
): Set<number> {
  const all = new Set(groups.map((_, i) => i));
  if (groups.length <= 1) return all;

  const combined = `${cleanTitle} ${cleanBody}`;
  const groupNamesLower = groups.map((g) => g.name.toLowerCase());

  // 1. Stew vs. Dumplings (Red Wine Beef Stew with Drop Dumplings)
  const stewIdx = groupNamesLower.findIndex((n) => n.includes('stew'));
  const dumplingIdx = groupNamesLower.findIndex((n) => n.includes('dumpling'));
  if (stewIdx !== -1 && dumplingIdx !== -1) {
    const mentionsDumpling = /\b(?:dumplings?|dough|shaggy)\b/.test(combined);
    return mentionsDumpling ? new Set([stewIdx, dumplingIdx]) : new Set([stewIdx]);
  }

  // 2. Marinade vs. Sauce / Gravy (Butter Chicken)
  const marinadeIdx = groupNamesLower.findIndex((n) => n.includes('marinade'));
  const sauceGravyIdx = groupNamesLower.findIndex((n) => n.includes('sauce') || n.includes('gravy'));
  if (marinadeIdx !== -1 && sauceGravyIdx !== -1) {
    if (/\bmarinate\b/.test(cleanTitle) || (/\bmarinate\b/.test(cleanBody) && !/\bsear\b/.test(combined))) {
      return new Set([marinadeIdx]);
    }
    return new Set([sauceGravyIdx]);
  }

  // 3. Chili Base vs. Homemade Chili Sauce (Basic Chili)
  const chiliBaseIdx = groupNamesLower.findIndex((n) => n.includes('chili base'));
  const chiliSauceIdx = groupNamesLower.findIndex((n) => n.includes('chili sauce'));
  if (chiliBaseIdx !== -1 && chiliSauceIdx !== -1) {
    if (/\bmake\s+the\s+chili\s+sauce\b|\btoast\s+the\s+dried\s+chilis\b/.test(combined)) {
      return new Set([chiliSauceIdx]);
    }
    return new Set([chiliBaseIdx]);
  }

  // 4. Filling vs. Cake (Aunt Patty's Coffee Cake)
  const fillingIdx = groupNamesLower.findIndex((n) => n === 'filling');
  const cakeIdx = groupNamesLower.findIndex((n) => n === 'cake');
  if (fillingIdx !== -1 && cakeIdx !== -1) {
    if (/\bfilling\b/.test(combined) && !/\b(?:batter|dry\s+ingredients|alternate\s+adding)\b/.test(combined)) {
      return new Set([fillingIdx]);
    }
    if (/\b(?:dry\s+ingredients|batter|cream\s+(?:the\s+)?(?:softened\s+)?butter)\b/.test(combined)) {
      return new Set([cakeIdx]);
    }
    return all;
  }

  // 5. Filling vs. Sauce vs. Topping (Grandma Jody's Enchiladas)
  const enchFillingIdx = groupNamesLower.findIndex((n) => n.includes('filling'));
  const enchSauceIdx = groupNamesLower.findIndex((n) => n.includes('sauce'));
  const enchToppingIdx = groupNamesLower.findIndex((n) => n.includes('topping'));
  if (enchFillingIdx !== -1 && enchSauceIdx !== -1 && enchToppingIdx !== -1) {
    if (/\bprep\s+filling\b|\bassemble\s+enchiladas\b/.test(cleanTitle)) {
      return new Set([enchFillingIdx]);
    }
    if (/\bmake\s+sauce\b/.test(cleanTitle)) {
      return new Set([enchSauceIdx]);
    }
    if (/\btop\b/.test(cleanTitle)) {
      return new Set([enchToppingIdx]);
    }
  }

  return all;
}

function scaleSubPortionPhrase(phrase: string, scale: ScaleMultiplier): string {
  const prefixMatch = phrase.match(/^(remaining|reserved|all but|another)\s+(.+)$/i);
  if (prefixMatch) {
    const label = prefixMatch[1].charAt(0).toUpperCase() + prefixMatch[1].slice(1).toLowerCase();
    return `${label} ${scaleIngredientLine(prefixMatch[2], scale)}`;
  }
  return scaleIngredientLine(phrase, scale);
}

function extractStepSubPortion(rawLine: string, stepBody: string, scale: ScaleMultiplier): string | undefined {
  const lowerRaw = rawLine.toLowerCase();
  const body = stepBody;

  // Divided oils
  if (/\b(?:canola|neutral|olive)\s+oil\b/.test(lowerRaw) && /\bdivided\b/.test(lowerRaw)) {
    if (/working in two batches and adding 1 tablespoon of oil with each batch/i.test(body)) {
      return scaleIngredientLine('2 tbsp (1 tbsp per batch)', scale);
    }
    const m = body.match(
      /(?<![a-z0-9¼½¾⅓⅔])((?:remaining\s+)?(?:\d+\s*[¼½¾⅓⅔]?|[¼½¾⅓⅔])\s*(?:tablespoons?|tbsp\.?))\s+(?:of\s+)?(?:the\s+)?(?:olive\s+|canola\s+|neutral\s+)?oil\b/i,
    );
    if (m) return scaleSubPortionPhrase(m[1], scale);
    if (/\bremaining\s+tablespoon\s+oil\b/i.test(body)) {
      return scaleSubPortionPhrase('Remaining 1 tbsp', scale);
    }
  }

  // Divided sugar
  if (/\bsugar\b/.test(lowerRaw) && /\bdivided\b/.test(lowerRaw)) {
    const m = body.match(/(?<![a-z0-9¼½¾⅓⅔])((?:remaining\s+)?\d+\s*cups?)\s+sugar\b/i);
    if (m) return scaleSubPortionPhrase(m[1], scale);
  }

  // Divided cream
  if (/\btotal\s+cream\b/.test(lowerRaw) && /\bdivided\b/.test(lowerRaw)) {
    const m = body.match(/(?<![a-z0-9¼½¾⅓⅔])((?:remaining\s+)?\d+\s*cups?)\s+of\s+(?:the\s+)?cream\b/i);
    if (m) return scaleSubPortionPhrase(m[1], scale);
  }

  // Divided beef stock
  if (/\bbeef\s+stock\b/.test(lowerRaw) && /\bdivided\b/.test(lowerRaw)) {
    if (/\ball\s+but\s+3\s+tablespoons\s+of\s+the\s+stock\b/i.test(body)) {
      return scaleSubPortionPhrase('All but 3 tbsp', scale);
    }
    const m = body.match(/\b(reserved\s+\d+\s+tablespoons?)\s+beef\s+stock\b/i);
    if (m) return scaleSubPortionPhrase(m[1], scale);
  }

  // Divided salt
  if (/\bsalt\b/.test(lowerRaw) && /\bdivided\b/.test(lowerRaw)) {
    const m = body.match(/(?<![a-z0-9¼½¾⅓⅔])((?:remaining\s+)?(?:\d+\s*[¼½¾⅓⅔]?|[¼½¾⅓⅔])\s*(?:teaspoons?|tsp\.?))\s+(?:of\s+)?salt\b/i);
    if (m) return scaleSubPortionPhrase(m[1], scale);
    if (/\banother\s+teaspoon\s+of\s+salt\b/i.test(body)) {
      return scaleSubPortionPhrase('1 tsp', scale);
    }
    if (/\bremaining\s+teaspoon\s+of\s+salt\b/i.test(body)) {
      return scaleSubPortionPhrase('Remaining 1 tsp', scale);
    }
  }

  // Divided melted butter (Baked Oatmeal)
  if (/\bmelted\s+unsalted\s+butter\b/.test(lowerRaw) && /\bdivided\b/.test(lowerRaw)) {
    if (/\bhalf\b/i.test(body)) return scaleIngredientLine('1 ½ tbsp (half)', scale);
    if (/\bremaining\b/i.test(body)) return scaleSubPortionPhrase('Remaining 1 ½ tbsp', scale);
  }

  // Divided butter (Pear-Stuffed French Toast)
  if (/\b7\s+tablespoons\s+unsalted\s+butter\b/.test(lowerRaw)) {
    const m = body.match(/(?<![a-z0-9¼½¾⅓⅔])(\d+\s*(?:tablespoons?|tbsp\.?))\s+(?:of\s+the\s+softened\s+)?butter\b/i);
    if (m) return scaleSubPortionPhrase(m[1], scale);
  }

  // Divided Parmesan cheese (Chicken Parmesan)
  if (/\bparmesan\s+cheese\b/.test(lowerRaw) && /\bdivided\b/.test(lowerRaw)) {
    const m = body.match(/(?<![a-z0-9¼½¾⅓⅔])((?:remaining\s+)?[¼½¾]\s*cup)\s+parmesan\b/i);
    if (m) return scaleSubPortionPhrase(m[1], scale);
  }

  // Divided fruit (Baked Oatmeal)
  if (/\bfresh\s+or\s+frozen\s+fruit\b/.test(lowerRaw) && /\bdivided\b/.test(lowerRaw)) {
    if (/\breserve\s+about\s+½\s+cup\s+of\s+fruit\b/i.test(body)) {
      return scaleSubPortionPhrase('All but ½ cup', scale);
    }
    const m = body.match(/(?<![a-z0-9¼½¾⅓⅔])(remaining\s+[¼½¾]\s*cup)\s+of\s+fruit\b/i);
    if (m) return scaleSubPortionPhrase(m[1], scale);
  }

  return undefined;
}

export function getStepIngredientsForRecipe(
  recipe: Pick<RecipeDoc, 'ingredients' | 'instructions'>,
  scale: ScaleMultiplier,
): MatchedStepIngredient[][] {
  const groups = recipe.ingredients;
  const steps = recipe.instructions;
  const multiGroup = groups.length > 1;

  const allRawLines = groups.flatMap((g) => g.items.map((l) => l.toLowerCase()));
  const recipeContext: RecipeMatchContext = {
    hasPearlOnions: allRawLines.some((l) => /\bpearl\s+onions?\b/.test(l)),
    hasRegularOnions: allRawLines.some((l) => /\bonions?\b/.test(l) && !/\bpearl\s+onions?\b/.test(l)),
    hasCuminSeeds: allRawLines.some((l) => /\bcumin\s+seeds?\b/.test(l)),
    hasGroundCumin: allRawLines.some((l) => /\bcumin\b/.test(l) && !/\bcumin\s+seeds?\b/.test(l)),
    hasWhiteSugar: allRawLines.some((l) => /\bsugar\b/.test(l) && !/\b(?:brown|raw)\s+sugar\b/.test(l)),
    hasBrownOrRawSugar: allRawLines.some((l) => /\b(?:brown|raw)\s+sugar\b/.test(l)),
  };

  const profiles: IngredientProfile[] = [];
  groups.forEach((group, gIdx) => {
    group.items.forEach((rawLine, iIdx) => {
      profiles.push(buildIngredientProfile(rawLine, gIdx, group.name, iIdx));
    });
  });

  const consumedKeys = new Set<string>();
  const isRepeatableIngredient = (rawLine: string): boolean => {
    const l = rawLine.toLowerCase();
    return (
      /\bdivided\b/.test(l) ||
      /\b(?:salt|pepper|oil|butter|parmesan|pecorino|cheese|sugar|cream|fruit|blueberries|milk|water|stock|broth|flour|lime\s+juice|jalape[nñ]o|salsa)\b/.test(l)
    );
  };

  return steps.map((step, sIdx) => {
    const isFinalStep = sIdx === steps.length - 1;
    const { cleanTitle, cleanBody, combined } = sanitizeStepForMatching(step.title ?? '', step.body);
    const stepStems = new Set(combined.split(/[^a-z]+/).filter(Boolean).map(stemWord));
    const allowedGroups = getAllowedGroupsForStep(groups, cleanTitle, cleanBody);
    const isServingStep =
      isFinalStep || /\b(?:serve|serving|top|garnish|finish|leftovers)\b/.test(combined);

    const isTransferRecall = (profile: IngredientProfile): boolean => {
      if (!consumedKeys.has(profile.key)) return false;
      const l = profile.rawLine.toLowerCase();
      if (!isRepeatableIngredient(profile.rawLine)) return true;
      if (/\bfor\s+saut[eé]ing\b/.test(l)) return true;
      if (
        !profile.isDivided &&
        /\b(?:cheese|parmesan|pecorino)\b/.test(l) &&
        isServingStep &&
        profiles.some(
          (p) =>
            p.key !== profile.key &&
            p.isServingOrOptionalTopping &&
            /\b(?:cheese|parmesan|pecorino)\b/i.test(p.rawLine),
        )
      ) {
        return true;
      }
      if (/\bflour\b/.test(l) && /\bflour\s+mixture\b/.test(combined) && !/\bdissolve\b/.test(combined)) {
        return true;
      }
      if (/\b(?:oats|milk)\b/.test(l) && /\blayer\s+in\s+pan\b/.test(cleanTitle)) {
        return true;
      }
      return false;
    };

    const matchedForStep: MatchedStepIngredient[] = [];

    for (const profile of profiles) {
      if (!allowedGroups.has(profile.groupIdx)) continue;
      if (profile.isServingOrOptionalTopping && !isServingStep) continue;
      if (isTransferRecall(profile)) continue;

      if (
        /\bkosher\s+salt\s+and\s+freshly\s+ground\s+black\s+pepper,\s+to\s+taste\b/i.test(profile.rawLine) &&
        profiles.some((p) => p.key !== profile.key && /\b1\s+tablespoon\s+kosher\s+salt\b/i.test(p.rawLine))
      ) {
        if (!/\bpepper\b|\bif\s+needed\b|\bto\s+taste\b/.test(combined)) continue;
      }

      if (profile.matchesStep(combined, stepStems, recipeContext)) {
        consumedKeys.add(profile.key);
        const shortGroup = profile.groupName.replace(/^for\s+the\s+/i, '').trim();
        const scaledFull = scaleIngredientLine(profile.rawLine, scale);
        const subQuantityLabel = extractStepSubPortion(profile.rawLine, step.body, scale);

        matchedForStep.push({
          key: profile.key,
          groupName: profile.groupName,
          rawLine: profile.rawLine,
          scaledLine: multiGroup && shortGroup ? `[${shortGroup}] ${scaledFull}` : scaledFull,
          ...(subQuantityLabel ? { subQuantityLabel } : {}),
        });
      }
    }

    return matchedForStep;
  });
}

export function buildIngredientStepMap(
  allStepIngredients: MatchedStepIngredient[][],
  steps?: InstructionStep[],
): Record<string, number[]> {
  const map: Record<string, number[]> = {};
  allStepIngredients.forEach((stepItems, sIdx) => {
    const stepNum = steps?.[sIdx]?.number ?? sIdx + 1;
    for (const item of stepItems) {
      const list = map[item.key] ?? [];
      if (!list.includes(stepNum)) {
        list.push(stepNum);
      }
      map[item.key] = list;
    }
  });
  return map;
}

export function matchStepIngredients(
  stepBody: string,
  groups: IngredientGroup[],
  scale: ScaleMultiplier,
  stepTitle = '',
  allSteps?: InstructionStep[],
  stepIdx?: number,
): MatchedStepIngredient[] {
  if (allSteps && typeof stepIdx === 'number' && stepIdx >= 0 && stepIdx < allSteps.length) {
    const allMatched = getStepIngredientsForRecipe({ ingredients: groups, instructions: allSteps }, scale);
    return allMatched[stepIdx] ?? [];
  }
  const singleStepResult = getStepIngredientsForRecipe(
    { ingredients: groups, instructions: [{ number: 1, title: stepTitle, body: stepBody }] },
    scale,
  );
  return singleStepResult[0] ?? [];
}
