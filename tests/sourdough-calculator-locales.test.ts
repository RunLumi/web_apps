import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { calculateSourdough, DEFAULT_INPUT } from '../src/apps/sourdough-calculator/sourdough.ts';

const LANGS = ['en', 'vi', 'es-419', 'es-es', 'de', 'ja', 'nl', 'ko', 'zh-hans', 'zh-hant'] as const;
const dir = new URL('../src/apps/sourdough-calculator/locales/', import.meta.url);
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

test('every pack matches en.json and fits the search result limits', () => {
  const source = leaves(packs.get('en'));
  for (const id of LANGS) assert.ok(packs.has(id), id);
  for (const [id, pack] of packs) {
    const target = leaves(pack);
    assert.deepEqual([...target.keys()], [...source.keys()], id);
    for (const [key, text] of source)
      assert.equal(placeholders(target.get(key)!), placeholders(text), `${id} ${key}`);
    const { title, description } = pack as { title: string; description: string };
    assert.ok(title.length <= 60, `${id} title ${title.length}`);
    assert.ok(description.length <= 155, `${id} description ${description.length}`);
    assert.ok(!title.includes(' | Lumi'), id);
  }
});

test('titles and descriptions are unique across packs', () => {
  for (const field of ['title', 'description']) {
    const values = [...packs.values()].map((pack) => pack[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});

// The gram symbol is written the same in every language.
const IDENTICAL = new Set(['g']);

test('no translated leaf is left in English', () => {
  const source = leaves(packs.get('en'));
  for (const [id, pack] of packs) {
    if (id === 'en') continue;
    for (const [key, text] of leaves(pack)) {
      if (text === source.get(key)) assert.ok(IDENTICAL.has(text), `${id} ${key}: ${text}`);
    }
  }
});

test('no pack makes an upload or offline claim', () => {
  const claim =
    /offline|upload|sin conexión|ngoại tuyến|tải lên|hochlad|hochgeladen|オフライン|アップロード|geüpload|uploaden|오프라인|업로드|离线|離線|上传|上傳/i;
  for (const [id, pack] of packs)
    for (const [key, text] of leaves(pack)) assert.doesNotMatch(text, claim, `${id} ${key}`);
});

test('examples and the stiff starter FAQ show the numbers the page prints', () => {
  const base = calculateSourdough(DEFAULT_INPUT);
  const stiff = calculateSourdough({ ...DEFAULT_INPUT, starterHydrationPct: 50 });
  if (!base.ok || !stiff.ok) assert.fail('calculation failed');
  const r = base.value;
  for (const lang of LANGS) {
    const fmt = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
    const pack = packs.get(lang) as { example: string; faqs: { a: string }[] };
    for (const value of [r.mainFlour, r.waterToAdd, r.levainWeight, r.salt, r.totalDoughWeight])
      assert.ok(pack.example.includes(`${fmt.format(value)} g`), `${lang} ${value}`);
    for (const value of [stiff.value.starterFlour, stiff.value.starterWater])
      assert.ok(pack.faqs[1].a.includes(`${fmt.format(value)} g`), `${lang} ${value}`);
  }
});
