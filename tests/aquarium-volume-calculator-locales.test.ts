import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  calculateAquarium,
  DEFAULT_AQUARIUM_INPUT,
} from '../src/apps/aquarium-volume-calculator/aquarium.ts';

const LANGS = ['en', 'vi', 'es-419', 'es-es', 'de', 'ja', 'fr', 'pt-br', 'pt-pt', 'it'] as const;
const dir = new URL('../src/apps/aquarium-volume-calculator/locales/', import.meta.url);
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

// Unit symbols, product names and terms spelled the same in the target language.
const IDENTICAL = new Set([
  '40 gal Breeder',
  '75 gal',
  'Rectangular',
  'Cube',
  'Volume',
  'kg',
  'lb',
  'in',
  'cm',
  'mm',
  'L',
  'US gal',
  'UK gal',
  'W',
  '°F',
  '°C',
  'm²',
  'sq ft',
  'kg/m²',
  'lb/ft²',
]);

test('no translated leaf is left in English', () => {
  const source = leaves(packs.get('en'));
  for (const [id, pack] of packs) {
    if (id === 'en') continue;
    for (const [key, text] of leaves(pack)) {
      if (text === source.get(key)) assert.ok(IDENTICAL.has(text), `${id} ${key}: ${text}`);
    }
  }
});

test('each example shows the numbers the page prints in that locale', () => {
  const res = calculateAquarium(DEFAULT_AQUARIUM_INPUT);
  if (!res.ok) assert.fail(res.error);
  const d = res.data;
  for (const lang of LANGS) {
    const example = String(packs.get(lang)!.example);
    const two = new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    for (const value of [
      d.grossVolume.usGal,
      d.grossVolume.liters,
      d.grossVolume.ukGal,
      d.netVolume.usGal,
      d.netVolume.liters,
      d.netVolume.ukGal,
      d.glassWeight.lb,
      d.glassWeight.kg,
      d.waterWeight.lb,
      d.substrateWeight.lb,
      d.totalWeight.lb,
      d.totalWeight.kg,
    ])
      assert.ok(example.includes(two.format(value)), `${lang} ${two.format(value)}`);
  }
});
