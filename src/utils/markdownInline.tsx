import React, { useState } from 'react';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import {
  getActiveGlossaryEntries,
  setActiveGlossary,
  type GlossaryEntry,
  type GlossaryInputEntry,
} from './glossaryRegistry';

export { setActiveGlossary, type GlossaryInputEntry };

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
        className="cursor-help border-b-[1.5px] border-dotted border-terracotta font-medium text-terracotta transition-colors hover:text-terracotta-hover focus:outline-none focus:ring-1 focus:ring-terracotta/60 dark:border-[#E59B84] dark:text-[#E59B84]"
      >
        {label}
      </span>

      {open && (
        <span
          role="tooltip"
          className="fixed inset-x-4 bottom-6 z-[110] rounded-lg border border-paper-border border-t-[3px] border-t-brass bg-paper-card p-3.5 text-left font-sans text-xs leading-relaxed text-espresso shadow-heirloom-lg dark:border-charcoal-border dark:border-t-brass dark:bg-charcoal-elevated dark:text-[#FAF5ED] sm:absolute sm:inset-x-auto sm:bottom-full sm:left-1/2 sm:mb-2 sm:w-64 sm:-translate-x-1/2"
        >
          <span className="mb-1 flex items-center gap-1.5 font-editorial text-xs italic text-terracotta dark:text-[#E59B84]">
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Kitchen note</span>
          </span>
          <span className="block font-serif text-sm font-semibold text-espresso dark:text-[#FFF8EE]">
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
  const activeGlossaryEntries = getActiveGlossaryEntries();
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

    for (const item of activeGlossaryEntries) {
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
          className="mx-0.5 inline-flex items-center gap-0.5 rounded-full border border-terracotta/25 bg-terracotta-light px-2.5 py-0.5 font-sans text-xs font-semibold text-terracotta transition-colors hover:bg-terracotta hover:text-white dark:border-terracotta/40 dark:bg-terracotta/20 dark:text-[#E59B84] dark:hover:bg-terracotta dark:hover:text-white"
        >
          <span>{bestMatch.text}</span>
          <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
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
