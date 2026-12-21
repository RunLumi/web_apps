import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_WAVEFORM_PEAKS,
  analyzeChannels,
  applyFades,
  buildFfmpegCommand,
  buildWaveformPeaks,
  createDefaultOptions,
  dbToLinear,
  downmixToMono,
  encodeWavPcm16,
  encodeWavPcm24,
  estimateFormatSizes,
  formatDuration,
  generateSampleChordWav,
  linearToDb,
  normalizePeakDb,
  parseWavHeader,
  processAudioPipeline,
  resampleLinear,
  slugifyFileName,
  validateOptions,
} from '../src/apps/audio-format-converter/audioConvert.ts';

test('generateSampleChordWav produces valid 3s stereo 44.1kHz 16-bit WAV', () => {
  const sample = generateSampleChordWav(44100, 3);
  assert.equal(sample.sampleRate, 44100);
  assert.equal(sample.channels.length, 2);
  assert.equal(sample.channels[0].length, 132300);
  assert.equal(sample.wavBytes.byteLength, 44 + 132300 * 2 * 2);

  const header = parseWavHeader(sample.wavBytes);
  assert.equal(header.formatCode, 1);
  assert.equal(header.channels, 2);
  assert.equal(header.sampleRate, 44100);
  assert.equal(header.bitsPerSample, 16);
  assert.equal(header.frameCount, 132300);
  assert.equal(header.durationSec, 3);
  assert.equal(header.bitrateKbps, 1411.2);
});

test('encodeWavPcm16 and encodeWavPcm24 round-trip headers cleanly', () => {
  const left = new Float32Array([0, 0.5, -0.5, 1, -1]);
  const right = new Float32Array([0, -0.25, 0.25, 0.75, -0.75]);

  const wav16 = encodeWavPcm16([left, right], 48000);
  assert.equal(wav16.byteLength, 44 + 5 * 2 * 2);
  const h16 = parseWavHeader(wav16);
  assert.equal(h16.channels, 2);
  assert.equal(h16.sampleRate, 48000);
  assert.equal(h16.bitsPerSample, 16);
  assert.equal(h16.frameCount, 5);
  assert.equal(h16.blockAlign, 4);

  const wav24 = encodeWavPcm24([left, right], 48000);
  assert.equal(wav24.byteLength, 44 + 5 * 2 * 3);
  const h24 = parseWavHeader(wav24);
  assert.equal(h24.channels, 2);
  assert.equal(h24.sampleRate, 48000);
  assert.equal(h24.bitsPerSample, 24);
  assert.equal(h24.frameCount, 5);
  assert.equal(h24.blockAlign, 6);
});

test('parseWavHeader skips extra JUNK chunk before data', () => {
  const base = encodeWavPcm16([new Float32Array([0.1, 0.2, 0.3, 0.4])], 44100);
  const junkChunk = new Uint8Array(12);
  junkChunk[0] = 'J'.charCodeAt(0);
  junkChunk[1] = 'U'.charCodeAt(0);
  junkChunk[2] = 'N'.charCodeAt(0);
  junkChunk[3] = 'K'.charCodeAt(0);
  const junkView = new DataView(junkChunk.buffer);
  junkView.setUint32(4, 4, true);

  const combined = new Uint8Array(base.byteLength + junkChunk.byteLength);
  combined.set(base.slice(0, 36), 0);
  combined.set(junkChunk, 36);
  combined.set(base.slice(36), 48);
  const view = new DataView(combined.buffer);
  view.setUint32(4, combined.byteLength - 8, true);

  const header = parseWavHeader(combined);
  assert.equal(header.channels, 1);
  assert.equal(header.sampleRate, 44100);
  assert.equal(header.frameCount, 4);
  assert.equal(header.dataOffset, 56);
});

test('parseWavHeader rejects invalid or truncated buffers', () => {
  assert.throws(() => parseWavHeader(new Uint8Array(10)), /short/i);
  const badSig = new Uint8Array(44);
  assert.throws(() => parseWavHeader(badSig), /RIFF|WAVE/i);
});

test('analyzeChannels computes peak, RMS, crest factor, and clipped samples', () => {
  const ch = new Float32Array([0, 0.5, -0.5, 1.0, -1.0]);
  const m = analyzeChannels([ch], 44100);
  assert.equal(m.channels, 1);
  assert.equal(m.frameCount, 5);
  assert.equal(m.peakLinear, 1.0);
  assert.ok(Math.abs(m.peakDbfs) < 0.001);
  assert.equal(m.clippedSamples, 2);
  assert.ok(m.rmsDbfs < m.peakDbfs);
  assert.ok(m.crestFactorDb > 0);

  const silent = analyzeChannels([new Float32Array(100)], 44100);
  assert.equal(silent.peakDbfs, -120);
  assert.equal(silent.rmsDbfs, -120);
  assert.equal(silent.clippedSamples, 0);
});

test('downmixToMono averages stereo channels accurately', () => {
  const left = new Float32Array([1, 0.5, -0.5, -1]);
  const right = new Float32Array([0, 0.5, 0.5, -1]);
  const mono = downmixToMono([left, right]);
  assert.equal(mono.length, 1);
  assert.deepEqual(Array.from(mono[0]), [0.5, 0.5, 0, -1]);
});

test('resampleLinear scales frame count and rejects non-positive rates', () => {
  const input = [new Float32Array(44100).fill(0.5)];
  const down = resampleLinear(input, 44100, 22050);
  assert.equal(down[0].length, 22050);
  assert.ok(Math.abs(down[0][100] - 0.5) < 1e-5);

  const up = resampleLinear(input, 22050, 44100);
  assert.equal(up[0].length, 88200);

  assert.throws(() => resampleLinear(input, 0, 44100));
  assert.throws(() => resampleLinear(input, 44100, -1));
});

test('applyFades smoothly attenuates clip edges', () => {
  const ones = new Float32Array(1000).fill(1);
  const faded = applyFades([ones], 1000, 0.1, 0.1);
  assert.equal(faded[0][0], 0);
  assert.ok(Math.abs(faded[0][500] - 1) < 1e-5);
  assert.equal(faded[0][999], 0);
  assert.ok(faded[0][50] > 0.45 && faded[0][50] < 0.55);
});

test('normalizePeakDb hits target ceiling and ignores silent buffers', () => {
  const quiet = [new Float32Array([0.25, -0.1, 0.05])];
  const res = normalizePeakDb(quiet, -1);
  const expectedPeak = dbToLinear(-1);
  const actualPeak = Math.max(...res.channels[0].map((v) => Math.abs(v)));
  assert.ok(Math.abs(actualPeak - expectedPeak) < 1e-5);
  assert.ok(Math.abs(res.peakAfterDb - -1) < 1e-5);
  assert.ok(res.appliedGainDb > 10);

  const silent = normalizePeakDb([new Float32Array(50)], -1);
  assert.equal(silent.appliedGainDb, 0);
  assert.equal(silent.peakBeforeDb, -120);
});

test('buildWaveformPeaks produces 120 normalized peaks in [0, 1]', () => {
  const sample = generateSampleChordWav(44100, 1);
  const peaks = buildWaveformPeaks(sample.channels, DEFAULT_WAVEFORM_PEAKS);
  assert.equal(peaks.length, 120);
  assert.ok(peaks.every((p) => p >= 0 && p <= 1));
  assert.ok(Math.max(...peaks) === 1);

  const empty = buildWaveformPeaks([new Float32Array(64)], 120);
  assert.equal(empty.length, 120);
  assert.ok(empty.every((p) => p === 0));
});

test('estimateFormatSizes matches worked example exactly (180s stereo 44.1kHz 192kbps)', () => {
  const est = estimateFormatSizes({
    durationSec: 180,
    sampleRate: 44100,
    channels: 2,
    selectedBitrateKbps: 192,
  });

  const byId = new Map(est.map((item) => [item.id, item]));
  const wav16 = byId.get('wav16')!;
  const wav24 = byId.get('wav24')!;
  const mp3 = byId.get('mp3')!;
  const ogg = byId.get('ogg')!;
  const m4a = byId.get('m4a')!;
  const webm = byId.get('webm')!;

  assert.equal(wav16.estimatedBytes, 31752044);
  assert.equal(wav16.bitrateKbps, 1411.2);
  assert.equal(wav24.estimatedBytes, 47628044);
  assert.equal(wav24.bitrateKbps, 2116.8);
  assert.equal(mp3.estimatedBytes, 4321024);
  assert.equal(ogg.estimatedBytes, 4322048);
  assert.equal(m4a.estimatedBytes, 4322048);
  assert.equal(webm.estimatedBytes, 4321536);

  assert.equal(mp3.compressionRatio.toFixed(2), '7.35');
  assert.equal((mp3.savingsFraction * 100).toFixed(1), '86.4');
  assert.equal(mp3.compat.podcast, 'yes');
  assert.equal(wav24.compat.podcast, 'no');
});

test('buildFfmpegCommand matches worked example and supports all codecs/options', () => {
  const mp3Cmd = buildFfmpegCommand({
    inputFileName: 'podcast-master.wav',
    outputBaseName: 'podcast-master',
    format: 'mp3',
    bitrateKbps: 192,
    bitrateMode: 'cbr',
    sampleRate: 44100,
    channelMode: 'keep',
    normalizeEnabled: true,
    normalizePeakDb: -1,
    fadeInSec: 0,
    fadeOutSec: 0,
    durationSec: 180,
  });
  assert.equal(
    mp3Cmd,
    'ffmpeg -i "podcast-master.wav" -af "loudnorm=I=-16:TP=-1.0:LRA=11" -ar 44100 -c:a libmp3lame -b:a 192k "podcast-master.mp3"',
  );

  const mp3Vbr = buildFfmpegCommand({
    inputFileName: 'take 1.wav',
    outputBaseName: 'take 1',
    format: 'mp3',
    bitrateKbps: 192,
    bitrateMode: 'vbr',
    sampleRate: 48000,
    channelMode: 'mono',
    normalizeEnabled: false,
    normalizePeakDb: -1,
    fadeInSec: 1.5,
    fadeOutSec: 2,
    durationSec: 10,
  });
  assert.ok(mp3Vbr.includes('-q:a 2'));
  assert.ok(mp3Vbr.includes('-ac 1'));
  assert.ok(mp3Vbr.includes('afade=t=in:st=0:d=1.50'));
  assert.ok(mp3Vbr.includes('afade=t=out:st=8.00:d=2.00'));

  const m4aCmd = buildFfmpegCommand({
    inputFileName: 'a.wav',
    outputBaseName: 'a',
    format: 'm4a',
    bitrateKbps: 160,
    bitrateMode: 'cbr',
    sampleRate: 44100,
    channelMode: 'keep',
    normalizeEnabled: false,
    normalizePeakDb: -1,
    fadeInSec: 0,
    fadeOutSec: 0,
    durationSec: 3,
  });
  assert.ok(m4aCmd.includes('-c:a aac -b:a 160k -movflags +faststart'));

  const webmCmd = buildFfmpegCommand({
    inputFileName: 'a.wav',
    outputBaseName: 'a',
    format: 'webm',
    bitrateKbps: 128,
    bitrateMode: 'vbr',
    sampleRate: 48000,
    channelMode: 'keep',
    normalizeEnabled: false,
    normalizePeakDb: -1,
    fadeInSec: 0,
    fadeOutSec: 0,
    durationSec: 3,
  });
  assert.ok(webmCmd.includes('-c:a libopus -b:a 128k -vbr on'));
});

test('processAudioPipeline runs full DSP chain accurately', () => {
  const sample = generateSampleChordWav(44100, 1);
  const opts = {
    ...createDefaultOptions(),
    sampleRate: 22050 as const,
    channelMode: 'mono' as const,
    normalizeEnabled: true,
    normalizePeakDb: -1,
    fadeInSec: 0.1,
    fadeOutSec: 0.1,
  };
  const result = processAudioPipeline(sample.channels, sample.sampleRate, opts, 120);
  assert.equal(result.channels.length, 1);
  assert.equal(result.sampleRate, 22050);
  assert.equal(result.afterMetrics.frameCount, 22050);
  assert.equal(result.waveformPeaks.length, 120);
  assert.equal(result.wav16Bytes, 44 + 22050 * 2);
  assert.equal(result.wav24Bytes, 44 + 22050 * 3);
});

test('validateOptions and helpers catch invalid bounds', () => {
  const ok = createDefaultOptions();
  assert.deepEqual(validateOptions(ok), { ok: true });

  assert.deepEqual(validateOptions({ ...ok, bitrateKbps: 32 }), { ok: false, error: 'invalid_bitrate' });
  assert.deepEqual(validateOptions({ ...ok, bitrateKbps: 512 }), { ok: false, error: 'invalid_bitrate' });
  assert.deepEqual(validateOptions({ ...ok, normalizePeakDb: 2 }), {
    ok: false,
    error: 'invalid_normalize_db',
  });
  assert.deepEqual(validateOptions({ ...ok, fadeInSec: -1 }), { ok: false, error: 'invalid_fade_in' });
  assert.deepEqual(validateOptions({ ...ok, fadeOutSec: 20 }), { ok: false, error: 'invalid_fade_out' });
  assert.deepEqual(
    validateOptions({ ...ok, sampleRate: 12345 as typeof ok.sampleRate }),
    { ok: false, error: 'invalid_sample_rate' },
  );

  assert.equal(formatDuration(125.4), '2:05.4');
  assert.equal(slugifyFileName('My Studio Take #1.WAV'), 'my-studio-take-1');
  assert.equal(linearToDb(0), -120);
});
