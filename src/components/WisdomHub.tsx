import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Flame,
  Package,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { assetUrl, type CookbookOverview, type RecipeDoc, type WisdomSection } from '../types/cookbook';
import { renderInlineMarkdown } from '../utils/markdownInline';

interface WisdomHubProps {
  overview: CookbookOverview;
  recipes: RecipeDoc[];
  tips: RecipeDoc[];
}

function sectionIcon(heading: string) {
  const lower = heading.toLowerCase();
  if (lower.includes('safety') || lower.includes('survival')) return AlertTriangle;
  if (lower.includes('knife') || lower.includes('technique')) return Utensils;
  if (lower.includes('pantry')) return Package;
  if (lower.includes('basic')) return Flame;
  return Sparkles;
}

export function WisdomHub({ overview, recipes, tips }: WisdomHubProps) {
  const wisdomDocs = useMemo(() => {
    const kitchenRules = tips.find((t) => t.filename.toLowerCase().includes('wisdom'));
    const pantryDoc = recipes.find((r) => r.filename.toLowerCase().includes('pantry'));
    return [kitchenRules, pantryDoc].filter((d): d is RecipeDoc => Boolean(d));
  }, [recipes, tips]);

  const [selectedSection, setSelectedSection] = useState<string>('All');

  const combinedSections = useMemo(() => {
    const list: Array<{ doc: RecipeDoc; section: WisdomSection }> = [];
    for (const doc of wisdomDocs) {
      for (const section of doc.wisdomSections) {
        list.push({ doc, section });
      }
    }
    return list;
  }, [wisdomDocs]);

  const GLOSSARY_SECTION_LABEL = 'Kitchen Terms Translated';

  const sectionHeadings = useMemo(() => {
    const base = ['All', ...combinedSections.map((entry) => entry.section.heading)];
    if (overview.glossary.length > 0) {
      base.push(GLOSSARY_SECTION_LABEL);
    }
    return base;
  }, [combinedSections, overview.glossary.length]);

  const showGlossarySection =
    overview.glossary.length > 0 &&
    (selectedSection === 'All' || selectedSection === GLOSSARY_SECTION_LABEL);

  const visibleSections =
    selectedSection === 'All'
      ? combinedSections
      : combinedSections.filter((entry) => entry.section.heading === selectedSection);

  const heroPhotos = useMemo(() => {
    const seen = new Set<string>();
    const photos: Array<{ filename: string; caption: string }> = [];
    for (const doc of wisdomDocs) {
      for (const asset of doc.galleryAssets) {
        if (!seen.has(asset)) {
          seen.add(asset);
          photos.push({ filename: asset, caption: doc.title });
        }
      }
    }
    return photos;
  }, [wisdomDocs]);

  return (
    <div className="space-y-8 pb-12">
      {/* Open-Parchment Editorial Intro Header */}
      <section className="grid grid-cols-1 items-center gap-7 border-b border-paper-border pb-7 dark:border-charcoal-border lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="font-editorial text-sm italic text-terracotta dark:text-[#E59B84] sm:text-[15px]">
            {overview.wisdomBadge}
          </p>

          <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-espresso dark:text-[#FFF8EE] sm:text-4xl">
            {overview.wisdomHeading}
          </h1>

          <p className="mt-3 max-w-xl font-editorial text-base italic leading-[1.65] text-espresso-muted dark:text-[#CFC3B8] sm:text-[17px]">
            &ldquo;A few things I&apos;ve learned over the years from cooking for you all — usually
            by doing it the hard way first.&rdquo;
          </p>
        </div>

        {/* Physical Print Memento Strip */}
        <div className="grid grid-cols-2 gap-3 lg:col-span-5">
          {heroPhotos.slice(0, 2).map((photo) => {
            const url = assetUrl(photo.filename);
            if (!url) return null;
            return (
              <div
                key={photo.filename}
                className="print-photo-mat flex h-48 items-center justify-center"
              >
                <img
                  src={url}
                  alt={photo.caption}
                  className="max-h-full max-w-full rounded-[2px] object-contain"
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Section Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {sectionHeadings.map((heading) => (
          <button
            key={heading}
            type="button"
            onClick={() => setSelectedSection(heading)}
            aria-pressed={selectedSection === heading}
            className={`min-h-[40px] rounded-full border px-4 text-xs font-semibold transition-colors sm:text-sm ${
              selectedSection === heading
                ? 'border-terracotta bg-terracotta text-white'
                : 'border-paper-border bg-paper-card text-espresso-muted hover:border-terracotta hover:text-espresso dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#CFC3B8] dark:hover:border-brass dark:hover:text-[#FAF5ED]'
            }`}
          >
            {heading === 'All' ? 'All topics' : heading}
          </button>
        ))}
      </div>

      {/* Wisdom Sections & Cards */}
      <div className="space-y-10">
        {visibleSections.map(({ doc, section }) => {
          const Icon = sectionIcon(section.heading);
          const isSafety = section.heading.toLowerCase().includes('safety');

          return (
            <section key={`${doc.id}-${section.heading}`} className="space-y-4">
              <div className="flex items-center gap-2.5 border-b border-paper-border pb-3 dark:border-charcoal-border">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    isSafety
                      ? 'bg-terracotta text-white'
                      : 'bg-terracotta-light text-terracotta dark:bg-terracotta/20 dark:text-[#E59B84]'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="font-serif text-2xl font-semibold text-espresso dark:text-[#FFF8EE]">
                  {section.heading}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {section.items.map((item, idx) => (
                  <article
                    key={idx}
                    className={`rounded-lg border p-6 transition-colors ${
                      isSafety
                        ? 'border-paper-border border-l-[3px] border-l-terracotta bg-terracotta-light/55 dark:border-charcoal-border dark:border-l-terracotta dark:bg-terracotta/15'
                        : 'border-paper-border border-t-[3px] border-t-brass/80 bg-paper-card dark:border-charcoal-border dark:border-t-brass/60 dark:bg-charcoal-surface'
                    }`}
                  >
                    {item.title && (
                      <h3 className="font-serif text-xl font-semibold text-espresso dark:text-[#FFF8EE]">
                        {item.title}
                      </h3>
                    )}

                    {item.body && (
                      <p className="mt-2.5 font-editorial text-sm leading-[1.68] text-espresso dark:text-[#E2D7C8] sm:text-base">
                        {renderInlineMarkdown(item.body)}
                      </p>
                    )}

                    {item.bullets.length > 0 && (
                      <ul className="mt-3 space-y-2 border-t border-paper-border/80 pt-3 text-sm text-espresso-muted dark:border-charcoal-border dark:text-[#D5C9BD]">
                        {item.bullets.map((b, bIdx) => (
                          <li key={bIdx} className="flex gap-2">
                            <span
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta dark:bg-brass"
                              aria-hidden="true"
                            />
                            <span>{renderInlineMarkdown(b)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            </section>
          );
        })}

        {showGlossarySection && (
          <section className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-paper-border pb-3 dark:border-charcoal-border">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage-light text-sage dark:bg-sage/25 dark:text-[#A8C89B]">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-espresso dark:text-[#FFF8EE]">
                  Kitchen Terms Translated
                </h2>
                <p className="text-xs text-espresso-soft dark:text-[#B0A397]">
                  Plain-English guide to recipe lingo — also available as inline tooltips while cooking
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {overview.glossary.map((entry) => (
                <article
                  key={entry.term}
                  className="rounded-lg border border-paper-border bg-paper-card p-5 transition-colors hover:border-terracotta dark:border-charcoal-border dark:bg-charcoal-surface dark:hover:border-brass"
                >
                  <h3 className="font-serif text-lg font-semibold text-terracotta dark:text-[#E59B84]">
                    {entry.term}
                  </h3>
                  <p className="mt-1.5 font-editorial text-sm leading-relaxed text-espresso dark:text-[#E2D7C8]">
                    {entry.definition}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
