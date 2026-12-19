import { paths } from '../lib/catalog';
import { abs, languages, url } from '../lib/model';

export function GET() {
  const links = paths.flatMap((path) =>
    languages.map((lang) => {
      const alternates = languages
        .map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${abs(url(l, path))}"/>`)
        .join('');
      return `<url><loc>${abs(url(lang, path))}</loc>${alternates}</url>`;
    }),
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${links.join('\n')}
</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
}
