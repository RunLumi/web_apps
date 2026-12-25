import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const localesDir = new URL('../src/apps/redirect-rule-generator/locales/', import.meta.url);

// Technical tokens that are identical to English on purpose (brand, format or unit names).
// Add only with a comment saying why.
const ALLOWED_IDENTICAL = new Set<string>([
  'Cloudflare', // product name
  'Netlify', // product name
  'Apache .htaccess', // product and file name
  'Nginx', // product name
  'Diagnostics', // the same word in French (fr ui.statIssues)
  '/old-blog -> /blog\n/about.html, /about\n/legacy\t/new 302', // example input, paths only
]);

type Pack = Record<string, unknown>;

function load(file: string): Pack {
  return JSON.parse(readFileSync(new URL(file, localesDir), 'utf8')) as Pack;
}

function leaves(value: unknown, prefix = ''): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (Array.isArray(value)) {
    out.set(`${prefix}#length`, value.length);
    value.forEach((item, index) => {
      for (const [key, child] of leaves(item, `${prefix}[${index}]`)) out.set(key, child);
    });
  } else if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      for (const [leafKey, leaf] of leaves(child, prefix ? `${prefix}.${key}` : key))
        out.set(leafKey, leaf);
    }
  } else {
    out.set(prefix, value);
  }
  return out;
}

const en = load('en.json');
const enLeaves = leaves(en);
const packs = readdirSync(localesDir)
  .filter((file) => file.endsWith('.json') && file !== 'en.json')
  .sort()
  .map((file) => [file.replace(/\.json$/, ''), load(file)] as const);

describe('redirect-rule-generator locale packs', () => {
  it('ships exactly the expected locale packs', () => {
    assert.deepEqual(
      packs.map(([id]) => id),
      [
        'de',
        'es-419',
        'es-es',
        'fr',
        'it',
        'ja',
        'ko',
        'nl',
        'pt-br',
        'pt-pt',
        'vi',
        'zh-hans',
        'zh-hant',
      ],
    );
  });

  it('every pack has the same keys and array lengths as en.json', () => {
    const want = [...enLeaves.keys()].sort();
    for (const [id, pack] of packs) {
      assert.deepEqual([...leaves(pack).keys()].sort(), want, `${id} keys differ from en.json`);
    }
  });

  it('keeps placeholders and never leaves a string empty', () => {
    const tokens = (text: unknown) => (String(text).match(/\{[^{}]*\}/g) ?? []).sort().join('|');
    for (const [id, pack] of packs) {
      for (const [key, value] of leaves(pack)) {
        if (key.endsWith('#length')) continue;
        assert.ok(typeof value === 'string' && value.trim() !== '', `${id} ${key} is empty`);
        assert.equal(
          tokens(value),
          tokens(enLeaves.get(key)),
          `${id} ${key} placeholders differ from English`,
        );
      }
    }
  });

  it('keeps titles within 60 and descriptions within 155 characters, unique across locales', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const [id, pack] of [['en', en], ...packs] as const) {
      const title = String(pack.title);
      const description = String(pack.description);
      assert.ok(title.length <= 60, `${id} title has ${title.length} characters`);
      assert.ok(description.length <= 155, `${id} description has ${description.length} characters`);
      assert.ok(!titles.has(title), `${id} title repeats another locale`);
      assert.ok(!descriptions.has(description), `${id} description repeats another locale`);
      titles.add(title);
      descriptions.add(description);
    }
  });

  it('does not leave English text under a translated locale', () => {
    for (const [id, pack] of packs) {
      for (const [key, value] of leaves(pack)) {
        if (key.endsWith('#length') || enLeaves.get(key) !== value) continue;
        assert.ok(
          ALLOWED_IDENTICAL.has(String(value)),
          `${id} ${key} is still English: ${String(value)}`,
        );
      }
    }
  });
});
