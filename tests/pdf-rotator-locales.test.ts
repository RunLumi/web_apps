import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../src/apps/pdf-rotator/locales/', import.meta.url);

type Pack = Record<string, unknown>;

function readPack(file: string): Pack {
  return JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as Pack;
}

const en = readPack('en.json');
const packs = new Map(
  readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [file.replace(/\.json$/, ''), readPack(file)]),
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

function problems(pack: Pack): string[] {
  const found: string[] = [];
  const expected = leaves(en);
  const actual = leaves(pack);
  if ([...actual.keys()].join('|') !== [...expected.keys()].join('|')) found.push('keys');
  for (const [key, text] of expected) {
    const value = actual.get(key) ?? '';
    if (!value.trim()) found.push(`empty ${key}`);
    if (placeholders(value) !== placeholders(text)) found.push(`placeholders ${key}`);
  }
  const title = String(pack.title ?? '');
  if (title.length > 60) found.push('title length');
  if (title.includes(' | Lumi')) found.push('title suffix');
  if (String(pack.description ?? '').length > 155) found.push('description length');
  return found;
}

test('every pdf-rotator pack matches en.json and fits the SERP limits', () => {
  for (const id of ['en', 'fr', 'it', 'pt-br', 'pt-pt']) assert.ok(packs.has(id), id);
  for (const [id, pack] of packs) assert.deepEqual(problems(pack), [], id);
});

test('pdf-rotator titles and descriptions are unique across packs', () => {
  for (const field of ['title', 'description']) {
    const values = [...packs.values()].map((pack) => pack[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});

test('title of 60 and description of 155 characters are accepted, one more is not', () => {
  assert.deepEqual(problems({ ...en, title: 'a'.repeat(60), description: 'b'.repeat(155) }), []);
  assert.deepEqual(problems({ ...en, title: 'a'.repeat(61), description: 'b'.repeat(156) }), [
    'title length',
    'description length',
  ]);
});

test('a broken pack is rejected', () => {
  const ui = { ...(en.ui as Record<string, string>), pageLabel: 'Page' };
  delete (ui as Record<string, string>).pageReset;
  const found = problems({ ...en, title: 'Rotate PDF | Lumi', ui });
  assert.ok(found.includes('keys'));
  assert.ok(found.includes('placeholders .ui.pageLabel'));
  assert.ok(found.includes('title suffix'));
});
