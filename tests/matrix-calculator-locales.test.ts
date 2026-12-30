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
const dir = new URL('../src/apps/matrix-calculator/locales/', import.meta.url);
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
const SHARED_TOKENS = new Set([
  'RREF', // standard abbreviation
  'A + B', // notation
  'A − B',
  'A × B',
  'det(A)',
  'trace(A)',
  'rank(A)',
  '{rows}×{cols}',
  '2', // scalar placeholder
]);
// Words that German or Spanish spell the same as English.
const SAME_AS_ENGLISH: Record<string, string[]> = {
  de: ['Matrix A', 'Matrix B', 'Inverse A⁻¹'],
  'es-419': ['Invertible 3×3', 'Singular 3×3'],
  'es-es': ['Invertible 3×3', 'Singular 3×3'],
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
      const shared = SHARED_TOKENS.has(text) || SAME_AS_ENGLISH[id]?.includes(text);
      if (id !== 'en' && !shared) assert.notEqual(value, text, `${id} ${key}`);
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

test('steps and FAQ name the presets exactly as their buttons do', () => {
  for (const [id, pack] of packs) {
    const { steps, faqs, ui } = pack as {
      steps: string[];
      faqs: { a: string }[];
      ui: { presetInvertible3: string; presetSingular3: string };
    };
    assert.ok(steps[0].includes(ui.presetInvertible3), id);
    assert.ok(steps[0].includes(ui.presetSingular3), id);
    assert.ok(faqs[0].a.includes(ui.presetSingular3), id);
  }
});
