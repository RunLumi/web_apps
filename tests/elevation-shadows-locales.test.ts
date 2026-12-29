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
const app = new URL('../src/apps/elevation-shadows/', import.meta.url);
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
  'Material', // design system name
  'iOS / macOS', // platform names
  'Tailwind', // framework name
  'Minimal SaaS', // name of the curated scale, printed on its tab
  'Tailwind v4', // framework name and version
  'JSON', // file format name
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

test('step 3 sends the reader to the copy button, which every pack names as the UI does', () => {
  // Selecting a card only selects it; copying needs the button.
  for (const [id, pack] of packs) {
    const { steps, ui } = pack as { steps: string[]; ui: { copyRule: string } };
    assert.ok(steps[2].includes(ui.copyRule), id);
  }
});

test('the custom hex text field has its own accessible name', () => {
  // The wrapping <label> only names its first control, the color picker.
  const source = fs.readFileSync(new URL('App.tsx', app), 'utf8');
  const field = source.match(/<input\s+type="text"[\s\S]*?\/>/)?.[0];
  assert.ok(field);
  assert.ok(field.includes('aria-label={ui.tintHexLabel}'));
});

test('worked examples keep the CSS rule of en.json', () => {
  const rule = (id: string) =>
    (packs.get(id) as { example: string }).example.match(/box-shadow: .*;$/)?.[0];
  assert.ok(rule('en'));
  for (const id of LANGS) assert.equal(rule(id), rule('en'), id);
});

test('multipliers in the copy read like the slider does in that language', () => {
  for (const [id, pack] of packs) {
    const { steps, example } = pack as { steps: string[]; example: string };
    const comma = new Intl.NumberFormat(id).format(1.5) === '1,5';
    assert.ok(example.includes(comma ? '1,5×' : '1.5×'), id);
    assert.doesNotMatch(steps[1], comma ? /\d\.\d×/ : /\d,\d×/, id);
  }
});
