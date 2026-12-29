import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const LANGS = [
  'en',
  'vi',
  'es-419',
  'es-es',
  'de',
  'ja',
  'fr',
  'pt-br',
  'pt-pt',
  'it',
  'nl',
  'ko',
  'zh-hans',
  'zh-hant',
] as const;
const dir = new URL('../src/apps/font-stack-previewer/locales/', import.meta.url);
const packs = new Map<string, Record<string, unknown>>(
  fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [file.slice(0, -5), JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'))]),
);

function leaves(value: unknown, path = '', out = new Map<string, string>()): Map<string, string> {
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) leaves(child, `${path}.${key}`, out);
  } else {
    out.set(path, String(value));
  }
  return out;
}

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(',');
// Specimens, units, product names and typeface classification names the app shows.
const SHARED_TOKENS = new Set([
  'Aa 01',
  'px',
  'em',
  'Tiếng Việt',
  'Code',
  'Sans',
  'Serif',
  'Mono',
  'Display',
  'macOS / iOS',
  'Windows',
  'Linux',
  'Android / ChromeOS',
  'Tailwind v4 @theme',
  'System UI',
  'Neo-Grotesque',
  'Geometric Humanist',
  'Humanist',
  'Rounded Sans',
  'Transitional',
  'Old Style',
  'Didone / Editorial',
  'Slab Serif',
  'Monospace Code',
  'Monospace Slab',
  'Handwritten',
]);
const CLAIMS =
  /100\s?%|offline|upload|ngoại tuyến|tải lên|sin conexión|subir|hochlad|hochgeladen|オフライン|アップロード/i;

test('every pack matches en.json, is translated and fits the search result limits', () => {
  const source = leaves(packs.get('en'));
  assert.deepEqual([...packs.keys()].sort(), [...LANGS].sort());
  for (const [id, pack] of packs) {
    const target = leaves(pack);
    assert.deepEqual([...target.keys()], [...source.keys()], id);
    for (const [key, text] of source) {
      const value = target.get(key)!;
      assert.ok(value.trim(), `${id} ${key}`);
      assert.equal(placeholders(value), placeholders(text), `${id} ${key}`);
      if (id !== 'en') {
        assert.ok(!CLAIMS.test(value), `${id} ${key} claim`);
        if (!SHARED_TOKENS.has(text)) assert.notEqual(value, text, `${id} ${key}`);
      }
    }
    const { title, description } = pack as { title: string; description: string };
    assert.ok(title.length <= 60, `${id} title ${title.length}`);
    assert.ok(description.length <= 155, `${id} description ${description.length}`);
    assert.ok(!title.includes('Lumi'), id);
  }
  for (const field of ['title', 'description']) {
    const values = [...packs.values()].map((pack) => pack[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});

test('worked examples keep the exported CSS in every language', () => {
  const stack = "Inter, Roboto, 'Helvetica Neue', 'Arial Nova', 'Nimbus Sans', Arial, sans-serif";
  for (const id of LANGS) {
    const { example } = packs.get(id) as { example: string };
    for (const code of [
      `font-family: ${stack};`,
      `@theme { --font-sans: ${stack}; }`,
      `"Plus Jakarta Sans", Arial, sans-serif`,
      `'Plus Jakarta Sans', Arial, sans-serif`,
    ]) {
      assert.ok(example.includes(code), `${id} ${code}`);
    }
  }
});
