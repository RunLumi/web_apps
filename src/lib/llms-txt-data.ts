import { activeLocales, categoriesForLocale, getToolCopy, toolsForLocale } from './catalog';
import { getCategoryPack, getSiteUi } from './i18n/ui';
import { buildLlmsTxt, type LlmsTxtInput } from './llms-txt';
import type { LocaleId } from './model';

/** Gathers one locale's localized copy from the catalog and its site packs (build time only). */
export function llmsTxtInput(lang: LocaleId): LlmsTxtInput {
  const site = getSiteUi(lang);
  const categoryPack = getCategoryPack(lang);
  return {
    lang,
    siteName: 'Lumi Web Apps',
    tagline: site.home.tagline,
    homeTitle: site.home.title,
    labels: {
      languages: site.footer.languagesHeading,
      sitemap: site.footer.sitemap,
      localeSitemap: site.footer.localeSitemap,
    },
    categories: categoriesForLocale(lang).map((id) => ({
      id,
      name: categoryPack[id].name,
      summary: categoryPack[id].summary,
    })),
    tools: toolsForLocale(lang).map((tool) => {
      const copy = getToolCopy(tool, lang);
      return { slug: tool.slug, category: tool.category, name: copy.name, summary: copy.summary };
    }),
    languages: activeLocales,
  };
}

export function llmsTxtResponse(lang: LocaleId): Response {
  return new Response(buildLlmsTxt(llmsTxtInput(lang)), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
