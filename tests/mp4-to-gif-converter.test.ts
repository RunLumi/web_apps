import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFfmpegCommand,
  buildFrameSequenceIndices,
  buildMedianCutPalette,
  buildOutputFilename,
  computeFrameDelayCs,
  computeSampleTimestamps,
  computeScaledDimensions,
  DEFAULT_SETTINGS,
  encodeAnimatedGif,
  estimateGifOutput,
  inspectGifBytes,
  isSupportedVideoFile,
  lzwEncode,
  PRESETS,
  quantizeFrameToIndices,
  validateGifSettings,
} from '../src/apps/mp4-to-gif-converter/gifEncoder.ts';

/**
 * Pure-TS GIF89a LZW decoder strictly following the GIF89a specification.
 * Used to round-trip verify every encoded frame pixel-for-pixel.
 */
function lzwDecode(data: Uint8Array, minCodeSize: number, expectedPixels: number): Uint8Array {
  // Flatten 255-byte sub-blocks into a raw bitstream
  const rawBytes: number[] = [];
  let pos = 0;
  while (pos < data.length) {
    const subLen = data[pos];
    pos += 1;
    if (subLen === 0) break;
    for (let i = 0; i < subLen; i += 1) {
      rawBytes.push(data[pos + i]);
    }
    pos += subLen;
  }

  let bitPos = 0;
  const readCode = (bits: number): number => {
    let code = 0;
    for (let i = 0; i < bits; i += 1) {
      const byteIdx = bitPos >> 3;
      const bitIdx = bitPos & 7;
      if (byteIdx < rawBytes.length) {
        code |= ((rawBytes[byteIdx] >> bitIdx) & 1) << i;
      }
      bitPos += 1;
    }
    return code;
  };

  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let dict: number[][] = [];
  const resetDict = () => {
    dict = [];
    for (let i = 0; i < clearCode; i += 1) dict[i] = [i];
    dict[clearCode] = [];
    dict[eoiCode] = [];
    codeSize = minCodeSize + 1;
  };

  resetDict();
  const out: number[] = [];
  let prevEntry: number[] | null = null;

  while (true) {
    const code = readCode(codeSize);
    if (code === clearCode) {
      resetDict();
      prevEntry = null;
      continue;
    }
    if (code === eoiCode) {
      break;
    }

    let entry: number[];
    if (code < dict.length && dict[code] !== undefined) {
      entry = dict[code];
    } else if (code === dict.length && prevEntry !== null) {
      entry = [...prevEntry, prevEntry[0]];
    } else {
      throw new Error(`Invalid LZW code ${code} (dict.length=${dict.length}, codeSize=${codeSize})`);
    }

    for (let i = 0; i < entry.length; i += 1) out.push(entry[i]);

    if (prevEntry !== null && dict.length < 4096) {
      dict.push([...prevEntry, entry[0]]);
      if (dict.length === (1 << codeSize) && codeSize < 12) {
        codeSize += 1;
      }
    }
    prevEntry = entry;
  }

  assert.equal(out.length, expectedPixels, 'Decoded pixel count must match expected frame size');
  return new Uint8Array(out);
}

/**
 * Extracts raw LZW sub-block bytes for each frame in a GIF89a binary buffer.
 */
function extractFrameLzwBlocks(bytes: Uint8Array): Uint8Array[] {
  const blocks: Uint8Array[] = [];
  const packed = bytes[10];
  let pos = 13 + ((packed & 0x80) !== 0 ? (1 << ((packed & 0x07) + 1)) * 3 : 0);
  while (pos < bytes.length) {
    const intro = bytes[pos++];
    if (intro === 0x3b) break;
    if (intro === 0x21) {
      pos++; // label
      while (pos < bytes.length) {
        const subLen = bytes[pos++];
        if (subLen === 0) break;
        pos += subLen;
      }
      continue;
    }
    if (intro === 0x2c) {
      const imgPacked = bytes[pos + 8];
      pos += 9;
      if ((imgPacked & 0x80) !== 0) {
        pos += (1 << ((imgPacked & 0x07) + 1)) * 3;
      }
      pos += 1; // minCodeSize
      const start = pos;
      while (pos < bytes.length) {
        const subLen = bytes[pos++];
        if (subLen === 0) break;
        pos += subLen;
      }
      blocks.push(bytes.subarray(start, pos));
    }
  }
  return blocks;
}

function makeSolidFrame(w: number, h: number, r: number, g: number, b: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    rgba[i * 4] = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

function makeGradientFrame(w: number, h: number, phase = 0): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      rgba[i] = Math.round(((x + phase) % w) / Math.max(1, w - 1) * 255);
      rgba[i + 1] = Math.round((y / Math.max(1, h - 1)) * 255);
      rgba[i + 2] = Math.round(128 + 127 * Math.sin((x + y + phase) * 0.12));
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

function makeNoisyIndices(count: number, maxVal: number): Uint8Array {
  // Deterministic linear congruential PRNG so LZW dictionary fills and resets repeatedly
  const out = new Uint8Array(count);
  let seed = 0x12345678;
  for (let i = 0; i < count; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    out[i] = (seed >>> 20) % maxVal;
  }
  return out;
}

describe('mp4-to-gif-converter pure GIF89a encoder', () => {
  it('encodes valid GIF89a header, NETSCAPE2.0 infinite loop, delays, and trailer', () => {
    const w = 16;
    const h = 12;
    const frames = [
      { rgba: makeSolidFrame(w, h, 255, 40, 80), width: w, height: h },
      { rgba: makeSolidFrame(w, h, 40, 180, 255), width: w, height: h },
      { rgba: makeSolidFrame(w, h, 250, 220, 40), width: w, height: h },
    ];
    const result = encodeAnimatedGif(frames, {
      width: w,
      height: h,
      fps: 10,
      paletteSize: 32,
      dither: 'none',
      loopMode: 'forever',
    });

    const info = inspectGifBytes(result.bytes);
    assert.equal(info.validHeader, true);
    assert.equal(info.signature, 'GIF89a');
    assert.equal(info.width, w);
    assert.equal(info.height, h);
    assert.equal(info.hasGlobalColorTable, true);
    assert.equal(info.globalColorTableSize, 32);
    assert.equal(info.hasNetscapeLoop, true);
    assert.equal(info.loopCount, 0);
    assert.equal(info.frameCount, 3);
    assert.equal(info.hasTrailer, true);
    assert.deepEqual(info.errors, []);
    for (const f of info.frames) {
      assert.equal(f.delayCs, 10);
      assert.equal(f.disposalMethod, 2);
      assert.equal(f.minCodeSize, 5);
    }
  });

  it('omits NETSCAPE2.0 extension when loopMode is once', () => {
    const w = 8;
    const h = 8;
    const result = encodeAnimatedGif(
      [{ rgba: makeSolidFrame(w, h, 20, 200, 120), width: w, height: h }],
      {
        width: w,
        height: h,
        fps: 12,
        paletteSize: 64,
        dither: 'none',
        loopMode: 'once',
      },
    );
    const info = inspectGifBytes(result.bytes);
    assert.equal(info.validHeader, true);
    assert.equal(info.hasNetscapeLoop, false);
    assert.equal(info.loopCount, null);
    assert.equal(info.globalColorTableSize, 64);
    assert.equal(info.hasTrailer, true);
  });

  it('builds seamless ping-pong boomerang sequences without duplicating endpoints', () => {
    assert.deepEqual(buildFrameSequenceIndices(4, 'ping-pong'), [0, 1, 2, 3, 2, 1]);
    assert.deepEqual(buildFrameSequenceIndices(2, 'ping-pong'), [0, 1]);
    assert.deepEqual(buildFrameSequenceIndices(5, 'forever'), [0, 1, 2, 3, 4]);

    const w = 10;
    const h = 10;
    const frames = [0, 1, 2, 3].map((i) => ({
      rgba: makeSolidFrame(w, h, i * 70, 50, 255 - i * 60),
      width: w,
      height: h,
    }));
    const result = encodeAnimatedGif(frames, {
      width: w,
      height: h,
      fps: 12,
      paletteSize: 32,
      dither: 'none',
      loopMode: 'ping-pong',
    });
    const info = inspectGifBytes(result.bytes);
    assert.equal(info.frameCount, 6);
    assert.equal(info.hasNetscapeLoop, true);
    assert.equal(info.loopCount, 0);
    assert.deepEqual(info.errors, []);
  });

  it('median-cut quantizer respects target palette limit and power-of-2 padding', () => {
    const grad = makeGradientFrame(48, 36);
    const rgb = new Uint8Array(48 * 36 * 3);
    for (let i = 0; i < 48 * 36; i += 1) {
      rgb[i * 3] = grad[i * 4];
      rgb[i * 3 + 1] = grad[i * 4 + 1];
      rgb[i * 3 + 2] = grad[i * 4 + 2];
    }

    for (const target of [32, 64, 128, 256] as const) {
      const { palette, colorCount, uniqueColors } = buildMedianCutPalette(rgb, target);
      assert.equal(colorCount, target);
      assert.equal(palette.length, target * 3);
      assert.ok(uniqueColors <= target && uniqueColors >= 1);
    }
  });

  it('round-trips LZW encoding/decoding across multiple 4096-entry dictionary resets', () => {
    // 18,000 high-entropy pixels with 256 values guarantees multiple LZW table clears
    const indices = makeNoisyIndices(18000, 256);
    const encoded = lzwEncode(indices, 8);
    const decoded = lzwDecode(encoded, 8, indices.length);
    assert.deepEqual(decoded, indices);

    // Also test minCodeSize = 5 (32-color palette) with high entropy
    const smallIndices = makeNoisyIndices(15000, 32);
    const encodedSmall = lzwEncode(smallIndices, 5);
    const decodedSmall = lzwDecode(encodedSmall, 5, smallIndices.length);
    assert.deepEqual(decodedSmall, smallIndices);

    // Also test full animated GIF frame LZW extraction round-trip on noisy RGBA
    const w = 80;
    const h = 60;
    const noisyRgba = new Uint8ClampedArray(w * h * 4);
    let seed = 0xabcdef01;
    for (let i = 0; i < w * h; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      noisyRgba[i * 4] = seed & 0xff;
      noisyRgba[i * 4 + 1] = (seed >>> 8) & 0xff;
      noisyRgba[i * 4 + 2] = (seed >>> 16) & 0xff;
      noisyRgba[i * 4 + 3] = 255;
    }
    const gif = encodeAnimatedGif([{ rgba: noisyRgba, width: w, height: h }], {
      width: w,
      height: h,
      fps: 12,
      paletteSize: 256,
      dither: 'floyd-steinberg',
      loopMode: 'forever',
    });
    const info = inspectGifBytes(gif.bytes);
    assert.equal(info.validHeader, true);
    assert.equal(info.hasTrailer, true);
    assert.deepEqual(info.errors, []);
    const lzwBlocks = extractFrameLzwBlocks(gif.bytes);
    assert.equal(lzwBlocks.length, 1);
    const roundTripped = lzwDecode(lzwBlocks[0], info.frames[0].minCodeSize, w * h);
    assert.equal(roundTripped.length, w * h);
  });

  it('produces distinct outputs for none, bayer, and floyd-steinberg dithering', () => {
    const w = 48;
    const h = 32;
    const rgba = makeGradientFrame(w, h);
    const rgb = new Uint8Array(w * h * 3);
    for (let i = 0; i < w * h; i += 1) {
      rgb[i * 3] = rgba[i * 4];
      rgb[i * 3 + 1] = rgba[i * 4 + 1];
      rgb[i * 3 + 2] = rgba[i * 4 + 2];
    }
    const { palette, uniqueColors } = buildMedianCutPalette(rgb, 32);
    const noneIdx = quantizeFrameToIndices(rgba, w, h, palette, uniqueColors, 'none');
    const bayerIdx = quantizeFrameToIndices(rgba, w, h, palette, uniqueColors, 'bayer');
    const fsIdx = quantizeFrameToIndices(rgba, w, h, palette, uniqueColors, 'floyd-steinberg');

    let diffNoneBayer = 0;
    let diffNoneFs = 0;
    let diffBayerFs = 0;
    for (let i = 0; i < w * h; i += 1) {
      if (noneIdx[i] !== bayerIdx[i]) diffNoneBayer += 1;
      if (noneIdx[i] !== fsIdx[i]) diffNoneFs += 1;
      if (bayerIdx[i] !== fsIdx[i]) diffBayerFs += 1;
    }
    assert.ok(diffNoneBayer > 50, 'Bayer dithering should alter gradient quantization');
    assert.ok(diffNoneFs > 50, 'Floyd-Steinberg dithering should alter gradient quantization');
    assert.ok(diffBayerFs > 50, 'Bayer and Floyd-Steinberg should produce distinct patterns');
  });

  it('computes exact geometry, delays, timestamps, and worked example estimate', () => {
    const dims = computeScaledDimensions(1920, 1080, 640);
    assert.deepEqual(dims, { width: 640, height: 360 });
    assert.equal(computeFrameDelayCs(12, 1), 8);
    assert.equal(computeFrameDelayCs(15, 1), 7);
    assert.equal(computeFrameDelayCs(24, 2), 2);
    assert.equal(computeSampleTimestamps(0, 2.5, 12).length, 30);

    // Worked example matching locales/en.json & locales/vi.json
    const est = estimateGifOutput({
      sourceWidth: 1920,
      sourceHeight: 1080,
      settings: {
        width: 640,
        fps: 12,
        paletteSize: 128,
        dither: 'floyd-steinberg',
        loopMode: 'forever',
        speed: 1,
        startSec: 0,
        endSec: 2.5,
      },
    });
    assert.equal(est.width, 640);
    assert.equal(est.height, 360);
    assert.equal(est.sourceFrames, 30);
    assert.equal(est.outputFrames, 30);
    assert.equal(est.delayCs, 8);
    assert.equal(est.delayMs, 80);
    assert.equal(est.outputDurationSec, 2.4);
    assert.equal(est.budgets.length, 3);
    assert.equal(est.budgets[0].id, 'discord');
    assert.equal(est.budgets[0].limitBytes, 8_000_000);
    assert.equal(est.budgets[1].id, 'slack');
    assert.equal(est.budgets[1].limitBytes, 10_000_000);
    assert.equal(est.budgets[2].id, 'github');
    assert.equal(est.budgets[2].limitBytes, 15_000_000);
    assert.ok(est.estimatedBytes > 500_000 && est.estimatedBytes < 8_000_000);

    // Verify ping-pong estimate doubles minus 2
    const ppEst = estimateGifOutput({
      sourceWidth: 1920,
      sourceHeight: 1080,
      settings: { ...DEFAULT_SETTINGS, loopMode: 'ping-pong', startSec: 0, endSec: 2.5, fps: 12 },
    });
    assert.equal(ppEst.sourceFrames, 30);
    assert.equal(ppEst.outputFrames, 58);
  });

  it('validates settings bounds, video filenames, presets, and FFmpeg command', () => {
    assert.deepEqual(validateGifSettings(DEFAULT_SETTINGS), []);
    assert.equal(PRESETS.length, 5);
    assert.ok(validateGifSettings({ ...DEFAULT_SETTINGS, width: 64 }).includes('width-range'));
    assert.ok(validateGifSettings({ ...DEFAULT_SETTINGS, width: 1200 }).includes('width-range'));
    assert.ok(validateGifSettings({ ...DEFAULT_SETTINGS, fps: 2 }).includes('fps-range'));
    assert.ok(validateGifSettings({ ...DEFAULT_SETTINGS, fps: 60 }).includes('fps-range'));
    assert.ok(validateGifSettings({ ...DEFAULT_SETTINGS, speed: 4 }).includes('speed-range'));
    assert.ok(validateGifSettings({ ...DEFAULT_SETTINGS, startSec: 2, endSec: 1 }).includes('trim-order'));
    assert.ok(validateGifSettings({ ...DEFAULT_SETTINGS, startSec: 1, endSec: 1.05 }).includes('trim-duration'));

    assert.equal(isSupportedVideoFile('video/mp4', 'demo.mp4'), true);
    assert.equal(isSupportedVideoFile('', 'clip.MOV'), true);
    assert.equal(isSupportedVideoFile('image/png', 'photo.png'), false);

    assert.equal(buildOutputFilename('Product Demo.mp4', 'github-readme'), 'product-demo-github-readme.gif');

    const cmd = buildFfmpegCommand(
      { ...DEFAULT_SETTINGS, loopMode: 'ping-pong', speed: 1.5 },
      'demo.mp4',
      'demo.gif',
    );
    assert.ok(cmd.includes('fps=12'));
    assert.ok(cmd.includes('scale=640:-1'));
    assert.ok(cmd.includes('max_colors=128'));
    assert.ok(cmd.includes('dither=floyd_steinberg'));
    assert.ok(cmd.includes('reverse'));
    assert.ok(cmd.includes('setpts=PTS/1.5'));
    assert.ok(cmd.includes('-loop 0'));

    const onceCmd = buildFfmpegCommand({ ...DEFAULT_SETTINGS, loopMode: 'once' });
    assert.ok(onceCmd.includes('-loop -1'));
  });
});
