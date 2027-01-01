import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const LANGS = [
  'en',
  'vi',
  'de',
  'es-419',
  'es-es',
  'ja',
  'fr',
  'pt-br',
  'pt-pt',
  'it',
  'nl',
  'ko',
  'zh-hans',
] as const;
const dir = new URL('../src/apps/morse-code-translator/locales/', import.meta.url);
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
// Preset messages are sent as typed, and unit symbols are international.
const SHARED_KEYS = [
  'presetSos',
  'presetCq',
  'presetHello',
  'presetRegards',
  'wpmUnit',
  'hzUnit',
  'msUnit',
  'secUnit',
].map((key) => `.ui.${key}`);
// Words these languages spell like English.
const SHARED_BY_LANG: Record<string, string[]> = {
  de: ['.ui.statusGap'],
  fr: ['.ui.volumeLabel', '.ui.statusGap', '.ui.referenceCodeCol'],
  'pt-br': ['.ui.volumeLabel'],
  'pt-pt': ['.ui.volumeLabel'],
  it: ['.ui.volumeLabel', '.ui.stopButton'],
  nl: ['.ui.volumeLabel', '.ui.stopButton', '.ui.referenceCodeCol', '.ui.referenceLetters'],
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
      if (id !== 'en' && !SHARED_KEYS.includes(key) && !SHARED_BY_LANG[id]?.includes(key))
        assert.notEqual(value, text, `${id} ${key}`);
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
