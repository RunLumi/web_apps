import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const dir = new URL('../src/apps/svg-color-replacer/locales/', import.meta.url);
const packs = new Map<string, unknown>(
  fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [file.slice(0, -5), JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'))]),
);

// Labels that a pack writes the same way as English ("Color A" is also Spanish).
const SAME_AS_ENGLISH: Record<string, string[]> = {
  de: ['KB'],
  'es-419': ['KB', 'Color A', 'Color B'],
  'es-es': ['KB', 'Color A', 'Color B'],
  it: ['KB'],
  ja: ['KB'],
  'pt-br': ['KB'],
  'pt-pt': ['KB'],
  vi: ['KB', 'alpha'],
  nl: ['KB'],
  ko: ['KB'],
  'zh-hans': ['KB'],
  'zh-hant': ['KB'],
};

function leaves(value: unknown, path = '', out = new Map<string, string>()): Map<string, string> {
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) leaves(child, `${path}.${key}`, out);
  } else {
    out.set(path, String(value));
  }
  return out;
}

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(',');

test('every pack matches en.json, is translated and fits the search result limits', () => {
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
  const source = leaves(packs.get('en'));
  for (const [id, pack] of packs) {
    const target = leaves(pack);
    assert.deepEqual([...target.keys()], [...source.keys()], `${id} keys`);
    for (const [key, text] of source) {
      const other = target.get(key)!;
      assert.equal(placeholders(other), placeholders(text), `${id} placeholders ${key}`);
      if (id !== 'en' && !SAME_AS_ENGLISH[id]?.includes(text))
        assert.notEqual(other, text, `${id} untranslated ${key}`);
    }
    const { title, description } = pack as { title: string; description: string };
    assert.ok(title.length <= 60, `${id} title ${title.length}`);
    assert.ok(description.length <= 155, `${id} description ${description.length}`);
  }
});

test('titles and descriptions are unique across packs', () => {
  for (const field of ['title', 'description'] as const) {
    const values = [...packs.values()].map((pack) => (pack as Record<string, string>)[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});
