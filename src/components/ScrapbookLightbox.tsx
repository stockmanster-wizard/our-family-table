import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import type { ScrapbookEntry } from '../types/cookbook';

interface ScrapbookLightboxProps {
  entry: ScrapbookEntry;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onOpenRecipe: (filename: string, folder: 'Recipes' | 'Tips') => void;
}

export function ScrapbookLightbox({
  entry,
  onClose,
  onPrev,
  onNext,
  onOpenRecipe,
}: ScrapbookLightboxProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      prevFocus?.focus();
    };
  }, [onClose, onPrev, onNext]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo lightbox"
      className="fixed inset-0 z-[100] !m-0 flex h-[100dvh] w-screen items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-8"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-paper-border/30 bg-paper-card shadow-2xl dark:border-charcoal-border dark:bg-charcoal-surface"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-paper-border px-5 py-2.5 dark:border-charcoal-border">
          <span className="font-editorial text-sm italic text-terracotta dark:text-[#E59B84]">
            {entry.kind === 'dish' ? 'The food' : 'Family & friends'}
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close lightbox"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-espresso-muted transition-colors hover:bg-paper-warm hover:text-espresso dark:text-[#CFC3B8] dark:hover:bg-charcoal-elevated"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Full Uncropped Photo Stage */}
        <div className="photo-frame relative flex min-h-0 flex-1 items-center justify-center p-4 sm:p-6">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous photo"
            className="absolute left-3 top-1/2 z-10 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-full bg-paper/95 text-espresso shadow-md transition-colors hover:bg-terracotta hover:text-white dark:bg-charcoal/90 dark:text-[#FAF5ED]"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <img
            src={entry.url}
            alt={entry.caption || entry.linkedRecipes[0]?.title || 'Family kitchen photo'}
            className="max-h-[65vh] w-auto max-w-full rounded-[3px] object-contain shadow-lg"
          />

          <button
            type="button"
            onClick={onNext}
            aria-label="Next photo"
            className="absolute right-3 top-1/2 z-10 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-full bg-paper/95 text-espresso shadow-md transition-colors hover:bg-terracotta hover:text-white dark:bg-charcoal/90 dark:text-[#FAF5ED]"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Caption & Linked Recipes */}
        {(Boolean(entry.caption) || entry.linkedRecipes.length > 0) && (
          <div className="flex flex-col gap-3 border-t border-paper-border bg-paper-card px-6 py-4 dark:border-charcoal-border dark:bg-charcoal-surface sm:flex-row sm:items-center sm:justify-between">
            {Boolean(entry.caption) && (
              <p className="font-editorial text-base italic text-espresso dark:text-[#FAF5ED]">
                {entry.caption}
              </p>
            )}

            {entry.linkedRecipes.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {entry.linkedRecipes.map((link) => (
                  <button
                    key={link.filename}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRecipe(link.filename, link.folder);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-terracotta px-4 text-xs font-semibold text-white transition-colors hover:bg-terracotta-hover"
                  >
                    <span>Open {link.title}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
