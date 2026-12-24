import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const localesDir = new URL('../src/apps/semver-bump-calculator/locales/', import.meta.url);

// Technical tokens that are identical to English on purpose (brand, format or unit names).
// Add only with a comment saying why.
const ALLOWED_IDENTICAL = new Set<string>([
  'alpha', // prerelease channel identifier written into the version
  'beta', // prerelease channel identifier written into the version
  'rc', // prerelease channel identifier written into the version
  'feat(auth): add OAuth2 login\nfix(api): handle empty query string\ndocs: update README', // commit input
  '\u2014', // empty table cell dash
  'MAJOR', // SemVer level name used in German
  'MINOR', // SemVer level name used in German
  'PATCH', // SemVer level name used in German
  'Minor', // German preset label, same term
  'No', // Spanish for "No"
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

const files = readdirSync(localesDir)
  .filter((file) => file.endsWith('.json'))
  .sort();
const en = load('en.json');
const enLeaves = leaves(en);
const packs = files
  .filter((file) => file !== 'en.json')
  .map((file) => [file.replace(/\.json$/, ''), load(file)] as const);

describe('semver-bump-calculator locale packs', () => {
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
    const titles = new Map<string, string>();
    const descriptions = new Map<string, string>();
    for (const [id, pack] of [['en', en], ...packs] as const) {
      const title = String(pack.title);
      const description = String(pack.description);
      assert.ok(title.length <= 60, `${id} title has ${title.length} characters`);
      assert.ok(description.length <= 155, `${id} description has ${description.length} characters`);
      assert.ok(!titles.has(title), `${id} title repeats ${titles.get(title)}`);
      assert.ok(
        !descriptions.has(description),
        `${id} description repeats ${descriptions.get(description)}`,
      );
      titles.set(title, id);
      descriptions.set(description, id);
    }
  });

  it('does not leave English text under a translated locale', () => {
    for (const [id, pack] of packs) {
      for (const [key, value] of leaves(pack)) {
        if (key.endsWith('#length')) continue;
        if (enLeaves.get(key) !== value) continue;
        assert.ok(
          ALLOWED_IDENTICAL.has(String(value)),
          `${id} ${key} is still English: ${String(value)}`,
        );
      }
    }
  });
});
