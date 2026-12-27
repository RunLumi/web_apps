import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  calculateBayes,
  convertInputValue,
  formatCount,
  formatPercent,
  formatProbability,
  formatRatio,
  parseAndValidateInputs,
} from '../src/apps/bayes-theorem-calculator/bayes.ts';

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
type Lang = (typeof LANGS)[number];
const dir = new URL('../src/apps/bayes-theorem-calculator/locales/', import.meta.url);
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

// Symbols, abbreviations and terms spelled the same in the target language.
const IDENTICAL = new Set(['H', '¬H', 'NPV P(¬H|¬E)', 'TP', 'FP', 'FN', 'TN', 'Total']);

test('no translated leaf is left in English', () => {
  const source = leaves(packs.get('en'));
  for (const [id, pack] of packs) {
    if (id === 'en') continue;
    for (const [key, text] of leaves(pack)) {
      if (text === source.get(key)) assert.ok(IDENTICAL.has(text), `${id} ${key}: ${text}`);
    }
  }
});

function solve(prior: string, sens: string, fpr: string, population: string, lang: Lang = 'en') {
  const parsed = parseAndValidateInputs(prior, sens, fpr, population, 'percent', lang);
  if (!parsed.ok) assert.fail(`${parsed.field} ${parsed.error}`);
  const res = calculateBayes(parsed.value);
  if (!res.ok) assert.fail(res.error);
  return res.value;
}

test('each example shows the numbers the page prints in that locale', () => {
  const v = solve('1', '99', '5', '10000');
  const f = v.frequencies;
  for (const lang of LANGS) {
    const example = String(packs.get(lang)!.example);
    for (const count of [f.population, f.tp, f.fp, f.tn, f.totalPositive, f.totalNegative])
      assert.ok(example.includes(formatCount(count, lang)), `${lang} ${count}`);
    for (const value of [v.evidencePositive, v.posterior, v.npv])
      assert.ok(example.includes(formatPercent(value, 2, lang)), `${lang} ${value}`);
  }
});

test('numbers print with the separators of the page locale', () => {
  assert.equal(formatPercent(1 / 6), '16.67%');
  assert.equal(formatPercent(1 / 6, 2, 'de'), '16,67\u00a0%');
  assert.equal(formatPercent(1 / 6, 2, 'vi'), '16,67%');
  assert.equal(formatProbability(0.0594, 4, 'de'), '0,0594');
  assert.equal(formatRatio(19.8, 'vi'), '19,80');
  assert.equal(formatRatio(0, 'de'), '0');
  assert.equal(formatCount(100_000_000, 'de'), '100.000.000');
  assert.equal(formatCount(10000), '10,000');
  assert.equal(formatPercent(null, 2, 'de'), '—');
  assert.equal(formatRatio(Infinity, 'de'), '∞');
});

const read = (lang: Lang, prior: string, population = '10000') => {
  const res = parseAndValidateInputs(prior, '99', '5', population, 'percent', lang);
  return res.ok ? res.value : `${res.field} ${res.error}`;
};

test('decimal-comma locales read a comma as decimal and grouped points as thousands', () => {
  assert.equal(solve('1,5', '99,9', '0,5', '10000', 'de').prior, 0.015);
  assert.equal(solve('0.001', '99', '5', '10000', 'de').prior, 0.00001);
  assert.equal(read('de', '1.000'), 'prior out_of_range_percent');
  assert.equal(read('de', '1,000,5'), 'prior invalid_number');
  for (const raw of ['10.000', '10 000', '10\u00a0000', '10_000'])
    assert.equal(solve('1', '99', '5', raw, 'de').frequencies.population, 10000, raw);
  assert.equal(solve('1', '99', '5', '10.000.000', 'vi').frequencies.population, 10_000_000);
  assert.equal(read('de', '1', '10,5'), 'population not_integer');
});

test('decimal-point locales accept a comma only as a thousands separator', () => {
  for (const lang of ['en', 'es-419', 'ja'] as const) {
    assert.equal(read(lang, '1,5'), 'prior invalid_number');
    assert.equal(read(lang, '1,000'), 'prior out_of_range_percent');
    assert.equal(read(lang, '100,000'), 'prior out_of_range_percent');
    assert.equal(read(lang, '1', '1000,000'), 'population invalid_number');
    assert.equal(solve('1', '99', '5', '1,000,000', lang).frequencies.population, 1_000_000);
  }
});

test('switching the input format keeps very small rates', () => {
  assert.equal(convertInputValue('0.00005', 'percent', 'probability'), '0.0000005');
  assert.equal(convertInputValue('0.0000005', 'probability', 'percent'), '0.00005');
  assert.equal(convertInputValue('0.07', 'probability', 'percent'), '7');
  assert.equal(convertInputValue('1,5', 'percent', 'probability', 'de'), '0,015');
  assert.equal(convertInputValue('0,01125', 'probability', 'percent', 'de'), '1,125');
  assert.equal(convertInputValue('1,5', 'percent', 'probability'), '1,5');
  assert.equal(convertInputValue('0', 'percent', 'probability'), '0');
  assert.equal(convertInputValue('abc', 'percent', 'probability'), 'abc');
});
