import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { getLocale, type LocaleId } from '../src/lib/i18n/locales.ts';
import {
  generateShapePlan,
  stackUnit,
  type ShapeMode,
  type ThicknessMode,
} from '../src/apps/minecraft-circle-generator/voxel.ts';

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
] as const;
const dir = new URL('../src/apps/minecraft-circle-generator/locales/', import.meta.url);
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
// Words these languages share with English.
const SHARED_BY_LANG: Record<string, string[]> = {
  de: ['Ellipse'],
  fr: ['Ellipse'],
  nl: ['Diameter'],
  vi: ['block', 'stack'],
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
      if (id !== 'en' && !SHARED_BY_LANG[id]?.includes(value))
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

test('step 1 names the shapes and styles as the buttons do', () => {
  for (const [id, pack] of packs) {
    const { steps, ui } = pack as { steps: string[]; ui: Record<string, string> };
    for (const key of ['shapeDome', 'shapeSphere', 'thicknessThin', 'thicknessFilled'])
      assert.ok(steps[0].toLowerCase().includes(ui[key].toLowerCase()), `${id} ${key}`);
  }
});

test('every worked example quotes the block counts the planner computes', () => {
  const total = (mode: ShapeMode, thickness: ThicknessMode) => {
    const result = generateShapePlan({ mode, thickness, width: 17, height: 17 });
    assert.ok(result.ok);
    return result.value.totalStacks;
  };
  const shapes = [
    total('circle', 'thin'),
    total('disc', 'filled'),
    total('circle', 'thick'),
    total('dome', 'thin'),
    total('sphere', 'thin'),
  ];
  for (const [id, pack] of packs) {
    const example = String(pack.example);
    const { ui } = pack as { ui: Record<string, string> };
    for (const { total: blocks, stacks, remainder } of shapes) {
      assert.ok(example.includes(String(blocks)), `${id} ${blocks}`);
      // The count line exactly as the page prints it in this locale.
      const unit = stackUnit(getLocale(id as LocaleId).code, stacks, ui.stackOne, ui.stackMany);
      assert.ok(example.includes(`${stacks} ${unit} + ${remainder}`), `${id} ${blocks}`);
    }
  }
});
