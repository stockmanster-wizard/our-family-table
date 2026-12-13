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
    <section className="rounded-3xl border border-paper-border bg-paper-card p-6 shadow-heirloom dark:border-charcoal-border dark:bg-charcoal-surface lg:col-span-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-paper-border pb-4 dark:border-charcoal-border">
        <h2 className="font-serif text-2xl font-bold">Ingredients</h2>

        {/* Serving Size Scaler */}
        <div
          aria-label="Serving size multiplier"
          className="inline-flex items-center rounded-full border border-paper-border bg-paper-warm p-0.5 dark:border-charcoal-border dark:bg-charcoal-elevated"
        >
          {SCALES.map((mult) => (
            <button
              key={mult}
              type="button"
              onClick={() => onChangeScale(mult)}
              className={`rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${
                scale === mult
                  ? 'bg-terracotta text-white shadow-sm'
                  : 'text-espresso-muted hover:text-espresso dark:text-[#C5B8AC]'
              }`}
            >
              {mult}x
            </button>
          ))}
        </div>
      </div>

      {/* Grocery List Action + Checked Counter */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => void handleCopyGroceryList()}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
            copied
              ? 'border-sage bg-sage text-white'
              : 'border-paper-border bg-paper-warm text-espresso hover:border-terracotta hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#E5DACB]'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied!' : 'Copy Grocery List'}</span>
        </button>

        {checkedCount > 0 && (
          <div className="flex items-center gap-2.5 text-xs text-sage dark:text-[#98B48C]">
            <span>{checkedCount} checked off</span>
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1 font-semibold hover:underline"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
        )}
      </div>

      <div className="mt-5 space-y-6">
        {ingredients.map((group, gIdx) => (
          <div key={gIdx}>
            {group.name && (
              <h3 className="mb-3 font-serif text-base font-bold text-terracotta">
                {group.name}
              </h3>
            )}
            <ul className="space-y-3">
              {group.items.map((item, iIdx) => {
                const key = `${gIdx}:${iIdx}`;
                const isChecked = Boolean(checked[key]);
                const scaledLine = scaleIngredientLine(item, scale);
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => onToggleItem(key)}
                      className="group flex w-full items-start gap-3 text-left text-sm leading-relaxed sm:text-base"
                    >
                      {isChecked ? (
                        <CheckSquare className="mt-0.5 h-5 w-5 shrink-0 text-sage" />
                      ) : (
                        <Square className="mt-0.5 h-5 w-5 shrink-0 text-espresso-soft group-hover:text-terracotta" />
                      )}
                      <span
                        className={
                          isChecked
                            ? 'text-espresso-soft line-through dark:text-[#7E7268]'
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
    </section>
  );
}
