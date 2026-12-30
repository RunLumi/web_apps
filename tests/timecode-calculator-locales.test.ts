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
const app = new URL('../src/apps/timecode-calculator/', import.meta.url);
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
  // frame-rate names
  '23.976 fps',
  '24 fps',
  '25 fps',
  '29.97 NDF',
  '29.97 DF',
  '30 fps',
  '50 fps',
  '59.94 NDF',
  '59.94 DF',
  '60 fps',
  '120 fps',
  // units, symbols and timecode samples
  'fps',
  's',
  '#',
  '00:01:30:00',
  '00:10:00;00',
  '00:00:18:12\n00:00:42:06\n00:00:29:06',
]);
// Words and labels these languages take over from English unchanged.
const SHARED_BY_LANG: Record<string, string[]> = {
  de: ['Timecode', 'Frames'],
  nl: ['Timecode', 'Frames', 'frames'],
  vi: ['Timecode', '50 fps (PAL HFR NDF)'],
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
      if (id !== 'en' && !SHARED_TOKENS.has(text) && !SHARED_BY_LANG[id]?.includes(text))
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

test('step 1 names the three modes as the buttons do', () => {
  for (const [id, pack] of packs) {
    const { steps, ui } = pack as { steps: string[]; ui: Record<string, string> };
    for (const key of ['modeCalc', 'modeConvert', 'modeSum'])
      assert.ok(steps[0].includes(ui[key]), `${id} ${key}`);
  }
});

test('worked examples keep the timecodes of en.json', () => {
  const codes = (id: string) =>
    (packs.get(id) as { example: string }).example.match(/\d\d:\d\d:\d\d[:;.]\d+/g);
  assert.deepEqual(codes('en'), ['00:01:30:00', '00:01:30.000', '00:10:00;00']);
  for (const id of LANGS) assert.deepEqual(codes(id), codes('en'), id);
});

test('zero drift goes through the number formatter, so it takes the locale decimal mark', () => {
  // The component cannot be imported in node, so this reads its source.
  const source = fs.readFileSync(new URL('App.tsx', app), 'utf8');
  const zero = source.match(/if \(Math\.abs\(value\) < 0\.0005\) return (.*);/)?.[1];
  assert.equal(zero, '`${fmtSec(0)} ${ui.unitSec}`');
});
