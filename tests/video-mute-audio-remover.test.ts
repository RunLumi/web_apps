import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_AUDIO_BYTES,
  DEMO_DURATION_SECONDS,
  DEMO_FILE_NAME,
  DEMO_FILE_SIZE_BYTES,
  DEMO_OVERHEAD_BYTES,
  DEMO_SUBTITLE_BYTES,
  DEMO_VIDEO_BYTES,
  DEMO_VIDEO_HEIGHT,
  DEMO_VIDEO_WIDTH,
  buildDemoMp4Bytes,
  buildFfmpegMuteCommand,
  buildFfmpegVideoOnlyMapCommand,
  buildMkvmergeMuteCommand,
  buildMutedFileName,
  buildSyntheticMp4,
  formatTimecode,
  formatTrackBitrateKbps,
  getDemoInspection,
  inspectMp4Buffer,
  makeBox,
  pickSupportedMimeType,
  readBoxHeader,
  sanitizeFileName,
  shellQuote,
} from '../src/apps/video-mute-audio-remover/mp4Inspect.ts';

test('demo MP4 inspection matches exact worked example numbers', () => {
  const demo = getDemoInspection();
  assert.equal(demo.fileName, DEMO_FILE_NAME);
  assert.equal(demo.format, 'mp4');
  assert.equal(demo.isIsoBmff, true);
  assert.equal(demo.majorBrand, 'isom');
  assert.equal(demo.durationSeconds, DEMO_DURATION_SECONDS);
  assert.equal(demo.width, DEMO_VIDEO_WIDTH);
  assert.equal(demo.height, DEMO_VIDEO_HEIGHT);
  assert.equal(demo.fileSizeBytes, 5_710_000);
  assert.equal(demo.videoBytes, DEMO_VIDEO_BYTES);
  assert.equal(demo.audioBytes, DEMO_AUDIO_BYTES);
  assert.equal(demo.subtitleBytes, DEMO_SUBTITLE_BYTES);
  assert.equal(demo.overheadBytes, DEMO_OVERHEAD_BYTES);
  assert.equal(demo.estimatedMutedBytes, 5_422_000);
  assert.equal(demo.hasVideo, true);
  assert.equal(demo.hasAudio, true);
  assert.equal(demo.sampleSizeMethod, 'stsz');
  assert.equal(demo.tracks.length, 3);
  assert.ok(Math.abs(demo.audioSavingsPercent - 288_000 / 5_710_000) < 1e-9);
  assert.ok(Math.abs(demo.totalBitrateKbps - 3806.6667) < 0.01);

  const audioTrack = demo.tracks.find((t) => t.kind === 'audio');
  assert.ok(audioTrack);
  assert.equal(audioTrack.codec, 'mp4a');
  assert.equal(audioTrack.sampleRateHz, 48_000);
  assert.equal(audioTrack.channelCount, 2);
  assert.equal(audioTrack.exactSampleBytes, 288_000);
  assert.equal(audioTrack.sampleCount, 576);
  assert.ok(Math.abs(audioTrack.estimatedBitrateKbps - 192) < 0.01);

  const videoTrack = demo.tracks.find((t) => t.kind === 'video');
  assert.ok(videoTrack);
  assert.equal(videoTrack.codec, 'avc1');
  assert.equal(videoTrack.exactSampleBytes, 5_400_000);
  assert.ok(Math.abs(videoTrack.estimatedBitrateKbps - 3600) < 0.01);

  assert.equal(buildDemoMp4Bytes().byteLength < 2048, true);
});

test('parses synthetic MP4 with variable stsz sizes and 64-bit extended mdat box', () => {
  const bytes = buildSyntheticMp4({
    majorBrand: 'mp42',
    compatibleBrands: ['mp42', 'isom'],
    durationSeconds: 10,
    mvhdVersion: 1,
    useExtendedMdat: true,
    mdatPayloadBytes: 256,
    tracks: [
      {
        id: 1,
        kind: 'video',
        handlerName: 'MainVideo',
        codec: 'hvc1',
        durationSeconds: 10,
        width: 1920,
        height: 1080,
        variableSampleSizes: [1000, 1500, 2000, 500],
      },
      {
        id: 2,
        kind: 'audio',
        handlerName: 'StereoAAC',
        codec: 'mp4a',
        durationSeconds: 10,
        channels: 2,
        sampleRateHz: 44100,
        variableSampleSizes: [120, 130, 150],
      },
    ],
  });

  const res = inspectMp4Buffer(bytes, { fileName: 'clip.mp4' });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.format, 'mp4');
  assert.equal(res.value.majorBrand, 'mp42');
  assert.equal(res.value.durationSeconds, 10);
  assert.equal(res.value.width, 1920);
  assert.equal(res.value.height, 1080);
  assert.equal(res.value.videoBytes, 5000);
  assert.equal(res.value.audioBytes, 400);
  assert.equal(res.value.sampleSizeMethod, 'stsz');
  assert.equal(res.value.mdatBytes, 256);

  const mdatBox = res.value.topBoxes.find((b) => b.type === 'mdat');
  assert.ok(mdatBox);
  assert.equal(mdatBox.isExtended, true);
  assert.equal(mdatBox.size, 272);
});

test('detects QuickTime MOV and M4V brands', () => {
  const movBytes = buildSyntheticMp4({
    majorBrand: 'qt  ',
    compatibleBrands: ['qt  '],
    durationSeconds: 5,
    tracks: [
      {
        id: 1,
        kind: 'video',
        handlerName: 'Apple Video',
        codec: 'apcn',
        durationSeconds: 5,
        width: 3840,
        height: 2160,
        uniformSampleSize: 2000,
        sampleCount: 10,
      },
    ],
  });
  const movRes = inspectMp4Buffer(movBytes, { fileName: 'shot.mov' });
  assert.equal(movRes.ok, true);
  if (movRes.ok) {
    assert.equal(movRes.value.format, 'mov');
    assert.equal(movRes.value.hasAudio, false);
    assert.equal(movRes.value.audioBytes, 0);
    assert.equal(movRes.value.audioSavingsPercent, 0);
    assert.equal(movRes.value.tracks[0].codecLabel, 'Apple ProRes 422');
  }

  const m4vBytes = buildSyntheticMp4({
    majorBrand: 'M4V ',
    compatibleBrands: ['M4V ', 'mp42'],
    durationSeconds: 4,
    tracks: [],
  });
  const m4vRes = inspectMp4Buffer(m4vBytes, { fileName: 'movie.m4v' });
  assert.equal(m4vRes.ok, true);
  if (m4vRes.ok) {
    assert.equal(m4vRes.value.format, 'm4v');
  }
});

test('handles size===0 box extending to end of file', () => {
  const ftyp = makeBox('ftyp', new Uint8Array([0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]));
  const tail = new Uint8Array(24);
  tail[4] = 'm'.charCodeAt(0);
  tail[5] = 'd'.charCodeAt(0);
  tail[6] = 'a'.charCodeAt(0);
  tail[7] = 't'.charCodeAt(0);
  const merged = new Uint8Array(ftyp.byteLength + tail.byteLength);
  merged.set(ftyp, 0);
  merged.set(tail, ftyp.byteLength);

  const header = readBoxHeader(merged, ftyp.byteLength, merged.byteLength);
  assert.ok(header);
  assert.equal(header.type, 'mdat');
  assert.equal(header.size, 24);
});

test('detects WebM, MKV, and AVI containers', () => {
  const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0x77, 0x65, 0x62, 0x6d]);
  const webmRes = inspectMp4Buffer(webm, {
    fileName: 'clip.webm',
    totalFileSize: 1_000_000,
    fallbackDurationSeconds: 10,
  });
  assert.equal(webmRes.ok, true);
  if (webmRes.ok) {
    assert.equal(webmRes.value.format, 'webm');
    assert.equal(webmRes.value.isIsoBmff, false);
    assert.equal(webmRes.value.sampleSizeMethod, 'estimated');
    assert.equal(webmRes.value.audioBytes, 147_750);
    assert.equal(webmRes.value.estimatedMutedBytes, 852_250);
  }

  const mkv = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0x6d, 0x61, 0x74, 0x72, 0x6f, 0x73, 0x6b, 0x61]);
  const mkvRes = inspectMp4Buffer(mkv, { fileName: 'movie.mkv', totalFileSize: 500_000 });
  assert.equal(mkvRes.ok, true);
  if (mkvRes.ok) {
    assert.equal(mkvRes.value.format, 'mkv');
  }

  const avi = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x10, 0, 0, 0, 0x41, 0x56, 0x49, 0x20,
  ]);
  const aviRes = inspectMp4Buffer(avi, { fileName: 'old.avi', totalFileSize: 200_000 });
  assert.equal(aviRes.ok, true);
  if (aviRes.ok) {
    assert.equal(aviRes.value.format, 'avi');
  }
});

test('returns explicit errors for empty, invalid, and truncated files', () => {
  const emptyRes = inspectMp4Buffer(new Uint8Array(0));
  assert.deepEqual(emptyRes, { ok: false, error: 'emptyFile' });

  const garbage = new Uint8Array([0, 0, 0, 12, 0x6a, 0x75, 0x6e, 0x6b, 1, 2, 3, 4]);
  const invalidRes = inspectMp4Buffer(garbage);
  assert.deepEqual(invalidRes, { ok: false, error: 'invalidContainer' });

  const truncatedHeader = new Uint8Array([0, 0, 0, 64, 0x6d, 0x6f, 0x6f, 0x76, 0, 0, 0, 0]);
  const truncRes = inspectMp4Buffer(truncatedHeader);
  assert.deepEqual(truncRes, { ok: false, error: 'truncatedBox' });
});

test('CLI command builders quote filenames safely and toggle options cleanly', () => {
  assert.equal(sanitizeFileName('C:\\videos\\my clip.mp4'), 'my clip.mp4');
  assert.equal(buildMutedFileName('demo.mov'), 'demo-muted.mov');
  assert.equal(buildMutedFileName('demo.mp4', 'webm'), 'demo-muted.webm');
  assert.equal(shellQuote('simple_file-1.mp4'), 'simple_file-1.mp4');
  assert.equal(shellQuote("bob's trip.mp4"), "'bob'\\''s trip.mp4'");

  assert.equal(
    buildFfmpegMuteCommand('vacation.mp4', { fastStart: true }),
    'ffmpeg -i vacation.mp4 -c copy -an -movflags +faststart vacation-muted.mp4',
  );
  assert.equal(
    buildFfmpegMuteCommand('my clip.mkv', {
      fastStart: true,
      stripMetadata: true,
      stripSubtitles: true,
    }),
    "ffmpeg -i 'my clip.mkv' -c copy -an -sn -map_metadata -1 'my clip-muted.mkv'",
  );
  assert.equal(
    buildFfmpegVideoOnlyMapCommand('clip.mp4'),
    'ffmpeg -i clip.mp4 -map 0:v:0 -c:v copy -an clip-muted.mp4',
  );
  assert.equal(
    buildMkvmergeMuteCommand('demo.mp4'),
    'mkvmerge -o demo-muted.mkv --no-audio demo.mp4',
  );
});

test('codec auto-negotiation respects preference and returns null when unsupported', () => {
  const onlyWebm = (mime: string) => mime === 'video/webm;codecs=vp9' || mime === 'video/webm';
  assert.deepEqual(pickSupportedMimeType(onlyWebm, 'auto'), {
    mimeType: 'video/webm;codecs=vp9',
    ext: 'webm',
  });
  assert.deepEqual(pickSupportedMimeType(onlyWebm, 'mp4'), {
    mimeType: 'video/webm;codecs=vp9',
    ext: 'webm',
  });

  const mp4AndWebm = (mime: string) =>
    mime === 'video/mp4' || mime === 'video/webm;codecs=vp8';
  assert.deepEqual(pickSupportedMimeType(mp4AndWebm, 'auto'), {
    mimeType: 'video/mp4',
    ext: 'mp4',
  });
  assert.deepEqual(pickSupportedMimeType(mp4AndWebm, 'webm'), {
    mimeType: 'video/webm;codecs=vp8',
    ext: 'webm',
  });

  assert.equal(pickSupportedMimeType(() => false, 'auto'), null);
});

test('formatting helpers format timecodes and bitrates cleanly', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(12), '00:12');
  assert.equal(formatTimecode(3665), '01:01:05');
  assert.equal(formatTrackBitrateKbps(0), '0 kbps');
  assert.equal(formatTrackBitrateKbps(1.6), '1.6 kbps');
  assert.equal(formatTrackBitrateKbps(192.4), '192 kbps');
  assert.equal(formatTrackBitrateKbps(3806.7), '3.81 Mbps');
});
