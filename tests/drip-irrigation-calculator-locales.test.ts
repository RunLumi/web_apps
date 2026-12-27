import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const dir = new URL('../src/apps/drip-irrigation-calculator/locales/', import.meta.url);
const packs = new Map<string, unknown>(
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

function packProblems(en: unknown, pack: unknown): string[] {
  const problems: string[] = [];
  const source = leaves(en);
  const target = leaves(pack);
  if ([...source.keys()].join('|') !== [...target.keys()].join('|')) problems.push('keys');
  for (const [key, text] of source) {
    const other = target.get(key);
    if (other !== undefined && placeholders(text) !== placeholders(other))
      problems.push(`placeholders ${key}`);
  }
  const { title = '', description = '' } = pack as { title?: string; description?: string };
  if (title.length > 60) problems.push('title length');
  if (description.length > 155) problems.push('description length');
  if (title.includes(' | Lumi')) problems.push('title suffix');
  return problems;
}

test('every pack matches en.json and fits the search result limits', () => {
  for (const id of [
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
  ])
    assert.ok(packs.has(id), id);
  for (const [id, pack] of packs) assert.deepEqual(packProblems(packs.get('en'), pack), [], id);
});

test('titles and descriptions are unique across packs', () => {
  for (const field of ['title', 'description'] as const) {
    const values = [...packs.values()].map((pack) => (pack as Record<string, string>)[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});

test('limits accept 60 and 155 characters and reject a broken pack', () => {
  const en = { title: 'T', description: 'D', steps: ['a', 'b'], ui: { include: 'Include {day}' } };
  const boundary = { ...en, title: 'x'.repeat(60), description: 'x'.repeat(155) };
  assert.deepEqual(packProblems(en, boundary), []);

  const broken = {
    title: `${'x'.repeat(50)} | Lumi ${'x'.repeat(10)}`,
    description: 'x'.repeat(156),
    steps: ['a'],
    ui: { include: 'Include {tag}' },
  };
  assert.deepEqual(packProblems(en, broken), [
    'keys',
    'placeholders .ui.include',
    'title length',
    'description length',
    'title suffix',
  ]);
});

// Unit symbols, plus words Vietnamese or Spanish spell the same way.
const IDENTICAL = new Set(['GPH', 'GPM', 'L/h', 'L/min', 'gal', 'L', 'ft²', 'm²', 'in', 'mm', 'min']);

test('no translated leaf is left in English', () => {
  const source = leaves(packs.get('en'));
  for (const [id, pack] of packs) {
    if (id === 'en') continue;
    for (const [key, text] of leaves(pack)) {
      if (text === source.get(key)) assert.ok(IDENTICAL.has(text), `${id} ${key}: ${text}`);
    }
  }
});
