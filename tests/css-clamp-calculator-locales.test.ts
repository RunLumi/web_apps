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
const dir = new URL('../src/apps/css-clamp-calculator/locales/', import.meta.url);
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
// CSS property names, CSS units and the function name are code. "Viewport" and "Token" are the
// standard words in German and Spanish web development too.
const SHARED_TOKENS = new Set([
  'font-size',
  'padding',
  'gap',
  'margin',
  'width',
  'px',
  'rem',
  'vw',
  '×',
  'CSS clamp()',
  'Viewport',
  'Token',
  // The punctuation template that joins a field label and its error message.
  '{label}: {message}',
]);
const CLAIMS =
  /100\s?%|offline|upload|zero|network|server|cookie|storage|stored|saved|ngoại tuyến|sin conexión|オフライン|오프라인|서버|쿠키|离线|離線|服务器|伺服器/i;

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

test('worked examples keep the numbers and the CSS rule of en.json', () => {
  const example = (id: string) => (packs.get(id) as { example: string }).example;
  const numbers = (id: string) => (example(id).match(/\d+(\.\d+)?/g) ?? []).sort();
  for (const id of LANGS) {
    assert.deepEqual(numbers(id), numbers('en'), id);
    assert.ok(example(id).includes('font-size: clamp(1rem, 0.6667rem + 1.6667vw, 2rem);'), id);
  }
});
