import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  checkAnagram,
  checkPalindrome,
  normalizeText,
  DEFAULT_NORMALIZE_OPTIONS,
} from '../src/apps/anagram-palindrome-checker/wordplay.ts';

const LANGS = ['en', 'vi', 'es-419', 'es-es', 'de', 'ja'] as const;
const app = new URL('../src/apps/anagram-palindrome-checker/', import.meta.url);
const dir = new URL('locales/', app);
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

// Preset names quote the English phrases the buttons load, in every language.
const VERBATIM = ['Dormitory', 'Astronomer', 'Eyes', 'Cafe', 'Hello'].map((name) => `.ui.preset${name}`);
// The existing vi pack keeps the English word list of the classic preset as its placeholder.
const SHARED_BY_LANG: Record<string, string[]> = { vi: ['.ui.bulkPlaceholder'] };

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
    assert.ok(title.length >= 1 && title.length <= 60, `${id} title ${title.length}`);
    assert.ok(
      description.length >= 1 && description.length <= 155,
      `${id} description ${description.length}`,
    );
  }
  for (const field of ['title', 'description']) {
    const values = [...packs.values()].map((pack) => pack[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});

test('the Japanese example quotes what the app prints', () => {
  const pair = checkAnagram('とけい', 'けいと');
  const word = checkPalindrome('しんぶんし');
  if (!pair.ok || !word.ok) assert.fail('unexpected error');
  assert.equal(pair.data.isAnagram, true);
  assert.equal(word.data.isPalindrome, true);
  const { example } = packs.get('ja') as { example: string };
  for (const text of [pair.data.signatureA, word.data.normalized, '20260202', '20266202'])
    assert.ok(example.includes(text), text);
});

test('ignoring accents keeps the vowel signs and tone marks that spell a word', () => {
  for (const word of ['काम', 'ভালো', 'தமிழ்', 'ที่นี่', 'ကို'])
    assert.equal(normalizeText(word, DEFAULT_NORMALIZE_OPTIONS), word.normalize('NFC'), word);
  const res = checkAnagram('काम', 'कम');
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.isAnagram, false);
  assert.equal(normalizeText('Café Ελλάδα', DEFAULT_NORMALIZE_OPTIONS), 'cafeελλαδα');
});

test('the copied palindrome summary has no hard-coded English between positions', () => {
  const source = fs.readFileSync(new URL('App.tsx', app), 'utf8');
  assert.ok(!source.includes('} vs ${'));
});
