import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { analyzePalettePairs, DEFAULT_PALETTE } from '../src/apps/color-blindness-simulator/cvd.ts';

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
const dir = new URL('../src/apps/color-blindness-simulator/locales/', import.meta.url);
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
// Technical codes and names the app shows unchanged in any language.
const SHARED_TOKENS = new Set([
  'ΔE*76',
  'CIE76',
  'WCAG',
  'Rec. 709',
  'sRGB',
  'Hex',
  'CSS',
  'px',
  'MP',
  'JPEG',
  'PNG',
  'WebP',
  'Aa',
]);
// Words that are the standard term in that language and happen to match English.
const SAME_WORD: Record<string, string[]> = {
  'es-419': ['Error', 'Color', 'Original'],
  'es-es': ['Error', 'Color', 'Original'],
  de: ['Original', 'Status'],
  fr: ['Original', 'Dimensions'],
  'pt-br': ['Original', 'Status'],
  'pt-pt': ['Original'],
  nl: ['Info', 'Status'],
};
const UPLOAD =
  /upload|tải (ảnh )?lên|\bsub(ir|e|es|en|ido|ida)\b|hochl[aä]d|hochgeladen|アップロード|téléverse|geüpload|업로드|上传|上傳|(?<!télé)\bcharg|\bcarreg|\bcaric/i;
const CLAIMS = new RegExp(
  [
    '100\\s?%',
    'offline',
    'zero (network|server)',
    'no server',
    'without (a )?server',
    'không (cần|có) máy chủ',
    'sin (servidor|solicitudes de red|peticiones de red)',
    '(ohne|kein(en)?) Server',
    'keine Netzwerk',
    'サーバー(不要|なし|を使わ)',
    '通信(なし|ゼロ)',
    'geen server',
    '오프라인',
    '서버 (없이|불필요)',
    '离线|離線',
    '无需服务器|無需伺服器',
  ].join('|'),
  'i',
);
// The privacy badge may name uploading, but only to deny it.
const DENIAL: Record<string, RegExp> = {
  en: /nothing is uploaded/i,
  vi: /không tải/i,
  'es-419': /no se sube nada/i,
  'es-es': /no se sube nada/i,
  de: /nichts wird hochgeladen/i,
  ja: /アップロードされません/,
  fr: /rien n’est envoyé/i,
  'pt-br': /nada é enviado/i,
  'pt-pt': /nada é enviado/i,
  it: /nulla viene inviato/i,
  nl: /niets geüpload/i,
  ko: /업로드되지 않아요/,
  'zh-hans': /不会上传/,
  'zh-hant': /不會上傳/,
};

test('every pack matches en.json, is translated and fits the search result limits', () => {
  const source = leaves(packs.get('en'));
  assert.deepEqual([...packs.keys()].sort(), [...LANGS].sort());
  for (const [id, pack] of packs) {
    const target = leaves(pack);
    assert.deepEqual([...target.keys()], [...source.keys()], id);
    for (const [key, text] of source) {
      const value = target.get(key)!;
      assert.ok(value.trim(), `${id} ${key}`);
      assert.equal(placeholders(value), placeholders(text), `${id} ${key}`);
      assert.ok(!CLAIMS.test(value), `${id} ${key} claim`);
      if (key === '.ui.privacyBadge') assert.match(value, DENIAL[id], id);
      else assert.ok(!UPLOAD.test(value), `${id} ${key} upload`);
      if (id !== 'en' && !SHARED_TOKENS.has(text) && !SAME_WORD[id]?.includes(text)) {
        assert.notEqual(value, text, `${id} ${key}`);
      }
    }
    const { title, description } = pack as { title: string; description: string };
    assert.ok(title.length <= 60, `${id} title ${title.length}`);
    assert.ok(description.length <= 155, `${id} description ${description.length}`);
    assert.ok(!title.includes('Lumi'), id);
  }
  for (const field of ['title', 'description']) {
    const values = [...packs.values()].map((pack) => pack[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});

test('worked examples keep the colors and distances the app gives', () => {
  for (const id of LANGS) {
    const { example } = packs.get(id) as { example: string };
    const number = new Intl.NumberFormat(id);
    const results = ['#dc2626', '#16a34a', '#8f801b', '#958951', '17'];
    for (const result of [...results, number.format(122.3), number.format(21.1)]) {
      assert.ok(example.includes(result), `${id} ${result}`);
    }
  }
});

test('each worked example names the status the app gives the pair', () => {
  const pair = analyzePalettePairs(DEFAULT_PALETTE, 'deuteranopia').find(
    (item) => item.id === 'error-success',
  );
  assert.equal(pair?.status, 'caution');
  for (const id of LANGS) {
    const { example, ui } = packs.get(id) as { example: string; ui: Record<string, string> };
    assert.ok(example.includes(ui.statusCaution), id);
  }
});
