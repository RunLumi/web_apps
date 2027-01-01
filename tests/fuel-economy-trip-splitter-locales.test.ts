import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  DEFAULT_TRIP_INPUT,
  calculateTrip,
  convertEconomy,
  formatFixed,
} from '../src/apps/fuel-economy-trip-splitter/fuel.ts';

const LANGS = ['en', 'vi', 'es-419', 'es-es', 'de', 'ja'] as const;
const dir = new URL('../src/apps/fuel-economy-trip-splitter/locales/', import.meta.url);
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

// Unit symbols and emission factors, which the app writes the same way in every language.
const VERBATIM = [
  'unitMi',
  'unitKm',
  'unitMpgUs',
  'unitMpgUk',
  'unitLPer100km',
  'unitKmPerL',
  'unitGalUs',
  'unitGalUk',
  'unitLiter',
  'statPerMi',
  'statPerKm',
  'statCo2FactorGasGal',
  'statCo2FactorDieselGal',
  'statCo2FactorGasL',
  'statCo2FactorDieselL',
  'statCo2Unit',
  'statCo2SubPerMi',
  'statCo2SubPerKm',
  'statEquals',
  'colCo2',
].map((key) => `.ui.${key}`);
// Words that a language takes over from English unchanged.
const SHARED_BY_LANG: Record<string, string[]> = {
  de: ['.ui.fuelDiesel'],
};

test('every pack matches en.json, is translated and fits the search result limits', () => {
  const source = leaves(packs.get('en'));
  for (const id of LANGS) assert.ok(packs.has(id), id);
  for (const [id, pack] of packs) {
    const target = leaves(pack);
    assert.deepEqual([...target.keys()], [...source.keys()], id);
    for (const [key, text] of source) {
      const value = target.get(key)!;
      assert.ok(value.trim(), `${id} ${key}`);
      assert.equal(placeholders(value), placeholders(text), `${id} ${key}`);
      if (id !== 'en' && !VERBATIM.includes(key) && !SHARED_BY_LANG[id]?.includes(key))
        assert.notEqual(value, text, `${id} ${key}`);
    }
    const { title, description } = pack as { title: string; description: string };
    assert.ok(title.length >= 1 && title.length <= 60, `${id} title ${title.length}`);
    assert.ok(
      description.length >= 1 && description.length <= 155,
      `${id} description ${description.length}`,
    );
    assert.ok(!title.includes(' | Lumi'), id);
  }
  for (const field of ['title', 'description']) {
    const values = [...packs.values()].map((pack) => pack[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});

test('worked examples quote the numbers the calculator prints', () => {
  const trip = calculateTrip(DEFAULT_TRIP_INPUT);
  if (!trip.ok) assert.fail(trip.error);
  const r = trip.value;
  const economy = convertEconomy(30, 'mpg_us');
  if (!economy.ok) assert.fail(economy.error);
  const quoted = [
    `${formatFixed(r.fuelUsGal, 2)} gal`,
    `${formatFixed(r.fuelLiters, 2)} L`,
    `$${formatFixed(DEFAULT_TRIP_INPUT.fuelPrice, 2)}/gal`,
    `$${formatFixed(r.totalCost, 2)}`,
    `$${formatFixed(r.costPerMile, 3)}/mi`,
    `$${formatFixed(r.passengerPays, 2)}`,
    `${formatFixed(r.co2Kg, 2)} kg`,
  ];
  for (const [id, pack] of packs) {
    const { steps, example, faqs, ui } = pack as {
      steps: string[];
      example: string;
      faqs: { q: string; a: string }[];
      ui: Record<string, string>;
    };
    for (const text of quoted) assert.ok(example.includes(text), `${id} ${text}`);
    assert.ok(faqs[0].a.includes(`${formatFixed(economy.value.mpgUk, 2)} MPG (UK)`), id);
    // The app prints a dot decimal in every language, and its inputs read a comma as one.
    for (const text of [...steps, example, ...faqs.map((f) => f.a), ...Object.values(ui)])
      assert.doesNotMatch(text, /\d,\d/, id);
  }
});
