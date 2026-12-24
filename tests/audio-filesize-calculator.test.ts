import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildDurationComparisonCsv,
  buildSizeComparisonCsv,
  compareFormats,
  csvEscape,
  estimateAudio,
  formatDuration,
  getMaxStorageValue,
  pickSizeUnit,
  pickTransferUnit,
  type ComparisonPresetId,
} from '../src/apps/audio-filesize-calculator/audio.ts';

const LABELS: Record<ComparisonPresetId, string> = {
  'wav-cd': 'WAV (CD 44.1kHz/16-bit)',
  'wav-48-24': 'WAV (48kHz/24-bit)',
  'flac-cd': 'FLAC (est., CD)',
  'mp3-320': 'MP3 320',
  'mp3-128': 'MP3 128',
  'aac-256': 'AAC 256',
  'opus-128': 'Opus 128',
  'opus-64': 'Opus 64',
};

test('CD-quality WAV 5 minutes matches worked example exactly', () => {
  const res = estimateAudio({
    mode: 'size',
    format: 'wav',
    sampleRate: 44100,
    bitDepth: 16,
    channels: 2,
    bitrateKbps: 128,
    hours: 0,
    minutes: 5,
    seconds: 0,
    fileCount: 1,
  });

  assert.equal(res.ok, true);
  if (!res.ok || res.value.mode !== 'size') return;

  assert.equal(res.value.bitsPerSecond, 1_411_200);
  assert.equal(res.value.bitrateKbps, 1411.2);
  assert.equal(res.value.bytesPerSecond, 176_400);
  assert.equal(res.value.totalBytes, 52_920_000);
  assert.equal(res.value.decimalMB, 52.92);
  assert.equal(Number(res.value.binaryMiB.toFixed(2)), 50.47);
  assert.equal(res.value.isLosslessEstimate, false);
  assert.equal(res.value.minTotalBytes, null);
  assert.equal(res.value.maxTotalBytes, null);
  assert.equal(res.value.comparison.length, 8);
});

test('MP3 128 kbps 5 minutes equals exactly 4.8 MB decimal', () => {
  const res = estimateAudio({
    mode: 'size',
    format: 'mp3',
    sampleRate: 44100,
    bitDepth: 16,
    channels: 2,
    bitrateKbps: 128,
    hours: 0,
    minutes: 5,
    seconds: 0,
    fileCount: 1,
  });

  assert.equal(res.ok, true);
  if (!res.ok || res.value.mode !== 'size') return;

  assert.equal(res.value.bitrateKbps, 128);
  assert.equal(res.value.totalBytes, 4_800_000);
  assert.equal(res.value.decimalMB, 4.8);
  assert.equal(Number(res.value.binaryMiB.toFixed(2)), 4.58);
});

test('FLAC and ALAC return estimated sizes with compression ranges', () => {
  const flacRes = estimateAudio({
    mode: 'size',
    format: 'flac',
    sampleRate: 44100,
    bitDepth: 16,
    channels: 2,
    bitrateKbps: 128,
    hours: 0,
    minutes: 5,
    seconds: 0,
    fileCount: 1,
  });

  assert.equal(flacRes.ok, true);
  if (!flacRes.ok || flacRes.value.mode !== 'size') return;

  assert.equal(flacRes.value.isLosslessEstimate, true);
  assert.equal(flacRes.value.ratioTypical, 0.55);
  assert.equal(flacRes.value.ratioMin, 0.4);
  assert.equal(flacRes.value.ratioMax, 0.7);
  assert.equal(Number(flacRes.value.decimalMB.toFixed(2)), 29.11);
  assert.equal(Math.round(flacRes.value.minTotalBytes ?? 0), Math.round(52_920_000 * 0.4));
  assert.equal(Math.round(flacRes.value.maxTotalBytes ?? 0), Math.round(52_920_000 * 0.7));
  assert.equal(flacRes.value.pcmBitsPerSecond, 1_411_200);

  const alacRes = estimateAudio({
    mode: 'size',
    format: 'alac',
    sampleRate: 44100,
    bitDepth: 16,
    channels: 2,
    bitrateKbps: 128,
    hours: 0,
    minutes: 5,
    seconds: 0,
    fileCount: 1,
  });

  assert.equal(alacRes.ok, true);
  if (!alacRes.ok || alacRes.value.mode !== 'size') return;

  assert.equal(alacRes.value.isLosslessEstimate, true);
  assert.equal(alacRes.value.ratioTypical, 0.58);
  assert.equal(Number(alacRes.value.decimalMB.toFixed(2)), 30.69);
});

test('multi-track multiplier scales total bytes while preserving per-file size', () => {
  const res = estimateAudio({
    mode: 'size',
    format: 'opus',
    sampleRate: 48000,
    bitDepth: 16,
    channels: 2,
    bitrateKbps: 64,
    hours: 0,
    minutes: 5,
    seconds: 0,
    fileCount: 10,
  });

  assert.equal(res.ok, true);
  if (!res.ok || res.value.mode !== 'size') return;

  assert.equal(res.value.perFileBytes, 2_400_000);
  assert.equal(res.value.totalBytes, 24_000_000);
  assert.equal(res.value.decimalMB, 24);
  assert.equal(Math.round(res.value.tracksPerGB), 417);
});

test('reverse duration mode calculates exact HH:MM:SS for storage budget', () => {
  // 4.8 MB of MP3 128 kbps => exactly 300 s (00:05:00)
  const mp3Res = estimateAudio({
    mode: 'duration',
    format: 'mp3',
    sampleRate: 44100,
    bitDepth: 16,
    channels: 2,
    bitrateKbps: 128,
    storageValue: 4.8,
    storageUnit: 'MB',
    fileCount: 1,
  });

  assert.equal(mp3Res.ok, true);
  if (!mp3Res.ok || mp3Res.value.mode !== 'duration') return;

  assert.equal(mp3Res.value.maxTotalSeconds, 300);
  assert.equal(mp3Res.value.formattedTotalDuration, '00:05:00');
  assert.equal(mp3Res.value.formattedPerFileDuration, '00:05:00');

  // 1 GB split across 2 episodes of 64 kbps Opus: 1e9 / 8000 = 125000 s total = 34:43:20
  const opusRes = estimateAudio({
    mode: 'duration',
    format: 'opus',
    sampleRate: 48000,
    bitDepth: 16,
    channels: 2,
    bitrateKbps: 64,
    storageValue: 1,
    storageUnit: 'GB',
    fileCount: 2,
  });

  assert.equal(opusRes.ok, true);
  if (!opusRes.ok || opusRes.value.mode !== 'duration') return;

  assert.equal(opusRes.value.maxTotalSeconds, 125_000);
  assert.equal(opusRes.value.maxPerFileSeconds, 62_500);
  assert.equal(opusRes.value.formattedTotalDuration, '34:43:20');
  assert.equal(opusRes.value.formattedPerFileDuration, '17:21:40');
});

test('comparison table includes all 8 required presets with accurate values', () => {
  const rows = compareFormats(300, 1);
  assert.deepEqual(
    rows.map((r) => r.id),
    ['wav-cd', 'wav-48-24', 'flac-cd', 'mp3-320', 'mp3-128', 'aac-256', 'opus-128', 'opus-64'],
  );

  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(byId['wav-cd'].decimalMB, 52.92);
  assert.equal(byId['wav-cd'].ratioVsCdWav, 1);
  assert.equal(byId['wav-48-24'].decimalMB, 86.4);
  assert.equal(byId['flac-cd'].isEstimate, true);
  assert.equal(Number(byId['flac-cd'].decimalMB.toFixed(2)), 29.11);
  assert.equal(byId['mp3-320'].decimalMB, 12);
  assert.equal(byId['mp3-128'].decimalMB, 4.8);
  assert.equal(byId['aac-256'].decimalMB, 9.6);
  assert.equal(byId['opus-128'].decimalMB, 4.8);
  assert.equal(byId['opus-64'].decimalMB, 2.4);
});

test('CSV export follows RFC-4180 escaping and includes all rows', () => {
  assert.equal(csvEscape('simple'), 'simple');
  assert.equal(csvEscape('a, b'), '"a, b"');
  assert.equal(csvEscape('say "hi"'), '"say ""hi"""');
  assert.equal(csvEscape('line1\nline2'), '"line1\nline2"');

  const rows = compareFormats(300, 1);
  const sizeCsv = buildSizeComparisonCsv(rows, LABELS, {
    format: 'Format',
    bitrateKbps: 'Bitrate (kbps)',
    decimalMB: 'Size (MB)',
    decimalGB: 'Size (GB)',
    binaryMiB: 'Size (MiB)',
    binaryGiB: 'Size (GiB)',
    vsCdWav: 'vs CD WAV',
  });
  const sizeLines = sizeCsv.split('\r\n');
  assert.equal(sizeLines.length, 9);
  assert.equal(
    sizeLines[0],
    'Format,Bitrate (kbps),Size (MB),Size (GB),Size (MiB),Size (GiB),vs CD WAV',
  );
  assert.ok(sizeLines[3].startsWith('"FLAC (est., CD)",'));
  assert.ok(sizeLines[5].includes(',128.0,4.80,'));

  const durRes = estimateAudio({
    mode: 'duration',
    format: 'mp3',
    sampleRate: 44100,
    bitDepth: 16,
    channels: 2,
    bitrateKbps: 128,
    storageValue: 4.8,
    storageUnit: 'MB',
    fileCount: 1,
  });
  assert.equal(durRes.ok, true);
  if (!durRes.ok || durRes.value.mode !== 'duration') return;
  const durCsv = buildDurationComparisonCsv(durRes.value.comparison, LABELS, {
    format: 'Format',
    bitrateKbps: 'Bitrate (kbps)',
    totalDuration: 'Total',
    perFileDuration: 'Per Track',
  });
  assert.equal(durCsv.split('\r\n').length, 9);
});

test('formatDuration handles large hour values cleanly', () => {
  assert.equal(formatDuration(0), '00:00:00');
  assert.equal(formatDuration(300), '00:05:00');
  assert.equal(formatDuration(3661), '01:01:01');
  assert.equal(formatDuration(360000), '100:00:00');
});

test('validation rejects invalid durations, storage, file counts, and audio settings', () => {
  assert.deepEqual(
    estimateAudio({
      mode: 'size',
      format: 'wav',
      sampleRate: 44100,
      bitDepth: 16,
      channels: 2,
      bitrateKbps: 128,
      hours: 0,
      minutes: 0,
      seconds: 0,
      fileCount: 1,
    }),
    { ok: false, error: 'durationZero' },
  );

  assert.deepEqual(
    estimateAudio({
      mode: 'size',
      format: 'wav',
      sampleRate: 44100,
      bitDepth: 16,
      channels: 2,
      bitrateKbps: 128,
      hours: 0,
      minutes: -1,
      seconds: 0,
      fileCount: 1,
    }),
    { ok: false, error: 'invalidDuration' },
  );

  assert.deepEqual(
    estimateAudio({
      mode: 'size',
      format: 'wav',
      sampleRate: 44100,
      bitDepth: 16,
      channels: 2,
      bitrateKbps: 128,
      hours: 10001,
      minutes: 0,
      seconds: 0,
      fileCount: 1,
    }),
    { ok: false, error: 'durationTooLong' },
  );

  assert.deepEqual(
    estimateAudio({
      mode: 'duration',
      format: 'mp3',
      sampleRate: 44100,
      bitDepth: 16,
      channels: 2,
      bitrateKbps: 128,
      storageValue: 0,
      storageUnit: 'GB',
      fileCount: 1,
    }),
    { ok: false, error: 'invalidStorage' },
  );

  assert.deepEqual(
    estimateAudio({
      mode: 'duration',
      format: 'mp3',
      sampleRate: 44100,
      bitDepth: 16,
      channels: 2,
      bitrateKbps: 128,
      storageValue: 1_000_001,
      storageUnit: 'GB',
      fileCount: 1,
    }),
    { ok: false, error: 'storageTooLarge' },
  );

  assert.deepEqual(
    estimateAudio({
      mode: 'size',
      format: 'mp3',
      sampleRate: 44100,
      bitDepth: 16,
      channels: 2,
      bitrateKbps: 128,
      hours: 0,
      minutes: 5,
      seconds: 0,
      fileCount: 0,
    }),
    { ok: false, error: 'invalidFileCount' },
  );

  assert.deepEqual(
    estimateAudio({
      mode: 'size',
      format: 'opus',
      sampleRate: 48000,
      bitDepth: 16,
      channels: 2,
      bitrateKbps: 320,
      hours: 0,
      minutes: 5,
      seconds: 0,
      fileCount: 1,
    }),
    { ok: false, error: 'invalidBitrate' },
  );

  assert.deepEqual(
    estimateAudio({
      mode: 'size',
      format: 'wav',
      sampleRate: 12345 as 44100,
      bitDepth: 16,
      channels: 2,
      bitrateKbps: 128,
      hours: 0,
      minutes: 5,
      seconds: 0,
      fileCount: 1,
    }),
    { ok: false, error: 'invalidSampleRate' },
  );
});

test('storage limit is 1 PB in both units, not 1,000,000 of whichever unit is picked', () => {
  const run = (storageValue: number, storageUnit: 'MB' | 'GB') =>
    estimateAudio({
      mode: 'duration',
      format: 'mp3',
      sampleRate: 44100,
      bitDepth: 16,
      channels: 2,
      bitrateKbps: 128,
      storageValue,
      storageUnit,
      fileCount: 1,
    });

  assert.equal(getMaxStorageValue('GB'), 1_000_000);
  assert.equal(getMaxStorageValue('MB'), 1_000_000_000);

  // 2,000,000 MB is only 2 TB: 2e12 bytes / 16,000 B/s = 125,000,000 s
  const twoTb = run(2_000_000, 'MB');
  assert.equal(twoTb.ok, true);
  if (!twoTb.ok || twoTb.value.mode !== 'duration') return;
  assert.equal(twoTb.value.maxTotalSeconds, 125_000_000);

  assert.equal(run(1_000_000_000, 'MB').ok, true);
  assert.deepEqual(run(1_000_000_001, 'MB'), { ok: false, error: 'storageTooLarge' });
  assert.equal(run(1_000_000, 'GB').ok, true);
  assert.deepEqual(run(1_000_001, 'GB'), { ok: false, error: 'storageTooLarge' });
});

test('durations that are exact on paper are not floored a second short', () => {
  // FLAC CD at 55% is 97,020 B/s; 9.702 MB is exactly 100 s but computes as 99.99999999999999.
  const res = estimateAudio({
    mode: 'duration',
    format: 'flac',
    sampleRate: 44100,
    bitDepth: 16,
    channels: 2,
    bitrateKbps: 128,
    storageValue: 9.702,
    storageUnit: 'MB',
    fileCount: 1,
  });
  assert.equal(res.ok, true);
  if (!res.ok || res.value.mode !== 'duration') return;
  assert.equal(res.value.formattedTotalDuration, '00:01:40');
  assert.equal(formatDuration(59.999), '00:00:59');
  assert.equal(formatDuration(Number.POSITIVE_INFINITY), '00:00:00');
});

test('size unit rolls over to GB/GiB when rounding reaches the next unit', () => {
  assert.equal(pickSizeUnit(999_994_000, 'decimal').isGiga, false);
  assert.equal(pickSizeUnit(999_999_999, 'decimal').isGiga, true);
  assert.equal(pickSizeUnit(1023 * 1_048_576, 'binary').isGiga, false);
  assert.equal(pickSizeUnit(1_073_741_000, 'binary').isGiga, true);
});

test('transfer time never rounds up to 60.0 s or 60.0 min', () => {
  assert.equal(pickTransferUnit(59.9), 'sec');
  assert.equal(pickTransferUnit(59.96), 'min');
  assert.equal(pickTransferUnit(3596), 'min');
  assert.equal(pickTransferUnit(3599), 'clock');
});

test('CSV uses the semicolon delimiter and decimal commas when the locale asks for them', () => {
  const layout = { delimiter: ';', decimal: ',' } as const;
  const labels = { ...LABELS, 'wav-cd': 'WAV (44,1 kHz; CD)' };
  const sizeLines = buildSizeComparisonCsv(
    compareFormats(300, 1),
    labels,
    {
      format: 'Format',
      bitrateKbps: 'kbps',
      decimalMB: 'MB',
      decimalGB: 'GB',
      binaryMiB: 'MiB',
      binaryGiB: 'GiB',
      vsCdWav: 'vs CD',
    },
    layout,
  ).split('\r\n');
  assert.equal(sizeLines[0], 'Format;kbps;MB;GB;MiB;GiB;vs CD');
  assert.equal(sizeLines[1], '"WAV (44,1 kHz; CD)";1411,2;52,92;0,0529;50,47;0,0493;100,0%');

  const res = estimateAudio({
    mode: 'duration',
    format: 'wav',
    sampleRate: 44100,
    bitDepth: 16,
    channels: 2,
    bitrateKbps: 128,
    storageValue: 1,
    storageUnit: 'GB',
    fileCount: 1,
  });
  assert.equal(res.ok, true);
  if (!res.ok || res.value.mode !== 'duration') return;
  const durLines = buildDurationComparisonCsv(
    res.value.comparison,
    LABELS,
    { format: 'Format', bitrateKbps: 'kbps', totalDuration: 'Total', perFileDuration: 'Track' },
    layout,
  ).split('\r\n');
  // 1e9 bytes / 176,400 B/s = 5,668.9 s = 01:34:28
  assert.equal(durLines[1], 'WAV (CD 44.1kHz/16-bit);1411,2;01:34:28;01:34:28');
});
