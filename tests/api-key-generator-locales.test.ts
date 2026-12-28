import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { estimateCollision1Pct, formatCollision } from '../src/apps/api-key-generator/keygen.ts';
import type { LocaleId } from '../src/lib/i18n/locales.ts';

const dir = new URL('../src/apps/api-key-generator/locales/', import.meta.url);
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

test('every pack matches en.json and fits the search result limits', () => {
  const source = leaves(packs.get('en'));
  for (const id of ['fr', 'pt-br', 'pt-pt', 'it', 'nl', 'ko', 'zh-hans', 'zh-hant'])
    assert.ok(packs.has(id), id);
  for (const [id, pack] of packs) {
    const target = leaves(pack);
    assert.deepEqual([...target.keys()], [...source.keys()], id);
    for (const [key, text] of source)
      assert.equal(placeholders(target.get(key)!), placeholders(text), `${id} ${key}`);
    const { title, description } = pack as { title: string; description: string };
    assert.ok(title.length <= 60, `${id} title ${title.length}`);
    assert.ok(description.length <= 155, `${id} description ${description.length}`);
    assert.ok(!title.includes(' | Lumi'), id);
  }
});

test('the two Portuguese packs have their own titles and descriptions', () => {
  for (const field of ['title', 'description'])
    assert.notEqual(packs.get('pt-br')![field], packs.get('pt-pt')![field], field);
});

test('each example quotes the collision figures the way the page prints them', () => {
  for (const [id, pack] of packs) {
    for (const bits of [126, 256]) {
      const figure = formatCollision(estimateCollision1Pct(bits), id as LocaleId);
      assert.ok((pack as { example: string }).example.includes(figure), `${id} ${figure}`);
    }
  }
});
