import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { DEFAULT_SAMPLE, analyzeSerpSnippet } from '../src/apps/serp-snippet-preview/serp.ts';

const LANGS = ['en', 'vi', 'es-419', 'es-es', 'de', 'ja', 'fr', 'pt-br', 'pt-pt', 'it'];
const dir = new URL('../src/apps/serp-snippet-preview/locales/', import.meta.url);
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

// Technical tokens and words spelled the same in the target language.
const IDENTICAL = new Set(['px', 'Desktop', 'https://example.com/category/page']);

test('no translated leaf is left in English', () => {
  const source = leaves(packs.get('en'));
  for (const [id, pack] of packs) {
    if (id === 'en') continue;
    for (const [key, text] of leaves(pack)) {
      if (text === source.get(key)) assert.ok(IDENTICAL.has(text), `${id} ${key}: ${text}`);
    }
  }
});

test('each example shows the numbers the tool computes for the sample', () => {
  const desktop = analyzeSerpSnippet({ ...DEFAULT_SAMPLE, device: 'desktop' });
  const mobile = analyzeSerpSnippet({ ...DEFAULT_SAMPLE, device: 'mobile' });
  const numbers = [
    desktop.titleChars,
    desktop.titlePx,
    desktop.titlePercent,
    desktop.descriptionChars,
    desktop.descriptionPx,
    desktop.descriptionPercent,
    mobile.descriptionPreview.widthPx,
  ];
  for (const lang of LANGS) {
    const example = String(packs.get(lang)!.example);
    for (const n of numbers) assert.ok(example.includes(String(n)), `${lang} ${n}`);
    assert.ok(example.includes('compare …'), lang);
  }
});
