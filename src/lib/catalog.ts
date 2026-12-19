import { hasSiteLocale } from './i18n/ui.ts';
import {
  categoryIds,
  defaultLocale,
  directories,
  isCategoryId,
  isLocaleId,
  localeIds,
  reservedSlugs,
  type AppLocaleCopy,
  type Card,
  type DirectorySection,
  type LocaleId,
  type Meta,
  type Tool,
} from './model.ts';

const manifests = import.meta.glob<Meta>('../apps/*/meta.ts', {
  eager: true,
  import: 'default',
});

const localeFiles = import.meta.glob<AppLocaleCopy>('../apps/*/locales/*.json', {
  eager: true,
  import: 'default',
});

const localesBySlug = new Map<string, Partial<Record<LocaleId, AppLocaleCopy>>>();

for (const [file, copy] of Object.entries(localeFiles)) {
  const parts = file.split('/');
  const slug = parts.at(-3);
  const langFile = parts.at(-1)?.replace(/\.json$/, '') ?? '';
  if (!slug || !isLocaleId(langFile)) {
    throw new Error(`Invalid app locale file path: ${file}`);
  }
  const bucket = localesBySlug.get(slug) ?? {};
  bucket[langFile] = copy;
  localesBySlug.set(slug, bucket);
}

function assertCompleteCopy(
  slug: string,
  lang: LocaleId,
  copy: AppLocaleCopy,
  referenceUiKeys?: string[],
) {
  const requiredStrings: [string, string | undefined][] = [
    ['name', copy.name],
    ['title', copy.title],
    ['summary', copy.summary],
    ['description', copy.description],
    ['keywords', copy.keywords],
    ['example', copy.example],
  ];
  for (const [field, value] of requiredStrings) {
    if (!value || !value.trim() || value.includes('TODO')) {
      throw new Error(`Incomplete "${field}" copy for ${slug} in ${lang}`);
    }
  }
  if (!Array.isArray(copy.steps) || copy.steps.length === 0) {
    throw new Error(`Missing steps for ${slug} in ${lang}`);
  }
  for (const step of copy.steps) {
    if (!step.trim() || step.includes('TODO')) {
      throw new Error(`Incomplete step for ${slug} in ${lang}`);
    }
  }
  if (!Array.isArray(copy.faqs) || copy.faqs.length === 0) {
    throw new Error(`Missing FAQs for ${slug} in ${lang}`);
  }
  for (const faq of copy.faqs) {
    if (!faq.q?.trim() || !faq.a?.trim() || faq.q.includes('TODO') || faq.a.includes('TODO')) {
      throw new Error(`Incomplete FAQ for ${slug} in ${lang}`);
    }
  }
  if (!copy.ui || typeof copy.ui !== 'object') {
    throw new Error(`Missing ui dictionary for ${slug} in ${lang}`);
  }
  for (const [key, value] of Object.entries(copy.ui)) {
    if (typeof value !== 'string' || !value.trim() || value.includes('TODO')) {
      throw new Error(`Incomplete ui.${key} for ${slug} in ${lang}`);
    }
  }
  if (referenceUiKeys) {
    for (const key of referenceUiKeys) {
      if (!(key in copy.ui)) {
        throw new Error(`Missing ui.${key} for ${slug} in ${lang}`);
      }
    }
  }
}

export const tools: Tool[] = Object.entries(manifests)
  .filter(([, meta]) => meta.published || import.meta.env.DEV)
  .map(([file, meta]) => {
    const slug = file.split('/').at(-2)!;
    const appLocales = localesBySlug.get(slug) ?? {};
    const availableLocales = localeIds.filter(
      (id) => Boolean(appLocales[id]) && hasSiteLocale(id),
    ) as LocaleId[];
    return {
      ...meta,
      slug,
      locales: appLocales,
      availableLocales,
    };
  })
  .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));

for (const tool of tools) {
  if (
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tool.slug) ||
    reservedSlugs.has(tool.slug) ||
    !isCategoryId(tool.category) ||
    !Array.isArray(tool.tags) ||
    tool.tags.some((t) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t)) ||
    !/^[a-z0-9-]+$/.test(tool.icon)
  ) {
    throw new Error('Invalid manifest for ' + tool.slug);
  }
  const enCopy = tool.locales[defaultLocale];
  if (!enCopy) {
    throw new Error(`Missing canonical English locale (locales/en.json) for ${tool.slug}`);
  }
  if (!tool.published) continue;

  assertCompleteCopy(tool.slug, defaultLocale, enCopy);
  const enUiKeys = Object.keys(enCopy.ui);

  for (const lang of tool.availableLocales) {
    if (lang === defaultLocale) continue;
    assertCompleteCopy(tool.slug, lang, tool.locales[lang]!, enUiKeys);
  }
}

if (!tools.length) {
  throw new Error('The directory needs at least one published app.');
}

/**
 * Locales that have BOTH installed site UI/category packs AND at least one
 * published translated tool. Only active locales emit indexable routes,
 * sitemaps, and hreflang alternates (preventing duplicate/untranslated pages).
 */
export const activeLocales: readonly LocaleId[] = localeIds.filter(
  (lang) => hasSiteLocale(lang) && tools.some((t) => Boolean(t.locales[lang])),
) as LocaleId[];

const toolsByLocale = new Map<LocaleId, Tool[]>();
const sectionsByLocale = new Map<LocaleId, DirectorySection<Tool>[]>();
const pathLocaleMap = new Map<string, LocaleId[]>();

function registerPathLocale(path: string, lang: LocaleId) {
  const existing = pathLocaleMap.get(path) ?? [];
  existing.push(lang);
  pathLocaleMap.set(path, existing);
}

for (const lang of activeLocales) {
  const localizedTools = tools.filter((t) => Boolean(t.locales[lang]));
  const localizedSections = directories(localizedTools);
  toolsByLocale.set(lang, localizedTools);
  sectionsByLocale.set(lang, localizedSections);

  for (const section of localizedSections) {
    registerPathLocale(section.path, lang);
  }
  for (const tool of localizedTools) {
    registerPathLocale(tool.slug, lang);
  }
}

export function toolsForLocale(lang: LocaleId): Tool[] {
  return toolsByLocale.get(lang) ?? [];
}

export function sectionsForLocale(lang: LocaleId): DirectorySection<Tool>[] {
  return sectionsByLocale.get(lang) ?? [];
}

export function categoriesForLocale(lang: LocaleId) {
  const localized = toolsForLocale(lang);
  return categoryIds.filter((c) => localized.some((t) => t.category === c));
}

export function localesForPath(path: string): LocaleId[] {
  return pathLocaleMap.get(path) ?? [defaultLocale];
}

export function getToolCopy(tool: Tool, lang: LocaleId): AppLocaleCopy {
  const copy = tool.locales[lang];
  if (!copy) throw new Error(`Missing locale ${lang} for tool ${tool.slug}`);
  return copy;
}

export function card(tool: Tool, lang: LocaleId): Card {
  const copy = getToolCopy(tool, lang);
  return {
    slug: tool.slug,
    category: tool.category,
    icon: tool.icon,
    name: copy.name,
    summary: copy.summary,
    keywords: copy.keywords,
    tags: tool.tags,
  };
}

export function pathsForLocale(lang: LocaleId): string[] {
  return [
    ...sectionsForLocale(lang).map((s) => s.path),
    ...toolsForLocale(lang).map((t) => t.slug),
  ];
}
