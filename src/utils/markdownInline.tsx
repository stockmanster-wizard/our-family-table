import React, { useState } from 'react';
import { ArrowUpRight, BookOpen } from 'lucide-react';

interface GlossaryEntry {
  term: string;
  definition: string;
}

const GLOSSARY_ENTRIES: Array<{ pattern: RegExp; entry: GlossaryEntry }> = [
  {
    pattern: /\bmise en place\b/i,
    entry: {
      term: 'Mise en Place',
      definition: 'Prepping, chopping, and measuring everything BEFORE you turn on the burner so you aren\'t scrambling mid-recipe.',
    },
  },
  {
    pattern: /\bsemi-hard ball\b/i,
    entry: {
      term: 'Semi-Hard Ball Stage',
      definition: 'About 250°F on a candy thermometer — when you drop a little syrup into cold water, it forms a ball that holds its shape.',
    },
  },
  {
    pattern: /\bshaggy dough\b/i,
    entry: {
      term: 'Shaggy Dough',
      definition: 'Stir just until it forms rough, sticky clumps — stop mixing before it gets smooth or the dumplings will turn out tough.',
    },
  },
  {
    pattern: /\bcut in\b/i,
    entry: {
      term: 'Cut In',
      definition: 'Mash cold chunks of butter into the dry flour with a fork until it looks like crumbly little peas.',
    },
  },
  {
    pattern: /\bcarameliz(?:e|ed|ing)\b/i,
    entry: {
      term: 'Caramelize',
      definition: 'Cook slow until the natural sugars turn deep brown and sweet — don\'t rush it or they\'ll just burn.',
    },
  },
  {
    pattern: /\bdeglaz(?:e|ing)\b/i,
    entry: {
      term: 'Deglaze',
      definition: 'Pour liquid (wine, broth, or water) into a hot pan after browning meat and scrape up all the good browned bits stuck to the bottom.',
    },
  },
  {
    pattern: /\brender(?:ed|ing)?\b/i,
    entry: {
      term: 'Render',
      definition: 'Cook fatty meat like bacon on medium heat so the fat melts out into the pan and the meat gets crispy.',
    },
  },
  {
    pattern: /\bsimmer(?:ing|ed)?\b/i,
    entry: {
      term: 'Simmer',
      definition: 'Just barely bubbling — small lazy bubbles breaking the surface. A hard rolling boil will make stew meat tough.',
    },
  },
  {
    pattern: /\bbroil(?:er|ing|ed)?\b/i,
    entry: {
      term: 'Broil / Broiler',
      definition: 'High heat straight from the top of the oven. Stand there and watch it — bread and cheese go from toasted to burnt in about 60 seconds!',
    },
  },
  {
    pattern: /\bspider\b/i,
    entry: {
      term: 'Spider (Kitchen Skimmer)',
      definition: 'A wide wire-mesh scoop on a long handle for lifting food out of hot oil or boiling water (a slotted spoon works fine too).',
    },
  },
];

const CROSS_RECIPE_LINKS: Array<{ pattern: RegExp; targetKeyword: string }> = [
  { pattern: /\bMeatballs and Tomato Sauce\b/i, targetKeyword: 'Meatballs and Tomato Sauce' },
  { pattern: /\bRed Bliss Mashers\b/i, targetKeyword: 'Red Bliss Mashers' },
  { pattern: /\bmashed potatoes\b/i, targetKeyword: 'Red Bliss Mashers' },
  { pattern: /\bBreakfast Burritos\b/i, targetKeyword: 'Breakfast Burritos' },
  { pattern: /\bDaddy Good Sauce\b/i, targetKeyword: 'Daddy Good Sauce' },
];

function GlossaryChip({ label, entry }: { label: string; entry: GlossaryEntry }) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            setOpen((v) => !v);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
        className="cursor-help border-b border-dotted border-terracotta font-medium text-inherit transition-colors hover:text-terracotta focus:outline-none focus:ring-1 focus:ring-terracotta/60"
      >
        {label}
      </span>

      {open && (
        <span
          role="tooltip"
          className="fixed inset-x-4 bottom-6 z-[110] rounded-xl border border-terracotta/30 bg-paper-card p-3 text-left font-sans text-xs leading-relaxed text-espresso shadow-heirloom-lg dark:border-terracotta/40 dark:bg-charcoal-elevated dark:text-[#FAF3E8] sm:absolute sm:inset-x-auto sm:bottom-full sm:left-1/2 sm:mb-2 sm:w-64 sm:-translate-x-1/2"
        >
          <span className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-terracotta">
            <BookOpen className="h-3 w-3 shrink-0" />
            <span>What This Means</span>
          </span>
          <span className="block font-serif text-sm font-bold text-espresso dark:text-[#FFF8EE]">
            {entry.term}
          </span>
          <span className="mt-1 block text-espresso-muted dark:text-[#D5C9BD]">
            {entry.definition}
          </span>
        </span>
      )}
    </span>
  );
}

function enrichPlainSegment(
  segment: string,
  keyPrefix: string,
  onNavigateRecipe?: (titleKeyword: string) => void,
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let remaining = segment;
  let partIdx = 0;

  while (remaining.length > 0) {
    let bestMatch: {
      index: number;
      length: number;
      text: string;
      kind: 'recipe' | 'glossary';
      targetKeyword?: string;
      glossary?: GlossaryEntry;
    } | null = null;

    if (onNavigateRecipe) {
      for (const link of CROSS_RECIPE_LINKS) {
        const m = remaining.match(link.pattern);
        if (m && m.index !== undefined && (!bestMatch || m.index < bestMatch.index)) {
          bestMatch = {
            index: m.index,
            length: m[0].length,
            text: m[0],
            kind: 'recipe',
            targetKeyword: link.targetKeyword,
          };
        }
      }
    }

    for (const item of GLOSSARY_ENTRIES) {
      const m = remaining.match(item.pattern);
      if (m && m.index !== undefined && (!bestMatch || m.index < bestMatch.index)) {
        bestMatch = {
          index: m.index,
          length: m[0].length,
          text: m[0],
          kind: 'glossary',
          glossary: item.entry,
        };
      }
    }

    if (!bestMatch) {
      nodes.push(<React.Fragment key={`${keyPrefix}-${partIdx}`}>{remaining}</React.Fragment>);
      break;
    }

    if (bestMatch.index > 0) {
      nodes.push(
        <React.Fragment key={`${keyPrefix}-${partIdx++}`}>
          {remaining.slice(0, bestMatch.index)}
        </React.Fragment>,
      );
    }

    if (bestMatch.kind === 'recipe' && bestMatch.targetKeyword && onNavigateRecipe) {
      const kw = bestMatch.targetKeyword;
      nodes.push(
        <button
          key={`${keyPrefix}-${partIdx++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigateRecipe(kw);
          }}
          className="mx-0.5 inline-flex items-center gap-0.5 rounded-full border border-terracotta/30 bg-terracotta-light/80 px-2 py-0.5 font-sans text-[0.85em] font-semibold text-terracotta transition-colors hover:bg-terracotta hover:text-white dark:border-terracotta/40 dark:bg-terracotta/20 dark:text-[#F09A79] dark:hover:bg-terracotta dark:hover:text-white"
        >
          <span>{bestMatch.text}</span>
          <ArrowUpRight className="h-3 w-3 shrink-0" />
        </button>,
      );
    } else if (bestMatch.glossary) {
      nodes.push(
        <GlossaryChip
          key={`${keyPrefix}-${partIdx++}`}
          label={bestMatch.text}
          entry={bestMatch.glossary}
        />,
      );
    }

    remaining = remaining.slice(bestMatch.index + bestMatch.length);
  }

  return nodes;
}

/**
 * Safe inline renderer for **bold**, *italic*, culinary glossary tooltips,
 * and clickable cross-recipe pill links.
 */
export function renderInlineMarkdown(
  text: string,
  onNavigateRecipe?: (titleKeyword: string) => void,
): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-espresso dark:text-[#FFF8EE]">
          {enrichPlainSegment(token.slice(2, -2), `b-${idx}`, onNavigateRecipe)}
        </strong>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={idx} className="italic">
          {enrichPlainSegment(token.slice(1, -1), `i-${idx}`, onNavigateRecipe)}
        </em>
      );
    }
    return (
      <React.Fragment key={idx}>
        {enrichPlainSegment(token, `p-${idx}`, onNavigateRecipe)}
      </React.Fragment>
    );
  });
}
