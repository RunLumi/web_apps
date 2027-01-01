import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { computeEqualColumnWidth } from '../src/apps/css-flexbox-playground/flexbox.ts';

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
const dir = new URL('../src/apps/css-flexbox-playground/locales/', import.meta.url);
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
// CSS property names and keywords, units, symbols and product names.
const SHARED_TOKENS = new Set([
  'flex-direction',
  'flex-wrap',
  'justify-content',
  'align-items',
  'align-content',
  'align-self',
  'row-gap',
  'column-gap',
  'order',
  'flex-grow',
  'flex-shrink',
  'min-width',
  'flex',
  'auto',
  'px',
  '%',
  '#',
  'CSS',
  'HTML',
  'Tailwind',
]);
// Words these languages take over from English unchanged.
const SHARED_BY_LANG: Record<string, string[]> = {
  de: ['Horizontal'],
  'es-419': ['Horizontal', 'Vertical'],
  'es-es': ['Horizontal', 'Vertical'],
  nl: ['Item'],
  'pt-br': ['Item'],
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

test('step 1 names the presets as the buttons do', () => {
  // German and other inflected packs may decline a name, so this covers the packs checked here.
  for (const id of ['en', 'nl', 'ko', 'zh-hans', 'zh-hant']) {
    const { steps, ui } = packs.get(id) as { steps: string[]; ui: Record<string, string> };
    for (const key of ['presetNavbar', 'presetStickyFooterColumn', 'presetEqualWidthColumns']) {
      const name = ui[key].split(/[(（]/)[0].trim();
      assert.ok(steps[0].includes(name), `${id} ${key}`);
    }
  }
});

test('worked examples give the column width the app computes', () => {
  assert.equal(computeEqualColumnWidth(640, 16, 16, 3), 192);
  for (const [id, pack] of packs) {
    const { example } = pack as { example: string };
    for (const figure of ['640', '608', '576', '192'])
      assert.ok(example.includes(figure), `${id} ${figure}`);
  }
});
