import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyGlobalDelay,
  applySpeedMultiplier,
  BOUNDS,
  browserEffectiveDelayMs,
  buildDelayChartData,
  buildDemoGifBytes,
  buildEditedGifFilename,
  buildFramePngFilename,
  buildFramesZipFilename,
  buildSpriteSheetFilename,
  buildStoredZip,
  computeSpriteSheetLayout,
  computeTimingSummary,
  crc32,
  createTimelineFromDecoded,
  decimateFrames,
  decodeGifFrames,
  encodeGifFrames,
  GifDecodeError,
  isAcceptedGifFile,
  isDelayBrowserClamped,
  moveFrame,
  resetTimeline,
  resolvePlaybackSequence,
  setFrameDelayOverride,
  toggleFrameKept,
  type EncodeFrameInput,
} from '../src/apps/gif-frame-speed-editor/gifStudio.ts';

function u16le(n: number): number[] {
  return [n & 0xff, (n >> 8) & 0xff];
}

function readU32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readU16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

/**
 * Helper to encode raw color indices with uncompressed LZW (clear code before each symbol)
 * for deterministic synthetic GIF unit tests (disposal methods, interlacing, etc.).
 */
function tinyLzw(indices: number[], minCodeSize: number): number[] {
  const clear = 1 << minCodeSize;
  const eoi = clear + 1;
  const codeSize = minCodeSize + 1;
  const out: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;
  const emit = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      out.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };
  emit(clear);
  for (const idx of indices) {
    emit(idx);
    emit(clear);
  }
  emit(eoi);
  if (bitCount > 0) out.push(bitBuf & 0xff);
  const wrapped: number[] = [minCodeSize];
  let pos = 0;
  while (pos < out.length) {
    const chunk = out.slice(pos, pos + 255);
    wrapped.push(chunk.length, ...chunk);
    pos += chunk.length;
  }
  wrapped.push(0);
  return wrapped;
}

function buildSyntheticDisposalGif(): Uint8Array {
  // 2x2 GIF89a with 4 colors: 0=black, 1=red, 2=green, 3=blue
  const header = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]; // GIF89a
  const lsd = [...u16le(2), ...u16le(2), 0x80 | (1 << 4) | 1, 0, 0]; // GCT size 4 (bits=2)
  const gct = [
    0, 0, 0,       // 0: black
    255, 0, 0,     // 1: red
    0, 255, 0,     // 2: green
    0, 0, 255,     // 3: blue
  ];

  // Frame 0: full 2x2 red, disposal 1 (leave), delay 100ms
  const f0 = [
    0x21, 0xf9, 0x04, 1 << 2, ...u16le(10), 0, 0,
    0x2c, ...u16le(0), ...u16le(0), ...u16le(2), ...u16le(2), 0,
    ...tinyLzw([1, 1, 1, 1], 2),
  ];

  // Frame 1: 1x1 green at (0,0), disposal 2 (restore to background/transparent), delay 50ms
  const f1 = [
    0x21, 0xf9, 0x04, 2 << 2, ...u16le(5), 0, 0,
    0x2c, ...u16le(0), ...u16le(0), ...u16le(1), ...u16le(1), 0,
    ...tinyLzw([2], 2),
  ];

  // Frame 2: 1x1 blue at (1,0), disposal 3 (restore to previous canvas state), delay 80ms
  const f2 = [
    0x21, 0xf9, 0x04, 3 << 2, ...u16le(8), 0, 0,
    0x2c, ...u16le(1), ...u16le(0), ...u16le(1), ...u16le(1), 0,
    ...tinyLzw([3], 2),
  ];

  // Frame 3: 1x1 green at (1,1), transparent index 0 (so it restores f2's saved state: (0,0) transparent, (1,0) red!)
  const f3 = [
    0x21, 0xf9, 0x04, (0 << 2) | 1, ...u16le(1), 0, 0, // 10ms -> triggers clamp warning!
    0x2c, ...u16le(1), ...u16le(1), ...u16le(1), ...u16le(1), 0,
    ...tinyLzw([2], 2),
  ];

  return new Uint8Array([...header, ...lsd, ...gct, ...f0, ...f1, ...f2, ...f3, 0x3b]);
}

function buildSyntheticInterlacedGif(): Uint8Array {
  // 1x8 interlaced GIF89a with distinct row colors 0..7
  const header = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61];
  const lsd = [...u16le(1), ...u16le(8), 0x80 | (2 << 4) | 2, 0, 0]; // GCT size 8 (3 bits)
  const gct: number[] = [];
  for (let i = 0; i < 8; i++) {
    gct.push(i * 30, 0, 255 - i * 30);
  }
  // Interlace pass order for height 8: pass0=[0], pass1=[4], pass2=[2,6], pass3=[1,3,5,7]
  const storedOrder = [0, 4, 2, 6, 1, 3, 5, 7];
  const frame = [
    0x21, 0xf9, 0x04, 0, ...u16le(10), 0, 0,
    0x2c, ...u16le(0), ...u16le(0), ...u16le(1), ...u16le(8), 0x40, // interlaced flag
    ...tinyLzw(storedOrder, 3),
  ];
  return new Uint8Array([...header, ...lsd, ...gct, ...frame, 0x3b]);
}

test('buildDemoGifBytes generates a valid 12-frame 160x120 animated GIF89a', () => {
  const bytes = buildDemoGifBytes();
  const decoded = decodeGifFrames(bytes);

  assert.equal(decoded.version, 'GIF89a');
  assert.equal(decoded.width, 160);
  assert.equal(decoded.height, 120);
  assert.equal(decoded.loopCount, 0);
  assert.equal(decoded.frames.length, 12);

  for (const frame of decoded.frames) {
    assert.equal(frame.delayMs, 100);
    assert.equal(frame.rgba.length, 160 * 120 * 4);
  }

  // Ensure frames actually differ (genuine animation, not duplicate static frame)
  const diffCount = decoded.frames[0].rgba.reduce(
    (acc, val, idx) => acc + (val !== decoded.frames[6].rgba[idx] ? 1 : 0),
    0,
  );
  assert.ok(diffCount > 100, 'Demo GIF frames must visually animate');
});

test('worked example: decimate every 2nd + Ping-Pong + 2x speed matches exact documented numbers', () => {
  const decoded = decodeGifFrames(buildDemoGifBytes());
  let timeline = createTimelineFromDecoded(decoded);

  // Original timing
  const origSeq = resolvePlaybackSequence(timeline, { speed: 1, reverse: false, boomerang: false });
  const origSummary = computeTimingSummary(origSeq, decoded.frames, timeline.length);
  assert.equal(origSummary.originalDurationMs, 1200);
  assert.equal(origSummary.effectiveFps, 10);

  // Step 1: Decimate every 2nd frame -> keeps 6 source frames (0,2,4,6,8,10)
  timeline = decimateFrames(timeline, 2);
  const kept = timeline.filter((f) => f.kept);
  assert.deepEqual(
    kept.map((f) => f.sourceIndex),
    [0, 2, 4, 6, 8, 10],
  );

  // Step 2: Ping-Pong (Boomerang) -> 10 frames; Step 3: 2x speed -> 50ms each
  const seq = resolvePlaybackSequence(timeline, { speed: 2, reverse: false, boomerang: true });
  assert.equal(seq.length, 10);
  assert.deepEqual(
    seq.map((s) => s.sourceIndex),
    [0, 2, 4, 6, 8, 10, 8, 6, 4, 2],
  );
  assert.ok(seq.every((s) => s.delayMs === 50));
  assert.ok(seq.every((s) => !s.isClamped));

  const summary = computeTimingSummary(seq, decoded.frames, kept.length);
  assert.equal(summary.outputDurationMs, 500);
  assert.equal(summary.effectiveFps, 20);
  assert.equal(summary.hasClampedFrames, false);

  // Sprite sheet 4 columns with 8px padding
  const sheet = computeSpriteSheetLayout(10, 160, 120, 4, 8);
  assert.equal(sheet.cols, 4);
  assert.equal(sheet.rows, 3);
  assert.equal(sheet.width, 680);
  assert.equal(sheet.height, 392);

  // Round-trip re-encode & decode
  const editedBytes = encodeGifFrames(
    seq.map((step) => ({
      width: decoded.width,
      height: decoded.height,
      rgba: decoded.frames[step.sourceIndex].rgba,
      delayMs: step.delayMs,
    })),
    { loopCount: 3 },
  );
  const redecoded = decodeGifFrames(editedBytes);
  assert.equal(redecoded.version, 'GIF89a');
  assert.equal(redecoded.frames.length, 10);
  assert.equal(redecoded.loopCount, 3);
  assert.ok(redecoded.frames.every((f) => f.delayMs === 50));

  // Verify documented export filenames
  assert.equal(
    buildEditedGifFilename('demo-telemetry.gif', { speed: 2, reverse: false, boomerang: true }),
    'demo-telemetry_2x_boomerang_edited.gif',
  );
  assert.equal(
    buildSpriteSheetFilename('demo-telemetry.gif', 4, 10),
    'demo-telemetry_sheet_4col_10f.png',
  );
  assert.equal(buildFramesZipFilename('demo-telemetry.gif', 10), 'demo-telemetry_frames_10f.zip');
  assert.equal(buildFramePngFilename('demo-telemetry.gif', 0), 'demo-telemetry_frame-001.png');
});

test('browser <20ms delay clamp warning detects 0ms, 10ms, and over-sped frames', () => {
  assert.equal(isDelayBrowserClamped(0), true);
  assert.equal(isDelayBrowserClamped(10), true);
  assert.equal(isDelayBrowserClamped(19), true);
  assert.equal(isDelayBrowserClamped(20), false);
  assert.equal(isDelayBrowserClamped(100), false);

  assert.equal(browserEffectiveDelayMs(10), 100);
  assert.equal(browserEffectiveDelayMs(0), 100);
  assert.equal(browserEffectiveDelayMs(20), 20);

  // Speeding up a 50ms frame by 4x produces 12.5ms -> quantized to 10ms -> clamped!
  const sped = applySpeedMultiplier(50, 4);
  assert.equal(sped, 10);
  assert.equal(isDelayBrowserClamped(sped), true);

  // Check chart data marks clamped bars and boomerang mirrors
  const timeline = [
    { id: 'f-0', sourceIndex: 0, delayMs: 50, overrideDelayMs: null, kept: true },
    { id: 'f-1', sourceIndex: 1, delayMs: 120, overrideDelayMs: null, kept: true },
    { id: 'f-2', sourceIndex: 2, delayMs: 120, overrideDelayMs: null, kept: true },
  ];
  const seq = resolvePlaybackSequence(timeline, { speed: 4, reverse: false, boomerang: true });
  assert.equal(seq[0].isClamped, true);
  assert.equal(seq[3].isBoomerangMirror, true);

  const chart = buildDelayChartData(seq);
  assert.equal(chart.bars.length, 4);
  assert.equal(chart.bars[0].isClamped, true);
  assert.equal(chart.bars[3].isBoomerangMirror, true);
  assert.ok(chart.clampY >= chart.plotY && chart.clampY <= chart.plotY + chart.plotH);
});

test('reverse, boomerang edge cases, reorder, toggle keep, global delay & reset', () => {
  const decoded = decodeGifFrames(buildDemoGifBytes());
  let timeline = createTimelineFromDecoded(decoded).slice(0, 4);

  // Reverse
  const revSeq = resolvePlaybackSequence(timeline, { speed: 1, reverse: true, boomerang: false });
  assert.deepEqual(revSeq.map((f) => f.sourceIndex), [3, 2, 1, 0]);

  // Boomerang with 2 frames should NOT duplicate endpoints
  const twoFrameBoom = resolvePlaybackSequence(timeline.slice(0, 2), {
    speed: 1,
    reverse: false,
    boomerang: true,
  });
  assert.deepEqual(twoFrameBoom.map((f) => f.sourceIndex), [0, 1]);

  // Move right / left
  timeline = moveFrame(timeline, 0, 1);
  assert.deepEqual(timeline.map((f) => f.sourceIndex), [1, 0, 2, 3]);
  timeline = moveFrame(timeline, 0, -1); // boundary no-op
  assert.deepEqual(timeline.map((f) => f.sourceIndex), [1, 0, 2, 3]);

  // Delay override clamping
  timeline = setFrameDelayOverride(timeline, 1, 9999);
  assert.equal(timeline[1].overrideDelayMs, BOUNDS.maxDelayOverrideMs);
  timeline = setFrameDelayOverride(timeline, 1, 2);
  assert.equal(timeline[1].overrideDelayMs, BOUNDS.minDelayOverrideMs);

  // Global delay
  timeline = applyGlobalDelay(timeline, 250);
  assert.ok(timeline.every((f) => f.overrideDelayMs === 250));

  // Toggle keep
  timeline = toggleFrameKept(timeline, 2);
  assert.equal(timeline[2].kept, false);

  // Reset restores full 12-frame original timeline
  const restored = resetTimeline(decoded);
  assert.equal(restored.length, 12);
  assert.ok(restored.every((f) => f.kept && f.overrideDelayMs === null));
});

test('decodeGifFrames accurately handles disposal methods 0, 1, 2, and 3', () => {
  const bytes = buildSyntheticDisposalGif();
  const decoded = decodeGifFrames(bytes);

  assert.equal(decoded.frames.length, 4);
  assert.equal(decoded.frames[0].disposal, 1);
  assert.equal(decoded.frames[1].disposal, 2);
  assert.equal(decoded.frames[2].disposal, 3);
  assert.equal(decoded.frames[3].delayMs, 10);
  assert.equal(isDelayBrowserClamped(decoded.frames[3].delayMs), true);

  // Frame 0: (0,0) red
  assert.deepEqual(Array.from(decoded.frames[0].rgba.subarray(0, 4)), [255, 0, 0, 255]);

  // Frame 1: (0,0) overwritten to green; (1,0) stays red (disposal 1)
  assert.deepEqual(Array.from(decoded.frames[1].rgba.subarray(0, 4)), [0, 255, 0, 255]);
  assert.deepEqual(Array.from(decoded.frames[1].rgba.subarray(4, 8)), [255, 0, 0, 255]);

  // Frame 2: previous disposal 2 cleared (0,0) to transparent; (1,0) drawn blue
  assert.deepEqual(Array.from(decoded.frames[2].rgba.subarray(0, 4)), [0, 0, 0, 0]);
  assert.deepEqual(Array.from(decoded.frames[2].rgba.subarray(4, 8)), [0, 0, 255, 255]);

  // Frame 3: previous disposal 3 restored pre-frame-2 state -> (1,0) back to red, (0,0) transparent!
  assert.deepEqual(Array.from(decoded.frames[3].rgba.subarray(0, 4)), [0, 0, 0, 0]);
  assert.deepEqual(Array.from(decoded.frames[3].rgba.subarray(4, 8)), [255, 0, 0, 255]);
  assert.deepEqual(Array.from(decoded.frames[3].rgba.subarray(12, 16)), [0, 255, 0, 255]);
});

test('decodeGifFrames deinterlaces interlaced GIF rows accurately', () => {
  const decoded = decodeGifFrames(buildSyntheticInterlacedGif());
  assert.equal(decoded.width, 1);
  assert.equal(decoded.height, 8);
  assert.equal(decoded.frames[0].interlaced, true);

  for (let y = 0; y < 8; y++) {
    const r = decoded.frames[0].rgba[y * 4];
    assert.equal(r, y * 30, `Row ${y} should match original color index after deinterlacing`);
  }
});

test('encodeGifFrames preserves transparency on round-trip', () => {
  const rgba = new Uint8Array(4 * 4 * 4);
  // Top-left 2x2 opaque magenta, rest fully transparent
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const p = (y * 4 + x) * 4;
      rgba[p] = 240;
      rgba[p + 1] = 20;
      rgba[p + 2] = 180;
      rgba[p + 3] = 255;
    }
  }
  const frames: EncodeFrameInput[] = [{ width: 4, height: 4, rgba, delayMs: 120 }];
  const encoded = encodeGifFrames(frames, { loopCount: 0 });
  const decoded = decodeGifFrames(encoded);

  assert.equal(decoded.frames[0].transparent, true);
  assert.equal(decoded.frames[0].delayMs, 120);
  // Top-left opaque pixel preserved
  assert.equal(decoded.frames[0].rgba[3], 255);
  assert.equal(decoded.frames[0].rgba[0], 240);
  // Bottom-right transparent pixel preserved
  const br = (3 * 4 + 3) * 4;
  assert.equal(decoded.frames[0].rgba[br + 3], 0);
});

test('CRC-32 and buildStoredZip produce valid standard ZIP archives', () => {
  const check = new TextEncoder().encode('123456789');
  assert.equal(crc32(check), 0xcbf43926);

  const fileA = new TextEncoder().encode('hello gif studio');
  const fileB = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const zip = buildStoredZip([
    { name: 'frame-001.txt', data: fileA },
    { name: 'frame-002.png', data: fileB },
  ]);

  // Verify Local File Header signature 0x04034b50
  assert.equal(readU32LE(zip, 0), 0x04034b50);
  assert.equal(readU32LE(zip, 14), crc32(fileA));
  const nameLenA = readU16LE(zip, 26);
  const dataLenA = readU32LE(zip, 18);
  assert.equal(dataLenA, fileA.length);
  const recoveredA = zip.subarray(30 + nameLenA, 30 + nameLenA + dataLenA);
  assert.deepEqual(Array.from(recoveredA), Array.from(fileA));

  // Verify second local file header
  const offB = 30 + nameLenA + dataLenA;
  assert.equal(readU32LE(zip, offB), 0x04034b50);
  assert.equal(readU32LE(zip, offB + 14), crc32(fileB));

  // Verify EOCD record at tail (22 bytes)
  const eocdOff = zip.length - 22;
  assert.equal(readU32LE(zip, eocdOff), 0x06054b50);
  assert.equal(readU16LE(zip, eocdOff + 10), 2);
  const centralOff = readU32LE(zip, eocdOff + 16);
  assert.equal(readU32LE(zip, centralOff), 0x02014b50);
});

test('validation rejects invalid, truncated, oversized, and non-GIF inputs', () => {
  assert.equal(isAcceptedGifFile('image/gif', 'clip.bin'), true);
  assert.equal(isAcceptedGifFile('', 'loop.GIF'), true);
  assert.equal(isAcceptedGifFile('image/png', 'photo.png'), false);

  assert.throws(
    () => decodeGifFrames(new Uint8Array([1, 2, 3])),
    (err: unknown) => err instanceof GifDecodeError && err.code === 'TRUNCATED',
  );

  assert.throws(
    () => decodeGifFrames(new TextEncoder().encode('PNG\r\n\x1a\n000000000')),
    (err: unknown) => err instanceof GifDecodeError && err.code === 'INVALID_HEADER',
  );

  // Oversized dimensions (3000x3000)
  const huge = new Uint8Array([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61,
    ...u16le(3000), ...u16le(3000),
    0x00, 0x00, 0x00,
  ]);
  assert.throws(
    () => decodeGifFrames(huge),
    (err: unknown) => err instanceof GifDecodeError && err.code === 'DIMENSIONS_TOO_LARGE',
  );

  // Valid header, zero frames
  const empty = new Uint8Array([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61,
    ...u16le(4), ...u16le(4),
    0x00, 0x00, 0x00,
    0x3b,
  ]);
  assert.throws(
    () => decodeGifFrames(empty),
    (err: unknown) => err instanceof GifDecodeError && err.code === 'NO_FRAMES',
  );
});
