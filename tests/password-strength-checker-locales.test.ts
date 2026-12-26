import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

type Pack = Record<string, unknown> & { title: string; description: string };

const dir = new URL('../src/apps/password-strength-checker/locales/', import.meta.url);
const packs = new Map<string, Pack>(
  readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [file.slice(0, -5), JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as Pack]),
);
const en = packs.get('en')!;

// One entry per leaf, "path" -> sorted placeholders, so missing keys and short arrays both show up.
function shape(value: unknown, path = '', out: Record<string, string> = {}): Record<string, string> {
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) shape(child, `${path}.${key}`, out);
  } else {
    out[path] = [...new Set(String(value).match(/\{\w+\}/g) ?? [])].sort().join(',');
  }
  return out;
}

function problems(pack: Pack): string[] {
  const found: string[] = [];
  const expected = shape(en);
  const actual = shape(pack);
  for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
    if (!(key in actual)) found.push(`missing ${key}`);
    else if (!(key in expected)) found.push(`extra ${key}`);
    else if (actual[key] !== expected[key]) found.push(`placeholders ${key}`);
  }
  if (pack.title.length > 60) found.push('title too long');
  if (pack.description.length > 155) found.push('description too long');
  if (pack.title.includes(' | Lumi')) found.push('title suffix');
  return found;
}

test('every pack matches en.json and fits the search result limits', () => {
  assert.ok(packs.has('zh-hant'));
  for (const [id, pack] of packs) assert.deepEqual(problems(pack), [], id);
});

test('titles and descriptions are unique across packs', () => {
  for (const field of ['title', 'description'] as const) {
    assert.equal(new Set([...packs.values()].map((pack) => pack[field])).size, packs.size, field);
  }
});

test('a title of exactly 60 and a description of exactly 155 characters are accepted', () => {
  assert.deepEqual(problems({ ...en, title: 'a'.repeat(60), description: 'b'.repeat(155) }), []);
});

test('a broken pack is rejected', () => {
  const broken = structuredClone(en) as Pack & { steps: string[]; ui: Record<string, string> };
  broken.title = 'a'.repeat(61);
  broken.description = 'b'.repeat(156);
  broken.steps.pop();
  broken.ui.durationYears = 'years';
  assert.deepEqual(problems(broken).sort(), [
    'description too long',
    'missing .steps.2',
    'placeholders .ui.durationYears',
    'title too long',
  ]);
});
