import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { formatNumberPlain, solveQuadratic } from '../src/apps/quadratic-equation-solver/quadratic.ts';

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
] as const;
const app = new URL('../src/apps/quadratic-equation-solver/', import.meta.url);
const dir = new URL('locales/', app);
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
// Terms these languages take over from English unchanged.
const SHARED_BY_LANG: Record<string, string[]> = {
  it: ['Formula'],
  nl: ['Discriminant (Δ)'],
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
      if (id !== 'en' && !SHARED_BY_LANG[id]?.includes(text))
        assert.notEqual(value, text, `${id} ${key}`);
    }
    const { title, description } = pack as { title: string; description: string };
    assert.ok(title.length <= 60, `${id} title ${title.length}`);
    assert.ok(description.length <= 155, `${id} description ${description.length}`);
    assert.ok(!title.includes(' | Lumi'), id);
  }
  for (const field of ['title', 'description']) {
    const values = [...packs.values()].map((pack) => pack[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});

test('worked examples quote the numbers the solver prints', () => {
  const res = solveQuadratic(1, -5, 6);
  if (!res.ok) assert.fail(res.error);
  const s = res.data;
  assert.ok(s.vertex && s.vertexForm);
  const quoted = [
    `Δ = (-5)² - 4(1)(6) = ${formatNumberPlain(s.discriminant!)}`,
    `x₁ = ${s.root1Text}`,
    `x₂ = ${s.root2Text}`,
    `(${formatNumberPlain(s.vertex.h)}, ${formatNumberPlain(s.vertex.k)})`,
    `x = ${formatNumberPlain(s.axisOfSymmetry!)}`,
    `(0, ${formatNumberPlain(s.yIntercept!)})`,
    s.vertexForm,
  ];
  for (const [id, pack] of packs) {
    const { example } = pack as { example: string };
    for (const text of quoted) assert.ok(example.includes(text), `${id} ${text}`);
  }
});
