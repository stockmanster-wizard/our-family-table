import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle, CheckSquare, ChevronDown, ChevronLeft, ChevronRight,
  ChevronUp, Lightbulb, ListChecks, Moon, Square, Sun, Timer, X,
} from 'lucide-react';
import type { RecipeDoc, ScaleMultiplier } from '../types/cookbook';
import { useWakeLock } from '../services/useWakeLock';
import { renderInlineMarkdown } from '../utils/markdownInline';
import { buildIngredientStepMap, extractStepTimers, getStepIngredientsForRecipe } from '../utils/stepHelper';
import { KitchenTimerWidget, type ExternalTimerTrigger } from './KitchenTimerWidget';
import { CookModeIngredientsDrawer } from './CookModeIngredientsDrawer';

interface CookModeModalProps {
  recipe: RecipeDoc;
  scale: ScaleMultiplier;
  checked: Record<string, boolean>;
  onToggleIngredient: (key: string) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onClose: () => void;
  onNavigateRecipe?: (titleKeyword: string) => void;
}

const SAFETY_KEYWORD_RE = /\b(burn|glass|hot|foil|boil|shatter|microwave)\b/i;

export function CookModeModal({
  recipe, scale, checked, onToggleIngredient,
  darkMode, onToggleDarkMode, onClose, onNavigateRecipe,
}: CookModeModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [showDrawer, setShowDrawer] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [timerTrigger, setTimerTrigger] = useState<ExternalTimerTrigger | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wakeLockActive = useWakeLock();

  const hasSafetyNote = useMemo(() => recipe.notes.some((n) => SAFETY_KEYWORD_RE.test(n)), [recipe.notes]);
  const [tipsExpanded, setTipsExpanded] = useState(hasSafetyNote);
  const steps = recipe.instructions;
  const activeStep = steps[stepIdx];
  const allStepIngredients = useMemo(() => getStepIngredientsForRecipe(recipe, scale), [recipe, scale]);
  const ingredientStepMap = useMemo(() => buildIngredientStepMap(allStepIngredients, steps), [allStepIngredients, steps]);
  const stepIngredients = allStepIngredients[stepIdx] ?? [];
  const activeStepNumber = activeStep?.number ?? stepIdx + 1;
  const stepTimers = useMemo(
    () => (activeStep ? extractStepTimers(`${activeStep.title ?? ''} ${activeStep.body}`) : []),
    [activeStep],
  );

  useEffect(() => {
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if ((e.key === 'ArrowRight' || e.key === ' ') && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        setStepIdx((i) => Math.min(steps.length - 1, i + 1));
      }
      if (e.key === 'ArrowLeft') setStepIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      prevFocus?.focus();
    };
  }, [onClose, steps.length]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Cook mode: ${recipe.title}`}
      className="fixed inset-0 z-[100] !m-0 flex h-[100dvh] w-screen flex-col overflow-hidden bg-paper text-espresso dark:bg-charcoal dark:text-[#FAF5ED]">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-paper-border bg-paper-warm/90 px-3 py-2 dark:border-charcoal-border dark:bg-charcoal-surface sm:flex-wrap sm:gap-3 sm:px-6 sm:py-3">
        <div className="flex min-w-0 items-center gap-2 sm:flex-wrap sm:gap-2.5">
          <span className="hidden rounded-full bg-terracotta px-3 py-1 text-xs font-semibold text-white sm:inline-flex">
            Cook Mode
          </span>
          <h2 className="max-w-[175px] truncate font-serif text-base font-semibold sm:max-w-none sm:text-2xl">{recipe.title}</h2>
          {scale !== 1 && (
            <span className="shrink-0 rounded-full bg-sage px-2.5 py-0.5 text-xs font-semibold tabular-nums text-white">
              {scale}x<span className="hidden sm:inline"> batch</span>
            </span>
          )}
          {wakeLockActive && (
            <span className="hidden items-center gap-1 rounded-full border border-sage/40 bg-sage-light px-2.5 py-0.5 text-xs font-semibold text-sage dark:bg-sage/20 dark:text-[#A8C89B] sm:inline-flex">
              <Sun className="h-3.5 w-3.5" aria-hidden="true" /> Screen awake
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setShowDrawer((d) => !d)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-paper-border bg-paper-card px-3 text-xs font-semibold transition-colors hover:border-terracotta dark:border-charcoal-border dark:bg-charcoal-elevated sm:min-h-[40px] sm:px-3.5"
          >
            <ListChecks className="h-3.5 w-3.5 text-terracotta dark:text-[#E59B84] sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="sm:hidden">Ingredients</span>
            <span className="hidden sm:inline">{showDrawer ? 'Hide ingredients' : 'Show ingredients'}</span>
          </button>
          <button type="button" onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark kitchen mode'}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark kitchen mode'}
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-paper-border bg-paper-card transition-colors hover:border-terracotta dark:border-charcoal-border dark:bg-charcoal-elevated sm:min-h-[40px] sm:min-w-[40px]">
            {darkMode ? <Sun className="h-4 w-4 text-brass" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button ref={closeBtnRef} type="button" onClick={onClose}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-espresso px-3 text-xs font-semibold text-paper transition-colors hover:bg-terracotta dark:bg-charcoal-elevated dark:text-[#FAF5ED] sm:min-h-[40px] sm:px-4">
            <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            <span>Exit</span>
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-8 sm:py-6">
            <div className="mx-auto w-full max-w-3xl">
              <div className="mb-4 flex flex-wrap items-center gap-2 tabular-nums">
                {steps.map((s, idx) => (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    aria-current={idx === stepIdx ? 'step' : undefined}
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-colors ${
                      idx === stepIdx
                        ? 'bg-terracotta text-white shadow-sm'
                        : idx < stepIdx
                          ? 'bg-sage text-white'
                          : 'border border-paper-border bg-paper-card text-espresso-muted dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#B9ACA0]'
                    }`}
                  >
                    {s.number}
                  </button>
                ))}
                <span className="ml-1 text-xs font-semibold uppercase tracking-wider text-espresso-soft dark:text-[#B0A397]">
                  Step {Math.min(stepIdx + 1, steps.length)} of {steps.length}
                </span>
              </div>

              {activeStep ? (
                <div className="rounded-xl border border-paper-border border-t-[3px] border-t-terracotta bg-paper-card p-5 shadow-heirloom dark:border-charcoal-border dark:border-t-brass dark:bg-charcoal-surface sm:p-7">
                  <div className="text-xs font-bold uppercase tracking-widest tabular-nums text-terracotta dark:text-[#E59B84]">
                    Step {activeStep.number}
                  </div>
                  {activeStep.title && (
                    <h3 className="mt-1 font-serif text-2xl font-semibold text-espresso dark:text-[#FFF8EE] sm:text-3xl">
                      {activeStep.title}
                    </h3>
                  )}

                  {stepIngredients.length > 0 ? (
                    <div className="mt-3.5 rounded-lg border border-paper-border bg-paper-warm/70 p-3 tabular-nums dark:border-charcoal-border dark:bg-charcoal-elevated/70">
                      <div className="mb-2 font-editorial text-xs italic text-espresso-muted dark:text-[#C5B8AC]">
                        In this step {scale !== 1 ? `(${scale}x)` : ''}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {stepIngredients.map((item) => {
                          const done = Boolean(checked[item.key]);
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => onToggleIngredient(item.key)}
                              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-left text-xs font-medium transition-colors ${
                                done
                                  ? 'border-sage/40 bg-sage-light/70 text-espresso-soft line-through dark:bg-sage/20 dark:text-[#8E8277]'
                                  : 'border-paper-border bg-paper-card text-espresso hover:border-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#F4ECE1]'
                              }`}
                            >
                              {done ? <CheckSquare className="h-3.5 w-3.5 shrink-0 text-sage" aria-hidden="true" /> : <Square className="h-3.5 w-3.5 shrink-0 text-terracotta dark:text-brass" aria-hidden="true" />}
                              {item.subQuantityLabel && (
                                <span className="shrink-0 rounded-full bg-terracotta-light px-2 py-0.5 text-xs font-semibold text-terracotta no-underline dark:bg-terracotta/30 dark:text-[#E59B84]">
                                  {item.subQuantityLabel}
                                </span>
                              )}
                              <span>{item.scaledLine}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-paper-border bg-paper-warm/70 px-3.5 py-1.5 text-xs font-medium text-espresso-muted dark:border-charcoal-border dark:bg-charcoal-elevated/70 dark:text-[#B5A89B]">
                      <span className="h-2 w-2 rounded-full bg-sage" aria-hidden="true" />
                      <span>No new ingredients in this step — prep, technique, or timing</span>
                    </div>
                  )}

                  <div className="mt-4 space-y-3 font-editorial text-lg leading-[1.68] text-espresso dark:text-[#F4ECE1] sm:text-xl">
                    {activeStep.body.split('\n').map((para, i) => (
                      <p key={i}>{renderInlineMarkdown(para, onNavigateRecipe)}</p>
                    ))}
                  </div>

                  {stepTimers.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-paper-border/80 pt-3.5 dark:border-charcoal-border">
                      {stepTimers.map((t) => (
                        <button
                          key={t.seconds}
                          type="button"
                          onClick={() => setTimerTrigger((p) => ({ seconds: t.seconds, label: t.label, seq: (p?.seq ?? 0) + 1 }))}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-terracotta/40 bg-terracotta-light px-3.5 text-xs font-semibold tabular-nums text-terracotta transition-colors hover:bg-terracotta hover:text-white dark:bg-terracotta/20 dark:text-[#E59B84] dark:hover:bg-terracotta dark:hover:text-white"
                        >
                          <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Start {t.label} timer</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="font-editorial text-xl text-espresso-muted">
                  No instructions recorded yet for this recipe.
                </p>
              )}

              {recipe.notes.length > 0 && (
                <div className="mt-4 rounded-r-md border-l-[3px] border-l-sage bg-sage-light/55 dark:border-l-brass dark:bg-charcoal-surface">
                  <button type="button" onClick={() => setTipsExpanded((v) => !v)} className="flex min-h-[44px] w-full items-center justify-between px-4 py-2.5 text-left">
                    <span className="flex items-center gap-2 text-sm font-semibold text-espresso dark:text-[#FAF5ED]">
                      {hasSafetyNote ? <AlertTriangle className="h-4 w-4 text-terracotta" aria-hidden="true" /> : <Lightbulb className="h-4 w-4 text-sage dark:text-[#A8C89B]" aria-hidden="true" />}
                      <span>Dad&apos;s tips &amp; warnings ({recipe.notes.length})</span>
                    </span>
                    {tipsExpanded ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
                  </button>
                  {tipsExpanded && (
                    <ul className="space-y-1.5 border-t border-sage/20 px-4 py-2.5 text-sm text-espresso dark:border-charcoal-border dark:text-[#E5DACB]">
                      {recipe.notes.map((note, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta" aria-hidden="true" />
                          <span>{renderInlineMarkdown(note, onNavigateRecipe)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 border-t border-paper-border bg-paper-warm/90 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] dark:border-charcoal-border dark:bg-charcoal-surface sm:px-8 sm:pt-3.5 sm:pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <KitchenTimerWidget externalTrigger={timerTrigger} />
              <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto sm:gap-2.5">
                <button
                  type="button"
                  disabled={stepIdx === 0}
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-paper-border bg-paper-card px-4 text-sm font-semibold transition-colors hover:border-terracotta disabled:opacity-40 dark:border-charcoal-border dark:bg-charcoal-elevated sm:flex-initial sm:px-6 sm:text-base"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={stepIdx >= steps.length - 1}
                  onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-terracotta px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-terracotta-hover disabled:opacity-40 sm:flex-initial sm:px-6 sm:text-base"
                >
                  <span>Next Step</span>
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </main>

        {showDrawer && (
          <CookModeIngredientsDrawer
            ingredients={recipe.ingredients} scale={scale} checked={checked}
            onToggleIngredient={onToggleIngredient} onNavigateRecipe={onNavigateRecipe}
            ingredientStepMap={ingredientStepMap} activeStepNumber={activeStepNumber}
            onCloseDrawer={() => setShowDrawer(false)}
            onJumpToStep={(stepNum) => {
              const targetIdx = steps.findIndex((s) => s.number === stepNum);
              if (targetIdx !== -1) setStepIdx(targetIdx);
            }}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}
