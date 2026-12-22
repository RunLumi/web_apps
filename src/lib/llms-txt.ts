import {
  abs,
  base,
  browse,
  getLocale,
  llmsTxtPath,
  localeSitemapPath,
  url,
  type CategoryId,
  type LocaleId,
} from './model.ts';

/**
 * Builder for one locale's llms.txt (https://llmstxt.org): an H1, a blockquote summary, then
 * sections of absolute links. Every string is passed in from that locale's own packs, so the
 * file never carries English fallback text. This module imports no Vite-only code, so it can
 * be unit tested with node --test.
 */

export type LlmsCategory = { id: CategoryId; name: string; summary: string };
export type LlmsTool = { slug: string; category: CategoryId; name: string; summary: string };

export type LlmsTxtInput = {
  lang: LocaleId;
  siteName: string;
  /** Localized home tagline, used as the blockquote summary. */
  tagline: string;
  /** Localized home title, linked to the locale's home page. */
  homeTitle: string;
  labels: { languages: string; sitemap: string; localeSitemap: string };
  /** Categories in directory order. Categories without tools are skipped. */
  categories: readonly LlmsCategory[];
  /** Tools translated into this locale, in directory order. */
  tools: readonly LlmsTool[];
  /** Every active locale, so each file links to the others. */
  languages: readonly LocaleId[];
};

/** One line of Markdown text: whitespace collapsed, square brackets escaped. */
export function mdText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().replace(/[[\]]/g, '\\$&');
}

export function buildLlmsTxt(input: LlmsTxtInput): string {
  const { lang } = input;
  const lines: string[] = [
    `# ${mdText(input.siteName)}`,
    '',
    `> ${mdText(input.tagline)}`,
    '',
    `- [${mdText(input.homeTitle)}](${abs(url(lang))})`,
    '',
  ];

  for (const category of input.categories) {
    const tools = input.tools.filter((tool) => tool.category === category.id);
    if (tools.length === 0) continue;
    lines.push(
      `## ${mdText(category.name)}`,
      '',
      `${mdText(category.summary)} ${abs(url(lang, browse(category.id)))}`,
      '',
    );
    for (const tool of tools) {
      lines.push(`- [${mdText(tool.name)}](${abs(url(lang, tool.slug))}): ${mdText(tool.summary)}`);
    }
    lines.push('');
  }

  const otherLocales = input.languages.filter((id) => id !== lang);
  if (otherLocales.length > 0) {
    lines.push(`## ${mdText(input.labels.languages)}`, '');
    for (const id of otherLocales) {
      lines.push(`- [${mdText(getLocale(id).nativeName)}](${abs(llmsTxtPath(id))})`);
    }
    lines.push('');
  }

  lines.push(
    `## ${mdText(input.labels.sitemap)}`,
    '',
    `- [${mdText(input.labels.localeSitemap)} (${getLocale(lang).code.toUpperCase()})](${abs(localeSitemapPath(lang))})`,
    `- [${mdText(input.labels.sitemap)}](${abs(base + '/sitemap.xml')})`,
  );

  return `${lines.join('\n')}\n`;
}
