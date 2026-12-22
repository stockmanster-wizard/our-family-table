import { useMemo, useState } from 'react';
import { Clock, Heart, Search, Soup, Utensils, X } from 'lucide-react';
import { assetUrl, CATEGORIES, type CookbookOverview, type RecipeDoc } from '../types/cookbook';
import { getRecipeEffortBadge } from '../utils/stepHelper';
import { LetterFromDadModal } from './LetterFromDadModal';
import { RecipeCard } from './RecipeCard';

interface RecipeBrowserProps {
  overview: CookbookOverview;
  recipes: RecipeDoc[];
  onSelectRecipe: (recipe: RecipeDoc) => void;
  onOpenScrapbook?: () => void;
}

type EffortFilter = 'all' | 'quick' | 'one-pan' | 'weekend';

const EFFORT_FILTERS: Array<{ id: Exclude<EffortFilter, 'all'>; label: string; icon: typeof Clock }> = [
  { id: 'quick', label: 'Quick (≤ 30m)', icon: Clock },
  { id: 'one-pan', label: 'One-pot & sheet-pan', icon: Utensils },
  { id: 'weekend', label: 'Weekend projects', icon: Soup },
];

function matchesCategory(docCategory: string, selected: string): boolean {
  if (selected === 'All') return true;
  const cat = docCategory.toLowerCase();
  const sel = selected.toLowerCase();
  if (cat === sel) return true;
  if (sel === 'breakfast' && cat.includes('breakfast')) return true;
  if (sel === 'dessert' && (cat.includes('dessert') || cat.includes('candy'))) return true;
  if (sel === 'side' && cat.includes('side')) return true;
  if (sel === 'sauce / condiment' && (cat.includes('sauce') || cat.includes('condiment'))) return true;
  return cat.includes(sel);
}

export function RecipeBrowser({
  overview,
  recipes,
  onSelectRecipe,
  onOpenScrapbook,
}: RecipeBrowserProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [effortFilter, setEffortFilter] = useState<EffortFilter>('all');
  const [kidFavOnly, setKidFavOnly] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);

  const heroImageUrl = assetUrl(overview.heroPhoto) ?? '/api/assets/dad-and-boys-kitchen-counter.png';
  const hasKidFavorites = useMemo(() => recipes.some((r) => r.kidFavorite.length > 0), [recipes]);
  const effortById = useMemo(
    () => new Map(recipes.map((r) => [r.id, getRecipeEffortBadge(r)])),
    [recipes],
  );

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return recipes.filter((doc) => {
      if (!matchesCategory(doc.category, selectedCategory)) return false;
      if (hasKidFavorites && kidFavOnly && doc.kidFavorite.length === 0) return false;

      if (effortFilter !== 'all') {
        const effort = effortById.get(doc.id);
        if (!effort) return false;
        if (effortFilter === 'quick' && effort.tier !== 'quick') return false;
        if (effortFilter === 'one-pan' && !effort.isOnePan) return false;
        if (effortFilter === 'weekend' && effort.tier !== 'weekend') return false;
      }

      if (!q) return true;
      const inTitle = doc.title.toLowerCase().includes(q);
      const inStory = doc.story.toLowerCase().includes(q) || doc.quote.toLowerCase().includes(q);
      const inTags = doc.tags.some((t) => t.toLowerCase().includes(q));
      const inCategory = doc.category.toLowerCase().includes(q);
      const inIngredients = doc.ingredients.some(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          g.items.some((item) => item.toLowerCase().includes(q)),
      );

      return inTitle || inStory || inTags || inCategory || inIngredients;
    });
  }, [recipes, searchQuery, selectedCategory, effortFilter, hasKidFavorites, kidFavOnly, effortById]);

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Open-Parchment Editorial Spread Hero */}
      <section className="grid grid-cols-1 items-center gap-7 border-b border-paper-border pb-7 dark:border-charcoal-border lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="font-editorial text-sm italic text-terracotta dark:text-[#E59B84] sm:text-[15px]">
            {overview.edition || overview.kicker}
          </p>

          <h1 className="mt-1.5 font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-espresso dark:text-[#FFF8EE] sm:text-5xl">
            {overview.title}
          </h1>

          <p className="mt-3 max-w-xl font-editorial text-base leading-[1.62] text-espresso-muted dark:text-[#D5C9BD] sm:text-[17px]">
            {overview.webIntro}
          </p>

          <div className="mt-4">
            <button
              type="button"
              onClick={() => setLetterOpen(true)}
              className="inline-flex min-h-[40px] items-center border-b-2 border-brass pb-0.5 text-sm font-semibold text-terracotta transition-colors hover:text-terracotta-hover dark:text-[#E59B84] dark:hover:text-[#F4B8A4]"
            >
              Read Dad&apos;s intro note
            </button>
          </div>
        </div>

        {/* Physical Print Mat for Featured Family Photo */}
        <div className="lg:col-span-5">
          <button
            type="button"
            onClick={onOpenScrapbook}
            disabled={!onOpenScrapbook}
            aria-label="View Photo Scrapbook"
            className="print-photo-mat group block w-full text-left transition-colors hover:border-terracotta focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta dark:hover:border-brass"
          >
            <img
              src={heroImageUrl}
              alt="Dad and the kids gathered at the kitchen counter"
              fetchPriority="high"
              decoding="async"
              className="h-auto w-full rounded-[2px] object-contain"
            />
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs">
              <span className="font-editorial italic text-espresso-muted dark:text-[#C5B8AC]">
                Around the table over the years
              </span>
              {onOpenScrapbook && (
                <span className="font-semibold text-terracotta group-hover:underline dark:text-[#E59B84]">
                  View Photo Scrapbook
                </span>
              )}
            </div>
          </button>
        </div>
      </section>

      {/* Unified Search & Filter Strip */}
      <section aria-label="Search and filter recipes" className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-terracotta dark:text-[#E59B84]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search recipes, ingredients, or Dad's stories..."
              className="min-h-[44px] w-full rounded-[10px] border border-paper-border bg-paper-card py-2.5 pl-10 pr-10 text-base text-espresso placeholder:text-espresso-soft focus:border-terracotta focus:outline-none focus:ring-2 focus:ring-terracotta/30 dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#FAF5ED] dark:placeholder:text-[#A5988C] sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-espresso-soft hover:bg-paper-warm hover:text-espresso dark:hover:bg-charcoal-elevated dark:hover:text-[#FAF5ED]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {hasKidFavorites && (
            <button
              type="button"
              onClick={() => setKidFavOnly((prev) => !prev)}
              aria-pressed={kidFavOnly}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[10px] border px-4 text-sm font-semibold transition-colors ${
                kidFavOnly
                  ? 'border-terracotta bg-terracotta text-white'
                  : 'border-paper-border bg-paper-card text-espresso hover:border-terracotta hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#FAF5ED] dark:hover:border-brass'
              }`}
            >
              <Heart className={`h-4 w-4 ${kidFavOnly ? 'fill-current' : ''}`} aria-hidden="true" />
              <span>Kid favorites</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((category) => {
              const isAll = category === 'All';
              const active = isAll
                ? selectedCategory === 'All' && effortFilter === 'all'
                : selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(category);
                    if (isAll) setEffortFilter('all');
                  }}
                  aria-pressed={active}
                  className={`inline-flex min-h-[40px] items-center rounded-full border px-3.5 text-xs font-semibold transition-colors sm:text-[13px] ${
                    active
                      ? 'border-terracotta bg-terracotta text-white'
                      : 'border-paper-border bg-paper-card text-espresso-muted hover:border-terracotta hover:text-espresso dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#CFC3B8] dark:hover:border-brass dark:hover:text-[#FAF5ED]'
                  }`}
                >
                  {isAll ? 'All recipes' : category}
                </button>
              );
            })}

            <span
              aria-hidden="true"
              className="mx-0.5 hidden h-5 w-px bg-paper-border dark:bg-charcoal-border sm:inline-block"
            />

            {EFFORT_FILTERS.map((f) => {
              const Icon = f.icon;
              const active = effortFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setEffortFilter((prev) => (prev === f.id ? 'all' : f.id))}
                  aria-pressed={active}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors sm:text-[13px] ${
                    active
                      ? 'border-sage/50 bg-sage-light text-sage dark:border-sage/60 dark:bg-sage/25 dark:text-[#B5D2A9]'
                      : 'border-paper-border bg-paper-card text-espresso-muted hover:border-sage hover:text-espresso dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#CFC3B8] dark:hover:text-[#FAF5ED]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>

          <p className="text-xs font-medium tabular-nums text-espresso-soft dark:text-[#B0A397]">
            Showing <span className="font-semibold text-espresso dark:text-[#FAF5ED]">{filteredRecipes.length}</span>{' '}
            {filteredRecipes.length === 1 ? 'recipe' : 'recipes'}
          </p>
        </div>
      </section>

      {/* Material-Honest Recipe Grid */}
      {filteredRecipes.length === 0 ? (
        <div className="rounded-lg border border-dashed border-paper-border bg-paper-card/70 px-6 py-16 text-center dark:border-charcoal-border dark:bg-charcoal-surface/60">
          <p className="font-serif text-xl font-semibold text-espresso dark:text-[#FAF5ED]">
            No family recipes match your filters
          </p>
          <p className="mt-2 font-editorial text-sm text-espresso-muted dark:text-[#BFB3A8]">
            Try clearing your search or choosing &ldquo;All recipes.&rdquo;
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
              setEffortFilter('all');
              setKidFavOnly(false);
            }}
            className="mt-4 min-h-[40px] rounded-full bg-terracotta px-5 text-sm font-semibold text-white transition-colors hover:bg-terracotta-hover"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRecipes.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} onSelect={onSelectRecipe} />
          ))}
        </div>
      )}

      <LetterFromDadModal
        open={letterOpen}
        onClose={() => setLetterOpen(false)}
        title={overview.title}
        subtitle={overview.subtitle}
        letter={overview.letterFromDad}
      />
    </div>
  );
}
