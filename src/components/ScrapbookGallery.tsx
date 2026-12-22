import { useEffect, useMemo, useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import type { CookbookOverview, ScrapbookEntry } from '../types/cookbook';
import { ScrapbookLightbox } from './ScrapbookLightbox';

interface ScrapbookGalleryProps {
  overview: CookbookOverview;
  entries: ScrapbookEntry[];
  onOpenRecipeByFilename: (filename: string, folder: 'Recipes' | 'Tips') => void;
}

type FilterMode = 'all' | 'dish' | 'memory';

interface PositionedEntry {
  entry: ScrapbookEntry;
  originalIdx: number;
}

const DEFAULT_WIDTH = 1274;
const DEFAULT_HEIGHT = 1698;

function getColumnCount(): number {
  if (typeof window === 'undefined') return 3;
  if (window.matchMedia('(min-width: 1024px)').matches) return 3;
  if (window.matchMedia('(min-width: 640px)').matches) return 2;
  return 1;
}

function useColumnCount(): number {
  const [columnCount, setColumnCount] = useState<number>(getColumnCount);

  useEffect(() => {
    const lgQuery = window.matchMedia('(min-width: 1024px)');
    const smQuery = window.matchMedia('(min-width: 640px)');
    const update = () => setColumnCount(getColumnCount());

    update();
    lgQuery.addEventListener('change', update);
    smQuery.addEventListener('change', update);
    return () => {
      lgQuery.removeEventListener('change', update);
      smQuery.removeEventListener('change', update);
    };
  }, []);

  return columnCount;
}

function distributeToColumns(
  items: ScrapbookEntry[],
  columnCount: number,
): PositionedEntry[][] {
  const columns: PositionedEntry[][] = Array.from({ length: columnCount }, () => []);
  const columnHeights = new Array<number>(columnCount).fill(0);

  items.forEach((entry, originalIdx) => {
    let targetCol = 0;
    for (let c = 1; c < columnCount; c += 1) {
      if (columnHeights[c] < columnHeights[targetCol]) {
        targetCol = c;
      }
    }

    const w = entry.width > 0 ? entry.width : DEFAULT_WIDTH;
    const h = entry.height > 0 ? entry.height : DEFAULT_HEIGHT;
    const aspectHeight = h / w;
    const captionWeight = entry.caption ? Math.min(0.45, 0.14 + entry.caption.length / 260) : 0;
    const linksWeight = entry.linkedRecipes.length > 0 ? 0.14 : 0;

    columns[targetCol].push({ entry, originalIdx });
    columnHeights[targetCol] += aspectHeight + captionWeight + linksWeight + 0.12;
  });

  return columns;
}

export function ScrapbookGallery({
  overview,
  entries,
  onOpenRecipeByFilename,
}: ScrapbookGalleryProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const columnCount = useColumnCount();

  const filtered = useMemo(() => {
    if (filter === 'all') return entries;
    return entries.filter((item) => item.kind === filter);
  }, [entries, filter]);

  const columns = useMemo(
    () => distributeToColumns(filtered, columnCount),
    [filtered, columnCount],
  );

  const dishCount = useMemo(() => entries.filter((e) => e.kind === 'dish').length, [entries]);
  const memoryCount = useMemo(() => entries.filter((e) => e.kind === 'memory').length, [entries]);

  const filterButtons: Array<{ id: FilterMode; label: string }> = [
    { id: 'all', label: `All photos (${entries.length})` },
    { id: 'dish', label: `The food (${dishCount})` },
    { id: 'memory', label: `Family & friends (${memoryCount})` },
  ];

  const activeEntry = activeIdx !== null ? filtered[activeIdx] : null;

  return (
    <div className="space-y-7 pb-12">
      {/* Open-Parchment Editorial Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-paper-border pb-6 dark:border-charcoal-border sm:flex-row sm:items-end">
        <div>
          <p className="font-editorial text-sm italic text-terracotta dark:text-[#E59B84] sm:text-[15px]">
            {overview.scrapbookBadge}
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-espresso dark:text-[#FFF8EE] sm:text-4xl">
            {overview.scrapbookHeading}
          </h1>
          <p className="mt-2 max-w-xl font-editorial text-sm text-espresso-muted dark:text-[#CFC3B8] sm:text-base">
            {overview.scrapbookDescription}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => {
                setFilter(btn.id);
                setActiveIdx(null);
              }}
              aria-pressed={filter === btn.id}
              className={`min-h-[40px] rounded-full border px-4 text-xs font-semibold tabular-nums transition-colors sm:text-sm ${
                filter === btn.id
                  ? 'border-terracotta bg-terracotta text-white'
                  : 'border-paper-border bg-paper-card text-espresso-muted hover:border-terracotta hover:text-espresso dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#CFC3B8] dark:hover:border-brass dark:hover:text-[#FAF5ED]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </section>

      {/* Deterministic Masonry Columns with Physical Print Mats */}
      <div className="flex items-start gap-5">
        {columns.map((columnItems, colIdx) => (
          <div key={colIdx} className="flex min-w-0 flex-1 flex-col gap-5">
            {columnItems.map(({ entry, originalIdx }) => {
              const imgWidth = entry.width > 0 ? entry.width : DEFAULT_WIDTH;
              const imgHeight = entry.height > 0 ? entry.height : DEFAULT_HEIGHT;

              return (
                <figure
                  key={entry.filename}
                  onClick={() => setActiveIdx(originalIdx)}
                  className="print-photo-mat group cursor-pointer transition-colors hover:border-terracotta dark:hover:border-brass"
                >
                  <img
                    src={entry.url}
                    alt={entry.caption || entry.linkedRecipes[0]?.title || 'Family kitchen photo'}
                    width={imgWidth}
                    height={imgHeight}
                    style={{ aspectRatio: `${imgWidth} / ${imgHeight}` }}
                    loading={originalIdx < 6 ? 'eager' : 'lazy'}
                    decoding="async"
                    className="block h-auto w-full rounded-[2px] bg-paper-warm/70 object-contain dark:bg-charcoal-elevated/70"
                  />

                  {(Boolean(entry.caption) || entry.linkedRecipes.length > 0) && (
                    <figcaption className="space-y-2.5 px-1 pt-3 pb-1">
                      {Boolean(entry.caption) && (
                        <p className="font-editorial text-sm italic leading-relaxed text-espresso dark:text-[#EFE6DA]">
                          {entry.caption}
                        </p>
                      )}

                      {entry.linkedRecipes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {entry.linkedRecipes.map((link) => (
                            <button
                              key={link.filename}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenRecipeByFilename(link.filename, link.folder);
                              }}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-sage-light px-3 py-1 text-xs font-semibold text-sage transition-colors hover:bg-sage hover:text-white dark:bg-sage/25 dark:text-[#A8C89B]"
                            >
                              <UtensilsCrossed className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{link.title}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </figcaption>
                  )}
                </figure>
              );
            })}
          </div>
        ))}
      </div>

      {activeEntry && activeIdx !== null && (
        <ScrapbookLightbox
          entry={activeEntry}
          onClose={() => setActiveIdx(null)}
          onPrev={() => setActiveIdx((activeIdx - 1 + filtered.length) % filtered.length)}
          onNext={() => setActiveIdx((activeIdx + 1) % filtered.length)}
          onOpenRecipe={onOpenRecipeByFilename}
        />
      )}
    </div>
  );
}
