import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_DISPLAY_SNAPSHOT,
  DEVICE_PRESETS,
  buildComparisonFrames,
  buildQaReport,
  calculateEstimatedPhysicalPixels,
  calculateOptimalScale,
  calculatePpiMetrics,
  calculateRetinaDistance,
  classifyBreakpoints,
  classifyDensity,
  formatQaReportText,
  gcd,
  getDevicePresetById,
  parseAndCalculatePpi,
  simplifyAspectRatio,
  type QaReportLabels,
} from '../src/apps/viewport-ppi-resolution-detector/display.ts';

const TEST_LABELS: QaReportLabels = {
  title: 'Display & Viewport QA Report',
  viewport: 'CSS Viewport',
  client: 'Document client',
  outer: 'Outer window',
  aspectRatio: 'Aspect ratio',
  orientation: 'Orientation',
  screenCss: 'Screen (CSS px)',
  physicalEst: 'Estimated physical',
  dpr: 'DPR',
  colorGamut: 'Color gamut',
  colorDepth: 'Color depth',
  tailwind: 'Tailwind tier',
  bootstrap: 'Bootstrap tier',
  pointer: 'Pointer',
  hover: 'Hover',
  touchPoints: 'Touch points',
  colorScheme: 'Color scheme',
  reducedMotion: 'Reduced motion',
  contrast: 'Contrast',
  forcedColors: 'Forced colors',
  ppiSection: 'Physical PPI Calculator',
  preset: 'Device preset',
  resolution: 'Resolution',
  diagonal: 'Diagonal',
  truePpi: 'True PPI',
  logicalPpi: 'Logical PPI (HiDPI)',
  dotPitch: 'Dot pitch',
  physicalSize: 'Physical width × height',
  megapixels: 'Total pixels',
  retinaDistance: 'Retina viewing distance',
  optimalScale: 'Optimal UI scale',
};

function approx(actual: number, expected: number, tolerance = 0.02): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ±${tolerance} of ${expected}`,
  );
}

test('gcd simplifies positive integer pairs accurately', () => {
  assert.equal(gcd(1920, 1080), 120);
  assert.equal(gcd(3840, 2160), 240);
  assert.equal(gcd(2560, 1600), 320);
  assert.equal(gcd(17, 13), 1);
  assert.equal(gcd(0, 10), 10);
});

test('simplifyAspectRatio matches exact and nearest standard ratios', () => {
  const fhd = simplifyAspectRatio(1920, 1080);
  assert.equal(fhd.ratioLabel, '16:9');
  assert.equal(fhd.nearestStandard, '16:9');
  assert.equal(fhd.isExactStandard, true);
  assert.equal(fhd.orientation, 'landscape');

  const mac16x10 = simplifyAspectRatio(2560, 1600);
  assert.equal(mac16x10.ratioLabel, '8:5');
  assert.equal(mac16x10.nearestStandard, '16:10');
  assert.equal(mac16x10.isExactStandard, true);

  const ultrawide = simplifyAspectRatio(3440, 1440);
  assert.equal(ultrawide.ratioLabel, '43:18');
  assert.equal(ultrawide.nearestStandard, '21:9');
  assert.equal(ultrawide.orientation, 'landscape');

  const iphone = simplifyAspectRatio(1206, 2622);
  assert.equal(iphone.nearestStandard, '9:19.5');
  assert.equal(iphone.orientation, 'portrait');

  const square = simplifyAspectRatio(1080, 1080);
  assert.equal(square.ratioLabel, '1:1');
  assert.equal(square.orientation, 'square');
});

test('calculateEstimatedPhysicalPixels scales CSS screen dimensions by DPR', () => {
  assert.deepEqual(calculateEstimatedPhysicalPixels(1920, 1080, 1), {
    width: 1920,
    height: 1080,
  });
  assert.deepEqual(calculateEstimatedPhysicalPixels(1512, 982, 2), {
    width: 3024,
    height: 1964,
  });
  assert.deepEqual(calculateEstimatedPhysicalPixels(390, 844, 3), {
    width: 1170,
    height: 2532,
  });
  assert.deepEqual(calculateEstimatedPhysicalPixels(2560, 1440, 1.5), {
    width: 3840,
    height: 2160,
  });
});

test('classifyBreakpoints resolves Tailwind CSS and Bootstrap 5 boundary edges', () => {
  const cases: { width: number; tw: string; bs: string }[] = [
    { width: 320, tw: 'xs', bs: 'xs' },
    { width: 575, tw: 'xs', bs: 'xs' },
    { width: 576, tw: 'xs', bs: 'sm' },
    { width: 639, tw: 'xs', bs: 'sm' },
    { width: 640, tw: 'sm', bs: 'sm' },
    { width: 767, tw: 'sm', bs: 'sm' },
    { width: 768, tw: 'md', bs: 'md' },
    { width: 991, tw: 'md', bs: 'md' },
    { width: 992, tw: 'md', bs: 'lg' },
    { width: 1023, tw: 'md', bs: 'lg' },
    { width: 1024, tw: 'lg', bs: 'lg' },
    { width: 1199, tw: 'lg', bs: 'lg' },
    { width: 1200, tw: 'lg', bs: 'xl' },
    { width: 1279, tw: 'lg', bs: 'xl' },
    { width: 1280, tw: 'xl', bs: 'xl' },
    { width: 1399, tw: 'xl', bs: 'xl' },
    { width: 1400, tw: 'xl', bs: 'xxl' },
    { width: 1535, tw: 'xl', bs: 'xxl' },
    { width: 1536, tw: '2xl', bs: 'xxl' },
    { width: 2560, tw: '2xl', bs: 'xxl' },
  ];

  for (const c of cases) {
    const report = classifyBreakpoints(c.width);
    assert.equal(report.tailwind, c.tw, `Tailwind mismatch at ${c.width}px`);
    assert.equal(report.bootstrap, c.bs, `Bootstrap mismatch at ${c.width}px`);
    assert.equal(report.tailwindTiers.filter((t) => t.active).length, 1);
    assert.equal(report.bootstrapTiers.filter((t) => t.active).length, 1);
  }
});

test('calculatePpiMetrics matches worked example: 27" 4K UHD (163.18 PPI)', () => {
  const m = calculatePpiMetrics(3840, 2160, 27, 1.5);
  approx(m.truePpi, 163.18, 0.01);
  approx(m.logicalPpi, 108.79, 0.01);
  approx(m.dotPitchMm, 0.156, 0.001);
  approx(m.widthIn, 23.53, 0.01);
  approx(m.heightIn, 13.24, 0.01);
  approx(m.widthCm, 59.77, 0.02);
  approx(m.heightCm, 33.62, 0.02);
  approx(m.megapixels, 8.29, 0.01);
  approx(m.retinaDistanceIn, 21.07, 0.02);
  approx(m.retinaDistanceCm, 53.51, 0.05);
  assert.equal(m.aspectRatio.ratioLabel, '16:9');
  assert.equal(m.optimalScale, 1.5);
  assert.equal(m.densityClass, 'crisp');
});

test('calculatePpiMetrics matches MacBook Pro 14" (~254 PPI)', () => {
  const m = calculatePpiMetrics(3024, 1964, 14.2, 2);
  assert.equal(Math.round(m.truePpi), 254);
  approx(m.truePpi, 253.93, 0.02);
  approx(m.logicalPpi, 126.97, 0.02);
  approx(m.dotPitchMm, 0.1, 0.002);
  approx(m.megapixels, 5.94, 0.01);
  approx(m.retinaDistanceIn, 13.54, 0.02);
  assert.equal(m.optimalScale, 2);
  assert.equal(m.densityClass, 'hidpi');
});

test('calculateRetinaDistance follows 1-arcminute acuity formula', () => {
  const r326 = calculateRetinaDistance(326);
  approx(r326.inches, 10.55, 0.02);
  approx(r326.cm, 26.79, 0.05);

  const r100 = calculateRetinaDistance(100);
  approx(r100.inches, 34.38, 0.02);
});

test('density classification and optimal UI scale work across device tiers', () => {
  assert.equal(classifyDensity(92), 'standard');
  assert.equal(classifyDensity(163), 'crisp');
  assert.equal(classifyDensity(254), 'hidpi');
  assert.equal(classifyDensity(460), 'ultra-hidpi');

  assert.equal(calculateOptimalScale(460, 6.3), 3);
  assert.equal(calculateOptimalScale(264, 13), 2);
  assert.equal(calculateOptimalScale(218, 27), 2);
  assert.equal(calculateOptimalScale(163, 27), 1.5);
  assert.equal(calculateOptimalScale(125, 24), 1.25);
  assert.equal(calculateOptimalScale(92, 24), 1);
});

test('DEVICE_PRESETS exposes 10 valid iconic devices', () => {
  assert.equal(DEVICE_PRESETS.length, 10);
  assert.ok(getDevicePresetById('uhd-27'));
  assert.ok(getDevicePresetById('macbook-pro-14'));
  assert.ok(getDevicePresetById('iphone-16-pro'));
  assert.ok(getDevicePresetById('studio-display-27'));

  for (const preset of DEVICE_PRESETS) {
    const m = calculatePpiMetrics(preset.widthPx, preset.heightPx, preset.diagonalIn, preset.dpr);
    assert.ok(m.truePpi > 50 && m.truePpi < 700, `Unexpected PPI for ${preset.id}: ${m.truePpi}`);
    assert.ok(m.retinaDistanceIn > 2 && m.retinaDistanceIn < 60);
  }
});

test('parseAndCalculatePpi validates bounds and rejects malformed input', () => {
  const ok = parseAndCalculatePpi('3840', '2160', '27', '1.5');
  assert.equal(ok.ok, true);
  if (ok.ok) approx(ok.value.truePpi, 163.18, 0.01);

  const comma = parseAndCalculatePpi('3024', '1964', '14,2', '2');
  assert.equal(comma.ok, true);

  const empty = parseAndCalculatePpi('', '2160', '27', '1.5');
  assert.deepEqual(empty, { ok: false, error: 'empty', field: 'width' });

  const bad = parseAndCalculatePpi('abc', '2160', '27', '1.5');
  assert.deepEqual(bad, { ok: false, error: 'invalid_number', field: 'width' });

  const neg = parseAndCalculatePpi('3840', '-10', '27', '1.5');
  assert.deepEqual(neg, { ok: false, error: 'non_positive', field: 'height' });

  const tooSmall = parseAndCalculatePpi('3840', '2160', '0.5', '1.5');
  assert.deepEqual(tooSmall, { ok: false, error: 'too_small', field: 'diagonal' });

  const tooLarge = parseAndCalculatePpi('3840', '2160', '27', '12');
  assert.deepEqual(tooLarge, { ok: false, error: 'too_large', field: 'dpr' });
});

test('buildComparisonFrames produces proportional bounds and exact live ratio', () => {
  const frames = buildComparisonFrames(1920, 1080, 440, 240, 16);
  assert.equal(frames.length, 5);
  const live = frames.find((f) => f.id === 'live');
  const fhd = frames.find((f) => f.id === 'fhd-1080p');
  const uhd = frames.find((f) => f.id === 'uhd-4k');
  assert.ok(live && fhd && uhd);
  approx(live.areaRatioVsLive, 1, 0.001);
  approx(fhd.areaRatioVsLive, 1, 0.001);
  approx(uhd.areaRatioVsLive, 4, 0.001);
  assert.ok(uhd.scaledWidth <= 440 - 32 + 0.01);
  assert.ok(uhd.scaledHeight <= 240 - 32 + 0.01);
});

test('buildQaReport and formatQaReportText generate structured diagnostic reports', () => {
  const ppi = calculatePpiMetrics(3840, 2160, 27, 1.5);
  const report = buildQaReport(
    { ...DEFAULT_DISPLAY_SNAPSHOT, viewportWidth: 1440, viewportHeight: 900, dpr: 2 },
    ppi,
    '27" 4K UHD (Dell / LG)',
    '2026-12-21T00:00:00.000Z',
  );

  assert.equal(report.breakpoints.tailwind, 'xl');
  assert.equal(report.breakpoints.bootstrap, 'xxl');
  assert.equal(report.screen.estimatedPhysicalWidth, 3840);
  assert.equal(report.screen.estimatedPhysicalHeight, 2160);
  assert.equal(report.ppiCalculator?.truePpi, 163.18);

  const text = formatQaReportText(report, TEST_LABELS);
  assert.ok(text.includes('1440 × 900 px'));
  assert.ok(text.includes('Tailwind tier: xl'));
  assert.ok(text.includes('Bootstrap tier: xxl'));
  assert.ok(text.includes('163.18 PPI'));
  assert.ok(text.includes('27" 4K UHD (Dell / LG)'));

  const noPpiText = formatQaReportText(
    buildQaReport(DEFAULT_DISPLAY_SNAPSHOT, null),
    TEST_LABELS,
  );
  assert.ok(!noPpiText.includes('Physical PPI Calculator'));
});
