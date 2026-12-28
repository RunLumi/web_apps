import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const LANGS = [
  'en',
  'vi',
  'es-419',
  'es-es',
  'pt-br',
  'pt-pt',
  'fr',
  'de',
  'it',
  'ja',
  'nl',
  'ko',
  'zh-hans',
  'zh-hant',
] as const;
const dir = new URL('../src/apps/salary-hourly-converter/locales/', import.meta.url);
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
// No leaf may equal its English text unless it is listed here as `<locale> <key>`.
const SHARED = new Set<string>([]);
// "100 %" as a claim, not the 100,000,000 amount limit.
const CLAIMS =
  /100\s?%|offline|upload|zero[\s-](?:network|cookie|server|request|upload|data)|network|server|cookie|storage|stored|saved|ngoại tuyến|sin conexión|オフライン|오프라인|서버|离线|離線|服务器|伺服器/i;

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
      assert.ok(!CLAIMS.test(value), `${id} ${key} claim`);
      if (id !== 'en' && !SHARED.has(`${id} ${key}`)) assert.notEqual(value, text, `${id} ${key}`);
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

test('the new worked examples use the numbers the app prints for the locale', () => {
  const amounts = [104000, 8666.67, 4333.33, 4000, 2000, 400, 55.32, 100000, 8333.33];
  for (const [id, code] of [
    ['nl', 'nl'],
    ['ko', 'ko'],
    ['zh-hans', 'zh-Hans'],
    ['zh-hant', 'zh-Hant'],
  ]) {
    const { example } = packs.get(id) as { example: string };
    const money = new Intl.NumberFormat(code, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    for (const amount of amounts) assert.ok(example.includes(money.format(amount)), `${id} ${amount}`);
  }
});
