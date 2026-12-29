import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  calculateGcdLcm,
  factorizeInteger,
  formatBigInt,
  parseGcdLcmInput,
} from '../src/apps/prime-gcd-lcm-calculator/primes.ts';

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
const dir = new URL('../src/apps/prime-gcd-lcm-calculator/locales/', import.meta.url);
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
// Identical to English by design:
//   2026          a preset button that is only a number.
//   Dividend      the German term for dividend is spelled the same.
//   Quotient      the German term for quotient is spelled the same.
//   Abundant      the German number-theory term is spelled the same.
//   Quotient, Type  spelled the same in French.
const SHARED_TOKENS = new Set(['2026']);
const SHARED_BY_LANG: Record<string, Set<string>> = {
  de: new Set(['Dividend', 'Quotient', 'Abundant']),
  fr: new Set(['Quotient', 'Type']),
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
      if (id !== 'en' && !SHARED_TOKENS.has(text) && !SHARED_BY_LANG[id]?.has(text)) {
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

test('worked examples quote the values the module computes', () => {
  const single = factorizeInteger(360n);
  const parsed = parseGcdLcmInput('12, 18, 24');
  assert.ok(single.ok && parsed.ok);
  const list = calculateGcdLcm(parsed.value);
  assert.ok(list.ok);
  const { exponential, expanded, divisorCount, sumOfDivisors, properDivisorSum, eulerTotient } =
    single.value;

  for (const id of LANGS) {
    const example = (packs.get(id) as { example: string }).example;
    assert.ok(example.includes(exponential), id);
    assert.ok(example.includes(expanded), id);
    assert.ok(example.includes('12, 18, 24'), id);
    assert.ok(example.includes(`= ${formatBigInt(id, sumOfDivisors)}`), id);
    const values = [divisorCount, properDivisorSum, eulerTotient, list.value.gcd, list.value.lcm];
    for (const value of values) assert.match(example, new RegExp(`(?<!\\d)${value}(?!\\d)`), id);
  }
});
