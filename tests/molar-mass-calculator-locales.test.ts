import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const localesDir = new URL('../src/apps/molar-mass-calculator/locales/', import.meta.url);

type Pack = Record<string, unknown>;

function load(file: string): Pack {
  return JSON.parse(readFileSync(new URL(file, localesDir), 'utf8')) as Pack;
}

function leaves(value: unknown, prefix = ''): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (Array.isArray(value)) {
    out.set(`${prefix}#length`, value.length);
    value.forEach((item, index) => {
      for (const [key, leaf] of leaves(item, `${prefix}[${index}]`)) out.set(key, leaf);
    });
  } else if (value !== null && typeof value === 'object') {
    for (const [name, child] of Object.entries(value)) {
      for (const [key, leaf] of leaves(child, prefix ? `${prefix}.${name}` : name)) out.set(key, leaf);
    }
  } else {
    out.set(prefix, value);
  }
  return out;
}

const tokens = (text: unknown) => (String(text).match(/\{[A-Za-z_]\w*\}/g) ?? []).sort().join();

/** Every rule a set of packs breaks, measured against the English pack. */
function problems(en: Pack, packs: readonly (readonly [string, Pack])[]): string[] {
  const found: string[] = [];
  const enLeaves = leaves(en);
  const want = [...enLeaves.keys()].sort().join('\n');
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const [id, pack] of [['en', en], ...packs] as const) {
    const packLeaves = leaves(pack);
    if ([...packLeaves.keys()].sort().join('\n') !== want) found.push(`${id}: keys`);
    for (const [key, value] of packLeaves) {
      if (key.endsWith('#length')) {
        if (value !== enLeaves.get(key)) found.push(`${id}: length ${key}`);
      } else if (typeof value !== 'string' || value.trim() === '') {
        found.push(`${id}: empty ${key}`);
      } else if (tokens(value) !== tokens(enLeaves.get(key))) {
        found.push(`${id}: placeholders ${key}`);
      }
    }
    const title = String(pack.title);
    const description = String(pack.description);
    if (title.length > 60) found.push(`${id}: title too long`);
    if (description.length > 155) found.push(`${id}: description too long`);
    if (title.includes(' | Lumi')) found.push(`${id}: title suffix`);
    if (titles.has(title)) found.push(`${id}: duplicate title`);
    if (descriptions.has(description)) found.push(`${id}: duplicate description`);
    titles.add(title);
    descriptions.add(description);
  }
  return found;
}

const en = load('en.json');
const packs = readdirSync(localesDir)
  .filter((file) => file.endsWith('.json') && file !== 'en.json')
  .sort()
  .map((file) => [file.replace(/\.json$/, ''), load(file)] as const);

describe('molar-mass-calculator locale packs', () => {
  it('every shipped pack matches en.json and fits the search result limits', () => {
    assert.ok(packs.some(([id]) => id === 'fr'));
    assert.deepEqual(problems(en, packs), []);
  });

  it('accepts a title of exactly 60 and a description of exactly 155 characters', () => {
    const pack = { ...en, title: 'a'.repeat(60), description: 'b'.repeat(155) };
    assert.deepEqual(problems(en, [['xx', pack]]), []);
  });

  it('rejects a broken pack', () => {
    const broken = {
      ...en,
      title: 'a'.repeat(61),
      description: 'b'.repeat(156),
      steps: ['one step'],
      ui: { ...(en.ui as Pack), errTooLong: 'no placeholder' },
    };
    const found = problems(en, [['xx', broken]]);
    for (const expected of [
      'xx: keys',
      'xx: title too long',
      'xx: description too long',
      'xx: length steps#length',
      'xx: placeholders ui.errTooLong',
    ]) {
      assert.ok(found.includes(expected), `missing ${expected}`);
    }
  });
});
