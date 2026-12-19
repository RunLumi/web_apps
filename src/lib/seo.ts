import {
  abs,
  browse,
  defaultLocale,
  getCategory,
  getLocale,
  isAdsenseEligible,
  ogImagePath,
  url,
  type AppLocaleCopy,
  type CategoryId,
  type LocaleId,
  type Tool,
} from './model.ts';

export type AlternateLink = {
  lang: LocaleId;
  hreflang: string;
  href: string;
};

export const publisherEntity = {
  '@type': 'Organization',
  name: 'Lumi',
  url: 'https://runlumi.app',
} as const;

export function buildAlternateLinks(path: string, availableLocales: readonly LocaleId[]): AlternateLink[] {
  return availableLocales.map((lang) => ({
    lang,
    hreflang: getLocale(lang).code,
    href: abs(url(lang, path)),
  }));
}

export function buildOgAlternateLocales(
  currentLang: LocaleId,
  availableLocales: readonly LocaleId[],
): string[] {
  const currentOg = getLocale(currentLang).ogLocale;
  const seen = new Set<string>([currentOg]);
  const out: string[] = [];
  for (const l of availableLocales) {
    const og = getLocale(l).ogLocale;
    if (!seen.has(og)) {
      seen.add(og);
      out.push(og);
    }
  }
  return out;
}

export function buildCanonicalSeo(
  lang: LocaleId,
  path: string,
  availableLocales: readonly LocaleId[],
) {
  const locale = getLocale(lang);
  const canonical = abs(url(lang, path));
  const xDefaultLocale = availableLocales.includes(defaultLocale)
    ? defaultLocale
    : (availableLocales[0] ?? defaultLocale);

  return {
    locale,
    canonical,
    xDefault: abs(url(xDefaultLocale, path)),
    alternates: buildAlternateLinks(path, availableLocales),
    ogLocale: locale.ogLocale,
    ogAlternateLocales: buildOgAlternateLocales(lang, availableLocales),
    ogImage: abs(ogImagePath(path)),
    adsenseEligible: isAdsenseEligible(lang),
  };
}

export function buildToolSchema(params: {
  lang: LocaleId;
  canonical: string;
  description: string;
  tool: Tool;
  copy: AppLocaleCopy;
  categoryLabel: string;
  allAppsLabel: string;
}): Record<string, unknown>[] {
  const { lang, canonical, description, tool, copy, categoryLabel, allAppsLabel } = params;
  const locale = getLocale(lang);
  const appCategory = tool.schemaCategory ?? getCategory(tool.category).schemaCategory;

  const entities: Record<string, unknown>[] = [
    {
      '@type': 'WebApplication',
      '@id': canonical + '#main',
      name: copy.name,
      url: canonical,
      description,
      applicationCategory: appCategory,
      operatingSystem: 'Any',
      browserRequirements: 'JavaScript',
      inLanguage: locale.code,
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        [allAppsLabel, ''],
        [categoryLabel, browse(tool.category)],
        [copy.name, tool.slug],
      ].map(([name, p], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name,
        item: abs(url(lang, p)),
      })),
    },
  ];

  if (copy.faqs.length > 0) {
    entities.push({
      '@type': 'FAQPage',
      mainEntity: copy.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a,
        },
      })),
    });
  }

  return entities;
}

export function buildDirectorySchema(params: {
  lang: LocaleId;
  canonical: string;
  heading: string;
  items: { slug: string; name: string }[];
  category?: CategoryId;
  categoryLabel?: string;
  allAppsLabel: string;
}): Record<string, unknown>[] {
  const { lang, canonical, heading, items, category, categoryLabel, allAppsLabel } = params;
  const entities: Record<string, unknown>[] = [
    {
      '@type': 'ItemList',
      '@id': canonical + '#main',
      name: heading,
      numberOfItems: items.length,
      itemListElement: items.map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: item.name,
        url: abs(url(lang, item.slug)),
      })),
    },
  ];

  if (category && categoryLabel) {
    entities.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: allAppsLabel,
          item: abs(url(lang)),
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: categoryLabel,
          item: abs(url(lang, browse(category))),
        },
      ],
    });
  }

  return entities;
}

export function buildPageGraph(params: {
  lang: LocaleId;
  canonical: string;
  title: string;
  description: string;
  schema?: Record<string, unknown>[];
}) {
  const { lang, canonical, title, description, schema } = params;
  const locale = getLocale(lang);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': schema?.[0]?.['@type'] === 'ItemList' ? 'CollectionPage' : 'WebPage',
        url: canonical,
        name: title,
        inLanguage: locale.code,
        description,
        publisher: publisherEntity,
        mainEntity: { '@id': canonical + '#main' },
      },
      ...(schema ?? []),
    ],
  };
}
