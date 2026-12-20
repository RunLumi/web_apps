import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DAMPING_MAX,
  DAMPING_MIN,
  DEFAULT_PARAMS,
  DEFAULT_PRESET_ID,
  MASS_MAX,
  MASS_MIN,
  PRESETS,
  SAMPLES_MAX,
  SAMPLES_MIN,
  STIFFNESS_MAX,
  STIFFNESS_MIN,
  VELOCITY_MAX,
  VELOCITY_MIN,
  analyzeSpring,
  buildCurveGeometry,
  buildFramerSnippet,
  buildKeyframesCssSnippet,
  buildLinearCssSnippet,
  buildOutputCode,
  buildSwiftUiSnippet,
  clamp,
  evaluateSpring,
  formatLinearEasing,
  matchPreset,
  sampleSpringCurve,
  trimNumber,
  validateSamples,
  validateSpringParams,
  type AnimationProperty,
  type OutputTab,
  type SpringParams,
} from '../src/apps/css-spring-generator/spring.ts';

function approx(actual: number, expected: number, tol: number = 1e-4, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg ?? 'approx mismatch'}: expected ${expected}, got ${actual} (tol ${tol})`,
  );
}

describe('css-spring-generator pure analytical solver', () => {
  it('matches the verified Snappy UI worked example exactly', () => {
    const res = analyzeSpring(DEFAULT_PARAMS);
    if (!res.ok) assert.fail(`Unexpected error: ${res.error}`);

    const a = res.value;
    approx(a.omega0, Math.sqrt(300), 1e-9, 'omega0');
    approx(a.omegaD, Math.sqrt(200), 1e-9, 'omegaD');
    approx(a.zeta, 1 / Math.sqrt(3), 1e-9, 'zeta');
    assert.equal(a.regime, 'underdamped');
    assert.equal(a.hasOvershoot, true);

    // Analytical overshoot for v0=0 underdamped oscillator: exp(-pi * zeta / sqrt(1 - zeta^2))
    const exactOvershoot = Math.exp(-Math.PI / Math.sqrt(2));
    approx(a.overshootFraction, exactOvershoot, 1e-5, 'overshootFraction');
    approx(a.peakValue, 1 + exactOvershoot, 1e-5, 'peakValue');
    assert.equal(a.peakTimeMs, 222);
    assert.equal(a.settlingMs, 818);
  });

  it('solves critically damped springs with zero overshoot and exact closed form', () => {
    const params: SpringParams = { stiffness: 256, damping: 32, mass: 1, velocity: 0 };
    const analysisRes = analyzeSpring(params);
    if (!analysisRes.ok) assert.fail(`Unexpected error: ${analysisRes.error}`);

    assert.equal(analysisRes.value.regime, 'critical');
    approx(analysisRes.value.zeta, 1, 1e-9, 'zeta');
    assert.equal(analysisRes.value.hasOvershoot, false);
    assert.equal(analysisRes.value.overshootFraction, 0);
    assert.equal(analysisRes.value.settlingMs, 651);

    // Exact analytical check: x(t) = 1 - (1 + 16t) * exp(-16t)
    const sampleTimes: number[] = [0, 0.05, 0.1, 0.25, 0.5];
    for (let i = 0; i < sampleTimes.length; i += 1) {
      const t = sampleTimes[i];
      const stRes = evaluateSpring(params, t);
      if (!stRes.ok) assert.fail(`Unexpected error: ${stRes.error}`);
      const expected = 1 - (1 + 16 * t) * Math.exp(-16 * t);
      approx(stRes.value.position, expected, 1e-9, `critical x(${t})`);
    }
  });

  it('solves overdamped springs with monotonic approach and zero overshoot', () => {
    const params: SpringParams = { stiffness: 160, damping: 48, mass: 1, velocity: 0 };
    const analysisRes = analyzeSpring(params);
    if (!analysisRes.ok) assert.fail(`Unexpected error: ${analysisRes.error}`);

    assert.equal(analysisRes.value.regime, 'overdamped');
    assert.ok(analysisRes.value.zeta > 1.8);
    assert.equal(analysisRes.value.hasOvershoot, false);
    assert.equal(analysisRes.value.overshootFraction, 0);
    assert.equal(analysisRes.value.settlingMs, 1940);

    let prev = -1;
    const times: number[] = [0, 0.05, 0.15, 0.3, 0.6, 1.0, 1.5, 2.0];
    for (let i = 0; i < times.length; i += 1) {
      const stRes = evaluateSpring(params, times[i]);
      if (!stRes.ok) assert.fail(`Unexpected error: ${stRes.error}`);
      assert.ok(stRes.value.position >= prev, `non-monotonic at t=${times[i]}`);
      assert.ok(stRes.value.position <= 1.000001, `overshot at t=${times[i]}`);
      prev = stRes.value.position;
    }
  });

  it('preserves exact initial conditions x(0) = 0 and v(0) = v0 across all regimes', () => {
    const cases: SpringParams[] = [
      { stiffness: 300, damping: 20, mass: 1, velocity: 5 },
      { stiffness: 300, damping: 20, mass: 1, velocity: -4 },
      { stiffness: 256, damping: 32, mass: 1, velocity: 6 },
      { stiffness: 160, damping: 48, mass: 1, velocity: -3 },
    ];
    for (let i = 0; i < cases.length; i += 1) {
      const params = cases[i];
      const stRes = evaluateSpring(params, 0);
      if (!stRes.ok) assert.fail(`Unexpected error: ${stRes.error}`);
      approx(stRes.value.position, 0, 1e-12, `x(0) case ${i}`);
      approx(stRes.value.velocity, params.velocity, 1e-9, `v(0) case ${i}`);
    }
  });

  it('matches finite-difference derivative dx/dt with analytical velocity', () => {
    const cases: SpringParams[] = [
      { stiffness: 400, damping: 12, mass: 1, velocity: 2 },
      { stiffness: 256, damping: 32, mass: 1, velocity: 3 },
      { stiffness: 160, damping: 48, mass: 1, velocity: -2 },
    ];
    const dt = 1e-6;
    const t = 0.12;
    for (let i = 0; i < cases.length; i += 1) {
      const p = cases[i];
      const sMid = evaluateSpring(p, t);
      const sMinus = evaluateSpring(p, t - dt);
      const sPlus = evaluateSpring(p, t + dt);
      if (!sMid.ok || !sMinus.ok || !sPlus.ok) {
        assert.fail('Unexpected evaluation error');
      }
      const fd = (sPlus.value.position - sMinus.value.position) / (2 * dt);
      approx(sMid.value.velocity, fd, 1e-4, `velocity derivative case ${i}`);
    }
  });

  it('ships 8 distinct valid presets and matches default Snappy UI', () => {
    assert.equal(PRESETS.length, 8);
    const matched = matchPreset(DEFAULT_PARAMS);
    assert.ok(matched !== null);
    assert.equal(matched.id, DEFAULT_PRESET_ID);

    for (let i = 0; i < PRESETS.length; i += 1) {
      const preset = PRESETS[i];
      const valid = validateSpringParams(preset.params);
      if (!valid.ok) assert.fail(`Preset ${preset.id} invalid: ${valid.error}`);
      const analysis = analyzeSpring(preset.params);
      if (!analysis.ok) assert.fail(`Preset ${preset.id} analysis failed: ${analysis.error}`);
      assert.ok(analysis.value.settlingMs >= 50 && analysis.value.settlingMs <= 10000);
    }
  });

  it('samples curves strictly from 0 to 1 with exact point count', () => {
    const res = sampleSpringCurve(DEFAULT_PARAMS, 24);
    if (!res.ok) assert.fail(`Unexpected error: ${res.error}`);
    assert.equal(res.value.length, 24);
    assert.equal(res.value[0].progress, 0);
    assert.equal(res.value[0].value, 0);
    assert.equal(res.value[23].progress, 1);
    assert.equal(res.value[23].value, 1);

    const maxOvershoot = Math.max(...res.value.map((pt) => pt.value));
    assert.ok(maxOvershoot > 1.09);
  });

  it('generates valid CSS linear(), @keyframes, Framer Motion, and SwiftUI outputs', () => {
    const easingRes = formatLinearEasing(DEFAULT_PARAMS, 16);
    if (!easingRes.ok) assert.fail(`Unexpected error: ${easingRes.error}`);
    assert.ok(easingRes.value.startsWith('linear(0, '));
    assert.ok(easingRes.value.endsWith(', 1)'));

    const linearRes = buildLinearCssSnippet(DEFAULT_PARAMS, 20, 'translateX');
    if (!linearRes.ok) assert.fail(`Unexpected error: ${linearRes.error}`);
    assert.ok(linearRes.value.includes('--spring-duration: 818ms;'));
    assert.ok(linearRes.value.includes('--spring-easing: linear('));
    assert.ok(linearRes.value.includes('prefers-reduced-motion: reduce'));

    const properties: AnimationProperty[] = [
      'translateX',
      'scalePop',
      'rotateSwing',
      'modalLiftY',
    ];
    for (let i = 0; i < properties.length; i += 1) {
      const kfRes = buildKeyframesCssSnippet(DEFAULT_PARAMS, 18, properties[i]);
      if (!kfRes.ok) assert.fail(`Unexpected error for ${properties[i]}: ${kfRes.error}`);
      assert.ok(kfRes.value.includes('@keyframes spring-'));
      assert.ok(kfRes.value.includes('0% {'));
      assert.ok(kfRes.value.includes('100% {'));
    }

    const framerRes = buildFramerSnippet(DEFAULT_PARAMS, 20);
    if (!framerRes.ok) assert.fail(`Unexpected error: ${framerRes.error}`);
    assert.ok(framerRes.value.includes('type: "spring"'));
    assert.ok(framerRes.value.includes('stiffness: 300'));
    assert.ok(framerRes.value.includes('damping: 20'));

    const swiftRes = buildSwiftUiSnippet(DEFAULT_PARAMS);
    if (!swiftRes.ok) assert.fail(`Unexpected error: ${swiftRes.error}`);
    assert.ok(swiftRes.value.includes('Animation.interpolatingSpring('));
    assert.ok(swiftRes.value.includes('Animation.spring('));

    const tabs: OutputTab[] = ['linear', 'keyframes', 'framer', 'swiftui'];
    for (let i = 0; i < tabs.length; i += 1) {
      const outRes = buildOutputCode(tabs[i], {
        ...DEFAULT_PARAMS,
        samples: 24,
        property: 'scalePop',
      });
      if (!outRes.ok) assert.fail(`buildOutputCode failed for ${tabs[i]}: ${outRes.error}`);
      assert.ok(outRes.value.length > 20);
    }
  });

  it('builds responsive SVG curve geometry with peak and settle markers', () => {
    const underRes = buildCurveGeometry(DEFAULT_PARAMS, 420, 240);
    if (!underRes.ok) assert.fail(`Unexpected error: ${underRes.error}`);
    assert.ok(underRes.value.curvePath.startsWith('M '));
    assert.ok(underRes.value.linearPath.startsWith('M '));
    assert.ok(underRes.value.peakPoint !== null);
    assert.equal(underRes.value.peakPoint.timeMs, 222);
    assert.equal(underRes.value.settlePoint.timeMs, 818);
    assert.ok(underRes.value.yMax >= 1.15);

    const critRes = buildCurveGeometry({ stiffness: 256, damping: 32, mass: 1, velocity: 0 });
    if (!critRes.ok) assert.fail(`Unexpected error: ${critRes.error}`);
    assert.equal(critRes.value.peakPoint, null);

    // Extreme wobble should expand yMax so curve stays inside SVG bounds
    const wobbleRes = buildCurveGeometry({ stiffness: 500, damping: 8, mass: 1, velocity: 2 });
    if (!wobbleRes.ok) assert.fail(`Unexpected error: ${wobbleRes.error}`);
    assert.ok(wobbleRes.value.peakPoint !== null);
    assert.ok(wobbleRes.value.yMax > wobbleRes.value.peakPoint.value);
  });

  it('accepts boundary parameters and rejects invalid or out-of-range inputs', () => {
    const minValid = analyzeSpring({
      stiffness: STIFFNESS_MIN,
      damping: DAMPING_MIN,
      mass: MASS_MIN,
      velocity: VELOCITY_MIN,
    });
    if (!minValid.ok) assert.fail(`Min bounds failed: ${minValid.error}`);

    const maxValid = analyzeSpring({
      stiffness: STIFFNESS_MAX,
      damping: DAMPING_MAX,
      mass: MASS_MAX,
      velocity: VELOCITY_MAX,
    });
    if (!maxValid.ok) assert.fail(`Max bounds failed: ${maxValid.error}`);

    const minSamples = validateSamples(SAMPLES_MIN);
    if (!minSamples.ok) assert.fail(`Min samples failed: ${minSamples.error}`);
    const maxSamples = validateSamples(SAMPLES_MAX);
    if (!maxSamples.ok) assert.fail(`Max samples failed: ${maxSamples.error}`);

    const badNan = validateSpringParams({ ...DEFAULT_PARAMS, stiffness: Number.NaN });
    assert.equal(badNan.ok, false);
    if (!badNan.ok) assert.equal(badNan.error, 'INVALID_NUMBER');

    const badK = validateSpringParams({ ...DEFAULT_PARAMS, stiffness: 10 });
    assert.equal(badK.ok, false);
    if (!badK.ok) assert.equal(badK.error, 'STIFFNESS_OUT_OF_RANGE');

    const badC = validateSpringParams({ ...DEFAULT_PARAMS, damping: 150 });
    assert.equal(badC.ok, false);
    if (!badC.ok) assert.equal(badC.error, 'DAMPING_OUT_OF_RANGE');

    const badM = validateSpringParams({ ...DEFAULT_PARAMS, mass: 0.05 });
    assert.equal(badM.ok, false);
    if (!badM.ok) assert.equal(badM.error, 'MASS_OUT_OF_RANGE');

    const badV = validateSpringParams({ ...DEFAULT_PARAMS, velocity: 25 });
    assert.equal(badV.ok, false);
    if (!badV.ok) assert.equal(badV.error, 'VELOCITY_OUT_OF_RANGE');

    const badSamplesLow = validateSamples(10);
    assert.equal(badSamplesLow.ok, false);
    if (!badSamplesLow.ok) assert.equal(badSamplesLow.error, 'SAMPLES_OUT_OF_RANGE');

    const badSamplesFloat = validateSamples(24.5);
    assert.equal(badSamplesFloat.ok, false);
    if (!badSamplesFloat.ok) assert.equal(badSamplesFloat.error, 'INVALID_NUMBER');

    assert.equal(clamp(Number.NaN, 1, 5), 1);
    assert.equal(trimNumber(-0.00001, 4), '0');
    assert.equal(trimNumber(1.25, 4), '1.25');
  });
});
