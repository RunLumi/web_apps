// Structure check for this app's locale packs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const LANGS = ['en', 'vi', 'es-419', 'es-es', 'de', 'ja', 'fr', 'pt-br', 'pt-pt', 'it', 'nl', 'ko', 'zh-hans', 'zh-hant'] as const;
const app = new URL('../src/apps/youtube-timestamp-validator/', import.meta.url);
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
const SHARED_TOKENS = new Set([
  // symbols and the seconds unit
  '#',
  '—',
  's',
  // words spelled the same in es-419, es-es or de
  'Error',
  'General',
  'Status',
  // loan word used by fr, it and pt-br
  'Timestamp',
]);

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
      if (id !== 'en' && !SHARED_TOKENS.has(text)) assert.notEqual(value, text, `${id} ${key}`);
    }
    const { title, description, faqs, ui } = pack as {
      title: string;
      description: string;
      faqs: { a: string }[];
      ui: { preserveZeroLabel: string };
    };
    assert.ok(title.length <= 60, `${id} title ${title.length}`);
    assert.ok(description.length <= 155, `${id} description ${description.length}`);
    assert.ok(!title.includes(' | Lumi'), id);
    // the shift FAQ names the checkbox by its on-screen label
    assert.ok(faqs[2].a.includes(ui.preserveZeroLabel), `${id} faq checkbox label`);
  }
  for (const field of ['title', 'description']) {
    const values = [...packs.values()].map((pack) => pack[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});
