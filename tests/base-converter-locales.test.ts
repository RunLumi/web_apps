import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const LANGS = [
  'en',
  'vi',
  'es-419',
  'es-es',
  'pt-br',
  'pt-pt',
  'fr',
  'de',
  'it',
  'ja',
  'nl',
  'ko',
  'zh-hans',
  'zh-hant',
] as const;
const dir = new URL('../src/apps/base-converter/locales/', import.meta.url);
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
// Code literals, plus words that are the standard term in some of these languages.
const SHARED_TOKENS = new Set([
  '255 (0xFF)',
  '42 (0x2A)',
  'bits',
  'Hex',
  'Base',
  'Octal (8)',
  'Decimal (10)',
  'Hexadecimal (16)',
  'Base {base}',
  '{bits}-bit',
  '{digit} (base {base})',
]);
const CLAIMS =
  /100\s?%|offline|upload|zero|network|server|cookie|storage|stored|saved|ngoại tuyến|sin conexión|オフライン|오프라인|서버|离线|服务器/i;

test('every pack matches en.json, is translated and fits the search result limits', () => {
  const source = leaves(packs.get('en'));
  assert.deepEqual([...packs.keys()].sort(), [...LANGS].sort());
  for (const [id, pack] of packs) {
    const target = leaves(pack);
    assert.deepEqual([...target.keys()], [...source.keys()], id);
    for (const [key, text] of source) {
      const value = target.get(key)!;
      assert.ok(value.trim(), `${id} ${key}`);
      assert.equal(placeholders(value), placeholders(text), `${id} ${key}`);
      assert.ok(!CLAIMS.test(value), `${id} ${key} claim`);
      if (id !== 'en' && !SHARED_TOKENS.has(text)) assert.notEqual(value, text, `${id} ${key}`);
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

test('worked examples keep the results the converter gives for 255', () => {
  for (const id of LANGS) {
    const { example } = packs.get(id) as { example: string };
    for (const result of ['255', '11111111', '1111 1111', '377', 'FF', '0xFF', '-1']) {
      assert.ok(example.includes(result), `${id} ${result}`);
    }
  }
});
