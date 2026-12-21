import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BYTES_PER_MB,
  DEFAULT_MAX_VIDEO_KBPS,
  buildFfmpegCommand,
  buildOutputFileName,
  computeBitrateBudget,
  computeBpp,
  computeMaxDurationSec,
  computeScaledDimensions,
  formatDurationCompact,
  getPresetById,
  rateBppQuality,
  recommendAudioKbps,
  recommendTier,
  sanitizeShellFileName,
} from '../src/apps/discord-video-compressor/discordBudget.ts';

test('10 MB Discord Free preset worked example (30s, 128k audio, 5% overhead)', () => {
  const result = computeBitrateBudget({
    targetMb: 10,
    durationSec: 30,
    safetyMarginPct: 5,
    audioKbps: 128,
    tierId: '720p30',
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const b = result.budget;

  assert.equal(b.limitBytes, 10 * BYTES_PER_MB);
  assert.equal(b.overheadBytes, 500_000);
  assert.equal(b.safeBytes, 9_500_000);
  assert.ok(Math.abs(b.totalKbps - 2533.3333) < 0.01);
  assert.equal(b.audioKbps, 128);
  assert.equal(b.videoKbps, 2405);
  assert.equal(b.videoBytes, 9_018_750);
  assert.equal(b.audioBytes, 480_000);
  assert.equal(b.estimatedTotalBytes, 9_998_750);
  assert.equal(b.remainingHeadroomBytes, 1_250);
  assert.equal(b.clamped, false);
  assert.equal(b.tier.id, '720p30');
  assert.ok(Math.abs(b.bpp - 0.086986) < 0.0005);
  assert.equal(b.qualityRating, 'good');
  assert.equal(b.recommendedTier.id, '480p30');
  assert.ok(Math.abs(b.maxDurationSharpSec - 26.2721) < 0.01);
});

test('25 MB Discord Legacy / Boost preset (60s, 128k audio, 5% overhead)', () => {
  const preset = getPresetById('discord-25');
  assert.equal(preset.limitMb, 25);

  const result = computeBitrateBudget({
    targetMb: preset.limitMb,
    durationSec: 60,
    safetyMarginPct: preset.defaultSafetyMarginPct,
    audioKbps: 128,
    tierId: 'auto',
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const b = result.budget;

  assert.equal(b.safeBytes, 23_750_000);
  assert.ok(Math.abs(b.totalKbps - 3166.6667) < 0.01);
  assert.equal(b.videoKbps, 3039);
  assert.equal(b.recommendedTier.id, '720p30');
  assert.equal(b.tier.id, '720p30');
  assert.ok(b.bpp >= 0.10 && b.bpp < 0.15);
  assert.equal(b.qualityRating, 'sharp');
});

test('BPP quality rating thresholds and auto-resolution recommendation', () => {
  assert.equal(rateBppQuality(0.02), 'poor');
  assert.equal(rateBppQuality(0.0399), 'poor');
  assert.equal(rateBppQuality(0.04), 'fair');
  assert.equal(rateBppQuality(0.0699), 'fair');
  assert.equal(rateBppQuality(0.07), 'good');
  assert.equal(rateBppQuality(0.0999), 'good');
  assert.equal(rateBppQuality(0.1), 'sharp');
  assert.equal(rateBppQuality(0.1499), 'sharp');
  assert.equal(rateBppQuality(0.15), 'crisp');
  assert.equal(rateBppQuality(0.25), 'crisp');

  assert.equal(recommendTier(15_000).id, '1080p60');
  assert.equal(recommendTier(7_000).id, '1080p30');
  assert.equal(recommendTier(5_600).id, '720p60');
  assert.equal(recommendTier(3_000).id, '720p30');
  assert.equal(recommendTier(1_500).id, '480p30');
  assert.equal(recommendTier(500).id, '360p30');

  assert.ok(Math.abs(computeBpp(2764.8, 1280, 720, 30) - 0.1) < 0.0001);
});

test('mute mode allocates 100% of safe budget to video', () => {
  const withAudio = computeBitrateBudget({
    targetMb: 10,
    durationSec: 30,
    safetyMarginPct: 5,
    audioKbps: 160,
    muted: false,
  });
  const muted = computeBitrateBudget({
    targetMb: 10,
    durationSec: 30,
    safetyMarginPct: 5,
    audioKbps: 160,
    muted: true,
  });
  assert.equal(withAudio.ok, true);
  assert.equal(muted.ok, true);
  if (!withAudio.ok || !muted.ok) return;

  assert.equal(muted.budget.audioKbps, 0);
  assert.equal(muted.budget.audioBytes, 0);
  assert.equal(muted.budget.videoKbps - withAudio.budget.videoKbps, 160);
});

test('tiny clip clamps video bitrate and exposes remaining headroom', () => {
  const result = computeBitrateBudget({
    targetMb: 10,
    durationSec: 1,
    safetyMarginPct: 5,
    audioKbps: 160,
    tierId: 'auto',
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const b = result.budget;

  assert.equal(b.clamped, true);
  assert.equal(b.videoKbps, DEFAULT_MAX_VIDEO_KBPS);
  assert.ok(b.rawVideoKbps > DEFAULT_MAX_VIDEO_KBPS);
  assert.equal(b.videoBytes, 3_125_000);
  assert.equal(b.audioBytes, 20_000);
  assert.equal(b.overheadBytes, 500_000);
  assert.equal(b.remainingHeadroomBytes, 6_355_000);
  assert.equal(b.recommendedTier.id, '1080p60');
  assert.equal(b.qualityRating, 'crisp');
  const shareSum = b.videoShare + b.audioShare + b.overheadShare + b.headroomShare;
  assert.ok(Math.abs(shareSum - 1) < 1e-6);
});

test('long clip protects video from audio starvation', () => {
  const result = computeBitrateBudget({
    targetMb: 8,
    durationSec: 600,
    safetyMarginPct: 5,
    audioKbps: 160,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.budget.audioStarved, true);
  assert.ok(result.budget.videoKbps >= 50);
  assert.ok(result.budget.audioKbps < 160);
});

test('smart audio recommendation scales with total bitrate', () => {
  assert.equal(recommendAudioKbps(1000, true), 0);
  assert.equal(recommendAudioKbps(180), 64);
  assert.equal(recommendAudioKbps(450), 96);
  assert.equal(recommendAudioKbps(1200), 128);
  assert.equal(recommendAudioKbps(3000), 160);
});

test('computeScaledDimensions preserves aspect ratio and outputs even sizes', () => {
  const tier720 = { id: '720p30' as const, label: '720p30', width: 1280, height: 720, fps: 30, pixelsPerSecond: 1280 * 720 * 30 };
  const portrait = computeScaledDimensions(1080, 1920, tier720);
  assert.equal(portrait.width, 720);
  assert.equal(portrait.height, 1280);
  assert.equal(portrait.width % 2, 0);
  assert.equal(portrait.height % 2, 0);

  const small = computeScaledDimensions(641, 359, tier720);
  assert.equal(small.width % 2, 0);
  assert.equal(small.height % 2, 0);
  assert.ok(small.width <= 642 && small.height <= 360);
});

test('max duration calculator returns exact sharp-quality limit', () => {
  const tier720 = { id: '720p30' as const, label: '720p30', width: 1280, height: 720, fps: 30, pixelsPerSecond: 1280 * 720 * 30 };
  const maxSec = computeMaxDurationSec({
    targetMb: 10,
    safetyMarginPct: 5,
    audioKbps: 128,
    tier: tier720,
    qualityFloorBpp: 0.1,
  });
  assert.ok(Math.abs(maxSec - 26.2721) < 0.01);
});

test('2-pass FFmpeg commands generate valid bash and PowerShell variants', () => {
  const bashH264 = buildFfmpegCommand({
    inputName: 'clip.mp4',
    targetMb: 10,
    videoKbps: 2405,
    audioKbps: 128,
    width: 1280,
    height: 720,
    fps: 30,
    codec: 'h264',
    shell: 'bash',
    trimStartSec: 2.5,
    trimEndSec: 17.5,
    fullDurationSec: 30,
  });
  assert.ok(bashH264.includes('-c:v libx264'));
  assert.ok(bashH264.includes('-b:v 2405k'));
  assert.ok(bashH264.includes('-c:a aac -b:a 128k'));
  assert.ok(bashH264.includes('-movflags +faststart'));
  assert.ok(bashH264.includes('-pass 1'));
  assert.ok(bashH264.includes('-pass 2'));
  assert.ok(bashH264.includes('/dev/null'));
  assert.ok(bashH264.includes('-ss 2.50'));
  assert.ok(bashH264.includes('-t 15.00'));
  assert.ok(bashH264.includes('&& \\\n'));

  const psMutedVp9 = buildFfmpegCommand({
    inputName: 'my;bad"clip$.mov',
    targetMb: 25,
    videoKbps: 3039,
    audioKbps: 0,
    width: 1280,
    height: 720,
    fps: 30,
    codec: 'vp9',
    shell: 'powershell',
  });
  assert.ok(psMutedVp9.includes('-c:v libvpx-vp9'));
  assert.ok(psMutedVp9.includes('-an'));
  assert.ok(!psMutedVp9.includes('-c:a'));
  assert.ok(psMutedVp9.includes('NUL'));
  assert.ok(psMutedVp9.includes('if ($LASTEXITCODE -eq 0)'));
  assert.ok(!psMutedVp9.includes('my;bad'));
  assert.ok(psMutedVp9.includes('.webm'));
});

test('validation rejects invalid bounds cleanly', () => {
  assert.deepEqual(computeBitrateBudget({ targetMb: 0.1, durationSec: 30 }), {
    ok: false,
    error: 'invalid_target',
  });
  assert.deepEqual(computeBitrateBudget({ targetMb: 5000, durationSec: 30 }), {
    ok: false,
    error: 'invalid_target',
  });
  assert.deepEqual(computeBitrateBudget({ targetMb: 10, durationSec: 0 }), {
    ok: false,
    error: 'invalid_duration',
  });
  assert.deepEqual(computeBitrateBudget({ targetMb: 10, durationSec: 20_000 }), {
    ok: false,
    error: 'invalid_duration',
  });
  assert.deepEqual(computeBitrateBudget({ targetMb: 10, durationSec: 30, safetyMarginPct: 40 }), {
    ok: false,
    error: 'invalid_margin',
  });
  assert.deepEqual(computeBitrateBudget({ targetMb: 10, durationSec: 30, audioKbps: -10 as 0 }), {
    ok: false,
    error: 'invalid_audio',
  });
});

test('utility formatters and filename sanitization', () => {
  assert.equal(formatDurationCompact(26), '0:26');
  assert.equal(formatDurationCompact(125), '2:05');
  assert.equal(formatDurationCompact(3661), '1:01:01');
  assert.equal(buildOutputFileName('My Epic Clip.mov', 10, 'mp4'), 'my-epic-clip-10mb.mp4');
  assert.equal(buildOutputFileName('clip.mp4', 9.5, 'webm'), 'clip-9p5mb.webm');
  assert.equal(sanitizeShellFileName('a&b|c\nd.mp4', 'in.mp4'), 'abcd.mp4');
});
