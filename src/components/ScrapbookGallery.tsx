import { useEffect, useMemo, useState } from 'react';
import { Camera, UtensilsCrossed } from 'lucide-react';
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
    // Pick the shortest column so Card 1..N fill left-to-right on row 1
    // and columns stay balanced using known intrinsic aspect ratios.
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
    { id: 'all', label: `All Photos (${entries.length})` },
    { id: 'dish', label: `The Food (${dishCount})` },
    { id: 'memory', label: `Family & Friends (${memoryCount})` },
  ];

  const activeEntry = activeIdx !== null ? filtered[activeIdx] : null;

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-paper-border bg-paper-card p-6 shadow-heirloom dark:border-charcoal-border dark:bg-charcoal-surface sm:flex-row sm:items-end sm:p-8">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-terracotta-light px-3 py-1 text-xs font-bold uppercase tracking-wider text-terracotta dark:bg-terracotta/25 dark:text-[#F09A79]">
            <Camera className="h-3.5 w-3.5" />
            <span>{overview.scrapbookBadge}</span>
          </div>
          <h1 className="mt-3 font-serif text-3xl font-bold text-espresso dark:text-[#FFF8EE] sm:text-4xl">
            {overview.scrapbookHeading}
          </h1>
          <p className="mt-2 font-editorial text-sm text-espresso-muted dark:text-[#CFC3B8] sm:text-base">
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
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                filter === btn.id
                  ? 'border-terracotta bg-terracotta text-white shadow-sm'
                  : 'border-paper-border bg-paper-warm text-espresso-muted hover:border-terracotta/50 hover:text-espresso dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#CFC3B8]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </section>

      {/* Deterministic Masonry Columns with Pre-Sized Aspect Ratios */}
      <div className="flex items-start gap-6">
        {columns.map((columnItems, colIdx) => (
          <div key={colIdx} className="flex min-w-0 flex-1 flex-col gap-6">
            {columnItems.map(({ entry, originalIdx }) => {
              const imgWidth = entry.width > 0 ? entry.width : DEFAULT_WIDTH;
              const imgHeight = entry.height > 0 ? entry.height : DEFAULT_HEIGHT;

              return (
                <figure
                  key={entry.filename}
                  onClick={() => setActiveIdx(originalIdx)}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-paper-border bg-paper-card shadow-heirloom transition-all hover:-translate-y-0.5 hover:border-terracotta/50 hover:shadow-heirloom-lg dark:border-charcoal-border dark:bg-charcoal-surface"
                >
                  <div className="photo-frame p-3">
                    <img
                      src={entry.url}
                      alt={entry.caption || entry.linkedRecipes[0]?.title || 'Family kitchen photo'}
                      width={imgWidth}
                      height={imgHeight}
                      style={{ aspectRatio: `${imgWidth} / ${imgHeight}` }}
                      loading={originalIdx < 6 ? 'eager' : 'lazy'}
                      decoding="async"
                      className="block h-auto w-full rounded-xl bg-paper-warm/70 object-contain shadow-sm transition-transform duration-300 group-hover:scale-[1.015] dark:bg-charcoal-elevated/70"
                    />
                  </div>

                  {(Boolean(entry.caption) || entry.linkedRecipes.length > 0) && (
                    <figcaption className="space-y-2.5 p-4">
                      {Boolean(entry.caption) && (
                        <p className="font-editorial text-sm italic leading-relaxed text-espresso dark:text-[#EFE6DA]">
                          {entry.caption}
                        </p>
                      )}

                      {entry.linkedRecipes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {entry.linkedRecipes.map((link) => (
                            <button
                              key={link.filename}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenRecipeByFilename(link.filename, link.folder);
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-sage-light px-2.5 py-0.5 text-[11px] font-semibold text-sage transition-colors hover:bg-sage hover:text-white dark:bg-sage/25 dark:text-[#A8C89B]"
                            >
                              <UtensilsCrossed className="h-3 w-3" />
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
