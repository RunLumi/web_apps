export type DiagnosticMode = 'grid' | 'multitouch' | 'ghost' | 'trail';

export type PointerKind = 'touch' | 'pen' | 'mouse' | 'unknown';

export type GridPreset = {
  id: '6x10' | '8x12' | '10x16';
  cols: number;
  rows: number;
};

export const GRID_PRESETS: readonly GridPreset[] = [
  { id: '6x10', cols: 6, rows: 10 },
  { id: '8x12', cols: 8, rows: 12 },
  { id: '10x16', cols: 10, rows: 16 },
];

export const DEFAULT_GRID_PRESET_ID: GridPreset['id'] = '6x10';

export const MAX_SIMULTANEOUS_POINTERS = 12;

export const GHOST_DURATION_PRESETS = [10, 30, 60, 0] as const;
export type GhostDurationPreset = (typeof GHOST_DURATION_PRESETS)[number];

export const DEFAULT_GHOST_DRIFT_THRESHOLD_PX = 8;
export const DEFAULT_TRAIL_JUMP_THRESHOLD_PX = 48;
export const MAX_GHOST_EVENTS = 250;
export const MAX_TRAIL_SAMPLES = 2000;

export const POINTER_COLORS: readonly string[] = [
  '#0284c7',
  '#059669',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#db2777',
  '#0d9488',
  '#4f46e5',
  '#ea580c',
  '#65a30d',
  '#0891b2',
  '#be185d',
];

export type Point2D = {
  x: number;
  y: number;
};

export type GridCell = {
  col: number;
  row: number;
  index: number;
};

export type CoverageStats = {
  cols: number;
  rows: number;
  totalCells: number;
  paintedCount: number;
  remainingCount: number;
  coverageFraction: number;
  unvisitedRows: number[];
  unvisitedCols: number[];
  isolatedDeadCells: number;
  largestUnvisitedRun: number;
  hasGapWarning: boolean;
};

export type PointerSnapshot = {
  id: number;
  slot: number;
  x: number;
  y: number;
  pointerType: PointerKind;
  pressure: number;
  radiusX: number;
  radiusY: number;
  timestampMs: number;
};

export type PinchTelemetry = {
  distancePx: number;
  angleDeg: number;
  centroid: Point2D;
  deltaFromBaselinePx: number | null;
  scaleRatio: number | null;
};

export type GhostEventKind = 'phantom-tap' | 'drift' | 'micro-jitter';

export type GhostEvent = {
  id: number;
  timestampMs: number;
  elapsedSec: number;
  pointerId: number;
  pointerType: PointerKind;
  kind: GhostEventKind;
  x: number;
  y: number;
  moveDistancePx: number;
};

export type GhostSeverity = 'clean' | 'jitter' | 'ghost-detected';

export type GhostSummary = {
  severity: GhostSeverity;
  totalEvents: number;
  phantomTaps: number;
  driftEvents: number;
  microJitterEvents: number;
  monitoredSeconds: number;
};

export type TrailSample = {
  x: number;
  y: number;
  timestampMs: number;
  pointerId: number;
  pressure: number;
  strokeId: number;
};

export type TrailStats = {
  sampleCount: number;
  durationMs: number;
  sampleRateHz: number;
  avgGapPx: number;
  maxGapPx: number;
  totalLengthPx: number;
  gapJumps: number;
  smoothnessScore: number;
};

export type HardwareCapabilities = {
  maxTouchPoints: number;
  coarsePointer: boolean;
  finePointer: boolean;
  hoverCapable: boolean;
  viewportWidth: number;
  viewportHeight: number;
  dpr: number;
};

export type OverallVerdict = 'pass' | 'review' | 'issue';

export type DiagnosticReport = {
  tool: 'touch-digitizer-tester';
  version: 1;
  generatedAtIso: string;
  overallVerdict: OverallVerdict;
  capabilities: HardwareCapabilities;
  gridCoverage: {
    presetId: GridPreset['id'];
    cols: number;
    rows: number;
    paintedCount: number;
    totalCells: number;
    coveragePercent: number;
    unvisitedRows: number[];
    unvisitedCols: number[];
    isolatedDeadCells: number;
    hasGapWarning: boolean;
  };
  multiTouch: {
    maxSimultaneousTouches: number;
    seenPointerTypes: PointerKind[];
    lastPinchDistancePx: number | null;
  };
  ghostTouch: GhostSummary;
  trailSmoothness: TrailStats;
};

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function getGridPreset(id: string): GridPreset {
  const match = GRID_PRESETS.find((preset) => preset.id === id);
  return match ?? GRID_PRESETS[0];
}

export function normalizePointerType(raw: string): PointerKind {
  switch (raw.trim().toLowerCase()) {
    case 'touch':
      return 'touch';
    case 'pen':
      return 'pen';
    case 'mouse':
      return 'mouse';
    default:
      return 'unknown';
  }
}

export function getPointerColor(slotIndex: number): string {
  const safe = Math.abs(Math.trunc(Number.isFinite(slotIndex) ? slotIndex : 0));
  return POINTER_COLORS[safe % POINTER_COLORS.length];
}

export function pointToGridCell(
  x: number,
  y: number,
  width: number,
  height: number,
  cols: number,
  rows: number,
): GridCell | null {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    !Number.isInteger(cols) ||
    !Number.isInteger(rows) ||
    cols <= 0 ||
    rows <= 0
  ) {
    return null;
  }

  const clampedX = clampNumber(x, 0, width);
  const clampedY = clampNumber(y, 0, height);

  const rawCol = Math.floor((clampedX / width) * cols);
  const rawRow = Math.floor((clampedY / height) * rows);

  const col = Math.min(cols - 1, Math.max(0, rawCol));
  const row = Math.min(rows - 1, Math.max(0, rawRow));

  return {
    col,
    row,
    index: row * cols + col,
  };
}

/**
 * Integer Bresenham line rasterizer over the digitizer grid so fast finger
 * or stylus swipes paint every intermediate cell without skipping.
 */
export function bresenhamCells(
  from: GridCell,
  to: GridCell,
  cols: number,
  rows: number,
): GridCell[] {
  if (
    !Number.isInteger(cols) ||
    !Number.isInteger(rows) ||
    cols <= 0 ||
    rows <= 0
  ) {
    return [];
  }

  let x0 = Math.min(cols - 1, Math.max(0, Math.trunc(from.col)));
  let y0 = Math.min(rows - 1, Math.max(0, Math.trunc(from.row)));
  const x1 = Math.min(cols - 1, Math.max(0, Math.trunc(to.col)));
  const y1 = Math.min(rows - 1, Math.max(0, Math.trunc(to.row)));

  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;

  const cells: GridCell[] = [];
  const maxSteps = cols * rows + 2;

  for (let step = 0; step < maxSteps; step += 1) {
    cells.push({ col: x0, row: y0, index: y0 * cols + x0 });
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }

  return cells;
}

export function paintGridSegment(
  painted: ReadonlySet<number>,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  width: number,
  height: number,
  cols: number,
  rows: number,
): { painted: Set<number>; added: number; lastCell: GridCell | null } {
  const endCell = pointToGridCell(toX, toY, width, height, cols, rows);
  if (!endCell) {
    return { painted: new Set(painted), added: 0, lastCell: null };
  }
  const startCell = pointToGridCell(fromX, fromY, width, height, cols, rows) ?? endCell;
  const next = new Set(painted);
  const line = bresenhamCells(startCell, endCell, cols, rows);
  let added = 0;
  for (const cell of line) {
    if (!next.has(cell.index)) {
      next.add(cell.index);
      added += 1;
    }
  }
  return { painted: next, added, lastCell: endCell };
}

export function computeCoverageStats(
  painted: ReadonlySet<number>,
  cols: number,
  rows: number,
): CoverageStats {
  const safeCols = Math.max(1, Math.trunc(Number.isFinite(cols) ? cols : 1));
  const safeRows = Math.max(1, Math.trunc(Number.isFinite(rows) ? rows : 1));
  const totalCells = safeCols * safeRows;

  let paintedCount = 0;
  for (const idx of painted) {
    if (Number.isInteger(idx) && idx >= 0 && idx < totalCells) {
      paintedCount += 1;
    }
  }

  const remainingCount = totalCells - paintedCount;
  const coverageFraction = totalCells > 0 ? paintedCount / totalCells : 0;

  const unvisitedRows: number[] = [];
  for (let r = 0; r < safeRows; r += 1) {
    let anyPainted = false;
    for (let c = 0; c < safeCols; c += 1) {
      if (painted.has(r * safeCols + c)) {
        anyPainted = true;
        break;
      }
    }
    if (!anyPainted) unvisitedRows.push(r);
  }

  const unvisitedCols: number[] = [];
  for (let c = 0; c < safeCols; c += 1) {
    let anyPainted = false;
    for (let r = 0; r < safeRows; r += 1) {
      if (painted.has(r * safeCols + c)) {
        anyPainted = true;
        break;
      }
    }
    if (!anyPainted) unvisitedCols.push(c);
  }

  let isolatedDeadCells = 0;
  let largestUnvisitedRun = 0;

  for (let r = 0; r < safeRows; r += 1) {
    let run = 0;
    for (let c = 0; c < safeCols; c += 1) {
      const idx = r * safeCols + c;
      if (!painted.has(idx)) {
        run += 1;
        if (run > largestUnvisitedRun) largestUnvisitedRun = run;

        const up = r > 0 && painted.has((r - 1) * safeCols + c);
        const down = r < safeRows - 1 && painted.has((r + 1) * safeCols + c);
        const left = c > 0 && painted.has(r * safeCols + (c - 1));
        const right = c < safeCols - 1 && painted.has(r * safeCols + (c + 1));
        const neighborCount =
          (up ? 1 : 0) + (down ? 1 : 0) + (left ? 1 : 0) + (right ? 1 : 0);
        if (neighborCount >= 3 || (up && down) || (left && right)) {
          isolatedDeadCells += 1;
        }
      } else {
        run = 0;
      }
    }
  }

  const hasDeadStrip =
    paintedCount >= Math.max(4, Math.ceil(totalCells * 0.25)) &&
    (unvisitedRows.length > 0 || unvisitedCols.length > 0);
  const hasGapWarning = isolatedDeadCells > 0 || hasDeadStrip;

  return {
    cols: safeCols,
    rows: safeRows,
    totalCells,
    paintedCount,
    remainingCount,
    coverageFraction,
    unvisitedRows,
    unvisitedCols,
    isolatedDeadCells,
    largestUnvisitedRun,
    hasGapWarning,
  };
}

export function computeCentroid(points: readonly Point2D[]): Point2D | null {
  if (points.length === 0) return null;
  const xs: number[] = points.map((p) => p.x);
  const ys: number[] = points.map((p) => p.y);
  const sumX = xs.reduce((acc, v) => acc + v, 0);
  const sumY = ys.reduce((acc, v) => acc + v, 0);
  return {
    x: sumX / points.length,
    y: sumY / points.length,
  };
}

export function computePinchTelemetry(
  p1: Point2D,
  p2: Point2D,
  baselineDistancePx: number | null = null,
): PinchTelemetry {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const distancePx = Math.hypot(dx, dy);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const centroid: Point2D = {
    x: (p1.x + p2.x) / 2,
    y: (p1.y + p2.y) / 2,
  };

  const hasBaseline =
    baselineDistancePx !== null &&
    Number.isFinite(baselineDistancePx) &&
    baselineDistancePx > 0;

  return {
    distancePx: Number(distancePx.toFixed(1)),
    angleDeg: Number(angleDeg.toFixed(1)),
    centroid: {
      x: Number(centroid.x.toFixed(1)),
      y: Number(centroid.y.toFixed(1)),
    },
    deltaFromBaselinePx: hasBaseline
      ? Number((distancePx - baselineDistancePx).toFixed(1))
      : null,
    scaleRatio: hasBaseline
      ? Number((distancePx / baselineDistancePx).toFixed(3))
      : null,
  };
}

export function classifyGhostInput(
  phase: 'down' | 'move',
  moveDistancePx: number,
  driftThresholdPx = DEFAULT_GHOST_DRIFT_THRESHOLD_PX,
): GhostEventKind {
  if (phase === 'down') return 'phantom-tap';
  const safeDistance = Number.isFinite(moveDistancePx) ? Math.max(0, moveDistancePx) : 0;
  const safeThreshold = Number.isFinite(driftThresholdPx)
    ? Math.max(1, driftThresholdPx)
    : DEFAULT_GHOST_DRIFT_THRESHOLD_PX;
  return safeDistance >= safeThreshold ? 'drift' : 'micro-jitter';
}

export function summarizeGhostEvents(
  events: readonly GhostEvent[],
  monitoredSeconds: number,
): GhostSummary {
  let phantomTaps = 0;
  let driftEvents = 0;
  let microJitterEvents = 0;

  for (const event of events) {
    if (event.kind === 'phantom-tap') phantomTaps += 1;
    else if (event.kind === 'drift') driftEvents += 1;
    else microJitterEvents += 1;
  }

  let severity: GhostSeverity = 'clean';
  if (phantomTaps > 0 || driftEvents > 0) {
    severity = 'ghost-detected';
  } else if (microJitterEvents > 0) {
    severity = 'jitter';
  }

  return {
    severity,
    totalEvents: events.length,
    phantomTaps,
    driftEvents,
    microJitterEvents,
    monitoredSeconds: Number(Math.max(0, Number.isFinite(monitoredSeconds) ? monitoredSeconds : 0).toFixed(1)),
  };
}

export function computeTrailStats(
  samples: readonly TrailSample[],
  jumpThresholdPx = DEFAULT_TRAIL_JUMP_THRESHOLD_PX,
): TrailStats {
  if (samples.length < 2) {
    return {
      sampleCount: samples.length,
      durationMs: 0,
      sampleRateHz: 0,
      avgGapPx: 0,
      maxGapPx: 0,
      totalLengthPx: 0,
      gapJumps: 0,
      smoothnessScore: samples.length === 1 ? 100 : 0,
    };
  }

  const safeJumpThreshold = Number.isFinite(jumpThresholdPx) && jumpThresholdPx > 0
    ? jumpThresholdPx
    : DEFAULT_TRAIL_JUMP_THRESHOLD_PX;

  const distances: number[] = [];
  const intervalsMs: number[] = [];
  let gapJumps = 0;

  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1];
    const curr = samples[i];
    if (curr.strokeId !== prev.strokeId || curr.pointerId !== prev.pointerId) {
      continue;
    }
    const dt = curr.timestampMs - prev.timestampMs;
    const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    if (Number.isFinite(dist)) {
      distances.push(dist);
      if (dist > safeJumpThreshold) {
        gapJumps += 1;
      }
    }
    if (Number.isFinite(dt) && dt > 0 && dt < 500) {
      intervalsMs.push(dt);
    }
  }

  if (distances.length === 0) {
    return {
      sampleCount: samples.length,
      durationMs: 0,
      sampleRateHz: 0,
      avgGapPx: 0,
      maxGapPx: 0,
      totalLengthPx: 0,
      gapJumps: 0,
      smoothnessScore: 100,
    };
  }

  const totalLengthPx = distances.reduce((acc, d) => acc + d, 0);
  const avgGapPx = totalLengthPx / distances.length;
  const maxGapPx = distances.reduce((acc, d) => Math.max(acc, d), 0);

  const durationMs = intervalsMs.reduce((acc, dt) => acc + dt, 0);
  const sampleRateHz =
    durationMs > 0 && intervalsMs.length > 0
      ? (intervalsMs.length / durationMs) * 1000
      : 0;

  const variance =
    distances.reduce((acc, d) => {
      const diff = d - avgGapPx;
      return acc + diff * diff;
    }, 0) / distances.length;
  const stdDev = Math.sqrt(variance);
  const cv = avgGapPx > 0.001 ? stdDev / avgGapPx : 0;

  const variabilityPenalty = Math.min(55, cv * 28);
  const jumpPenalty = Math.min(45, (gapJumps / distances.length) * 180);
  const smoothnessScore = Math.round(clampNumber(100 - variabilityPenalty - jumpPenalty, 0, 100));

  return {
    sampleCount: samples.length,
    durationMs: Math.round(durationMs),
    sampleRateHz: Number(sampleRateHz.toFixed(1)),
    avgGapPx: Number(avgGapPx.toFixed(1)),
    maxGapPx: Number(maxGapPx.toFixed(1)),
    totalLengthPx: Number(totalLengthPx.toFixed(1)),
    gapJumps,
    smoothnessScore,
  };
}

export function computeOverallVerdict(
  coverage: CoverageStats,
  ghost: GhostSummary,
  trail: TrailStats,
): OverallVerdict {
  if (ghost.severity === 'ghost-detected') return 'issue';
  if (coverage.hasGapWarning || ghost.severity === 'jitter' || (trail.sampleCount >= 10 && trail.smoothnessScore < 65)) {
    return 'review';
  }
  return 'pass';
}

export function buildDiagnosticReport(input: {
  presetId: GridPreset['id'];
  coverage: CoverageStats;
  maxSimultaneousTouches: number;
  seenPointerTypes: readonly PointerKind[];
  lastPinchDistancePx: number | null;
  ghost: GhostSummary;
  trail: TrailStats;
  capabilities: HardwareCapabilities;
  generatedAtIso?: string;
}): DiagnosticReport {
  const uniquePointerTypes: PointerKind[] = [...new Set(input.seenPointerTypes)];
  const overallVerdict = computeOverallVerdict(input.coverage, input.ghost, input.trail);

  return {
    tool: 'touch-digitizer-tester',
    version: 1,
    generatedAtIso: input.generatedAtIso ?? new Date().toISOString(),
    overallVerdict,
    capabilities: { ...input.capabilities },
    gridCoverage: {
      presetId: input.presetId,
      cols: input.coverage.cols,
      rows: input.coverage.rows,
      paintedCount: input.coverage.paintedCount,
      totalCells: input.coverage.totalCells,
      coveragePercent: Number((input.coverage.coverageFraction * 100).toFixed(1)),
      unvisitedRows: [...input.coverage.unvisitedRows],
      unvisitedCols: [...input.coverage.unvisitedCols],
      isolatedDeadCells: input.coverage.isolatedDeadCells,
      hasGapWarning: input.coverage.hasGapWarning,
    },
    multiTouch: {
      maxSimultaneousTouches: Math.max(0, Math.trunc(input.maxSimultaneousTouches)),
      seenPointerTypes: uniquePointerTypes,
      lastPinchDistancePx:
        input.lastPinchDistancePx !== null && Number.isFinite(input.lastPinchDistancePx)
          ? Number(input.lastPinchDistancePx.toFixed(1))
          : null,
    },
    ghostTouch: { ...input.ghost },
    trailSmoothness: { ...input.trail },
  };
}

export function serializeDiagnosticReport(report: DiagnosticReport): string {
  return JSON.stringify(report, null, 2);
}
