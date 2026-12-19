import { activeLocales } from '../lib/catalog';
import { abs, localeSitemapPath } from '../lib/model';

export function GET() {
  const entries = activeLocales.map(
    (lang) => `  <sitemap><loc>${abs(localeSitemapPath(lang))}</loc></sitemap>`,
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</sitemapindex>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
}
