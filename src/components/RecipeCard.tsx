import { useMemo } from 'react';
import { Heart } from 'lucide-react';
import { assetUrl, type RecipeDoc } from '../types/cookbook';
import { extractRecipeEquipment, getRecipeEffortBadge } from '../utils/stepHelper';

interface RecipeCardProps {
  recipe: RecipeDoc;
  onSelect: (recipe: RecipeDoc) => void;
}

function formatEffortTag(tier: 'quick' | 'weeknight' | 'weekend', isOnePan: boolean): string {
  if (tier === 'quick') return 'Quick (≤ 30m)';
  if (tier === 'weekend') return 'Weekend project';
  if (isOnePan) return 'One-pot';
  return 'Weeknight friendly';
}

export function RecipeCard({ recipe, onSelect }: RecipeCardProps) {
  const imgSrc = assetUrl(recipe.primaryAsset);
  const isKidFav = recipe.kidFavorite.length > 0;
  const effort = useMemo(() => getRecipeEffortBadge(recipe), [recipe]);
  const equipmentPreview = useMemo(() => extractRecipeEquipment(recipe).slice(0, 2), [recipe]);

  const effortText = formatEffortTag(effort.tier, effort.isOnePan);
  const categoryLine = `${recipe.category} · ${effortText}`;
  const excerpt = recipe.quote || recipe.story || '';

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(recipe);
    }
  };

  if (imgSrc) {
    /* Card Type A: Photo Recipe Card (Clean Framed Print, Aspect-Preserving) */
    return (
      <article
        onClick={() => onSelect(recipe)}
        role="button"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-lg border border-paper-border bg-paper-card transition-colors duration-150 hover:border-terracotta focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:hover:border-brass"
      >
        <div className="relative border-b border-paper-border bg-paper-warm/80 p-2.5 dark:border-charcoal-border dark:bg-charcoal-elevated/60">
          <img
            src={imgSrc}
            alt={recipe.title}
            loading="lazy"
            decoding="async"
            className="mx-auto max-h-56 w-auto max-w-full rounded-[3px] object-contain"
          />
          {isKidFav && (
            <span
              title={`Kid favorite: ${recipe.kidFavorite.join(', ')}`}
              className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-terracotta px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm"
            >
              <Heart className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>Kid fav</span>
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <div className="font-editorial text-[13px] italic text-terracotta dark:text-[#E59B84]">
            {categoryLine}
          </div>

          <h3 className="mt-1 font-serif text-xl font-semibold leading-snug text-espresso transition-colors group-hover:text-terracotta dark:text-[#FAF5ED] dark:group-hover:text-[#E59B84]">
            {recipe.title}
          </h3>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium tabular-nums text-espresso-muted dark:text-[#BFB3A8]">
            <span>{effort.totalLabel} total</span>
            {recipe.yieldText && (
              <>
                <span aria-hidden="true">·</span>
                <span>{recipe.yieldText}</span>
              </>
            )}
          </div>

          {excerpt && (
            <p className="mt-2.5 line-clamp-3 font-editorial text-sm leading-relaxed text-espresso-muted dark:text-[#CFC3B8]">
              {excerpt}
            </p>
          )}

          {recipe.source && (
            <p className="mt-auto pt-3 text-xs text-espresso-soft dark:text-[#A5988C]">
              From {recipe.source}
            </p>
          )}
        </div>
      </article>
    );
  }

  /* Card Type B: Text-Only Ruled 4x6 Kitchen Index Card */
  return (
    <article
      onClick={() => onSelect(recipe)}
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="ruled-index-card group flex h-full cursor-pointer flex-col rounded-md border border-paper-border border-t-[3px] border-t-terracotta p-5 transition-colors duration-150 hover:border-terracotta focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta dark:border-charcoal-border dark:border-t-terracotta dark:hover:border-brass"
    >
      <div className="mb-2.5 flex items-baseline justify-between gap-2 border-b border-terracotta/25 pb-2 dark:border-brass/25">
        <span className="font-editorial text-[13px] italic text-terracotta dark:text-[#E59B84]">
          {categoryLine}
        </span>
        <span className="shrink-0 text-xs font-medium tabular-nums text-espresso-muted dark:text-[#BFB3A8]">
          {effort.totalLabel}
        </span>
      </div>

      <h3 className="font-serif text-[21px] font-semibold leading-snug text-espresso transition-colors group-hover:text-terracotta dark:text-[#FAF5ED] dark:group-hover:text-[#E59B84]">
        {recipe.title}
      </h3>

      {recipe.quote ? (
        <p className="mt-3 font-editorial text-[15px] italic leading-relaxed text-espresso dark:text-[#EFE6DA]">
          &ldquo;{recipe.quote}&rdquo;
        </p>
      ) : recipe.story ? (
        <p className="mt-3 line-clamp-4 font-editorial text-sm leading-relaxed text-espresso-muted dark:text-[#D5C9BD]">
          {recipe.story}
        </p>
      ) : null}

      {isKidFav && (
        <div className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-terracotta dark:text-[#E59B84]">
          <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>Kid favorite ({recipe.kidFavorite.join(', ')})</span>
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-4 text-xs font-medium tabular-nums text-espresso-muted dark:text-[#BFB3A8]">
        {equipmentPreview.length > 0 && <span>{equipmentPreview.join(', ')}</span>}
        {equipmentPreview.length > 0 && recipe.yieldText && <span aria-hidden="true">·</span>}
        {recipe.yieldText && <span>{recipe.yieldText}</span>}
        {!equipmentPreview.length && !recipe.yieldText && recipe.source && (
          <span>From {recipe.source}</span>
        )}
      </div>
    </article>
  );
}
