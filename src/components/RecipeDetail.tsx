import { useMemo, useState } from 'react';
import {
  ArrowLeft, BookHeart, ChefHat, Clock, Heart, Lightbulb, Users, Wrench,
} from 'lucide-react';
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

  return (
    <>
    <article className="space-y-8 pb-20 sm:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-paper-border bg-paper-card px-4 py-2 text-sm font-medium text-espresso transition-colors hover:border-terracotta hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#FAF3E8]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Cookbook</span>
        </button>

        {recipe.instructions.length > 0 && (
          <button
            type="button"
            onClick={() => setCookModeOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-terracotta px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-terracotta-hover"
          >
            <ChefHat className="h-4 w-4" />
            <span>Start Cook Mode</span>
          </button>
        )}
      </div>

      <header className="grid grid-cols-1 gap-8 rounded-3xl border border-paper-border bg-paper-card p-6 shadow-heirloom dark:border-charcoal-border dark:bg-charcoal-surface lg:grid-cols-12 lg:p-8">
        <div className={`flex flex-col justify-center ${activePhotoUrl ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-terracotta-light px-3 py-1 text-xs font-bold uppercase tracking-wider text-terracotta dark:bg-terracotta/20 dark:text-[#F09A79]">
              {recipe.category}
            </span>
            <span className="rounded-full bg-paper-warm px-3 py-1 text-xs font-semibold text-espresso-muted dark:bg-charcoal-elevated dark:text-[#D5C9BD]">
              {effort.badgeLabel}
            </span>
            {recipe.kidFavorite.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sage-light px-3 py-1 text-xs font-semibold text-sage dark:bg-sage/25 dark:text-[#A8C89B]">
                <Heart className="h-3.5 w-3.5 fill-current" />
                Kid Favorite ({recipe.kidFavorite.join(', ')})
              </span>
            )}
          </div>

          <h1 className="mt-4 font-serif text-3xl font-bold leading-tight text-espresso dark:text-[#FFF8EE] sm:text-5xl">
            {recipe.title}
          </h1>

          {recipe.quote && (
            <blockquote className="mt-4 border-l-4 border-terracotta/60 pl-4 font-editorial text-lg italic leading-relaxed text-espresso-muted dark:text-[#D5C9BD]">
              &ldquo;{recipe.quote}&rdquo;
            </blockquote>
          )}

          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-paper-border pt-5 dark:border-charcoal-border sm:grid-cols-4">
            <div>
              <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-espresso-soft">
                <Clock className="h-3.5 w-3.5 text-terracotta" /> Total Time
              </dt>
              <dd className="mt-0.5 text-sm font-semibold">{effort.totalLabel}</dd>
            </div>
            {(recipe.prepTime || showCookTime) && (
              <div>
                <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-espresso-soft">
                  <Clock className="h-3.5 w-3.5 text-sage" /> Prep / Cook
                </dt>
                <dd className="mt-0.5 text-sm font-semibold">
                  {[recipe.prepTime, showCookTime ? recipe.cookTime : ''].filter(Boolean).join(' · ')}
                </dd>
              </div>
            )}
            {displayYield && (
              <div>
                <dt className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-espresso-soft">
                  <Users className="h-3.5 w-3.5 text-espresso-soft" /> Yield
                </dt>
                <dd className={`mt-0.5 text-sm font-semibold ${scale !== 1 ? 'text-terracotta' : ''}`}>
                  {displayYield}
                </dd>
              </div>
            )}
            {recipe.source && (
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-espresso-soft">Source</dt>
                <dd className="mt-0.5 text-sm font-semibold">{recipe.source}</dd>
              </div>
            )}
          </dl>

          {equipment.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-paper-border/70 pt-4 dark:border-charcoal-border">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-espresso-soft">
                <Wrench className="h-3.5 w-3.5 text-terracotta" /> What You&apos;ll Need:
              </span>
              {equipment.map((gear) => (
                <span
                  key={gear}
                  className="rounded-full border border-paper-border bg-paper-warm px-2.5 py-0.5 text-xs font-medium text-espresso dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#E5DACB]"
                >
                  {gear}
                </span>
              ))}
            </div>
          )}
        </div>

        {activePhotoUrl && (
          <div className="flex flex-col items-center justify-center lg:col-span-5">
            <div className="photo-frame flex max-h-[380px] w-full items-center justify-center rounded-2xl border border-paper-border p-3 shadow-inner dark:border-charcoal-border">
              <img src={activePhotoUrl} alt={recipe.title} className="max-h-[350px] w-auto max-w-full rounded-xl object-contain shadow-sm" />
            </div>
            {photos.length > 1 && (
              <div className="mt-3 flex items-center gap-2">
                {photos.map((photoName, idx) => (
                  <button
                    key={photoName}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      idx === activePhotoIdx
                        ? 'bg-terracotta text-white'
                        : 'bg-paper-warm text-espresso-muted hover:text-espresso dark:bg-charcoal-elevated dark:text-[#CFC3B8]'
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

      {recipe.story && (
        <section className="rounded-3xl border border-terracotta/25 bg-gradient-to-br from-[#F7EDE2] to-[#FAF6F0] p-6 shadow-sm dark:border-terracotta/30 dark:from-[#2B231D] dark:to-[#241E19] sm:p-8">
          <div className="flex items-center gap-2.5 text-terracotta">
            <BookHeart className="h-5 w-5" />
            <h2 className="font-serif text-2xl font-bold text-espresso dark:text-[#FAF3E8]">
              Dad&apos;s Notes &amp; Story
            </h2>
          </div>
          <div className="mt-4 space-y-3.5 font-editorial text-base leading-relaxed text-espresso/90 dark:text-[#E5DACB] sm:text-lg">
            {recipe.story.split(/\n\s*\n/).filter(Boolean).map((para, idx) => (
              <p key={idx}>{renderInlineMarkdown(para.trim(), onNavigateRecipe)}</p>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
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

        <section className="space-y-6 lg:col-span-7">
          <div className="rounded-3xl border border-paper-border bg-paper-card p-6 shadow-heirloom dark:border-charcoal-border dark:bg-charcoal-surface sm:p-8">
            <div className="flex items-center justify-between border-b border-paper-border pb-4 dark:border-charcoal-border">
              <h2 className="font-serif text-2xl font-bold">Instructions</h2>
              {recipe.instructions.length > 0 && (
                <button type="button" onClick={() => setCookModeOpen(true)} className="text-xs font-bold uppercase tracking-wider text-terracotta hover:underline">
                  Open Step-by-Step Cook Mode →
                </button>
              )}
            </div>

            <ol className="mt-6 space-y-6">
              {recipe.instructions.map((step) => (
                <li key={step.number} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-terracotta text-sm font-bold text-white shadow-sm">
                    {step.number}
                  </span>
                  <div className="flex-1 space-y-1.5 pt-0.5">
                    {step.title && (
                      <h3 className="font-serif text-lg font-bold text-espresso dark:text-[#FFF8EE]">
                        {step.title}
                      </h3>
                    )}
                    <div className="space-y-2 font-editorial text-base leading-relaxed text-espresso/90 dark:text-[#E5DACB]">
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
            <div className="rounded-3xl border border-sage/30 bg-sage-light/60 p-6 dark:border-sage/35 dark:bg-sage/15">
              <div className="flex items-center gap-2 text-sage dark:text-[#A8C89B]">
                <Lightbulb className="h-5 w-5" />
                <h2 className="font-serif text-xl font-bold text-espresso dark:text-[#FAF3E8]">
                  Tips &amp; Things to Watch Out For
                </h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-espresso/90 dark:text-[#E5DACB] sm:text-base">
                {recipe.notes.map((note, idx) => (
                  <li key={idx} className="flex gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sage" />
                    <span>{renderInlineMarkdown(note, onNavigateRecipe)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </article>

    {recipe.instructions.length > 0 && !cookModeOpen && (
      <button
        type="button"
        onClick={() => setCookModeOpen(true)}
        className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-terracotta px-4 py-3 text-sm font-bold text-white shadow-heirloom-lg transition-colors hover:bg-terracotta-hover sm:hidden"
      >
        <ChefHat className="h-4 w-4" />
        <span>Cook Mode</span>
      </button>
    )}

    {cookModeOpen && (
      <CookModeModal
        recipe={recipe}
        scale={scale}
        checked={checked}
        onToggleIngredient={toggleItem}
        darkMode={darkMode}
        onToggleDarkMode={onToggleDarkMode}
        onClose={() => setCookModeOpen(false)}
        onNavigateRecipe={onNavigateRecipe}
      />
    )}
    </>
  );
}
