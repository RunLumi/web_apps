import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { calculateBitwise, computeBitwiseOp } from '../src/apps/bitwise-operator-calculator/bitwise.ts';

const LANGS = ['en', 'vi', 'es-419', 'es-es', 'de', 'ja', 'fr', 'pt-br', 'pt-pt', 'it'] as const;
const dir = new URL('../src/apps/bitwise-operator-calculator/locales/', import.meta.url);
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

// Operator names, base abbreviations and the A/B row names are shown as written in every language.
const VERBATIM = [
  ...['AND', 'OR', 'XOR', 'NAND', 'NOR', 'XNOR', 'NOT'].flatMap((op) => [
    `.ui.op${op}`,
    `.ui.opCmp${op}`,
  ]),
  ...['Dec', 'Hex', 'Bin', 'Oct'].map((base) => `.ui.base${base}`),
  '.ui.stripRowA',
  '.ui.stripRowB',
];
// Words that a language takes over from English unchanged.
const SHARED_BY_LANG: Record<string, string[]> = {
  vi: ['.ui.widthOption', '.ui.presetDefault', '.ui.bitIndexFormat', '.ui.colHex', '.ui.summaryHexLine'],
  'es-419': [
    '.ui.noLabel',
    '.ui.byteRangeLabel',
    '.ui.bitIndexFormat',
    '.ui.colDecimal',
    '.ui.colHex',
    '.ui.rowHex',
    '.ui.rowOctal',
    '.ui.summaryDecLine',
    '.ui.summaryHexLine',
    '.ui.summaryOctLine',
  ],
  'es-es': [
    '.ui.noLabel',
    '.ui.byteRangeLabel',
    '.ui.bitIndexFormat',
    '.ui.colDecimal',
    '.ui.colHex',
    '.ui.rowHex',
    '.ui.rowOctal',
    '.ui.summaryDecLine',
    '.ui.summaryHexLine',
    '.ui.summaryOctLine',
  ],
  de: [
    '.ui.operatorLabel',
    '.ui.operandALabel',
    '.ui.operandBLabel',
    '.ui.errorPrefixA',
    '.ui.errorPrefixB',
    '.ui.byteRangeLabel',
    '.ui.bitIndexFormat',
    '.ui.colFormat',
    '.ui.colHex',
    '.ui.colOperation',
    '.ui.summaryHexLine',
  ],
  fr: [
    '.ui.byteRangeLabel',
    '.ui.bitIndexFormat',
    '.ui.colFormat',
    '.ui.colAction',
    '.ui.colHex',
    '.ui.rowOctal',
    '.ui.summaryOpLine',
    '.ui.summaryHexLine',
    '.ui.summaryOctLine',
  ],
  'pt-br': [
    '.ui.bitIndexFormat',
    '.ui.byteRangeLabel',
    '.ui.colDecimal',
    '.ui.colHex',
    '.ui.rowHex',
    '.ui.rowOctal',
    '.ui.summaryDecLine',
    '.ui.summaryHexLine',
    '.ui.summaryOctLine',
  ],
  'pt-pt': [
    '.ui.bitIndexFormat',
    '.ui.byteRangeLabel',
    '.ui.colDecimal',
    '.ui.colHex',
    '.ui.rowHex',
    '.ui.rowOctal',
    '.ui.summaryDecLine',
    '.ui.summaryHexLine',
    '.ui.summaryOctLine',
  ],
  it: ['.ui.noLabel', '.ui.bitIndexFormat', '.ui.colHex', '.ui.summaryHexLine'],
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
      if (id !== 'en' && !VERBATIM.includes(key) && !SHARED_BY_LANG[id]?.includes(key))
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

test('worked examples quote the numbers the calculator prints', () => {
  const res = calculateBitwise({
    inputA: '170',
    inputB: '204',
    baseA: 10,
    baseB: 10,
    shiftInput: '1',
    bits: 8,
    signedness: 'unsigned',
    operator: 'AND',
  });
  if (!res.ok) assert.fail(res.error);
  const { operandA, operandB, result } = res.data;
  const quoted = [
    `A = ${operandA.decimalDisplay} (${operandA.hexPrefixed}, ${operandA.binaryGrouped})`,
    `B = ${operandB.decimalDisplay} (${operandB.hexPrefixed}, ${operandB.binaryGrouped})`,
    `${result.decimalDisplay} (${result.hexPrefixed}, ${result.binaryGrouped}`,
    result.octalPrefixed,
    result.decimalSigned,
  ];
  assert.equal(computeBitwiseOp(0x81n, 0n, 'ROL', 8, 1), 3n);
  for (const [id, pack] of packs) {
    const { example, faqs } = pack as { example: string; faqs: { a: string }[] };
    for (const text of quoted) assert.ok(example.includes(text), `${id} ${text}`);
    for (const text of ['0x44 (68)', '0xC4', '-60']) assert.ok(faqs[0].a.includes(text), id);
    assert.ok(faqs[1].a.includes('0x03 (0000 0011)'), id);
  }
});
