import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { isCookableRecipe, type ActiveTab, type RecipeDoc } from './types/cookbook';
import { useCookbook } from './services/cookbookApi';
import { setActiveGlossary } from './utils/markdownInline';
import { HeaderNav } from './components/HeaderNav';
import { RecipeBrowser } from './components/RecipeBrowser';
import { RecipeDetail } from './components/RecipeDetail';
import { WisdomHub } from './components/WisdomHub';
import { ScrapbookGallery } from './components/ScrapbookGallery';

const DARK_MODE_KEY = 'oft:dark-kitchen-mode';

export function App() {
  const { data, loading, error, reload } = useCookbook();
  const [activeTab, setActiveTab] = useState<ActiveTab>('recipes');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DARK_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(DARK_MODE_KEY, String(darkMode));
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  const cookbookTitle = data?.overview.title || 'Our Family Table';

  useMemo(() => {
    if (data?.overview.glossary) {
      setActiveGlossary(data.overview.glossary);
    }
  }, [data?.overview.glossary]);

  useEffect(() => {
    document.title = cookbookTitle;
  }, [cookbookTitle]);

  const cookableRecipes = useMemo(
    () => (data ? data.recipes.filter(isCookableRecipe) : []),
    [data],
  );

  const allDocs = useMemo(
    () => (data ? [...data.recipes, ...data.tips] : []),
    [data],
  );

  const selectedRecipe = useMemo(
    () => cookableRecipes.find((d) => d.id === selectedRecipeId) ?? null,
    [cookableRecipes, selectedRecipeId],
  );

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSelectedRecipeId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenRecipe = (recipe: RecipeDoc) => {
    setActiveTab('recipes');
    setSelectedRecipeId(recipe.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateRecipeByKeyword = (titleKeyword: string) => {
    const kw = titleKeyword.trim().toLowerCase();
    const match = cookableRecipes.find(
      (r) => r.title.toLowerCase().includes(kw) || r.filename.toLowerCase().includes(kw),
    );
    if (match && match.id !== selectedRecipeId) {
      handleOpenRecipe(match);
    }
  };

  const handleOpenRecipeByFilename = (filename: string, folder: 'Recipes' | 'Tips') => {
    const match = allDocs.find((d) => d.filename === filename && d.folder === folder);
    if (!match) return;
    if (!isCookableRecipe(match)) {
      handleSelectTab('wisdom');
      return;
    }
    handleOpenRecipe(match);
  };

  return (
    <div className="min-h-screen bg-paper text-espresso transition-colors duration-200 dark:bg-charcoal dark:text-[#FAF3E8]">
      <HeaderNav
        title={cookbookTitle}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        recipeCount={cookableRecipes.length}
      />

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:px-8">
        {loading && !data ? (
          <div className="flex flex-col items-center justify-center py-28 text-center">
            <RefreshCw className="h-8 w-8 animate-spin text-terracotta" aria-hidden="true" />
            <p className="mt-4 font-serif text-xl font-semibold">
              Opening {cookbookTitle}...
            </p>
            <p className="mt-1 text-sm text-espresso-muted dark:text-[#BFB3A8]">
              Loading family recipes and kitchen memories...
            </p>
          </div>
        ) : error && !data ? (
          <div className="mx-auto max-w-lg rounded-xl border border-terracotta/40 bg-paper-card p-8 text-center shadow-heirloom dark:bg-charcoal-surface">
            <AlertCircle className="mx-auto h-10 w-10 text-terracotta" aria-hidden="true" />
            <h2 className="mt-4 font-serif text-2xl font-semibold">
              Unable to load the cookbook
            </h2>
            <p className="mt-2 text-sm text-espresso-muted dark:text-[#CFC3B8]">{error}</p>
            <button
              type="button"
              onClick={() => void reload()}
              className="mt-5 min-h-[44px] rounded-full bg-terracotta px-5 text-sm font-semibold text-white hover:bg-terracotta-hover"
            >
              Try again
            </button>
          </div>
        ) : data ? (
          <>
            {activeTab === 'recipes' && selectedRecipe ? (
              <RecipeDetail
                recipe={selectedRecipe}
                onBack={() => setSelectedRecipeId(null)}
                darkMode={darkMode}
                onToggleDarkMode={() => setDarkMode((d) => !d)}
                onNavigateRecipe={handleNavigateRecipeByKeyword}
              />
            ) : activeTab === 'recipes' ? (
              <RecipeBrowser
                overview={data.overview}
                recipes={cookableRecipes}
                onSelectRecipe={handleOpenRecipe}
                onOpenScrapbook={() => handleSelectTab('scrapbook')}
              />
            ) : activeTab === 'wisdom' ? (
              <WisdomHub overview={data.overview} recipes={data.recipes} tips={data.tips} />
            ) : (
              <ScrapbookGallery
                overview={data.overview}
                entries={data.scrapbook}
                onOpenRecipeByFilename={handleOpenRecipeByFilename}
              />
            )}
          </>
        ) : null}
      </main>

      <footer className="border-t border-paper-border py-6 text-center text-xs tabular-nums text-espresso-soft dark:border-charcoal-border dark:text-[#A5988C]">
        {cookbookTitle} · {cookableRecipes.length} family recipes and {data?.assets.length ?? 0}{' '}
        kitchen photos
      </footer>
    </div>
  );
}

export default App;
