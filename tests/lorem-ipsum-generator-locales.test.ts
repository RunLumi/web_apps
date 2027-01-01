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
] as const;
const dir = new URL('../src/apps/lorem-ipsum-generator/locales/', import.meta.url);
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
// Format name, units and the seed label that some languages write as English does.
const SHARED_TOKENS = new Set(['Markdown', '{s} s', '{m} min', '{m} min {s} s']);
const SHARED_BY_LANG: Record<string, string[]> = {
  de: ['Seed: {seed}'],
  vi: ['Seed: {seed}'],
  it: ['Seed: {seed}'],
  nl: ['Seed: {seed}'],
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
      if (id !== 'en' && !SHARED_TOKENS.has(text) && !SHARED_BY_LANG[id]?.includes(text))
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

test('descriptions make no offline claim', () => {
  for (const [id, pack] of packs) {
    assert.doesNotMatch(
      String(pack.description),
      /offline|sin conexión|sem conexão|hors ligne|ngoại tuyến|オフライン|오프라인|离线/iu,
      id,
    );
  }
});

test('worked examples quote the Latin text and counts the generator prints', () => {
  const quote = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod';
  for (const [id, pack] of packs) {
    const { example } = pack as { example: string };
    assert.ok(example.includes(quote), id);
    assert.ok(example.includes('Id sit ullamco adipiscing aliqua nesciunt.'), id);
    for (const number of ['33', '216', '42']) assert.ok(example.includes(number), `${id} ${number}`);
  }
});
