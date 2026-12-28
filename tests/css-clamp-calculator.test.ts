import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  buildTypeScale,
  buildTypeScaleFromFields,
  calculateClamp,
  convertSizeValue,
  DEFAULT_INPUT,
  evaluateAtViewport,
  formatFieldError,
  formatPreferred,
  invalidAttrs,
  joinLabelledError,
  parseNumericField,
} from '../src/apps/css-clamp-calculator/clamp.ts';

test('default input matches exact worked example clamp() rule and fallback', () => {
  const res = calculateClamp(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const out = res.value;
  assert.equal(out.clampValue, 'clamp(1rem, 0.6667rem + 1.6667vw, 2rem)');
  assert.equal(out.cssRule, 'font-size: clamp(1rem, 0.6667rem + 1.6667vw, 2rem);');
  assert.equal(out.fallbackRule, 'font-size: 1rem;');
  assert.equal(out.isInverted, false);
  assert.equal(out.isFlat, false);
  assert.equal(out.wcagRatio, 2);
  assert.equal(out.wcagPass, true);
});

test('evaluates default clamp accurately at 240, 320, 800, 1280, and 1920px', () => {
  const res = calculateClamp(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);
  const out = res.value;

  const at240 = evaluateAtViewport(out, 240);
  assert.equal(at240.valuePx, 16);
  assert.equal(at240.valueRem, 1);
  assert.equal(at240.zone, 'min');

  const at320 = evaluateAtViewport(out, 320);
  assert.ok(Math.abs(at320.valuePx - 16) < 1e-6);
  assert.ok(Math.abs(at320.valueRem - 1) < 1e-6);
  assert.equal(at320.zone, 'min');

  const at800 = evaluateAtViewport(out, 800);
  assert.ok(Math.abs(at800.valuePx - 24) < 1e-6);
  assert.ok(Math.abs(at800.valueRem - 1.5) < 1e-6);
  assert.equal(at800.zone, 'fluid');
  assert.ok(Math.abs(at800.percentOfRange - 50) < 1e-6);

  const at1280 = evaluateAtViewport(out, 1280);
  assert.ok(Math.abs(at1280.valuePx - 32) < 1e-6);
  assert.ok(Math.abs(at1280.valueRem - 2) < 1e-6);
  assert.equal(at1280.zone, 'max');

  const at1920 = evaluateAtViewport(out, 1920);
  assert.equal(at1920.valuePx, 32);
  assert.equal(at1920.valueRem, 2);
  assert.equal(at1920.zone, 'max');
  assert.ok(at1920.rawPx > 32);
});

test('supports rem inputs and custom root font size', () => {
  const resSame = calculateClamp({
    ...DEFAULT_INPUT,
    unit: 'rem',
    minSize: 1,
    maxSize: 2,
    rootFontSize: 16,
  });
  if (!resSame.ok) assert.fail(resSame.error);
  assert.equal(resSame.value.clampValue, 'clamp(1rem, 0.6667rem + 1.6667vw, 2rem)');

  const resRoot20 = calculateClamp({
    ...DEFAULT_INPUT,
    unit: 'rem',
    minSize: 1,
    maxSize: 2,
    minViewport: 400,
    maxViewport: 1200,
    rootFontSize: 20,
    property: 'value',
  });
  if (!resRoot20.ok) assert.fail(resRoot20.error);
  assert.equal(resRoot20.value.minSizePx, 20);
  assert.equal(resRoot20.value.maxSizePx, 40);
  assert.equal(resRoot20.value.cssRule, resRoot20.value.clampValue);
  assert.equal(resRoot20.value.fallbackRule, '1rem');

  const mid = evaluateAtViewport(resRoot20.value, 800);
  assert.ok(Math.abs(mid.valuePx - 30) < 1e-6);
  assert.ok(Math.abs(mid.valueRem - 1.5) < 1e-6);
});

test('handles decreasing clamp (minSize > maxSize) with lower bound first and negative vw', () => {
  const res = calculateClamp({
    ...DEFAULT_INPUT,
    minSize: 32,
    maxSize: 16,
    minViewport: 320,
    maxViewport: 1280,
    rootFontSize: 16,
  });
  if (!res.ok) assert.fail(res.error);

  const out = res.value;
  assert.equal(out.isInverted, true);
  assert.equal(out.isFlat, false);
  assert.ok(out.slopeVw < 0);
  assert.equal(out.lowerRem, 1);
  assert.equal(out.upperRem, 2);
  assert.equal(out.clampValue, 'clamp(1rem, 2.3333rem - 1.6667vw, 2rem)');

  assert.ok(Math.abs(evaluateAtViewport(out, 320).valuePx - 32) < 1e-6);
  assert.ok(Math.abs(evaluateAtViewport(out, 800).valuePx - 24) < 1e-6);
  assert.ok(Math.abs(evaluateAtViewport(out, 1280).valuePx - 16) < 1e-6);
  assert.equal(evaluateAtViewport(out, 1920).valuePx, 16);
});

test('handles flat clamp when minSize equals maxSize', () => {
  const res = calculateClamp({
    ...DEFAULT_INPUT,
    minSize: 20,
    maxSize: 20,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.isFlat, true);
  assert.equal(res.value.slopeVw, 0);
  assert.equal(res.value.preferred, '1.25rem');
  assert.equal(res.value.clampValue, 'clamp(1.25rem, 1.25rem, 1.25rem)');
  assert.equal(res.value.wcagPass, true);
  assert.equal(res.value.wcagRatio, 1);
});

test('WCAG 1.4.4 zoom check passes at <= 2.5x and warns above 2.5x or zero lower bound', () => {
  const passBoundary = calculateClamp({ ...DEFAULT_INPUT, minSize: 16, maxSize: 40 });
  if (!passBoundary.ok) assert.fail(passBoundary.error);
  assert.equal(passBoundary.value.wcagRatio, 2.5);
  assert.equal(passBoundary.value.wcagPass, true);

  const warn = calculateClamp({ ...DEFAULT_INPUT, minSize: 16, maxSize: 48 });
  if (!warn.ok) assert.fail(warn.error);
  assert.equal(warn.value.wcagRatio, 3);
  assert.equal(warn.value.wcagPass, false);

  const zeroMin = calculateClamp({ ...DEFAULT_INPUT, minSize: 0, maxSize: 32 });
  if (!zeroMin.ok) assert.fail(zeroMin.error);
  assert.equal(zeroMin.value.wcagRatio, Infinity);
  assert.equal(zeroMin.value.wcagPass, false);

  const zeroBoth = calculateClamp({ ...DEFAULT_INPUT, minSize: 0, maxSize: 0 });
  if (!zeroBoth.ok) assert.fail(zeroBoth.error);
  assert.equal(zeroBoth.value.wcagRatio, 1);
  assert.equal(zeroBoth.value.wcagPass, true);
});

test('rejects invalid input bounds with exact error codes and fields', () => {
  const checks = [
    { input: { ...DEFAULT_INPUT, rootFontSize: 0 }, error: 'root_non_positive', field: 'rootFontSize' },
    { input: { ...DEFAULT_INPUT, rootFontSize: 201 }, error: 'root_too_large', field: 'rootFontSize' },
    { input: { ...DEFAULT_INPUT, minViewport: 0 }, error: 'viewport_non_positive', field: 'minViewport' },
    { input: { ...DEFAULT_INPUT, minViewport: 10001 }, error: 'viewport_too_large', field: 'minViewport' },
    { input: { ...DEFAULT_INPUT, maxViewport: 0 }, error: 'viewport_non_positive', field: 'maxViewport' },
    { input: { ...DEFAULT_INPUT, maxViewport: 10001 }, error: 'viewport_too_large', field: 'maxViewport' },
    { input: { ...DEFAULT_INPUT, minViewport: 800, maxViewport: 800 }, error: 'viewport_order', field: 'maxViewport' },
    { input: { ...DEFAULT_INPUT, minViewport: 1200, maxViewport: 600 }, error: 'viewport_order', field: 'maxViewport' },
    { input: { ...DEFAULT_INPUT, minSize: -4 }, error: 'negative_size', field: 'minSize' },
    { input: { ...DEFAULT_INPUT, maxSize: 10001 }, error: 'size_too_large', field: 'maxSize' },
    { input: { ...DEFAULT_INPUT, unit: 'rem' as const, maxSize: 1000 }, error: 'size_too_large', field: 'maxSize' },
  ];

  for (const c of checks) {
    const res = calculateClamp(c.input);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error, c.error);
      assert.equal(res.field, c.field);
    }
  }
});

test('helper functions parseNumericField, convertSizeValue, formatPreferred, and buildTypeScale', () => {
  const comma = parseNumericField('1,5', 'minSize');
  if (!comma.ok) assert.fail(comma.error);
  assert.equal(comma.value, 1.5);

  const empty = parseNumericField('   ', 'minSize');
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'empty');

  const bad = parseNumericField('16px', 'minSize');
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.error, 'invalid_number');

  assert.equal(convertSizeValue(32, 'px', 'rem', 16), 2);
  assert.equal(convertSizeValue(2, 'rem', 'px', 16), 32);
  assert.equal(convertSizeValue(2, 'rem', 'rem', 16), 2);

  assert.equal(formatPreferred(0, 2.5), '2.5vw');
  assert.equal(formatPreferred(1.5, 0), '1.5rem');
  assert.equal(formatPreferred(2, -1.25), '2rem - 1.25vw');

  const scale = buildTypeScale({
    minViewport: 320,
    maxViewport: 1280,
    rootFontSize: 16,
    baseMinPx: 16,
    baseMaxPx: 18,
    minRatio: 1.2,
    maxRatio: 1.25,
  });
  if (!scale.ok) assert.fail(scale.error);
  assert.equal(scale.value.steps.length, 6);
  assert.equal(scale.value.steps[0].token, 'small');
  assert.equal(scale.value.steps[5].token, 'h1');
  assert.ok(scale.value.snippet.startsWith(':root {\n'));
  assert.ok(scale.value.snippet.includes('--text-body: clamp('));
  assert.ok(scale.value.snippet.endsWith('\n}'));
});

test('type scale errors name the scale field, not the clamp size field', () => {
  const range = { minViewport: 320, maxViewport: 1280, rootFontSize: 16 };
  const fields = { baseMin: '16', baseMax: '18', minRatio: '1,2', maxRatio: '1.25' };

  const valid = buildTypeScaleFromFields(range, fields);
  if (!valid.ok) assert.fail(valid.error);
  assert.equal(valid.value.steps.length, 6);

  const cases = [
    [{ baseMin: '' }, 'empty', 'scaleBaseMinLabel'],
    [{ baseMax: '18px' }, 'invalid_number', 'scaleBaseMaxLabel'],
    [{ minRatio: '0' }, 'invalid_number', 'scaleMinRatioLabel'],
    [{ maxRatio: '' }, 'empty', 'scaleMaxRatioLabel'],
    [{ baseMin: '-1' }, 'negative_size', 'scaleBaseMinLabel'],
    [{ baseMax: '9000' }, 'size_too_large', 'scaleBaseMaxLabel'],
  ] as const;
  for (const [change, error, labelKey] of cases) {
    const res = buildTypeScaleFromFields(range, { ...fields, ...change });
    assert.deepEqual(res, { ok: false, error, labelKey });
  }

  // Boundary: the largest step is exactly the 10,000 px limit.
  const limit = buildTypeScaleFromFields(range, { ...fields, baseMax: '10000', maxRatio: '1' });
  assert.equal(limit.ok, true);
});

test('limit messages print a number the fields read back', () => {
  const dir = new URL('../src/apps/css-clamp-calculator/locales/', import.meta.url);
  const limits = [
    { key: 'errSizeTooLarge', field: 'maxSize' },
    { key: 'errViewportTooLarge', field: 'maxViewport' },
  ] as const;
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { ui } = JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'));
    for (const { key, field } of limits) {
      // Grouping marks and spaces stay in the match, so a grouped number is caught.
      const printed = /\d(?:[\d.,\s\u00a0\u202f]*\d)?/.exec(ui[key])?.[0] ?? '';
      assert.deepEqual(parseNumericField(printed, field), { ok: true, value: 10000 }, `${file} ${key}`);
    }
  }
});

test('a scale field error is joined by the template of each locale', () => {
  const dir = new URL('../src/apps/css-clamp-calculator/locales/', import.meta.url);
  const ui = (id: string) => JSON.parse(fs.readFileSync(new URL(`${id}.json`, dir), 'utf8')).ui;
  const join = (id: string) => formatFieldError(ui(id).fieldError, 'A (px)', 'B.');

  assert.equal(join('en'), 'A (px): B.');
  assert.equal(join('fr'), 'A (px)\u00a0: B.');
  for (const id of ['ja', 'zh-hans', 'zh-hant']) assert.equal(join(id), 'A (px)：B.', id);
  // Placeholder-like or "$" text in the inserted values is left as it is.
  assert.equal(formatFieldError('{label}: {message}', '{message}', '$& B'), '{message}: $& B');

  assert.equal(joinLabelledError('Min size:', 'Enter a value.'), 'Min size: Enter a value.');
  assert.equal(
    joinLabelledError(ui('ja').errFieldMinSize, ui('ja').errEmpty),
    '最小サイズ：値を入力してください。',
  );
});

test('only the rejected input is marked invalid and points at its message', () => {
  assert.deepEqual(invalidAttrs(true, 'e1'), { 'aria-invalid': true, 'aria-describedby': 'e1' });
  assert.deepEqual(invalidAttrs(false, 'e1'), {});

  const app = fs.readFileSync(
    new URL('../src/apps/css-clamp-calculator/App.tsx', import.meta.url),
    'utf8',
  );
  const fields = ['minSize', 'maxSize', 'minViewport', 'maxViewport', 'rootFontSize'];
  for (const field of fields)
    assert.ok(app.includes(`invalidAttrs(errorField === '${field}', errorId)`), field);
  for (const key of [
    'scaleBaseMinLabel',
    'scaleBaseMaxLabel',
    'scaleMinRatioLabel',
    'scaleMaxRatioLabel',
  ]) {
    assert.ok(app.includes(`invalidAttrs(scaleErrorKey === '${key}', scaleErrorId)`), key);
  }
  assert.ok(app.includes('id={errorId}') && app.includes('id={scaleErrorId}'));
});
