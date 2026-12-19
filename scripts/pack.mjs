import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import * as fontkit from 'fontkit';
import sharp from 'sharp';
import { abs, base, url, languages } from '../src/lib/model.ts';

const read = (file) => readFileSync(file, 'utf8');
const root = 'dist' + base;
copyFileSync('scripts/headers', 'dist/_headers');
mkdirSync(root + '/og', { recursive: true });

// Convert the self-hosted Geist outlines into social previews at build time.
// The result is independent of the fonts installed on a CI runner.
const fonts = ['latin', 'vietnamese', 'latin-ext'].map((set) =>
  fontkit.openSync(`node_modules/@fontsource-variable/geist/files/geist-${set}-wght-normal.woff2`),
);
function line(text, x, y, size, maxWidth, bold = false) {
  let width = 0;
  const paths = [];
  for (const c of text.normalize('NFC')) {
    const code = c.codePointAt(0);
    const face = fonts.find((f) => f.hasGlyphForCodePoint(code));
    if (!face) throw new Error('Missing Geist character in preview: ' + c);
    const g = face.glyphForCodePoint(code);
    paths.push(`<path transform="translate(${width} 0)" d="${g.path.toSVG()}"/>`);
    width += g.advanceWidth - (bold ? 30 : 0);
  }
  const scale = Math.min(size / 1000, maxWidth / width);
  return `<g transform="translate(${x} ${y}) scale(${scale} -${scale})" fill="#102a43" stroke="#102a43" stroke-width="${bold ? 14 : 0}" stroke-linejoin="round">${paths.join('')}</g>`;
}
const artwork = read(root + '/brand/lumi-fulltext.svg').replace(/<svg[^>]*>|<\/svg>/g, '');
const cards = languages.flatMap((lang) =>
  JSON.parse(read(root + '/catalog-' + lang + '.json')).map((t) => [abs(url(lang, t.slug)), t]),
);
const apps = new Map(cards);
const pages = [...read(root + '/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
const generated = new Set();
async function render(href) {
  const html = read('dist' + new URL(href).pathname + '/index.html');
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])[
    '@graph'
  ];
  const file = 'dist' + new URL(html.match(/<meta property="og:image" content="([^"]+)"/)[1]).pathname;
  if (generated.has(file)) throw Error('Duplicate social preview path ' + file);
  generated.add(file);
  const app = apps.get(href);
  const icon = read(`node_modules/@tabler/icons/icons/outline/${app?.icon ?? 'apps'}.svg`)
    .replace('currentColor', '#006093')
    .replace('width="24"', 'width="128"')
    .replace('height="24"', 'height="128"');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="#f4f0e8"/>
    <g transform="translate(60 40) scale(.2)">${artwork}</g>
    <path d="M270 70v46 M80 480h1040" stroke="#c8d0de" stroke-width="2"/>
    ${line('Web Apps', 300, 106, 38, 500, true)}
    <path fill="#ffffff" stroke="#c8d0de" stroke-width="2" d="M896 204h178l46 46v178H896Z"/>
    <path fill="#e4f3fc" d="M1074 204v46h46Z"/>
    <g transform="translate(944 252)">${icon}</g>
    ${line(graph[1].name, 80, 314, 88, 770, true)}
    ${line(app?.summary ?? graph[0].description, 80, 390, 33, 770)}
    ${line('runlumi.app/webapps', 80, 557, 32, 700, true)}
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file);
}
for (let i = 0; i < pages.length; i += 6) await Promise.all(pages.slice(i, i + 6).map(render));
console.log(`Generated ${generated.size} social preview images.`);
