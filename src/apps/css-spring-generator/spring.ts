export type SpringRegime = 'underdamped' | 'critical' | 'overdamped';

export type AnimationProperty =
  | 'translateX'
  | 'scalePop'
  | 'rotateSwing'
  | 'modalLiftY';

export type OutputTab = 'linear' | 'keyframes' | 'framer' | 'swiftui';

export type PresetId =
  | 'snappy-ui'
  | 'playful-bounce'
  | 'silky-critical'
  | 'gentle-drawer'
  | 'heavy-elastic'
  | 'tactile-button'
  | 'wobbly-badge'
  | 'overdamped-calm';

export type SpringErrorCode =
  | 'INVALID_NUMBER'
  | 'STIFFNESS_OUT_OF_RANGE'
  | 'DAMPING_OUT_OF_RANGE'
  | 'MASS_OUT_OF_RANGE'
  | 'VELOCITY_OUT_OF_RANGE'
  | 'SAMPLES_OUT_OF_RANGE';

export type SpringParams = {
  stiffness: number;
  damping: number;
  mass: number;
  velocity: number;
};

export type SpringConfig = SpringParams & {
  samples: number;
  property: AnimationProperty;
};

export type SpringPreset = {
  id: PresetId;
  params: SpringParams;
};

export type SpringResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: SpringErrorCode };

export type SpringState = {
  position: number;
  velocity: number;
};

export type SpringAnalysis = {
  omega0: number;
  omegaD: number;
  zeta: number;
  criticalDamping: number;
  regime: SpringRegime;
  settlingMs: number;
  settlingSec: number;
  peakValue: number;
  peakTimeSec: number;
  peakTimeMs: number;
  overshootFraction: number;
  minValue: number;
  hasOvershoot: boolean;
  responseSec: number;
};

export type SamplePoint = {
  t: number;
  progress: number;
  value: number;
  velocity: number;
};

export type CurvePoint = {
  x: number;
  y: number;
};

export type SvgTick = {
  pos: number;
  label: string;
};

export type SpringCurveGeometry = {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  plotWidth: number;
  plotHeight: number;
  yMin: number;
  yMax: number;
  plotDurationSec: number;
  targetY: number;
  zeroY: number;
  curvePath: string;
  linearPath: string;
  peakPoint: (CurvePoint & { value: number; timeMs: number }) | null;
  settlePoint: CurvePoint & { timeMs: number };
  yTicks: SvgTick[];
  xTicks: SvgTick[];
};

export const STIFFNESS_MIN = 20;
export const STIFFNESS_MAX = 1000;
export const DAMPING_MIN = 1;
export const DAMPING_MAX = 100;
export const MASS_MIN = 0.2;
export const MASS_MAX = 10;
export const VELOCITY_MIN = -20;
export const VELOCITY_MAX = 20;
export const SAMPLES_MIN = 16;
export const SAMPLES_MAX = 60;

export const DEFAULT_SAMPLES = 32;
export const DEFAULT_PROPERTY: AnimationProperty = 'translateX';
export const DEFAULT_PRESET_ID: PresetId = 'snappy-ui';

export const DEFAULT_PARAMS: SpringParams = {
  stiffness: 300,
  damping: 20,
  mass: 1,
  velocity: 0,
};

export const PRESETS: readonly SpringPreset[] = [
  { id: 'snappy-ui', params: { stiffness: 300, damping: 20, mass: 1, velocity: 0 } },
  { id: 'playful-bounce', params: { stiffness: 400, damping: 12, mass: 1, velocity: 0 } },
  { id: 'silky-critical', params: { stiffness: 256, damping: 32, mass: 1, velocity: 0 } },
  { id: 'gentle-drawer', params: { stiffness: 120, damping: 22, mass: 1.2, velocity: 0 } },
  { id: 'heavy-elastic', params: { stiffness: 180, damping: 10, mass: 2.5, velocity: 0 } },
  { id: 'tactile-button', params: { stiffness: 650, damping: 30, mass: 0.8, velocity: 0 } },
  { id: 'wobbly-badge', params: { stiffness: 500, damping: 8, mass: 1, velocity: 2 } },
  { id: 'overdamped-calm', params: { stiffness: 160, damping: 48, mass: 1, velocity: 0 } },
];

const CRITICAL_EPS = 1e-4;
const SETTLE_POS_EPS = 0.001;
const SETTLE_VEL_EPS = 0.005;
const MAX_HORIZON_SEC = 20;
const MIN_SETTLE_MS = 50;
const MAX_SETTLE_MS = 10000;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function trimNumber(value: number, decimals: number = 4): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Object.is(Number(value.toFixed(decimals)), -0)
    ? 0
    : Number(value.toFixed(decimals));
  return rounded.toFixed(decimals).replace(/\.?0+$/, '');
}

export function validateSpringParams(params: SpringParams): SpringResult<SpringParams> {
  if (
    !Number.isFinite(params.stiffness) ||
    !Number.isFinite(params.damping) ||
    !Number.isFinite(params.mass) ||
    !Number.isFinite(params.velocity)
  ) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  if (params.stiffness < STIFFNESS_MIN || params.stiffness > STIFFNESS_MAX) {
    return { ok: false, error: 'STIFFNESS_OUT_OF_RANGE' };
  }
  if (params.damping < DAMPING_MIN || params.damping > DAMPING_MAX) {
    return { ok: false, error: 'DAMPING_OUT_OF_RANGE' };
  }
  if (params.mass < MASS_MIN || params.mass > MASS_MAX) {
    return { ok: false, error: 'MASS_OUT_OF_RANGE' };
  }
  if (params.velocity < VELOCITY_MIN || params.velocity > VELOCITY_MAX) {
    return { ok: false, error: 'VELOCITY_OUT_OF_RANGE' };
  }
  return { ok: true, value: params };
}

export function validateSamples(samples: number): SpringResult<number> {
  if (!Number.isFinite(samples) || !Number.isInteger(samples)) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  if (samples < SAMPLES_MIN || samples > SAMPLES_MAX) {
    return { ok: false, error: 'SAMPLES_OUT_OF_RANGE' };
  }
  return { ok: true, value: samples };
}

export function paramsMatch(a: SpringParams, b: SpringParams): boolean {
  return (
    Math.abs(a.stiffness - b.stiffness) < 1e-6 &&
    Math.abs(a.damping - b.damping) < 1e-6 &&
    Math.abs(a.mass - b.mass) < 1e-6 &&
    Math.abs(a.velocity - b.velocity) < 1e-6
  );
}

export function matchPreset(params: SpringParams): SpringPreset | null {
  for (let i = 0; i < PRESETS.length; i += 1) {
    const preset = PRESETS[i];
    if (paramsMatch(params, preset.params)) {
      return preset;
    }
  }
  return null;
}

type SolverConstants = {
  omega0: number;
  omegaD: number;
  zeta: number;
  criticalDamping: number;
  regime: SpringRegime;
  a: number;
  b: number;
  r1: number;
  r2: number;
};

function computeConstants(params: SpringParams): SolverConstants {
  const omega0 = Math.sqrt(params.stiffness / params.mass);
  const criticalDamping = 2 * Math.sqrt(params.stiffness * params.mass);
  const zeta = params.damping / criticalDamping;
  const u0 = -1; // x(0) - 1 = 0 - 1
  const v0 = params.velocity;

  if (zeta < 1 - CRITICAL_EPS) {
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const a = u0;
    const b = (v0 + zeta * omega0 * u0) / omegaD;
    return {
      omega0,
      omegaD,
      zeta,
      criticalDamping,
      regime: 'underdamped',
      a,
      b,
      r1: -zeta * omega0,
      r2: -zeta * omega0,
    };
  }

  if (zeta <= 1 + CRITICAL_EPS) {
    const a = u0;
    const b = v0 + omega0 * u0;
    return {
      omega0,
      omegaD: 0,
      zeta,
      criticalDamping,
      regime: 'critical',
      a,
      b,
      r1: -omega0,
      r2: -omega0,
    };
  }

  const s = omega0 * Math.sqrt(zeta * zeta - 1);
  const r1 = -omega0 * zeta + s; // slower decay (closer to 0, still negative)
  const r2 = -omega0 * zeta - s; // faster decay (more negative)
  const a = (v0 - r2 * u0) / (r1 - r2);
  const b = u0 - a;
  return {
    omega0,
    omegaD: 0,
    zeta,
    criticalDamping,
    regime: 'overdamped',
    a,
    b,
    r1,
    r2,
  };
}

function evaluateWithConstants(c: SolverConstants, t: number): SpringState {
  if (t <= 0) {
    const initialVelocity =
      c.regime === 'underdamped'
        ? c.b * c.omegaD - c.a * c.zeta * c.omega0
        : c.regime === 'critical'
          ? c.b - c.omega0 * c.a
          : c.a * c.r1 + c.b * c.r2;
    return { position: 0, velocity: initialVelocity };
  }

  if (c.regime === 'underdamped') {
    const exponent = -c.zeta * c.omega0 * t;
    if (exponent < -700) return { position: 1, velocity: 0 };
    const decay = Math.exp(exponent);
    const angle = c.omegaD * t;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const u = decay * (c.a * cosA + c.b * sinA);
    const du =
      decay *
      ((c.b * c.omegaD - c.a * c.zeta * c.omega0) * cosA -
        (c.a * c.omegaD + c.b * c.zeta * c.omega0) * sinA);
    return { position: 1 + u, velocity: du };
  }

  if (c.regime === 'critical') {
    const exponent = -c.omega0 * t;
    if (exponent < -700) return { position: 1, velocity: 0 };
    const decay = Math.exp(exponent);
    const lin = c.a + c.b * t;
    const u = lin * decay;
    const du = (c.b - c.omega0 * lin) * decay;
    return { position: 1 + u, velocity: du };
  }

  const e1 = c.r1 * t;
  const e2 = c.r2 * t;
  const term1 = e1 < -700 ? 0 : c.a * Math.exp(e1);
  const term2 = e2 < -700 ? 0 : c.b * Math.exp(e2);
  const dterm1 = e1 < -700 ? 0 : c.a * c.r1 * Math.exp(e1);
  const dterm2 = e2 < -700 ? 0 : c.b * c.r2 * Math.exp(e2);
  return { position: 1 + term1 + term2, velocity: dterm1 + dterm2 };
}

/**
 * Exact analytical solution for a damped harmonic oscillator starting at x(0) = 0
 * toward target x = 1 with initial velocity v0.
 */
export function evaluateSpring(
  params: SpringParams,
  tSec: number,
): SpringResult<SpringState> {
  const valid = validateSpringParams(params);
  if (!valid.ok) return valid;
  if (!Number.isFinite(tSec)) {
    return { ok: false, error: 'INVALID_NUMBER' };
  }
  const constants = computeConstants(valid.value);
  return { ok: true, value: evaluateWithConstants(constants, Math.max(0, tSec)) };
}

function computeHorizon(c: SolverConstants): number {
  const slowDecay = Math.max(0.05, Math.abs(c.r1));
  const raw = 14 / slowDecay;
  return clamp(raw, 1.5, MAX_HORIZON_SEC);
}

/**
 * Computes full physics metrics: angular frequencies, damping ratio ζ, regime,
 * exact settling duration, peak overshoot, and minimum displacement.
 */
export function analyzeSpring(params: SpringParams): SpringResult<SpringAnalysis> {
  const valid = validateSpringParams(params);
  if (!valid.ok) return valid;

  const c = computeConstants(valid.value);
  const horizon = computeHorizon(c);
  const steps = Math.max(2000, Math.ceil(horizon / 0.0015));
  const dt = horizon / steps;

  let settleIndex = 0;
  let peakValue = 1;
  let peakTimeSec = 0;
  let minValue = 0;

  for (let i = 0; i <= steps; i += 1) {
    const t = i * dt;
    const state = evaluateWithConstants(c, t);
    if (state.position > peakValue) {
      peakValue = state.position;
      peakTimeSec = t;
    }
    if (state.position < minValue) {
      minValue = state.position;
    }
    if (
      Math.abs(state.position - 1) > SETTLE_POS_EPS ||
      Math.abs(state.velocity) > SETTLE_VEL_EPS
    ) {
      settleIndex = i;
    }
  }

  // Exact analytical first-peak refinement for underdamped oscillators
  if (c.regime === 'underdamped' && c.omegaD > 0) {
    const num = c.b * c.omegaD - c.a * c.zeta * c.omega0;
    const den = c.a * c.omegaD + c.b * c.zeta * c.omega0;
    if (Math.abs(num) > 1e-12 || Math.abs(den) > 1e-12) {
      const baseAngle = Math.atan2(num, den);
      for (let k = -1; k <= 3; k += 1) {
        const candidateT = (baseAngle + k * Math.PI) / c.omegaD;
        if (candidateT > 0 && candidateT <= horizon) {
          const candidateState = evaluateWithConstants(c, candidateT);
          if (candidateState.position > peakValue) {
            peakValue = candidateState.position;
            peakTimeSec = candidateT;
          }
        }
      }
    }
  } else if (c.regime === 'critical' && Math.abs(c.b) > 1e-12) {
    // du/dt = 0 => b - omega0 * (a + b*t) = 0 => t = (b - omega0 * a) / (omega0 * b)
    const candidateT = (c.b - c.omega0 * c.a) / (c.omega0 * c.b);
    if (candidateT > 0 && candidateT <= horizon) {
      const candidateState = evaluateWithConstants(c, candidateT);
      if (candidateState.position > peakValue) {
        peakValue = candidateState.position;
        peakTimeSec = candidateT;
      }
    }
  }

  // Binary refine settling time between settleIndex*dt and min(horizon, (settleIndex+1)*dt)
  let rawSettleSec = Math.min(horizon, (settleIndex + 1) * dt);
  if (settleIndex < steps) {
    let lo = settleIndex * dt;
    let hi = (settleIndex + 1) * dt;
    for (let iter = 0; iter < 12; iter += 1) {
      const mid = (lo + hi) * 0.5;
      const st = evaluateWithConstants(c, mid);
      const settled =
        Math.abs(st.position - 1) <= SETTLE_POS_EPS && Math.abs(st.velocity) <= SETTLE_VEL_EPS;
      if (settled) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    rawSettleSec = hi;
  }

  const settlingMs = Math.round(clamp(rawSettleSec * 1000, MIN_SETTLE_MS, MAX_SETTLE_MS));
  const settlingSec = settlingMs / 1000;
  const overshootFraction = Math.max(0, peakValue - 1);
  const responseSec = (2 * Math.PI) / c.omega0;

  return {
    ok: true,
    value: {
      omega0: c.omega0,
      omegaD: c.omegaD,
      zeta: c.zeta,
      criticalDamping: c.criticalDamping,
      regime: c.regime,
      settlingMs,
      settlingSec,
      peakValue,
      peakTimeSec,
      peakTimeMs: Math.round(peakTimeSec * 1000),
      overshootFraction,
      minValue,
      hasOvershoot: overshootFraction > 0.001,
      responseSec,
    },
  };
}

/**
 * Samples the exact spring curve into `samples` evenly spaced points (inclusive of 0 and 1).
 */
export function sampleSpringCurve(
  params: SpringParams,
  samples: number = DEFAULT_SAMPLES,
  durationSec?: number,
): SpringResult<SamplePoint[]> {
  const validParams = validateSpringParams(params);
  if (!validParams.ok) return validParams;
  const validSamples = validateSamples(samples);
  if (!validSamples.ok) return validSamples;

  const analysisRes = analyzeSpring(validParams.value);
  if (!analysisRes.ok) return analysisRes;

  const totalSec =
    durationSec !== undefined && Number.isFinite(durationSec) && durationSec > 0
      ? durationSec
      : analysisRes.value.settlingSec;

  const c = computeConstants(validParams.value);
  const count = validSamples.value;
  const points: SamplePoint[] = [];

  for (let i = 0; i < count; i += 1) {
    const progress = i / (count - 1);
    const t = progress * totalSec;
    if (i === 0) {
      const startState = evaluateWithConstants(c, 0);
      points.push({ t: 0, progress: 0, value: 0, velocity: startState.velocity });
    } else if (i === count - 1) {
      points.push({ t: totalSec, progress: 1, value: 1, velocity: 0 });
    } else {
      const state = evaluateWithConstants(c, t);
      points.push({
        t,
        progress,
        value: state.position,
        velocity: state.velocity,
      });
    }
  }

  return { ok: true, value: points };
}

/**
 * Formats a CSS `linear(...)` easing function string from sampled spring points.
 */
export function formatLinearEasing(
  params: SpringParams,
  samples: number = DEFAULT_SAMPLES,
): SpringResult<string> {
  const sampled = sampleSpringCurve(params, samples);
  if (!sampled.ok) return sampled;

  const parts: string[] = [];
  for (let i = 0; i < sampled.value.length; i += 1) {
    parts.push(trimNumber(sampled.value[i].value, 4));
  }
  return { ok: true, value: `linear(${parts.join(', ')})` };
}

export function formatPropertyTransform(
  property: AnimationProperty,
  progress: number,
): string {
  if (property === 'scalePop') {
    const scale = 0.5 + 0.5 * progress;
    return `scale(${trimNumber(scale, 4)})`;
  }
  if (property === 'rotateSwing') {
    const deg = -24 + 24 * progress;
    return `rotate(${trimNumber(deg, 2)}deg)`;
  }
  if (property === 'modalLiftY') {
    const yPx = 48 * (1 - progress);
    const scale = 0.94 + 0.06 * progress;
    return `translateY(${trimNumber(yPx, 2)}px) scale(${trimNumber(scale, 4)})`;
  }
  const xPx = 180 * progress;
  return `translateX(${trimNumber(xPx, 2)}px)`;
}

function keyframesNameForProperty(property: AnimationProperty): string {
  if (property === 'scalePop') return 'spring-scale-pop';
  if (property === 'rotateSwing') return 'spring-rotate-swing';
  if (property === 'modalLiftY') return 'spring-modal-lift';
  return 'spring-translate-x';
}

export function buildLinearCssSnippet(
  params: SpringParams,
  samples: number = DEFAULT_SAMPLES,
  property: AnimationProperty = DEFAULT_PROPERTY,
): SpringResult<string> {
  const analysisRes = analyzeSpring(params);
  if (!analysisRes.ok) return analysisRes;
  const easingRes = formatLinearEasing(params, samples);
  if (!easingRes.ok) return easingRes;

  const durationMs = analysisRes.value.settlingMs;
  const targetTransform = formatPropertyTransform(property, 1);
  const startTransform = formatPropertyTransform(property, 0);

  const lines: string[] = [
    ':root {',
    `  --spring-duration: ${durationMs}ms;`,
    `  --spring-easing: ${easingRes.value};`,
    '}',
    '',
    '.spring-element {',
    `  transform: ${startTransform};`,
    '  transition: transform var(--spring-duration) var(--spring-easing);',
    '}',
    '',
    '.spring-element.is-active {',
    `  transform: ${targetTransform};`,
    '}',
    '',
    '@media (prefers-reduced-motion: reduce) {',
    '  .spring-element {',
    '    transition-duration: 1ms;',
    '  }',
    '}',
  ];
  return { ok: true, value: lines.join('\n') };
}

export function buildKeyframesCssSnippet(
  params: SpringParams,
  samples: number = DEFAULT_SAMPLES,
  property: AnimationProperty = DEFAULT_PROPERTY,
): SpringResult<string> {
  const analysisRes = analyzeSpring(params);
  if (!analysisRes.ok) return analysisRes;
  const sampledRes = sampleSpringCurve(params, samples, analysisRes.value.settlingSec);
  if (!sampledRes.ok) return sampledRes;

  const kfName = keyframesNameForProperty(property);
  const durationMs = analysisRes.value.settlingMs;
  const lines: string[] = [`@keyframes ${kfName} {`];

  for (let i = 0; i < sampledRes.value.length; i += 1) {
    const pt = sampledRes.value[i];
    const pct = trimNumber(pt.progress * 100, 1);
    const transform = formatPropertyTransform(property, pt.value);
    lines.push(`  ${pct}% {`);
    lines.push(`    transform: ${transform};`);
    lines.push('  }');
  }

  lines.push('}');
  lines.push('');
  lines.push('.spring-animate {');
  lines.push(`  animation: ${kfName} ${durationMs}ms linear both;`);
  lines.push('}');
  lines.push('');
  lines.push('@media (prefers-reduced-motion: reduce) {');
  lines.push('  .spring-animate {');
  lines.push('    animation-duration: 1ms;');
  lines.push('  }');
  lines.push('}');

  return { ok: true, value: lines.join('\n') };
}

export function buildFramerSnippet(
  params: SpringParams,
  samples: number = DEFAULT_SAMPLES,
): SpringResult<string> {
  const valid = validateSpringParams(params);
  if (!valid.ok) return valid;
  const analysisRes = analyzeSpring(valid.value);
  if (!analysisRes.ok) return analysisRes;
  const easingRes = formatLinearEasing(valid.value, samples);
  if (!easingRes.ok) return easingRes;

  const p = valid.value;
  const lines: string[] = [
    '// Framer Motion',
    'export const springTransition = {',
    '  type: "spring",',
    `  stiffness: ${trimNumber(p.stiffness, 2)},`,
    `  damping: ${trimNumber(p.damping, 2)},`,
    `  mass: ${trimNumber(p.mass, 2)},`,
    `  velocity: ${trimNumber(p.velocity, 2)},`,
    '} as const;',
    '',
    '// React Spring',
    'export const reactSpringConfig = {',
    `  tension: ${trimNumber(p.stiffness, 2)},`,
    `  friction: ${trimNumber(p.damping, 2)},`,
    `  mass: ${trimNumber(p.mass, 2)},`,
    '};',
    '',
    '// Web Animations API fallback',
    `export const springDurationMs = ${analysisRes.value.settlingMs};`,
    `export const springEasing = "${easingRes.value}";`,
  ];
  return { ok: true, value: lines.join('\n') };
}

export function buildSwiftUiSnippet(params: SpringParams): SpringResult<string> {
  const valid = validateSpringParams(params);
  if (!valid.ok) return valid;
  const analysisRes = analyzeSpring(valid.value);
  if (!analysisRes.ok) return analysisRes;

  const p = valid.value;
  const a = analysisRes.value;
  const lines: string[] = [
    '// Exact physics (SwiftUI)',
    'let animation = Animation.interpolatingSpring(',
    `    mass: ${trimNumber(p.mass, 2)},`,
    `    stiffness: ${trimNumber(p.stiffness, 2)},`,
    `    damping: ${trimNumber(p.damping, 2)},`,
    `    initialVelocity: ${trimNumber(p.velocity, 2)}`,
    ')',
    '',
    '// Perceptual spring (iOS 17+ Spring)',
    'let physicalSpring = Spring(',
    `    mass: ${trimNumber(p.mass, 2)},`,
    `    stiffness: ${trimNumber(p.stiffness, 2)},`,
    `    damping: ${trimNumber(p.damping, 2)}`,
    ')',
    '',
    '// Response / dampingFraction approximation',
    `// response ≈ ${trimNumber(a.responseSec, 3)}s, ζ = ${trimNumber(a.zeta, 3)}`,
    'let approxAnimation = Animation.spring(',
    `    response: ${trimNumber(a.responseSec, 3)},`,
    `    dampingFraction: ${trimNumber(a.zeta, 3)}`,
    ')',
  ];
  return { ok: true, value: lines.join('\n') };
}

export function buildOutputCode(
  tab: OutputTab,
  config: SpringConfig,
): SpringResult<string> {
  if (tab === 'keyframes') {
    return buildKeyframesCssSnippet(config, config.samples, config.property);
  }
  if (tab === 'framer') {
    return buildFramerSnippet(config, config.samples);
  }
  if (tab === 'swiftui') {
    return buildSwiftUiSnippet(config);
  }
  return buildLinearCssSnippet(config, config.samples, config.property);
}

/**
 * Generates clean responsive SVG displacement curve geometry with dynamic Y bounds,
 * overshoot peak marker, settling-time vertical marker, and linear reference diagonal.
 */
export function buildCurveGeometry(
  params: SpringParams,
  width: number = 420,
  height: number = 240,
): SpringResult<SpringCurveGeometry> {
  const valid = validateSpringParams(params);
  if (!valid.ok) return valid;
  const analysisRes = analyzeSpring(valid.value);
  if (!analysisRes.ok) return analysisRes;

  const analysis = analysisRes.value;
  const c = computeConstants(valid.value);

  const padLeft = 44;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 32;
  const plotLeft = padLeft;
  const plotRight = width - padRight;
  const plotTop = padTop;
  const plotBottom = height - padBottom;
  const plotWidth = Math.max(10, plotRight - plotLeft);
  const plotHeight = Math.max(10, plotBottom - plotTop);

  const rawMin = Math.min(0, analysis.minValue);
  const rawMax = Math.max(1.15, analysis.peakValue);
  const span = Math.max(1.15, rawMax - rawMin);
  const padVal = span * 0.1;
  const yMin = Math.floor((rawMin - padVal * 0.4) * 10) / 10;
  const yMax = Math.ceil((rawMax + padVal * 0.6) * 10) / 10;
  const ySpan = Math.max(0.1, yMax - yMin);

  const plotDurationSec = Math.max(0.08, analysis.settlingSec * 1.1);

  const toSvgX = (tSec: number): number => plotLeft + (tSec / plotDurationSec) * plotWidth;
  const toSvgY = (val: number): number => plotBottom - ((val - yMin) / ySpan) * plotHeight;

  const curveSamples = 140;
  const pathParts: string[] = [];
  for (let i = 0; i <= curveSamples; i += 1) {
    const t = (i / curveSamples) * plotDurationSec;
    const state = evaluateWithConstants(c, t);
    const sx = toSvgX(t);
    const sy = toSvgY(state.position);
    pathParts.push(`${i === 0 ? 'M' : 'L'} ${trimNumber(sx, 2)} ${trimNumber(sy, 2)}`);
  }

  const settleX = toSvgX(analysis.settlingSec);
  const settleY = toSvgY(1);
  const linearPath = `M ${trimNumber(toSvgX(0), 2)} ${trimNumber(toSvgY(0), 2)} L ${trimNumber(settleX, 2)} ${trimNumber(settleY, 2)}`;

  const peakPoint =
    analysis.hasOvershoot && analysis.peakTimeSec > 0 && analysis.peakTimeSec <= plotDurationSec
      ? {
          x: toSvgX(analysis.peakTimeSec),
          y: toSvgY(analysis.peakValue),
          value: analysis.peakValue,
          timeMs: analysis.peakTimeMs,
        }
      : null;

  const yTickValues: number[] = [];
  if (yMin < -0.05) {
    yTickValues.push(Math.round(yMin * 10) / 10);
  }
  yTickValues.push(0, 0.5, 1);
  if (yMax > 1.15) {
    yTickValues.push(Math.round(yMax * 10) / 10);
  }

  const yTicks: SvgTick[] = [];
  for (let i = 0; i < yTickValues.length; i += 1) {
    const v = yTickValues[i];
    yTicks.push({
      pos: toSvgY(v),
      label: trimNumber(v, 1),
    });
  }

  const xTicks: SvgTick[] = [];
  const xTickFractions: number[] = [0, 0.25, 0.5, 0.75, 1];
  for (let i = 0; i < xTickFractions.length; i += 1) {
    const frac = xTickFractions[i];
    const tMs = Math.round(frac * analysis.settlingMs);
    xTicks.push({
      pos: toSvgX(frac * analysis.settlingSec),
      label: `${tMs}`,
    });
  }

  return {
    ok: true,
    value: {
      width,
      height,
      plotLeft,
      plotRight,
      plotTop,
      plotBottom,
      plotWidth,
      plotHeight,
      yMin,
      yMax,
      plotDurationSec,
      targetY: toSvgY(1),
      zeroY: toSvgY(0),
      curvePath: pathParts.join(' '),
      linearPath,
      peakPoint,
      settlePoint: {
        x: settleX,
        y: settleY,
        timeMs: analysis.settlingMs,
      },
      yTicks,
      xTicks,
    },
  };
}
