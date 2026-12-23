import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  fitSize,
  imageDimensions,
  isLongestSide,
  savingLabel,
  savingPercent,
} from '../src/apps/image-compressor/logic.ts';

const NO_SAVING = 'No size saving';
// Every locale pack except English, so a new pack is checked as soon as its file exists.
const TRANSLATED = readdirSync(new URL('../src/apps/image-compressor/locales/', import.meta.url))
  .map((file) => file.replace(/\.json$/, ''))
  .filter((id) => id !== 'en')
  .sort();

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

// Header fields laid out the way each file format stores them.
const ascii = (text: string) => [...text].map((ch) => ch.charCodeAt(0));
const be16 = (n: number) => [n >> 8, n & 0xff];
const be32 = (n: number) => [n >>> 24, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
const le16 = (n: number) => [n & 0xff, n >> 8];
const le24 = (n: number) => [n & 0xff, (n >> 8) & 0xff, n >> 16];
const le32 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, n >>> 24];
const bytesOf = (...parts: number[][]) => new Uint8Array(parts.flat());
const webp = (chunk: string, data: number[]) =>
  bytesOf(ascii('RIFF'), le32(12 + data.length), ascii('WEBP'), ascii(chunk), le32(data.length), data);

test('the longest side accepts whole pixels from 1 to 8192 and rejects the rest', () => {
  // Valid boundary cases at both ends of the range.
  assert.equal(isLongestSide('1'), true);
  assert.equal(isLongestSide('8192'), true);
  // Failure paths: one step outside, fractions, an empty field and text.
  assert.equal(isLongestSide('0'), false);
  assert.equal(isLongestSide('8193'), false);
  assert.equal(isLongestSide('1.5'), false);
  assert.equal(isLongestSide(''), false);
  assert.equal(isLongestSide('wide'), false);
});

test('fitSize reproduces the English worked example and only ever shrinks a photo', () => {
  // Valid case: the example in en.json, 4032 × 3024 at a 1600 px limit, becomes 1600 × 1200.
  assert.deepEqual(fitSize(4032, 3024, 1600), { width: 1600, height: 1200 });
  // A portrait photo limits its height instead.
  assert.deepEqual(fitSize(3024, 4032, 1600), { width: 1200, height: 1600 });
  // Boundary: a longest side equal to the limit is unchanged, and a smaller original keeps its size.
  assert.deepEqual(fitSize(1600, 900, 1600), { width: 1600, height: 900 });
  assert.deepEqual(fitSize(800, 600, 1600), { width: 800, height: 600 });
  // Failure path: a very thin strip keeps at least 1 px on its short edge instead of becoming 0 px.
  assert.deepEqual(fitSize(8192, 1, 100), { width: 100, height: 1 });
});

test('the longest-side field names its error only while the value is invalid', () => {
  const app = readText('../src/apps/image-compressor/App.tsx');
  assert.match(app, /aria-invalid=\{!valid\}/);
  assert.match(app, /aria-describedby=\{valid \? undefined : edgeErrorId\}/);
  assert.match(app, /<p role="alert" id=\{!valid \? edgeErrorId : undefined\}>/);
});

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

test('savingPercent never reports a full saving for a non-empty output', () => {
  // Valid case: 10 MB down to 3 KB is 99.97%, shown as 99% rather than 100%
  assert.equal(savingPercent(10_000_000, 3000), 99);
  assert.equal(savingLabel(10_000_000, 3000, NO_SAVING), '\u221299%');
  // Boundary: only an empty output is a full saving
  assert.equal(savingPercent(1000, 0), 100);
});

test('imageDimensions reads a PNG size from its IHDR header', () => {
  const png = (width: number, height: number) =>
    bytesOf(
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      be32(13),
      ascii('IHDR'),
      be32(width),
      be32(height),
      [8, 6, 0, 0, 0],
    );
  // Valid case, and the 24-megapixel boundary itself: 6000 × 4000 is accepted by the tool.
  assert.deepEqual(imageDimensions(png(6000, 4000)), { width: 6000, height: 4000 });
  // Failure paths: a truncated header or a zero side is not trusted, so the caller decodes the file.
  assert.equal(imageDimensions(png(6000, 4000).subarray(0, 20)), null);
  assert.equal(imageDimensions(png(0, 4000)), null);
});

test('imageDimensions finds the frame header of a JPEG after its other segments', () => {
  const app0 = [0xff, 0xe0, ...be16(16), ...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
  const dht = [0xff, 0xc4, ...be16(5), 0, 1, 2];
  const frame = (width: number, height: number) => [
    0xff,
    0xc0,
    ...be16(17),
    8,
    ...be16(height),
    ...be16(width),
    3,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
  ];
  // Valid case: APP0 and DHT segments are skipped before the frame header.
  assert.deepEqual(imageDimensions(bytesOf([0xff, 0xd8], app0, dht, frame(4000, 3000))), {
    width: 4000,
    height: 3000,
  });
  // Failure paths: a scan starts before any frame header, or the frame header is truncated.
  assert.equal(imageDimensions(bytesOf([0xff, 0xd8], [0xff, 0xda], be16(2))), null);
  assert.equal(imageDimensions(bytesOf([0xff, 0xd8], frame(4000, 3000).slice(0, 7))), null);
});

test('imageDimensions reads lossy, lossless and extended WebP canvas sizes', () => {
  // Valid cases. VP8: frame tag, start code 9d 01 2a, then 14-bit width and height.
  assert.deepEqual(
    imageDimensions(webp('VP8 ', [0x10, 0x02, 0x00, 0x9d, 0x01, 0x2a, ...le16(1920), ...le16(1080)])),
    { width: 1920, height: 1080 },
  );
  // VP8L: signature 0x2f, then width-1 and height-1 packed into two 14-bit fields.
  assert.deepEqual(imageDimensions(webp('VP8L', [0x2f, ...le32(1599 | (1199 << 14))])), {
    width: 1600,
    height: 1200,
  });
  // VP8X: canvas width-1 and height-1 as 24-bit little-endian numbers.
  assert.deepEqual(imageDimensions(webp('VP8X', [0x10, 0, 0, 0, ...le24(4999), ...le24(2999)])), {
    width: 5000,
    height: 3000,
  });
  // Failure paths: an animation chunk, a non-image file and empty input have no size to read.
  assert.equal(imageDimensions(webp('ANIM', [0, 0, 0, 0, 0, 0])), null);
  assert.equal(imageDimensions(bytesOf(ascii('GIF89a'), new Array(30).fill(0))), null);
  assert.equal(imageDimensions(new Uint8Array(0)), null);
});

test('App refuses a declared oversize photo before it decodes anything', () => {
  const app = readText('../src/apps/image-compressor/App.tsx');
  assert.match(
    app,
    /import \{ fitSize, imageDimensions, isLongestSide, savingLabel \} from '\.\/logic';/,
  );
  assert.ok(
    app.indexOf('imageDimensions(head)') > 0 &&
      app.indexOf('imageDimensions(head)') < app.indexOf('createImageBitmap(file)'),
    'the header check must run before createImageBitmap',
  );
});

test('App renders the size row through savingLabel', () => {
  const app = readText('../src/apps/image-compressor/App.tsx');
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
