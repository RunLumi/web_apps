import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CHANNELS,
  CHANNEL_IDS,
  DEFAULT_MASTER_VOLUME,
  DEFAULT_SCENE_ID,
  DEFAULT_WARMTH,
  FADE_OUT_WINDOW_SEC,
  MAX_WARMTH_CUTOFF_HZ,
  MIN_WARMTH_CUTOFF_HZ,
  MIX_CODE_PREFIX,
  SCENES,
  SCENE_IDS,
  SLEEP_TIMER_PRESETS,
  buildSpectrumPreviewBars,
  clampInt,
  clampVolume,
  computeEffectiveChannelGain,
  computeEnergyRms,
  computeMixSummary,
  computePeakAmplitude,
  computeSleepFadeFactor,
  createDefaultMixState,
  createSceneMixState,
  detectActiveScene,
  estimateChannelLevel,
  formatCountdown,
  generateBrownNoise,
  generateCafeTexture,
  generateChannelBuffer,
  generateFireTexture,
  generatePinkNoise,
  generateRainTexture,
  getChannelSpec,
  parseMixCode,
  serializeMixCode,
  warmthToCutoffHz,
  type MixState,
} from '../src/apps/ambient-soundscape-mixer/mixer.ts';

describe('ambient-soundscape-mixer definitions', () => {
  it('defines 8 unique procedural channels and 6 curated scenes', () => {
    assert.equal(CHANNELS.length, 8);
    assert.equal(CHANNEL_IDS.length, 8);
    assert.equal(SCENES.length, 6);
    assert.equal(SCENE_IDS.length, 6);
    assert.deepEqual(SLEEP_TIMER_PRESETS, [0, 15, 25, 45, 60, 90]);

    const drone = getChannelSpec('drone');
    assert.equal(drone.noiseKind, 'drone');
    assert.deepEqual(drone.droneFreqsHz, [110, 164.81, 220]);
  });

  it('verifies the worked example for default Rainy Study scene', () => {
    const state: MixState = createDefaultMixState();
    assert.equal(DEFAULT_SCENE_ID, 'rainy-study');
    assert.equal(state.masterVolume, DEFAULT_MASTER_VOLUME);
    assert.equal(state.warmth, DEFAULT_WARMTH);

    const summary = computeMixSummary(state);
    assert.equal(summary.activeLayers, 5);
    assert.equal(summary.effectiveMasterPct, 70);
    assert.equal(summary.peakLayerVolume, 68);
    assert.equal(summary.activeSceneId, 'rainy-study');

    assert.equal(warmthToCutoffHz(35), 4831);
    assert.equal(warmthToCutoffHz(0), MAX_WARMTH_CUTOFF_HZ);
    assert.equal(warmthToCutoffHz(50), 2750);
    assert.equal(warmthToCutoffHz(100), MIN_WARMTH_CUTOFF_HZ);

    const rainGain = computeEffectiveChannelGain(
      getChannelSpec('rain'),
      state.channels.rain,
      state.masterVolume,
      1,
    );
    assert.ok(Math.abs(rainGain - 0.30517914) < 0.0005, `unexpected rainGain ${rainGain}`);

    const fadeAt5 = computeSleepFadeFactor(5, FADE_OUT_WINDOW_SEC);
    assert.ok(Math.abs(fadeAt5 - 0.1824255) < 0.0005, `unexpected fade@5 ${fadeAt5}`);

    const fadeAt2 = computeSleepFadeFactor(2, FADE_OUT_WINDOW_SEC);
    assert.ok(Math.abs(fadeAt2 - 0.0430755) < 0.0005, `unexpected fade@2 ${fadeAt2}`);

    const expectedCode = `${MIX_CODE_PREFIX}{"v":1,"c":[68,28,0,0,32,0,22,18],"m":0,"g":70,"w":35,"t":0}`;
    assert.equal(serializeMixCode(state), expectedCode);
  });
});

describe('DSP noise generators', () => {
  function meanAbsDelta(samples: Float32Array): number {
    if (samples.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < samples.length; i += 1) {
      total += Math.abs(samples[i] - samples[i - 1]);
    }
    return total / (samples.length - 1);
  }

  it('generates deterministic, normalized Voss-McCartney pink noise', () => {
    const a = generatePinkNoise(4096, 1011);
    const b = generatePinkNoise(4096, 1011);
    assert.equal(a.length, 4096);
    assert.deepEqual(a, b);
    assert.ok(computePeakAmplitude(a) <= 0.95);
    assert.ok(computeEnergyRms(a) > 0.1);
  });

  it('generates brown noise that is noticeably smoother than pink noise', () => {
    const pink = generatePinkNoise(8192, 6067);
    const brown = generateBrownNoise(8192, 7079);
    assert.equal(brown.length, 8192);
    assert.ok(computePeakAmplitude(brown) <= 0.95);
    assert.ok(computeEnergyRms(brown) > 0.1);
    assert.ok(
      meanAbsDelta(brown) < meanAbsDelta(pink) * 0.5,
      'brown noise should have lower sample-to-sample roughness than pink noise',
    );
  });

  it('generates bounded rain, cafe, fire, and looped buffers cleanly', () => {
    const rain = generateRainTexture(4096, 1011);
    const cafe = generateCafeTexture(4096, 4049);
    const fire = generateFireTexture(4096, 5059);
    const looped = generateChannelBuffer('rain-texture', 4096, 1011);

    const buffers: Float32Array[] = [rain, cafe, fire, looped];
    for (const buf of buffers) {
      assert.equal(buf.length, 4096);
      assert.ok(computePeakAmplitude(buf) <= 0.98);
      assert.ok(computeEnergyRms(buf) > 0.05);
    }

    assert.equal(generatePinkNoise(0).length, 0);
    assert.equal(generateBrownNoise(0).length, 0);
  });
});

describe('mix controls, timer fade, and scenes', () => {
  it('clamps values and computes sleep fade curves properly', () => {
    assert.equal(clampInt(12.6, 0, 100), 13);
    assert.equal(clampInt(Number.NaN, 5, 10), 5);
    assert.equal(clampVolume(-20), 0);
    assert.equal(clampVolume(150), 100);

    assert.equal(computeSleepFadeFactor(null), 1);
    assert.equal(computeSleepFadeFactor(30, 10), 1);
    assert.equal(computeSleepFadeFactor(10, 10), 1);
    assert.equal(computeSleepFadeFactor(0, 10), 0);
    assert.equal(computeSleepFadeFactor(-4, 10), 0);
    assert.ok(computeSleepFadeFactor(7, 10) > computeSleepFadeFactor(3, 10));
    assert.ok(computeSleepFadeFactor(3, 10) > computeSleepFadeFactor(1, 10));
  });

  it('formats countdowns cleanly across seconds, minutes, and hours', () => {
    assert.equal(formatCountdown(0), '00:00');
    assert.equal(formatCountdown(9), '00:09');
    assert.equal(formatCountdown(65), '01:05');
    assert.equal(formatCountdown(1500), '25:00');
    assert.equal(formatCountdown(3661), '1:01:01');
    assert.equal(formatCountdown(9.1), '00:10');
  });

  it('detects curated scenes and respects mute state', () => {
    const cafe = createSceneMixState('reading-cafe', 80, 25);
    assert.equal(detectActiveScene(cafe), 'reading-cafe');

    cafe.channels.cafe.muted = true;
    assert.equal(detectActiveScene(cafe), null);
    assert.equal(
      computeEffectiveChannelGain(getChannelSpec('cafe'), cafe.channels.cafe, 80, 1),
      0,
    );

    const silence = createSceneMixState('silence');
    const summary = computeMixSummary(silence);
    assert.equal(summary.activeLayers, 0);
    assert.equal(summary.effectiveMasterPct, 0);
    assert.equal(summary.totalEnergy, 0);
    assert.equal(summary.activeSceneId, 'silence');
  });
});

describe('mix snapshot serialization and parsing', () => {
  it('round-trips a custom muted mix and timer preset', () => {
    const state = createSceneMixState('cabin-fireplace', 64, 45);
    state.channels.wind.muted = true;
    state.channels.pink.volume = 17;
    state.warmth = 62;

    const code = serializeMixCode(state);
    assert.ok(code.startsWith(MIX_CODE_PREFIX));

    const res = parseMixCode(code);
    if (!res.ok) assert.fail(res.error);
    assert.deepEqual(res.state, state);
  });

  it('accepts raw JSON matching v1 schema and clamps out-of-bounds volumes', () => {
    const raw = '{"v":1,"c":[120,-5,50,0,0,0,0,25],"m":4,"g":150,"w":-10,"t":25}';
    const res = parseMixCode(raw);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.state.channels.rain.volume, 100);
    assert.equal(res.state.channels.wind.volume, 0);
    assert.equal(res.state.channels.ocean.muted, true);
    assert.equal(res.state.masterVolume, 100);
    assert.equal(res.state.warmth, 0);
    assert.equal(res.state.sleepMinutes, 25);
  });

  it('rejects empty, malformed, wrong-version, and invalid-shape codes', () => {
    const emptyRes = parseMixCode('   ');
    assert.equal(emptyRes.ok, false);
    if (!emptyRes.ok) assert.equal(emptyRes.error, 'empty');

    const jsonRes = parseMixCode(`${MIX_CODE_PREFIX}{bad json`);
    assert.equal(jsonRes.ok, false);
    if (!jsonRes.ok) assert.equal(jsonRes.error, 'invalid_json');

    const verPrefixRes = parseMixCode('LUMI-MIX2:{"v":2}');
    assert.equal(verPrefixRes.ok, false);
    if (!verPrefixRes.ok) assert.equal(verPrefixRes.error, 'invalid_version');

    const verBodyRes = parseMixCode(`${MIX_CODE_PREFIX}{"v":9,"c":[0,0,0,0,0,0,0,0]}`);
    assert.equal(verBodyRes.ok, false);
    if (!verBodyRes.ok) assert.equal(verBodyRes.error, 'invalid_version');

    const lenRes = parseMixCode(`${MIX_CODE_PREFIX}{"v":1,"c":[10,20]}`);
    assert.equal(lenRes.ok, false);
    if (!lenRes.ok) assert.equal(lenRes.error, 'invalid_format');

    const maskRes = parseMixCode(`${MIX_CODE_PREFIX}{"v":1,"c":[0,0,0,0,0,0,0,0],"m":999}`);
    assert.equal(maskRes.ok, false);
    if (!maskRes.ok) assert.equal(maskRes.error, 'invalid_format');

    const timerRes = parseMixCode(`${MIX_CODE_PREFIX}{"v":1,"c":[0,0,0,0,0,0,0,0],"t":13}`);
    assert.equal(timerRes.ok, false);
    if (!timerRes.ok) assert.equal(timerRes.error, 'invalid_format');
  });
});

describe('spectrum preview and level estimation', () => {
  it('computes bounded preview bars and attenuates highs when warmth rises', () => {
    const bright = createSceneMixState('brown-focus', 80, 0);
    bright.channels.pink.volume = 90;
    bright.warmth = 0;
    const warm = createSceneMixState('brown-focus', 80, 0);
    warm.channels.pink.volume = 90;
    warm.warmth = 100;

    const brightBars = buildSpectrumPreviewBars(bright, 24);
    const warmBars = buildSpectrumPreviewBars(warm, 24);
    assert.equal(brightBars.length, 24);
    assert.equal(warmBars.length, 24);
    for (const bar of brightBars) {
      assert.ok(bar >= 0 && bar <= 1);
    }
    assert.ok(warmBars[23] < brightBars[23], 'warmth should attenuate high-frequency bar');

    const silentBars = buildSpectrumPreviewBars(createSceneMixState('silence'), 24);
    for (const bar of silentBars) {
      assert.equal(bar, 0);
    }
  });

  it('estimates zero level when paused or muted and positive when playing', () => {
    const spec = getChannelSpec('ocean');
    assert.equal(
      estimateChannelLevel(spec, { volume: 70, muted: false }, 80, 30, 1.5, false),
      0,
    );
    assert.equal(
      estimateChannelLevel(spec, { volume: 70, muted: true }, 80, 30, 1.5, true),
      0,
    );
    const active = estimateChannelLevel(spec, { volume: 70, muted: false }, 80, 30, 1.5, true);
    assert.ok(active > 0 && active <= 1);
  });
});
