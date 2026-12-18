export interface GlossaryEntry {
  term: string;
  definition: string;
}

export interface GlossaryInputEntry {
  term: string;
  matchers: string[];
  definition: string;
}

export interface CompiledGlossaryEntry {
  pattern: RegExp;
  entry: GlossaryEntry;
}

const DEFAULT_GLOSSARY_ENTRIES: CompiledGlossaryEntry[] = [
  {
    pattern: /\bmise en place\b/i,
    entry: {
      term: 'Mise en Place',
      definition:
        "Prepping, chopping, and measuring everything BEFORE you turn on the burner so you aren't scrambling mid-recipe.",
    },
  },
  {
    pattern: /\bsemi-hard ball\b/i,
    entry: {
      term: 'Semi-Hard Ball Stage',
      definition:
        'About 250°F on a candy thermometer — when you drop a little syrup into cold water, it forms a ball that holds its shape.',
    },
  },
  {
    pattern: /\bshaggy dough\b/i,
    entry: {
      term: 'Shaggy Dough',
      definition:
        'Stir just until it forms rough, sticky clumps — stop mixing before it gets smooth or the dumplings will turn out tough.',
    },
  },
  {
    pattern: /\bcut in\b/i,
    entry: {
      term: 'Cut In',
      definition:
        'Mash cold chunks of butter into the dry flour with a fork until it looks like crumbly little peas.',
    },
  },
  {
    pattern: /\bcarameliz(?:e|ed|ing)\b/i,
    entry: {
      term: 'Caramelize',
      definition:
        "Cook slow until the natural sugars turn deep brown and sweet — don't rush it or they'll just burn.",
    },
  },
  {
    pattern: /\bdeglaz(?:e|ing)\b/i,
    entry: {
      term: 'Deglaze',
      definition:
        'Pour liquid (wine, broth, or water) into a hot pan after browning meat and scrape up all the good browned bits stuck to the bottom.',
    },
  },
  {
    pattern: /\brender(?:ed|ing)?\b/i,
    entry: {
      term: 'Render',
      definition:
        'Cook fatty meat like bacon on medium heat so the fat melts out into the pan and the meat gets crispy.',
    },
  },
  {
    pattern: /\bsimmer(?:ing|ed)?\b/i,
    entry: {
      term: 'Simmer',
      definition:
        'Just barely bubbling — small lazy bubbles breaking the surface. A hard rolling boil will make stew meat tough.',
    },
  },
  {
    pattern: /\bbroil(?:er|ing|ed)?\b/i,
    entry: {
      term: 'Broil / Broiler',
      definition:
        'High heat straight from the top of the oven. Stand there and watch it — bread and cheese go from toasted to burnt in about 60 seconds!',
    },
  },
  {
    pattern: /\bspider\b/i,
    entry: {
      term: 'Spider (Kitchen Skimmer)',
      definition:
        'A wide wire-mesh scoop on a long handle for lifting food out of hot oil or boiling water (a slotted spoon works fine too).',
    },
  },
];

let activeGlossaryEntries: CompiledGlossaryEntry[] = DEFAULT_GLOSSARY_ENTRIES;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildMatcherFragment(rawMatcher: string): string {
  const m = rawMatcher.trim();
  const escaped = escapeRegex(m);
  if (/^[a-z]+ze$/i.test(m)) {
    return `${escaped.slice(0, -1)}(?:e|ed|ing)`;
  }
  if (/^(simmer|render|broil)$/i.test(m)) {
    return `${escaped}(?:er|ed|ing)?`;
  }
  return escaped;
}

export function setActiveGlossary(entries: GlossaryInputEntry[]): void {
  if (!Array.isArray(entries) || entries.length === 0) {
    activeGlossaryEntries = DEFAULT_GLOSSARY_ENTRIES;
    return;
  }

  const compiled: CompiledGlossaryEntry[] = [];
  for (const item of entries) {
    const rawMatchers = (item.matchers?.length ? item.matchers : [item.term])
      .map((m) => m.trim())
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);
    if (rawMatchers.length === 0) continue;

    const alternation = rawMatchers.map(buildMatcherFragment).join('|');
    compiled.push({
      pattern: new RegExp(`\\b(?:${alternation})\\b`, 'i'),
      entry: { term: item.term, definition: item.definition },
    });
  }

  activeGlossaryEntries = compiled.length > 0 ? compiled : DEFAULT_GLOSSARY_ENTRIES;
}

export function getActiveGlossaryEntries(): CompiledGlossaryEntry[] {
  return activeGlossaryEntries;
}
