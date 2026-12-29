import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzePalettePairs,
  CVD_TYPES,
  DEFAULT_PALETTE,
  deltaE76,
  formatCssPalette,
  isCvdType,
  isInvalidDraft,
  isValidHex,
  normalizeHex,
  parseHex,
  rgbToHex,
  simulateColorHex,
  simulateImageBuffer,
  simulateRgb,
  srgbToLinear,
  linearToSrgb,
  nameFieldValue,
  resultForType,
  type CvdType,
} from '../src/apps/color-blindness-simulator/cvd.ts';

test('sRGB and linear light conversions round-trip accurately', () => {
  for (let byte = 0; byte <= 255; byte++) {
    const s = byte / 255;
    const roundTripped = linearToSrgb(srgbToLinear(s));
    assert.ok(
      Math.abs(roundTripped - s) < 1e-6,
      `Round-trip mismatch at byte ${byte}: ${roundTripped} vs ${s}`,
    );
  }
});

test('all simulation matrices have row sums equal to 1.0', () => {
  for (const info of CVD_TYPES) {
    const m = info.matrix;
    const rSum = m[0] + m[1] + m[2];
    const gSum = m[3] + m[4] + m[5];
    const bSum = m[6] + m[7] + m[8];
    assert.ok(Math.abs(rSum - 1) < 1e-6, `${info.id} R row sum = ${rSum}`);
    assert.ok(Math.abs(gSum - 1) < 1e-6, `${info.id} G row sum = ${gSum}`);
    assert.ok(Math.abs(bSum - 1) < 1e-6, `${info.id} B row sum = ${bSum}`);
  }
});

test('identity (normal) preserves exact RGB and hex', () => {
  const samples = [
    { r: 0, g: 0, b: 0 },
    { r: 255, g: 255, b: 255 },
    { r: 220, g: 38, b: 38 },
    { r: 22, g: 163, b: 74 },
    { r: 37, g: 99, b: 235 },
    { r: 245, g: 158, b: 11 },
    { r: 17, g: 131, b: 204 },
  ];
  for (const rgb of samples) {
    assert.deepEqual(simulateRgb(rgb, 'normal'), rgb);
    const hex = rgbToHex(rgb);
    assert.equal(simulateColorHex(hex, 'normal'), hex);
  }
});

test('neutral grays stay exact gray across every CVD type', () => {
  for (const info of CVD_TYPES) {
    for (let v = 0; v <= 255; v++) {
      const out = simulateRgb({ r: v, g: v, b: v }, info.id);
      assert.deepEqual(
        out,
        { r: v, g: v, b: v },
        `Gray ${v} drifted under ${info.id}: ${JSON.stringify(out)}`,
      );
    }
  }
});

test('worked example: deuteranopia collapses Error (#dc2626) vs Success (#16a34a)', () => {
  const simError = simulateColorHex('#dc2626', 'deuteranopia');
  const simSuccess = simulateColorHex('#16a34a', 'deuteranopia');
  assert.equal(simError, '#8f801b');
  assert.equal(simSuccess, '#958951');

  const pairs = analyzePalettePairs(DEFAULT_PALETTE, 'deuteranopia');
  assert.equal(pairs.length, 6);

  const errorSuccess = pairs.find((p) => p.id === 'error-success');
  assert.ok(errorSuccess);
  assert.equal(errorSuccess.originalDeltaE.toFixed(1), '122.3');
  assert.equal(errorSuccess.simulatedDeltaE.toFixed(1), '21.1');
  assert.equal(errorSuccess.retentionPct, 17);
  assert.equal(errorSuccess.status, 'caution');
});

test('protanopia and deuteranopia collapse red vs green distance dramatically', () => {
  const orig = deltaE76('#dc2626', '#16a34a');
  const protan = deltaE76(
    simulateColorHex('#dc2626', 'protanopia'),
    simulateColorHex('#16a34a', 'protanopia'),
  );
  const deutan = deltaE76(
    simulateColorHex('#dc2626', 'deuteranopia'),
    simulateColorHex('#16a34a', 'deuteranopia'),
  );
  assert.ok(orig > 100);
  assert.ok(protan < orig * 0.3, `Protanopia red-green distance too large: ${protan}`);
  assert.ok(deutan < orig * 0.25, `Deuteranopia red-green distance too large: ${deutan}`);
});

test('anomalous trichromacy falls strictly between normal and full dichromacy', () => {
  const checks: Array<[CvdType, CvdType, string, string]> = [
    ['deuteranomaly', 'deuteranopia', '#dc2626', '#16a34a'],
    ['protanomaly', 'protanopia', '#dc2626', '#16a34a'],
    ['tritanomaly', 'tritanopia', '#16a34a', '#2563eb'],
  ];

  for (const [anom, opia, a, b] of checks) {
    const dOrig = deltaE76(a, b);
    const dAnom = deltaE76(simulateColorHex(a, anom), simulateColorHex(b, anom));
    const dOpia = deltaE76(simulateColorHex(a, opia), simulateColorHex(b, opia));
    assert.ok(
      dOpia < dAnom && dAnom < dOrig,
      `Expected ${dOpia} < ${dAnom} < ${dOrig} for ${anom}/${opia}`,
    );
  }
});

test('tritanopia collapses green (#16a34a) vs blue (#2563eb) distinction', () => {
  const orig = deltaE76('#16a34a', '#2563eb');
  const sim = deltaE76(
    simulateColorHex('#16a34a', 'tritanopia'),
    simulateColorHex('#2563eb', 'tritanopia'),
  );
  assert.ok(sim < orig * 0.25, `Tritanopia green-blue distance too large: ${sim}`);
});

test('achromatopsia sets R = G = B using Rec. 709 luminance order', () => {
  const red = simulateRgb({ r: 255, g: 0, b: 0 }, 'achromatopsia');
  const green = simulateRgb({ r: 0, g: 255, b: 0 }, 'achromatopsia');
  const blue = simulateRgb({ r: 0, g: 0, b: 255 }, 'achromatopsia');

  assert.equal(red.r, red.g);
  assert.equal(red.g, red.b);
  assert.equal(green.r, green.g);
  assert.equal(green.g, green.b);
  assert.equal(blue.r, blue.g);
  assert.equal(blue.g, blue.b);

  assert.ok(green.r > red.r && red.r > blue.r);

  // Error (#dc2626) vs Info (#2563eb) collapses to poor under achromatopsia
  const pairs = analyzePalettePairs(DEFAULT_PALETTE, 'achromatopsia');
  const errorInfo = pairs.find((p) => p.id === 'error-info');
  assert.ok(errorInfo);
  assert.equal(errorInfo.status, 'poor');
  assert.ok(errorInfo.simulatedDeltaE < 5);
});

test('simulateImageBuffer preserves alpha channel and supports copy vs in-place', () => {
  const src = new Uint8ClampedArray([
    220, 38, 38, 0,
    22, 163, 74, 128,
    37, 99, 235, 200,
    120, 120, 120, 255,
  ]);
  const snapshot = new Uint8ClampedArray(src);

  const copied = simulateImageBuffer(src, 'deuteranopia', false);
  assert.notEqual(copied, src);
  assert.deepEqual(src, snapshot, 'Non-inPlace call must not mutate input buffer');

  assert.equal(copied[3], 0);
  assert.equal(copied[7], 128);
  assert.equal(copied[11], 200);
  assert.equal(copied[15], 255);
  assert.equal(rgbToHex({ r: copied[0], g: copied[1], b: copied[2] }), '#8f801b');
  assert.equal(rgbToHex({ r: copied[4], g: copied[5], b: copied[6] }), '#958951');
  assert.deepEqual([copied[12], copied[13], copied[14]], [120, 120, 120]);

  const mutated = simulateImageBuffer(src, 'achromatopsia', true);
  assert.equal(mutated, src);
  for (let i = 0; i < mutated.length; i += 4) {
    assert.equal(mutated[i], mutated[i + 1]);
    assert.equal(mutated[i + 1], mutated[i + 2]);
  }
  assert.equal(mutated[3], 0);
  assert.equal(mutated[7], 128);
  assert.equal(mutated[11], 200);
  assert.equal(mutated[15], 255);

  // Normal mode returns untouched copy when inPlace = false
  const normalCopy = simulateImageBuffer(snapshot, 'normal', false);
  assert.notEqual(normalCopy, snapshot);
  assert.deepEqual(normalCopy, snapshot);
});

test('simulateImageBuffer rejects invalid buffer length', () => {
  assert.throws(() => simulateImageBuffer(new Uint8ClampedArray([1, 2, 3]), 'deuteranopia'));
});

test('hex validation, parsing, normalization, and error paths', () => {
  assert.equal(isValidHex('#dc2626'), true);
  assert.equal(isValidHex('dc2626'), true);
  assert.equal(isValidHex('#f0a'), true);
  assert.equal(isValidHex('0F8'), true);
  assert.equal(isValidHex(' #123456 '), true);

  assert.equal(isValidHex(''), false);
  assert.equal(isValidHex('#12'), false);
  assert.equal(isValidHex('#12345'), false);
  assert.equal(isValidHex('#1234567'), false);
  assert.equal(isValidHex('#gggggg'), false);
  assert.equal(isValidHex('red'), false);

  assert.equal(normalizeHex('#F0A'), '#ff00aa');
  assert.equal(normalizeHex('invalid'), null);
  assert.deepEqual(parseHex('#0af'), { r: 0, g: 170, b: 255 });

  assert.throws(() => simulateColorHex('not-a-color', 'protanopia'));
  assert.throws(() => deltaE76('#dc2626', 'nope'));

  assert.equal(isCvdType('deuteranopia'), true);
  assert.equal(isCvdType('unknown'), false);
});

test('formatCssPalette generates CSS custom properties with simulated hex codes', () => {
  const css = formatCssPalette(DEFAULT_PALETTE, 'deuteranopia', (item) => item.id);
  assert.match(css, /\/\* Simulated: deuteranopia \*\//);
  assert.match(css, /--color-error: #8f801b; \/\* original: #dc2626 \*\//);
  assert.match(css, /--color-success: #958951; \/\* original: #16a34a \*\//);
});

test('formatCssPalette keeps non-ASCII letters in variable names', () => {
  const names = ['Lỗi', 'Thành công', 'Información', 'エラー'];
  const items = names.map((name, i) => ({ id: `c${i}`, hex: '#dc2626', name }));
  const css = formatCssPalette(items, 'normal', (item) => item.name!);
  for (const slug of ['lỗi', 'thành-công', 'información', 'エラー']) {
    assert.ok(css.includes(`--color-${slug}: #dc2626;`), slug);
  }
});

test('formatCssPalette never repeats a variable name', () => {
  const names = ['Color 6', 'color 6', 'Color 6-2', 'Info'];
  const items = names.map((name, i) => ({ id: `c${i}`, hex: '#dc2626', name }));
  const css = formatCssPalette(items, 'normal', (item) => item.name!);
  const variables = [...css.matchAll(/^(--color-[^:]+):/gm)].map((match) => match[1]);
  assert.deepEqual(variables, [
    '--color-color-6',
    '--color-color-6-2',
    '--color-color-6-2-2',
    '--color-info',
  ]);
});

test('a typed hex draft is invalid when empty or incomplete, not when absent or valid', () => {
  assert.equal(isInvalidDraft(''), true);
  assert.equal(isInvalidDraft('#12'), true);
  assert.equal(isInvalidDraft('#123'), false);
  assert.equal(isInvalidDraft('#dc2626'), false);
  assert.equal(isInvalidDraft(undefined), false);
});

test('the name field keeps spaces and an emptied value while typing', () => {
  const item = { id: 'error', hex: '#dc2626', labelKey: 'swatchError' };
  assert.equal(nameFieldValue(item, 'Error'), 'Error');
  assert.equal(nameFieldValue({ ...item, name: 'My ' }, 'My'), 'My ');
  assert.equal(nameFieldValue({ ...item, name: '' }, 'Color'), '');
});

test('a simulated photo of another vision type is not offered', () => {
  const result = { type: 'deuteranopia' as const, url: 'blob:x' };
  assert.equal(resultForType(result, 'deuteranopia'), result);
  assert.equal(resultForType(result, 'protanopia'), undefined);
  assert.equal(resultForType(undefined, 'normal'), undefined);
});
