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
    <aside className="max-h-[38vh] w-full shrink-0 overflow-y-auto border-t border-paper-border bg-paper-warm/70 p-5 dark:border-charcoal-border dark:bg-charcoal-surface/90 lg:max-h-none lg:w-96 lg:border-l lg:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-serif text-xl font-bold text-espresso dark:text-[#FAF3E8]">
            Ingredients {scale !== 1 ? `(${scale}x)` : ''}
          </h3>
          {totalCount > 0 && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                allMapped
                  ? 'border-sage/40 bg-sage-light text-sage dark:bg-sage/20 dark:text-[#A8C89B]'
                  : 'border-terracotta/30 bg-terracotta-light text-terracotta dark:bg-terracotta/20 dark:text-[#F09A79]'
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
            className="inline-flex items-center gap-1 rounded-full border border-paper-border bg-paper-card px-2.5 py-1 text-xs font-semibold text-espresso hover:border-terracotta hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#FAF3E8] lg:hidden"
          >
            <X className="h-3.5 w-3.5" />
            <span>Close</span>
          </button>
        )}
      </div>

      <div className="mt-4 space-y-5">
        {ingredients.map((group, gIdx) => (
          <div key={gIdx}>
            {group.name && (
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-terracotta">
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
                    className={`rounded-xl transition-colors ${
                      isInActiveStep
                        ? 'border border-terracotta/45 bg-terracotta/10 px-2.5 py-2 dark:border-terracotta/50 dark:bg-terracotta/15'
                        : 'px-1 py-0.5'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleIngredient(key)}
                      className="flex w-full items-start gap-2.5 text-left text-base leading-snug"
                    >
                      {isDone ? (
                        <CheckSquare className="mt-0.5 h-5 w-5 shrink-0 text-sage" />
                      ) : (
                        <Square
                          className={`mt-0.5 h-5 w-5 shrink-0 ${
                            isInActiveStep ? 'text-terracotta' : 'text-espresso-soft'
                          }`}
                        />
                      )}
                      <span
                        className={
                          isDone
                            ? 'text-espresso-soft line-through dark:text-[#7E7268]'
                            : isInActiveStep
                              ? 'font-medium text-espresso dark:text-[#FFF8EE]'
                              : 'text-espresso dark:text-[#F0E8DD]'
                        }
                      >
                        {renderInlineMarkdown(scaleIngredientLine(item, scale), onNavigateRecipe)}
                      </span>
                    </button>

                    {stepNums.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1 pl-7">
                        {stepNums.map((stepNum) => {
                          const isCurrent = stepNum === activeStepNumber;
                          return (
                            <button
                              key={stepNum}
                              type="button"
                              onClick={() => onJumpToStep?.(stepNum)}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors ${
                                isCurrent
                                  ? 'bg-terracotta text-white shadow-sm'
                                  : 'border border-paper-border bg-paper-card text-espresso-soft hover:border-terracotta hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal-elevated dark:text-[#B5A89B]'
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
