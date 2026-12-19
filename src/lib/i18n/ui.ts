import type { CategoryId } from '../categories.ts';
import { defaultLocale, isLocaleId, type LocaleId } from './locales.ts';

export type ControlsUi = {
  copy: string;
  copied: string;
  copySettingsLink: string;
  copyManually: string;
  download: string;
  start: string;
  pause: string;
  startAgain: string;
  reset: string;
  save: string;
  saved: string;
  saveApp: string;
  removeFromSaved: string;
  saveError: string;
};

export type DirectoryUi = {
  allApps: string;
  allAppsShort: string;
  searchLabel: string;
  searchPlaceholder: string;
  clearSearch: string;
  categoriesAria: string;
  gridView: string;
  listView: string;
  savedApps: string;
  searchResults: string;
  showAll: string;
  indexError: string;
  retry: string;
  noSavedTitle: string;
  noSavedBody: string;
  noResultsTitle: string;
  noResultsBody: string;
  appsAria: string;
  showMore: string;
  prev: string;
  next: string;
};

export type SiteUiPack = {
  site: {
    brandSuffix: string;
    skipToContent: string;
    homeAria: string;
    navAria: string;
    privacy: string;
    privacyFooter: string;
    licenses: string;
    saved: string;
    savedApps: string;
    language: string;
    chooseLanguage: string;
    searchLanguages: string;
    close: string;
    tierLabels: Record<'1' | '2' | '3' | '4', string>;
    privacyDialog: {
      title: string;
      p1: string;
      p2: string;
      p3: string;
    };
  };
  home: {
    heading: string;
    title: string;
    tagline: string;
    categorySuffix: string;
    pageSuffix: string;
  };
  directory: DirectoryUi;
  tool: {
    breadcrumbsAria: string;
    allApps: string;
    enableJs: string;
    processedLocally: string;
    howToUse: string;
    example: string;
    faq: string;
    relatedApps: string;
  };
  controls: ControlsUi;
  footer: {
    tagline: string;
    toolsLabel: string;
    languagesCountLabel: string;
    localOnly: string;
    categoriesHeading: string;
    popularHeading: string;
    resourcesHeading: string;
    languagesHeading: string;
    moreLanguages: string;
    sitemap: string;
    localeSitemap: string;
    lastBuilt: string;
    copyright: string;
  };
};

export type CategoryCopy = {
  name: string;
  h1: string;
  title: string;
  summary: string;
  description: string;
};

export type CategoryPack = Record<CategoryId, CategoryCopy>;

const uiModules = import.meta.glob<SiteUiPack>('../../i18n/ui/*.json', {
  eager: true,
  import: 'default',
});

const categoryModules = import.meta.glob<CategoryPack>('../../i18n/categories/*.json', {
  eager: true,
  import: 'default',
});

function extractLocaleMap<T>(modules: Record<string, T>): Map<LocaleId, T> {
  const result = new Map<LocaleId, T>();
  for (const [path, data] of Object.entries(modules)) {
    const id = path.split('/').at(-1)?.replace(/\.json$/, '') ?? '';
    if (!isLocaleId(id)) {
      throw new Error('Unknown locale file in i18n pack: ' + path);
    }
    result.set(id, data);
  }
  return result;
}

export const uiPacks: ReadonlyMap<LocaleId, SiteUiPack> = extractLocaleMap(uiModules);
export const categoryPacks: ReadonlyMap<LocaleId, CategoryPack> = extractLocaleMap(categoryModules);

export const installedUiLocales: readonly LocaleId[] = [...uiPacks.keys()].filter((id) =>
  categoryPacks.has(id),
);

export function hasSiteLocale(lang: LocaleId): boolean {
  return uiPacks.has(lang) && categoryPacks.has(lang);
}

export function getSiteUi(lang: LocaleId): SiteUiPack {
  const pack = uiPacks.get(lang);
  if (!pack) throw new Error('Missing UI translation pack for locale: ' + lang);
  return pack;
}

export function getCategoryPack(lang: LocaleId): CategoryPack {
  const pack = categoryPacks.get(lang);
  if (!pack) throw new Error('Missing category translation pack for locale: ' + lang);
  return pack;
}

export function getCategoryLabels(lang: LocaleId): Record<CategoryId, string> {
  const pack = getCategoryPack(lang);
  const out = {} as Record<CategoryId, string>;
  for (const [id, copy] of Object.entries(pack) as [CategoryId, CategoryCopy][]) {
    out[id] = copy.name;
  }
  return out;
}

if (!hasSiteLocale(defaultLocale)) {
  throw new Error('Default English locale packs (src/i18n/ui/en.json & categories/en.json) are required.');
}
