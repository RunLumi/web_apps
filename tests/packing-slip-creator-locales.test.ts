import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { sanitizeForWinAnsi } from '../src/apps/packing-slip-creator/packing.ts';

// No CJK packs: the PDF uses pdf-lib standard fonts, which cannot draw CJK text.
const LANGS = ['en', 'vi', 'es-419', 'es-es', 'de', 'fr', 'pt-br', 'pt-pt', 'it'] as const;
const dir = new URL('../src/apps/packing-slip-creator/locales/', import.meta.url);
const packs = new Map<string, Record<string, unknown>>(
  fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [file.slice(0, -5), JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'))]),
);
const uiOf = (id: string) => (packs.get(id) as { ui: Record<string, string> }).ui;

function leaves(value: unknown, path = '', out = new Map<string, string>()): Map<string, string> {
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) leaves(child, `${path}.${key}`, out);
  } else {
    out.set(path, String(value));
  }
  return out;
}

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(',');
// Sample codes, units and sizes that no language translates.
const SHARED_TOKENS = new Set([
  'ORD-0001',
  '1Z999AA10123456784',
  'kg',
  'lb',
  'SKU',
  'MUG-01',
  'A4 (210 × 297 mm)',
]);
const SHARED_BY_LANG: Record<string, string[]> = {
  fr: ['Actions'],
  vi: ['Letter (8.5 × 11 in)', 'Portland, OR 97209'],
};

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

test('step 1 names the three modes as the buttons do', () => {
  for (const id of LANGS.filter((lang) => lang !== 'en' && lang !== 'vi')) {
    const { steps } = packs.get(id) as { steps: string[] };
    for (const key of ['modeSlip', 'modeLabel', 'modeBoth'])
      assert.ok(steps[0].includes(uiOf(id)[key]), `${id} ${key}`);
  }
});

test('worked examples print the weights and package number the app prints', () => {
  for (const id of LANGS) {
    const { example } = packs.get(id) as { example: string };
    for (const weight of ['1.40 kg', '0.60 kg', '0.10 kg', '2.10 kg', '4.63 lb'])
      assert.ok(example.includes(weight), `${id} ${weight}`);
    if (id !== 'en' && id !== 'vi') assert.ok(example.includes(uiOf(id).packageNumberPlaceholder), id);
  }
});

test('PDF labels keep their letters after the WinAnsi cleanup and uppercasing', () => {
  for (const id of ['es-419', 'es-es', 'de', 'fr', 'pt-br', 'pt-pt', 'it']) {
    for (const [key, text] of Object.entries(uiOf(id))) {
      if (!/^(slip|label|item|ship|order|tracking|package|carrier|notes)/.test(key)) continue;
      const printed = sanitizeForWinAnsi(text);
      assert.equal(printed, text, `${id} ${key}`);
      assert.equal(sanitizeForWinAnsi(printed.toUpperCase()), printed.toUpperCase(), `${id} ${key}`);
    }
  }
});
