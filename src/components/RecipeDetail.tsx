import { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Heart, Lightbulb } from 'lucide-react';
import { assetUrl, type RecipeDoc, type ScaleMultiplier } from '../types/cookbook';
import { useCheckedIngredients } from '../services/useCheckedIngredients';
import { renderInlineMarkdown } from '../utils/markdownInline';
import { scaleYieldText } from '../utils/quantityScaler';
import { extractRecipeEquipment, getRecipeEffortBadge } from '../utils/stepHelper';
import { RecipeIngredientsPanel } from './RecipeIngredientsPanel';
import { CookModeModal } from './CookModeModal';

interface RecipeDetailProps {
  recipe: RecipeDoc;
  onBack: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onNavigateRecipe?: (titleKeyword: string) => void;
}

function formatEffortPhrase(tier: 'quick' | 'weeknight' | 'weekend', isOnePan: boolean): string {
  if (tier === 'quick') return 'Quick (≤ 30m)';
  if (tier === 'weekend') return 'Weekend project';
  if (isOnePan) return 'One-pot';
  return 'Weeknight friendly';
}

export function RecipeDetail({
  recipe,
  onBack,
  darkMode,
  onToggleDarkMode,
  onNavigateRecipe,
}: RecipeDetailProps) {
  const [scale, setScale] = useState<ScaleMultiplier>(1);
  const [cookModeOpen, setCookModeOpen] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const { checked, toggleItem, resetAll, checkedCount } = useCheckedIngredients(recipe.id);

  const photos = recipe.galleryAssets;
  const activePhotoUrl = assetUrl(photos[activePhotoIdx] ?? recipe.primaryAsset);
  const effort = useMemo(() => getRecipeEffortBadge(recipe), [recipe]);
  const equipment = useMemo(() => extractRecipeEquipment(recipe), [recipe]);
  const displayYield = useMemo(() => scaleYieldText(recipe.yieldText, scale), [recipe.yieldText, scale]);
  const showCookTime = Boolean(recipe.cookTime && !/^included$/i.test(recipe.cookTime.trim()));
  const effortPhrase = formatEffortPhrase(effort.tier, effort.isOnePan);

  return (
    <>
      <article className="space-y-7 pb-[max(5.5rem,calc(4.5rem+env(safe-area-inset-bottom)))] sm:pb-12">
        {/* Top Breadcrumb */}
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-espresso-muted transition-colors hover:text-terracotta dark:text-[#C5B8AC] dark:hover:text-[#E59B84]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Back to all recipes</span>
          </button>
        </div>

        {/* Open-Parchment Editorial Header */}
        <header className="grid grid-cols-1 items-start gap-7 border-b-[1.5px] border-espresso pb-6 dark:border-charcoal-border lg:grid-cols-12">
          <div className={activePhotoUrl ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-editorial text-[15px] italic text-terracotta dark:text-[#E59B84]">
              <span>
                {recipe.category} · {effortPhrase}
              </span>
              {recipe.kidFavorite.length > 0 && (
                <span className="inline-flex items-center gap-1 font-sans text-xs font-semibold not-italic text-sage dark:text-[#A8C89B]">
                  <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Kid favorite ({recipe.kidFavorite.join(', ')})</span>
                </span>
              )}
            </div>

            <h1 className="mt-1.5 font-serif text-3xl font-semibold leading-[1.12] tracking-tight text-espresso dark:text-[#FFF8EE] sm:text-4xl lg:text-[42px]">
              {recipe.title}
            </h1>

            {recipe.quote && (
              <p className="mt-3 font-editorial text-base italic leading-[1.55] text-espresso-muted dark:text-[#D5C9BD] sm:text-[17px]">
                &ldquo;{recipe.quote}&rdquo;
              </p>
            )}

            {/* 3-Column Ruled Stats Ledger */}
            <dl className="mt-5 grid grid-cols-3 gap-3 border-y border-paper-border py-3 tabular-nums dark:border-charcoal-border">
              <div>
                <dt className="text-xs text-espresso-muted dark:text-[#B0A397]">Prep time</dt>
                <dd className="mt-0.5 text-sm font-bold text-espresso dark:text-[#FAF5ED] sm:text-[15px]">
                  {recipe.prepTime || effort.totalLabel}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-espresso-muted dark:text-[#B0A397]">Cook time</dt>
                <dd className="mt-0.5 text-sm font-bold text-espresso dark:text-[#FAF5ED] sm:text-[15px]">
                  {showCookTime ? recipe.cookTime : recipe.cookTime || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-espresso-muted dark:text-[#B0A397]">
                  {scale !== 1 ? `Yield (${scale}x batch)` : 'Yield'}
                </dt>
                <dd className={`mt-0.5 text-sm font-bold sm:text-[15px] ${scale !== 1 ? 'text-sage dark:text-[#A8C89B]' : 'text-espresso dark:text-[#FAF5ED]'}`}>
                  {displayYield || '—'}
                </dd>
              </div>
            </dl>

            {/* Primary Action + Inline Gear Summary */}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2.5">
              {recipe.instructions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCookModeOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-terracotta-hover"
                >
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Start Cook Mode</span>
                </button>
              )}

              {equipment.length > 0 && (
                <p className="text-[13px] leading-snug text-espresso-muted dark:text-[#C5B8AC]">
                  <strong className="font-semibold text-espresso dark:text-[#FAF5ED]">What you&apos;ll need:</strong>{' '}
                  {equipment.join(', ')}
                </p>
              )}
            </div>

            {recipe.source && (
              <p className="mt-3 font-editorial text-xs italic text-espresso-soft dark:text-[#A5988C]">
                Adapted from {recipe.source}
              </p>
            )}
          </div>

          {/* Physical Print Photo Mat (Only When Photo Exists) */}
          {activePhotoUrl && (
            <div className="flex flex-col items-start lg:col-span-5 lg:items-end">
              <div className="print-photo-mat w-full max-w-sm">
                <img
                  src={activePhotoUrl}
                  alt={recipe.title}
                  decoding="async"
                  className="mx-auto max-h-[320px] w-auto max-w-full rounded-[2px] object-contain"
                />
              </div>

              {photos.length > 1 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {photos.map((photoName, idx) => (
                    <button
                      key={photoName}
                      type="button"
                      onClick={() => setActivePhotoIdx(idx)}
                      className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold tabular-nums transition-colors ${
                        idx === activePhotoIdx
                          ? 'bg-terracotta text-white'
                          : 'border border-paper-border bg-paper-card text-espresso-muted hover:border-terracotta hover:text-espresso dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#CFC3B8]'
                      }`}
                    >
                      Photo {idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </header>

        {/* Dad's Notes & Story Strip */}
        {recipe.story && (
          <section className="rounded-r-md border-l-[3px] border-l-brass bg-paper-warm px-5 py-4 dark:bg-charcoal-surface sm:px-6 sm:py-5">
            <h2 className="font-serif text-lg font-semibold text-terracotta dark:text-[#E59B84]">
              Dad&apos;s Notes &amp; Story
            </h2>
            <div className="mt-2 space-y-3 font-editorial text-base leading-[1.68] text-espresso dark:text-[#EFE6DA]">
              {recipe.story.split(/\n\s*\n/).filter(Boolean).map((para, idx) => (
                <p key={idx}>{renderInlineMarkdown(para.trim(), onNavigateRecipe)}</p>
              ))}
            </div>
          </section>
        )}

        {/* Two-Column Book Spread */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
          <RecipeIngredientsPanel
            recipeTitle={recipe.title}
            ingredients={recipe.ingredients}
            scale={scale}
            onChangeScale={setScale}
            checked={checked}
            checkedCount={checkedCount}
            onToggleItem={toggleItem}
            onResetAll={resetAll}
            onNavigateRecipe={onNavigateRecipe}
          />

          {/* Open-Page Instructions directly on parchment */}
          <section className="space-y-8 lg:col-span-7">
            <div className="pt-1">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-serif text-2xl font-semibold text-espresso dark:text-[#FFF8EE]">
                  Instructions
                </h2>
                {recipe.instructions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCookModeOpen(true)}
                    className="min-h-[36px] border-b border-brass text-xs font-semibold text-terracotta transition-colors hover:text-terracotta-hover dark:text-[#E59B84]"
                  >
                    Open step-by-step Cook Mode
                  </button>
                )}
              </div>

              <ol>
                {recipe.instructions.map((step) => (
                  <li
                    key={step.number}
                    className="grid grid-cols-[32px_1fr] gap-3 border-t border-paper-border py-4 dark:border-charcoal-border"
                  >
                    <span className="font-serif text-xl font-semibold leading-tight tabular-nums text-terracotta dark:text-[#E59B84]">
                      {step.number}
                    </span>
                    <div className="min-w-0 space-y-1.5">
                      {step.title && (
                        <h3 className="font-serif text-[17px] font-semibold leading-snug text-espresso dark:text-[#FFF8EE]">
                          {step.title}
                        </h3>
                      )}
                      <div className="max-w-[68ch] space-y-2.5 font-editorial text-base leading-[1.68] text-espresso dark:text-[#EFE6DA] sm:text-[17px]">
                        {step.body.split('\n').map((p, idx) => (
                          <p key={idx}>{renderInlineMarkdown(p, onNavigateRecipe)}</p>
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {recipe.notes.length > 0 && (
              <div className="rounded-r-md border-l-[3px] border-l-sage bg-sage-light/65 px-5 py-4 dark:border-l-brass dark:bg-charcoal-surface sm:px-6">
                <div className="flex items-center gap-2 text-sage dark:text-[#A8C89B]">
                  <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <h2 className="font-serif text-lg font-semibold text-espresso dark:text-[#FAF5ED]">
                    Tips &amp; Things to Watch Out For
                  </h2>
                </div>
                <ul className="mt-3 space-y-2.5 font-editorial text-base leading-[1.65] text-espresso dark:text-[#E5DACB]">
                  {recipe.notes.map((note, idx) => (
                    <li key={idx} className="flex gap-2.5">
                      <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sage dark:bg-brass" />
                      <span>{renderInlineMarkdown(note, onNavigateRecipe)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </article>

      {/* Mobile Floating Cook Mode Button with Safe-Area Clearance */}
      {recipe.instructions.length > 0 && !cookModeOpen && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-end px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:hidden">
          <button
            type="button"
            onClick={() => setCookModeOpen(true)}
            className="pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-full bg-terracotta px-4 py-2.5 text-sm font-semibold text-white shadow-heirloom-lg transition-colors hover:bg-terracotta-hover"
          >
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Cook Mode</span>
          </button>
        </div>
      )}

      {cookModeOpen && (
        <CookModeModal
          recipe={recipe} scale={scale} checked={checked} onToggleIngredient={toggleItem}
          darkMode={darkMode} onToggleDarkMode={onToggleDarkMode}
          onClose={() => setCookModeOpen(false)} onNavigateRecipe={onNavigateRecipe}
        />
      )}
    </>
  );
}
