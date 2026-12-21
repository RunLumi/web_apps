import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_PIP_CONFIG,
  INITIAL_RECORDER_STATE,
  MAX_PIP_BORDER_PX,
  MAX_PIP_MARGIN_PX,
  MAX_PIP_SIZE_PERCENT,
  MIN_PIP_BORDER_PX,
  MIN_PIP_MARGIN_PX,
  MIN_PIP_SIZE_PERCENT,
  buildTakeFilename,
  clampPipBorderWidth,
  clampPipMargin,
  clampPipSizePercent,
  computeAudioBitrateKbps,
  computeCoverCrop,
  computePipRect,
  estimateFileSizeBytes,
  estimateFileSizeMB,
  estimateRecordingRates,
  estimateTotalBitrateBps,
  evaluateCaptureErrorCode,
  formatDuration,
  getResolutionPreset,
  listCodecSupport,
  negotiateMimeType,
  recorderReducer,
  sanitizeTakeName,
} from '../src/apps/screen-webcam-recorder/recorder.ts';

describe('screen-webcam-recorder pure logic', () => {
  it('matches the worked example numbers exactly', () => {
    const totalBps = estimateTotalBitrateBps(5, true, false);
    assert.equal(totalBps, 5_128_000);

    const bytes60s = estimateFileSizeBytes(60, 5, true, false);
    assert.equal(bytes60s, 38_460_000);
    assert.equal(estimateFileSizeMB(60, 5, true, false), 38.46);

    const rates = estimateRecordingRates(5, true, false);
    assert.equal(rates.bytesPerSecond, 641_000);
    assert.equal(Number(rates.mbPerMinute.toFixed(2)), 38.46);

    const rect = computePipRect(1920, 1080, {
      ...DEFAULT_PIP_CONFIG,
      shape: 'circle',
      sizePercent: 22,
      marginPx: 28,
      corner: 'bottom-right',
    });
    assert.equal(rect.width, 238);
    assert.equal(rect.height, 238);
    assert.equal(rect.borderRadius, 119);
    assert.equal(rect.x, 1654);
    assert.equal(rect.y, 814);
  });

  it('computes PiP geometry across all corners and shapes', () => {
    const base = { ...DEFAULT_PIP_CONFIG, sizePercent: 20, marginPx: 20 };

    const tl = computePipRect(1280, 720, { ...base, corner: 'top-left', shape: 'circle' });
    assert.equal(tl.x, 20);
    assert.equal(tl.y, 20);
    assert.equal(tl.width, 144);
    assert.equal(tl.height, 144);

    const tr = computePipRect(1280, 720, { ...base, corner: 'top-right', shape: 'rectangle' });
    assert.equal(tr.width, 256);
    assert.equal(tr.height, 144);
    assert.equal(tr.borderRadius, 0);
    assert.equal(tr.x, 1280 - 20 - 256);
    assert.equal(tr.y, 20);

    const bl = computePipRect(1280, 720, { ...base, corner: 'bottom-left', shape: 'rounded' });
    assert.equal(bl.x, 20);
    assert.equal(bl.y, 720 - 20 - bl.height);
    assert.ok(bl.borderRadius > 0);
    assert.ok(bl.borderRadius < bl.height / 2);
  });

  it('clamps PiP bounds and handles extreme/invalid inputs safely', () => {
    assert.equal(clampPipSizePercent(2), MIN_PIP_SIZE_PERCENT);
    assert.equal(clampPipSizePercent(80), MAX_PIP_SIZE_PERCENT);
    assert.equal(clampPipSizePercent(Number.NaN), MIN_PIP_SIZE_PERCENT);

    assert.equal(clampPipMargin(-10), MIN_PIP_MARGIN_PX);
    assert.equal(clampPipMargin(400), MAX_PIP_MARGIN_PX);

    assert.equal(clampPipBorderWidth(-5), MIN_PIP_BORDER_PX);
    assert.equal(clampPipBorderWidth(50), MAX_PIP_BORDER_PX);

    const small = computePipRect(200, 120, {
      ...DEFAULT_PIP_CONFIG,
      sizePercent: 99,
      marginPx: 96,
      shape: 'circle',
    });
    assert.ok(small.width >= 40 && small.width <= 200);
    assert.ok(small.x >= 0 && small.y >= 0);

    const fallbackPreset = getResolutionPreset('unknown' as '1080p');
    assert.equal(fallbackPreset.id, '1080p');
  });

  it('calculates cover-crop rectangles without distortion', () => {
    // 16:9 video into square bubble should crop sides symmetrically
    const cropWide = computeCoverCrop(1920, 1080, 300, 300);
    assert.equal(cropWide.sy, 0);
    assert.equal(cropWide.sh, 1080);
    assert.equal(cropWide.sw, 1080);
    assert.equal(cropWide.sx, 420);

    // Portrait video into 16:9 destination should crop top/bottom symmetrically
    const cropTall = computeCoverCrop(720, 1280, 160, 90);
    assert.equal(cropTall.sx, 0);
    assert.equal(cropTall.sw, 720);
    assert.equal(cropTall.sh, 405);
    assert.equal(cropTall.sy, 437.5);
  });

  it('estimates audio bitrates and handles zero/negative duration', () => {
    assert.equal(computeAudioBitrateKbps(false, false), 0);
    assert.equal(computeAudioBitrateKbps(true, false), 128);
    assert.equal(computeAudioBitrateKbps(false, true), 64);
    assert.equal(computeAudioBitrateKbps(true, true), 192);

    assert.equal(estimateFileSizeBytes(0, 5, true, true), 0);
    assert.equal(estimateFileSizeBytes(-12, 5, true, true), 0);
    assert.equal(estimateFileSizeBytes(Number.NaN, 5, true, true), 0);
    assert.equal(estimateFileSizeBytes(10, 8, true, true), 10_240_000);
  });

  it('negotiates MIME codecs with preference and safe fallbacks', () => {
    const vp9Only = (mime: string) => mime === 'video/webm;codecs=vp9,opus';
    const autoWebm = negotiateMimeType(vp9Only, 'auto');
    assert.equal(autoWebm.extension, 'webm');
    assert.equal(autoWebm.mimeType, 'video/webm;codecs=vp9,opus');
    assert.equal(autoWebm.isFallback, false);

    const forcedMp4Fallback = negotiateMimeType(vp9Only, 'mp4');
    assert.equal(forcedMp4Fallback.extension, 'webm');
    assert.equal(forcedMp4Fallback.isFallback, true);

    const both = (mime: string) =>
      mime === 'video/mp4;codecs=avc1.42E01E,mp4a.40.2' || mime === 'video/webm;codecs=vp9,opus';
    assert.equal(negotiateMimeType(both, 'mp4').extension, 'mp4');
    assert.equal(negotiateMimeType(both, 'webm').extension, 'webm');
    assert.equal(negotiateMimeType(both, 'webm').isFallback, false);

    const none = negotiateMimeType(() => {
      throw new Error('boom');
    }, 'auto');
    assert.equal(none.mimeType, '');
    assert.equal(none.extension, 'webm');
    assert.equal(none.isFallback, true);

    const support = listCodecSupport(both);
    assert.equal(support.filter((item) => item.supported).length, 2);
  });

  it('formats durations cleanly across seconds, minutes, hours, and tenths', () => {
    assert.equal(formatDuration(0), '00:00');
    assert.equal(formatDuration(-5), '00:00');
    assert.equal(formatDuration(65.7), '01:05');
    assert.equal(formatDuration(65.7, true), '01:05.7');
    assert.equal(formatDuration(3729), '01:02:09');
  });

  it('sanitizes take names and generates safe filenames', () => {
    assert.equal(sanitizeTakeName('  Demo: Q4 / Product*  '), 'Demo-Q4-Product');
    assert.equal(sanitizeTakeName('***///'), 'recording');
    assert.equal(sanitizeTakeName('a'.repeat(100)).length, 60);

    assert.equal(
      buildTakeFilename('Take 1: Intro', 'webm', '2026-12-21T09:25:30.000Z'),
      'take-1-intro-20261221-0925.webm',
    );
    assert.equal(buildTakeFilename('Clip', 'mp4', 'not-a-date'), 'clip.mp4');
    assert.equal(buildTakeFilename('Clip', 'mp4'), 'clip.mp4');
  });

  it('enforces valid transitions in the recorder state reducer', () => {
    let state = INITIAL_RECORDER_STATE;
    // Ignored transitions from idle
    assert.deepEqual(recorderReducer(state, { type: 'PAUSE' }), state);
    assert.deepEqual(recorderReducer(state, { type: 'ELAPSED_TICK', deltaMs: 500 }), state);

    state = recorderReducer(state, { type: 'START_COUNTDOWN', seconds: 3 });
    assert.equal(state.phase, 'countdown');
    assert.equal(state.countdownRemaining, 3);

    state = recorderReducer(state, { type: 'COUNTDOWN_TICK' });
    assert.equal(state.countdownRemaining, 2);
    state = recorderReducer(state, { type: 'COUNTDOWN_TICK' });
    assert.equal(state.countdownRemaining, 1);
    state = recorderReducer(state, { type: 'COUNTDOWN_TICK' });
    assert.equal(state.phase, 'recording');

    state = recorderReducer(state, { type: 'ELAPSED_TICK', deltaMs: 1200 });
    assert.equal(state.elapsedMs, 1200);

    state = recorderReducer(state, { type: 'PAUSE' });
    assert.equal(state.phase, 'paused');
    // Time must not advance while paused
    state = recorderReducer(state, { type: 'ELAPSED_TICK', deltaMs: 800 });
    assert.equal(state.elapsedMs, 1200);

    state = recorderReducer(state, { type: 'RESUME' });
    assert.equal(state.phase, 'recording');
    state = recorderReducer(state, { type: 'ELAPSED_TICK', deltaMs: 300 });
    assert.equal(state.elapsedMs, 1500);

    state = recorderReducer(state, { type: 'BEGIN_STOP' });
    assert.equal(state.phase, 'stopping');

    state = recorderReducer(state, { type: 'STOP_COMPLETE' });
    assert.deepEqual(state, INITIAL_RECORDER_STATE);
  });

  it('maps media capture error objects to expected codes', () => {
    assert.equal(evaluateCaptureErrorCode({ name: 'NotAllowedError' }), 'not-allowed');
    assert.equal(evaluateCaptureErrorCode({ name: 'PermissionDeniedError' }), 'not-allowed');
    assert.equal(evaluateCaptureErrorCode({ name: 'NotFoundError' }), 'not-found');
    assert.equal(evaluateCaptureErrorCode({ name: 'NotReadableError' }), 'not-readable');
    assert.equal(evaluateCaptureErrorCode({ name: 'OverconstrainedError' }), 'overconstrained');
    assert.equal(evaluateCaptureErrorCode({ name: 'AbortError' }), 'aborted');
    assert.equal(evaluateCaptureErrorCode({ name: 'NotSupportedError' }), 'unsupported');
    assert.equal(evaluateCaptureErrorCode({ name: 'WeirdError' }), 'unknown');
    assert.equal(evaluateCaptureErrorCode(null), 'unknown');
  });
});
