import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const dir = new URL('../src/apps/dca-calculator/locales/', import.meta.url);
const packs = new Map<string, unknown>(
  fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [file.slice(0, -5), JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'))]),
);

// Labels that are correctly the same as English: the DCA acronym, "Scenario" in Italian and the "Y" year prefix in Japanese.
const IDENTICAL = new Set(['DCA', 'it:Scenario', 'ja:Y']);

function leaves(value: unknown, path = '', out = new Map<string, string>()): Map<string, string> {
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) leaves(child, `${path}.${key}`, out);
  } else {
    out.set(path, String(value));
  }
  return out;
}

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(',');

function packProblems(id: string, en: unknown, pack: unknown): string[] {
  const problems: string[] = [];
  const source = leaves(en);
  const target = leaves(pack);
  if ([...source.keys()].join('|') !== [...target.keys()].join('|')) problems.push('keys');
  for (const [key, text] of source) {
    const other = target.get(key);
    if (other === undefined) continue;
    if (placeholders(text) !== placeholders(other)) problems.push(`placeholders ${key}`);
    if (id !== 'en' && other === text && !IDENTICAL.has(text) && !IDENTICAL.has(`${id}:${text}`))
      problems.push(`english ${key}`);
  }
  const { title = '', description = '' } = pack as { title?: string; description?: string };
  if (title.length > 60) problems.push('title length');
  if (description.length > 155) problems.push('description length');
  return problems;
}

test('every dca-calculator pack matches en.json and fits the search result limits', () => {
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
  for (const [id, pack] of packs) assert.deepEqual(packProblems(id, packs.get('en'), pack), [], id);
});

test('dca-calculator titles and descriptions are unique across packs', () => {
  for (const field of ['title', 'description'] as const) {
    const values = [...packs.values()].map((pack) => (pack as Record<string, string>)[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});

test('the dca-calculator pack check reports a broken pack', () => {
  const en = { title: 'T', description: 'D', ui: { a: 'Grow {rate}', b: 'Reset' } };
  const broken = {
    title: 'x'.repeat(61),
    description: 'x'.repeat(156),
    ui: { a: 'Grow {pct}', b: 'Reset' },
  };
  assert.deepEqual(packProblems('fr', en, broken), [
    'placeholders .ui.a',
    'english .ui.b',
    'title length',
    'description length',
  ]);
});
