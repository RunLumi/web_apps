import {
  categoryIds,
  categoryList,
  getCategory,
  isCategoryId,
  type CategoryId,
  type SchemaApplicationCategory,
} from './categories.ts';
import {
  defaultLocale,
  getLocale,
  isAdsenseEligible,
  isLocaleId,
  isRtlLocale,
  localeIds,
  locales,
  type LocaleDefinition,
  type LocaleId,
  type LocaleTier,
} from './i18n/locales.ts';
import type { ControlsUi } from './i18n/ui.ts';

export {
  categoryIds,
  categoryList,
  defaultLocale,
  getCategory,
  getLocale,
  isAdsenseEligible,
  isCategoryId,
  isLocaleId,
  isRtlLocale,
  localeIds,
  locales,
};
export type { CategoryId, LocaleDefinition, LocaleId, LocaleTier, SchemaApplicationCategory };

export type Lang = LocaleId;
export type Group = CategoryId;
export const groupKeys = categoryIds;

export type FaqItem = {
  q: string;
  a: string;
};

export type AppLocaleCopy = {
  name: string;
  h1?: string;
  title: string;
  summary: string;
  description: string;
  keywords: string;
  steps: string[];
  example: string;
  faqs: FaqItem[];
  ui: Record<string, string>;
};

export type Meta = {
  published: boolean;
  category: CategoryId;
  tags: string[];
  order: number;
  icon: string;
  schemaCategory?: SchemaApplicationCategory;
};

export type Tool = Meta & {
  slug: string;
  locales: Partial<Record<LocaleId, AppLocaleCopy>>;
  availableLocales: LocaleId[];
};

export type Card = {
  slug: string;
  category: CategoryId;
  icon: string;
  name: string;
  summary: string;
  keywords: string;
  tags: string[];
};

export type AppProps<Ui extends Record<string, string> = Record<string, string>> = {
  lang: LocaleId;
  ui: Ui;
  common: ControlsUi;
};

export type DirectorySection<T = Tool> = {
  path: string;
  category?: CategoryId;
  page: number;
  pages: number;
  total: number;
  items: T[];
};

export const pageSize = 24;
export const origin = 'https://runlumi.app';
export const base = '/webapps';
// Appended to every page <title>. Brand only: the header's localized site.brandSuffix stays in
// the header, and no English descriptor is added to non-English titles.
export const titleBrandSuffix = ' | Lumi';

export const reservedSlugs: ReadonlySet<string> = new Set([
  ...localeIds,
  'category',
  'page',
  'sitemaps',
  'og',
  'icons',
  'brand',
  '404',
  'index',
]);

export const url = (lang: LocaleId, path = ''): string => {
  const prefix = getLocale(lang).urlPrefix;
  return base + (prefix ? '/' + prefix : '') + (path ? '/' + path : '');
};

export const routeParam = (lang: LocaleId, path = ''): string | undefined =>
  url(lang, path).slice(base.length + 1) || undefined;

export const browse = (category?: CategoryId, page = 1): string =>
  [category && 'category/' + category, page > 1 && 'page/' + page].filter(Boolean).join('/');

export const abs = (path: string): string => new URL(path, origin).href;

/**
 * Shared OG image path per canonical route (not per locale), keeping total PNGs
 * at ~513 for 500 apps + 12 categories + home instead of 43,000+ across 86 locales.
 */
export function ogImageKey(path = ''): string {
  if (!path || path.startsWith('page/')) return 'index';
  if (path.startsWith('category/')) {
    const [, category] = path.split('/');
    return 'category-' + category;
  }
  return path.replaceAll('/', '-');
}

export const ogImagePath = (path = ''): string => `${base}/og/${ogImageKey(path)}.png`;
export const localeSitemapPath = (lang: LocaleId): string => `${base}/sitemaps/${lang}.xml`;
/** The locale's own llms.txt: /webapps/llms.txt for English, /webapps/<locale>/llms.txt otherwise. */
export const llmsTxtPath = (lang: LocaleId): string => url(lang, 'llms.txt');
export const catalogJsonPath = (lang: LocaleId): string => `${base}/catalog-${lang}.json`;

export function directories<T extends { category: CategoryId }>(tools: T[]): DirectorySection<T>[] {
  return [undefined, ...categoryIds].flatMap((category) => {
    const members = category ? tools.filter((t) => t.category === category) : tools;
    const pages = Math.ceil(members.length / pageSize);
    return Array.from({ length: pages }, (_, i) => ({
      path: browse(category, i + 1),
      category,
      page: i + 1,
      pages,
      total: members.length,
      items: members.slice(i * pageSize, (i + 1) * pageSize),
    }));
  });
}

/**
 * Computes topically related tools using category match + shared tag overlap
 * to build a strong internal-linking mesh across 500+ tools.
 */
export function relatedTools<
  T extends { slug: string; category: CategoryId; tags: string[]; order: number },
>(tool: T, all: readonly T[], limit = 6): T[] {
  const tagSet = new Set(tool.tags);
  return all
    .filter((candidate) => candidate.slug !== tool.slug)
    .map((candidate) => {
      let score = candidate.category === tool.category ? 3 : 0;
      for (const tag of candidate.tags) {
        if (tagSet.has(tag)) score += 2;
      }
      return { candidate, score };
    })
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.candidate.order - b.candidate.order ||
        a.candidate.slug.localeCompare(b.candidate.slug),
    )
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}

const noSpaceScriptPattern = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

export function normalizeSearchText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/ł/g, 'l')
    .replace(/ß/g, 'ss')
    .replace(/ı/g, 'i')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function searchCards(
  cards: Card[],
  query: string,
  lang: LocaleId,
  categoryLabels?: Partial<Record<CategoryId, string>>,
): Card[] {
  const phrase = normalizeSearchText(query);
  if (!phrase) return cards;

  const locale = getLocale(lang);
  const useSubstringMode = Boolean(locale.noWordSpaces) || noSpaceScriptPattern.test(phrase);
  const compactPhrase = phrase.replaceAll(' ', '');

  const words = phrase.split(' ');
  const last = words.pop()!;
  const results: { card: Card; rank: number }[] = [];

  for (const card of cards) {
    const name = normalizeSearchText(card.name);
    const categoryLabel = categoryLabels?.[card.category] ?? card.category;
    const terms = normalizeSearchText(
      [name, card.slug, card.keywords, card.tags.join(' '), card.summary, categoryLabel].join(' '),
    );

    if (useSubstringMode) {
      const compactName = name.replaceAll(' ', '');
      const compactTerms = terms.replaceAll(' ', '');
      if (!compactTerms.includes(compactPhrase)) continue;
      const rank =
        compactName === compactPhrase
          ? 0
          : compactName.startsWith(compactPhrase)
            ? 1
            : compactName.includes(compactPhrase)
              ? 2
              : 3;
      results.push({ card, rank });
      continue;
    }

    // Match completed short words exactly ("phu de" must not match "phút đếm").
    // Keep prefix search for the word being typed and longer stems like "compress".
    const tokens = terms.split(' ');
    if (!tokens.some((t) => t.startsWith(last))) continue;
    if (
      !words.every((word) =>
        word.length <= 3 ? tokens.includes(word) : tokens.some((t) => t.startsWith(word)),
      )
    ) {
      continue;
    }

    const rank =
      name === phrase
        ? 0
        : name.startsWith(phrase)
          ? 1
          : name.includes(' ' + phrase)
            ? 2
            : terms.includes(phrase)
              ? 3
              : 4;
    results.push({ card, rank });
  }

  return results.sort((a, b) => a.rank - b.rank).map((result) => result.card);
}
