export type ControllerSkin = 'xbox' | 'playstation' | 'switch' | 'generic';
export type StickSide = 'left' | 'right';
export type DeadzoneMode = 'radial' | 'axial';
export type DriftGrade = 'clean' | 'mild' | 'moderate' | 'severe';
export type CircularityGrade = 'excellent' | 'acceptable' | 'poor';
export type SimulatorScenario = 'healthy' | 'mild_drift' | 'severe_drift' | 'circularity_sweep';
export type TelemetrySource = 'hardware' | 'simulator';

export type Vec2 = {
  x: number;
  y: number;
};

export type CircularitySectorState = {
  sector: number;
  angleDeg: number;
  maxRadius: number;
  samples: number;
  peakX: number;
  peakY: number;
};

export type CircularityState = {
  sectorCount: number;
  sectors: CircularitySectorState[];
};

export type CircularitySectorMetric = {
  sector: number;
  angleDeg: number;
  maxRadius: number;
  errorPercent: number;
  absErrorPercent: number;
  samples: number;
  peakX: number;
  peakY: number;
  grade: CircularityGrade | 'empty';
};

export type CircularityMetrics = {
  sectorCount: number;
  coveredSectors: number;
  coverageFraction: number;
  avgErrorPercent: number;
  rmsErrorPercent: number;
  maxErrorPercent: number;
  minRadius: number;
  maxRadius: number;
  grade: CircularityGrade | 'empty';
  sectors: CircularitySectorMetric[];
};

export type DriftAnalysis = {
  sampleCount: number;
  offsetX: number;
  offsetY: number;
  offsetMagnitude: number;
  offsetPercent: number;
  jitterSigma: number;
  jitterPercent: number;
  peakMagnitude: number;
  peakPercent: number;
  recommendedDeadzonePercent: number;
  grade: DriftGrade;
};

export type PollingStats = {
  sampleCount: number;
  intervalCount: number;
  avgIntervalMs: number;
  minIntervalMs: number;
  maxIntervalMs: number;
  avgHz: number;
  peakHz: number;
  jitterMs: number;
};

export type ButtonGroup =
  | 'face'
  | 'shoulder'
  | 'trigger'
  | 'system'
  | 'stick'
  | 'dpad'
  | 'extra';

export type ButtonLegend = {
  index: number;
  short: string;
  group: ButtonGroup;
};

export type StickOutput = {
  raw: Vec2;
  corrected: Vec2;
  output: Vec2;
  rawMagnitude: number;
  outputMagnitude: number;
  insideDeadzone: boolean;
};

export type DemoStickBundle = {
  side: StickSide;
  restSamples: Vec2[];
  circularity: CircularityState;
  trail: Vec2[];
  liveRaw: Vec2;
};

export type SimulatedFrame = {
  left: Vec2;
  right: Vec2;
  leftTrigger: number;
  rightTrigger: number;
  pressedButtons: number[];
};

export type DiagnosticStickReport = {
  lastRaw: Vec2;
  drift: DriftAnalysis;
  circularity: {
    coveredSectors: number;
    sectorCount: number;
    avgErrorPercent: number;
    rmsErrorPercent: number;
    maxErrorPercent: number;
    grade: CircularityGrade | 'empty';
    sectors: CircularitySectorMetric[];
  };
};

export type DiagnosticReportInput = {
  generatedAtIso: string;
  source: TelemetrySource;
  controllerId: string;
  skin: ControllerSkin;
  deadzonePercent: number;
  deadzoneMode: DeadzoneMode;
  recenterOffset: boolean;
  polling: PollingStats;
  leftRaw: Vec2;
  leftDrift: DriftAnalysis;
  leftCircularity: CircularityMetrics;
  rightRaw: Vec2;
  rightDrift: DriftAnalysis;
  rightCircularity: CircularityMetrics;
  leftTrigger: number;
  rightTrigger: number;
  activeButtons: number[];
  vibrationSupported: boolean;
};

export type DiagnosticReport = {
  schemaVersion: '1.0';
  generatedAtIso: string;
  source: TelemetrySource;
  controllerId: string;
  skin: ControllerSkin;
  settings: {
    deadzonePercent: number;
    deadzoneMode: DeadzoneMode;
    recenterOffset: boolean;
  };
  polling: PollingStats;
  leftStick: DiagnosticStickReport;
  rightStick: DiagnosticStickReport;
  triggers: {
    left: number;
    right: number;
  };
  activeButtons: number[];
  vibrationSupported: boolean;
};

export const CIRCULARITY_SECTORS = 8;
export const MIN_DEADZONE_PERCENT = 0;
export const MAX_DEADZONE_PERCENT = 30;
export const DEFAULT_DEADZONE_PERCENT = 8;
export const STANDARD_BUTTON_COUNT = 17;
export const MAX_REST_SAMPLES = 300;
export const MAX_POLL_TIMESTAMPS = 120;
export const MAX_TRAIL_POINTS = 180;
export const DEFAULT_MIN_CAPTURE_RADIUS = 0.5;

const SECTOR_ANGLE_STEP = 360 / CIRCULARITY_SECTORS;

export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function clampAxis(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value > 1) return 1;
  if (value < -1) return -1;
  return value === 0 ? 0 : value;
}

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value > 1) return 1;
  if (value < 0) return 0;
  return value;
}

export function clampDeadzonePercent(percent: number): number {
  if (!Number.isFinite(percent)) return DEFAULT_DEADZONE_PERCENT;
  if (percent < MIN_DEADZONE_PERCENT) return MIN_DEADZONE_PERCENT;
  if (percent > MAX_DEADZONE_PERCENT) return MAX_DEADZONE_PERCENT;
  return roundTo(percent, 2);
}

export function vectorMagnitude(x: number, y: number): number {
  const cx = clampAxis(x);
  const cy = clampAxis(y);
  return Math.hypot(cx, cy);
}

export function applyRadialDeadzone(x: number, y: number, deadzoneFraction: number): Vec2 {
  const cx = clampAxis(x);
  const cy = clampAxis(y);
  const dz = Number.isFinite(deadzoneFraction)
    ? Math.min(0.95, Math.max(0, deadzoneFraction))
    : 0;

  const mag = Math.hypot(cx, cy);
  if (mag === 0 || mag <= dz) {
    return { x: 0, y: 0 };
  }

  const scaled = Math.min(1, (mag - dz) / (1 - dz));
  const nx = cx / mag;
  const ny = cy / mag;
  return {
    x: roundTo(nx * scaled, 5),
    y: roundTo(ny * scaled, 5),
  };
}

function applySingleAxisDeadzone(value: number, deadzoneFraction: number): number {
  const v = clampAxis(value);
  const absV = Math.abs(v);
  if (absV <= deadzoneFraction) return 0;
  const scaled = Math.min(1, (absV - deadzoneFraction) / (1 - deadzoneFraction));
  return roundTo(Math.sign(v) * scaled, 5);
}

export function applyAxialDeadzone(x: number, y: number, deadzoneFraction: number): Vec2 {
  const dz = Number.isFinite(deadzoneFraction)
    ? Math.min(0.95, Math.max(0, deadzoneFraction))
    : 0;
  return {
    x: applySingleAxisDeadzone(x, dz),
    y: applySingleAxisDeadzone(y, dz),
  };
}

export function applyDeadzone(
  x: number,
  y: number,
  deadzonePercent: number,
  mode: DeadzoneMode,
): Vec2 {
  const fraction = clampDeadzonePercent(deadzonePercent) / 100;
  return mode === 'radial'
    ? applyRadialDeadzone(x, y, fraction)
    : applyAxialDeadzone(x, y, fraction);
}

export function computeStickOutput(
  raw: Vec2,
  centerOffset: Vec2,
  deadzonePercent: number,
  mode: DeadzoneMode,
  recenter: boolean,
): StickOutput {
  const clampedRaw: Vec2 = { x: clampAxis(raw.x), y: clampAxis(raw.y) };
  const corrected: Vec2 = recenter
    ? {
        x: clampAxis(clampedRaw.x - clampAxis(centerOffset.x)),
        y: clampAxis(clampedRaw.y - clampAxis(centerOffset.y)),
      }
    : clampedRaw;
  const output = applyDeadzone(corrected.x, corrected.y, deadzonePercent, mode);
  const rawMagnitude = Math.hypot(clampedRaw.x, clampedRaw.y);
  const outputMagnitude = Math.hypot(output.x, output.y);
  return {
    raw: clampedRaw,
    corrected,
    output,
    rawMagnitude: roundTo(rawMagnitude, 5),
    outputMagnitude: roundTo(outputMagnitude, 5),
    insideDeadzone: outputMagnitude === 0,
  };
}

export function gradeDrift(offsetPercent: number): DriftGrade {
  if (!Number.isFinite(offsetPercent) || offsetPercent < 2) return 'clean';
  if (offsetPercent < 6) return 'mild';
  if (offsetPercent < 12) return 'moderate';
  return 'severe';
}

export function gradeCircularity(avgErrorPercent: number): CircularityGrade {
  if (!Number.isFinite(avgErrorPercent) || avgErrorPercent <= 6) return 'excellent';
  if (avgErrorPercent <= 12) return 'acceptable';
  return 'poor';
}

export function analyzeRestDrift(samples: readonly Vec2[]): DriftAnalysis {
  if (samples.length === 0) {
    return {
      sampleCount: 0,
      offsetX: 0,
      offsetY: 0,
      offsetMagnitude: 0,
      offsetPercent: 0,
      jitterSigma: 0,
      jitterPercent: 0,
      peakMagnitude: 0,
      peakPercent: 0,
      recommendedDeadzonePercent: 0,
      grade: 'clean',
    };
  }

  let sumX = 0;
  let sumY = 0;
  let peakMag = 0;
  const clamped: Vec2[] = [];

  for (let i = 0; i < samples.length; i += 1) {
    const sx = clampAxis(samples[i].x);
    const sy = clampAxis(samples[i].y);
    clamped.push({ x: sx, y: sy });
    sumX += sx;
    sumY += sy;
    const m = Math.hypot(sx, sy);
    if (m > peakMag) peakMag = m;
  }

  const n = clamped.length;
  const offsetX = sumX / n;
  const offsetY = sumY / n;
  const offsetMagnitude = Math.hypot(offsetX, offsetY);

  let sumSqDist = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = clamped[i].x - offsetX;
    const dy = clamped[i].y - offsetY;
    sumSqDist += dx * dx + dy * dy;
  }
  const jitterSigma = Math.sqrt(sumSqDist / n);

  const offsetPercent = offsetMagnitude * 100;
  const jitterPercent = jitterSigma * 100;
  const peakPercent = peakMag * 100;
  const recommended =
    peakPercent <= 0
      ? 0
      : Math.min(MAX_DEADZONE_PERCENT, Math.max(0, Math.ceil(peakPercent + 2)));

  return {
    sampleCount: n,
    offsetX: roundTo(offsetX, 4),
    offsetY: roundTo(offsetY, 4),
    offsetMagnitude: roundTo(offsetMagnitude, 4),
    offsetPercent: roundTo(offsetPercent, 2),
    jitterSigma: roundTo(jitterSigma, 4),
    jitterPercent: roundTo(jitterPercent, 2),
    peakMagnitude: roundTo(peakMag, 4),
    peakPercent: roundTo(peakPercent, 2),
    recommendedDeadzonePercent: recommended,
    grade: gradeDrift(offsetPercent),
  };
}

export function getSectorIndex(
  x: number,
  y: number,
  sectorCount: number = CIRCULARITY_SECTORS,
): number {
  const safeCount = Math.max(4, Math.floor(sectorCount));
  const twoPi = Math.PI * 2;
  let angle = Math.atan2(y, x);
  if (angle < 0) angle += twoPi;
  const shifted = (angle + Math.PI / safeCount) % twoPi;
  return Math.floor((shifted / twoPi) * safeCount) % safeCount;
}

export function createEmptyCircularityState(
  sectorCount: number = CIRCULARITY_SECTORS,
): CircularityState {
  const safeCount = Math.max(4, Math.floor(sectorCount));
  const step = 360 / safeCount;
  const sectors: CircularitySectorState[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    sectors.push({
      sector: i,
      angleDeg: roundTo(i * step, 1),
      maxRadius: 0,
      samples: 0,
      peakX: 0,
      peakY: 0,
    });
  }
  return { sectorCount: safeCount, sectors };
}

export function recordCircularitySample(
  state: CircularityState,
  x: number,
  y: number,
  minCaptureRadius: number = DEFAULT_MIN_CAPTURE_RADIUS,
): CircularityState {
  const cx = clampAxis(x);
  const cy = clampAxis(y);
  const radius = Math.hypot(cx, cy);
  if (!Number.isFinite(radius) || radius < minCaptureRadius) {
    return state;
  }

  const idx = getSectorIndex(cx, cy, state.sectorCount);
  const current = state.sectors[idx];
  const nextSectors = state.sectors.slice();
  if (radius >= current.maxRadius) {
    nextSectors[idx] = {
      ...current,
      maxRadius: roundTo(radius, 4),
      samples: current.samples + 1,
      peakX: roundTo(cx, 4),
      peakY: roundTo(cy, 4),
    };
  } else {
    nextSectors[idx] = {
      ...current,
      samples: current.samples + 1,
    };
  }

  return {
    sectorCount: state.sectorCount,
    sectors: nextSectors,
  };
}

export function computeCircularityMetrics(state: CircularityState): CircularityMetrics {
  let covered = 0;
  let sumAbsErr = 0;
  let sumSqErr = 0;
  let maxErr = 0;
  let minRadius = Infinity;
  let maxRadius = 0;

  const sectors: CircularitySectorMetric[] = state.sectors.map((s) => {
    if (s.samples <= 0) {
      return {
        sector: s.sector,
        angleDeg: s.angleDeg,
        maxRadius: 0,
        errorPercent: 0,
        absErrorPercent: 0,
        samples: 0,
        peakX: 0,
        peakY: 0,
        grade: 'empty',
      };
    }

    const signedErr = (s.maxRadius - 1) * 100;
    const absErr = Math.abs(signedErr);
    covered += 1;
    sumAbsErr += absErr;
    sumSqErr += signedErr * signedErr;
    if (absErr > maxErr) maxErr = absErr;
    if (s.maxRadius < minRadius) minRadius = s.maxRadius;
    if (s.maxRadius > maxRadius) maxRadius = s.maxRadius;

    return {
      sector: s.sector,
      angleDeg: s.angleDeg,
      maxRadius: roundTo(s.maxRadius, 4),
      errorPercent: roundTo(signedErr, 2),
      absErrorPercent: roundTo(absErr, 2),
      samples: s.samples,
      peakX: roundTo(s.peakX, 4),
      peakY: roundTo(s.peakY, 4),
      grade: gradeCircularity(absErr),
    };
  });

  if (covered === 0) {
    return {
      sectorCount: state.sectorCount,
      coveredSectors: 0,
      coverageFraction: 0,
      avgErrorPercent: 0,
      rmsErrorPercent: 0,
      maxErrorPercent: 0,
      minRadius: 0,
      maxRadius: 0,
      grade: 'empty',
      sectors,
    };
  }

  const avgErrorPercent = sumAbsErr / covered;
  const rmsErrorPercent = Math.sqrt(sumSqErr / covered);

  return {
    sectorCount: state.sectorCount,
    coveredSectors: covered,
    coverageFraction: roundTo(covered / state.sectorCount, 4),
    avgErrorPercent: roundTo(avgErrorPercent, 2),
    rmsErrorPercent: roundTo(rmsErrorPercent, 2),
    maxErrorPercent: roundTo(maxErr, 2),
    minRadius: roundTo(minRadius, 4),
    maxRadius: roundTo(maxRadius, 4),
    grade: gradeCircularity(avgErrorPercent),
    sectors,
  };
}

export function analyzePollingRate(timestampsMs: readonly number[]): PollingStats {
  const validIntervals: number[] = [];

  for (let i = 1; i < timestampsMs.length; i += 1) {
    const prev = timestampsMs[i - 1];
    const curr = timestampsMs[i];
    if (!Number.isFinite(prev) || !Number.isFinite(curr)) continue;
    const dt = curr - prev;
    if (dt > 0 && dt <= 500) {
      validIntervals.push(dt);
    }
  }

  if (validIntervals.length === 0) {
    return {
      sampleCount: timestampsMs.length,
      intervalCount: 0,
      avgIntervalMs: 0,
      minIntervalMs: 0,
      maxIntervalMs: 0,
      avgHz: 0,
      peakHz: 0,
      jitterMs: 0,
    };
  }

  let sum = 0;
  let minDt = Infinity;
  let maxDt = 0;
  for (let i = 0; i < validIntervals.length; i += 1) {
    const dt = validIntervals[i];
    sum += dt;
    if (dt < minDt) minDt = dt;
    if (dt > maxDt) maxDt = dt;
  }

  const avgIntervalMs = sum / validIntervals.length;
  let sumSq = 0;
  for (let i = 0; i < validIntervals.length; i += 1) {
    const diff = validIntervals[i] - avgIntervalMs;
    sumSq += diff * diff;
  }
  const jitterMs = Math.sqrt(sumSq / validIntervals.length);
  const avgHz = avgIntervalMs > 0 ? 1000 / avgIntervalMs : 0;
  const peakHz = minDt > 0 ? 1000 / minDt : 0;

  return {
    sampleCount: timestampsMs.length,
    intervalCount: validIntervals.length,
    avgIntervalMs: roundTo(avgIntervalMs, 2),
    minIntervalMs: roundTo(minDt, 2),
    maxIntervalMs: roundTo(maxDt, 2),
    avgHz: roundTo(avgHz, 1),
    peakHz: roundTo(peakHz, 1),
    jitterMs: roundTo(jitterMs, 2),
  };
}

export function detectControllerSkin(controllerId: string): ControllerSkin {
  const id = controllerId.toLowerCase();
  if (
    id.includes('xbox') ||
    id.includes('xinput') ||
    id.includes('microsoft') ||
    id.includes('045e') ||
    id.includes('elite')
  ) {
    return 'xbox';
  }
  if (
    id.includes('nintendo') ||
    id.includes('switch') ||
    id.includes('joy-con') ||
    id.includes('pro controller') ||
    id.includes('057e')
  ) {
    return 'switch';
  }
  if (
    id.includes('dualsense') ||
    id.includes('dualshock') ||
    id.includes('sony') ||
    id.includes('054c') ||
    id.includes('wireless controller') ||
    id.includes('ps5') ||
    id.includes('ps4')
  ) {
    return 'playstation';
  }
  return 'generic';
}

const BUTTON_GROUPS: readonly ButtonGroup[] = [
  'face',
  'face',
  'face',
  'face',
  'shoulder',
  'shoulder',
  'trigger',
  'trigger',
  'system',
  'system',
  'stick',
  'stick',
  'dpad',
  'dpad',
  'dpad',
  'dpad',
  'system',
  'extra',
];

const SKIN_LABELS: Record<ControllerSkin, readonly string[]> = {
  xbox: [
    'A',
    'B',
    'X',
    'Y',
    'LB',
    'RB',
    'LT',
    'RT',
    'View',
    'Menu',
    'L3',
    'R3',
    'D-Up',
    'D-Dn',
    'D-Lt',
    'D-Rt',
    'Xbox',
    'Share',
  ],
  playstation: [
    '×',
    '○',
    '□',
    '△',
    'L1',
    'R1',
    'L2',
    'R2',
    'Create',
    'Opts',
    'L3',
    'R3',
    'D-Up',
    'D-Dn',
    'D-Lt',
    'D-Rt',
    'PS',
    'Pad',
  ],
  switch: [
    'B',
    'A',
    'Y',
    'X',
    'L',
    'R',
    'ZL',
    'ZR',
    '−',
    '+',
    'L3',
    'R3',
    'D-Up',
    'D-Dn',
    'D-Lt',
    'D-Rt',
    'Home',
    'Cap',
  ],
  generic: [
    'B0',
    'B1',
    'B2',
    'B3',
    'B4',
    'B5',
    'B6',
    'B7',
    'B8',
    'B9',
    'B10',
    'B11',
    'B12',
    'B13',
    'B14',
    'B15',
    'B16',
    'B17',
  ],
};

export function getButtonLegend(index: number, skin: ControllerSkin): ButtonLegend {
  const safeIndex = Math.max(0, Math.floor(index));
  const labels = SKIN_LABELS[skin];
  const short = safeIndex < labels.length ? labels[safeIndex] : `B${safeIndex}`;
  const group = safeIndex < BUTTON_GROUPS.length ? BUTTON_GROUPS[safeIndex] : 'extra';
  return { index: safeIndex, short, group };
}

export function getAllButtonLegends(
  skin: ControllerSkin,
  count: number = STANDARD_BUTTON_COUNT,
): ButtonLegend[] {
  const safeCount = Math.max(1, Math.min(32, Math.floor(count)));
  const out: ButtonLegend[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    out.push(getButtonLegend(i, skin));
  }
  return out;
}

export function buildDemoStickData(side: StickSide): DemoStickBundle {
  const isLeft = side === 'left';
  const baseOffset: Vec2 = isLeft ? { x: 0.072, y: -0.048 } : { x: -0.008, y: 0.006 };
  const jitterAmp = isLeft ? 0.011 : 0.004;

  const restSamples: Vec2[] = [];
  for (let i = 0; i < 24; i += 1) {
    const theta = (i / 24) * Math.PI * 2;
    const waveX = Math.sin(theta * 3) * jitterAmp;
    const waveY = Math.cos(theta * 2) * jitterAmp;
    restSamples.push({
      x: roundTo(clampAxis(baseOffset.x + waveX), 4),
      y: roundTo(clampAxis(baseOffset.y + waveY), 4),
    });
  }

  // Deterministic 8-sector polar ring radii demonstrating realistic hardware gates
  const sectorRadii = isLeft
    ? [1.01, 1.11, 0.96, 1.15, 0.99, 1.07, 0.94, 1.09]
    : [1.01, 1.03, 0.99, 1.04, 1.0, 1.02, 0.98, 1.03];

  let circularity = createEmptyCircularityState(CIRCULARITY_SECTORS);
  const trail: Vec2[] = [];

  for (let i = 0; i < sectorRadii.length; i += 1) {
    const rad = ((i * SECTOR_ANGLE_STEP) * Math.PI) / 180;
    const r = sectorRadii[i];
    const px = clampAxis(Math.cos(rad) * r);
    const py = clampAxis(Math.sin(rad) * r);
    circularity = recordCircularitySample(circularity, px, py);
    trail.push({ x: roundTo(px, 4), y: roundTo(py, 4) });
  }

  // Add subtle intermediate trail points for smoother polygon feel
  const smoothTrail: Vec2[] = [];
  for (let i = 0; i < trail.length; i += 1) {
    const curr = trail[i];
    const next = trail[(i + 1) % trail.length];
    smoothTrail.push(curr);
    smoothTrail.push({
      x: roundTo((curr.x + next.x) * 0.5, 4),
      y: roundTo((curr.y + next.y) * 0.5, 4),
    });
  }

  return {
    side,
    restSamples,
    circularity,
    trail: smoothTrail,
    liveRaw: { x: baseOffset.x, y: baseOffset.y },
  };
}

export function simulateGamepadFrame(
  tSec: number,
  scenario: SimulatorScenario,
): SimulatedFrame {
  const safeT = Number.isFinite(tSec) ? tSec : 0;

  if (scenario === 'circularity_sweep') {
    const angleL = safeT * 2.1;
    const angleR = safeT * 1.7 + Math.PI / 3;
    const rL = 1.0 + 0.08 * Math.sin(angleL * 4);
    const rR = 1.0 + 0.03 * Math.cos(angleR * 4);
    return {
      left: {
        x: roundTo(clampAxis(Math.cos(angleL) * rL), 4),
        y: roundTo(clampAxis(Math.sin(angleL) * rL), 4),
      },
      right: {
        x: roundTo(clampAxis(Math.cos(angleR) * rR), 4),
        y: roundTo(clampAxis(Math.sin(angleR) * rR), 4),
      },
      leftTrigger: roundTo((Math.sin(safeT * 1.8) + 1) * 0.5, 3),
      rightTrigger: roundTo((Math.cos(safeT * 1.4) + 1) * 0.5, 3),
      pressedButtons: [Math.floor(safeT * 2) % 4],
    };
  }

  if (scenario === 'severe_drift') {
    return {
      left: {
        x: roundTo(clampAxis(0.145 + Math.sin(safeT * 9.3) * 0.018), 4),
        y: roundTo(clampAxis(-0.112 + Math.cos(safeT * 7.1) * 0.016), 4),
      },
      right: {
        x: roundTo(clampAxis(-0.078 + Math.cos(safeT * 6.4) * 0.011), 4),
        y: roundTo(clampAxis(0.052 + Math.sin(safeT * 8.2) * 0.012), 4),
      },
      leftTrigger: 0.03,
      rightTrigger: 0.01,
      pressedButtons: [],
    };
  }

  if (scenario === 'mild_drift') {
    return {
      left: {
        x: roundTo(clampAxis(0.044 + Math.sin(safeT * 6.5) * 0.008), 4),
        y: roundTo(clampAxis(-0.025 + Math.cos(safeT * 5.2) * 0.007), 4),
      },
      right: {
        x: roundTo(clampAxis(0.011 + Math.sin(safeT * 4.8) * 0.004), 4),
        y: roundTo(clampAxis(0.009 + Math.cos(safeT * 5.9) * 0.004), 4),
      },
      leftTrigger: 0,
      rightTrigger: 0,
      pressedButtons: [],
    };
  }

  // healthy
  return {
    left: {
      x: roundTo(clampAxis(Math.sin(safeT * 5.1) * 0.007), 4),
      y: roundTo(clampAxis(Math.cos(safeT * 4.3) * 0.006), 4),
    },
    right: {
      x: roundTo(clampAxis(Math.cos(safeT * 4.7) * 0.005), 4),
      y: roundTo(clampAxis(Math.sin(safeT * 5.5) * 0.005), 4),
    },
    leftTrigger: 0,
    rightTrigger: 0,
    pressedButtons: [],
  };
}

export function buildDiagnosticReport(input: DiagnosticReportInput): DiagnosticReport {
  return {
    schemaVersion: '1.0',
    generatedAtIso: input.generatedAtIso,
    source: input.source,
    controllerId: input.controllerId,
    skin: input.skin,
    settings: {
      deadzonePercent: clampDeadzonePercent(input.deadzonePercent),
      deadzoneMode: input.deadzoneMode,
      recenterOffset: input.recenterOffset,
    },
    polling: input.polling,
    leftStick: {
      lastRaw: {
        x: roundTo(clampAxis(input.leftRaw.x), 4),
        y: roundTo(clampAxis(input.leftRaw.y), 4),
      },
      drift: input.leftDrift,
      circularity: {
        coveredSectors: input.leftCircularity.coveredSectors,
        sectorCount: input.leftCircularity.sectorCount,
        avgErrorPercent: input.leftCircularity.avgErrorPercent,
        rmsErrorPercent: input.leftCircularity.rmsErrorPercent,
        maxErrorPercent: input.leftCircularity.maxErrorPercent,
        grade: input.leftCircularity.grade,
        sectors: input.leftCircularity.sectors,
      },
    },
    rightStick: {
      lastRaw: {
        x: roundTo(clampAxis(input.rightRaw.x), 4),
        y: roundTo(clampAxis(input.rightRaw.y), 4),
      },
      drift: input.rightDrift,
      circularity: {
        coveredSectors: input.rightCircularity.coveredSectors,
        sectorCount: input.rightCircularity.sectorCount,
        avgErrorPercent: input.rightCircularity.avgErrorPercent,
        rmsErrorPercent: input.rightCircularity.rmsErrorPercent,
        maxErrorPercent: input.rightCircularity.maxErrorPercent,
        grade: input.rightCircularity.grade,
        sectors: input.rightCircularity.sectors,
      },
    },
    triggers: {
      left: roundTo(clampUnit(input.leftTrigger), 3),
      right: roundTo(clampUnit(input.rightTrigger), 3),
    },
    activeButtons: [...input.activeButtons].sort((a, b) => a - b),
    vibrationSupported: input.vibrationSupported,
  };
}

export function serializeDiagnosticReport(report: DiagnosticReport): string {
  return JSON.stringify(report, null, 2);
}
