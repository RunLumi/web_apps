import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_GRID_PRESET_ID,
  GRID_PRESETS,
  buildDiagnosticReport,
  bresenhamCells,
  clampNumber,
  classifyGhostInput,
  computeCentroid,
  computeCoverageStats,
  computeOverallVerdict,
  computePinchTelemetry,
  computeTrailStats,
  getGridPreset,
  getPointerColor,
  normalizePointerType,
  paintGridSegment,
  pointToGridCell,
  serializeDiagnosticReport,
  summarizeGhostEvents,
  type GhostEvent,
  type TrailSample,
} from '../src/apps/touch-digitizer-tester/digitizer.ts';

test('getGridPreset returns known presets and falls back safely', () => {
  assert.equal(DEFAULT_GRID_PRESET_ID, '6x10');
  assert.equal(GRID_PRESETS.length, 3);
  assert.deepEqual(getGridPreset('8x12'), { id: '8x12', cols: 8, rows: 12 });
  assert.deepEqual(getGridPreset('10x16'), { id: '10x16', cols: 10, rows: 16 });
  assert.deepEqual(getGridPreset('unknown'), { id: '6x10', cols: 6, rows: 10 });
});

test('normalizePointerType and getPointerColor handle unexpected inputs', () => {
  assert.equal(normalizePointerType('TOUCH'), 'touch');
  assert.equal(normalizePointerType(' pen '), 'pen');
  assert.equal(normalizePointerType('mouse'), 'mouse');
  assert.equal(normalizePointerType('stylus'), 'unknown');
  assert.equal(getPointerColor(0), '#0284c7');
  assert.equal(getPointerColor(12), '#0284c7');
  assert.equal(getPointerColor(-1), getPointerColor(1));
  assert.equal(getPointerColor(Number.NaN), '#0284c7');
});

test('pointToGridCell maps coordinates accurately including edges and invalid dimensions', () => {
  assert.deepEqual(pointToGridCell(0, 0, 300, 500, 6, 10), { col: 0, row: 0, index: 0 });
  assert.deepEqual(pointToGridCell(300, 500, 300, 500, 6, 10), { col: 5, row: 9, index: 59 });
  assert.deepEqual(pointToGridCell(125, 225, 300, 500, 6, 10), { col: 2, row: 4, index: 26 });
  assert.deepEqual(pointToGridCell(-20, -10, 300, 500, 6, 10), { col: 0, row: 0, index: 0 });
  assert.equal(pointToGridCell(50, 50, 0, 500, 6, 10), null);
  assert.equal(pointToGridCell(Number.NaN, 50, 300, 500, 6, 10), null);
  assert.equal(pointToGridCell(50, 50, 300, 500, 0, 10), null);
});

test('bresenhamCells interpolates diagonal and horizontal swipes without gaps', () => {
  const diag = bresenhamCells(
    { col: 0, row: 0, index: 0 },
    { col: 5, row: 9, index: 59 },
    6,
    10,
  );
  assert.equal(diag[0].index, 0);
  assert.equal(diag.at(-1)?.index, 59);
  assert.equal(diag.length, 10);
  // Every consecutive step moves at most 1 cell in col and row
  for (let i = 1; i < diag.length; i += 1) {
    assert.ok(Math.abs(diag[i].col - diag[i - 1].col) <= 1);
    assert.ok(Math.abs(diag[i].row - diag[i - 1].row) <= 1);
  }

  const invalid = bresenhamCells({ col: 0, row: 0, index: 0 }, { col: 1, row: 1, index: 1 }, -1, 5);
  assert.deepEqual(invalid, []);
});

test('paintGridSegment paints intermediate cells across fast drags', () => {
  const empty = new Set<number>();
  const result = paintGridSegment(empty, 10, 25, 290, 25, 300, 500, 6, 10);
  assert.equal(result.added, 6);
  assert.deepEqual([...result.painted].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(result.lastCell, { col: 5, row: 0, index: 5 });

  // Painting over same line adds zero new cells
  const repeat = paintGridSegment(result.painted, 10, 25, 290, 25, 300, 500, 6, 10);
  assert.equal(repeat.added, 0);
});

test('computeCoverageStats detects full coverage, dead strips, and isolated dead cells', () => {
  // Worked example: 6x10 grid with 59 of 60 painted (cell index 14 left unvisited: col 2, row 2)
  const almostFull = new Set<number>();
  for (let i = 0; i < 60; i += 1) {
    if (i !== 14) almostFull.add(i);
  }
  const stats = computeCoverageStats(almostFull, 6, 10);
  assert.equal(stats.totalCells, 60);
  assert.equal(stats.paintedCount, 59);
  assert.equal(stats.remainingCount, 1);
  assert.ok(Math.abs(stats.coverageFraction - 59 / 60) < 1e-9);
  assert.equal(stats.isolatedDeadCells, 1);
  assert.equal(stats.hasGapWarning, true);
  assert.deepEqual(stats.unvisitedRows, []);
  assert.deepEqual(stats.unvisitedCols, []);

  // Full dead column strip (col 3 unvisited, all others painted)
  const missingCol = new Set<number>();
  for (let r = 0; r < 10; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      if (c !== 3) missingCol.add(r * 6 + c);
    }
  }
  const colStats = computeCoverageStats(missingCol, 6, 10);
  assert.deepEqual(colStats.unvisitedCols, [3]);
  assert.equal(colStats.hasGapWarning, true);
  assert.equal(colStats.paintedCount, 50);

  // Full 100% painted has zero warnings
  const full = new Set<number>(Array.from({ length: 60 }, (_, i) => i));
  const fullStats = computeCoverageStats(full, 6, 10);
  assert.equal(fullStats.coverageFraction, 1);
  assert.equal(fullStats.remainingCount, 0);
  assert.equal(fullStats.hasGapWarning, false);
});

test('computeCentroid and computePinchTelemetry calculate exact geometry', () => {
  assert.equal(computeCentroid([]), null);
  assert.deepEqual(computeCentroid([{ x: 100, y: 200 }, { x: 220, y: 290 }]), { x: 160, y: 245 });

  // Classic 3-4-5 right triangle: dx=120, dy=90 -> distance = 150 px
  const pinch = computePinchTelemetry({ x: 100, y: 200 }, { x: 220, y: 290 }, 100);
  assert.equal(pinch.distancePx, 150);
  assert.deepEqual(pinch.centroid, { x: 160, y: 245 });
  assert.equal(pinch.deltaFromBaselinePx, 50);
  assert.equal(pinch.scaleRatio, 1.5);
  assert.ok(Math.abs(pinch.angleDeg - 36.9) < 0.1);
});

test('ghost-touch classification and summary severities work accurately', () => {
  assert.equal(classifyGhostInput('down', 0), 'phantom-tap');
  assert.equal(classifyGhostInput('move', 3.5, 8), 'micro-jitter');
  assert.equal(classifyGhostInput('move', 8, 8), 'drift');
  assert.equal(classifyGhostInput('move', 25, 8), 'drift');

  const clean = summarizeGhostEvents([], 30);
  assert.equal(clean.severity, 'clean');
  assert.equal(clean.totalEvents, 0);

  const jitterEvents: GhostEvent[] = [
    {
      id: 1,
      timestampMs: 1000,
      elapsedSec: 1.2,
      pointerId: 1,
      pointerType: 'touch',
      kind: 'micro-jitter',
      x: 50,
      y: 80,
      moveDistancePx: 2.1,
    },
  ];
  assert.equal(summarizeGhostEvents(jitterEvents, 10).severity, 'jitter');

  const ghostEvents: GhostEvent[] = [
    ...jitterEvents,
    {
      id: 2,
      timestampMs: 2500,
      elapsedSec: 2.7,
      pointerId: 2,
      pointerType: 'touch',
      kind: 'phantom-tap',
      x: 120,
      y: 220,
      moveDistancePx: 0,
    },
  ];
  const ghostSummary = summarizeGhostEvents(ghostEvents, 10);
  assert.equal(ghostSummary.severity, 'ghost-detected');
  assert.equal(ghostSummary.phantomTaps, 1);
  assert.equal(ghostSummary.microJitterEvents, 1);
});

test('computeTrailStats computes exact sample rate Hz, gaps, and jump penalties', () => {
  assert.equal(computeTrailStats([]).sampleRateHz, 0);
  assert.equal(computeTrailStats([{ x: 0, y: 0, timestampMs: 0, pointerId: 1, pressure: 0.5, strokeId: 1 }]).sampleCount, 1);

  // Uniform 120 Hz stream: 1000/120 = 8.333... ms intervals, 10 px per step
  const stepMs = 1000 / 120;
  const smoothSamples: TrailSample[] = Array.from({ length: 13 }, (_, i) => ({
    x: i * 10,
    y: 50,
    timestampMs: i * stepMs,
    pointerId: 1,
    pressure: 0.5,
    strokeId: 1,
  }));
  const smooth = computeTrailStats(smoothSamples);
  assert.equal(smooth.sampleCount, 13);
  assert.equal(smooth.avgGapPx, 10);
  assert.equal(smooth.maxGapPx, 10);
  assert.equal(smooth.totalLengthPx, 120);
  assert.equal(smooth.gapJumps, 0);
  assert.equal(smooth.sampleRateHz, 120);
  assert.equal(smooth.smoothnessScore, 100);

  // Jump sample breaks smoothness
  const jumpySamples: TrailSample[] = [
    ...smoothSamples,
    { x: 260, y: 50, timestampMs: 13 * stepMs, pointerId: 1, pressure: 0.5, strokeId: 1 },
  ];
  const jumpy = computeTrailStats(jumpySamples, 48);
  assert.equal(jumpy.gapJumps, 1);
  assert.equal(jumpy.maxGapPx, 140);
  assert.ok(jumpy.smoothnessScore < smooth.smoothnessScore);
});

test('computeOverallVerdict and buildDiagnosticReport serialize clean JSON', () => {
  const full = new Set<number>(Array.from({ length: 60 }, (_, i) => i));
  const coverage = computeCoverageStats(full, 6, 10);
  const ghost = summarizeGhostEvents([], 30);
  const trail = computeTrailStats([]);
  assert.equal(computeOverallVerdict(coverage, ghost, trail), 'pass');

  const report = buildDiagnosticReport({
    presetId: '6x10',
    coverage,
    maxSimultaneousTouches: 5,
    seenPointerTypes: ['touch', 'touch', 'mouse'],
    lastPinchDistancePx: 150,
    ghost,
    trail,
    capabilities: {
      maxTouchPoints: 10,
      coarsePointer: true,
      finePointer: false,
      hoverCapable: false,
      viewportWidth: 390,
      viewportHeight: 844,
      dpr: 3,
    },
    generatedAtIso: '2026-12-21T08:00:00.000Z',
  });

  assert.equal(report.overallVerdict, 'pass');
  assert.deepEqual(report.multiTouch.seenPointerTypes, ['touch', 'mouse']);
  assert.equal(report.gridCoverage.coveragePercent, 100);

  const json = serializeDiagnosticReport(report);
  const parsed = JSON.parse(json) as { tool: string; version: number; gridCoverage: { totalCells: number } };
  assert.equal(parsed.tool, 'touch-digitizer-tester');
  assert.equal(parsed.version, 1);
  assert.equal(parsed.gridCoverage.totalCells, 60);
});

test('clampNumber handles NaN and out-of-range values', () => {
  assert.equal(clampNumber(5, 0, 10), 5);
  assert.equal(clampNumber(-3, 0, 10), 0);
  assert.equal(clampNumber(42, 0, 10), 10);
  assert.equal(clampNumber(Number.NaN, 2, 10), 2);
});
