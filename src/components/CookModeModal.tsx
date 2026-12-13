import { useEffect, useMemo, useState } from 'react';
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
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
    };
  }, [onClose, steps.length]);

  return createPortal(
    <div className="fixed inset-0 z-[100] !m-0 flex h-[100dvh] w-screen flex-col overflow-hidden bg-paper text-espresso dark:bg-charcoal dark:text-[#FAF3E8]">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-paper-border bg-paper-warm/90 px-3 py-2 dark:border-charcoal-border dark:bg-charcoal-surface sm:flex-wrap sm:gap-3 sm:px-6 sm:py-3">
        <div className="flex min-w-0 items-center gap-2 sm:flex-wrap sm:gap-2.5">
          <span className="hidden rounded-full bg-terracotta px-3 py-1 text-xs font-bold uppercase tracking-wider text-white sm:inline-flex">
            Cook Mode
          </span>
          <h2 className="max-w-[175px] truncate font-serif text-base font-bold sm:max-w-none sm:text-2xl">{recipe.title}</h2>
          {scale !== 1 && (
            <span className="shrink-0 rounded-full bg-sage px-2 py-0.5 text-[11px] font-bold text-white sm:px-2.5 sm:text-xs">
              {scale}x<span className="hidden sm:inline"> Batch</span>
            </span>
          )}
          {wakeLockActive && (
            <span className="hidden items-center gap-1 rounded-full border border-sage/40 bg-sage-light px-2.5 py-0.5 text-[11px] font-semibold text-sage dark:bg-sage/20 dark:text-[#A8C89B] sm:inline-flex">
              <Sun className="h-3 w-3" /> Screen Awake
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setShowDrawer((d) => !d)}
            className="inline-flex items-center gap-1.5 rounded-full border border-paper-border bg-paper-card px-2.5 py-1.5 text-xs font-semibold hover:border-terracotta dark:border-charcoal-border dark:bg-charcoal-elevated sm:px-3.5 sm:py-2"
          >
            <ListChecks className="h-3.5 w-3.5 text-terracotta sm:h-4 sm:w-4" />
            <span className="sm:hidden">Ingredients</span>
            <span className="hidden sm:inline">{showDrawer ? 'Hide Ingredients' : 'Show Ingredients'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="rounded-full border border-paper-border bg-paper-card p-1.5 hover:border-terracotta dark:border-charcoal-border dark:bg-charcoal-elevated sm:p-2"
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-full bg-espresso px-2.5 py-1.5 text-xs font-semibold text-paper hover:bg-terracotta dark:bg-charcoal-elevated dark:text-[#FAF3E8] sm:px-4 sm:py-2"
          >
            <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Exit</span>
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-8 sm:py-6">
            <div className="mx-auto w-full max-w-3xl">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {steps.map((s, idx) => (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-all ${
                      idx === stepIdx
                        ? 'scale-110 bg-terracotta text-white shadow-md'
                        : idx < stepIdx
                          ? 'bg-sage text-white'
                          : 'border border-paper-border bg-paper-card text-espresso-muted dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#B9ACA0]'
                    }`}
                  >
                    {s.number}
                  </button>
                ))}
                <span className="ml-2 text-sm font-medium text-espresso-soft dark:text-[#A89B8E]">
                  Step {Math.min(stepIdx + 1, steps.length)} of {steps.length}
                </span>
              </div>

              {activeStep ? (
                <div className="rounded-3xl border-2 border-terracotta/40 bg-paper-card p-5 shadow-heirloom-lg dark:border-terracotta/50 dark:bg-charcoal-surface sm:p-7">
                  <div className="text-xs font-bold uppercase tracking-widest text-terracotta">
                    Step {activeStep.number}
                  </div>
                  {activeStep.title && (
                    <h3 className="mt-1 font-serif text-2xl font-bold text-espresso dark:text-[#FFF8EE] sm:text-3xl">
                      {activeStep.title}
                    </h3>
                  )}

                  {stepIngredients.length > 0 ? (
                    <div className="mt-3.5 rounded-2xl border border-paper-border bg-paper-warm/70 p-3 dark:border-charcoal-border dark:bg-charcoal-elevated/70">
                      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-espresso-soft dark:text-[#B5A89B]">
                        In This Step {scale !== 1 ? `(${scale}x)` : ''}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {stepIngredients.map((item) => {
                          const done = Boolean(checked[item.key]);
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => onToggleIngredient(item.key)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-left text-xs font-medium transition-colors ${
                                done
                                  ? 'border-sage/40 bg-sage-light/70 text-espresso-soft line-through dark:bg-sage/20 dark:text-[#8E8277]'
                                  : 'border-paper-border bg-paper-card text-espresso hover:border-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#F4ECE1]'
                              }`}
                            >
                              {done ? <CheckSquare className="h-3.5 w-3.5 shrink-0 text-sage" /> : <Square className="h-3.5 w-3.5 shrink-0 text-terracotta" />}
                              {item.subQuantityLabel && (
                                <span className="shrink-0 rounded-full bg-terracotta/15 px-2 py-0.5 text-[11px] font-bold text-terracotta no-underline dark:bg-terracotta/30 dark:text-[#F6B296]">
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
                    <div className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-paper-border bg-paper-warm/70 px-3.5 py-1.5 text-xs font-medium text-espresso-soft dark:border-charcoal-border dark:bg-charcoal-elevated/70 dark:text-[#B5A89B]">
                      <span className="h-2 w-2 rounded-full bg-sage" />
                      <span>No new ingredients in this step — prep, technique, or timing</span>
                    </div>
                  )}

                  <div className="mt-4 space-y-3 font-editorial text-lg leading-relaxed text-espresso dark:text-[#F4ECE1] sm:text-xl sm:leading-relaxed">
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
                          className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/40 bg-terracotta-light px-3.5 py-1.5 text-xs font-bold text-terracotta transition-colors hover:bg-terracotta hover:text-white dark:bg-terracotta/20 dark:text-[#F09A79] dark:hover:bg-terracotta dark:hover:text-white"
                        >
                          <Timer className="h-3.5 w-3.5" />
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
                <div className="mt-4 rounded-2xl border border-sage/35 bg-sage-light/55 dark:border-sage/35 dark:bg-sage/15">
                  <button type="button" onClick={() => setTipsExpanded((v) => !v)} className="flex w-full items-center justify-between px-4 py-2.5 text-left">
                    <span className="flex items-center gap-2 text-sm font-bold text-espresso dark:text-[#FAF3E8]">
                      {hasSafetyNote ? <AlertTriangle className="h-4 w-4 text-terracotta" /> : <Lightbulb className="h-4 w-4 text-sage dark:text-[#A8C89B]" />}
                      <span>Dad&apos;s Tips &amp; Warnings ({recipe.notes.length})</span>
                    </span>
                    {tipsExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  {tipsExpanded && (
                    <ul className="space-y-1.5 border-t border-sage/20 px-4 py-2.5 text-sm text-espresso/90 dark:text-[#E5DACB]">
                      {recipe.notes.map((note, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta" />
                          <span>{renderInlineMarkdown(note, onNavigateRecipe)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 border-t border-paper-border bg-paper-warm/90 px-3 py-2.5 dark:border-charcoal-border dark:bg-charcoal-surface sm:px-8 sm:py-3.5">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <KitchenTimerWidget externalTrigger={timerTrigger} />
              <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto sm:gap-2.5">
                <button
                  type="button"
                  disabled={stepIdx === 0}
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-paper-border bg-paper-card px-4 py-2.5 text-sm font-semibold transition-colors hover:border-terracotta disabled:opacity-40 dark:border-charcoal-border dark:bg-charcoal-elevated sm:flex-initial sm:px-6 sm:py-3 sm:text-base"
                >
                  <ChevronLeft className="h-5 w-5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={stepIdx >= steps.length - 1}
                  onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-terracotta px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-terracotta-hover disabled:opacity-40 sm:flex-initial sm:px-6 sm:py-3 sm:text-base"
                >
                  <span>Next Step</span>
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </main>

        {showDrawer && (
          <CookModeIngredientsDrawer
            ingredients={recipe.ingredients}
            scale={scale}
            checked={checked}
            onToggleIngredient={onToggleIngredient}
            onNavigateRecipe={onNavigateRecipe}
            ingredientStepMap={ingredientStepMap}
            activeStepNumber={activeStepNumber}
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
