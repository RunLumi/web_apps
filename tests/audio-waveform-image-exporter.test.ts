import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ASPECT_PRESETS,
  DEMO_TRACKS,
  FLOOR_DBFS,
  MAX_AMPLITUDE_SCALE,
  MAX_BAR_GAP,
  MAX_BAR_WIDTH,
  MAX_CORNER_RADIUS,
  MAX_PLAYHEAD_PCT,
  MIN_AMPLITUDE_SCALE,
  MIN_BAR_GAP,
  MIN_BAR_WIDTH,
  MIN_CORNER_RADIUS,
  MIN_PLAYHEAD_PCT,
  PALETTE_PRESETS,
  WAVEFORM_STYLES,
  aggregateBuckets,
  buildDemoWaveform,
  buildWaveformSvg,
  computeAudioStats,
  computeBarRects,
  computeBucketCount,
  computeEnvelopeGeometry,
  computePlotArea,
  computeRadialSegments,
  computeRulerTicks,
  createDefaultConfig,
  escapeXml,
  formatTimecode,
  getAspectPreset,
  linearToDbfs,
  mixChannelsToMono,
  normalizeBuckets,
  resampleBuckets,
  validateWaveformConfig,
} from '../src/apps/audio-waveform-image-exporter/waveform.ts';

test('linearToDbfs and computeAudioStats match exact hand-calculated values', () => {
  assert.equal(linearToDbfs(1), 0);
  assert.equal(linearToDbfs(0), FLOOR_DBFS);
  assert.equal(linearToDbfs(-0.5), FLOOR_DBFS);
  assert.ok(Math.abs(linearToDbfs(0.5) - -6.0205999) < 0.001);

  const square = new Float32Array([0.5, -0.5, 0.5, -0.5]);
  const stats = computeAudioStats(square, 4, 1);
  assert.equal(stats.durationSec, 1);
  assert.equal(stats.sampleRate, 4);
  assert.equal(stats.channels, 1);
  assert.ok(Math.abs(stats.peakLinear - 0.5) < 1e-6);
  assert.ok(Math.abs(stats.rmsLinear - 0.5) < 1e-6);
  assert.ok(Math.abs(stats.peakDbfs - -6.0206) < 0.005);
  assert.ok(Math.abs(stats.rmsDbfs - -6.0206) < 0.005);
  assert.ok(Math.abs(stats.crestFactorDb) < 1e-4);

  // Sparse impulse has high crest factor: peak 1.0 (0 dBFS), rms sqrt(1/16)=0.25 (-12.04 dBFS)
  const impulse = new Float32Array(16);
  impulse[0] = 1;
  const impStats = computeAudioStats(impulse, 16, 2);
  assert.equal(impStats.peakLinear, 1);
  assert.equal(impStats.peakDbfs, 0);
  assert.ok(Math.abs(impStats.rmsLinear - 0.25) < 1e-6);
  assert.ok(Math.abs(impStats.rmsDbfs - -12.0412) < 0.01);
  assert.ok(Math.abs(impStats.crestFactorDb - 12.0412) < 0.01);

  const empty = computeAudioStats(new Float32Array(0), 48000, 2);
  assert.equal(empty.durationSec, 0);
  assert.equal(empty.peakDbfs, FLOOR_DBFS);
  assert.equal(empty.crestFactorDb, 0);
});

test('mixChannelsToMono averages stereo channels accurately', () => {
  const left = new Float32Array([1, 0.5, -0.5, 0]);
  const right = new Float32Array([0, -0.5, -0.5, 1]);
  const mono = mixChannelsToMono([left, right]);
  assert.equal(mono.length, 4);
  assert.ok(Math.abs(mono[0] - 0.5) < 1e-6);
  assert.ok(Math.abs(mono[1] - 0) < 1e-6);
  assert.ok(Math.abs(mono[2] - -0.5) < 1e-6);
  assert.ok(Math.abs(mono[3] - 0.5) < 1e-6);
  assert.equal(mixChannelsToMono([]).length, 0);
});

test('aggregateBuckets, normalizeBuckets, and resampleBuckets preserve energy bounds', () => {
  const samples = new Float32Array([0.1, -0.2, 0.3, -0.4, 0.5, -0.5, 0.2, -0.1]);
  const raw = aggregateBuckets(samples, 4, false);
  assert.equal(raw.length, 4);
  assert.ok(Math.abs(raw[0].peak - 0.2) < 1e-6);
  assert.ok(Math.abs(raw[1].peak - 0.4) < 1e-6);
  assert.ok(Math.abs(raw[2].peak - 0.5) < 1e-6);
  assert.ok(Math.abs(raw[3].peak - 0.2) < 1e-6);

  const norm = normalizeBuckets(raw);
  const maxPeak = Math.max(...norm.map((b) => b.peak));
  assert.ok(Math.abs(maxPeak - 1) < 1e-6);
  assert.ok(Math.abs(norm[0].peak - 0.4) < 1e-6);

  const resampled = resampleBuckets(raw, 24, true);
  assert.equal(resampled.length, 24);
  for (const b of resampled) {
    assert.ok(b.peak >= 0 && b.peak <= 1);
    assert.ok(b.rms >= 0 && b.rms <= b.peak + 1e-6);
  }
});

test('all 3 demo tracks are deterministic and report realistic audio stats', () => {
  assert.equal(DEMO_TRACKS.length, 3);
  assert.equal(ASPECT_PRESETS.length, 5);
  assert.equal(PALETTE_PRESETS.length, 8);
  assert.equal(WAVEFORM_STYLES.length, 5);

  for (const meta of DEMO_TRACKS) {
    const a = buildDemoWaveform(meta.id);
    const b = buildDemoWaveform(meta.id);
    assert.equal(a.stats.durationSec, meta.durationSec);
    assert.equal(a.stats.sampleRate, meta.sampleRate);
    assert.equal(a.stats.channels, meta.channels);
    assert.equal(a.sourceBuckets.length, b.sourceBuckets.length);
    assert.equal(a.stats.peakDbfs, b.stats.peakDbfs);
    assert.equal(a.stats.rmsDbfs, b.stats.rmsDbfs);
    assert.ok(a.stats.peakDbfs < 0 && a.stats.peakDbfs > -12);
    assert.ok(a.stats.rmsDbfs < a.stats.peakDbfs);
    assert.ok(a.stats.crestFactorDb > 3 && a.stats.crestFactorDb < 20);
  }
});

test('exact worked example verification for podcast-intro on 16:9 canvas', () => {
  const demo = buildDemoWaveform('podcast-intro');
  const config = createDefaultConfig('Podcast Intro', 'Episode 01 · Demo');
  const aspect = getAspectPreset('16:9');
  const plot = computePlotArea(aspect, config);
  const bucketCount = computeBucketCount(plot.width, config.barWidth, config.barGap, config.style);
  const buckets = resampleBuckets(demo.sourceBuckets, bucketCount, config.normalize);
  const rects = computeBarRects(buckets, plot, config);
  const playedCount = rects.filter((r) => r.isPlayed).length;

  assert.equal(aspect.width, 1280);
  assert.equal(aspect.height, 720);
  assert.equal(plot.width, 1136);
  assert.equal(bucketCount, 114);
  assert.equal(rects.length, 114);
  assert.equal(playedCount, 48);
  assert.equal(formatTimecode(demo.stats.durationSec), '02:14');

  // Verify SVG output dimensions and bar count match
  const svg = buildWaveformSvg(buckets, demo.stats, config);
  assert.ok(svg.includes('viewBox="0 0 1280 720"'));
  assert.ok(svg.includes('gradientUnits="userSpaceOnUse"'));
  assert.ok(svg.includes('02:14'));
  assert.ok(!svg.includes('<title>'));
  assert.ok(!svg.includes('dir='));
});

test('geometry and SVG export work cleanly across all 5 styles and transparent mode', () => {
  const demo = buildDemoWaveform('beat-drop');
  for (const style of WAVEFORM_STYLES) {
    const config = {
      ...createDefaultConfig('Track <One> & "Two"', "Host's Cut"),
      style,
      transparentBg: style === 'radial',
    };
    const aspect = getAspectPreset(config.aspectId);
    const plot = computePlotArea(aspect, config);
    const count = computeBucketCount(plot.width, config.barWidth, config.barGap, style);
    const buckets = resampleBuckets(demo.sourceBuckets, count, config.normalize);

    if (style === 'mirror' || style === 'line') {
      const env = computeEnvelopeGeometry(buckets, plot, config);
      assert.equal(env.upperPoints.length, count);
      assert.ok(env.areaPath.startsWith('M '));
      assert.ok(env.linePath.startsWith('M '));
    } else if (style === 'radial') {
      const segs = computeRadialSegments(buckets, plot, config);
      assert.equal(segs.length, count);
      assert.ok(segs.every((s) => Number.isFinite(s.x1) && Number.isFinite(s.y2)));
    }

    const svg = buildWaveformSvg(buckets, demo.stats, config);
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(svg.endsWith('</svg>'));
    assert.ok(!svg.includes('<title>'));
    assert.ok(!svg.includes('dir='));
    assert.ok(svg.includes('Track &lt;One&gt; &amp; &quot;Two&quot;'));
    assert.ok(svg.includes('Host&apos;s Cut'));
    assert.ok(svg.includes('font-variant-numeric: tabular-nums'));

    if (config.transparentBg) {
      assert.ok(!svg.includes('fill="url(#wf-bg)"'));
    } else {
      assert.ok(svg.includes('fill="url(#wf-bg)"'));
    }
  }
});

test('computeRulerTicks and formatTimecode handle edges cleanly', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(134), '02:14');
  assert.equal(formatTimecode(3725), '1:02:05');
  assert.equal(formatTimecode(-5), '00:00');
  assert.equal(formatTimecode(Number.NaN), '00:00');

  const plot = { x: 72, y: 100, width: 1000, height: 400, centerY: 300 };
  const ticks = computeRulerTicks(120, plot, 4);
  assert.equal(ticks.length, 5);
  assert.equal(ticks[0].label, '00:00');
  assert.equal(ticks[2].label, '01:00');
  assert.equal(ticks[4].label, '02:00');
});

test('escapeXml escapes all five XML special characters', () => {
  assert.equal(escapeXml(`<tag attr="a&b">'c'</tag>`), '&lt;tag attr=&quot;a&amp;b&quot;&gt;&apos;c&apos;&lt;/tag&gt;');
});

test('validateWaveformConfig catches every invalid bound', () => {
  const base = createDefaultConfig('Test', 'Sub');
  assert.deepEqual(validateWaveformConfig(base), { ok: true });

  assert.deepEqual(validateWaveformConfig({ ...base, barWidth: MIN_BAR_WIDTH - 1 }), {
    ok: false,
    code: 'invalid_bar_width',
  });
  assert.deepEqual(validateWaveformConfig({ ...base, barWidth: MAX_BAR_WIDTH + 1 }), {
    ok: false,
    code: 'invalid_bar_width',
  });
  assert.deepEqual(validateWaveformConfig({ ...base, barGap: MIN_BAR_GAP - 1 }), {
    ok: false,
    code: 'invalid_bar_gap',
  });
  assert.deepEqual(validateWaveformConfig({ ...base, barGap: MAX_BAR_GAP + 1 }), {
    ok: false,
    code: 'invalid_bar_gap',
  });
  assert.deepEqual(validateWaveformConfig({ ...base, cornerRadius: MIN_CORNER_RADIUS - 1 }), {
    ok: false,
    code: 'invalid_corner_radius',
  });
  assert.deepEqual(validateWaveformConfig({ ...base, cornerRadius: MAX_CORNER_RADIUS + 1 }), {
    ok: false,
    code: 'invalid_corner_radius',
  });
  assert.deepEqual(validateWaveformConfig({ ...base, amplitudeScale: MIN_AMPLITUDE_SCALE - 0.1 }), {
    ok: false,
    code: 'invalid_amplitude_scale',
  });
  assert.deepEqual(validateWaveformConfig({ ...base, amplitudeScale: MAX_AMPLITUDE_SCALE + 0.1 }), {
    ok: false,
    code: 'invalid_amplitude_scale',
  });
  assert.deepEqual(validateWaveformConfig({ ...base, playheadPct: MIN_PLAYHEAD_PCT - 1 }), {
    ok: false,
    code: 'invalid_playhead',
  });
  assert.deepEqual(validateWaveformConfig({ ...base, playheadPct: MAX_PLAYHEAD_PCT + 1 }), {
    ok: false,
    code: 'invalid_playhead',
  });
  assert.deepEqual(validateWaveformConfig({ ...base, playheadPct: Number.NaN }), {
    ok: false,
    code: 'invalid_playhead',
  });
});
