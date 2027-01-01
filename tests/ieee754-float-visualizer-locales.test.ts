import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { parseAndDecode } from '../src/apps/ieee754-float-visualizer/ieee754.ts';

const LANGS = [
  'en',
  'vi',
  'de',
  'es-419',
  'es-es',
  'ja',
  'fr',
  'pt-br',
  'pt-pt',
  'it',
  'nl',
  'ko',
  'zh-hans',
] as const;
const dir = new URL('../src/apps/ieee754-float-visualizer/locales/', import.meta.url);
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
// Presets, number formulas and tokens that the page shows verbatim in every language.
const VERBATIM = new Set([
  '0.1',
  '0.2',
  '0.1 + 0.2',
  '3.14159265',
  '-0',
  'NaN',
  'Infinity',
  '1.0',
  '1 + {frac} = {sig}',
  '0 + {frac} = {sig}',
]);
// Terms these languages take over from English unchanged.
const SHARED_BY_LANG: Record<string, string[]> = {
  'es-419': ['bits'],
  'es-es': ['bits'],
  fr: ['bits'],
  it: ['Mantissa'],
  nl: ['bits', '0 (exact)', 'Bytes (big-endian)', 'Bytes (little-endian)'],
  'pt-br': ['bits', 'Decimal', 'Mantissa', 'Zero (+0)'],
  'pt-pt': ['bits', 'Decimal', 'Mantissa', 'Zero (+0)'],
  // The existing Vietnamese pack keeps these computing terms in English.
  vi: [
    'Binary16 (Half, 16-bit)',
    'Binary32 (Single / Float, 32-bit)',
    'Binary64 (Double, 64-bit)',
    'Hex',
    'Quiet NaN',
    'Signaling NaN',
    '1 − bias {bias} = {unbiased}',
  ],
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
      if (id !== 'en' && !VERBATIM.has(text) && !SHARED_BY_LANG[id]?.includes(text))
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

test('worked examples and input hints quote what the app reads and prints', () => {
  const res = parseAndDecode('binary32', 'decimal', '0.1');
  if (!res.ok) assert.fail(res.error);
  const d = res.data;
  const quoted = [
    d.hexPrefixed,
    d.exponentBinary,
    d.mantissaBinary,
    d.mantissaHex,
    d.exactDecimal,
    d.exactError!,
    `2^${d.ulpExp2}`,
    d.ulpDecimal!,
  ];
  for (const [id, pack] of packs) {
    const { example, ui } = pack as { example: string; ui: Record<string, string> };
    for (const text of quoted) assert.ok(example.includes(text), `${id} ${text}`);
    for (const token of ['1.23e-38', '-0', 'Infinity', '-Infinity', 'NaN'])
      assert.ok(ui.inputHintDecimal.includes(token), `${id} ${token}`);
  }
});
