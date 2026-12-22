import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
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
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocus?.focus();
    };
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
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-paper-border bg-paper-card p-6 shadow-heirloom-lg dark:border-charcoal-border dark:bg-charcoal-surface sm:p-10"
      >
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Close letter"
          className="absolute right-4 top-4 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-paper-border bg-paper text-espresso-muted transition-colors hover:border-terracotta hover:text-terracotta dark:border-charcoal-border dark:bg-charcoal dark:text-[#CFC3B8]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <p className="font-editorial text-sm italic text-terracotta dark:text-[#E59B84]">
          Letter from Dad
        </p>

        <h2 className="mt-1.5 font-serif text-3xl font-semibold text-espresso dark:text-[#FFF8EE]">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 font-editorial text-sm italic text-espresso-muted dark:text-[#BFB3A8]">
            {subtitle}
          </p>
        )}

        <div className="mt-6 space-y-4 rounded-r-md border-l-[3px] border-l-brass bg-paper-warm p-5 font-editorial text-base leading-[1.68] text-espresso dark:bg-charcoal/80 dark:text-[#F0E6D8] sm:p-7 sm:text-lg">
          {letter.paragraphs.map((paragraph, idx) => (
            <p key={idx}>{renderInlineMarkdown(paragraph)}</p>
          ))}
          {letter.signoff && (
            <p className="pt-2 text-right font-serif text-xl italic text-terracotta dark:text-[#E59B84]">
              {letter.signoff}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
