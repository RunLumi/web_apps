import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CIRCULARITY_SECTORS,
  DEFAULT_DEADZONE_PERCENT,
  STANDARD_BUTTON_COUNT,
  analyzePollingRate,
  analyzeRestDrift,
  applyAxialDeadzone,
  applyDeadzone,
  applyRadialDeadzone,
  buildDemoStickData,
  buildDiagnosticReport,
  clampAxis,
  clampDeadzonePercent,
  computeCircularityMetrics,
  computeStickOutput,
  createEmptyCircularityState,
  detectControllerSkin,
  getAllButtonLegends,
  getButtonLegend,
  getSectorIndex,
  gradeCircularity,
  gradeDrift,
  recordCircularitySample,
  serializeDiagnosticReport,
  simulateGamepadFrame,
} from '../src/apps/gamepad-stick-drift-tester/gamepad.ts';

test('clampAxis and clampDeadzonePercent enforce strict bounds', () => {
  assert.equal(clampAxis(1.8), 1);
  assert.equal(clampAxis(-2.5), -1);
  assert.equal(clampAxis(Number.NaN), 0);
  assert.equal(clampAxis(-0), 0);
  assert.equal(clampAxis(0.42), 0.42);

  assert.equal(clampDeadzonePercent(-5), 0);
  assert.equal(clampDeadzonePercent(45), 30);
  assert.equal(clampDeadzonePercent(Number.POSITIVE_INFINITY), DEFAULT_DEADZONE_PERCENT);
  assert.equal(clampDeadzonePercent(12.345), 12.35);
});

test('radial deadzone zeros inside circle and rescales smoothly outside', () => {
  // Inside 10% deadzone
  assert.deepEqual(applyRadialDeadzone(0.06, 0.07, 0.1), { x: 0, y: 0 });
  // Exactly on boundary
  assert.deepEqual(applyRadialDeadzone(0.1, 0, 0.1), { x: 0, y: 0 });
  // Halfway from 0.1 to 1.0 along +X
  const half = applyRadialDeadzone(0.55, 0, 0.1);
  assert.equal(half.x, 0.5);
  assert.equal(half.y, 0);
  // Full deflection remains unit length
  const full = applyRadialDeadzone(1, 0, 0.15);
  assert.equal(full.x, 1);
  assert.equal(full.y, 0);
  // Diagonal corner clamped to unit circle length
  const diag = applyRadialDeadzone(1, 1, 0.1);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-4);
});

test('axial deadzone filters X and Y independently', () => {
  // X inside 10% deadzone, Y outside
  const res = applyAxialDeadzone(0.08, 0.55, 0.1);
  assert.equal(res.x, 0);
  assert.equal(res.y, 0.5);

  const neg = applyDeadzone(-0.55, 0.05, 10, 'axial');
  assert.equal(neg.x, -0.5);
  assert.equal(neg.y, 0);
});

test('computeStickOutput applies optional center offset compensation', () => {
  const raw = { x: 0.08, y: -0.06 };
  const offset = { x: 0.08, y: -0.06 };

  const withoutRecenter = computeStickOutput(raw, offset, 5, 'radial', false);
  assert.equal(withoutRecenter.insideDeadzone, false);
  assert.equal(withoutRecenter.rawMagnitude, 0.1);
  assert.ok(withoutRecenter.outputMagnitude > 0);

  const withRecenter = computeStickOutput(raw, offset, 5, 'radial', true);
  assert.equal(withRecenter.insideDeadzone, true);
  assert.deepEqual(withRecenter.output, { x: 0, y: 0 });
});

test('drift grading matches Clean / Mild / Moderate / Severe thresholds', () => {
  assert.equal(gradeDrift(0), 'clean');
  assert.equal(gradeDrift(1.99), 'clean');
  assert.equal(gradeDrift(2), 'mild');
  assert.equal(gradeDrift(5.99), 'mild');
  assert.equal(gradeDrift(6), 'moderate');
  assert.equal(gradeDrift(11.99), 'moderate');
  assert.equal(gradeDrift(12), 'severe');
  assert.equal(gradeDrift(28.4), 'severe');
});

test('analyzeRestDrift calculates exact offset, jitter sigma, and recommended deadzone', () => {
  const empty = analyzeRestDrift([]);
  assert.equal(empty.sampleCount, 0);
  assert.equal(empty.grade, 'clean');
  assert.equal(empty.recommendedDeadzonePercent, 0);

  // Worked example: 4 symmetric samples centered at (0.06, -0.08) -> magnitude 0.10 (10.00%, moderate)
  const samples = [
    { x: 0.07, y: -0.08 },
    { x: 0.05, y: -0.08 },
    { x: 0.06, y: -0.07 },
    { x: 0.06, y: -0.09 },
  ];
  const drift = analyzeRestDrift(samples);
  assert.equal(drift.sampleCount, 4);
  assert.equal(drift.offsetX, 0.06);
  assert.equal(drift.offsetY, -0.08);
  assert.equal(drift.offsetMagnitude, 0.1);
  assert.equal(drift.offsetPercent, 10);
  // Each sample is exactly 0.01 away from (0.06, -0.08)
  assert.equal(drift.jitterSigma, 0.01);
  assert.equal(drift.jitterPercent, 1);
  // Peak excursion is sqrt(0.06^2 + (-0.09)^2) = sqrt(0.0117) ≈ 0.1082 (10.82%)
  assert.equal(drift.peakMagnitude, 0.1082);
  assert.equal(drift.peakPercent, 10.82);
  // ceil(10.82 + 2) = 13%
  assert.equal(drift.recommendedDeadzonePercent, 13);
  assert.equal(drift.grade, 'moderate');
});

test('8-sector polar circularity maps angles and calculates exact RMS and Avg error', () => {
  assert.equal(getSectorIndex(1, 0, 8), 0); // 0° East
  assert.equal(getSectorIndex(0.7, 0.7, 8), 1); // 45° SE
  assert.equal(getSectorIndex(0, 1, 8), 2); // 90° South
  assert.equal(getSectorIndex(-0.7, 0.7, 8), 3); // 135° SW
  assert.equal(getSectorIndex(-1, 0, 8), 4); // 180° West
  assert.equal(getSectorIndex(-0.7, -0.7, 8), 5); // 225° NW
  assert.equal(getSectorIndex(0, -1, 8), 6); // 270° North
  assert.equal(getSectorIndex(0.7, -0.7, 8), 7); // 315° NE

  let state = createEmptyCircularityState(CIRCULARITY_SECTORS);
  // Below min capture radius -> ignored
  state = recordCircularitySample(state, 0.2, 0.1, 0.5);
  assert.equal(computeCircularityMetrics(state).coveredSectors, 0);

  // Sample 4 cardinal sectors with radii: 1.00, 0.90, 1.00, 0.90
  state = recordCircularitySample(state, 1.0, 0);
  state = recordCircularitySample(state, 0, 0.9);
  state = recordCircularitySample(state, -1.0, 0);
  state = recordCircularitySample(state, 0, -0.9);

  // Smaller sample in same sector should increment samples but not lower maxRadius
  state = recordCircularitySample(state, 0.75, 0);

  const metrics = computeCircularityMetrics(state);
  assert.equal(metrics.coveredSectors, 4);
  assert.equal(metrics.coverageFraction, 0.5);
  assert.equal(metrics.avgErrorPercent, 5); // (0 + 10 + 0 + 10) / 4
  // RMS = sqrt((0 + 100 + 0 + 100) / 4) = sqrt(50) = 7.071...
  assert.equal(metrics.rmsErrorPercent, 7.07);
  assert.equal(metrics.maxErrorPercent, 10);
  assert.equal(metrics.minRadius, 0.9);
  assert.equal(metrics.maxRadius, 1);
  assert.equal(metrics.grade, 'excellent');
  assert.equal(metrics.sectors[0].samples, 2);
  assert.equal(metrics.sectors[0].maxRadius, 1);

  assert.equal(gradeCircularity(6), 'excellent');
  assert.equal(gradeCircularity(9), 'acceptable');
  assert.equal(gradeCircularity(13), 'poor');
});

test('polling rate analyzer handles steady 125 Hz, pauses, and empty inputs', () => {
  const empty = analyzePollingRate([]);
  assert.equal(empty.avgHz, 0);
  assert.equal(empty.intervalCount, 0);

  const timestamps = [0, 8, 16, 24, 32, 40];
  const stats = analyzePollingRate(timestamps);
  assert.equal(stats.intervalCount, 5);
  assert.equal(stats.avgIntervalMs, 8);
  assert.equal(stats.avgHz, 125);
  assert.equal(stats.peakHz, 125);
  assert.equal(stats.jitterMs, 0);

  // Large pause (>500ms) is excluded cleanly
  const withPause = analyzePollingRate([0, 8, 16, 1200, 1208]);
  assert.equal(withPause.intervalCount, 3);
  assert.equal(withPause.avgHz, 125);
});

test('controller skin auto-detection and button legends map properly', () => {
  assert.equal(detectControllerSkin('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)'), 'playstation');
  assert.equal(detectControllerSkin('Xbox Wireless Controller (Vendor: 045e)'), 'xbox');
  assert.equal(detectControllerSkin('Pro Controller (Vendor: 057e Product: 2009)'), 'switch');
  assert.equal(detectControllerSkin('Generic USB Joystick'), 'generic');

  assert.equal(getButtonLegend(0, 'xbox').short, 'A');
  assert.equal(getButtonLegend(0, 'playstation').short, '×');
  assert.equal(getButtonLegend(0, 'switch').short, 'B');
  assert.equal(getButtonLegend(0, 'generic').short, 'B0');
  assert.equal(getButtonLegend(20, 'xbox').short, 'B20');

  const all = getAllButtonLegends('playstation', STANDARD_BUTTON_COUNT);
  assert.equal(all.length, STANDARD_BUTTON_COUNT);
  assert.equal(all[6].short, 'L2');
  assert.equal(all[7].short, 'R2');
});

test('demo stick bundles and simulator scenarios produce valid bounded data', () => {
  const leftDemo = buildDemoStickData('left');
  const rightDemo = buildDemoStickData('right');
  const leftDrift = analyzeRestDrift(leftDemo.restSamples);
  const rightDrift = analyzeRestDrift(rightDemo.restSamples);
  const leftCirc = computeCircularityMetrics(leftDemo.circularity);
  const rightCirc = computeCircularityMetrics(rightDemo.circularity);

  assert.equal(leftDrift.grade, 'moderate');
  assert.equal(rightDrift.grade, 'clean');
  assert.equal(leftCirc.coveredSectors, 8);
  assert.equal(rightCirc.coveredSectors, 8);
  assert.ok(leftCirc.avgErrorPercent > rightCirc.avgErrorPercent);

  const scenarios = ['healthy', 'mild_drift', 'severe_drift', 'circularity_sweep'] as const;
  for (const s of scenarios) {
    const f = simulateGamepadFrame(1.25, s);
    assert.ok(f.left.x >= -1 && f.left.x <= 1);
    assert.ok(f.left.y >= -1 && f.left.y <= 1);
    assert.ok(f.right.x >= -1 && f.right.x <= 1);
    assert.ok(f.right.y >= -1 && f.right.y <= 1);
    assert.ok(f.leftTrigger >= 0 && f.leftTrigger <= 1);
    assert.ok(f.rightTrigger >= 0 && f.rightTrigger <= 1);
  }
});

test('diagnostic report builder serializes clean valid JSON', () => {
  const leftDemo = buildDemoStickData('left');
  const rightDemo = buildDemoStickData('right');
  const report = buildDiagnosticReport({
    generatedAtIso: '2026-12-21T04:00:00.000Z',
    source: 'simulator',
    controllerId: 'Simulated Controller',
    skin: 'xbox',
    deadzonePercent: 8,
    deadzoneMode: 'radial',
    recenterOffset: false,
    polling: analyzePollingRate([0, 8, 16, 24]),
    leftRaw: leftDemo.liveRaw,
    leftDrift: analyzeRestDrift(leftDemo.restSamples),
    leftCircularity: computeCircularityMetrics(leftDemo.circularity),
    rightRaw: rightDemo.liveRaw,
    rightDrift: analyzeRestDrift(rightDemo.restSamples),
    rightCircularity: computeCircularityMetrics(rightDemo.circularity),
    leftTrigger: 0.42,
    rightTrigger: 0.85,
    activeButtons: [12, 0, 7],
    vibrationSupported: false,
  });

  assert.equal(report.schemaVersion, '1.0');
  assert.deepEqual(report.activeButtons, [0, 7, 12]);
  const json = serializeDiagnosticReport(report);
  const parsed = JSON.parse(json) as typeof report;
  assert.equal(parsed.settings.deadzonePercent, 8);
  assert.equal(parsed.triggers.left, 0.42);
  assert.equal(parsed.leftStick.circularity.coveredSectors, 8);
});
