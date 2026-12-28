import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { compareTires, formatSigned } from '../src/apps/tire-size-calculator/tire.ts';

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
const dir = new URL('../src/apps/tire-size-calculator/locales/', import.meta.url);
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

test('every example shows the numbers the page prints', () => {
  const res = compareTires('205/55R16', '225/45R17');
  if (!res.ok) assert.fail(res.error);
  const c = res.value;
  const expected = [
    `${c.original.diameterMm.toFixed(1)} mm`,
    `${c.original.diameterIn.toFixed(2)} in`,
    `${c.next.diameterMm.toFixed(1)} mm`,
    `${c.next.diameterIn.toFixed(2)} in`,
    `${formatSigned(c.diameterDelta.mm, 1)} mm`,
    `${formatSigned(c.diameterDelta.pct, 2)}%`,
    `${formatSigned(c.groundClearanceDeltaMm, 1)} mm`,
    c.actualAt60.toFixed(1),
  ];
  for (const [id, pack] of packs)
    for (const value of expected) assert.ok((pack.example as string).includes(value), `${id} ${value}`);
});
