import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_DURATION_SEC,
  DEMO_SAMPLE_RATE,
  MAX_CROSSFADE_MS,
  MAX_MICRO_FADE_MS,
  createDefaultConfig,
  dbToLinear,
  downsampleWaveform,
  encodeWavPcm,
  findNearestZeroCrossingFrame,
  formatTimestampMs,
  generateDemoMelodyTrack,
  parseTimestampMs,
  parseWavHeader,
  processTrimAudio,
  snapRangeToZeroCrossings,
  validateTrimConfig,
} from '../src/apps/audio-trimmer-cutter/trimDsp.ts';

test('formatTimestampMs and parseTimestampMs round-trip and reject malformed inputs', () => {
  assert.equal(formatTimestampMs(0), '00:00.000');
  assert.equal(formatTimestampMs(1.2), '00:01.200');
  assert.equal(formatTimestampMs(64.345), '01:04.345');
  assert.equal(formatTimestampMs(-2.5), '00:00.000');

  assert.equal(parseTimestampMs('00:01.200'), 1.2);
  assert.equal(parseTimestampMs('1:04.345'), 64.345);
  assert.equal(parseTimestampMs('02:30'), 150);
  assert.equal(parseTimestampMs('3.75'), 3.75);
  assert.equal(parseTimestampMs('0'), 0);

  assert.equal(parseTimestampMs(''), null);
  assert.equal(parseTimestampMs('-1.5'), null);
  assert.equal(parseTimestampMs('01:60.000'), null);
  assert.equal(parseTimestampMs('1:2:3'), null);
  assert.equal(parseTimestampMs('abc'), null);
});

test('generateDemoMelodyTrack creates deterministic 6s stereo clip scaled to -3.0 dBFS', () => {
  const a = generateDemoMelodyTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  const b = generateDemoMelodyTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);

  assert.equal(a.sampleRate, 44100);
  assert.equal(a.channels.length, 2);
  assert.equal(a.channels[0].length, 264600);
  assert.equal(a.channels[1].length, 264600);

  // Deterministic
  assert.equal(a.channels[0][12345], b.channels[0][12345]);
  assert.equal(a.channels[1][98765], b.channels[1][98765]);

  let peak = 0;
  for (const ch of a.channels) {
    for (let i = 0; i < ch.length; i++) {
      const v = Math.abs(ch[i]);
      if (v > peak) peak = v;
    }
  }
  assert.ok(Math.abs(peak - dbToLinear(-3.0)) < 1e-4, `Expected -3.0 dBFS peak, got ${peak}`);
});

test('validateTrimConfig enforces bounds for keep and cut modes', () => {
  const base = createDefaultConfig(6.0);
  assert.deepEqual(validateTrimConfig(base, 6.0), { ok: true });

  // Invalid mode
  assert.deepEqual(
    validateTrimConfig({ ...base, mode: 'bogus' as 'keep' }, 6.0),
    { ok: false, error: 'invalid_mode' },
  );

  // Invalid range
  assert.deepEqual(
    validateTrimConfig({ ...base, startSec: 3, endSec: 2 }, 6.0),
    { ok: false, error: 'invalid_range' },
  );
  assert.deepEqual(
    validateTrimConfig({ ...base, startSec: -0.1, endSec: 2 }, 6.0),
    { ok: false, error: 'invalid_range' },
  );
  assert.deepEqual(
    validateTrimConfig({ ...base, startSec: 1, endSec: 6.5 }, 6.0),
    { ok: false, error: 'invalid_range' },
  );

  // Too short selection
  assert.deepEqual(
    validateTrimConfig({ ...base, startSec: 1.0, endSec: 1.02 }, 6.0),
    { ok: false, error: 'selection_too_short' },
  );

  // Cut removes all
  assert.deepEqual(
    validateTrimConfig({ ...base, mode: 'cut', startSec: 0.01, endSec: 5.98 }, 6.0),
    { ok: false, error: 'cut_removes_all' },
  );

  // Crossfade and micro fade bounds
  assert.deepEqual(
    validateTrimConfig({ ...base, crossfadeMs: MAX_CROSSFADE_MS + 1 }, 6.0),
    { ok: false, error: 'invalid_crossfade' },
  );
  assert.deepEqual(
    validateTrimConfig({ ...base, fadeInMs: MAX_MICRO_FADE_MS + 1 }, 6.0),
    { ok: false, error: 'invalid_fade_in' },
  );
  assert.deepEqual(
    validateTrimConfig({ ...base, fadeOutMs: -1 }, 6.0),
    { ok: false, error: 'invalid_fade_out' },
  );

  // Normalize & bit depth
  assert.deepEqual(
    validateTrimConfig({ ...base, normalizeTargetDb: 1.0 }, 6.0),
    { ok: false, error: 'invalid_normalize_target' },
  );
  assert.deepEqual(
    validateTrimConfig({ ...base, bitDepth: 32 as 16 }, 6.0),
    { ok: false, error: 'invalid_bit_depth' },
  );
});

test('findNearestZeroCrossingFrame and snapRangeToZeroCrossings snap cleanly to crossings', () => {
  const sr = 1000;
  const len = 200;
  const ch = new Float32Array(len);
  // 10 Hz sine -> zero crossings every 50 samples (0, 50, 100, 150)
  for (let i = 0; i < len; i++) {
    ch[i] = Math.sin((2 * Math.PI * 10 * i) / sr);
  }

  const near50 = findNearestZeroCrossingFrame([ch], 54, 20);
  assert.equal(near50, 50);

  const near100 = findNearestZeroCrossingFrame([ch], 97, 20);
  assert.equal(near100, 100);

  const snapped = snapRangeToZeroCrossings([ch], sr, 0.054, 0.146, 25);
  assert.equal(snapped.startFrame, 50);
  assert.equal(snapped.endFrame, 150);
  assert.ok(Math.abs(snapped.startDeltaMs - (-4)) < 1e-6);
  assert.ok(Math.abs(snapped.endDeltaMs - 4) < 1e-6);
});

test('processTrimAudio Keep mode extracts exact range with micro fades and exact WAV sizes', () => {
  const demo = generateDemoMelodyTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  const cfg = createDefaultConfig(DEMO_DURATION_SEC); // keep 1.200s -> 4.800s (3.600s)

  const res = processTrimAudio(demo.channels, demo.sampleRate, cfg);

  assert.equal(res.mode, 'keep');
  assert.equal(res.sourceFrameCount, 264600);
  assert.equal(res.startFrame, 52920);
  assert.equal(res.endFrame, 211680);
  assert.equal(res.afterMetrics.frameCount, 158760);
  assert.ok(Math.abs(res.afterMetrics.durationSec - 3.6) < 1e-9);
  assert.equal(res.spliceFrame, null);
  assert.equal(res.crossfadeFrames, 0);

  // Micro fades anchor both endpoints strictly at 0.0
  assert.equal(res.processedChannels[0][0], 0);
  assert.equal(res.processedChannels[1][0], 0);
  assert.equal(res.processedChannels[0][res.afterMetrics.frameCount - 1], 0);
  assert.equal(res.processedChannels[1][res.afterMetrics.frameCount - 1], 0);

  const wav16 = encodeWavPcm(res.processedChannels, res.sampleRate, 16, true);
  const h16 = parseWavHeader(wav16);
  assert.equal(h16.bitsPerSample, 16);
  assert.equal(h16.numChannels, 2);
  assert.equal(h16.sampleRate, 44100);
  assert.equal(h16.totalBytes, 44 + 158760 * 2 * 2); // 635,084 bytes

  const wav24 = encodeWavPcm(res.processedChannels, res.sampleRate, 24, false);
  const h24 = parseWavHeader(wav24);
  assert.equal(h24.bitsPerSample, 24);
  assert.equal(h24.totalBytes, 44 + 158760 * 2 * 3); // 952,604 bytes
});

test('processTrimAudio Cut mode splices head + tail with equal-power crossfade smoothing', () => {
  const sr = 1000;
  const total = 1000;
  const sig = new Float32Array(total);
  sig.fill(0.5); // DC constant to verify equal-power crossfade envelope and lengths

  const cfgNoXf = {
    ...createDefaultConfig(1.0),
    mode: 'cut' as const,
    startSec: 0.3,
    endSec: 0.6,
    crossfadeMs: 0,
    fadeInMs: 0,
    fadeOutMs: 0,
  };
  const rNoXf = processTrimAudio([sig], sr, cfgNoXf);
  assert.equal(rNoXf.afterMetrics.frameCount, 700);
  assert.equal(rNoXf.crossfadeFrames, 0);
  assert.equal(rNoXf.spliceFrame, 300);

  const cfgXf = {
    ...cfgNoXf,
    crossfadeMs: 50, // 50 frames overlap
  };
  const rXf = processTrimAudio([sig], sr, cfgXf);
  assert.equal(rXf.crossfadeFrames, 50);
  assert.equal(rXf.afterMetrics.frameCount, 650); // 300 + 400 - 50
  assert.equal(rXf.spliceFrame, 275);

  // Midpoint of equal-power crossfade of constant 0.5 is 0.5*(cos(pi/4)+sin(pi/4)) ~= 0.7071
  const midSample = rXf.processedChannels[0][275];
  assert.ok(midSample > 0.69 && midSample < 0.72, `Unexpected crossfade mid: ${midSample}`);
});

test('processTrimAudio Cut mode removes leading or trailing segment cleanly', () => {
  const sr = 1000;
  const sig = new Float32Array(1000);
  for (let i = 0; i < 1000; i++) sig[i] = i / 1000;

  const cutHead = processTrimAudio([sig], sr, {
    ...createDefaultConfig(1.0),
    mode: 'cut',
    startSec: 0,
    endSec: 0.25,
    crossfadeMs: 40,
    fadeInMs: 0,
    fadeOutMs: 0,
  });
  assert.equal(cutHead.afterMetrics.frameCount, 750);
  assert.equal(cutHead.crossfadeFrames, 0);
  assert.equal(cutHead.spliceFrame, null);
  assert.ok(Math.abs(cutHead.processedChannels[0][0] - 0.25) < 1e-6);

  const cutTail = processTrimAudio([sig], sr, {
    ...createDefaultConfig(1.0),
    mode: 'cut',
    startSec: 0.8,
    endSec: 1.0,
    crossfadeMs: 40,
    fadeInMs: 0,
    fadeOutMs: 0,
  });
  assert.equal(cutTail.afterMetrics.frameCount, 800);
  assert.equal(cutTail.crossfadeFrames, 0);
  assert.equal(cutTail.spliceFrame, null);
  assert.ok(Math.abs(cutTail.processedChannels[0][799] - 0.799) < 1e-6);
});

test('Peak normalization scales output precisely to -1.0 dBFS with zero clipping', () => {
  const demo = generateDemoMelodyTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  const cfg = {
    ...createDefaultConfig(DEMO_DURATION_SEC),
    normalizeEnabled: true,
    normalizeTargetDb: -1.0,
  };
  const res = processTrimAudio(demo.channels, demo.sampleRate, cfg);

  assert.ok(Math.abs(res.afterMetrics.peakDbfs - (-1.0)) < 1e-3);
  assert.equal(res.afterMetrics.clippedSamples, 0);
  assert.ok(res.appliedGainDb > 1.5 && res.appliedGainDb < 4.0);
});

test('Worked example numbers check for 6.0s stereo demo clip', () => {
  const demo = generateDemoMelodyTrack(DEMO_SAMPLE_RATE, DEMO_DURATION_SEC);
  const keepCfg = createDefaultConfig(DEMO_DURATION_SEC); // 1.200s -> 4.800s
  const keepRes = processTrimAudio(demo.channels, demo.sampleRate, keepCfg);
  const cutRes = processTrimAudio(demo.channels, demo.sampleRate, {
    ...keepCfg,
    mode: 'cut',
    crossfadeMs: 25,
  });
  const normRes = processTrimAudio(demo.channels, demo.sampleRate, {
    ...keepCfg,
    normalizeEnabled: true,
  });

  // Verify exact deterministic counts
  assert.equal(keepRes.beforeMetrics.frameCount, 264600);
  assert.equal(keepRes.afterMetrics.frameCount, 158760);
  assert.equal(cutRes.crossfadeFrames, 1103);
  assert.equal(cutRes.afterMetrics.frameCount, 264600 - 158760 - 1103); // 104,737 frames
  assert.equal(normRes.afterMetrics.clippedSamples, 0);

  // Confirm waveform buckets length
  const wf = downsampleWaveform(keepRes.processedChannels, 120);
  assert.equal(wf.length, 120);
});

test('parseWavHeader rejects invalid or truncated buffers', () => {
  assert.throws(() => parseWavHeader(new Uint8Array(10)), /too short/);
  assert.throws(() => parseWavHeader(new Uint8Array(44)), /Invalid RIFF/);
});
