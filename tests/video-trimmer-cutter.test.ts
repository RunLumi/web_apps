import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_BITRATE_BPS,
  DEMO_DURATION_SEC,
  DEMO_FPS,
  DEMO_SIZE_BYTES,
  MAX_SEGMENTS,
  buildCmx3600Edl,
  buildCutListJson,
  buildFfmpegCommand,
  buildYoutubeChapters,
  computeCutPlan,
  computeKeepSegments,
  computeRulerTicks,
  createDefaultRanges,
  estimateBitrateBps,
  estimateOutputBytes,
  findInsertGap,
  findNextPlayableTime,
  formatTimecode,
  hasOverlappingRanges,
  mergeOverlappingRanges,
  parseTimecode,
  quoteShellArg,
  slugifyFileName,
  stepByFrames,
  validateCutPlan,
  type TimeRange,
} from '../src/apps/video-trimmer-cutter/videoTrim.ts';

test('formatTimecode formats hms, ms, compact, youtube, and smpte styles', () => {
  assert.equal(formatTimecode(0, 'hms'), '00:00:00.000');
  assert.equal(formatTimecode(83.45, 'hms'), '00:01:23.450');
  assert.equal(formatTimecode(3723.005, 'hms'), '01:02:03.005');
  assert.equal(formatTimecode(-4, 'hms'), '00:00:00.000');

  assert.equal(formatTimecode(5.5, 'ms'), '00:05.500');
  assert.equal(formatTimecode(65.25, 'ms'), '01:05.250');
  assert.equal(formatTimecode(3661.5, 'ms'), '01:01:01.500');

  assert.equal(formatTimecode(65.25, 'compact'), '1:05.25');
  assert.equal(formatTimecode(0, 'youtube'), '00:00');
  assert.equal(formatTimecode(75.9, 'youtube'), '01:15');
  assert.equal(formatTimecode(3725, 'youtube'), '1:02:05');

  assert.equal(formatTimecode(0, 'smpte', 30), '00:00:00:00');
  assert.equal(formatTimecode(1.5, 'smpte', 30), '00:00:01:15');
  assert.equal(formatTimecode(2, 'smpte', 24), '00:00:02:00');
  assert.equal(formatTimecode(60.25, 'smpte', 60), '00:01:00:15');
});

test('parseTimecode parses valid strings and rejects malformed inputs', () => {
  assert.equal(parseTimecode('0'), 0);
  assert.equal(parseTimecode('12.5'), 12.5);
  assert.equal(parseTimecode('01:23.450'), 83.45);
  assert.equal(parseTimecode('01:23,450'), 83.45);
  assert.equal(parseTimecode('2:05'), 125);
  assert.equal(parseTimecode('01:02:03.250'), 3723.25);
  assert.equal(parseTimecode('1:2:3'), 3723);

  assert.equal(parseTimecode(''), null);
  assert.equal(parseTimecode('   '), null);
  assert.equal(parseTimecode('-5'), null);
  assert.equal(parseTimecode('00:60'), null);
  assert.equal(parseTimecode('01:60:00'), null);
  assert.equal(parseTimecode('1:2:3:4'), null);
  assert.equal(parseTimecode('abc'), null);
  assert.equal(parseTimecode('01:aa'), null);
});

test('stepByFrames steps accurately and clamps within [0, durationSec]', () => {
  assert.equal(stepByFrames(0, 1, 30, 8), 0.033333);
  assert.equal(stepByFrames(0.033333, 2, 30, 8), 0.1);
  assert.equal(stepByFrames(0, -1, 30, 8), 0);
  assert.equal(stepByFrames(7.98, 5, 30, 8), 8);
  assert.equal(stepByFrames(1, 24, 24, 10), 2);
  assert.equal(stepByFrames(2, -12, 24, 10), 1.5);
});

test('mergeOverlappingRanges and hasOverlappingRanges handle overlaps and touching spans', () => {
  const overlapping = [
    { startSec: 2, endSec: 4, label: 'A' },
    { startSec: 3, endSec: 5.5 },
    { startSec: 5.5, endSec: 6 },
    { startSec: 0.5, endSec: 1 },
  ];
  assert.equal(hasOverlappingRanges(overlapping), true);
  assert.deepEqual(mergeOverlappingRanges(overlapping, 8), [
    { startSec: 0.5, endSec: 1, durationSec: 0.5 },
    { startSec: 2, endSec: 6, durationSec: 4, label: 'A' },
  ]);

  const disjoint = [
    { startSec: 1, endSec: 2 },
    { startSec: 2, endSec: 3 },
    { startSec: 5, endSec: 6.5 },
  ];
  assert.equal(hasOverlappingRanges(disjoint), false);
});

test('computeKeepSegments inverts remove ranges accurately into exact kept clips', () => {
  const cuts = [
    { startSec: 1, endSec: 2 },
    { startSec: 5, endSec: 6.5 },
  ];
  const kept = computeKeepSegments('remove', cuts, 8);
  assert.deepEqual(kept, [
    { startSec: 0, endSec: 1, durationSec: 1 },
    { startSec: 2, endSec: 5, durationSec: 3 },
    { startSec: 6.5, endSec: 8, durationSec: 1.5 },
  ]);

  // Removing head and tail
  const headTail = computeKeepSegments(
    'remove',
    [
      { startSec: 0, endSec: 1.5 },
      { startSec: 6, endSec: 8 },
    ],
    8,
  );
  assert.deepEqual(headTail, [{ startSec: 1.5, endSec: 6, durationSec: 4.5 }]);

  // Empty remove keeps entire clip
  assert.deepEqual(computeKeepSegments('remove', [], 8), [
    { startSec: 0, endSec: 8, durationSec: 8 },
  ]);

  // Removing everything leaves empty array
  assert.deepEqual(computeKeepSegments('remove', [{ startSec: 0, endSec: 8 }], 8), []);
});

test('validateCutPlan enforces duration, fps, bounds, overlaps, and non-empty keep', () => {
  const validRemove = createDefaultRanges(DEMO_DURATION_SEC, 'remove');
  assert.deepEqual(validateCutPlan('remove', validRemove, 8, 30), { ok: true });

  assert.deepEqual(validateCutPlan('remove', [], 0, 30), {
    ok: false,
    error: 'invalid_duration',
  });
  assert.deepEqual(validateCutPlan('remove', [], 8, 0), {
    ok: false,
    error: 'invalid_fps',
  });
  assert.deepEqual(
    validateCutPlan('keep', [{ id: 'a', startSec: 5, endSec: 2 }], 8, 30),
    { ok: false, error: 'invalid_range', segmentId: 'a' },
  );
  assert.deepEqual(
    validateCutPlan('keep', [{ id: 'b', startSec: 1, endSec: 9 }], 8, 30),
    { ok: false, error: 'invalid_range', segmentId: 'b' },
  );
  assert.deepEqual(
    validateCutPlan('keep', [{ id: 'c', startSec: 1, endSec: 1.02 }], 8, 30),
    { ok: false, error: 'segment_too_short', segmentId: 'c' },
  );
  assert.deepEqual(
    validateCutPlan(
      'remove',
      [
        { id: '1', startSec: 1, endSec: 3 },
        { id: '2', startSec: 2.5, endSec: 4 },
      ],
      8,
      30,
    ),
    { ok: false, error: 'overlapping_ranges' },
  );
  assert.deepEqual(
    validateCutPlan('remove', [{ id: 'all', startSec: 0, endSec: 8 }], 8, 30),
    { ok: false, error: 'nothing_kept' },
  );

  const tooMany: TimeRange[] = Array.from({ length: MAX_SEGMENTS + 1 }, (_, i) => ({
    id: `s${i}`,
    startSec: i * 0.1,
    endSec: i * 0.1 + 0.08,
  }));
  assert.deepEqual(validateCutPlan('keep', tooMany, 20, 30), {
    ok: false,
    error: 'too_many_segments',
  });
});

test('Worked example numbers on 8s demo clip (2.4 Mbps / 2,400,000 bytes)', () => {
  const removeRanges = createDefaultRanges(DEMO_DURATION_SEC, 'remove');
  const plan = computeCutPlan('remove', removeRanges, DEMO_DURATION_SEC, DEMO_SIZE_BYTES);

  assert.equal(plan.durationSec, 8);
  assert.equal(plan.estimatedBitrateBps, DEMO_BITRATE_BPS);
  assert.equal(plan.removeSegments.length, 2);
  assert.equal(plan.keepSegments.length, 3);
  assert.equal(plan.keptDurationSec, 5.5);
  assert.equal(plan.removedDurationSec, 2.5);
  assert.ok(Math.abs(plan.savedFraction - 0.3125) < 1e-9);
  assert.ok(Math.abs(plan.keptFraction - 0.6875) < 1e-9);
  assert.equal(plan.estimatedBytes, 1_650_000);
  assert.deepEqual(
    plan.outputTimeline.map((item) => [item.index, item.startSec, item.endSec]),
    [
      [1, 0, 1],
      [2, 1, 4],
      [3, 4, 5.5],
    ],
  );

  // Single-range Keep mode example: 00:01.000 to 00:06.000
  const keepRanges = createDefaultRanges(DEMO_DURATION_SEC, 'keep');
  const keepPlan = computeCutPlan('keep', keepRanges, DEMO_DURATION_SEC, DEMO_SIZE_BYTES);
  assert.equal(keepPlan.keptDurationSec, 5);
  assert.equal(keepPlan.removedDurationSec, 3);
  assert.ok(Math.abs(keepPlan.savedFraction - 0.375) < 1e-9);
  assert.equal(keepPlan.estimatedBytes, 1_500_000);
});

test('Size and bitrate estimators handle edge cases safely', () => {
  assert.equal(estimateBitrateBps(2_400_000, 8), 2_400_000);
  assert.equal(estimateBitrateBps(0, 8), 0);
  assert.equal(estimateBitrateBps(1000, 0), 0);
  assert.equal(estimateOutputBytes(2_400_000, 8, 5.5), 1_650_000);
  assert.equal(estimateOutputBytes(2_400_000, 8, 0), 0);
  assert.equal(estimateOutputBytes(2_400_000, 8, 12), 2_400_000);
});

test('findNextPlayableTime skips removed gaps and signals done at end', () => {
  const kept = computeKeepSegments(
    'remove',
    [
      { startSec: 1, endSec: 2 },
      { startSec: 5, endSec: 6.5 },
    ],
    8,
  );
  assert.deepEqual(findNextPlayableTime(0.5, kept), { timeSec: 0.5, done: false });
  assert.deepEqual(findNextPlayableTime(1.2, kept), { timeSec: 2, done: false });
  assert.deepEqual(findNextPlayableTime(5.1, kept), { timeSec: 6.5, done: false });
  assert.deepEqual(findNextPlayableTime(7.995, kept), { timeSec: 8, done: true });
  assert.deepEqual(findNextPlayableTime(2, []), { timeSec: 0, done: true });
});

test('buildFfmpegCommand generates single stream-copy, re-encode, and multi-segment concat CLI', () => {
  const single = [{ startSec: 1, endSec: 6, durationSec: 5 }];
  assert.equal(
    buildFfmpegCommand(single, {
      inputFile: 'my clip.mp4',
      outputFile: 'my clip_trim.mp4',
      mode: 'copy',
    }),
    "ffmpeg -hide_banner -ss 00:00:01.000 -to 00:00:06.000 -i 'my clip.mp4' -c copy 'my clip_trim.mp4'",
  );
  assert.equal(
    buildFfmpegCommand(single, {
      inputFile: 'input.mp4',
      outputFile: 'out.mp4',
      mode: 'reencode',
      crf: 20,
      preset: 'fast',
      includeAudio: false,
    }),
    'ffmpeg -hide_banner -ss 00:00:01.000 -to 00:00:06.000 -i input.mp4 -c:v libx264 -preset fast -crf 20 -an -movflags +faststart out.mp4',
  );

  const multi = computeKeepSegments(
    'remove',
    [
      { startSec: 1, endSec: 2 },
      { startSec: 5, endSec: 6.5 },
    ],
    8,
  );
  const copyMulti = buildFfmpegCommand(multi, {
    inputFile: 'demo.mp4',
    outputFile: 'demo_cut.mp4',
    mode: 'copy',
  });
  assert.ok(copyMulti.includes('demo_cut_part01.mp4'));
  assert.ok(copyMulti.includes('demo_cut_part02.mp4'));
  assert.ok(copyMulti.includes('demo_cut_part03.mp4'));
  assert.ok(copyMulti.includes('-f concat -safe 0 -i cuts.txt -c copy demo_cut.mp4'));

  const reencodeMulti = buildFfmpegCommand(multi, {
    inputFile: 'demo.mp4',
    outputFile: 'demo_cut.mp4',
    mode: 'reencode',
    crf: 18,
  });
  assert.ok(reencodeMulti.includes('-filter_complex'));
  assert.ok(reencodeMulti.includes('[0:v]trim=start=0.000:end=1.000,setpts=PTS-STARTPTS[v0]'));
  assert.ok(reencodeMulti.includes('[0:v]trim=start=2.000:end=5.000,setpts=PTS-STARTPTS[v1]'));
  assert.ok(reencodeMulti.includes('[0:v]trim=start=6.500:end=8.000,setpts=PTS-STARTPTS[v2]'));
  assert.ok(reencodeMulti.includes('concat=n=3:v=1:a=1[outv][outa]'));
});

test('buildYoutubeChapters, buildCmx3600Edl, and buildCutListJson emit exact structured outputs', () => {
  const kept = [
    { startSec: 0, endSec: 1, durationSec: 1, label: 'Hook' },
    { startSec: 2, endSec: 5, durationSec: 3 },
    { startSec: 6.5, endSec: 8, durationSec: 1.5, label: 'Outro' },
  ];
  assert.equal(
    buildYoutubeChapters(kept, 'Clip'),
    '00:00 Hook\n00:01 Clip 2\n00:04 Outro',
  );

  const edl = buildCmx3600Edl(kept, 'Demo Edit', DEMO_FPS);
  assert.ok(edl.startsWith('TITLE: DEMO EDIT\nFCM: NON-DROP FRAME\n'));
  assert.ok(edl.includes('001  AX       V     C        00:00:00:00 00:00:01:00 00:00:00:00 00:00:01:00'));
  assert.ok(edl.includes('* FROM CLIP NAME: Hook'));
  assert.ok(edl.includes('002  AX       V     C        00:00:02:00 00:00:05:00 00:00:01:00 00:00:04:00'));
  assert.ok(edl.includes('003  AX       V     C        00:00:06:15 00:00:08:00 00:00:04:00 00:00:05:15'));

  const plan = computeCutPlan('remove', createDefaultRanges(8, 'remove'), 8, DEMO_SIZE_BYTES);
  const parsed = JSON.parse(buildCutListJson('remove', 'demo.mp4', plan, 30));
  assert.equal(parsed.mode, 'remove');
  assert.equal(parsed.keptDurationSec, 5.5);
  assert.equal(parsed.estimatedOutputBytes, 1_650_000);
  assert.equal(parsed.keepSegments.length, 3);
});

test('findInsertGap, computeRulerTicks, quoteShellArg, and slugifyFileName work cleanly', () => {
  const existing: TimeRange[] = [
    { id: 'c1', startSec: 1, endSec: 2 },
    { id: 'c2', startSec: 5, endSec: 6.5 },
  ];
  assert.deepEqual(findInsertGap(existing, 8, 2.5), { startSec: 2.5, endSec: 3.5 });
  assert.equal(findInsertGap([{ id: 'all', startSec: 0, endSec: 8 }], 8, 1), null);
  assert.deepEqual(computeRulerTicks(8), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(quoteShellArg("it's a video.mp4"), "'it'\\''s a video.mp4'");
  assert.equal(slugifyFileName('My Holiday Clip.MP4'), 'my-holiday-clip');
});
