import { useEffect } from 'react';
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
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, onPrev, onNext]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] !m-0 flex h-[100dvh] w-screen items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-8"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-paper-border/30 bg-paper-card shadow-2xl dark:border-charcoal-border dark:bg-charcoal-surface"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-paper-border px-5 py-3 dark:border-charcoal-border">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-terracotta-light px-2.5 py-0.5 text-xs font-bold text-terracotta dark:bg-terracotta/25 dark:text-[#F09A79]">
              {entry.kind === 'dish' ? 'The Food' : 'Family & Friends'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lightbox"
            className="rounded-full p-1.5 text-espresso-muted hover:bg-paper-warm hover:text-espresso dark:text-[#CFC3B8] dark:hover:bg-charcoal-elevated"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Full Uncropped Photo Stage */}
        <div className="photo-frame relative flex min-h-0 flex-1 items-center justify-center p-4 sm:p-6">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous photo"
            className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-paper/90 p-2.5 text-espresso shadow-md transition-transform hover:scale-105 dark:bg-charcoal/90 dark:text-[#FAF3E8]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <img
            src={entry.url}
            alt={entry.caption || entry.linkedRecipes[0]?.title || 'Family kitchen photo'}
            className="max-h-[65vh] w-auto max-w-full rounded-xl object-contain shadow-lg"
          />

          <button
            type="button"
            onClick={onNext}
            aria-label="Next photo"
            className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-paper/90 p-2.5 text-espresso shadow-md transition-transform hover:scale-105 dark:bg-charcoal/90 dark:text-[#FAF3E8]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Caption & Linked Recipes */}
        {(Boolean(entry.caption) || entry.linkedRecipes.length > 0) && (
          <div className="flex flex-col gap-3 border-t border-paper-border bg-paper-card px-6 py-4 dark:border-charcoal-border dark:bg-charcoal-surface sm:flex-row sm:items-center sm:justify-between">
            {Boolean(entry.caption) && (
              <p className="font-editorial text-base italic text-espresso dark:text-[#FAF3E8]">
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
                    className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-terracotta-hover"
                  >
                    <span>Open {link.title}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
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
