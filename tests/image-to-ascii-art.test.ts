import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adjustLuminance,
  buildExportFilename,
  buildHtmlDocument,
  compositePixelLuminance,
  computeTargetGrid,
  convertRgbaToAscii,
  escapeHtml,
  getRampByPreset,
  luminanceToChar,
  MAX_FILE_BYTES,
  MAX_PIXELS,
  RAMP_PRESETS,
  rgbToLuminance,
  splitCodePoints,
  validateImageDimensions,
  validateImageFileMeta,
  validateRamp,
} from '../src/apps/image-to-ascii-art/ascii.ts';

function solidPixels(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const o = i * 4;
    buf[o] = r;
    buf[o + 1] = g;
    buf[o + 2] = b;
    buf[o + 3] = a;
  }
  return buf;
}

test('ramp presets have expected lengths and code points', () => {
  const standard = getRampByPreset('standard');
  const detailed = getRampByPreset('detailed');
  const blocks = getRampByPreset('blocks');
  const minimal = getRampByPreset('minimal');
  const binary = getRampByPreset('binary');

  assert.equal(standard, '@%#*+=-:. ');
  assert.equal(splitCodePoints(standard).length, 10);
  assert.equal(splitCodePoints(detailed).length, 70);
  assert.equal(splitCodePoints(blocks).length, 5);
  assert.equal(splitCodePoints(minimal).length, 4);
  assert.equal(binary, '01');
  assert.equal(RAMP_PRESETS.length, 5);
});

test('worked example numbers match exact formula', () => {
  const asciiGrid = computeTargetGrid(1600, 900, 80, 0.5, 'ascii');
  if (!asciiGrid.ok) assert.fail(asciiGrid.error);
  assert.equal(asciiGrid.value.cols, 80);
  assert.equal(asciiGrid.value.rows, 23);
  assert.equal(asciiGrid.value.cols * asciiGrid.value.rows, 1840);
  assert.equal(asciiGrid.value.sampleWidth, 80);
  assert.equal(asciiGrid.value.sampleHeight, 23);

  const brailleGrid = computeTargetGrid(1600, 900, 80, 0.5, 'braille');
  if (!brailleGrid.ok) assert.fail(brailleGrid.error);
  assert.equal(brailleGrid.value.cols, 80);
  assert.equal(brailleGrid.value.rows, 23);
  assert.equal(brailleGrid.value.sampleWidth, 160);
  assert.equal(brailleGrid.value.sampleHeight, 92);

  const lum = rgbToLuminance(100, 150, 200);
  assert.ok(Math.abs(lum - 140.75) < 1e-6);

  const ramp = splitCodePoints(getRampByPreset('standard'));
  assert.equal(luminanceToChar(lum, ramp), '=');

  const pixels = solidPixels(1, 1, 100, 150, 200, 255);
  const res = convertRgbaToAscii(pixels, 1, 1, {
    mode: 'ascii',
    ramp: getRampByPreset('standard'),
    brightness: 0,
    contrast: 0,
    invert: false,
  });
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.text, '=');
  assert.equal(res.value.stats.minLuminance, 141);
  assert.equal(res.value.stats.maxLuminance, 141);
  assert.equal(res.value.stats.meanLuminance, 141);
  assert.equal(res.value.stats.rampLength, 10);
});

test('luminance adjustment handles identity, brightness, contrast, and clamping', () => {
  assert.ok(Math.abs(adjustLuminance(128, 0, 0) - 128) < 1e-6);
  assert.ok(Math.abs(adjustLuminance(100, 0, 0) - 100) < 1e-6);
  assert.ok(Math.abs(adjustLuminance(100, 20, 0) - 151) < 1e-6);
  assert.equal(adjustLuminance(200, 100, 0), 255);
  assert.equal(adjustLuminance(50, -100, 0), 0);
  assert.ok(adjustLuminance(180, 0, 50) > 180);
  assert.ok(adjustLuminance(80, 0, 50) < 80);
  assert.equal(compositePixelLuminance(0, 0, 0, 0, 255), 255);
  assert.equal(compositePixelLuminance(255, 255, 255, 0, 0), 0);
});

test('standard ASCII maps black and white extremes properly with and without invert', () => {
  const row = new Uint8ClampedArray([
    0, 0, 0, 255,
    255, 255, 255, 255,
  ]);

  const lightMode = convertRgbaToAscii(row, 2, 1, {
    mode: 'ascii',
    ramp: '@%#*+=-:. ',
    invert: false,
  });
  if (!lightMode.ok) assert.fail(lightMode.error);
  assert.equal(lightMode.value.text, '@ ');
  assert.equal(lightMode.value.stats.nonBlankChars, 1);
  assert.equal(lightMode.value.stats.totalChars, 2);

  const darkMode = convertRgbaToAscii(row, 2, 1, {
    mode: 'ascii',
    ramp: '@%#*+=-:. ',
    invert: true,
  });
  if (!darkMode.ok) assert.fail(darkMode.error);
  assert.equal(darkMode.value.text, ' @');
  assert.equal(darkMode.value.stats.nonBlankChars, 1);
});

test('custom multi-byte unicode ramp splits by code points', () => {
  const validated = validateRamp('█▓▒░ ');
  if (!validated.ok) assert.fail(validated.error);
  assert.equal(validated.value.length, 5);

  const pixels = new Uint8ClampedArray([
    0, 0, 0, 255,
    128, 128, 128, 255,
    255, 255, 255, 255,
  ]);
  const res = convertRgbaToAscii(pixels, 3, 1, {
    mode: 'ascii',
    ramp: '█▓▒░ ',
  });
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.text, '█▒ ');
  assert.equal(res.value.stats.rampLength, 5);
});

test('braille mode maps every 2x4 dot bit position accurately', () => {
  const expectedBits: readonly [number, number, number][] = [
    [0, 0, 0x01],
    [0, 1, 0x02],
    [0, 2, 0x04],
    [1, 0, 0x08],
    [1, 1, 0x10],
    [1, 2, 0x20],
    [0, 3, 0x40],
    [1, 3, 0x80],
  ];

  for (const [dx, dy, bit] of expectedBits) {
    const pixels = solidPixels(2, 4, 255, 255, 255, 255);
    const o = (dy * 2 + dx) * 4;
    pixels[o] = 0;
    pixels[o + 1] = 0;
    pixels[o + 2] = 0;
    const res = convertRgbaToAscii(pixels, 2, 4, {
      mode: 'braille',
      brailleThreshold: 128,
      invert: false,
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.text, String.fromCharCode(0x2800 + bit));
  }

  const allDark = solidPixels(2, 4, 0, 0, 0, 255);
  const full = convertRgbaToAscii(allDark, 2, 4, { mode: 'braille', invert: false });
  if (!full.ok) assert.fail(full.error);
  assert.equal(full.value.text, '\u28ff');
  assert.equal(full.value.stats.rampLength, 256);

  const allLight = solidPixels(2, 4, 255, 255, 255, 255);
  const empty = convertRgbaToAscii(allLight, 2, 4, { mode: 'braille', invert: false });
  if (!empty.ok) assert.fail(empty.error);
  assert.equal(empty.value.text, '\u2800');
  assert.equal(empty.value.stats.nonBlankChars, 0);

  // Invert turns bright pixels into active dots for dark terminal display
  const inverted = convertRgbaToAscii(allLight, 2, 4, { mode: 'braille', invert: true });
  if (!inverted.ok) assert.fail(inverted.error);
  assert.equal(inverted.value.text, '\u28ff');
  assert.equal(inverted.value.stats.nonBlankChars, 1);
});

test('braille mode pads odd edge dimensions safely', () => {
  const odd = solidPixels(3, 5, 0, 0, 0, 255);
  const res = convertRgbaToAscii(odd, 3, 5, { mode: 'braille', invert: false });
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.stats.width, 2);
  assert.equal(res.value.stats.height, 2);
  assert.equal(res.value.lines.length, 2);
  assert.equal(res.value.lines[0].length, 2);
  // Top-left full cell (all 8 dots) and top-right left column only (0x01|0x02|0x04|0x40 = 0x47)
  assert.equal(res.value.lines[0], String.fromCharCode(0x28ff, 0x2847));
  // Bottom-left top row only (0x01|0x08 = 0x09) and bottom-right top-left dot only (0x01)
  assert.equal(res.value.lines[1], String.fromCharCode(0x2809, 0x2801));
});

test('escapeHtml and buildHtmlDocument prevent injection and apply theme', () => {
  assert.equal(
    escapeHtml('<script>"test"&\'x\'</script>'),
    '&lt;script&gt;&quot;test&quot;&amp;&#39;x&#39;&lt;/script&gt;',
  );

  const doc = buildHtmlDocument('<@&>', {
    theme: 'dark',
    fontSize: 99,
    title: 'My <Art>',
  });
  assert.ok(doc.includes('<title>My &lt;Art&gt;</title>'));
  assert.ok(doc.includes('<pre>&lt;@&amp;&gt;</pre>'));
  assert.ok(doc.includes('background:#0b1120'));
  assert.ok(doc.includes('font-size:16px'));

  const lightDoc = buildHtmlDocument('@@', { theme: 'light', fontSize: 1 });
  assert.ok(lightDoc.includes('background:#f8fafc'));
  assert.ok(lightDoc.includes('font-size:4px'));
});

test('buildExportFilename sanitizes names and appends mode and extension', () => {
  assert.equal(buildExportFilename('My Photo!.PNG', 'ascii', 'txt'), 'my-photo-ascii.txt');
  assert.equal(buildExportFilename('portrait.jpg', 'braille', 'html'), 'portrait-braille.html');
  assert.equal(buildExportFilename('   ', 'ascii', 'txt'), 'image-ascii.txt');
});

test('validation rejects invalid files, dimensions, buffers, and ramps', () => {
  assert.deepEqual(validateImageFileMeta('image/svg+xml', 1000), {
    ok: false,
    error: 'invalid_type',
  });
  assert.deepEqual(validateImageFileMeta('image/png', 0), {
    ok: false,
    error: 'invalid_size',
  });
  assert.deepEqual(validateImageFileMeta('image/png', MAX_FILE_BYTES + 1), {
    ok: false,
    error: 'invalid_size',
  });
  assert.deepEqual(validateImageFileMeta('image/webp', 2048), {
    ok: true,
    value: { mimeType: 'image/webp' },
  });

  assert.deepEqual(validateImageDimensions(0, 100), {
    ok: false,
    error: 'invalid_dimensions',
  });
  assert.deepEqual(validateImageDimensions(10000, 3000), {
    ok: false,
    error: 'too_many_pixels',
  });
  assert.deepEqual(validateImageDimensions(Math.sqrt(MAX_PIXELS), 1), {
    ok: true,
    value: { width: Math.floor(Math.sqrt(MAX_PIXELS)), height: 1 },
  });

  const gridErr = computeTargetGrid(0, 100, 64, 0.5, 'ascii');
  assert.equal(gridErr.ok, false);
  if (!gridErr.ok) assert.equal(gridErr.error, 'invalid_dimensions');

  const bufErr = convertRgbaToAscii(new Uint8ClampedArray(3), 1, 1, { mode: 'ascii' });
  assert.equal(bufErr.ok, false);
  if (!bufErr.ok) assert.equal(bufErr.error, 'invalid_buffer');

  const dimErr = convertRgbaToAscii(new Uint8ClampedArray(0), 0, 1, { mode: 'ascii' });
  assert.equal(dimErr.ok, false);
  if (!dimErr.ok) assert.equal(dimErr.error, 'invalid_dimensions');

  const rampErr = convertRgbaToAscii(solidPixels(1, 1, 0, 0, 0), 1, 1, {
    mode: 'ascii',
    ramp: '@',
  });
  assert.equal(rampErr.ok, false);
  if (!rampErr.ok) assert.equal(rampErr.error, 'invalid_ramp');
});
