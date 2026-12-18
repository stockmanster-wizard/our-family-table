import { useMemo, useState } from 'react';
import { BookHeart, Camera, Heart, Search, X } from 'lucide-react';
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

const EFFORT_FILTERS: Array<{ id: EffortFilter; label: string }> = [
  { id: 'all', label: 'All Times' },
  { id: 'quick', label: '⚡ Quick ≤ 30m' },
  { id: 'one-pan', label: '🍳 Sheet-Pan & One-Pot' },
  { id: 'weekend', label: '🍲 Weekend Projects' },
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

  const heroImageUrl =
    assetUrl(overview.heroPhoto) ?? '/api/assets/dad-and-boys-kitchen-counter.png';

  const hasKidFavorites = useMemo(
    () => recipes.some((r) => r.kidFavorite.length > 0),
    [recipes],
  );

  const effortById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getRecipeEffortBadge>>();
    for (const r of recipes) {
      map.set(r.id, getRecipeEffortBadge(r));
    }
    return map;
  }, [recipes]);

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
    <div className="space-y-4 sm:space-y-7">
      {/* Warm Editorial Hero Banner with Featured Family Photo */}
      <section className="overflow-hidden rounded-3xl border border-paper-border bg-gradient-to-br from-[#F7EFE4] via-paper-card to-[#F2E6D8] p-4 shadow-heirloom dark:border-charcoal-border dark:from-[#26201B] dark:via-charcoal-surface dark:to-[#1E1915] sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-7">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-terracotta/25 bg-terracotta-light px-3 py-1 text-xs font-semibold uppercase tracking-widest text-terracotta dark:border-terracotta/35 dark:bg-terracotta/20 dark:text-[#F09A79]">
              <span>{overview.kicker}</span>
            </div>

            <h1 className="mt-2.5 font-serif text-3xl font-bold leading-tight text-espresso dark:text-[#FFF8EE] sm:mt-4 sm:text-5xl">
              {overview.title}
            </h1>

            <p className="mt-2 font-editorial text-sm leading-relaxed text-espresso-muted dark:text-[#D5C9BD] sm:mt-3 sm:text-lg">
              {overview.webIntro}
            </p>

            <div className="mt-3 sm:mt-4">
              <button
                type="button"
                onClick={() => setLetterOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-terracotta/35 bg-paper px-4 py-2 text-xs font-semibold text-terracotta shadow-sm transition-colors hover:border-terracotta hover:bg-terracotta hover:text-white dark:border-terracotta/45 dark:bg-charcoal dark:text-[#F09A79] dark:hover:bg-terracotta dark:hover:text-white sm:text-sm"
              >
                <BookHeart className="h-4 w-4 shrink-0" />
                <span>Read Dad&apos;s Intro Note</span>
              </button>
            </div>

            {/* Instant Search Bar inside Hero */}
            <div className="mt-4 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:items-center sm:gap-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-soft" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search recipes, ingredients, or Dad's stories..."
                  className="w-full rounded-full border border-paper-border bg-paper py-3 pl-11 pr-10 text-sm text-espresso placeholder:text-espresso-soft shadow-sm focus:border-terracotta focus:outline-none focus:ring-2 focus:ring-terracotta/40 dark:border-charcoal-border dark:bg-charcoal dark:text-[#FAF3E8]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-espresso-soft hover:bg-paper-warm hover:text-espresso"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {hasKidFavorites && (
                <button
                  type="button"
                  onClick={() => setKidFavOnly((prev) => !prev)}
                  className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full border px-4 py-3 text-sm font-semibold transition-all ${
                    kidFavOnly
                      ? 'border-terracotta bg-terracotta text-white shadow-md'
                      : 'border-paper-border bg-paper text-espresso hover:border-terracotta/50 hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal dark:text-[#FAF3E8]'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${kidFavOnly ? 'fill-current' : ''}`} />
                  <span>Kid Favorites</span>
                </button>
              )}
            </div>
          </div>

          {/* Single Featured Landscape Family Photo */}
          <div className="lg:col-span-5">
            <button
              type="button"
              onClick={onOpenScrapbook}
              disabled={!onOpenScrapbook}
              aria-label="View Photo Scrapbook"
              className="group relative block w-full overflow-hidden rounded-2xl border border-paper-border bg-paper-card p-2 text-left shadow-sm transition-transform hover:scale-[1.01] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta dark:border-charcoal-border dark:bg-charcoal"
            >
              <img
                src={heroImageUrl}
                alt="Dad and the kids gathered at the kitchen counter"
                className="h-auto w-full rounded-xl object-contain"
              />
              {onOpenScrapbook && (
                <span className="pointer-events-none absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-espresso/80 px-3 py-1.5 text-xs font-medium text-[#FFF8EE] opacity-90 shadow-sm backdrop-blur-sm transition-opacity group-hover:opacity-100 dark:bg-charcoal/85">
                  <Camera className="h-3.5 w-3.5" />
                  <span>View Photo Scrapbook</span>
                </span>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Category & Effort Filter Pills */}
      <section aria-label="Recipe filters" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-all ${
                    active
                      ? 'border-terracotta bg-terracotta text-white shadow-sm'
                      : 'border-paper-border bg-paper-card text-espresso-muted hover:border-terracotta/50 hover:text-espresso dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#CFC3B8] dark:hover:text-[#FAF3E8]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <p className="text-xs font-medium text-espresso-soft dark:text-[#A5988C]">
            Showing <span className="font-semibold text-espresso dark:text-[#FAF3E8]">{filteredRecipes.length}</span>{' '}
            {filteredRecipes.length === 1 ? 'recipe' : 'recipes'}
          </p>
        </div>

        {/* Effort / Time Quick-Filter Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {EFFORT_FILTERS.map((f) => {
            const active = effortFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setEffortFilter(f.id)}
                className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition-all ${
                  active
                    ? 'border-sage bg-sage text-white shadow-sm'
                    : 'border-paper-border/90 bg-paper-warm/80 text-espresso-muted hover:border-sage/50 hover:text-espresso dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#CFC3B8]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Recipe Grid */}
      {filteredRecipes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-paper-border bg-paper-card/70 px-6 py-16 text-center dark:border-charcoal-border dark:bg-charcoal-surface/60">
          <p className="font-serif text-xl font-semibold text-espresso dark:text-[#FAF3E8]">
            No family recipes match your filters
          </p>
          <p className="mt-2 text-sm text-espresso-muted dark:text-[#BFB3A8]">
            Try clearing your search or choosing &ldquo;All&rdquo; categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
              setEffortFilter('all');
              setKidFavOnly(false);
            }}
            className="mt-4 rounded-full bg-terracotta px-5 py-2 text-sm font-semibold text-white hover:bg-terracotta-hover"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
