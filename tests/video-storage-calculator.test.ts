import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_VIDEO_STATE,
  VIDEO_PRESETS,
  buildComparisonCsv,
  buildComparisonRows,
  calculateVideo,
  csvEscape,
  formatCapacity,
  formatDuration,
  transferTime,
  type VideoPresetId,
} from '../src/apps/video-storage-calculator/video.ts';

const PRESET_LABELS: Record<VideoPresetId, string> = {
  'yt-1080p30': '1080p30 YouTube H.264',
  'stream-1080p60': '1080p60 Streaming / H.264',
  'yt-4k30': '4K30 YouTube H.264',
  'cam-4k60': '4K60 Camera XAVC/H.265',
  'prores-1080p30': '1080p30 ProRes 422',
  'prores-4k30-hq': '4K30 ProRes 422 HQ',
  'raw-4k30': '4K30 Raw / Cinema',
};

test('default 1-hour 40 Mbps + 192 kbps worked example matches exact figures', () => {
  const res = calculateVideo({
    mode: 'size',
    hours: DEFAULT_VIDEO_STATE.hours,
    minutes: DEFAULT_VIDEO_STATE.minutes,
    seconds: DEFAULT_VIDEO_STATE.seconds,
    videoBitrateMbps: DEFAULT_VIDEO_STATE.videoBitrateMbps,
    audioBitrateKbps: DEFAULT_VIDEO_STATE.audioBitrateKbps,
    clipCount: DEFAULT_VIDEO_STATE.clipCount,
  });

  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.mode, 'size');

  assert.equal(res.value.durationSeconds, 3600);
  assert.equal(res.value.totalBitrateMbps, 40.192);
  assert.equal(res.value.totalBitrateKbps, 40_192);
  assert.equal(res.value.bytesPerSecond, 5_024_000);
  assert.equal(res.value.mbPerMinute, 301.44);
  assert.equal(res.value.gbPerHour, 18.0864);
  assert.equal(res.value.totalBytes, 18_086_400_000);
  assert.equal(Number(res.value.decimalGB.toFixed(3)), 18.086);
  assert.equal(Number(res.value.decimalGB.toFixed(2)), 18.09);
  assert.equal(Number(res.value.decimalTB.toFixed(6)), 0.018086);
  assert.equal(Number(res.value.binaryGiB.toFixed(3)), 16.844);
  assert.equal(Number(res.value.binaryGiB.toFixed(2)), 16.84);
  assert.equal(Number((res.value.videoSharePercent + res.value.audioSharePercent).toFixed(6)), 100);

  const uploads = Object.fromEntries(
    res.value.uploadEstimates.map((item) => [item.speedMbps, item.seconds]),
  );
  assert.equal(Number(uploads[10].toFixed(2)), 14469.12);
  assert.equal(Number(uploads[50].toFixed(3)), 2893.824);
  assert.equal(Number(uploads[100].toFixed(3)), 1446.912);
  assert.equal(Number(uploads[1000].toFixed(4)), 144.6912);
  assert.equal(res.value.comparison.length, 7);
});

test('multi-clip multiplier scales total storage while keeping per-clip bytes accurate', () => {
  const res = calculateVideo({
    mode: 'size',
    hours: 0,
    minutes: 10,
    seconds: 0,
    videoBitrateMbps: 10,
    audioBitrateKbps: 0,
    clipCount: 4,
  });

  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.mode, 'size');

  // 10 Mbps * 600 s / 8 = 750 MB per clip, 3 GB total
  assert.equal(res.value.perClipBytes, 750_000_000);
  assert.equal(res.value.totalBytes, 3_000_000_000);
  assert.equal(res.value.decimalGB, 3);
  assert.equal(res.value.audioSharePercent, 0);
  assert.equal(res.value.videoSharePercent, 100);
});

test('reverse bitrate mode subtracts audio bitrate from target file-size budget', () => {
  // 25 MB decimal for 60 seconds = 3.333333... Mbps total; minus 128 kbps audio = 3.205333... Mbps video
  const res = calculateVideo({
    mode: 'bitrate',
    targetSizeValue: 25,
    targetSizeUnit: 'MB',
    hours: 0,
    minutes: 1,
    seconds: 0,
    audioBitrateKbps: 128,
    clipCount: 1,
  });

  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.mode, 'bitrate');

  assert.equal(res.value.targetTotalBytes, 25_000_000);
  assert.equal(res.value.perClipBudgetBytes, 25_000_000);
  assert.equal(Number(res.value.totalBitrateMbps.toFixed(3)), 3.333);
  assert.equal(Number(res.value.videoBitrateMbps.toFixed(3)), 3.205);
  assert.equal(Number(res.value.videoBitrateKbps.toFixed(1)), 3205.3);

  // Split 1 GiB across 2 clips of 10 minutes with 0 kbps audio
  const splitRes = calculateVideo({
    mode: 'bitrate',
    targetSizeValue: 1,
    targetSizeUnit: 'GiB',
    hours: 0,
    minutes: 10,
    seconds: 0,
    audioBitrateKbps: 0,
    clipCount: 2,
  });

  if (!splitRes.ok) assert.fail(splitRes.error);
  assert.equal(splitRes.value.mode, 'bitrate');
  assert.equal(splitRes.value.perClipBudgetBytes, 536_870_912);
  assert.equal(splitRes.value.videoBitrateMbps, splitRes.value.totalBitrateMbps);
  assert.equal(Number(splitRes.value.videoBitrateMbps.toFixed(3)), 7.158);
});

test('reverse bitrate mode flags when audio bitrate alone meets or exceeds budget', () => {
  // 1 MB over 120 seconds = 66.67 kbps total, less than 192 kbps audio
  const exceeds = calculateVideo({
    mode: 'bitrate',
    targetSizeValue: 1,
    targetSizeUnit: 'MB',
    hours: 0,
    minutes: 2,
    seconds: 0,
    audioBitrateKbps: 192,
    clipCount: 1,
  });
  assert.deepEqual(exceeds, { ok: false, error: 'audioExceedsBudget' });

  // Exact tie: 1.5 MB over 100 s = 120 kbps total vs 120 kbps audio -> zero video bitrate left
  const exactTie = calculateVideo({
    mode: 'bitrate',
    targetSizeValue: 1.5,
    targetSizeUnit: 'MB',
    hours: 0,
    minutes: 1,
    seconds: 40,
    audioBitrateKbps: 120,
    clipCount: 1,
  });
  assert.deepEqual(exactTie, { ok: false, error: 'audioExceedsBudget' });
});

test('duration mode calculates exact card recording time for decimal and usable percentages', () => {
  // 100 GB card at 100 Mbps (0 audio) = 12.5 MB/s = 8000 seconds = 02:13:20
  const exact = calculateVideo({
    mode: 'duration',
    storageValue: 100,
    storageUnit: 'GB',
    usablePercent: 100,
    videoBitrateMbps: 100,
    audioBitrateKbps: 0,
  });

  if (!exact.ok) assert.fail(exact.error);
  assert.equal(exact.value.mode, 'duration');
  assert.equal(exact.value.maxSeconds, 8000);
  assert.equal(exact.value.formattedMaxDuration, '02:13:20');
  assert.equal(exact.value.typicalUsableSeconds, 7440);
  assert.equal(exact.value.formattedTypicalUsableDuration, '02:04:00');

  // 128 GB card at 93% usable with 40 Mbps video + 192 kbps audio
  const card128 = calculateVideo({
    mode: 'duration',
    storageValue: 128,
    storageUnit: 'GB',
    usablePercent: 93,
    videoBitrateMbps: 40,
    audioBitrateKbps: 192,
  });

  if (!card128.ok) assert.fail(card128.error);
  assert.equal(card128.value.mode, 'duration');
  assert.equal(card128.value.rawStorageBytes, 128_000_000_000);
  assert.equal(card128.value.usableStorageBytes, 119_040_000_000);
  assert.equal(card128.value.maxSeconds, card128.value.typicalUsableSeconds);
  assert.equal(card128.value.formattedMaxDuration, '06:34:54');

  // 1 TB card with 1600 Mbps raw cinema (0 audio) = 200 MB/s = 5000 seconds = 01:23:20
  const raw1tb = calculateVideo({
    mode: 'duration',
    storageValue: 1,
    storageUnit: 'TB',
    usablePercent: 100,
    videoBitrateMbps: 1600,
    audioBitrateKbps: 0,
  });

  if (!raw1tb.ok) assert.fail(raw1tb.error);
  assert.equal(raw1tb.value.mode, 'duration');
  assert.equal(raw1tb.value.maxSeconds, 5000);
  assert.equal(raw1tb.value.formattedMaxDuration, '01:23:20');
});

test('codec comparison table includes all 7 curated presets with accurate math', () => {
  assert.deepEqual(
    VIDEO_PRESETS.map((p) => p.id),
    [
      'yt-1080p30',
      'stream-1080p60',
      'yt-4k30',
      'cam-4k60',
      'prores-1080p30',
      'prores-4k30-hq',
      'raw-4k30',
    ],
  );
  assert.deepEqual(
    VIDEO_PRESETS.map((p) => p.videoBitrateMbps),
    [8, 12, 40, 100, 147, 880, 1600],
  );

  const rows = buildComparisonRows(3600, 1, 128_000_000_000, 192);
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(Number(byId['yt-1080p30'].decimalGB.toFixed(3)), 3.686);
  assert.equal(Number(byId['yt-4k30'].decimalGB.toFixed(3)), 18.086);
  assert.equal(Number(byId['prores-1080p30'].decimalGB.toFixed(3)), 66.236);
  assert.equal(Number(byId['prores-4k30-hq'].decimalGB.toFixed(3)), 396.086);
  assert.equal(Number(byId['raw-4k30'].decimalGB.toFixed(3)), 720.086);
});

test('CSV export follows RFC-4180 escaping and includes all 7 codec rows', () => {
  assert.equal(csvEscape('plain'), 'plain');
  assert.equal(csvEscape('4K, HDR'), '"4K, HDR"');
  assert.equal(csvEscape('say "raw"'), '"say ""raw"""');
  assert.equal(csvEscape('line1\r\nline2'), '"line1\r\nline2"');

  const rows = buildComparisonRows(3600, 1, 128_000_000_000, 192);
  const csv = buildComparisonCsv(
    rows,
    { ...PRESET_LABELS, 'yt-4k30': '4K30, "YouTube" H.264' },
    {
      preset: 'Preset',
      videoMbps: 'Video (Mbps)',
      totalMbps: 'Total (Mbps)',
      mbPerMin: 'MB/min',
      gbPerHour: 'GB/hr',
      decimalGB: 'Size (GB)',
      binaryGiB: 'Size (GiB)',
      maxDuration: 'Max Duration',
    },
  );

  const lines = csv.split('\r\n');
  assert.equal(lines.length, 8);
  assert.equal(lines[0], 'Preset,Video (Mbps),Total (Mbps),MB/min,GB/hr,Size (GB),Size (GiB),Max Duration');
  assert.ok(lines[3].startsWith('"4K30, ""YouTube"" H.264",40.0,40.192,301.44,18.086,18.086,16.844,'));
});

test('formatDuration handles zero, standard values, and 100+ hours', () => {
  assert.equal(formatDuration(0), '00:00:00');
  assert.equal(formatDuration(-5), '00:00:00');
  assert.equal(formatDuration(3661), '01:01:01');
  assert.equal(formatDuration(360_000), '100:00:00');
});

test('validation rejects out-of-bounds and invalid inputs cleanly', () => {
  assert.deepEqual(
    calculateVideo({
      mode: 'size',
      hours: 0,
      minutes: 0,
      seconds: 0,
      videoBitrateMbps: 40,
      audioBitrateKbps: 192,
      clipCount: 1,
    }),
    { ok: false, error: 'durationZero' },
  );

  assert.deepEqual(
    calculateVideo({
      mode: 'size',
      hours: -1,
      minutes: 10,
      seconds: 0,
      videoBitrateMbps: 40,
      audioBitrateKbps: 192,
      clipCount: 1,
    }),
    { ok: false, error: 'invalidDuration' },
  );

  assert.deepEqual(
    calculateVideo({
      mode: 'size',
      hours: 10001,
      minutes: 0,
      seconds: 0,
      videoBitrateMbps: 40,
      audioBitrateKbps: 192,
      clipCount: 1,
    }),
    { ok: false, error: 'durationTooLong' },
  );

  assert.deepEqual(
    calculateVideo({
      mode: 'size',
      hours: 1,
      minutes: 0,
      seconds: 0,
      videoBitrateMbps: 0,
      audioBitrateKbps: 192,
      clipCount: 1,
    }),
    { ok: false, error: 'invalidVideoBitrate' },
  );

  assert.deepEqual(
    calculateVideo({
      mode: 'size',
      hours: 1,
      minutes: 0,
      seconds: 0,
      videoBitrateMbps: 40,
      audioBitrateKbps: -1,
      clipCount: 1,
    }),
    { ok: false, error: 'invalidAudioBitrate' },
  );

  assert.deepEqual(
    calculateVideo({
      mode: 'size',
      hours: 1,
      minutes: 0,
      seconds: 0,
      videoBitrateMbps: 40,
      audioBitrateKbps: 192,
      clipCount: 0,
    }),
    { ok: false, error: 'invalidClipCount' },
  );

  assert.deepEqual(
    calculateVideo({
      mode: 'bitrate',
      targetSizeValue: 0,
      targetSizeUnit: 'MB',
      hours: 0,
      minutes: 1,
      seconds: 0,
      audioBitrateKbps: 128,
      clipCount: 1,
    }),
    { ok: false, error: 'invalidTargetSize' },
  );

  assert.deepEqual(
    calculateVideo({
      mode: 'bitrate',
      targetSizeValue: 2_000_000,
      targetSizeUnit: 'GB',
      hours: 0,
      minutes: 1,
      seconds: 0,
      audioBitrateKbps: 128,
      clipCount: 1,
    }),
    { ok: false, error: 'targetSizeTooLarge' },
  );

  assert.deepEqual(
    calculateVideo({
      mode: 'duration',
      storageValue: 0,
      storageUnit: 'GB',
      usablePercent: 100,
      videoBitrateMbps: 40,
      audioBitrateKbps: 192,
    }),
    { ok: false, error: 'invalidStorage' },
  );

  assert.deepEqual(
    calculateVideo({
      mode: 'duration',
      storageValue: 2000,
      storageUnit: 'TB',
      usablePercent: 100,
      videoBitrateMbps: 40,
      audioBitrateKbps: 192,
    }),
    { ok: false, error: 'storageTooLarge' },
  );

  assert.deepEqual(
    calculateVideo({
      mode: 'duration',
      storageValue: 128,
      storageUnit: 'GB',
      usablePercent: 40,
      videoBitrateMbps: 40,
      audioBitrateKbps: 192,
    }),
    { ok: false, error: 'invalidUsablePercent' },
  );
});

test('video bitrate lower bound matches the 0.01 Mbps the error message states', () => {
  const run = (videoBitrateMbps: number) =>
    calculateVideo({
      mode: 'size',
      hours: 1,
      minutes: 0,
      seconds: 0,
      videoBitrateMbps,
      audioBitrateKbps: 0,
      clipCount: 1,
    });

  assert.equal(run(1).ok, true);
  assert.equal(run(0.01).ok, true);
  assert.deepEqual(run(0.009), { ok: false, error: 'invalidVideoBitrate' });
});

test('CSV export uses semicolons and decimal commas for locales that need them', () => {
  const rows = buildComparisonRows(3600, 1, 128_000_000_000, 192);
  const headers = {
    preset: 'Preset',
    videoMbps: 'Video',
    totalMbps: 'Total',
    mbPerMin: 'MB/min',
    gbPerHour: 'GB/h',
    decimalGB: 'GB',
    binaryGiB: 'GiB',
    maxDuration: 'Max; time',
  };
  const lines = buildComparisonCsv(rows, PRESET_LABELS, headers, { delimiter: ';', decimal: ',' }).split(
    '\r\n',
  );

  assert.equal(lines[0], 'Preset;Video;Total;MB/min;GB/h;GB;GiB;"Max; time"');
  assert.ok(lines[3].startsWith('4K30 YouTube H.264;40,0;40,192;301,44;18,086;18,086;16,844;'));
  assert.equal(csvEscape('a;b'), 'a;b');
  assert.equal(csvEscape('a,b', ';'), 'a,b');
});

test('upload times never round up to 60.0 of the smaller unit', () => {
  assert.deepEqual(transferTime(30), { unit: 's', value: 30 });
  assert.equal(transferTime(59.9).unit, 's');
  assert.deepEqual(transferTime(59.97), { unit: 'min', value: 59.97 / 60 });
  assert.equal(transferTime(3596).unit, 'min');
  // 00:59:59 of 10 Mbps video uploaded at 10 Mbps: "60.0 min" before the fix
  assert.deepEqual(transferTime(3599), { unit: 'clock', value: 3599 });
  assert.equal(formatDuration(transferTime(3599).value), '00:59:59');
  assert.equal(transferTime(3600).unit, 'clock');
});

test('copied summary writes the card capacity with the locale decimal separator', () => {
  assert.equal(formatCapacity('en', 1.5), '1.5');
  assert.equal(formatCapacity('fr', 1.5), '1,5');
  assert.equal(formatCapacity('de', 0.1), '0,1');
  assert.equal(formatCapacity('it', 128), '128');
  assert.equal(formatCapacity('en', 0.0000001), '0.0000001');
});
