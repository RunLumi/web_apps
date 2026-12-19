import { activeLocales, localesForPath, pathsForLocale } from '../../lib/catalog';
import { abs, defaultLocale, getLocale, url, type LocaleId } from '../../lib/model';

export const getStaticPaths = () => activeLocales.map((locale) => ({ params: { locale } }));

export function GET({ params }: { params: { locale: LocaleId } }) {
  const lang = params.locale;
  const paths = pathsForLocale(lang);

  const links = paths.map((path) => {
    const available = localesForPath(path);
    const xDefaultLocale = available.includes(defaultLocale) ? defaultLocale : available[0];
    const alternates = available
      .map(
        (l) =>
          `<xhtml:link rel="alternate" hreflang="${getLocale(l).code}" href="${abs(url(l, path))}"/>`,
      )
      .join('');
    const xDefault = `<xhtml:link rel="alternate" hreflang="x-default" href="${abs(url(xDefaultLocale, path))}"/>`;
    return `<url><loc>${abs(url(lang, path))}</loc>${alternates}${xDefault}</url>`;
  });

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${links.join('\n')}
</urlset>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
}
