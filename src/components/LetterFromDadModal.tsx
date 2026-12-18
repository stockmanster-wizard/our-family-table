import { useEffect } from 'react';
import { BookHeart, X } from 'lucide-react';
import type { LetterFromDad } from '../types/cookbook';
import { renderInlineMarkdown } from '../utils/markdownInline';

interface LetterFromDadModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  letter: LetterFromDad;
}

export function LetterFromDadModal({
  open,
  onClose,
  title,
  subtitle,
  letter,
}: LetterFromDadModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Letter from Dad"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/65 p-4 backdrop-blur-sm dark:bg-black/75"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-paper-border bg-paper-card p-6 shadow-heirloom-lg dark:border-charcoal-border dark:bg-charcoal-surface sm:p-10"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close letter"
          className="absolute right-4 top-4 rounded-full border border-paper-border bg-paper p-2 text-espresso-muted transition-colors hover:border-terracotta/50 hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal dark:text-[#CFC3B8]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/25 bg-terracotta-light px-3 py-1 text-xs font-semibold uppercase tracking-widest text-terracotta dark:border-terracotta/35 dark:bg-terracotta/20 dark:text-[#F09A79]">
          <BookHeart className="h-3.5 w-3.5" />
          <span>Letter from Dad</span>
        </div>

        <h2 className="mt-4 font-serif text-3xl font-bold text-espresso dark:text-[#FFF8EE]">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 font-editorial text-sm italic text-espresso-muted dark:text-[#BFB3A8]">
            {subtitle}
          </p>
        )}

        <div className="mt-6 space-y-4 rounded-2xl border border-paper-border border-l-4 border-l-terracotta bg-paper-warm/70 p-5 font-editorial text-base leading-relaxed text-espresso dark:border-charcoal-border dark:border-l-terracotta dark:bg-charcoal/70 dark:text-[#F0E6D8] sm:p-7 sm:text-lg">
          {letter.paragraphs.map((paragraph, idx) => (
            <p key={idx}>{renderInlineMarkdown(paragraph)}</p>
          ))}
          {letter.signoff && (
            <p className="pt-2 text-right font-serif text-xl italic text-terracotta dark:text-[#F09A79]">
              {letter.signoff}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
