import { CheckSquare, Square, X } from 'lucide-react';
import type { IngredientGroup, ScaleMultiplier } from '../types/cookbook';
import { scaleIngredientLine } from '../utils/quantityScaler';
import { renderInlineMarkdown } from '../utils/markdownInline';

interface CookModeIngredientsDrawerProps {
  ingredients: IngredientGroup[];
  scale: ScaleMultiplier;
  checked: Record<string, boolean>;
  onToggleIngredient: (key: string) => void;
  onNavigateRecipe?: (titleKeyword: string) => void;
  ingredientStepMap?: Record<string, number[]>;
  activeStepNumber?: number;
  onJumpToStep?: (stepNumber: number) => void;
  onCloseDrawer?: () => void;
}

export function CookModeIngredientsDrawer({
  ingredients,
  scale,
  checked,
  onToggleIngredient,
  onNavigateRecipe,
  ingredientStepMap = {},
  activeStepNumber,
  onJumpToStep,
  onCloseDrawer,
}: CookModeIngredientsDrawerProps) {
  let totalCount = 0;
  let mappedCount = 0;
  ingredients.forEach((group, gIdx) => {
    group.items.forEach((_, iIdx) => {
      totalCount += 1;
      if ((ingredientStepMap[`${gIdx}:${iIdx}`]?.length ?? 0) > 0) {
        mappedCount += 1;
      }
    });
  });

  const allMapped = totalCount > 0 && mappedCount === totalCount;

  return (
    <aside className="max-h-[40vh] w-full shrink-0 overflow-y-auto border-t border-paper-border bg-paper-warm/80 p-5 dark:border-charcoal-border dark:bg-charcoal-surface/95 lg:max-h-none lg:w-96 lg:border-l lg:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-serif text-xl font-semibold text-espresso dark:text-[#FAF5ED]">
            Ingredients {scale !== 1 ? `(${scale}x)` : ''}
          </h3>
          {totalCount > 0 && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                allMapped
                  ? 'border-sage/40 bg-sage-light text-sage dark:bg-sage/20 dark:text-[#A8C89B]'
                  : 'border-terracotta/30 bg-terracotta-light text-terracotta dark:bg-terracotta/20 dark:text-[#E59B84]'
              }`}
            >
              {mappedCount}/{totalCount} in steps
            </span>
          )}
        </div>
        {onCloseDrawer && (
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Close ingredients drawer"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-paper-border bg-paper-card px-3 text-xs font-semibold text-espresso transition-colors hover:border-terracotta hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#FAF5ED] lg:hidden"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Close</span>
          </button>
        )}
      </div>

      <div className="mt-4 space-y-5 tabular-nums">
        {ingredients.map((group, gIdx) => (
          <div key={gIdx}>
            {group.name && (
              <h4 className="mb-2 font-serif text-sm font-semibold text-terracotta dark:text-[#E59B84]">
                {group.name}
              </h4>
            )}
            <ul className="space-y-2">
              {group.items.map((item, iIdx) => {
                const key = `${gIdx}:${iIdx}`;
                const isDone = Boolean(checked[key]);
                const stepNums = ingredientStepMap[key] ?? [];
                const isInActiveStep = Boolean(
                  activeStepNumber && stepNums.includes(activeStepNumber),
                );

                return (
                  <li
                    key={key}
                    className={`rounded-lg transition-colors ${
                      isInActiveStep
                        ? 'border border-terracotta/40 bg-terracotta/10 px-2.5 py-2 dark:border-brass/45 dark:bg-terracotta/15'
                        : 'px-1 py-0.5'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleIngredient(key)}
                      aria-pressed={isDone}
                      className="flex w-full items-start gap-2.5 text-left text-[15px] leading-snug"
                    >
                      {isDone ? (
                        <CheckSquare
                          className="mt-0.5 h-5 w-5 shrink-0 text-sage dark:text-[#A8C89B]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className={`mt-0.5 h-5 w-5 shrink-0 ${
                            isInActiveStep ? 'text-terracotta dark:text-brass' : 'text-espresso-soft'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={
                          isDone
                            ? 'text-espresso-soft line-through dark:text-[#8E8176]'
                            : isInActiveStep
                              ? 'font-medium text-espresso dark:text-[#FFF8EE]'
                              : 'text-espresso dark:text-[#F0E8DD]'
                        }
                      >
                        {renderInlineMarkdown(scaleIngredientLine(item, scale), onNavigateRecipe)}
                      </span>
                    </button>

                    {stepNums.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-7">
                        {stepNums.map((stepNum) => {
                          const isCurrent = stepNum === activeStepNumber;
                          return (
                            <button
                              key={stepNum}
                              type="button"
                              onClick={() => onJumpToStep?.(stepNum)}
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${
                                isCurrent
                                  ? 'bg-terracotta text-white shadow-sm'
                                  : 'border border-paper-border bg-paper-card text-espresso-muted hover:border-terracotta hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#C5B8AC]'
                              }`}
                            >
                              Step {stepNum}
                            </button>
                          );
                        })}
                      </div>
                    )}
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
