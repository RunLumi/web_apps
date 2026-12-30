import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateVideo, formatDuration } from '../src/apps/video-storage-calculator/video.ts';

test('float error never takes a second off a whole duration', () => {
  // 1.5 GB at 70% and 1 Mbps is 8,400 s, computed as 8399.999999999998
  const card = calculateVideo({
    mode: 'duration',
    storageValue: 1.5,
    storageUnit: 'GB',
    usablePercent: 70,
    videoBitrateMbps: 1,
    audioBitrateKbps: 0,
  });
  if (!card.ok || card.value.mode !== 'duration') assert.fail('expected a duration result');
  assert.equal(card.value.formattedMaxDuration, '02:20:00');
  // a real fraction of a second is still cut off, and bad input still reads as zero
  assert.equal(formatDuration(59.999), '00:00:59');
  assert.equal(formatDuration(Number.NaN), '00:00:00');
});

test('target bitrate mode refuses a video bitrate below the 0.01 Mbps the app accepts', () => {
  const run = (seconds: number, audioBitrateKbps = 0) =>
    calculateVideo({
      mode: 'bitrate',
      targetSizeValue: 1,
      targetSizeUnit: 'MB',
      hours: 0,
      minutes: 0,
      seconds,
      audioBitrateKbps,
      clipCount: 1,
    });

  // 1 MB over 800 s is exactly 10 kbps
  assert.equal(run(800).ok, true);
  assert.deepEqual(run(801), { ok: false, error: 'videoBitrateTooLow' });
  // shown as "0.000 Mbps" before the fix
  assert.deepEqual(run(36_000), { ok: false, error: 'videoBitrateTooLow' });
  assert.deepEqual(run(800, 10), { ok: false, error: 'audioExceedsBudget' });
});
