import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { savingLabel, savingPercent } from '../src/apps/image-compressor/logic.ts';

const NO_SAVING = 'No size saving';
const TRANSLATED = ['es-es', 'de', 'ja', 'fr'];

const readText = (relPath: string): string => readFileSync(new URL(relPath, import.meta.url), 'utf8');
const loadLocale = (id: string): any =>
  JSON.parse(readText(`../src/apps/image-compressor/locales/${id}.json`));

// Every string leaf keyed by its path, so two locales can be compared entry by entry.
function leaves(root: unknown): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (node: unknown, at: string): void => {
    if (typeof node === 'string') out.set(at, node);
    else if (Array.isArray(node)) node.forEach((item, i) => walk(item, `${at}[${i}]`));
    else if (node && typeof node === 'object') {
      for (const key of Object.keys(node).sort()) {
        walk((node as Record<string, unknown>)[key], at ? `${at}.${key}` : key);
      }
    }
  };
  walk(root, '');
  return out;
}

test('savingPercent rounds the saving and returns 0 for an empty original', () => {
  // Valid case: a 40% reduction
  assert.equal(savingPercent(1000, 600), 40);
  // Boundary: a 0.5% saving rounds up to 1, a 0.4% saving rounds down to 0
  assert.equal(savingPercent(1000, 995), 1);
  assert.equal(savingPercent(1000, 996), 0);
  // Failure paths: output larger than input, empty original, invalid output
  assert.equal(savingPercent(1000, 1200), -20);
  assert.equal(savingPercent(0, 500), 0);
  assert.equal(savingPercent(1000, Number.NaN), 0);
});

test('savingLabel never shows a minus zero percent', () => {
  // Valid case
  assert.equal(savingLabel(1000, 600, NO_SAVING), '\u221240%');
  // Boundary: 1% is shown, 0% is not
  assert.equal(savingLabel(1000, 995, NO_SAVING), '\u22121%');
  assert.equal(savingLabel(1000, 996, NO_SAVING), NO_SAVING);
  // Failure paths: no change, output growth, empty original
  assert.equal(savingLabel(1000, 1000, NO_SAVING), NO_SAVING);
  assert.equal(savingLabel(1000, 1200, NO_SAVING), NO_SAVING);
  assert.equal(savingLabel(0, 0, NO_SAVING), NO_SAVING);
});

test('App renders the size row through savingLabel', () => {
  const app = readText('../src/apps/image-compressor/App.tsx');
  assert.match(app, /import \{ savingLabel \} from '\.\/logic';/);
  assert.match(app, /savingLabel\(file\.size, result\.bytes, ui\.noSaving\)/);
  assert.doesNotMatch(app, /Math\.round\(100 \* \(1 - result\.bytes/);
});

test('encode failure copy names only remedies the tool can apply', () => {
  const { ui } = loadLocale('en');
  // Valid case: JPEG output covers browsers without WebP encoding; a smaller
  // longest side covers canvas size limits.
  assert.match(ui.errorEncode, /JPEG output/);
  assert.match(ui.errorEncode, /smaller longest side/);
  // Failure path: the canvas is sized by the output, so input megapixels are not a remedy.
  assert.doesNotMatch(ui.errorEncode, /megapixel/i);
});

test('every locale keeps titles within 60 and descriptions within 155 characters', () => {
  for (const id of ['en', ...TRANSLATED]) {
    const { title, description } = loadLocale(id);
    assert.ok(title.length > 0 && title.length <= 60, `${id} title has ${title.length} characters`);
    assert.ok(
      description.length > 0 && description.length <= 155,
      `${id} description has ${description.length} characters`,
    );
  }
});

test('translated locales mirror the English keys, steps and FAQs without English fallback', () => {
  const en = loadLocale('en');
  const enLeaves = leaves(en);
  for (const id of TRANSLATED) {
    const locale = loadLocale(id);
    const map = leaves(locale);
    assert.deepEqual([...map.keys()].sort(), [...enLeaves.keys()].sort(), `${id} key set`);
    assert.equal(locale.steps.length, en.steps.length, `${id} step count`);
    assert.equal(locale.faqs.length, en.faqs.length, `${id} FAQ count`);
    for (const [path, value] of map) {
      assert.ok(value.trim().length > 0, `${id} ${path} is empty`);
      assert.notEqual(value, enLeaves.get(path), `${id} ${path} is still English`);
    }
  }
});

test('each translated example keeps the English numbers in the same order', () => {
  const numbers = (text: string) => text.match(/\d+/g);
  const expected = numbers(loadLocale('en').example);
  assert.deepEqual(expected, ['4032', '3024', '1600', '1600', '1200']);
  for (const id of TRANSLATED) {
    assert.deepEqual(numbers(loadLocale(id).example), expected, `${id} example numbers`);
  }
});

test('French text uses a non-breaking space before ? ! : and ;', () => {
  const fr = loadLocale('fr');
  for (const text of leaves(fr).values()) {
    assert.doesNotMatch(text, / [?!:;]/, `regular space before punctuation in: ${text}`);
  }
  assert.match(fr.faqs[0].q, /\u00a0\?$/);
});
