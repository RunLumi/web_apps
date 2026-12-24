import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  RATIO_PRESETS,
  analyzeAspectRatio,
  buildResolutionTable,
  compareFit,
  formatScale,
  gcdBigInt,
  getPresetById,
  nearestEven,
  parseDimension,
  reduceRatio,
  resizedSize,
  scaleFromHeight,
  scaleFromWidth,
} from '../src/apps/aspect-ratio-calculator/ratio.ts';

describe('GCD and ratio reduction', () => {
  it('computes GCD accurately with BigInt', () => {
    assert.equal(gcdBigInt(1920n, 1080n), 120n);
    assert.equal(gcdBigInt(1080n, 1350n), 270n);
    assert.equal(gcdBigInt(1200n, 630n), 30n);
    assert.equal(gcdBigInt(17n, 13n), 1n);
  });

  it('reduces integer and decimal ratios cleanly', () => {
    assert.deepEqual(reduceRatio(1920, 1080), { ratioWidth: 16, ratioHeight: 9 });
    assert.deepEqual(reduceRatio(1080, 1350), { ratioWidth: 4, ratioHeight: 5 });
    assert.deepEqual(reduceRatio(1200, 630), { ratioWidth: 40, ratioHeight: 21 });
    assert.deepEqual(reduceRatio(1.91, 1), { ratioWidth: 191, ratioHeight: 100 });
    assert.deepEqual(reduceRatio(2.5, 1.5), { ratioWidth: 5, ratioHeight: 3 });
  });
});

describe('analyzeAspectRatio', () => {
  it('verifies the worked example 1920×1080', () => {
    const res = analyzeAspectRatio(1920, 1080);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.ratioWidth, 16);
    assert.equal(res.value.ratioHeight, 9);
    assert.equal(res.value.ratioLabel, '16:9');
    assert.equal(res.value.decimalRatioLabel, '1.778:1');
    assert.equal(res.value.orientation, 'landscape');
    assert.ok(Math.abs(res.value.megapixels - 2.0736) < 1e-6);
    assert.equal(res.value.paddingBottomPercent, 56.25);
    assert.equal(res.value.cssAspectRatio, 'aspect-ratio: 16 / 9;');
    assert.equal(res.value.cssPaddingBottom, 'padding-bottom: 56.25%;');
  });

  it('handles portrait 1080×1350 (4:5)', () => {
    const res = analyzeAspectRatio(1080, 1350);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.ratioLabel, '4:5');
    assert.equal(res.value.decimalRatioLabel, '0.800:1');
    assert.equal(res.value.orientation, 'portrait');
    assert.equal(res.value.paddingBottomPercent, 125);
    assert.equal(res.value.cssAspectRatio, 'aspect-ratio: 4 / 5;');
    assert.equal(res.value.cssPaddingBottom, 'padding-bottom: 125%;');
  });

  it('handles square 1080×1080 (1:1)', () => {
    const res = analyzeAspectRatio(1080, 1080);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.ratioLabel, '1:1');
    assert.equal(res.value.decimalRatioLabel, '1.000:1');
    assert.equal(res.value.orientation, 'square');
    assert.equal(res.value.paddingBottomPercent, 100);
  });

  it('handles decimal input 1.91×1', () => {
    const res = analyzeAspectRatio(1.91, 1);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.ratioLabel, '191:100');
    assert.equal(res.value.decimalRatioLabel, '1.910:1');
    assert.equal(res.value.orientation, 'landscape');
  });
});

describe('Linked resize & even-pixel rounding', () => {
  it('rounds to nearest even integer >= 2', () => {
    assert.equal(nearestEven(720), 720);
    assert.equal(nearestEven(720.4), 720);
    assert.equal(nearestEven(721), 722);
    assert.equal(nearestEven(853.333), 854);
    assert.equal(nearestEven(562.5), 562);
    assert.equal(nearestEven(1), 2);
  });

  it('locks ratio when scaling from width (1920×1080 -> 1280×720)', () => {
    const res = scaleFromWidth(1920, 1080, 1280);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.width, 1280);
    assert.equal(res.value.height, 720);
    assert.equal(res.value.isFractional, false);
    assert.equal(res.value.isOdd, false);
    assert.equal(res.value.needsEvenWarning, false);
    assert.equal(res.value.nearestEvenValue, 720);
  });

  it('locks ratio when scaling from height (1920×1080 -> 3840×2160)', () => {
    const res = scaleFromHeight(1920, 1080, 2160);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.width, 3840);
    assert.equal(res.value.height, 2160);
    assert.equal(res.value.scaleFactor, 2);
    assert.equal(res.value.needsEvenWarning, false);
  });

  it('flags fractional pixel results and recommends nearest even', () => {
    const res = scaleFromWidth(1920, 1080, 1000);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.exactValue, 562.5);
    assert.equal(res.value.roundedValue, 563);
    assert.equal(res.value.isFractional, true);
    assert.equal(res.value.isOdd, true);
    assert.equal(res.value.needsEvenWarning, true);
    assert.equal(res.value.nearestEvenValue, 562);
  });

  it('flags exact odd pixel dimensions for H.264 compatibility', () => {
    const res = scaleFromWidth(1000, 1000, 501);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.isFractional, false);
    assert.equal(res.value.isOdd, true);
    assert.equal(res.value.needsEvenWarning, true);
    assert.equal(res.value.nearestEvenValue, 502);
  });
});

describe('Use as current size', () => {
  const fromWidth = scaleFromWidth(1920, 1080, 1000);
  const fromHeight = scaleFromHeight(1920, 1080, 480);

  it('keeps the even value after it was applied to the computed field', () => {
    assert.ok(fromWidth.ok && fromHeight.ok);
    assert.deepEqual(resizedSize(fromWidth.value, '562'), { width: 1000, height: 562 });
    assert.deepEqual(resizedSize(fromHeight.value, '854'), { width: 854, height: 480 });
  });

  it('uses the rounded value when the field does not show the even value', () => {
    assert.ok(fromWidth.ok && fromHeight.ok);
    assert.deepEqual(resizedSize(fromWidth.value, '563'), { width: 1000, height: 563 });
    assert.deepEqual(resizedSize(fromHeight.value, '853'), { width: 853, height: 480 });
  });

  it('ignores an empty or stale field value', () => {
    assert.ok(fromWidth.ok);
    assert.deepEqual(resizedSize(fromWidth.value, ''), { width: 1000, height: 563 });
    assert.deepEqual(resizedSize(fromWidth.value, '720'), { width: 1000, height: 563 });
  });
});

describe('compareFit crop & letterbox helper', () => {
  it('detects exact aspect match', () => {
    const res = compareFit(1920, 1080, 1280, 720);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.fitMode, 'exact');
    assert.equal(res.value.cropPercent, 0);
    assert.equal(res.value.barPercent, 0);
    assert.equal(res.value.croppedAxis, 'none');
    assert.equal(res.value.barAxis, 'none');
  });

  it('calculates exact crop and letterbox % for 16:9 inside 1:1', () => {
    const res = compareFit(1920, 1080, 1080, 1080);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.fitMode, 'wider');
    assert.equal(res.value.croppedAxis, 'sides');
    assert.equal(res.value.barAxis, 'top-bottom');
    assert.ok(Math.abs(res.value.cropPercent - 43.75) < 1e-6);
    assert.ok(Math.abs(res.value.barPercent - 43.75) < 1e-6);
    assert.ok(Math.abs(res.value.cropEachSidePercent - 21.875) < 1e-6);
    assert.equal(res.value.containWidth, 1080);
    assert.equal(res.value.containHeight, 607.5);
    assert.equal(res.value.coverWidth, 1920);
    assert.equal(res.value.coverHeight, 1080);
  });

  it('calculates exact crop and pillarbox % for 4:5 inside 16:9', () => {
    const res = compareFit(1080, 1350, 1920, 1080);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.fitMode, 'taller');
    assert.equal(res.value.croppedAxis, 'top-bottom');
    assert.equal(res.value.barAxis, 'sides');
    assert.ok(Math.abs(res.value.cropPercent - 55) < 1e-6);
    assert.ok(Math.abs(res.value.barPercent - 55) < 1e-6);
  });
});

describe('Presets and resolution table', () => {
  it('defines all 8 required presets with exact dimensions', () => {
    assert.equal(RATIO_PRESETS.length, 8);
    assert.deepEqual(
      RATIO_PRESETS.map((p) => [p.id, p.width, p.height]),
      [
        ['16-9', 1920, 1080],
        ['4-5', 1080, 1350],
        ['1-1', 1080, 1080],
        ['9-16', 1080, 1920],
        ['21-9', 2560, 1080],
        ['4-3', 1600, 1200],
        ['3-2', 1500, 1000],
        ['og-191', 1200, 630],
      ],
    );
    assert.equal(getPresetById('og-191')?.displayRatio, '1.91:1');
  });

  it('builds 6 standard resolutions for 16:9 including 480p fractional note', () => {
    const res = buildResolutionTable(1920, 1080);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.length, 6);
    const byId = Object.fromEntries(res.value.map((r) => [r.id, r]));
    assert.equal(byId['360p'].widthRounded, 640);
    assert.equal(byId['480p'].isFractional, true);
    assert.equal(byId['480p'].widthEven, 854);
    assert.equal(byId['720p'].widthRounded, 1280);
    assert.equal(byId['1080p'].widthRounded, 1920);
    assert.equal(byId['1440p'].widthRounded, 2560);
    assert.equal(byId['4k'].widthRounded, 3840);
    assert.equal(byId['4k'].height, 2160);
  });
});

describe('Input validation', () => {
  it('accepts decimal numbers with dot or comma', () => {
    const dot = parseDimension('1.91', 'width');
    const comma = parseDimension('1,91', 'width');
    assert.equal(dot.ok, true);
    assert.equal(comma.ok, true);
    if (dot.ok && comma.ok) {
      assert.equal(dot.value, 1.91);
      assert.equal(comma.value, 1.91);
    }
  });

  it('rejects empty, invalid, non-positive, out-of-range, and excessive decimal inputs', () => {
    const empty = parseDimension('   ', 'width');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty');

    const alpha = parseDimension('16:9', 'width');
    assert.equal(alpha.ok, false);
    if (!alpha.ok) assert.equal(alpha.error, 'invalid_number');

    const zero = parseDimension('0', 'height');
    assert.equal(zero.ok, false);
    if (!zero.ok) assert.equal(zero.error, 'non_positive');

    const neg = parseDimension('-1080', 'height');
    assert.equal(neg.ok, false);
    if (!neg.ok) assert.equal(neg.error, 'non_positive');

    const tiny = parseDimension('0.001', 'width');
    assert.equal(tiny.ok, false);
    if (!tiny.ok) assert.equal(tiny.error, 'too_small');

    const huge = parseDimension('100001', 'width');
    assert.equal(huge.ok, false);
    if (!huge.ok) assert.equal(huge.error, 'too_large');

    const decimals = parseDimension('1.12345', 'width');
    assert.equal(decimals.ok, false);
    if (!decimals.ok) assert.equal(decimals.error, 'too_many_decimals');
  });

  it('returns discriminated error on invalid analyzeAspectRatio or scale inputs', () => {
    const badAnalyze = analyzeAspectRatio(-5, 1080);
    assert.equal(badAnalyze.ok, false);
    if (!badAnalyze.ok) {
      assert.equal(badAnalyze.error, 'non_positive');
      assert.equal(badAnalyze.field, 'width');
    }

    const badScale = scaleFromWidth(1920, 1080, 0);
    assert.equal(badScale.ok, false);
    if (!badScale.ok) {
      assert.equal(badScale.error, 'non_positive');
      assert.equal(badScale.field, 'targetWidth');
    }

    const badFit = compareFit(1920, 1080, Number.NaN, 1080);
    assert.equal(badFit.ok, false);
    if (!badFit.ok) {
      assert.equal(badFit.error, 'invalid_number');
      assert.equal(badFit.field, 'targetWidth');
    }
  });
});

describe('scale factor formatting', () => {
  it('keeps two decimals for ordinary factors', () => {
    assert.equal(formatScale(0.6666666), '0.67');
    assert.equal(formatScale(2), '2');
  });

  it('switches precision only below 0.01', () => {
    assert.equal(formatScale(0.01), '0.01');
    assert.equal(formatScale(32 / 7680), '0.0042');
  });

  it('never prints a tiny positive factor as zero', () => {
    const scaled = scaleFromWidth(100000, 100000, 0.01);
    assert.ok(scaled.ok);
    if (scaled.ok) assert.equal(formatScale(scaled.value.scaleFactor), '0.0000001');
  });
});
