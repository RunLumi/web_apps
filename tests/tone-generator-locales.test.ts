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
const dir = new URL('../src/apps/tone-generator/locales/', import.meta.url);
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
// Values that may stay as in English.
const SHARED = new Set([
  '20–20000', // input range, digits only
  'Hz', // unit symbol
  '÷2', // octave-down button, symbols only
  '×2', // octave-up button, symbols only
  '432 Hz', // preset frequency
  '528 Hz', // preset frequency
  '4000 Hz', // preset frequency
  '8000 Hz', // preset frequency
  'ms', // unit symbol
  'm', // unit symbol
  'ft', // unit symbol
  's', // unit symbol
  'KiB', // unit symbol
]);
const SHARED_BY_LANG: Record<string, string[]> = {
  // "Links" and "Rechts" abbreviate to the same letters as "Left" and "Right".
  de: ['L', 'R'],
  // "cents" is the Spanish term too; "Sine" is the label the Vietnamese pack uses.
  'es-419': ['cents'],
  'es-es': ['cents'],
  // "Volume", "cents" and "cycles" are also the French or Portuguese terms; Italian keeps "Volume".
  fr: ['Volume', 'cents', '2 cycles'],
  'pt-br': ['Volume', 'cents'],
  'pt-pt': ['Volume', 'cents'],
  it: ['Volume'],
  vi: ['Sine', '100 Hz (Sub/Bass)'],
  // "Links" and "Rechts" abbreviate to L and R; "Volume" is also the Dutch word.
  nl: ['L', 'R', 'Volume'],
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
      if (id !== 'en' && !SHARED.has(text) && !SHARED_BY_LANG[id]?.includes(text))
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
