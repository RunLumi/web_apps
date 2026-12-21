import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyGrayscaleToRgba,
  buildCompressionSummary,
  chooseNextCompressionStep,
  computeCanvasDimensions,
  DPI_LADDER,
  estimatePdfTargetPlan,
  formatPageSelectionLabel,
  parsePageRange,
  parseTargetBytes,
  PRESET_TARGETS,
  sanitizeOutputFilename,
  type AttemptCandidate,
} from '../src/apps/pdf-target-size-compressor/compressPdf.ts';

test('PRESET_TARGETS contains expected decimal SI budgets', () => {
  assert.deepEqual(
    PRESET_TARGETS.map((p) => [p.label, p.bytes]),
    [
      ['250 KB', 250_000],
      ['500 KB', 500_000],
      ['1 MB', 1_000_000],
      ['2 MB', 2_000_000],
      ['5 MB', 5_000_000],
      ['10 MB', 10_000_000],
    ],
  );
});

test('parseTargetBytes validates KB/MB targets and enforces strict bounds', () => {
  assert.deepEqual(parseTargetBytes(500, 'kb'), { bytes: 500_000, error: null });
  assert.deepEqual(parseTargetBytes(1.5, 'mb'), { bytes: 1_500_000, error: null });
  assert.deepEqual(parseTargetBytes(0, 'mb'), { bytes: 0, error: 'invalid' });
  assert.deepEqual(parseTargetBytes(-2, 'mb'), { bytes: 0, error: 'invalid' });
  assert.deepEqual(parseTargetBytes(Number.NaN, 'kb'), { bytes: 0, error: 'invalid' });
  assert.deepEqual(parseTargetBytes(10, 'kb'), { bytes: 0, error: 'tooSmall' });
  assert.deepEqual(parseTargetBytes(101, 'mb'), { bytes: 0, error: 'tooLarge' });
});

test('worked example: 4-page 2.40 MB PDF targeting 1 MB converges in 2 attempts', () => {
  const plan = estimatePdfTargetPlan({
    originalBytes: 2_400_000,
    targetBytes: 1_000_000,
    pageCount: 4,
    colorMode: 'color',
    minQuality: 0.35,
  });

  assert.equal(plan.bytesPerPageBudget, 250_000);
  assert.equal(plan.compressionRatioNeeded, 2.4);
  assert.equal(plan.alreadyUnderTarget, false);
  assert.equal(plan.feasibility, 'moderate');
  assert.equal(plan.initialStep.dpi, 200);
  assert.equal(plan.initialStep.quality, 0.86);
  assert.equal(plan.initialStep.grayscale, false);

  // Attempt 1: 1.48 MB (over by 480 kB) -> binary search midpoint (0.35 + 0.86)/2 = 0.61
  const step1 = chooseNextCompressionStep(plan.initialState, 1_480_000);
  assert.equal(step1.done, false);
  assert.equal(step1.reason, 'continue');
  assert.ok(step1.next);
  assert.equal(step1.next.dpi, 200);
  assert.equal(step1.next.quality, 0.61);
  assert.equal(step1.next.phase, 'binary-search');

  // Attempt 2: 910 kB (90 kB headroom = 9% <= 12%) -> hit-target immediately!
  const step2 = chooseNextCompressionStep(step1.nextState, 910_000);
  assert.equal(step2.done, true);
  assert.equal(step2.reason, 'hit-target');
  assert.equal(step2.next, null);
  assert.ok(step2.nextState.bestUnderTarget);
  assert.equal(step2.nextState.bestUnderTarget.attempt, 2);

  const rawAttempts: AttemptCandidate[] = [
    { attempt: 1, dpi: 200, quality: 0.86, grayscale: false, outputBytes: 1_480_000, phase: 'initial' },
    { attempt: 2, dpi: 200, quality: 0.61, grayscale: false, outputBytes: 910_000, phase: 'binary-search' },
  ];
  const summary = buildCompressionSummary({
    originalBytes: 2_400_000,
    targetBytes: 1_000_000,
    selectedAttempt: step2.nextState.bestUnderTarget,
    rawAttempts,
    pageEncodings: [
      { pageNumber: 1, widthPt: 595, heightPt: 842, widthPx: 1654, heightPx: 2339, encodedBytes: 260_000 },
      { pageNumber: 2, widthPt: 595, heightPt: 842, widthPx: 1654, heightPx: 2339, encodedBytes: 240_000 },
      { pageNumber: 3, widthPt: 595, heightPt: 842, widthPx: 1654, heightPx: 2339, encodedBytes: 210_000 },
      { pageNumber: 4, widthPt: 595, heightPt: 842, widthPx: 1654, heightPx: 2339, encodedBytes: 190_000 },
    ],
  });

  assert.equal(summary.withinTarget, true);
  assert.equal(summary.deltaBytes, 1_490_000);
  assert.equal(summary.headroomBytes, 90_000);
  assert.equal(Math.round(summary.savingsFraction * 100), 62);
  assert.equal(Math.round(summary.budgetUtilization * 100), 91);
  assert.equal(summary.attempts.filter((a) => a.selected).length, 1);
  assert.equal(summary.attempts[1].selected, true);

  const shareSum = summary.pages.reduce((acc, p) => acc + p.shareOfOutput, 0);
  assert.ok(Math.abs(shareSum - 1) < 1e-9);
});

test('chooseNextCompressionStep refines upward when headroom exceeds 12%', () => {
  const plan = estimatePdfTargetPlan({
    originalBytes: 1_200_000,
    targetBytes: 1_000_000,
    pageCount: 2,
    colorMode: 'color',
    minQuality: 0.35,
  });

  // Way under target (550 kB vs 1 MB = 45% headroom) -> probe higher quality
  const next = chooseNextCompressionStep(plan.initialState, 550_000);
  assert.equal(next.done, false);
  assert.ok(next.next);
  assert.equal(next.next.dpi, plan.initialStep.dpi);
  assert.ok(next.next.quality > plan.initialStep.quality);
  assert.equal(next.next.phase, 'binary-search');
});

test('chooseNextCompressionStep skips quality search on huge overshoot and drops DPI', () => {
  const plan = estimatePdfTargetPlan({
    originalBytes: 6_000_000,
    targetBytes: 1_000_000,
    pageCount: 2,
    colorMode: 'color',
    minQuality: 0.35,
  });

  assert.equal(plan.initialStep.dpi, 200);
  // 4.2x overshoot -> should jump two DPI rungs (200 -> 144) immediately
  const decision = chooseNextCompressionStep(plan.initialState, 4_200_000);
  assert.equal(decision.done, false);
  assert.ok(decision.next);
  assert.equal(decision.next.phase, 'dpi-step');
  assert.equal(decision.next.dpi, 144);
});

test('impossible budget terminates cleanly, triggers grayscale fallback, and never duplicates steps', () => {
  const plan = estimatePdfTargetPlan({
    originalBytes: 8_000_000,
    targetBytes: 250_000,
    pageCount: 10,
    colorMode: 'color',
    minQuality: 0.35,
    allowGrayscaleFallback: true,
    maxAttempts: 16,
  });

  assert.equal(plan.feasibility, 'extreme');
  assert.equal(plan.recommendedGrayscale, true);

  let state = plan.initialState;
  const seen = new Set<string>();
  let sawGrayscaleFallback = false;
  let stopReason = '';
  let loops = 0;

  while (loops < 30) {
    loops += 1;
    const key = `${state.current.dpi}|${state.current.quality}|${state.current.grayscale}`;
    assert.equal(seen.has(key), false, `Duplicate probe detected: ${key}`);
    seen.add(key);

    if (state.current.grayscale) {
      sawGrayscaleFallback = true;
    }

    // Always report over budget to force hitting floor.
    const decision = chooseNextCompressionStep(state, 900_000);
    state = decision.nextState;
    if (decision.done) {
      stopReason = decision.reason;
      break;
    }
  }

  assert.ok(loops <= 16);
  assert.equal(sawGrayscaleFallback, true);
  assert.ok(stopReason === 'floor-reached' || stopReason === 'max-attempts');
  assert.equal(state.bestUnderTarget, null);
  assert.ok(state.bestSmallest !== null);
  assert.ok(DPI_LADDER.includes(state.bestSmallest.dpi));
});

test('applyGrayscaleToRgba applies Rec.709 luminance and snaps near-white paper to 255', () => {
  const input = new Uint8ClampedArray([
    220, 40, 40, 255, // red -> round(0.2126*220 + 0.7152*40 + 0.0722*40) = round(78.268) = 78
    248, 247, 245, 255, // off-white paper (luma 247.07 >= 246) -> snapped to 255
    0, 0, 0, 128, // black preserves alpha
  ]);
  const out = applyGrayscaleToRgba(input);
  assert.deepEqual([...out], [78, 78, 78, 255, 255, 255, 255, 255, 0, 0, 0, 128]);
});

test('parsePageRange handles blanks, single pages, reversed ranges, duplicates, and errors', () => {
  assert.deepEqual(parsePageRange('', 4), { pages: [1, 2, 3, 4], error: null, badToken: '' });
  assert.deepEqual(parsePageRange('1-3, 5, 2', 6), { pages: [1, 2, 3, 5], error: null, badToken: '' });
  assert.deepEqual(parsePageRange('4-2', 5), { pages: [2, 3, 4], error: null, badToken: '' });
  assert.equal(parsePageRange('1, abc', 5).error, 'syntax');
  assert.equal(parsePageRange('1,,3', 5).error, 'syntax');
  assert.equal(parsePageRange('0-2', 5).error, 'range');
  assert.equal(parsePageRange('1-8', 5).error, 'range');
  assert.equal(parsePageRange('', 0).error, 'empty');
  assert.equal(formatPageSelectionLabel([1, 2, 3, 5, 7, 8, 9]), '1-3, 5, 7-9');
});

test('sanitizeOutputFilename formats clean target-sized PDF filenames', () => {
  assert.equal(
    sanitizeOutputFilename('My Annual Report (2026).pdf', 1_000_000, 'color'),
    'My-Annual-Report-2026-under-1mb.pdf',
  );
  assert.equal(
    sanitizeOutputFilename('passport scan.pdf', 500_000, 'grayscale'),
    'passport-scan-under-500kb-gray.pdf',
  );
  assert.equal(
    sanitizeOutputFilename('   .pdf', 2_500_000, 'color'),
    'document-under-2p5mb.pdf',
  );
});

test('computeCanvasDimensions preserves aspect ratio and caps oversized pages', () => {
  const normal = computeCanvasDimensions(595.28, 841.89, 144);
  assert.equal(normal.widthPx, 1191);
  assert.equal(normal.heightPx, 1684);

  const huge = computeCanvasDimensions(5000, 3000, 200);
  assert.ok(huge.widthPx <= 4096);
  assert.ok(huge.heightPx <= 4096);
  assert.ok(huge.widthPx * huge.heightPx <= 12_000_000);
  const ratioDiff = Math.abs(huge.widthPx / huge.heightPx - 5000 / 3000);
  assert.ok(ratioDiff < 0.02);
});

test('buildCompressionSummary clamps savingsFraction to [0, 1] when small PDF grows', () => {
  const summary = buildCompressionSummary({
    originalBytes: 50_000,
    targetBytes: 250_000,
    selectedAttempt: {
      attempt: 1,
      dpi: 200,
      quality: 0.88,
      grayscale: false,
      outputBytes: 120_000,
      phase: 'initial',
    },
    rawAttempts: [
      {
        attempt: 1,
        dpi: 200,
        quality: 0.88,
        grayscale: false,
        outputBytes: 120_000,
        phase: 'initial',
      },
    ],
    pageEncodings: [
      { pageNumber: 1, widthPt: 595, heightPt: 842, widthPx: 1654, heightPx: 2339, encodedBytes: 118_000 },
    ],
  });

  assert.equal(summary.withinTarget, true);
  assert.equal(summary.savingsFraction, 0);
  assert.ok(summary.rawSavingsFraction < 0);
});
