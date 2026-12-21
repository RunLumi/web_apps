import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_CONTEXT,
  DEFAULT_SAMPLE_CSS,
  buildScaleCsv,
  buildScaleTable,
  calculateFluidClamp,
  computeClampAtViewport,
  convertAllUnits,
  convertCssBulk,
  findNearestTailwind,
  formatCssNumber,
  formatWithUnit,
  fromPx,
  parseBoundedNumber,
  toPx,
} from '../src/apps/px-rem-em-vw-converter/units.ts';

test('16px equals 1rem, 1em, 12pt, and 100% under default context', () => {
  const m = convertAllUnits(16, 'px', DEFAULT_CONTEXT);
  assert.equal(m.px, 16);
  assert.equal(m.rem, 1);
  assert.equal(m.em, 1);
  assert.equal(m.pt, 12);
  assert.equal(m.pct, 100);
  assert.equal(formatCssNumber(m.vw, 4), '1.1111');
  assert.equal(formatCssNumber(m.vh, 4), '1.7778');
  assert.equal(formatCssNumber(m.in, 4), '0.1667');
  assert.equal(formatCssNumber(m.cm, 4), '0.4233');
  assert.equal(formatCssNumber(m.mm, 4), '4.2333');
});

test('24px at 1440px viewport width equals 1.6667vw', () => {
  const m = convertAllUnits(24, 'px', DEFAULT_CONTEXT);
  assert.equal(m.rem, 1.5);
  assert.equal(m.pt, 18);
  assert.equal(formatWithUnit(m.vw, 'vw', 4), '1.6667vw');
});

test('bidirectional round-trips match across all units with custom context', () => {
  const ctx = { rootPx: 10, parentPx: 20, viewportWidth: 1280, viewportHeight: 720 };
  const units = ['px', 'rem', 'em', 'vw', 'vh', 'pt', 'cm', 'mm', 'in', 'pct'] as const;

  for (const unit of units) {
    const px = toPx(30, 'px', ctx);
    const converted = fromPx(px, unit, ctx);
    const backToPx = toPx(converted, unit, ctx);
    assert.ok(
      Math.abs(backToPx - 30) < 1e-9,
      `Round-trip failed for ${unit}: got ${backToPx}`,
    );
  }

  // 62.5% trick: 1.6rem = 16px, 1em = 20px
  assert.equal(toPx(1.6, 'rem', ctx), 16);
  assert.equal(fromPx(16, 'em', ctx), 0.8);
});

test('findNearestTailwind returns exact matches and closest offset', () => {
  const t16 = findNearestTailwind(16);
  assert.equal(t16.token, '4');
  assert.equal(t16.exact, true);
  assert.equal(t16.diffPx, 0);

  const t24 = findNearestTailwind(24);
  assert.equal(t24.token, '6');
  assert.equal(t24.exact, true);

  const t15 = findNearestTailwind(15);
  assert.equal(t15.exact, false);
  assert.ok(t15.token === '3.5' || t15.token === '4');
  assert.equal(Math.abs(t15.diffPx), 1);

  const t1 = findNearestTailwind(1);
  assert.equal(t1.token, 'px');
  assert.equal(t1.exact, true);
});

test('calculateFluidClamp produces exact Utopia math for 24px@375 -> 48px@1440 (worked example)', () => {
  const res = calculateFluidClamp({
    minSizePx: 24,
    maxSizePx: 48,
    minViewportPx: 375,
    maxViewportPx: 1440,
    rootPx: 16,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.clampCss, 'clamp(1.5rem, 0.9718rem + 2.2535vw, 3rem)');
  assert.equal(res.value.cssPropertySnippet, 'font-size: clamp(1.5rem, 0.9718rem + 2.2535vw, 3rem);');
  assert.equal(res.value.ratio, 2);
  assert.equal(res.value.interceptNonNegative, true);
  assert.equal(res.value.passesWcagZoom, true);
  assert.equal(res.value.warnings.length, 0);

  const at320 = res.value.points.find((p) => p.viewportPx === 320);
  const at375 = res.value.points.find((p) => p.viewportPx === 375);
  const at768 = res.value.points.find((p) => p.viewportPx === 768);
  const at1440 = res.value.points.find((p) => p.viewportPx === 1440);
  const at1920 = res.value.points.find((p) => p.viewportPx === 1920);

  assert.equal(at320?.computedPx, 24);
  assert.equal(at320?.clampedState, 'min');
  assert.ok(Math.abs((at375?.computedPx ?? 0) - 24) < 1e-6);
  assert.ok(Math.abs((at768?.computedPx ?? 0) - 32.8563) < 0.001);
  assert.equal(at768?.clampedState, 'fluid');
  assert.ok(Math.abs((at1440?.computedPx ?? 0) - 48) < 1e-6);
  assert.equal(at1920?.computedPx, 48);
  assert.equal(at1920?.clampedState, 'max');
});

test('calculateFluidClamp detects WCAG zoom warnings for excessive ratio and negative intercept', () => {
  const badRatio = calculateFluidClamp({
    minSizePx: 16,
    maxSizePx: 64,
    minViewportPx: 320,
    maxViewportPx: 1440,
    rootPx: 16,
  });
  assert.equal(badRatio.ok, true);
  if (badRatio.ok) {
    assert.equal(badRatio.value.passesWcagZoom, false);
    assert.ok(badRatio.value.warnings.includes('ratio_over_2_5'));
    assert.ok(badRatio.value.warnings.includes('zoom_500_under_2x'));
    assert.ok(badRatio.value.warnings.includes('vw_dominant'));
  }

  const negIntercept = calculateFluidClamp({
    minSizePx: 16,
    maxSizePx: 48,
    minViewportPx: 600,
    maxViewportPx: 1000,
    rootPx: 16,
  });
  assert.equal(negIntercept.ok, true);
  if (negIntercept.ok) {
    assert.equal(negIntercept.value.passesWcagZoom, false);
    assert.ok(negIntercept.value.warnings.includes('negative_intercept'));
    assert.ok(negIntercept.value.yInterceptRem < 0);
  }
});

test('calculateFluidClamp supports shrinking fluid scales and static equal values', () => {
  const shrinking = calculateFluidClamp({
    minSizePx: 32,
    maxSizePx: 16,
    minViewportPx: 375,
    maxViewportPx: 1440,
    rootPx: 16,
  });
  assert.equal(shrinking.ok, true);
  if (shrinking.ok) {
    assert.equal(shrinking.value.isShrinking, true);
    assert.equal(shrinking.value.lowPx, 16);
    assert.equal(shrinking.value.highPx, 32);
    assert.ok(shrinking.value.clampCss.startsWith('clamp(1rem, '));
    assert.ok(shrinking.value.clampCss.includes(' - '));
    assert.ok(shrinking.value.clampCss.endsWith(', 2rem)'));

    const mid = computeClampAtViewport(
      (375 + 1440) / 2,
      shrinking.value.lowPx,
      shrinking.value.highPx,
      shrinking.value.yInterceptPx,
      shrinking.value.slope,
    );
    assert.ok(Math.abs(mid.computedPx - 24) < 1e-6);
  }

  const equal = calculateFluidClamp({
    minSizePx: 20,
    maxSizePx: 20,
    minViewportPx: 375,
    maxViewportPx: 1440,
    rootPx: 16,
  });
  assert.equal(equal.ok, true);
  if (equal.ok) {
    assert.equal(equal.value.isStatic, true);
    assert.equal(equal.value.clampCss, '1.25rem');
    assert.equal(equal.value.passesWcagZoom, true);
  }
});

test('parseBoundedNumber and calculateFluidClamp validate invalid inputs', () => {
  assert.deepEqual(parseBoundedNumber('', 'value', -100, 100), {
    ok: false,
    error: 'empty',
    field: 'value',
  });
  assert.deepEqual(parseBoundedNumber('12abc', 'value', -100, 100), {
    ok: false,
    error: 'invalid_number',
    field: 'value',
  });
  assert.deepEqual(parseBoundedNumber('1,2.3', 'value', -100, 100), {
    ok: false,
    error: 'invalid_number',
    field: 'value',
  });
  assert.deepEqual(parseBoundedNumber('500', 'rootPx', 1, 200), {
    ok: false,
    error: 'out_of_range',
    field: 'rootPx',
  });

  const badVp = calculateFluidClamp({
    minSizePx: 16,
    maxSizePx: 32,
    minViewportPx: 1440,
    maxViewportPx: 375,
    rootPx: 16,
  });
  assert.deepEqual(badVp, {
    ok: false,
    error: 'invalid_viewport_range',
    field: 'maxViewport',
  });
});

test('convertCssBulk skips 1px borders, shadows, media queries, comments, and strings', () => {
  const res = convertCssBulk(DEFAULT_SAMPLE_CSS, 'rem', 16, {
    skipOnePx: true,
    skipMediaQueries: true,
    skipShadows: true,
    skipBorderWidth: true,
  });

  assert.ok(res.output.includes('max-width: 30rem;'));
  assert.ok(res.output.includes('padding: 1.5rem 2rem;'));
  assert.ok(res.output.includes('border: 1px solid #e2e8f0;'));
  assert.ok(res.output.includes('border-radius: 0.75rem;'));
  assert.ok(res.output.includes('box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);'));
  assert.ok(res.output.includes('letter-spacing: -0.0313rem;'));
  assert.ok(res.output.includes('margin: 0px 0px 0.5rem;'));
  assert.ok(res.output.includes('@media (min-width: 768px)'));
  assert.ok(res.output.includes('padding: 2rem 2.5rem;'));

  assert.equal(res.skippedBreakdown.border, 1);
  assert.equal(res.skippedBreakdown.shadow, 2);
  assert.equal(res.skippedBreakdown.media, 1);
  assert.equal(res.convertedCount, 12);
});

test('convertCssBulk handles comments before @media, strings, custom props, and skip toggles', () => {
  const input = `
/* 24px inside comment */
.box {
  content: "16px";
  background: url(icon-32px.png);
  border: 1px solid #000;
  outline-offset: 1px;
  --size-16px: 32px;
  margin-left: -1px;
}
/* desktop */ @media (min-width: 640px) {
  .box { gap: 16px; }
}`;

  const skipped = convertCssBulk(input, 'em', 16, {
    skipOnePx: true,
    skipMediaQueries: true,
    skipShadows: true,
    skipBorderWidth: true,
  });
  assert.ok(skipped.output.includes('/* 24px inside comment */'));
  assert.ok(skipped.output.includes('content: "16px";'));
  assert.ok(skipped.output.includes('url(icon-32px.png)'));
  assert.ok(skipped.output.includes('border: 1px solid #000;'));
  assert.ok(skipped.output.includes('outline-offset: 1px;'));
  assert.ok(skipped.output.includes('--size-16px: 2em;'));
  assert.ok(skipped.output.includes('margin-left: -1px;'));
  assert.ok(skipped.output.includes('@media (min-width: 640px)'));
  assert.ok(skipped.output.includes('gap: 1em;'));
  assert.equal(skipped.skippedBreakdown.onePx, 2);
  assert.equal(skipped.skippedBreakdown.border, 1);
  assert.equal(skipped.skippedBreakdown.media, 1);
  assert.equal(skipped.convertedCount, 2);

  const convertAll = convertCssBulk(input, 'rem', 16, {
    skipOnePx: false,
    skipMediaQueries: false,
    skipShadows: false,
    skipBorderWidth: false,
  });
  assert.ok(convertAll.output.includes('border: 0.0625rem solid #000;'));
  assert.ok(convertAll.output.includes('@media (min-width: 40rem)'));
  assert.ok(convertAll.output.includes('margin-left: -0.0625rem;'));
});

test('buildScaleTable and buildScaleCsv cover 4px to 96px accurately', () => {
  const rows = buildScaleTable(DEFAULT_CONTEXT);
  assert.equal(rows[0].px, 4);
  assert.equal(rows[0].rem, 0.25);
  assert.equal(rows[0].tailwind.token, '1');
  assert.equal(rows[rows.length - 1].px, 96);
  assert.equal(rows[rows.length - 1].rem, 6);
  assert.equal(rows[rows.length - 1].pt, 72);

  const csv = buildScaleCsv(rows, DEFAULT_CONTEXT);
  const lines = csv.split('\n');
  assert.equal(lines.length, rows.length + 1);
  assert.ok(lines[0].includes('px,'));
  assert.ok(lines[0].includes('tailwind_spacing'));
  assert.ok(csv.includes('16,1,1,1.1111,1.7778,12,100,4,0'));
});
