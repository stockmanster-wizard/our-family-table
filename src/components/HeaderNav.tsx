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
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Emblem */}
        <button
          type="button"
          onClick={() => onSelectTab('recipes')}
          className="group flex items-center gap-3 text-left focus:outline-none"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-terracotta/30 bg-terracotta-light text-terracotta shadow-sm transition-transform group-hover:scale-105 dark:border-terracotta/40 dark:bg-terracotta/20 dark:text-[#F09A79]">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <div>
            <div className="font-serif text-lg font-bold tracking-tight text-espresso dark:text-[#FAF3E8] sm:text-xl">
              {title}
            </div>
            <div className="text-[11px] font-medium uppercase tracking-widest text-espresso-soft dark:text-[#A99B8E]">
              Family Cookbook
            </div>
          </div>
        </button>

        {/* Primary Navigation Tabs */}
        <nav className="order-3 flex w-full items-center justify-center gap-1 rounded-full border border-paper-border bg-paper-warm/80 p-1 dark:border-charcoal-border dark:bg-charcoal-surface sm:order-2 sm:w-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all sm:flex-initial sm:px-3.5 sm:text-sm ${
                  active
                    ? 'bg-terracotta text-white shadow-sm'
                    : 'text-espresso-muted hover:bg-paper-card hover:text-espresso dark:text-[#C9BCB0] dark:hover:bg-charcoal-elevated dark:hover:text-[#FAF3E8]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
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

        {/* Actions */}
        <div className="order-2 flex items-center gap-2 sm:order-3">
          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex items-center gap-1.5 rounded-full border border-paper-border bg-paper-card px-3 py-2 text-xs font-semibold text-espresso transition-colors hover:border-terracotta/50 hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#F5EFE6] dark:hover:border-terracotta"
          >
            {darkMode ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" />
                <span className="hidden md:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-espresso-muted" />
                <span className="hidden md:inline">Dark Mode</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
