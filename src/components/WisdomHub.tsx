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
      {/* Editorial Intro Header */}
      <section className="grid grid-cols-1 gap-6 rounded-3xl border border-paper-border bg-paper-card p-6 shadow-heirloom dark:border-charcoal-border dark:bg-charcoal-surface lg:grid-cols-12 lg:p-8">
        <div className="flex flex-col justify-center lg:col-span-7">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-sage-light px-3 py-1 text-xs font-bold uppercase tracking-wider text-sage dark:bg-sage/25 dark:text-[#A8C89B]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>{overview.wisdomBadge}</span>
          </div>

          <h1 className="mt-4 font-serif text-3xl font-bold text-espresso dark:text-[#FFF8EE] sm:text-4xl">
            {overview.wisdomHeading}
          </h1>

          <p className="mt-3 font-editorial text-base italic leading-relaxed text-espresso-muted dark:text-[#CFC3B8] sm:text-lg">
            &ldquo;A few things I&apos;ve learned over the years from cooking for you all — usually
            by doing it the hard way first.&rdquo;
          </p>
        </div>

        {/* Aspect-Preserving Memento Strip */}
        <div className="grid grid-cols-2 gap-3 lg:col-span-5">
          {heroPhotos.slice(0, 2).map((photo) => {
            const url = assetUrl(photo.filename);
            if (!url) return null;
            return (
              <div
                key={photo.filename}
                className="photo-frame flex h-48 items-center justify-center rounded-2xl border border-paper-border p-2.5 dark:border-charcoal-border"
              >
                <img
                  src={url}
                  alt={photo.caption}
                  className="max-h-full max-w-full rounded-lg object-contain shadow-sm"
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
            className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
              selectedSection === heading
                ? 'border-terracotta bg-terracotta text-white'
                : 'border-paper-border bg-paper-card text-espresso-muted hover:border-terracotta/50 hover:text-espresso dark:border-charcoal-border dark:bg-charcoal-surface dark:text-[#CFC3B8]'
            }`}
          >
            {heading}
          </button>
        ))}
      </div>

      {/* Interactive Wisdom Sections & Cards */}
      <div className="space-y-10">
        {visibleSections.map(({ doc, section }) => {
          const Icon = sectionIcon(section.heading);
          const isSafety = section.heading.toLowerCase().includes('safety');

          return (
            <section key={`${doc.id}-${section.heading}`} className="space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-paper-border pb-3 dark:border-charcoal-border">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      isSafety
                        ? 'bg-terracotta text-white'
                        : 'bg-terracotta-light text-terracotta dark:bg-terracotta/20 dark:text-[#F09A79]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h2 className="font-serif text-2xl font-bold text-espresso dark:text-[#FFF8EE]">
                    {section.heading}
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {section.items.map((item, idx) => (
                  <article
                    key={idx}
                    className={`rounded-2xl border p-6 shadow-heirloom transition-all hover:border-terracotta/45 ${
                      isSafety
                        ? 'border-terracotta/40 bg-terracotta-light/45 dark:border-terracotta/40 dark:bg-terracotta/15'
                        : 'border-paper-border bg-paper-card dark:border-charcoal-border dark:bg-charcoal-surface'
                    }`}
                  >
                    {item.title && (
                      <h3 className="font-serif text-xl font-bold text-espresso dark:text-[#FFF8EE]">
                        {item.title}
                      </h3>
                    )}

                    {item.body && (
                      <p className="mt-2.5 font-editorial text-sm leading-relaxed text-espresso/90 dark:text-[#E2D7C8] sm:text-base">
                        {renderInlineMarkdown(item.body)}
                      </p>
                    )}

                    {item.bullets.length > 0 && (
                      <ul className="mt-3 space-y-2 border-t border-paper-border/70 pt-3 text-sm text-espresso-muted dark:border-charcoal-border dark:text-[#D5C9BD]">
                        {item.bullets.map((b, bIdx) => (
                          <li key={bIdx} className="flex gap-2">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta" />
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
            <div className="flex items-center justify-between gap-3 border-b border-paper-border pb-3 dark:border-charcoal-border">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sage-light text-sage dark:bg-sage/25 dark:text-[#A8C89B]">
                  <BookOpen className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-serif text-2xl font-bold text-espresso dark:text-[#FFF8EE]">
                    Kitchen Terms Translated
                  </h2>
                  <p className="text-xs text-espresso-soft dark:text-[#A5988C]">
                    Plain-English guide to recipe lingo — also available as inline tooltips while cooking
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {overview.glossary.map((entry) => (
                <article
                  key={entry.term}
                  className="rounded-2xl border border-paper-border bg-paper-card p-5 shadow-heirloom transition-all hover:border-terracotta/45 dark:border-charcoal-border dark:bg-charcoal-surface"
                >
                  <h3 className="font-serif text-lg font-bold text-terracotta dark:text-[#F09A79]">
                    {entry.term}
                  </h3>
                  <p className="mt-1.5 font-editorial text-sm leading-relaxed text-espresso/90 dark:text-[#E2D7C8]">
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
