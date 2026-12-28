import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { getLocale } from '../src/lib/i18n/locales.ts';
import { calculateOneRm, FORMULA_IDS } from '../src/apps/one-rep-max-calculator/onerm.ts';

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
const dir = new URL('../src/apps/one-rep-max-calculator/locales/', import.meta.url);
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

test('examples show the numbers the calculator returns', () => {
  const res = calculateOneRm({ weight: 100, reps: 5, unit: 'kg' });
  if (!res.ok) assert.fail(res.error);
  const { formulas, averageRaw, percentageTable } = res.value;
  assert.equal(formulas.length, FORMULA_IDS.length);
  const values = [
    ...formulas.map((f) => f.raw),
    averageRaw,
    ...percentageTable.filter((row) => row.pct === 85 || row.pct === 75).map((r) => r.rawWeight),
  ];
  for (const lang of LANGS) {
    const fmt = new Intl.NumberFormat(getLocale(lang).code, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    const example = (packs.get(lang) as { example: string }).example;
    for (const value of values)
      assert.ok(example.includes(`${fmt.format(value)} kg`), `${lang} ${value}`);
  }
});
