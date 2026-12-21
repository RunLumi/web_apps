import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HISTOGRAM_BINS,
  RESOLUTION_PRESETS,
  analyzeFrameRgba,
  buildHistogramAreaPath,
  buildHistogramPolyline,
  buildWebcamReport,
  classifyColorTempBias,
  classifyLightingGrade,
  computeAspectRatioLabel,
  computeMegapixels,
  computeRollingFps,
  estimateKelvinFromBias,
  evaluateCameraErrorCode,
  evaluateResolutionProbe,
  gcd,
  getResolutionPreset,
  serializeWebcamReport,
} from '../src/apps/webcam-resolution-fps-checker/webcamStats.ts';

describe('webcamStats — resolution & aspect ratio helpers', () => {
  it('computes gcd and aspect ratio labels accurately', () => {
    assert.equal(gcd(1920, 1080), 120);
    assert.equal(computeAspectRatioLabel(1920, 1080), '16:9');
    assert.equal(computeAspectRatioLabel(3840, 2160), '16:9');
    assert.equal(computeAspectRatioLabel(2560, 1440), '16:9');
    assert.equal(computeAspectRatioLabel(1280, 720), '16:9');
    assert.equal(computeAspectRatioLabel(640, 480), '4:3');
    assert.equal(computeAspectRatioLabel(1080, 1080), '1:1');
    assert.equal(computeAspectRatioLabel(0, 720), '0:0');
    assert.equal(computeAspectRatioLabel(-640, 480), '0:0');
  });

  it('computes megapixels and evaluates probe matches', () => {
    assert.equal(computeMegapixels(1920, 1080), 2.07);
    assert.equal(computeMegapixels(3840, 2160), 8.29);
    assert.equal(computeMegapixels(640, 480), 0.31);
    assert.equal(computeMegapixels(0, 480), 0);

    assert.equal(evaluateResolutionProbe(1920, 1080, 1920, 1080), 'exact');
    assert.equal(evaluateResolutionProbe(1920, 1080, 1280, 720), 'scaled-down');
    assert.equal(evaluateResolutionProbe(1280, 720, 1920, 1080), 'scaled-up');
  });

  it('exposes standard webcam resolution presets', () => {
    assert.equal(RESOLUTION_PRESETS.length, 5);
    assert.equal(getResolutionPreset('4k').width, 3840);
    assert.equal(getResolutionPreset('1440p').height, 1440);
    assert.equal(getResolutionPreset('1080p').width, 1920);
    assert.equal(getResolutionPreset('720p').width, 1280);
    assert.equal(getResolutionPreset('480p').height, 480);
  });
});

describe('webcamStats — worked example verification', () => {
  it('matches every exact figure from the EN/VI worked example', () => {
    assert.equal(gcd(1920, 1080), 120);
    assert.equal(computeAspectRatioLabel(1920, 1080), '16:9');
    assert.equal(computeMegapixels(1920, 1080), 2.07);

    const fps = computeRollingFps([0, 33.3, 66.7, 100.0]);
    assert.equal(fps.avgFrameMs, 33.3);
    assert.equal(fps.fps, 30.0);
    assert.equal(fps.samples, 3);

    const rgba = new Uint8ClampedArray([
      120, 120, 120, 255,
      140, 130, 120, 255,
      100, 110, 120, 255,
      160, 160, 160, 255,
    ]);
    const analysis = analyzeFrameRgba(rgba, 1, HISTOGRAM_BINS);
    assert.equal(analysis.sampleCount, 4);
    assert.equal(analysis.bins, 64);
    assert.equal(analysis.meanLuma, 130.0);
    assert.equal(analysis.meanR, 130.0);
    assert.equal(analysis.meanG, 130.0);
    assert.equal(analysis.meanB, 130.0);
    assert.equal(analysis.shadowCrushRatio, 0);
    assert.equal(analysis.highlightClipRatio, 0);
    assert.equal(analysis.warmCoolBias, 0);
    assert.equal(analysis.colorTempBias, 'neutral');
    assert.equal(analysis.estimatedKelvin, 5500);
    assert.equal(analysis.lightingGrade, 'balanced');
  });
});

describe('webcamStats — exposure, color bias & histogram analysis', () => {
  it('handles empty pixel buffers gracefully', () => {
    const empty = analyzeFrameRgba(new Uint8ClampedArray([]));
    assert.equal(empty.sampleCount, 0);
    assert.equal(empty.lumaHist.length, HISTOGRAM_BINS);
    assert.equal(empty.lightingGrade, 'underexposed');
    assert.equal(empty.estimatedKelvin, 5500);
  });

  it('detects underexposed frames and heavy shadow crush', () => {
    const darkPixels = new Uint8ClampedArray([
      5, 5, 5, 255,
      10, 10, 10, 255,
      12, 12, 12, 255,
      40, 40, 40, 255,
    ]);
    const res = analyzeFrameRgba(darkPixels);
    assert.equal(res.shadowCrushRatio, 0.75);
    assert.equal(res.highlightClipRatio, 0);
    assert.equal(res.lightingGrade, 'underexposed');
  });

  it('detects overexposed frames and highlight blowout', () => {
    const brightPixels = new Uint8ClampedArray([
      250, 250, 250, 255,
      245, 245, 245, 255,
      255, 255, 255, 255,
      220, 220, 220, 255,
    ]);
    const res = analyzeFrameRgba(brightPixels);
    assert.equal(res.highlightClipRatio, 0.75);
    assert.equal(res.shadowCrushRatio, 0);
    assert.equal(res.lightingGrade, 'overexposed');
  });

  it('classifies lighting grades across threshold boundaries', () => {
    assert.equal(classifyLightingGrade(130, 0.02, 0.02), 'balanced');
    assert.equal(classifyLightingGrade(90, 0.05, 0), 'slightly-dark');
    assert.equal(classifyLightingGrade(120, 0.2, 0), 'slightly-dark');
    assert.equal(classifyLightingGrade(60, 0.1, 0), 'underexposed');
    assert.equal(classifyLightingGrade(88, 0.3, 0), 'underexposed');
    assert.equal(classifyLightingGrade(205, 0, 0.05), 'overexposed');
    assert.equal(classifyLightingGrade(150, 0, 0.18), 'overexposed');
  });

  it('detects warm tungsten and cool daylight bias with Kelvin bounds', () => {
    const warmFrame = new Uint8ClampedArray([
      210, 145, 95, 255,
      195, 130, 85, 255,
    ]);
    const warm = analyzeFrameRgba(warmFrame);
    assert.equal(warm.colorTempBias, 'warm');
    assert.ok(warm.warmCoolBias > 0.045);
    assert.ok(warm.estimatedKelvin < 5000);

    const coolFrame = new Uint8ClampedArray([
      90, 135, 205, 255,
      100, 140, 215, 255,
    ]);
    const cool = analyzeFrameRgba(coolFrame);
    assert.equal(cool.colorTempBias, 'cool');
    assert.ok(cool.warmCoolBias < -0.045);
    assert.ok(cool.estimatedKelvin > 6000);

    assert.equal(classifyColorTempBias(0.01), 'neutral');
    assert.equal(estimateKelvinFromBias(1.5), 2900);
    assert.equal(estimateKelvinFromBias(-1.5), 8150);
  });

  it('builds valid histogram SVG polyline and area path strings', () => {
    const counts = [0, 5, 10, 3, 0];
    const poly = buildHistogramPolyline(counts, 10, 100, 50);
    const area = buildHistogramAreaPath(counts, 10, 100, 50);
    assert.ok(poly.includes('50,2'));
    assert.ok(area.startsWith('M 0,50 L '));
    assert.ok(area.endsWith('L 100,50 Z'));

    assert.equal(buildHistogramPolyline([], 10, 100, 50), '');
    assert.equal(buildHistogramAreaPath([], 10, 100, 50), '');
  });

  it('respects histogram sum invariant and pixel stride', () => {
    const pixels = new Uint8ClampedArray(16 * 4);
    for (let i = 0; i < 16; i += 1) {
      const v = i * 16;
      pixels[i * 4] = v;
      pixels[i * 4 + 1] = v;
      pixels[i * 4 + 2] = v;
      pixels[i * 4 + 3] = 255;
    }
    const res = analyzeFrameRgba(pixels, 2, 32);
    assert.equal(res.sampleCount, 8);
    assert.equal(res.bins, 32);
    const lumaSum = res.lumaHist.reduce((acc, n) => acc + n, 0);
    assert.equal(lumaSum, 8);
    assert.ok(res.dynamicRange > 150);
  });
});

describe('webcamStats — rolling FPS & report serialization', () => {
  it('computes rolling FPS, jitter, and filters invalid deltas', () => {
    assert.equal(computeRollingFps([]).fps, 0);
    assert.equal(computeRollingFps([100]).fps, 0);

    const steady60 = [0, 16.67, 33.33, 50.0, 66.67];
    const m = computeRollingFps(steady60);
    assert.equal(m.fps, 60.0);
    assert.equal(m.avgFrameMs, 16.7);
    assert.ok(m.jitterMs < 0.2);

    const noisy = [0, 20, 15, 2500, 2520, 2540];
    const nm = computeRollingFps(noisy);
    assert.equal(nm.samples, 3);
    assert.equal(nm.fps, 50.0);
  });

  it('builds and serializes a structured JSON diagnostic report', () => {
    const analysis = analyzeFrameRgba(
      new Uint8ClampedArray([120, 120, 120, 255, 140, 140, 140, 255]),
    );
    const report = buildWebcamReport({
      source: 'camera',
      deviceLabel: 'Studio Cam 4K',
      targetPreset: getResolutionPreset('1080p'),
      actualWidth: 1280,
      actualHeight: 720,
      reportedFrameRate: 29.97,
      facingMode: 'user',
      mirrored: true,
      guideEnabled: true,
      fps: computeRollingFps([0, 33.3, 66.6, 100]),
      analysis,
      timestampIso: '2026-12-21T09:00:00.000Z',
    });

    assert.equal(report.tool, 'webcam-resolution-fps-checker');
    assert.equal(report.version, 1);
    assert.equal(report.probe.matchStatus, 'scaled-down');
    assert.equal(report.probe.aspectRatio, '16:9');
    assert.equal(report.probe.megapixels, 0.92);
    assert.equal(report.probe.reportedFrameRate, 30);
    assert.equal(report.overlays.mirrored, true);
    assert.equal(report.lighting.grade, 'balanced');

    const json = serializeWebcamReport(report);
    const parsed = JSON.parse(json) as typeof report;
    assert.equal(parsed.device, 'Studio Cam 4K');
    assert.equal(parsed.performance.measuredFps, 30);
  });

  it('classifies MediaDevices camera errors consistently', () => {
    assert.equal(evaluateCameraErrorCode({ name: 'NotAllowedError' }), 'not-allowed');
    assert.equal(evaluateCameraErrorCode({ name: 'PermissionDeniedError' }), 'not-allowed');
    assert.equal(evaluateCameraErrorCode({ name: 'NotFoundError' }), 'not-found');
    assert.equal(evaluateCameraErrorCode({ name: 'NotReadableError' }), 'not-readable');
    assert.equal(evaluateCameraErrorCode({ name: 'OverconstrainedError' }), 'overconstrained');
    assert.equal(evaluateCameraErrorCode({ name: 'NotSupportedError' }), 'unsupported');
    assert.equal(evaluateCameraErrorCode({ name: 'SomethingElse' }), 'unknown');
    assert.equal(evaluateCameraErrorCode(null), 'unknown');
  });
});
