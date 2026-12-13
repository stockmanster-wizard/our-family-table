import type { ScaleMultiplier } from '../types/cookbook';

const UNICODE_FRACTIONS: Record<string, number> = {
  '¼': 0.25,
  '½': 0.5,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875,
  '⅕': 0.2,
  '⅖': 0.4,
  '⅗': 0.6,
  '⅘': 0.8,
  '⅙': 1 / 6,
  '⅚': 5 / 6,
};

const FRACTION_TABLE: Array<[number, string]> = [
  [1 / 8, '⅛'],
  [1 / 6, '⅙'],
  [1 / 5, '⅕'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [3 / 8, '⅜'],
  [2 / 5, '⅖'],
  [1 / 2, '½'],
  [3 / 5, '⅗'],
  [5 / 8, '⅝'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [4 / 5, '⅘'],
  [5 / 6, '⅚'],
  [7 / 8, '⅞'],
];

function parseNumericToken(token: string): number | null {
  const cleaned = token.trim();
  if (!cleaned) return null;

  const mixedUnicode = cleaned.match(/^(\d+)\s*([¼½¾⅓⅔⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚])$/);
  if (mixedUnicode) {
    return parseInt(mixedUnicode[1], 10) + UNICODE_FRACTIONS[mixedUnicode[2]];
  }
  if (cleaned in UNICODE_FRACTIONS) {
    return UNICODE_FRACTIONS[cleaned];
  }
  const mixedAscii = cleaned.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedAscii) {
    const denom = parseInt(mixedAscii[3], 10);
    return denom === 0 ? null : parseInt(mixedAscii[1], 10) + parseInt(mixedAscii[2], 10) / denom;
  }
  const simpleAscii = cleaned.match(/^(\d+)\/(\d+)$/);
  if (simpleAscii) {
    const denom = parseInt(simpleAscii[2], 10);
    return denom === 0 ? null : parseInt(simpleAscii[1], 10) / denom;
  }
  if (/^\d+(?:\.\d+)?$/.test(cleaned)) {
    return parseFloat(cleaned);
  }
  return null;
}

export function formatCulinaryNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';

  const whole = Math.floor(value + 1e-6);
  const remainder = value - whole;

  if (remainder < 0.02) return String(whole);
  if (remainder > 0.98) return String(whole + 1);

  let bestGlyph: string | null = null;
  let bestDiff = 0.02;
  for (const [fracVal, glyph] of FRACTION_TABLE) {
    const diff = Math.abs(remainder - fracVal);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestGlyph = glyph;
    }
  }
  if (bestGlyph) {
    return whole > 0 ? `${whole} ${bestGlyph}` : bestGlyph;
  }
  return Number(value.toFixed(2)).toString();
}

const UNICODE_FRAC_CHARS = '¼½¾⅓⅔⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚';
const SINGLE_NUM =
  `(?:\\d+\\s+[${UNICODE_FRAC_CHARS}]|\\d+[${UNICODE_FRAC_CHARS}]|\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|[${UNICODE_FRAC_CHARS}]|\\d+(?:\\.\\d+)?)`;

const LEADING_MODIFIER_REGEX = /^(?:~\s*|about\s+|approx\.?\s+|heaping\s+|generous\s+|scant\s+)/i;

const LEADING_QUANTITY_REGEX = new RegExp(
  `^(${SINGLE_NUM})(?:(\\s*[-–]\\s*|\\s+to\\s+)(${SINGLE_NUM}))?`,
  'i',
);

const NON_SCALABLE_SUFFIX =
  /^\s*(?:°|degrees?\b|-?inch(?:es)?\b|in\b|x\d|×\d|minute|min\b|hour|hr\b|sec\b|%|F\b|C\b)/i;

const CONTAINER_SIZE_UNIT =
  /^(?:-oz\b|-ounces?\b|\s*oz\.?(?:\s|$)|\s*ounces?\b|\s*ml\.?(?:\s|$)|\s*g\b|\s*lbs?\.?(?:\s|$))/i;

const CONTAINER_NOUN_AFTER_UNIT =
  /^(?:-oz\b|-ounces?\b|\s*oz\.?|\s*ounces?\b|\s*ml\.?|\s*g\b|\s*lbs?\.?)\s+(?:bottles?|cans?|packages?|pkgs?\.?|jars?|box(?:es)?|bags?|tins?|cartons?|containers?|pouch(?:es)?)\b/i;

const CULINARY_UNIT_REGEX =
  /^(\s*)(sticks?|tablespoons?|tbsp\.?|T\.|teaspoons?|tsp\.?|cups?|ounces?|oz\.?|grams?|g|pounds?|lbs?\.?|pints?|quarts?)(?=\b|[\s),.;:]|$)/i;

function adjustUnitPlural(unit: string, value: number): string {
  const lower = unit.toLowerCase();
  const singularMap: Record<string, string> = {
    cups: 'cup',
    sticks: 'stick',
    tablespoons: 'tablespoon',
    teaspoons: 'teaspoon',
    ounces: 'ounce',
    pounds: 'pound',
    pints: 'pint',
    quarts: 'quart',
  };
  const pluralMap: Record<string, string> = {
    cup: 'cups',
    stick: 'sticks',
    tablespoon: 'tablespoons',
    teaspoon: 'teaspoons',
    ounce: 'ounces',
    pound: 'pounds',
    pint: 'pints',
    quart: 'quarts',
  };
  if (value <= 1 + 1e-6 && lower in singularMap) {
    return unit[0] === unit[0].toUpperCase()
      ? singularMap[lower][0].toUpperCase() + singularMap[lower].slice(1)
      : singularMap[lower];
  }
  if (value > 1 + 1e-6 && lower in pluralMap) {
    return unit[0] === unit[0].toUpperCase()
      ? pluralMap[lower][0].toUpperCase() + pluralMap[lower].slice(1)
      : pluralMap[lower];
  }
  return unit;
}

function formatScaledValueWithUnit(
  value: number,
  ws: string,
  unit: string,
): string | null {
  const lowerUnit = unit.toLowerCase().replace(/\.$/, '');
  const isTsp = lowerUnit === 'tsp' || lowerUnit === 'teaspoon' || lowerUnit === 'teaspoons';
  const isCup = lowerUnit === 'cup' || lowerUnit === 'cups';

  if (isTsp) {
    // Values below ⅛ tsp (e.g. 0.0625 tsp) become a pinch; ⅛ tsp (0.125) stays ⅛ tsp
    if (value < 0.11) {
      return 'a pinch (1/16 tsp)';
    }
    if (Math.abs(value - 0.375) < 0.015) {
      return `⅜${ws}${adjustUnitPlural(unit, value)} (¼ + ⅛ tsp)`;
    }
  }

  if (isCup) {
    if (Math.abs(value - 0.125) < 0.012) return '2 tbsp (⅛ cup)';
    if (Math.abs(value - 1 / 6) < 0.012) return '2 tbsp + 2 tsp (⅙ cup)';
    if (Math.abs(value - 0.375) < 0.012) return '¼ cup + 2 tbsp (⅜ cup)';
    if (Math.abs(value - 0.875) < 0.012) return '¾ cup + 2 tbsp (⅞ cup)';
  }

  return `${formatCulinaryNumber(value)}${ws}${adjustUnitPlural(unit, value)}`;
}

function scaleLeadingQuantity(
  segment: string,
  scale: ScaleMultiplier,
  requireCulinaryUnit = false,
): { replaced: string; consumed: number } {
  const match = segment.match(LEADING_QUANTITY_REGEX);
  if (!match) return { replaced: '', consumed: 0 };

  const [fullMatch, first, sep, second] = match;
  const afterFirst = segment.slice(first.length);

  if (NON_SCALABLE_SUFFIX.test(afterFirst)) {
    return { replaced: '', consumed: 0 };
  }

  const v1 = parseNumericToken(first);
  if (v1 === null) return { replaced: '', consumed: 0 };

  if (sep && second) {
    const afterFull = segment.slice(fullMatch.length);
    const isDashSeparator = /[-–]/.test(sep);
    const isContainerSizeSecond =
      isDashSeparator &&
      CONTAINER_SIZE_UNIT.test(afterFull) &&
      (/\s/.test(sep) || /^-(?:oz|ounce)/i.test(afterFull) || CONTAINER_NOUN_AFTER_UNIT.test(afterFull));

    if (!isContainerSizeSecond && !NON_SCALABLE_SUFFIX.test(afterFull)) {
      const v2 = parseNumericToken(second);
      if (v2 !== null) {
        const unitMatch = afterFull.match(CULINARY_UNIT_REGEX);
        if (requireCulinaryUnit && !unitMatch) return { replaced: '', consumed: 0 };
        if (unitMatch) {
          const [, ws, unit] = unitMatch;
          const adjUnit = adjustUnitPlural(unit, v2 * scale);
          return {
            replaced: `${formatCulinaryNumber(v1 * scale)}${sep}${formatCulinaryNumber(v2 * scale)}${ws}${adjUnit}`,
            consumed: fullMatch.length + unitMatch[0].length,
          };
        }
        return {
          replaced: `${formatCulinaryNumber(v1 * scale)}${sep}${formatCulinaryNumber(v2 * scale)}`,
          consumed: fullMatch.length,
        };
      }
    }
  }

  const unitMatch = afterFirst.match(CULINARY_UNIT_REGEX);
  if (requireCulinaryUnit) {
    if (!unitMatch) return { replaced: '', consumed: 0 };
    if (CONTAINER_NOUN_AFTER_UNIT.test(afterFirst)) return { replaced: '', consumed: 0 };
  }

  if (unitMatch && !CONTAINER_NOUN_AFTER_UNIT.test(afterFirst)) {
    const [, ws, unit] = unitMatch;
    const formatted = formatScaledValueWithUnit(v1 * scale, ws, unit);
    if (formatted) {
      return {
        replaced: formatted,
        consumed: first.length + unitMatch[0].length,
      };
    }
  }

  return {
    replaced: formatCulinaryNumber(v1 * scale),
    consumed: first.length,
  };
}

function scaleUnitClauseText(text: string, scale: ScaleMultiplier): string {
  let out = '';
  let pos = 0;

  while (pos < text.length) {
    const slice = text.slice(pos);
    const prevCh = pos > 0 ? text[pos - 1] : '';

    // Allow optional leading ~ before a unit-qualified number inside clauses
    if (!/[a-zA-Z0-9]/.test(prevCh)) {
      const modMatch = slice.match(/^(?:~\s*|about\s+)/i);
      const afterMod = modMatch ? slice.slice(modMatch[0].length) : slice;
      const attempt = scaleLeadingQuantity(afterMod, scale, true);
      if (attempt.consumed > 0) {
        out += (modMatch ? modMatch[0] : '') + attempt.replaced;
        pos += (modMatch ? modMatch[0].length : 0) + attempt.consumed;
        continue;
      }
    }

    out += text[pos];
    pos += 1;
  }

  return out;
}

export function scaleIngredientLine(line: string, scale: ScaleMultiplier): string {
  if (scale === 1) return line;

  const leadWs = line.match(/^\s*/)?.[0] ?? '';
  let result = leadWs;
  let pos = leadWs.length;

  // 1. Optional leading modifier (~, about, approx., heaping, generous, scant)
  const modMatch = line.slice(pos).match(LEADING_MODIFIER_REGEX);
  if (modMatch) {
    const afterMod = line.slice(pos + modMatch[0].length);
    const leadAfterMod = scaleLeadingQuantity(afterMod, scale, false);
    if (leadAfterMod.consumed > 0) {
      result += modMatch[0] + leadAfterMod.replaced;
      pos += modMatch[0].length + leadAfterMod.consumed;
    }
  }

  // 2. Direct leading quantity if not already scaled
  if (pos === leadWs.length) {
    const lead = scaleLeadingQuantity(line.slice(pos), scale, false);
    if (lead.consumed > 0) {
      result += lead.replaced;
      pos += lead.consumed;
    }
  }

  // 3. Colon-prefixed list (e.g. "Aromatics (...): 1 tbsp peppercorns, 4 whole cloves, 3 bay leaves")
  if (pos === leadWs.length) {
    const colonIdx = line.indexOf(': ');
    if (colonIdx > 0 && !line.slice(0, colonIdx).includes('*')) {
      const prefix = line.slice(0, colonIdx + 2);
      const listPart = line.slice(colonIdx + 2);
      const scaledItems = listPart.split(/,\s*/).map((part) => {
        const itemScaled = scaleLeadingQuantity(part, scale, false);
        return itemScaled.consumed > 0
          ? itemScaled.replaced + part.slice(itemScaled.consumed)
          : part;
      });
      return prefix + scaledItems.join(', ');
    }
  }

  // 4. Walk remaining text: scale parenthetical unit equivalents, "or <qty unit>", and "plus <qty>"
  while (pos < line.length) {
    const ch = line[pos];

    // Parenthetical equivalents & divided clauses: "(1 stick)", "(700g)", "(or ½ tsp ...)", "(divided: 2 cups + 3 cups)"
    if (ch === '(') {
      const closeIdx = line.indexOf(')', pos + 1);
      if (closeIdx !== -1) {
        const inner = line.slice(pos + 1, closeIdx);
        result += `(${scaleUnitClauseText(inner, scale)})`;
        pos = closeIdx + 1;
        continue;
      }
    }

    if (pos === 0 || !/[a-zA-Z]/.test(line[pos - 1])) {
      const plusOrMatch = line.slice(pos).match(/^(?:plus|or)\s+/i);
      if (plusOrMatch) {
        const kw = plusOrMatch[0];
        const isOr = /^or\s+/i.test(kw);
        const afterKw = line.slice(pos + kw.length);
        const scaled = scaleLeadingQuantity(afterKw, scale, isOr);
        if (scaled.consumed > 0) {
          result += kw + scaled.replaced;
          pos += kw.length + scaled.consumed;
          continue;
        }
      }
    }

    result += ch;
    pos += 1;
  }

  return result;
}

export function scaleYieldText(yieldText: string, scale: ScaleMultiplier): string {
  if (!yieldText || scale === 1) return yieldText;

  let changed = false;
  let out = '';
  let pos = 0;

  while (pos < yieldText.length) {
    const prev = pos > 0 ? yieldText[pos - 1] : '';
    if (!/[a-zA-Z0-9.]/.test(prev)) {
      const attempt = scaleLeadingQuantity(yieldText.slice(pos), scale, false);
      if (attempt.consumed > 0) {
        out += attempt.replaced;
        pos += attempt.consumed;
        changed = true;
        continue;
      }
    }
    out += yieldText[pos];
    pos += 1;
  }

  return changed ? `${out} (${scale}x)` : `${yieldText} (${scale}x)`;
}
