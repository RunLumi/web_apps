import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_DURATION_SECONDS,
  DEMO_FILE_NAME,
  DEMO_SAMPLE_RATE,
  DEMO_TOTAL_FILE_SIZE,
  WAVEFORM_BARS,
  analyzeAudioLevels,
  applyFade,
  buildDemoMp4Bytes,
  buildDemoVideoReport,
  buildExtractedFileName,
  buildFfmpegDemuxCommand,
  buildFfmpegTranscodeCommand,
  calculateFormatEstimates,
  downmixToMono,
  encodeWavPcm16,
  encodeWavPcm24,
  extensionForDemuxCodec,
  formatBitrateKbps,
  formatDbfs,
  formatTimecode,
  formatTimecodeExact,
  generateDemoAudioChannels,
  generateDemoAudioWav,
  generateWaveformPeaks,
  inspectMediaAudioTracks,
  linearToDbfs,
  normalizeChannels,
  pickSupportedAudioRecorderMime,
  processAndEncodeWav,
  resampleLinear,
  resolveCodecLabel,
  sliceChannels,
} from '../src/apps/video-audio-extractor/extractAudio.ts';

function ascii(view: DataView, offset: number, len: number): string {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

function makeFakeEbml(docType: string, codecs: string[]): Uint8Array {
  const header = [0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82];
  const docBytes = Array.from(docType, (ch) => ch.charCodeAt(0));
  const payload: number[] = [...header, ...docBytes, 0x00, 0x00];
  for (const codec of codecs) {
    for (let i = 0; i < codec.length; i += 1) {
      payload.push(codec.charCodeAt(i));
    }
    payload.push(0x00);
  }
  return new Uint8Array(payload);
}

test('demo MP4 worked example matches exact container and WAV/MP3/Opus numbers', () => {
  const report = buildDemoVideoReport();

  assert.equal(report.isDemo, true);
  assert.equal(report.fileName, DEMO_FILE_NAME);
  assert.equal(report.fileSizeBytes, DEMO_TOTAL_FILE_SIZE); // 12,800,000
  assert.equal(report.format, 'mp4');
  assert.equal(report.majorBrand, 'isom');
  assert.equal(report.durationSeconds, DEMO_DURATION_SECONDS); // 8s
  assert.equal(report.width, 1920);
  assert.equal(report.height, 1080);
  assert.equal(report.hasAudio, true);
  assert.equal(report.sampleSizeMethod, 'stsz');
  assert.equal(report.videoBytes, 12_600_000);
  assert.equal(report.audioBytes, 192_000);
  assert.equal(report.subtitleBytes, 1_600);
  assert.equal(report.overheadBytes, 6_400);
  assert.equal(report.videoBytes + report.audioBytes + report.subtitleBytes + report.overheadBytes, 12_800_000);
  assert.equal(report.primaryAudioCodec, 'mp4a');
  assert.equal(report.primaryAudioSampleRate, 48000);
  assert.equal(report.primaryAudioChannels, 2);
  assert.equal(Math.round(report.audioBitrateKbps), 192);
  assert.equal(Math.round(report.totalBitrateKbps), 12_800);

  const estimates = calculateFormatEstimates(12_800_000, 8, 2, 48000);
  const byId = new Map(estimates.map((e) => [e.id, e]));

  const wav16 = byId.get('wav16')!;
  assert.equal(wav16.bytes, 1_536_044);
  assert.ok(Math.abs(wav16.savingsFraction - 0.8799965625) < 1e-6);

  const wav24 = byId.get('wav24')!;
  assert.equal(wav24.bytes, 2_304_044);
  assert.ok(Math.abs(wav24.savingsFraction - 0.8199965625) < 1e-6);

  const mp3_192 = byId.get('mp3_192')!;
  assert.equal(mp3_192.bytes, 192_000);
  assert.ok(Math.abs(mp3_192.savingsFraction - 0.985) < 1e-6);

  const opus96 = byId.get('opus_96')!;
  assert.equal(opus96.bytes, 96_000);
  assert.ok(Math.abs(opus96.savingsFraction - 0.9925) < 1e-6);
});

test('inspectMediaAudioTracks detects WebM, MKV, AVI, and rejects empty/invalid inputs', () => {
  const emptyRes = inspectMediaAudioTracks(new Uint8Array(0));
  assert.deepEqual(emptyRes, { ok: false, error: 'emptyFile' });

  const garbageRes = inspectMediaAudioTracks(new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]));
  assert.deepEqual(garbageRes, { ok: false, error: 'invalidContainer' });

  const webmBytes = makeFakeEbml('webm', ['V_VP9', 'A_OPUS']);
  const webmRes = inspectMediaAudioTracks(webmBytes, { fileName: 'clip.webm', totalFileSize: 5_000_000 });
  assert.equal(webmRes.ok, true);
  if (webmRes.ok) {
    assert.equal(webmRes.value.format, 'webm');
    assert.equal(webmRes.value.hasAudio, true);
    assert.equal(webmRes.value.primaryAudioCodec, 'A_OPUS');
    assert.equal(webmRes.value.tracks.length, 2);
  }

  const mkvBytes = makeFakeEbml('matroska', ['V_MPEGH/ISO/HEVC', 'A_FLAC']);
  const mkvRes = inspectMediaAudioTracks(mkvBytes, { fileName: 'movie.mkv', totalFileSize: 10_000_000 });
  assert.equal(mkvRes.ok, true);
  if (mkvRes.ok) {
    assert.equal(mkvRes.value.format, 'mkv');
    assert.equal(mkvRes.value.primaryAudioCodec, 'A_FLAC');
  }

  const aviBytes = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x20, 0x00, 0x00, 0x00, 0x41, 0x56, 0x49, 0x20,
  ]);
  const aviRes = inspectMediaAudioTracks(aviBytes, { fileName: 'old.avi', totalFileSize: 2_000_000 });
  assert.equal(aviRes.ok, true);
  if (aviRes.ok) {
    assert.equal(aviRes.value.format, 'avi');
    assert.equal(aviRes.value.isIsoBmff, false);
  }
});

test('inspectMediaAudioTracks handles MOV filename override and extended codec labels', () => {
  const bytes = buildDemoMp4Bytes();
  const movRes = inspectMediaAudioTracks(bytes, { fileName: 'camera.mov', totalFileSize: 12_800_000 });
  assert.equal(movRes.ok, true);
  if (movRes.ok) {
    assert.equal(movRes.value.format, 'mov');
  }
  assert.equal(resolveCodecLabel('ac-3', 'audio'), 'AC-3 / Dolby Digital');
  assert.equal(resolveCodecLabel('ec-3', 'audio'), 'E-AC-3 / Dolby Digital Plus');
  assert.equal(resolveCodecLabel('fLaC', 'audio'), 'FLAC');
  assert.equal(resolveCodecLabel('Opus', 'audio'), 'Opus');
  assert.equal(resolveCodecLabel('alac', 'audio'), 'ALAC (Apple Lossless)');
  assert.equal(resolveCodecLabel('sowt', 'audio'), 'PCM 16-bit LE (sowt)');
  assert.equal(resolveCodecLabel('twos', 'audio'), 'PCM 16-bit BE (twos)');
});

test('encodeWavPcm16 and encodeWavPcm24 write valid RIFF WAVE headers and clamped PCM samples', () => {
  const left = new Float32Array([0, 0.5, -0.5, 1.5, -1.5]);
  const right = new Float32Array([0, -0.25, 0.25, 1.0, -1.0]);

  const wav16 = encodeWavPcm16([left, right], 48000);
  assert.equal(wav16.byteLength, 44 + 5 * 2 * 2);
  const v16 = new DataView(wav16.buffer);
  assert.equal(ascii(v16, 0, 4), 'RIFF');
  assert.equal(ascii(v16, 8, 4), 'WAVE');
  assert.equal(ascii(v16, 12, 4), 'fmt ');
  assert.equal(v16.getUint16(20, true), 1); // PCM
  assert.equal(v16.getUint16(22, true), 2); // stereo
  assert.equal(v16.getUint32(24, true), 48000);
  assert.equal(v16.getUint16(34, true), 16);
  assert.equal(ascii(v16, 36, 4), 'data');
  assert.equal(v16.getUint32(40, true), 20);
  assert.equal(v16.getInt16(44 + 6 * 2, true), 32767); // clamped +1.5
  assert.equal(v16.getInt16(44 + 8 * 2, true), -32768); // clamped -1.5

  const wav24 = encodeWavPcm24([left], 44100);
  assert.equal(wav24.byteLength, 44 + 5 * 1 * 3);
  const v24 = new DataView(wav24.buffer);
  assert.equal(v24.getUint16(22, true), 1); // mono
  assert.equal(v24.getUint32(24, true), 44100);
  assert.equal(v24.getUint16(34, true), 24);
  assert.equal(v24.getUint32(40, true), 15);
});

test('DSP helpers: slice, downmix, resample, fade, analyze, normalize, waveform', () => {
  const sr = 1000;
  const chL = new Float32Array(1000).fill(0.2);
  const chR = new Float32Array(1000).fill(0.4);

  const sliced = sliceChannels([chL, chR], sr, 0.25, 0.75);
  assert.equal(sliced.length, 2);
  assert.equal(sliced[0].length, 500);

  const mono = downmixToMono([chL, chR]);
  assert.equal(mono.length, 1000);
  assert.ok(Math.abs(mono[0] - 0.3) < 1e-5);

  const resampled = resampleLinear(mono, 1000, 500);
  assert.equal(resampled.length, 500);

  const faded = applyFade(new Float32Array(100).fill(1), 100, 0.2, 0.2);
  assert.equal(faded[0], 0);
  assert.equal(faded[99], 0);
  assert.equal(faded[50], 1);

  // Fade longer than clip should clamp gracefully without NaN
  const shortFade = applyFade(new Float32Array(10).fill(1), 100, 5, 5);
  assert.ok(shortFade.every((v) => Number.isFinite(v) && v >= 0 && v <= 1));

  // Normalize raises quiet signal to -1 dBFS (~0.89125)
  const quiet = [new Float32Array([0.1, -0.2, 0.05])];
  const norm = normalizeChannels(quiet, -1);
  const normStats = analyzeAudioLevels(norm.channels);
  assert.ok(Math.abs(normStats.peakDbfs - -1) < 0.05);
  assert.ok(norm.gainDb > 12);

  // Pure silence stays silent with gainDb === 0 and -120 dBFS floor
  const silence = [new Float32Array(64)];
  const silentNorm = normalizeChannels(silence, -1);
  assert.equal(silentNorm.gainDb, 0);
  assert.equal(linearToDbfs(0), -120);

  // Waveform peak generator outputs exact bar count within [0, 1]
  const peaks = generateWaveformPeaks([chL, chR], WAVEFORM_BARS);
  assert.equal(peaks.length, WAVEFORM_BARS);
  assert.ok(peaks.every((p) => p >= 0.39 && p <= 0.41));
});

test('processAndEncodeWav and generateDemoAudioWav produce valid non-silent audio', () => {
  const demoChannels = generateDemoAudioChannels(DEMO_SAMPLE_RATE, 1);
  const rawStats = analyzeAudioLevels(demoChannels);
  assert.ok(rawStats.peakLinear > 0.05 && rawStats.peakLinear <= 1);

  const result = processAndEncodeWav(demoChannels, DEMO_SAMPLE_RATE, {
    startSec: 0.2,
    endSec: 0.7,
    targetSampleRate: 22050,
    mono: true,
    normalize: true,
    fadeInSec: 0.05,
    fadeOutSec: 0.05,
    bitDepth: 16,
  });
  assert.equal(result.channels.length, 1);
  assert.equal(result.sampleRate, 22050);
  assert.equal(result.waveform.length, WAVEFORM_BARS);
  assert.ok(result.wavBytes.byteLength > 44);
  assert.ok(Math.abs(result.processedStats.peakDbfs - -1) < 0.1);

  const demoWav = generateDemoAudioWav(16000, 0.5);
  assert.equal(demoWav.byteLength, 44 + 8000 * 2 * 2);
});

test('calculateFormatEstimates shows negative savings when WAV exceeds tiny source video', () => {
  const estimates = calculateFormatEstimates(100_000, 8, 2, 48000);
  const wav16 = estimates.find((e) => e.id === 'wav16')!;
  assert.ok(wav16.savingsFraction < 0);
  assert.ok(wav16.ratioOfOriginal > 15);
});

test('FFmpeg CLI commands, filename builder, MIME picker, and formatters', () => {
  assert.equal(extensionForDemuxCodec('mp4a'), 'm4a');
  assert.equal(extensionForDemuxCodec('Opus'), 'opus');
  assert.equal(extensionForDemuxCodec('A_FLAC'), 'flac');
  assert.equal(extensionForDemuxCodec('sowt'), 'wav');
  assert.equal(extensionForDemuxCodec('unknown'), 'mka');

  assert.equal(buildExtractedFileName('my video.final.mp4', 'wav'), 'my video.final-audio.wav');
  assert.equal(buildExtractedFileName('noext', '.mp3'), 'noext-audio.mp3');

  const demux = buildFfmpegDemuxCommand('my "clip".mp4', 'mp4a', {
    startSec: 1.5,
    endSec: 6.25,
    totalDurationSec: 10,
  });
  assert.equal(
    demux,
    'ffmpeg -i "my \\"clip\\".mp4" -ss 1.50 -to 6.25 -vn -acodec copy "my \\"clip\\"-audio.m4a"',
  );

  const transcode = buildFfmpegTranscodeCommand('talk.mov', 'mp3-192', {
    mono: true,
    sampleRate: 44100,
    normalize: true,
    trim: { startSec: 0, endSec: 8, totalDurationSec: 8 },
  });
  assert.equal(
    transcode,
    'ffmpeg -i "talk.mov" -vn -c:a libmp3lame -b:a 192k -ar 44100 -ac 1 -af loudnorm=I=-16:TP=-1:LRA=11 "talk-audio.mp3"',
  );

  const picked = pickSupportedAudioRecorderMime(
    (m) => m === 'audio/ogg;codecs=opus',
    'webm-opus',
  );
  assert.deepEqual(picked, { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' });

  const none = pickSupportedAudioRecorderMime(() => false, 'm4a-aac');
  assert.equal(none, null);

  assert.equal(formatTimecode(65.4), '01:05.4');
  assert.equal(formatTimecodeExact(3661.25), '01:01:01.250');
  assert.equal(formatDbfs(-120), '-∞ dBFS');
  assert.equal(formatDbfs(-1.04), '-1.0 dBFS');
  assert.equal(formatBitrateKbps(0), '—');
  assert.equal(formatBitrateKbps(192), '192 kbps');
  assert.equal(formatBitrateKbps(1536), '1.54 Mbps');
});
