export type UnitSystem = 'metric' | 'imperial';

export type GravityPreset = 'earth' | 'moon' | 'mars' | 'jupiter' | 'custom';

export type ProjectileInput = {
  units: UnitSystem;
  v0: number;
  angleDeg: number;
  h0: number;
  gravity: number;
  gravityPreset: GravityPreset;
};

export type ProjectileErrorCode =
  | 'invalidSpeed'
  | 'invalidAngle'
  | 'invalidHeight'
  | 'invalidGravity';

export type TrajectoryPoint = {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
};

export type CheckpointKey = 'start' | 'quarter' | 'apex' | 'threeQuarter' | 'landing';

export type TrajectoryCheckpoint = TrajectoryPoint & {
  key: CheckpointKey;
};

export type AngleComparisonRow = {
  angleDeg: number;
  isCurrent: boolean;
  isOptimal: boolean;
  maxHeight: number;
  totalFlightTime: number;
  horizontalRange: number;
  impactSpeed: number;
};

export type ProjectileResult = {
  units: UnitSystem;
  v0: number;
  angleDeg: number;
  h0: number;
  gravity: number;
  vx0: number;
  vy0: number;
  timeToApex: number;
  maxHeight: number;
  totalFlightTime: number;
  horizontalRange: number;
  vyImpact: number;
  impactSpeed: number;
  impactAngleDeg: number;
  optimalAngleDeg: number;
  maxPossibleRange: number;
  points: TrajectoryPoint[];
  checkpoints: TrajectoryCheckpoint[];
  comparisons: AngleComparisonRow[];
  reference45Points: TrajectoryPoint[];
};

export type ProjectileCalcResult =
  | { ok: true; result: ProjectileResult }
  | { ok: false; error: ProjectileErrorCode };

export type SvgPoint = { x: number; y: number };

export type SvgTick = { value: number; pos: number };

export type TrajectorySvgLayout = {
  viewWidth: number;
  viewHeight: number;
  plotLeft: number;
  plotTop: number;
  plotRight: number;
  plotBottom: number;
  plotWidth: number;
  plotHeight: number;
  xMax: number;
  yMax: number;
  xTicks: SvgTick[];
  yTicks: SvgTick[];
  pathD: string;
  polyline: string;
  referencePathD: string;
  launchPoint: SvgPoint;
  apexPoint: SvgPoint;
  landingPoint: SvgPoint;
  groundY: number;
};

export const METERS_PER_FOOT = 0.3048;

export const MAX_SPEED = 100_000;
export const MAX_HEIGHT = 100_000;
export const MAX_GRAVITY = 1_000;

export const GRAVITY_PRESETS_METRIC: Record<Exclude<GravityPreset, 'custom'>, number> = {
  earth: 9.80665,
  moon: 1.62,
  mars: 3.72,
  jupiter: 24.79,
};

export const DEFAULT_TRAJECTORY_STEPS = 60;

export const DEFAULT_PROJECTILE_INPUT: ProjectileInput = {
  units: 'metric',
  v0: 20,
  angleDeg: 45,
  h0: 0,
  gravity: GRAVITY_PRESETS_METRIC.earth,
  gravityPreset: 'earth',
};

export function getGravityForPreset(preset: Exclude<GravityPreset, 'custom'>, units: UnitSystem): number {
  const metric = GRAVITY_PRESETS_METRIC[preset];
  return units === 'metric' ? metric : metric / METERS_PER_FOOT;
}

export function convertLengthOrSpeed(value: number, from: UnitSystem, to: UnitSystem): number {
  if (from === to) return value;
  return to === 'metric' ? value * METERS_PER_FOOT : value / METERS_PER_FOOT;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

// Significant digits, not decimal places: small inputs stay above zero. A round trip can still change the seventh digit.
export function formatConvertedInputValue(value: number, from: UnitSystem, to: UnitSystem): string {
  if (!Number.isFinite(value)) return '';
  return String(Number(convertLengthOrSpeed(value, from, to).toPrecision(7)));
}

type CoreKinematics = {
  vx0: number;
  vy0: number;
  timeToApex: number;
  maxHeight: number;
  totalFlightTime: number;
  horizontalRange: number;
  vyImpact: number;
  impactSpeed: number;
  impactAngleDeg: number;
};

function computeCoreKinematics(v0: number, angleDeg: number, h0: number, g: number): CoreKinematics {
  const thetaRad = (angleDeg * Math.PI) / 180;
  const vx0 = angleDeg === 90 ? 0 : v0 * Math.cos(thetaRad);
  const vy0 = angleDeg === 0 ? 0 : v0 * Math.sin(thetaRad);

  const timeToApex = vy0 <= 0 ? 0 : vy0 / g;
  const maxHeight = h0 + (vy0 * vy0) / (2 * g);

  const discriminant = Math.max(0, vy0 * vy0 + 2 * g * h0);
  const totalFlightTime = (vy0 + Math.sqrt(discriminant)) / g;
  const horizontalRange = vx0 * totalFlightTime;

  const vyImpact = vy0 - g * totalFlightTime;
  const impactSpeed = Math.hypot(vx0, vyImpact);
  const impactAngleDeg =
    vx0 === 0
      ? vyImpact < 0
        ? -90
        : 0
      : (Math.atan2(vyImpact, vx0) * 180) / Math.PI;

  return {
    vx0,
    vy0,
    timeToApex,
    maxHeight,
    totalFlightTime,
    horizontalRange,
    vyImpact,
    impactSpeed,
    impactAngleDeg,
  };
}

export function computeOptimalAngleDeg(v0: number, h0: number, g: number): number {
  const denom = Math.sqrt(v0 * v0 + 2 * g * h0);
  return (Math.atan(v0 / denom) * 180) / Math.PI;
}

export function evaluatePoint(
  vx0: number,
  vy0: number,
  h0: number,
  g: number,
  t: number,
): TrajectoryPoint {
  const x = vx0 * t;
  const rawY = h0 + vy0 * t - 0.5 * g * t * t;
  const y = rawY < 0 && Math.abs(rawY) < 1e-9 ? 0 : Math.max(0, rawY);
  const vy = vy0 - g * t;
  return {
    t,
    x,
    y,
    vx: vx0,
    vy,
    speed: Math.hypot(vx0, vy),
  };
}

export function sampleTrajectory(
  vx0: number,
  vy0: number,
  h0: number,
  g: number,
  totalFlightTime: number,
  horizontalRange: number,
  vyImpact: number,
  steps = DEFAULT_TRAJECTORY_STEPS,
): TrajectoryPoint[] {
  const safeSteps = Math.max(2, Math.floor(steps));
  if (totalFlightTime <= 0) {
    return [
      {
        t: 0,
        x: 0,
        y: h0,
        vx: vx0,
        vy: vy0,
        speed: Math.hypot(vx0, vy0),
      },
    ];
  }

  const points: TrajectoryPoint[] = [];
  for (let i = 0; i <= safeSteps; i++) {
    if (i === safeSteps) {
      points.push({
        t: totalFlightTime,
        x: horizontalRange,
        y: 0,
        vx: vx0,
        vy: vyImpact,
        speed: Math.hypot(vx0, vyImpact),
      });
    } else {
      const t = (totalFlightTime * i) / safeSteps;
      points.push(evaluatePoint(vx0, vy0, h0, g, t));
    }
  }
  return points;
}

export function buildCheckpoints(
  core: CoreKinematics,
  h0: number,
  g: number,
): TrajectoryCheckpoint[] {
  const { vx0, vy0, timeToApex, maxHeight, totalFlightTime, horizontalRange, vyImpact } = core;
  const start: TrajectoryCheckpoint = {
    key: 'start',
    t: 0,
    x: 0,
    y: h0,
    vx: vx0,
    vy: vy0,
    speed: Math.hypot(vx0, vy0),
  };

  if (totalFlightTime <= 0) {
    return [start];
  }

  const quarterT = totalFlightTime * 0.25;
  const threeQuarterT = totalFlightTime * 0.75;

  const list: TrajectoryCheckpoint[] = [
    start,
    { key: 'quarter', ...evaluatePoint(vx0, vy0, h0, g, quarterT) },
    {
      key: 'apex',
      t: timeToApex,
      x: vx0 * timeToApex,
      y: maxHeight,
      vx: vx0,
      vy: 0,
      speed: Math.abs(vx0),
    },
    { key: 'threeQuarter', ...evaluatePoint(vx0, vy0, h0, g, threeQuarterT) },
    {
      key: 'landing',
      t: totalFlightTime,
      x: horizontalRange,
      y: 0,
      vx: vx0,
      vy: vyImpact,
      speed: Math.hypot(vx0, vyImpact),
    },
  ];

  // Keep checkpoints in chronological order (apex shifts earlier than 50% when h0 > 0)
  return list.sort((a, b) => a.t - b.t);
}

export function buildAngleComparisons(
  v0: number,
  currentAngleDeg: number,
  h0: number,
  g: number,
  optimalAngleDeg: number,
): AngleComparisonRow[] {
  const baseAngles = [30, 45, 60];
  const entries: { angleDeg: number; isCurrent: boolean; isOptimal: boolean }[] = baseAngles.map(
    (angleDeg) => ({
      angleDeg,
      isCurrent: Math.abs(angleDeg - currentAngleDeg) < 0.01,
      isOptimal: Math.abs(angleDeg - optimalAngleDeg) < 0.05,
    }),
  );

  if (!baseAngles.some((a) => Math.abs(a - currentAngleDeg) < 0.01)) {
    entries.push({
      angleDeg: currentAngleDeg,
      isCurrent: true,
      isOptimal: Math.abs(currentAngleDeg - optimalAngleDeg) < 0.05,
    });
  }

  entries.sort((a, b) => a.angleDeg - b.angleDeg);

  return entries.map((entry) => {
    const core = computeCoreKinematics(v0, entry.angleDeg, h0, g);
    return {
      angleDeg: entry.angleDeg,
      isCurrent: entry.isCurrent,
      isOptimal: entry.isOptimal,
      maxHeight: core.maxHeight,
      totalFlightTime: core.totalFlightTime,
      horizontalRange: core.horizontalRange,
      impactSpeed: core.impactSpeed,
    };
  });
}

export function validateProjectileInput(input: ProjectileInput): ProjectileErrorCode | null {
  if (!Number.isFinite(input.v0) || input.v0 <= 0 || input.v0 > MAX_SPEED) {
    return 'invalidSpeed';
  }
  if (!Number.isFinite(input.angleDeg) || input.angleDeg < 0 || input.angleDeg > 90) {
    return 'invalidAngle';
  }
  if (!Number.isFinite(input.h0) || input.h0 < 0 || input.h0 > MAX_HEIGHT) {
    return 'invalidHeight';
  }
  if (!Number.isFinite(input.gravity) || input.gravity <= 0 || input.gravity > MAX_GRAVITY) {
    return 'invalidGravity';
  }
  return null;
}

export function calculateProjectile(
  input: ProjectileInput,
  steps = DEFAULT_TRAJECTORY_STEPS,
): ProjectileCalcResult {
  const error = validateProjectileInput(input);
  if (error) {
    return { ok: false, error };
  }

  const { units, v0, angleDeg, h0, gravity } = input;
  const core = computeCoreKinematics(v0, angleDeg, h0, gravity);
  const optimalAngleDeg = computeOptimalAngleDeg(v0, h0, gravity);
  const optimalCore = computeCoreKinematics(v0, optimalAngleDeg, h0, gravity);

  const points = sampleTrajectory(
    core.vx0,
    core.vy0,
    h0,
    gravity,
    core.totalFlightTime,
    core.horizontalRange,
    core.vyImpact,
    steps,
  );

  const ref45Core = computeCoreKinematics(v0, 45, h0, gravity);
  const reference45Points = sampleTrajectory(
    ref45Core.vx0,
    ref45Core.vy0,
    h0,
    gravity,
    ref45Core.totalFlightTime,
    ref45Core.horizontalRange,
    ref45Core.vyImpact,
    steps,
  );

  const checkpoints = buildCheckpoints(core, h0, gravity);
  const comparisons = buildAngleComparisons(v0, angleDeg, h0, gravity, optimalAngleDeg);

  return {
    ok: true,
    result: {
      units,
      v0,
      angleDeg,
      h0,
      gravity,
      vx0: core.vx0,
      vy0: core.vy0,
      timeToApex: core.timeToApex,
      maxHeight: core.maxHeight,
      totalFlightTime: core.totalFlightTime,
      horizontalRange: core.horizontalRange,
      vyImpact: core.vyImpact,
      impactSpeed: core.impactSpeed,
      impactAngleDeg: core.impactAngleDeg,
      optimalAngleDeg,
      maxPossibleRange: optimalCore.horizontalRange,
      points,
      checkpoints,
      comparisons,
      reference45Points,
    },
  };
}

function niceStep(rawMax: number, tickCount: number): number {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 2;
  const rough = rawMax / Math.max(1, tickCount);
  const exponent = Math.floor(Math.log10(rough));
  const power = 10 ** exponent;
  const fraction = rough / power;
  if (fraction <= 1) return 1 * power;
  if (fraction <= 2) return 2 * power;
  if (fraction <= 2.5) return 2.5 * power;
  if (fraction <= 5) return 5 * power;
  return 10 * power;
}

function buildTicks(maxVal: number, targetTicks: number): { axisMax: number; values: number[] } {
  if (!Number.isFinite(maxVal) || maxVal <= 0) {
    return { axisMax: 10, values: [0, 2.5, 5, 7.5, 10] };
  }
  const step = niceStep(maxVal * 1.08, targetTicks);
  const count = Math.max(1, Math.ceil((maxVal * 1.06) / step));
  const axisMax = roundTo(count * step, 8);
  const values: number[] = [];
  for (let i = 0; i <= count; i++) {
    values.push(roundTo(i * step, 8));
  }
  return { axisMax, values };
}

function toPathD(points: SvgPoint[]): string {
  if (points.length === 0) return '';
  return points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');
}

export function mapTrajectoryToSvg(
  result: ProjectileResult,
  options?: {
    showReference45?: boolean;
    viewWidth?: number;
    viewHeight?: number;
    padLeft?: number;
    padRight?: number;
    padTop?: number;
    padBottom?: number;
  },
): TrajectorySvgLayout {
  const viewWidth = options?.viewWidth ?? 640;
  const viewHeight = options?.viewHeight ?? 300;
  const plotLeft = options?.padLeft ?? 56;
  const plotRight = viewWidth - (options?.padRight ?? 28);
  const plotTop = options?.padTop ?? 24;
  const plotBottom = viewHeight - (options?.padBottom ?? 44);
  const plotWidth = Math.max(1, plotRight - plotLeft);
  const plotHeight = Math.max(1, plotBottom - plotTop);

  const includeRef = Boolean(options?.showReference45);
  const refMaxX = includeRef
    ? result.reference45Points.reduce((m, p) => Math.max(m, p.x), 0)
    : 0;
  const refMaxY = includeRef
    ? result.reference45Points.reduce((m, p) => Math.max(m, p.y), 0)
    : 0;

  const rawMaxY = Math.max(result.maxHeight, result.h0, refMaxY, 0);
  const rawMaxX = Math.max(result.horizontalRange, refMaxX, rawMaxY > 0 && result.horizontalRange === 0 ? rawMaxY * 0.5 : 0);

  const xScale = buildTicks(rawMaxX, 5);
  const yScale = buildTicks(rawMaxY, 4);

  const mapX = (x: number) => plotLeft + (x / xScale.axisMax) * plotWidth;
  const mapY = (y: number) => plotBottom - (y / yScale.axisMax) * plotHeight;

  const svgPoints: SvgPoint[] = result.points.map((p) => ({ x: mapX(p.x), y: mapY(p.y) }));
  const refSvgPoints: SvgPoint[] = includeRef
    ? result.reference45Points.map((p) => ({ x: mapX(p.x), y: mapY(p.y) }))
    : [];

  return {
    viewWidth,
    viewHeight,
    plotLeft,
    plotTop,
    plotRight,
    plotBottom,
    plotWidth,
    plotHeight,
    xMax: xScale.axisMax,
    yMax: yScale.axisMax,
    xTicks: xScale.values.map((value) => ({ value, pos: mapX(value) })),
    yTicks: yScale.values.map((value) => ({ value, pos: mapY(value) })),
    pathD: toPathD(svgPoints),
    polyline: svgPoints.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' '),
    referencePathD: toPathD(refSvgPoints),
    launchPoint: { x: mapX(0), y: mapY(result.h0) },
    apexPoint: { x: mapX(result.vx0 * result.timeToApex), y: mapY(result.maxHeight) },
    landingPoint: { x: mapX(result.horizontalRange), y: mapY(0) },
    groundY: plotBottom,
  };
}

export type SummaryLabels = {
  title: string;
  speed: string;
  angle: string;
  initialHeight: string;
  gravity: string;
  range: string;
  maxHeight: string;
  flightTime: string;
  timeToApex: string;
  vx0: string;
  vy0: string;
  impactSpeed: string;
  impactAngle: string;
  optimalAngle: string;
  speedUnit: string;
  lengthUnit: string;
  gravityUnit: string;
  secUnit: string;
  degUnit: string;
};

export function buildProjectileSummary(
  result: ProjectileResult,
  labels: SummaryLabels,
  fmt: (n: number) => string = (n) => n.toFixed(2),
): string {
  const lines = [
    labels.title,
    `${labels.speed}: ${fmt(result.v0)} ${labels.speedUnit}`,
    `${labels.angle}: ${fmt(result.angleDeg)}${labels.degUnit}`,
    `${labels.initialHeight}: ${fmt(result.h0)} ${labels.lengthUnit}`,
    `${labels.gravity}: ${fmt(result.gravity)} ${labels.gravityUnit}`,
    '---',
    `${labels.range}: ${fmt(result.horizontalRange)} ${labels.lengthUnit}`,
    `${labels.maxHeight}: ${fmt(result.maxHeight)} ${labels.lengthUnit}`,
    `${labels.flightTime}: ${fmt(result.totalFlightTime)} ${labels.secUnit}`,
    `${labels.timeToApex}: ${fmt(result.timeToApex)} ${labels.secUnit}`,
    `${labels.vx0}: ${fmt(result.vx0)} ${labels.speedUnit}`,
    `${labels.vy0}: ${fmt(result.vy0)} ${labels.speedUnit}`,
    `${labels.impactSpeed}: ${fmt(result.impactSpeed)} ${labels.speedUnit}`,
    `${labels.impactAngle}: ${fmt(result.impactAngleDeg)}${labels.degUnit}`,
    `${labels.optimalAngle}: ${fmt(result.optimalAngleDeg)}${labels.degUnit}`,
  ];
  return lines.join('\n');
}
