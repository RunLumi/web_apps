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
const dir = new URL('../src/apps/css-triangle-generator/locales/', import.meta.url);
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
// Code values, and words that French spells the same way as English.
const SHARED_TOKENS = new Set(['clip-path', '#2563eb', '.triangle', '.tooltip']);
const SAME_WORDS: Record<string, string[]> = { fr: ['Direction', 'Dimensions'] };
// Absolute claims about the page. "zero-sized" and the CSS value 100% are not claims.
const CLAIMS =
  /100\s?%\s*(local|priva|client)|offline|zero (network|cookie|server)|no server|nothing is sent|hors ligne|sans serveur|sin conexión|sem servidor|senza server|ohne Server|ngoại tuyến|オフライン/i;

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
      assert.ok(!CLAIMS.test(value), `${id} ${key} claim`);
      if (id !== 'en' && !SHARED_TOKENS.has(text) && !SAME_WORDS[id]?.includes(text)) {
        assert.notEqual(value, text, `${id} ${key}`);
      }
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

test('worked examples keep the numbers and the CSS declarations of en.json', () => {
  const example = (id: string) => (packs.get(id) as { example: string }).example;
  const numbers = (id: string) => (example(id).match(/\d+/g) ?? []).sort();
  const css =
    'width: 0; height: 0; border-style: solid; border-width: 0 20px 24px 20px; border-color: transparent transparent #2563eb transparent;';
  for (const id of LANGS) {
    assert.deepEqual(numbers(id), numbers('en'), id);
    assert.ok(example(id).includes(css), id);
  }
});
