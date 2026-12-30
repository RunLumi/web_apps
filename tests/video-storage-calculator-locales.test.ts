import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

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
const app = new URL('../src/apps/video-storage-calculator/', import.meta.url);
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
  // unit abbreviations and card sizes
  'MB',
  'GB',
  'TB',
  'MiB',
  'GiB',
  'TiB',
  'Mbps',
  'kbps',
  'MB/s',
  'MB/min',
  's',
  'min',
  'bytes',
  '64 GB',
  '128 GB',
  '256 GB',
  '512 GB',
  '1 TB',
  // codec preset names
  '4K30 Raw / Cinema',
  '1080p30 YouTube H.264',
  '4K30 YouTube H.264',
  '1080p30 ProRes 422',
  '4K30 ProRes 422 HQ',
  // words spelled the same in de, es-419, fr or vi
  'Minutes',
  'Video',
  'Video (Mbps)',
  'Total',
  'Total (Mbps)',
  'Preset',
  '100% decimal',
  'Decimal',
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
