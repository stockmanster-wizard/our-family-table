import { useMemo } from 'react';
import { Clock, Heart, Users, Wrench } from 'lucide-react';
import { assetUrl, type RecipeDoc } from '../types/cookbook';
import { extractRecipeEquipment, getRecipeEffortBadge } from '../utils/stepHelper';

interface RecipeCardProps {
  recipe: RecipeDoc;
  onSelect: (recipe: RecipeDoc) => void;
}

export function RecipeCard({ recipe, onSelect }: RecipeCardProps) {
  const imgSrc = assetUrl(recipe.primaryAsset);
  const isKidFav = recipe.kidFavorite.length > 0;
  const effort = useMemo(() => getRecipeEffortBadge(recipe), [recipe]);
  const equipmentPreview = useMemo(() => extractRecipeEquipment(recipe).slice(0, 2), [recipe]);

  const storyPreview = imgSrc
    ? recipe.story || recipe.quote || ''
    : recipe.story || '';

  const effortTone =
    effort.tier === 'quick'
      ? 'bg-sage-light text-sage dark:bg-sage/25 dark:text-[#A8C89B]'
      : effort.tier === 'weekend'
        ? 'bg-terracotta-light text-terracotta dark:bg-terracotta/20 dark:text-[#F09A79]'
        : 'bg-paper-warm text-espresso-muted dark:bg-charcoal-elevated dark:text-[#D5C9BD]';

  return (
    <article
      onClick={() => onSelect(recipe)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(recipe);
        }
      }}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-paper-border bg-paper-card shadow-heirloom transition-all duration-200 hover:-translate-y-1 hover:border-terracotta/45 hover:shadow-heirloom-lg focus:outline-none focus:ring-2 focus:ring-terracotta dark:border-charcoal-border dark:bg-charcoal-surface"
    >
      {imgSrc ? (
        /* Aspect-Preserving Archival Photo Frame (Never Cropped) */
        <div className="photo-frame relative flex h-60 w-full items-center justify-center border-b border-paper-border/80 p-3 dark:border-charcoal-border">
          <img
            src={imgSrc}
            alt={recipe.title}
            loading="lazy"
            className="max-h-full max-w-full rounded-lg object-contain shadow-sm transition-transform duration-300 group-hover:scale-[1.03]"
          />

          <span className="absolute left-3 top-3 rounded-full border border-paper-border/80 bg-paper/90 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-espresso backdrop-blur-sm dark:border-charcoal-border dark:bg-charcoal/90 dark:text-[#F5EFE6]">
            {recipe.category}
          </span>

          {isKidFav && (
            <span
              title={`Kid Favorite: ${recipe.kidFavorite.join(', ')}`}
              className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-terracotta/95 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm"
            >
              <Heart className="h-3 w-3 fill-current" />
              <span>Kid Fav</span>
            </span>
          )}
        </div>
      ) : (
        <div className="h-1.5 w-full bg-gradient-to-r from-terracotta/75 via-terracotta/35 to-sage/45" />
      )}

      {/* Editorial Body */}
      <div className="flex flex-1 flex-col p-5">
        {!imgSrc && (
          <div className="mb-3.5 flex items-center justify-between gap-2.5">
            <span className="shrink-0 rounded-full border border-paper-border/90 bg-paper-warm px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-espresso dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#F5EFE6]">
              {recipe.category}
            </span>
            <span
              aria-hidden="true"
              className="h-px flex-1 bg-gradient-to-r from-paper-border via-terracotta/35 to-transparent dark:from-charcoal-border dark:via-terracotta/40"
            />
            {isKidFav ? (
              <span
                title={`Kid Favorite: ${recipe.kidFavorite.join(', ')}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-terracotta/95 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm"
              >
                <Heart className="h-3 w-3 fill-current" />
                <span>Kid Fav</span>
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="shrink-0 font-serif text-xs text-terracotta/65 dark:text-[#E28A68]/70"
              >
                ✦
              </span>
            )}
          </div>
        )}

        <h3
          className={`font-serif font-bold leading-snug text-espresso transition-colors group-hover:text-terracotta dark:text-[#FAF3E8] dark:group-hover:text-[#E28A68] ${
            imgSrc ? 'text-xl' : 'text-2xl'
          }`}
        >
          {recipe.title}
        </h3>

        {/* Total Time, Effort Badge & Yield */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs font-medium text-espresso-muted dark:text-[#BFB3A8]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-terracotta" />
            {effort.totalLabel}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${effortTone}`}>
            {effort.badgeLabel}
          </span>
          {recipe.yieldText && (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-espresso-soft dark:text-[#9C8E82]" />
              {recipe.yieldText}
            </span>
          )}
        </div>

        {/* Equipment Preview Pills (up to 2) */}
        {equipmentPreview.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {equipmentPreview.map((gear) => (
              <span
                key={gear}
                className="inline-flex items-center gap-1 rounded-md border border-paper-border/80 bg-paper-warm/70 px-2 py-0.5 text-[11px] font-medium text-espresso-muted dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#C5B8AC]"
              >
                <Wrench className="h-2.5 w-2.5 text-terracotta/80" />
                <span>{gear}</span>
              </span>
            ))}
          </div>
        )}

        {!imgSrc && recipe.quote && (
          <blockquote className="mt-3.5 border-l-2 border-terracotta/50 pl-3 font-editorial text-sm italic leading-relaxed text-espresso-muted dark:text-[#D5C9BD]">
            &ldquo;{recipe.quote}&rdquo;
          </blockquote>
        )}

        {storyPreview && (
          <p
            className={`mt-3 font-editorial text-sm leading-relaxed text-espresso-muted dark:text-[#CFC3B8] ${
              imgSrc ? 'line-clamp-3' : 'line-clamp-4'
            }`}
          >
            {storyPreview}
          </p>
        )}

        {recipe.source && (
          <div className="mt-auto pt-4 text-[11px] font-medium uppercase tracking-wider text-espresso-soft dark:text-[#988A7E]">
            Source: {recipe.source}
          </div>
        )}
      </div>
    </article>
  );
}
