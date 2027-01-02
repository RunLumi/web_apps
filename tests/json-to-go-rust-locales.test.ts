import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const localesDir = new URL('../src/apps/json-to-go-rust/locales/', import.meta.url);

// Leaves that are identical to English on purpose, as `<locale>:<leaf>`. Add only with a comment saying why.
const ALLOWED_IDENTICAL = new Set<string>([
  // default root struct name, a code identifier set in codegen.ts
  'de:ui.rootNamePlaceholder',
  'es-419:ui.rootNamePlaceholder',
  'es-es:ui.rootNamePlaceholder',
  'ja:ui.rootNamePlaceholder',
  'vi:ui.rootNamePlaceholder',
  'fr:ui.rootNamePlaceholder',
  'it:ui.rootNamePlaceholder',
  'pt-br:ui.rootNamePlaceholder',
  'pt-pt:ui.rootNamePlaceholder',
  'ko:ui.rootNamePlaceholder',
  'nl:ui.rootNamePlaceholder',
  'zh-hans:ui.rootNamePlaceholder',
  'zh-hant:ui.rootNamePlaceholder',
  'ca:ui.rootNamePlaceholder',
  'cs:ui.rootNamePlaceholder',
  'da:ui.rootNamePlaceholder',
  'fi:ui.rootNamePlaceholder',
  'he:ui.rootNamePlaceholder',
  'hu:ui.rootNamePlaceholder',
  'nb:ui.rootNamePlaceholder',
  'pl:ui.rootNamePlaceholder',
  'sk:ui.rootNamePlaceholder',
  'sv:ui.rootNamePlaceholder',
  'ar:ui.rootNamePlaceholder',
  'bg:ui.rootNamePlaceholder',
  'el:ui.rootNamePlaceholder',
  'et:ui.rootNamePlaceholder',
  'fil:ui.rootNamePlaceholder',
  'hi:ui.rootNamePlaceholder',
  'hr:ui.rootNamePlaceholder',
  'id:ui.rootNamePlaceholder',
  'lv:ui.rootNamePlaceholder',
  'ml:ui.rootNamePlaceholder',
  'ms:ui.rootNamePlaceholder',
  'pa:ui.rootNamePlaceholder',
  'ro:ui.rootNamePlaceholder',
  'ru:ui.rootNamePlaceholder',
  'th:ui.rootNamePlaceholder',
  'tr:ui.rootNamePlaceholder',
  'uk:ui.rootNamePlaceholder',
  'ur:ui.rootNamePlaceholder',
  'bn:ui.rootNamePlaceholder',
  'gu:ui.rootNamePlaceholder',
  'kn:ui.rootNamePlaceholder',
  'lt:ui.rootNamePlaceholder',
  'mr:ui.rootNamePlaceholder',
  'sl:ui.rootNamePlaceholder',
  'sr-latn:ui.rootNamePlaceholder',
  'ta:ui.rootNamePlaceholder',
  'te:ui.rootNamePlaceholder',
  // language and crate name on the output tab
  'de:ui.targetRust',
  'es-419:ui.targetRust',
  'es-es:ui.targetRust',
  'ja:ui.targetRust',
  'vi:ui.targetRust',
  'ko:ui.targetRust',
  'nl:ui.targetRust',
  'zh-hans:ui.targetRust',
  'zh-hant:ui.targetRust',
  'ca:ui.targetRust',
  'cs:ui.targetRust',
  'da:ui.targetRust',
  'fi:ui.targetRust',
  'he:ui.targetRust',
  'hu:ui.targetRust',
  'nb:ui.targetRust',
  'pl:ui.targetRust',
  'sk:ui.targetRust',
  'sv:ui.targetRust',
  'ar:ui.targetRust',
  'bg:ui.targetRust',
  'el:ui.targetRust',
  'et:ui.targetRust',
  'fil:ui.targetRust',
  'hi:ui.targetRust',
  'hr:ui.targetRust',
  'id:ui.targetRust',
  'lv:ui.targetRust',
  'ml:ui.targetRust',
  'ms:ui.targetRust',
  'pa:ui.targetRust',
  'ro:ui.targetRust',
  'ru:ui.targetRust',
  'th:ui.targetRust',
  'tr:ui.targetRust',
  'uk:ui.targetRust',
  'ur:ui.targetRust',
  'bn:ui.targetRust',
  'gu:ui.targetRust',
  'kn:ui.targetRust',
  'lt:ui.targetRust',
  'mr:ui.targetRust',
  'sl:ui.targetRust',
  'sr-latn:ui.targetRust',
  'ta:ui.targetRust',
  'te:ui.targetRust',
  // Dutch uses the English plural of the Go and Rust keyword struct
  'nl:ui.statStructs',
  // the same word in German
  'de:ui.statOptional',
  // the same verb and format name in Indonesian and Malay
  'id:ui.formatJson',
  'ms:ui.formatJson',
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

describe('json-to-go-rust locale packs', () => {
  it('every pack has the same keys and array lengths as en.json', () => {
    const want = [...enLeaves.keys()].sort();
    for (const [id, pack] of packs) {
      assert.deepEqual([...leaves(pack).keys()].sort(), want, `${id} keys differ from en.json`);
    }
  });

  it('keeps placeholders and never leaves a string empty', () => {
    // Only {name} tokens: braces such as interface{} and JSON samples are code, not placeholders.
    const tokens = (text: unknown) => (String(text).match(/\{[A-Za-z_]\w*\}/g) ?? []).sort().join();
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
      assert.ok(!title.includes(' | Lumi'), `${id} title has the site suffix`);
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
          ALLOWED_IDENTICAL.has(`${id}:${key}`),
          `${id} ${key} is still English: ${String(value)}`,
        );
      }
    }
  });
});
