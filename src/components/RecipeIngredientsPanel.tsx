import { useState } from 'react';
import { Check, CheckSquare, ClipboardCopy, RotateCcw, Square } from 'lucide-react';
import type { IngredientGroup, ScaleMultiplier } from '../types/cookbook';
import { scaleIngredientLine } from '../utils/quantityScaler';
import { renderInlineMarkdown } from '../utils/markdownInline';

interface RecipeIngredientsPanelProps {
  recipeTitle?: string;
  ingredients: IngredientGroup[];
  scale: ScaleMultiplier;
  onChangeScale: (scale: ScaleMultiplier) => void;
  checked: Record<string, boolean>;
  checkedCount: number;
  onToggleItem: (key: string) => void;
  onResetAll: () => void;
  onNavigateRecipe?: (titleKeyword: string) => void;
}

const SCALES: ScaleMultiplier[] = [0.5, 1, 2, 3];

export function RecipeIngredientsPanel({
  recipeTitle,
  ingredients,
  scale,
  onChangeScale,
  checked,
  checkedCount,
  onToggleItem,
  onResetAll,
  onNavigateRecipe,
}: RecipeIngredientsPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyGroceryList = async () => {
    const lines: string[] = [];
    if (recipeTitle) {
      lines.push(`${recipeTitle}${scale !== 1 ? ` (${scale}x)` : ''} — Grocery List`);
      lines.push('');
    }
    for (const group of ingredients) {
      if (group.name) lines.push(`${group.name}:`);
      for (const item of group.items) {
        const clean = scaleIngredientLine(item, scale).replace(/\*\*|\*/g, '');
        lines.push(`- ${clean}`);
      }
      lines.push('');
    }
    const text = lines.join('\n').trim();

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <aside className="rounded-md border border-paper-border border-t-[3px] border-t-brass bg-paper-card p-5 dark:border-charcoal-border dark:border-t-brass dark:bg-charcoal-surface lg:col-span-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-[22px] font-semibold text-espresso dark:text-[#FFF8EE]">
          Ingredients
        </h2>

        {/* Batch Size Scaler */}
        <div
          role="group"
          aria-label="Serving size multiplier"
          className="inline-flex overflow-hidden rounded-lg border border-paper-border tabular-nums dark:border-charcoal-border"
        >
          {SCALES.map((mult) => (
            <button
              key={mult}
              type="button"
              onClick={() => onChangeScale(mult)}
              aria-pressed={scale === mult}
              className={`min-h-[38px] min-w-[38px] px-2.5 text-xs font-bold transition-colors ${
                scale === mult
                  ? 'bg-terracotta text-white'
                  : 'bg-paper text-espresso-muted hover:text-espresso dark:bg-charcoal-elevated dark:text-[#C5B8AC] dark:hover:text-[#FAF5ED]'
              }`}
            >
              {mult}x
            </button>
          ))}
        </div>
      </div>

      {/* Sub-header: Tap Hint + Copy Grocery List */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-espresso-muted dark:text-[#B0A397]">
        {checkedCount > 0 ? (
          <div className="flex items-center gap-2.5 tabular-nums text-sage dark:text-[#A8C89B]">
            <span>{checkedCount} checked off</span>
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex min-h-[32px] items-center gap-1 font-semibold hover:underline"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        ) : (
          <span>Tap items as you prep</span>
        )}

        <button
          type="button"
          onClick={() => void handleCopyGroceryList()}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors ${
            copied
              ? 'bg-sage-light text-sage dark:bg-sage/25 dark:text-[#A8C89B]'
              : 'text-terracotta hover:bg-terracotta-light dark:text-[#E59B84] dark:hover:bg-terracotta/20'
          }`}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <ClipboardCopy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{copied ? 'Copied!' : 'Copy grocery list'}</span>
        </button>
      </div>

      <div className="mt-4 space-y-5">
        {ingredients.map((group, gIdx) => (
          <div key={gIdx}>
            {group.name && (
              <h3 className="mb-1.5 font-serif text-base font-semibold text-terracotta dark:text-[#E59B84]">
                {group.name}
              </h3>
            )}
            <ul className="tabular-nums">
              {group.items.map((item, iIdx) => {
                const key = `${gIdx}:${iIdx}`;
                const isChecked = Boolean(checked[key]);
                const scaledLine = scaleIngredientLine(item, scale);
                return (
                  <li
                    key={key}
                    className="border-b border-dashed border-paper-border/80 last:border-b-0 dark:border-charcoal-border/80"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleItem(key)}
                      aria-pressed={isChecked}
                      className="group flex min-h-[40px] w-full items-start gap-2.5 py-2 text-left text-[15px] leading-snug"
                    >
                      {isChecked ? (
                        <CheckSquare
                          className="mt-0.5 h-[18px] w-[18px] shrink-0 text-sage dark:text-[#A8C89B]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="mt-0.5 h-[18px] w-[18px] shrink-0 text-terracotta/80 transition-colors group-hover:text-terracotta dark:text-brass/80 dark:group-hover:text-brass"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={
                          isChecked
                            ? 'text-espresso-soft line-through dark:text-[#8E8176]'
                            : 'text-espresso dark:text-[#F0E8DD]'
                        }
                      >
                        {renderInlineMarkdown(scaledLine, onNavigateRecipe)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </aside>
  );
}
