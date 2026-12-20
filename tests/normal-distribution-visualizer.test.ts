import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NORMAL_PRESETS,
  buildCurveCsv,
  buildCurveGeometry,
  buildEmpiricalRuleRows,
  calculateNormal,
  erf,
  erfc,
  normalCdf,
  normalInvCdf,
  normalPdf,
  parseNumericInput,
  standardNormalCdf,
  standardNormalInvCdf,
  standardNormalPdf,
} from '../src/apps/normal-distribution-visualizer/normal.ts';

test('standard normal PDF and CDF match high-precision reference values', () => {
  assert.ok(Math.abs(standardNormalPdf(0) - 0.3989422804014327) < 1e-14);
  assert.ok(Math.abs(standardNormalCdf(0) - 0.5) < 1e-15);
  assert.ok(Math.abs(standardNormalCdf(1) - 0.8413447460685429) < 1e-12);
  assert.ok(Math.abs(standardNormalCdf(-1) - 0.15865525393145707) < 1e-12);
  assert.ok(Math.abs(standardNormalCdf(2) - 0.9772498680518208) < 1e-12);
  assert.ok(Math.abs(standardNormalCdf(3) - 0.9986501019683699) < 1e-12);
  assert.ok(Math.abs(standardNormalCdf(1.959963984540054) - 0.975) < 1e-12);
  assert.ok(Math.abs(standardNormalCdf(4) - 0.9999683287581669) < 1e-12);
  assert.ok(Math.abs(standardNormalCdf(-4) - 3.167124183311998e-5) < 1e-12);
  assert.equal(standardNormalCdf(-Infinity), 0);
  assert.equal(standardNormalCdf(Infinity), 1);
  assert.ok(Number.isNaN(standardNormalCdf(NaN)));
});

test('erf and erfc maintain mathematical identities', () => {
  assert.ok(Math.abs(erf(0)) < 1e-15);
  assert.ok(Math.abs(erfc(0) - 1) < 1e-15);
  assert.ok(Math.abs(erf(1) - 0.8427007929497149) < 1e-12);
  assert.ok(Math.abs(erfc(1) - 0.15729920705028513) < 1e-12);
  assert.ok(Math.abs(erf(-1) + erf(1)) < 1e-12);
  assert.ok(Math.abs(erf(2.5) + erfc(2.5) - 1) < 1e-12);
});

test('Acklam + Halley inverse CDF round-trips accurately across tails and center', () => {
  const testPs = [1e-8, 1e-5, 0.001, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.975, 0.99, 0.999, 1 - 1e-5, 1 - 1e-8];
  for (const p of testPs) {
    const z = standardNormalInvCdf(p);
    const back = standardNormalCdf(z);
    assert.ok(Math.abs(back - p) < 1e-11, `Round-trip failed for p=${p}: got ${back}`);
  }
  assert.ok(Math.abs(standardNormalInvCdf(0.975) - 1.959963984540054) < 1e-11);
  assert.ok(Math.abs(standardNormalInvCdf(0.95) - 1.6448536269514722) < 1e-11);
  assert.equal(standardNormalInvCdf(0), -Infinity);
  assert.equal(standardNormalInvCdf(1), Infinity);
  assert.ok(Number.isNaN(standardNormalInvCdf(-0.1)));
  assert.ok(Number.isNaN(standardNormalInvCdf(1.1)));
});

test('worked example: IQ distribution μ=100, σ=15 between 85 and 115 equals 68.27%', () => {
  const res = calculateNormal({
    mode: 'probability',
    probRegion: 'between',
    invRegion: 'center',
    meanRaw: '100',
    sdRaw: '15',
    xRaw: '115',
    aRaw: '85',
    bRaw: '115',
    probRaw: '0.95',
  });
  if (!res.ok) assert.fail(`Expected ok result, got error: ${res.field} ${res.error}`);
  assert.equal(res.value.z1, -1);
  assert.equal(res.value.z2, 1);
  assert.ok(Math.abs(res.value.probability - 0.6826894921370859) < 1e-12);
  assert.ok(Math.abs(res.value.complementProbability - 0.31731050786291415) < 1e-12);
  assert.equal(res.value.isSymmetric, true);
  assert.equal(res.value.shadedIntervals.length, 1);
});

test('probability tail modes and complement symmetry', () => {
  const left = calculateNormal({
    mode: 'probability',
    probRegion: 'left',
    invRegion: 'left',
    meanRaw: '100',
    sdRaw: '15',
    xRaw: '130',
    aRaw: '85',
    bRaw: '115',
    probRaw: '0.95',
  });
  if (!left.ok) assert.fail(left.error);

  const right = calculateNormal({
    mode: 'probability',
    probRegion: 'right',
    invRegion: 'right',
    meanRaw: '100',
    sdRaw: '15',
    xRaw: '130',
    aRaw: '85',
    bRaw: '115',
    probRaw: '0.95',
  });
  if (!right.ok) assert.fail(right.error);

  assert.ok(Math.abs(left.value.probability + right.value.probability - 1) < 1e-15);
  assert.ok(Math.abs(left.value.z1 - 2) < 1e-15);
  assert.ok(Math.abs(normalPdf(100, 100, 15) - standardNormalPdf(0) / 15) < 1e-15);
  assert.ok(Math.abs(normalCdf(130, 100, 15) - left.value.probability) < 1e-15);
  assert.ok(Math.abs(normalInvCdf(0.95, 100, 15) - (100 + 15 * 1.6448536269514722)) < 1e-9);

  const outside = calculateNormal({
    mode: 'probability',
    probRegion: 'outside',
    invRegion: 'center',
    meanRaw: '0',
    sdRaw: '1',
    xRaw: '0',
    aRaw: '-2',
    bRaw: '2',
    probRaw: '0.95',
  });
  if (!outside.ok) assert.fail(outside.error);
  assert.ok(Math.abs(outside.value.probability - 0.04550026389635842) < 1e-12);
  assert.equal(outside.value.shadedIntervals.length, 2);
});

test('quantile (inverse CDF) modes compute critical z = ±1.9600 for 95% confidence', () => {
  const center = calculateNormal({
    mode: 'quantile',
    probRegion: 'between',
    invRegion: 'center',
    meanRaw: '0',
    sdRaw: '1',
    xRaw: '0',
    aRaw: '-1',
    bRaw: '1',
    probRaw: '0.95',
  });
  if (!center.ok) assert.fail(center.error);
  assert.ok(Math.abs(center.value.z1 + 1.959963984540054) < 1e-10);
  assert.ok(Math.abs((center.value.z2 ?? 0) - 1.959963984540054) < 1e-10);
  assert.equal(center.value.isSymmetric, true);

  const twoTailed = calculateNormal({
    mode: 'quantile',
    probRegion: 'outside',
    invRegion: 'twoTailed',
    meanRaw: '0',
    sdRaw: '1',
    xRaw: '0',
    aRaw: '-1',
    bRaw: '1',
    probRaw: '0.05',
  });
  if (!twoTailed.ok) assert.fail(twoTailed.error);
  assert.ok(Math.abs((twoTailed.value.z2 ?? 0) - 1.959963984540054) < 1e-10);
  assert.equal(twoTailed.value.shadedIntervals.length, 2);

  const top5 = calculateNormal({
    mode: 'quantile',
    probRegion: 'right',
    invRegion: 'right',
    meanRaw: '100',
    sdRaw: '15',
    xRaw: '0',
    aRaw: '0',
    bRaw: '0',
    probRaw: '0.05',
  });
  if (!top5.ok) assert.fail(top5.error);
  assert.ok(Math.abs(top5.value.z1 - 1.6448536269514722) < 1e-10);
  assert.ok(Math.abs(top5.value.x1 - (100 + 15 * 1.6448536269514722)) < 1e-9);
});

test('validation rejects invalid, empty, out-of-range, and reversed bounds cleanly', () => {
  const base = {
    mode: 'probability' as const,
    probRegion: 'between' as const,
    invRegion: 'center' as const,
    meanRaw: '100',
    sdRaw: '15',
    xRaw: '115',
    aRaw: '85',
    bRaw: '115',
    probRaw: '0.95',
  };

  const zeroSd = calculateNormal({ ...base, sdRaw: '0' });
  assert.equal(zeroSd.ok, false);
  if (!zeroSd.ok) assert.equal(zeroSd.error, 'sd_out_of_range');

  const negSd = calculateNormal({ ...base, sdRaw: '-5' });
  assert.equal(negSd.ok, false);
  if (!negSd.ok) assert.equal(negSd.error, 'sd_out_of_range');

  const reversed = calculateNormal({ ...base, aRaw: '120', bRaw: '80' });
  assert.equal(reversed.ok, false);
  if (!reversed.ok) assert.equal(reversed.error, 'bounds_order');

  const emptyMean = calculateNormal({ ...base, meanRaw: '   ' });
  assert.equal(emptyMean.ok, false);
  if (!emptyMean.ok) assert.equal(emptyMean.error, 'empty');

  const badNum = calculateNormal({ ...base, aRaw: 'abc' });
  assert.equal(badNum.ok, false);
  if (!badNum.ok) assert.equal(badNum.error, 'invalid_number');

  const badProb0 = calculateNormal({ ...base, mode: 'quantile', probRaw: '0' });
  assert.equal(badProb0.ok, false);
  if (!badProb0.ok) assert.equal(badProb0.error, 'prob_out_of_range');

  const badProb1 = calculateNormal({ ...base, mode: 'quantile', probRaw: '1' });
  assert.equal(badProb1.ok, false);
  if (!badProb1.ok) assert.equal(badProb1.error, 'prob_out_of_range');

  assert.equal(parseNumericInput('  -1.96  ').ok, true);
  assert.equal(parseNumericInput('NaN').ok, false);
  assert.equal(parseNumericInput('Infinity').ok, false);
});

test('empirical rule rows, SVG curve geometry, presets, and CSV export', () => {
  const rows = buildEmpiricalRuleRows(100, 15);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].lower, 85);
  assert.equal(rows[0].upper, 115);
  assert.ok(Math.abs(rows[0].insideProb - 0.6826894921370859) < 1e-12);
  assert.ok(Math.abs(rows[1].insideProb - 0.9544997361036416) < 1e-12);
  assert.ok(Math.abs(rows[2].insideProb - 0.9973002039367398) < 1e-12);

  assert.equal(NORMAL_PRESETS.length, 6);

  const res = calculateNormal({
    mode: 'probability',
    probRegion: 'between',
    invRegion: 'center',
    meanRaw: '100',
    sdRaw: '15',
    xRaw: '115',
    aRaw: '85',
    bRaw: '115',
    probRaw: '0.95',
  });
  if (!res.ok) assert.fail(res.error);
  const geo = buildCurveGeometry(res.value);
  assert.ok(geo.curvePath.startsWith('M '));
  assert.equal(geo.shadedPaths.length, 1);
  assert.ok(geo.shadedPaths[0].endsWith('Z'));
  assert.equal(geo.ticks.length, 7);
  assert.equal(geo.markers.length, 2);

  const csv = buildCurveCsv(100, 15, 40);
  const lines = csv.split('\n');
  assert.equal(lines[0], 'x,z,pdf,cdf');
  assert.equal(lines.length, 42);
});
