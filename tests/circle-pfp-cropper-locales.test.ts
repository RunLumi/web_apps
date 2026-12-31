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
const dir = new URL('../src/apps/circle-pfp-cropper/locales/', import.meta.url);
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
// units, format names and pixel labels, plus words spelled the same in another language
const SHARED_TOKENS = new Set(['×', '°', ' px', '%', '128 px', '64 px', '32 px', 'Zoom', 'Rotation']);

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

// Opening a file happens in the browser, so no pack may word it as an upload.
test('the open-file instructions never say upload', () => {
  const uploadVerbs: Record<string, RegExp> = {
    en: /upload/i,
    vi: /tải (ảnh )?lên/i,
    it: /^carica/i,
    'pt-br': /^envie/i,
    'pt-pt': /^carregue/i,
    nl: /upload/i,
    ko: /업로드/,
    'zh-hans': /上传/,
    'zh-hant': /上傳/,
  };
  for (const [id, verb] of Object.entries(uploadVerbs)) {
    const { steps, ui } = packs.get(id) as { steps: string[]; ui: { emptyPrompt: string } };
    assert.doesNotMatch(steps[0], verb, id);
    assert.doesNotMatch(ui.emptyPrompt.replace(/^Hãy /, ''), verb, id);
  }
});
