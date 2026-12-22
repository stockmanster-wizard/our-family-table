import { BookOpen, Camera, Moon, Sun, UtensilsCrossed } from 'lucide-react';
import type { ActiveTab } from '../types/cookbook';

interface HeaderNavProps {
  title?: string;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  recipeCount: number;
}

export function HeaderNav({
  title = 'Our Family Table',
  activeTab,
  onSelectTab,
  darkMode,
  onToggleDarkMode,
  recipeCount,
}: HeaderNavProps) {
  const navItems: Array<{
    id: ActiveTab;
    label: string;
    mobileLabel?: string;
    icon: typeof UtensilsCrossed;
  }> = [
    { id: 'recipes', label: `Recipes (${recipeCount})`, icon: UtensilsCrossed },
    { id: 'wisdom', label: "Dad's Wisdom", icon: BookOpen },
    { id: 'scrapbook', label: 'Photo Scrapbook', mobileLabel: 'Photos', icon: Camera },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-paper-border bg-paper/95 backdrop-blur-md transition-colors dark:border-charcoal-border dark:bg-charcoal/95">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2.5 px-4 py-3 sm:px-6 lg:px-8">
        {/* Book Masthead */}
        <button
          type="button"
          onClick={() => onSelectTab('recipes')}
          className="flex min-h-[40px] flex-col justify-center text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta sm:min-h-[42px] sm:flex-row sm:items-baseline sm:gap-3"
        >
          <span className="font-serif text-xl font-semibold tracking-tight text-espresso dark:text-[#FAF5ED] sm:text-2xl">
            {title}
          </span>
          <span className="font-editorial text-xs italic text-espresso-muted dark:text-[#BEB2A6] sm:text-sm">
            Stockman family cookbook
          </span>
        </button>

        {/* Primary Navigation Tabs */}
        <nav
          aria-label="Primary navigation"
          className="order-3 flex w-full items-center gap-1 sm:order-2 sm:w-auto sm:gap-1.5"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold tabular-nums transition-colors sm:min-h-[42px] sm:flex-initial sm:px-4 sm:text-sm ${
                  active
                    ? 'bg-terracotta text-white shadow-sm'
                    : 'border border-transparent text-espresso-muted hover:border-paper-border hover:bg-paper-card hover:text-espresso dark:text-[#CFC3B8] dark:hover:border-charcoal-border dark:hover:bg-charcoal-surface dark:hover:text-[#FAF5ED]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                {item.mobileLabel ? (
                  <>
                    <span className="whitespace-nowrap sm:hidden">{item.mobileLabel}</span>
                    <span className="hidden whitespace-nowrap sm:inline">{item.label}</span>
                  </>
                ) : (
                  <span className="whitespace-nowrap">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Dark Kitchen Mode Toggle */}
        <div className="order-2 flex items-center sm:order-3">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark kitchen mode'}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark kitchen mode'}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-paper-border bg-paper-card px-3 text-xs font-semibold text-espresso transition-colors hover:border-terracotta hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#FAF5ED] dark:hover:border-brass dark:hover:text-brass sm:min-h-[42px] sm:px-3.5"
          >
            {darkMode ? (
              <>
                <Sun className="h-4 w-4 text-brass" aria-hidden="true" />
                <span className="hidden md:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-espresso-muted" aria-hidden="true" />
                <span className="hidden md:inline">Dark mode</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
