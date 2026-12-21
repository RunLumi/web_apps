import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOUNDS,
  buildContactSheetFilename,
  buildFrameFilename,
  buildStoredZip,
  buildZipFilename,
  chooseContactSheetColumns,
  clampTime,
  computeContactSheetLayout,
  computeDemoSceneState,
  computeScaledDimensions,
  crc32,
  extensionForFormat,
  formatTimecode,
  formatTimestamp,
  formatTimestampCompact,
  isAcceptedVideoFile,
  planEvenSpacedTimestamps,
  planIntervalTimestamps,
  sanitizeFilenameStem,
  stepByFrames,
  stepTimestamp,
  timeToFrameIndex,
  validateCustomMaxWidth,
} from '../src/apps/video-frame-extractor/frameExtract.ts';

test('isAcceptedVideoFile accepts supported MIME types and extensions', () => {
  assert.equal(isAcceptedVideoFile('video/mp4', 'clip.mp4'), true);
  assert.equal(isAcceptedVideoFile('video/webm', 'demo.webm'), true);
  assert.equal(isAcceptedVideoFile('video/quicktime', 'movie.mov'), true);
  assert.equal(isAcceptedVideoFile('video/ogg', 'sample.ogv'), true);
  assert.equal(isAcceptedVideoFile('', 'capture.m4v'), true);
  assert.equal(isAcceptedVideoFile('', 'clip.MOV'), true);
  assert.equal(isAcceptedVideoFile('image/png', 'photo.png'), false);
  assert.equal(isAcceptedVideoFile('text/plain', 'notes.txt'), false);
  assert.equal(isAcceptedVideoFile('', ''), false);
});

test('clampTime, stepTimestamp, and stepByFrames clamp cleanly inside duration', () => {
  assert.equal(clampTime(-2, 10), 0);
  assert.equal(clampTime(15, 10), 10);
  assert.equal(clampTime(Number.NaN, 10), 0);
  assert.equal(clampTime(5, 0), 0);

  assert.equal(stepTimestamp(2, 5, 10), 7);
  assert.equal(stepTimestamp(2, -5, 10), 0);
  assert.equal(stepTimestamp(8, 5, 10), 10);

  // 1 frame at 30 FPS ≈ 0.033s, 30 frames = 1.000s
  assert.equal(stepByFrames(1, 1, 30, 10), 1.033);
  assert.equal(stepByFrames(1, -1, 30, 10), 0.967);
  assert.equal(stepByFrames(1, 30, 30, 10), 2);
  assert.equal(stepByFrames(0, -1, 60, 10), 0);
  assert.equal(stepByFrames(9.99, 5, 24, 10), 10);
  assert.equal(stepByFrames(2, 25, 25, 10), 3);
  assert.equal(timeToFrameIndex(2, 30), 60);
  assert.equal(timeToFrameIndex(10, 30), 300);
});

test('formatTimestamp, formatTimestampCompact, and formatTimecode format accurately', () => {
  assert.equal(formatTimestamp(0), '00:00.000');
  assert.equal(formatTimestamp(2), '00:02.000');
  assert.equal(formatTimestamp(65.432), '01:05.432');
  assert.equal(formatTimestamp(3723.045), '01:02:03.045');
  assert.equal(formatTimestamp(65.432, false), '01:05');

  assert.equal(formatTimestampCompact(2), '00-02-000');
  assert.equal(formatTimestampCompact(10), '00-10-000');

  assert.equal(formatTimecode(0, 30), '00:00:00');
  assert.equal(formatTimecode(2.5, 30), '00:02:15');
  assert.equal(formatTimecode(3661.5, 24), '01:01:01:12');
});

test('computeScaledDimensions handles presets and custom max width without upscaling', () => {
  assert.deepEqual(computeScaledDimensions(1280, 720, '100'), { width: 1280, height: 720 });
  assert.deepEqual(computeScaledDimensions(1280, 720, '75'), { width: 960, height: 540 });
  assert.deepEqual(computeScaledDimensions(1280, 720, '50'), { width: 640, height: 360 });
  assert.deepEqual(computeScaledDimensions(1920, 1080, 'custom', 960), { width: 960, height: 540 });
  // Never upscale when source is narrower than custom max width
  assert.deepEqual(computeScaledDimensions(800, 600, 'custom', 1280), { width: 800, height: 600 });

  assert.equal(validateCustomMaxWidth(64), true);
  assert.equal(validateCustomMaxWidth(1280), true);
  assert.equal(validateCustomMaxWidth(7680), true);
  assert.equal(validateCustomMaxWidth(63), false);
  assert.equal(validateCustomMaxWidth(7681), false);
  assert.equal(validateCustomMaxWidth(1280.5), false);
});

test('worked example from locales matches exact numbers and filenames', () => {
  // 10.000s demo, 1280x720, 30 FPS, 6 evenly spaced frames across 0..10
  const plan = planEvenSpacedTimestamps(0, 10, 6, 10);
  assert.equal(plan.errorKey, undefined);
  assert.equal(plan.truncated, false);
  assert.deepEqual(plan.timestamps, [0, 2, 4, 6, 8, 10]);

  const frameIndices = plan.timestamps.map((t) => timeToFrameIndex(t, 30));
  assert.deepEqual(frameIndices, [0, 60, 120, 180, 240, 300]);

  const scaled = computeScaledDimensions(1280, 720, '75');
  assert.deepEqual(scaled, { width: 960, height: 540 });

  assert.equal(
    buildFrameFilename('studio-demo', 1, plan.timestamps[0], 'image/png'),
    'studio-demo_frame-001_00-00-000.png',
  );
  assert.equal(
    buildFrameFilename('studio-demo', 6, plan.timestamps[5], 'image/png'),
    'studio-demo_frame-006_00-10-000.png',
  );
  assert.equal(buildZipFilename('studio-demo', 6), 'studio-demo_frames_6f.zip');
  assert.equal(
    buildContactSheetFilename('studio-demo', 6, 'image/png'),
    'studio-demo_contact-sheet_6f.png',
  );

  // Contact sheet layout for 6 frames of 960x540 -> 3x2 grid at 1168x614
  const sheet = computeContactSheetLayout(6, scaled.width, scaled.height);
  assert.equal(sheet.columns, 3);
  assert.equal(sheet.rows, 2);
  assert.equal(sheet.thumbWidth, 360);
  assert.equal(sheet.thumbHeight, 203);
  assert.equal(sheet.width, 1168);
  assert.equal(sheet.height, 614);
  assert.equal(sheet.cells.length, 6);
});

test('planIntervalTimestamps handles normal, truncation cap, and invalid inputs', () => {
  const normal = planIntervalTimestamps(0, 10, 2, 10);
  assert.equal(normal.errorKey, undefined);
  assert.equal(normal.truncated, false);
  assert.deepEqual(normal.timestamps, [0, 2, 4, 6, 8, 10]);

  const partial = planIntervalTimestamps(1, 6, 2, 10);
  assert.deepEqual(partial.timestamps, [1, 3, 5]);

  const capped = planIntervalTimestamps(0, 100, 1, 100, BOUNDS.maxBatchFrames);
  assert.equal(capped.truncated, true);
  assert.equal(capped.timestamps.length, BOUNDS.maxBatchFrames);

  assert.equal(planIntervalTimestamps(0, 10, 0.05, 10).errorKey, 'errorIntervalBounds');
  assert.equal(planIntervalTimestamps(5, 5, 1, 10).errorKey, 'errorInvalidRange');
  assert.equal(planIntervalTimestamps(0, 12, 1, 10).errorKey, 'errorInvalidRange');
  assert.equal(planIntervalTimestamps(0, 10, 1, 0).errorKey, 'errorInvalidDuration');
});

test('planEvenSpacedTimestamps validates bounds cleanly', () => {
  assert.deepEqual(planEvenSpacedTimestamps(2, 8, 2, 10).timestamps, [2, 8]);
  assert.equal(planEvenSpacedTimestamps(0, 10, 36, 10).timestamps.length, 36);
  assert.equal(planEvenSpacedTimestamps(0, 10, 1, 10).errorKey, 'errorEvenCountBounds');
  assert.equal(planEvenSpacedTimestamps(0, 10, 37, 10).errorKey, 'errorEvenCountBounds');
  assert.equal(planEvenSpacedTimestamps(0, 10, 3.5, 10).errorKey, 'errorEvenCountBounds');
  assert.equal(planEvenSpacedTimestamps(7, 3, 4, 10).errorKey, 'errorInvalidRange');
});

test('filename helpers sanitize special characters and select extensions', () => {
  assert.equal(extensionForFormat('image/png'), 'png');
  assert.equal(extensionForFormat('image/jpeg'), 'jpg');
  assert.equal(extensionForFormat('image/webp'), 'webp');

  assert.equal(sanitizeFilenameStem('  My Clip: 2026/04?.mp4  '), 'My-Clip-2026-04');
  assert.equal(sanitizeFilenameStem(''), 'video');
  assert.equal(
    buildFrameFilename('clip.webm', 12, 4.25, 'image/jpeg'),
    'clip_frame-012_00-04-250.jpg',
  );
});

test('chooseContactSheetColumns and computeContactSheetLayout handle edge counts', () => {
  assert.equal(chooseContactSheetColumns(1), 1);
  assert.equal(chooseContactSheetColumns(2), 2);
  assert.equal(chooseContactSheetColumns(3), 3);
  assert.equal(chooseContactSheetColumns(4), 2);
  assert.equal(chooseContactSheetColumns(6), 3);
  assert.equal(chooseContactSheetColumns(12), 4);
  assert.equal(chooseContactSheetColumns(20), 5);
  assert.equal(chooseContactSheetColumns(24), 6);

  const empty = computeContactSheetLayout(0, 1280, 720);
  assert.equal(empty.cells.length, 0);
  assert.equal(empty.rows, 0);
  assert.ok(empty.width > 0 && empty.height > 0);
});

test('crc32 matches canonical IEEE 802.3 test vector', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(bytes), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0x00000000);
});

test('buildStoredZip writes valid method-0 ZIP archive with deduplicated entries', () => {
  const payloadA = new TextEncoder().encode('hello frame one');
  const payloadB = new TextEncoder().encode('frame two bytes!');

  const zip = buildStoredZip([
    { name: 'frame.png', data: payloadA },
    { name: 'frame.png', data: payloadB },
  ]);

  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const decoder = new TextDecoder();

  // First local header
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(6, true), 0x0800); // UTF-8 flag
  assert.equal(view.getUint16(8, true), 0); // Stored method 0
  assert.equal(view.getUint32(14, true), crc32(payloadA));
  assert.equal(view.getUint32(18, true), payloadA.length);
  assert.equal(view.getUint32(22, true), payloadA.length);
  const nameLen1 = view.getUint16(26, true);
  assert.equal(decoder.decode(zip.subarray(30, 30 + nameLen1)), 'frame.png');
  const data1Start = 30 + nameLen1;
  assert.deepEqual(zip.subarray(data1Start, data1Start + payloadA.length), payloadA);

  // Second local header (deduplicated filename)
  const local2Offset = data1Start + payloadA.length;
  assert.equal(view.getUint32(local2Offset, true), 0x04034b50);
  const nameLen2 = view.getUint16(local2Offset + 26, true);
  const name2 = decoder.decode(zip.subarray(local2Offset + 30, local2Offset + 30 + nameLen2));
  assert.equal(name2, 'frame-2.png');
  const data2Start = local2Offset + 30 + nameLen2;
  assert.deepEqual(zip.subarray(data2Start, data2Start + payloadB.length), payloadB);

  // End of central directory at tail
  const eocdOffset = zip.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 2);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  assert.equal(view.getUint32(cdOffset, true), 0x02014b50);
});

test('computeDemoSceneState produces deterministic bounded animation state', () => {
  const s0 = computeDemoSceneState(0, 10, 30);
  const sQuarter = computeDemoSceneState(2.5, 10, 30);
  const sMid = computeDemoSceneState(5, 10, 30);
  const sEnd = computeDemoSceneState(10, 10, 30);

  assert.equal(s0.frameNumber, 0);
  assert.equal(s0.totalFrames, 300);
  assert.equal(s0.progress, 0);
  assert.equal(sMid.frameNumber, 150);
  assert.equal(sMid.progress, 0.5);
  assert.equal(sEnd.frameNumber, 300);
  assert.equal(sEnd.progress, 1);
  assert.equal(s0.barHeights.length, 16);
  assert.notEqual(s0.orbX, sQuarter.orbX);
  assert.notEqual(s0.ringAngleRad, sMid.ringAngleRad);
  assert.deepEqual(sMid, computeDemoSceneState(5, 10, 30));
});
