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
const dir = new URL('../src/apps/cubic-bezier-generator/locales/', import.meta.url);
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
// CSS keywords, the unit and the established name of the "ease out back" curve.
const SHARED_TOKENS = new Set([
  'ease',
  'ease-in',
  'ease-out',
  'ease-in-out',
  'linear',
  'Ease Out Back',
  'ms',
]);
const CLAIMS =
  /100\s?%|offline|upload|zero|network|server|cookie|storage|stored|saved|ngoại tuyến|máy chủ|sin conexión|servidor|netzwerk|speicher|オフライン|サーバー|ネットワーク|保存/i;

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

test('worked examples keep the curves and the computed values of en.json', () => {
  const example = (id: string) => (packs.get(id) as { example: string }).example;
  // A decimal point everywhere, as the app prints coordinates and the CSS rule.
  const numbers = (id: string) => (example(id).match(/-?\d+(\.\d+)?/g) ?? []).sort();
  for (const id of LANGS) {
    assert.deepEqual(numbers(id), numbers('en'), id);
    assert.ok(example(id).includes('cubic-bezier(0.34, 1.56, 0.64, 1)'), id);
    assert.ok(example(id).includes('cubic-bezier(0.36, 0, 0.66, -0.56)'), id);
  }
});
