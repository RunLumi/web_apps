export type GifVersion = 'GIF87a' | 'GIF89a';

export type GifErrorCode =
  | 'emptyFile'
  | 'invalidHeader'
  | 'truncatedData'
  | 'invalidLzw'
  | 'noFrames'
  | 'fileTooLarge'
  | 'dimensionsTooLarge'
  | 'tooManyFrames';

export type GifDecodeResult =
  | { ok: true; value: DecodedGif }
  | { ok: false; error: GifErrorCode };

export type GifDisposalMethod = 0 | 1 | 2 | 3;

export type GifFrame = {
  index: number;
  left: number;
  top: number;
  width: number;
  height: number;
  rawDelayCs: number;
  delayMs: number;
  disposal: GifDisposalMethod;
  hasTransparency: boolean;
  transparentIndex: number;
  interlaced: boolean;
  hasLocalColorTable: boolean;
  colorCount: number;
  rgba: Uint8ClampedArray;
};

export type DisposalCounts = {
  keep: number;
  restoreBackground: number;
  restorePrevious: number;
};

export type DecodedGif = {
  version: GifVersion;
  width: number;
  height: number;
  loopCount: number;
  hasGlobalColorTable: boolean;
  globalColorCount: number;
  backgroundColorIndex: number;
  backgroundColorRgb: [number, number, number] | null;
  fileSizeBytes: number;
  frames: GifFrame[];
  totalDurationMs: number;
  avgFps: number;
  minDelayMs: number;
  maxDelayMs: number;
  avgDelayMs: number;
  hasTransparency: boolean;
  uniqueColorEstimate: number;
  disposalCounts: DisposalCounts;
  interlacedFrameCount: number;
};

export type VideoContainerPreference = 'auto' | 'mp4' | 'webm';

export type VideoFormatCandidate = {
  container: 'mp4' | 'webm';
  ext: 'mp4' | 'webm';
  mimeType: string;
  codecLabel: string;
  supported: boolean;
};

export type VideoSizeEstimate = {
  gifBytes: number;
  mp4EstimatedBytes: number;
  webmVp9EstimatedBytes: number;
  webmVp8EstimatedBytes: number;
  targetBitrateBytes: number;
  mp4SavingsFraction: number;
  webmVp9SavingsFraction: number;
  webmVp8SavingsFraction: number;
};

export type EncodeGifFrameSpec = {
  left: number;
  top: number;
  width: number;
  height: number;
  indices: Uint8Array;
  delayCs: number;
  disposal?: GifDisposalMethod;
  transparentIndex?: number;
  interlaced?: boolean;
  localColorTable?: Uint8Array;
};

export type EncodeGifOptions = {
  width: number;
  height: number;
  globalColorTable?: Uint8Array;
  backgroundColorIndex?: number;
  loopCount?: number | null;
  frames: EncodeGifFrameSpec[];
};

export type FfmpegCommandOptions = {
  scale: number;
  speed: number;
  loopRepeat: number;
  bitrateMbps: number;
  matteColor: string;
};

export const MAX_GIF_BYTES = 64 * 1024 * 1024;
export const MAX_GIF_DIMENSION = 4096;
export const MAX_GIF_FRAMES = 600;
export const MAX_TOTAL_PIXELS = 120_000_000;

export const LOOP_REPEAT_PRESETS = [1, 2, 3, 5] as const;
export const SPEED_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export const BITRATE_PRESETS_MBPS = [0.5, 1, 2, 4, 6, 8] as const;
export const SCALE_PRESETS = [0.5, 0.75, 1, 1.5, 2] as const;
export const MATTE_SWATCHES = ['#0f172a', '#ffffff', '#000000', '#0d9488', '#2563eb'] as const;

export const DEMO_GIF_FILENAME = 'demo-prism-wave.gif';
export const DEMO_GIF_WIDTH = 240;
export const DEMO_GIF_HEIGHT = 140;
export const DEMO_GIF_FRAME_COUNT = 16;
export const DEMO_GIF_DELAY_CS = 8;

const MP4_MIME_CANDIDATES: readonly { mimeType: string; codecLabel: string }[] = [
  { mimeType: 'video/mp4;codecs=avc1.42E01E', codecLabel: 'MP4 · H.264 Baseline' },
  { mimeType: 'video/mp4;codecs=avc1', codecLabel: 'MP4 · H.264 (AVC)' },
  { mimeType: 'video/mp4', codecLabel: 'MP4 · Native' },
];

const WEBM_MIME_CANDIDATES: readonly { mimeType: string; codecLabel: string }[] = [
  { mimeType: 'video/webm;codecs=vp9', codecLabel: 'WebM · VP9' },
  { mimeType: 'video/webm;codecs=vp8', codecLabel: 'WebM · VP8' },
  { mimeType: 'video/webm', codecLabel: 'WebM · Native' },
];

function readU16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function writeU16LE(out: number[], value: number): void {
  const v = Math.max(0, Math.min(0xffff, Math.floor(value)));
  out.push(v & 0xff, (v >> 8) & 0xff);
}

function readSubBlocks(bytes: Uint8Array, startOffset: number): { data: Uint8Array; nextOffset: number } | null {
  let offset = startOffset;
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (offset < bytes.length) {
    const size = bytes[offset++];
    if (size === 0) {
      const merged = new Uint8Array(total);
      let pos = 0;
      for (const c of chunks) {
        merged.set(c, pos);
        pos += c.byteLength;
      }
      return { data: merged, nextOffset: offset };
    }
    if (offset + size > bytes.length) {
      return null;
    }
    chunks.push(bytes.subarray(offset, offset + size));
    total += size;
    offset += size;
  }

  return null;
}

function skipSubBlocks(bytes: Uint8Array, startOffset: number): number | null {
  let offset = startOffset;
  while (offset < bytes.length) {
    const size = bytes[offset++];
    if (size === 0) return offset;
    if (offset + size > bytes.length) return null;
    offset += size;
  }
  return null;
}

function writeSubBlocks(out: number[], data: Uint8Array): void {
  let offset = 0;
  while (offset < data.length) {
    const chunkLen = Math.min(255, data.length - offset);
    out.push(chunkLen);
    for (let i = 0; i < chunkLen; i++) {
      out.push(data[offset + i]);
    }
    offset += chunkLen;
  }
  out.push(0);
}

function normalizeColorTable(raw: Uint8Array, colorCount: number): Uint8Array {
  const expected = colorCount * 3;
  const table = new Uint8Array(expected);
  table.set(raw.subarray(0, Math.min(expected, raw.length)));
  return table;
}

function nextPowerOfTwoSize(colorCount: number): number {
  let size = 2;
  while (size < colorCount && size < 256) {
    size <<= 1;
  }
  return size;
}

function sizeToPackedBits(size: number): number {
  let bits = 0;
  let v = size;
  while (v > 2) {
    v >>= 1;
    bits += 1;
  }
  return Math.max(0, Math.min(7, bits));
}

/**
 * Reorders GIF interlaced scanlines (4 passes: 0/8, 4/8, 2/4, 1/2) into linear top-to-bottom rows.
 */
export function deinterlaceIndices(raw: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(width * height);
  const passStarts = [0, 4, 2, 1];
  const passSteps = [8, 8, 4, 2];
  let srcRow = 0;

  for (let p = 0; p < 4; p++) {
    for (let y = passStarts[p]; y < height; y += passSteps[p]) {
      const srcOffset = srcRow * width;
      const dstOffset = y * width;
      if (srcOffset >= raw.length) return out;
      const copyLen = Math.min(width, raw.length - srcOffset);
      out.set(raw.subarray(srcOffset, srcOffset + copyLen), dstOffset);
      srcRow += 1;
    }
  }
  return out;
}

/**
 * Converts linear top-to-bottom pixel indices into GIF 4-pass interlaced row order.
 */
export function interlaceIndices(linear: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(width * height);
  const passStarts = [0, 4, 2, 1];
  const passSteps = [8, 8, 4, 2];
  let dstRow = 0;

  for (let p = 0; p < 4; p++) {
    for (let y = passStarts[p]; y < height; y += passSteps[p]) {
      const srcOffset = y * width;
      const dstOffset = dstRow * width;
      if (srcOffset < linear.length) {
        const copyLen = Math.min(width, linear.length - srcOffset);
        out.set(linear.subarray(srcOffset, srcOffset + copyLen), dstOffset);
      }
      dstRow += 1;
    }
  }
  return out;
}

/**
 * Exact GIF LZW decompressor supporting variable code sizes (3..12 bits),
 * clear code resets, EOI termination, and the KwKwK dictionary edge case.
 */
export function lzwDecode(
  data: Uint8Array,
  minCodeSize: number,
  expectedPixels: number,
): Uint8Array | null {
  if (minCodeSize < 2 || minCodeSize > 11 || expectedPixels < 0) {
    return null;
  }

  const MAX_STACK = 4096;
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;

  const prefix = new Int32Array(MAX_STACK);
  const suffix = new Uint8Array(MAX_STACK);
  const stack = new Uint8Array(MAX_STACK);

  const output = new Uint8Array(expectedPixels);
  let outPos = 0;

  let codeSize = minCodeSize + 1;
  let codeMask = (1 << codeSize) - 1;
  let available = eoiCode + 1;
  let oldCode = -1;
  let firstChar = 0;

  for (let i = 0; i < clearCode; i++) {
    prefix[i] = -1;
    suffix[i] = i;
  }

  let bitBuffer = 0;
  let bitsInBuffer = 0;
  let bytePos = 0;

  const readCode = (): number => {
    while (bitsInBuffer < codeSize && bytePos < data.length) {
      bitBuffer |= data[bytePos++] << bitsInBuffer;
      bitsInBuffer += 8;
    }
    if (bitsInBuffer < codeSize) {
      return -1;
    }
    const code = bitBuffer & codeMask;
    bitBuffer >>>= codeSize;
    bitsInBuffer -= codeSize;
    return code;
  };

  while (outPos < expectedPixels) {
    const code = readCode();
    if (code === -1 || code === eoiCode) {
      break;
    }

    if (code === clearCode) {
      codeSize = minCodeSize + 1;
      codeMask = (1 << codeSize) - 1;
      available = eoiCode + 1;
      oldCode = -1;
      continue;
    }

    if (oldCode === -1) {
      if (code >= available) {
        return null;
      }
      firstChar = code & 0xff;
      output[outPos++] = firstChar;
      oldCode = code;
      continue;
    }

    let inCode = code;
    let stackTop = 0;

    if (code === available) {
      stack[stackTop++] = firstChar;
      inCode = oldCode;
    } else if (code > available) {
      return null;
    }

    while (inCode >= clearCode) {
      if (stackTop >= MAX_STACK || inCode >= MAX_STACK) {
        return null;
      }
      stack[stackTop++] = suffix[inCode];
      inCode = prefix[inCode];
      if (inCode < 0) {
        return null;
      }
    }

    firstChar = suffix[inCode];
    if (stackTop >= MAX_STACK) {
      return null;
    }
    stack[stackTop++] = firstChar;

    while (stackTop > 0 && outPos < expectedPixels) {
      output[outPos++] = stack[--stackTop];
    }

    if (available < MAX_STACK) {
      prefix[available] = oldCode;
      suffix[available] = firstChar;
      available += 1;
      if (available === 1 << codeSize && codeSize < 12) {
        codeSize += 1;
        codeMask = (1 << codeSize) - 1;
      }
    }

    oldCode = code;
  }

  return output;
}

/**
 * Genuine LSB-first GIF LZW encoder matching `lzwDecode`.
 */
export function lzwEncode(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const safeMin = Math.max(2, Math.min(8, minCodeSize));
  const clearCode = 1 << safeMin;
  const eoiCode = clearCode + 1;
  const maxEntries = 4096;

  let codeSize = safeMin + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map<number, number>();

  const out: number[] = [];
  let bitBuffer = 0;
  let bitsInBuffer = 0;

  const emitRaw = (code: number) => {
    bitBuffer |= code << bitsInBuffer;
    bitsInBuffer += codeSize;
    while (bitsInBuffer >= 8) {
      out.push(bitBuffer & 0xff);
      bitBuffer >>>= 8;
      bitsInBuffer -= 8;
    }
  };

  let sentFirst = false;
  const emitDataCode = (code: number) => {
    emitRaw(code);
    if (!sentFirst) {
      sentFirst = true;
      return;
    }
    if (nextCode === 1 << codeSize && codeSize < 12) {
      codeSize += 1;
    }
  };

  emitRaw(clearCode);

  if (indices.length > 0) {
    const colorMask = clearCode - 1;
    let prefix = indices[0] & colorMask;

    for (let i = 1; i < indices.length; i++) {
      const k = indices[i] & colorMask;
      const key = (prefix << 8) | k;
      const existing = dict.get(key);
      if (existing !== undefined) {
        prefix = existing;
      } else {
        emitDataCode(prefix);
        if (nextCode < maxEntries) {
          dict.set(key, nextCode);
          nextCode += 1;
        } else {
          emitRaw(clearCode);
          dict = new Map<number, number>();
          codeSize = safeMin + 1;
          nextCode = eoiCode + 1;
          sentFirst = false;
        }
        prefix = k;
      }
    }

    emitDataCode(prefix);
  }

  emitRaw(eoiCode);
  if (bitsInBuffer > 0) {
    out.push(bitBuffer & 0xff);
  }

  return new Uint8Array(out);
}

function estimateUniqueColors(frames: readonly GifFrame[]): number {
  const seen = new Set<number>();
  const maxSamplePixels = 160_000;
  const totalPixelsNums: number[] = frames.map((f) => f.rgba.length / 4);
  const totalPixels = totalPixelsNums.reduce((acc, n) => acc + n, 0);
  const stride = Math.max(1, Math.floor(totalPixels / maxSamplePixels));

  for (const frame of frames) {
    const rgba = frame.rgba;
    const pixelCount = rgba.length / 4;
    for (let p = 0; p < pixelCount; p += stride) {
      const idx = p * 4;
      if (rgba[idx + 3] === 0) continue;
      const rgb = (rgba[idx] << 16) | (rgba[idx + 1] << 8) | rgba[idx + 2];
      seen.add(rgb);
    }
  }
  return seen.size;
}

/**
 * Parses a binary GIF87a/GIF89a file and composites every frame into full RGBA buffers.
 * Handles Global & Local Color Tables, Graphic Control Extensions, all 4 disposal methods,
 * transparency, NETSCAPE2.0 loop counts, variable-width LZW, and interlaced scanlines.
 */
export function decodeAnimatedGif(input: Uint8Array): GifDecodeResult {
  if (input.byteLength === 0) {
    return { ok: false, error: 'emptyFile' };
  }
  if (input.byteLength > MAX_GIF_BYTES) {
    return { ok: false, error: 'fileTooLarge' };
  }
  if (input.byteLength < 14) {
    return { ok: false, error: 'invalidHeader' };
  }

  const sig = String.fromCharCode(
    input[0],
    input[1],
    input[2],
    input[3],
    input[4],
    input[5],
  );
  if (sig !== 'GIF87a' && sig !== 'GIF89a') {
    return { ok: false, error: 'invalidHeader' };
  }
  const version: GifVersion = sig;

  const width = readU16LE(input, 6);
  const height = readU16LE(input, 8);
  if (width === 0 || height === 0) {
    return { ok: false, error: 'invalidHeader' };
  }
  if (width > MAX_GIF_DIMENSION || height > MAX_GIF_DIMENSION) {
    return { ok: false, error: 'dimensionsTooLarge' };
  }

  const packed = input[10];
  const hasGct = (packed & 0x80) !== 0;
  const gctCount = hasGct ? 1 << ((packed & 0x07) + 1) : 0;
  const bgIndex = input[11];

  let offset = 13;
  let globalColorTable: Uint8Array | null = null;
  let backgroundColorRgb: [number, number, number] | null = null;

  if (hasGct) {
    const gctBytes = gctCount * 3;
    if (offset + gctBytes > input.byteLength) {
      return { ok: false, error: 'truncatedData' };
    }
    globalColorTable = input.subarray(offset, offset + gctBytes);
    offset += gctBytes;
    if (bgIndex < gctCount) {
      const bi = bgIndex * 3;
      backgroundColorRgb = [globalColorTable[bi], globalColorTable[bi + 1], globalColorTable[bi + 2]];
    }
  }

  const canvas = new Uint8ClampedArray(width * height * 4);
  const previousCanvas = new Uint8ClampedArray(width * height * 4);

  const frames: GifFrame[] = [];
  let loopCount = 0;
  let hasAnyTransparency = false;
  let interlacedFrameCount = 0;
  const disposalCounts: DisposalCounts = {
    keep: 0,
    restoreBackground: 0,
    restorePrevious: 0,
  };

  let gceDisposal: GifDisposalMethod = 0;
  let gceDelayCs = 10;
  let gceHasTransparency = false;
  let gceTransparentIndex = 0;
  let totalPixelsAccum = 0;

  while (offset < input.byteLength) {
    const blockType = input[offset++];

    if (blockType === 0x3b) {
      break;
    }

    if (blockType === 0x00) {
      continue;
    }

    if (blockType === 0x21) {
      if (offset >= input.byteLength) {
        return { ok: false, error: 'truncatedData' };
      }
      const extLabel = input[offset++];

      if (extLabel === 0xf9) {
        if (offset >= input.byteLength) {
          return { ok: false, error: 'truncatedData' };
        }
        const blockSize = input[offset++];
        if (blockSize < 4 || offset + blockSize >= input.byteLength) {
          return { ok: false, error: 'truncatedData' };
        }
        const gcePacked = input[offset];
        const rawDisp = (gcePacked >> 2) & 0x07;
        gceDisposal = rawDisp === 2 ? 2 : rawDisp === 3 ? 3 : rawDisp === 1 ? 1 : 0;
        gceHasTransparency = (gcePacked & 0x01) !== 0;
        gceDelayCs = readU16LE(input, offset + 1);
        gceTransparentIndex = input[offset + 3];
        offset += blockSize;

        // Consume trailing sub-blocks (normally just 0x00 terminator)
        const nextOff = skipSubBlocks(input, offset);
        if (nextOff === null) {
          return { ok: false, error: 'truncatedData' };
        }
        offset = nextOff;
      } else if (extLabel === 0xff) {
        if (offset >= input.byteLength) {
          return { ok: false, error: 'truncatedData' };
        }
        const blockSize = input[offset++];
        if (offset + blockSize > input.byteLength) {
          return { ok: false, error: 'truncatedData' };
        }
        const appId = String.fromCharCode(
          ...Array.from(input.subarray(offset, offset + Math.min(blockSize, 11))),
        );
        offset += blockSize;
        const sub = readSubBlocks(input, offset);
        if (!sub) {
          return { ok: false, error: 'truncatedData' };
        }
        offset = sub.nextOffset;
        if (
          (appId === 'NETSCAPE2.0' || appId === 'ANIMEXTS1.0') &&
          sub.data.length >= 3 &&
          sub.data[0] === 1
        ) {
          loopCount = readU16LE(sub.data, 1);
        }
      } else {
        const nextOff = skipSubBlocks(input, offset);
        if (nextOff === null) {
          return { ok: false, error: 'truncatedData' };
        }
        offset = nextOff;
      }
      continue;
    }

    if (blockType === 0x2c) {
      if (frames.length >= MAX_GIF_FRAMES) {
        return { ok: false, error: 'tooManyFrames' };
      }
      if (offset + 9 > input.byteLength) {
        return { ok: false, error: 'truncatedData' };
      }

      const left = readU16LE(input, offset);
      const top = readU16LE(input, offset + 2);
      const fw = readU16LE(input, offset + 4);
      const fh = readU16LE(input, offset + 6);
      const imgPacked = input[offset + 8];
      offset += 9;

      const hasLct = (imgPacked & 0x80) !== 0;
      const interlaced = (imgPacked & 0x40) !== 0;
      const lctCount = hasLct ? 1 << ((imgPacked & 0x07) + 1) : 0;

      let activeTable = globalColorTable;
      let activeCount = gctCount;

      if (hasLct) {
        const lctBytes = lctCount * 3;
        if (offset + lctBytes > input.byteLength) {
          return { ok: false, error: 'truncatedData' };
        }
        activeTable = input.subarray(offset, offset + lctBytes);
        activeCount = lctCount;
        offset += lctBytes;
      }

      if (offset >= input.byteLength) {
        return { ok: false, error: 'truncatedData' };
      }
      const minCodeSize = input[offset++];
      const sub = readSubBlocks(input, offset);
      if (!sub) {
        return { ok: false, error: 'truncatedData' };
      }
      offset = sub.nextOffset;

      const expectedPixels = fw * fh;
      totalPixelsAccum += width * height;
      if (totalPixelsAccum > MAX_TOTAL_PIXELS) {
        return { ok: false, error: 'tooManyFrames' };
      }

      const decoded = lzwDecode(sub.data, minCodeSize, expectedPixels);
      if (!decoded) {
        return { ok: false, error: 'invalidLzw' };
      }
      const indices = interlaced ? deinterlaceIndices(decoded, fw, fh) : decoded;

      // Snapshot prior canvas if disposal == 3 (restore previous)
      if (gceDisposal === 3) {
        previousCanvas.set(canvas);
      }

      // Composite frame onto canvas
      if (activeTable && activeCount > 0) {
        for (let fy = 0; fy < fh; fy++) {
          const cy = top + fy;
          if (cy < 0 || cy >= height) continue;
          const srcRowOff = fy * fw;
          const dstRowOff = cy * width;
          for (let fx = 0; fx < fw; fx++) {
            const cx = left + fx;
            if (cx < 0 || cx >= width) continue;
            const ci = indices[srcRowOff + fx];
            if (gceHasTransparency && ci === gceTransparentIndex) {
              continue;
            }
            if (ci >= activeCount) continue;
            const ti = ci * 3;
            const di = (dstRowOff + cx) * 4;
            canvas[di] = activeTable[ti];
            canvas[di + 1] = activeTable[ti + 1];
            canvas[di + 2] = activeTable[ti + 2];
            canvas[di + 3] = 255;
          }
        }
      }

      const frameRgba = new Uint8ClampedArray(canvas);
      const delayMs = gceDelayCs === 0 ? 100 : gceDelayCs * 10;

      if (gceHasTransparency) hasAnyTransparency = true;
      if (interlaced) interlacedFrameCount += 1;

      if (gceDisposal === 2) {
        disposalCounts.restoreBackground += 1;
      } else if (gceDisposal === 3) {
        disposalCounts.restorePrevious += 1;
      } else {
        disposalCounts.keep += 1;
      }

      frames.push({
        index: frames.length,
        left,
        top,
        width: fw,
        height: fh,
        rawDelayCs: gceDelayCs,
        delayMs,
        disposal: gceDisposal,
        hasTransparency: gceHasTransparency,
        transparentIndex: gceTransparentIndex,
        interlaced,
        hasLocalColorTable: hasLct,
        colorCount: activeCount,
        rgba: frameRgba,
      });

      // Apply post-frame disposal to prepare canvas for next frame
      if (gceDisposal === 2) {
        for (let fy = 0; fy < fh; fy++) {
          const cy = top + fy;
          if (cy < 0 || cy >= height) continue;
          const dstRowOff = cy * width;
          for (let fx = 0; fx < fw; fx++) {
            const cx = left + fx;
            if (cx < 0 || cx >= width) continue;
            const di = (dstRowOff + cx) * 4;
            canvas[di] = 0;
            canvas[di + 1] = 0;
            canvas[di + 2] = 0;
            canvas[di + 3] = 0;
          }
        }
      } else if (gceDisposal === 3) {
        canvas.set(previousCanvas);
      }

      // Reset Graphic Control Extension for next frame
      gceDisposal = 0;
      gceDelayCs = 10;
      gceHasTransparency = false;
      gceTransparentIndex = 0;
      continue;
    }

    // Unknown introducer byte: stop cleanly if we already decoded frames
    if (frames.length > 0) {
      break;
    }
    return { ok: false, error: 'truncatedData' };
  }

  if (frames.length === 0) {
    return { ok: false, error: 'noFrames' };
  }

  const delays: number[] = frames.map((f) => f.delayMs);
  const totalDurationMs = delays.reduce((acc, d) => acc + d, 0);
  const minDelayMs = Math.min(...delays);
  const maxDelayMs = Math.max(...delays);
  const avgDelayMs = totalDurationMs / frames.length;
  const avgFps = totalDurationMs > 0 ? (frames.length * 1000) / totalDurationMs : 0;

  return {
    ok: true,
    value: {
      version,
      width,
      height,
      loopCount,
      hasGlobalColorTable: hasGct,
      globalColorCount: gctCount,
      backgroundColorIndex: bgIndex,
      backgroundColorRgb,
      fileSizeBytes: input.byteLength,
      frames,
      totalDurationMs,
      avgFps,
      minDelayMs,
      maxDelayMs,
      avgDelayMs,
      hasTransparency: hasAnyTransparency,
      uniqueColorEstimate: estimateUniqueColors(frames),
      disposalCounts,
      interlacedFrameCount,
    },
  };
}

/**
 * Encodes a genuine GIF89a binary with LZW compression, optional NETSCAPE2.0 loop,
 * Graphic Control Extensions (delay, transparency, disposal 0/1/2/3), local color tables,
 * and optional interlaced scanline ordering.
 */
export function encodeGif89a(options: EncodeGifOptions): Uint8Array {
  const { width, height, frames } = options;
  const out: number[] = [];

  // Header: GIF89a
  out.push(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);

  // Logical Screen Descriptor
  writeU16LE(out, width);
  writeU16LE(out, height);

  const gctRaw = options.globalColorTable;
  const hasGct = Boolean(gctRaw && gctRaw.length >= 3);
  const gctCount = hasGct ? nextPowerOfTwoSize(Math.ceil((gctRaw?.length ?? 0) / 3)) : 0;
  const gctBits = hasGct ? sizeToPackedBits(gctCount) : 0;
  const packed = (hasGct ? 0x80 : 0) | (gctBits << 4) | gctBits;
  out.push(packed, options.backgroundColorIndex ?? 0, 0);

  if (hasGct && gctRaw) {
    const normalized = normalizeColorTable(gctRaw, gctCount);
    for (let i = 0; i < normalized.length; i++) {
      out.push(normalized[i]);
    }
  }

  // Optional NETSCAPE2.0 looping extension
  if (options.loopCount !== undefined && options.loopCount !== null) {
    out.push(0x21, 0xff, 0x0b);
    const id = 'NETSCAPE2.0';
    for (let i = 0; i < id.length; i++) {
      out.push(id.charCodeAt(i));
    }
    out.push(0x03, 0x01);
    writeU16LE(out, options.loopCount);
    out.push(0x00);
  }

  for (const frame of frames) {
    const disposal = frame.disposal ?? 0;
    const hasTrans = frame.transparentIndex !== undefined;
    const gcePacked = ((disposal & 0x07) << 2) | (hasTrans ? 0x01 : 0);

    // Graphic Control Extension
    out.push(0x21, 0xf9, 0x04, gcePacked);
    writeU16LE(out, frame.delayCs);
    out.push(hasTrans ? (frame.transparentIndex as number) & 0xff : 0, 0x00);

    // Image Descriptor
    out.push(0x2c);
    writeU16LE(out, frame.left);
    writeU16LE(out, frame.top);
    writeU16LE(out, frame.width);
    writeU16LE(out, frame.height);

    const hasLct = Boolean(frame.localColorTable && frame.localColorTable.length >= 3);
    const lctCount = hasLct
      ? nextPowerOfTwoSize(Math.ceil((frame.localColorTable?.length ?? 0) / 3))
      : 0;
    const lctBits = hasLct ? sizeToPackedBits(lctCount) : 0;
    const imgPacked = (hasLct ? 0x80 : 0) | (frame.interlaced ? 0x40 : 0) | lctBits;
    out.push(imgPacked);

    if (hasLct && frame.localColorTable) {
      const normalized = normalizeColorTable(frame.localColorTable, lctCount);
      for (let i = 0; i < normalized.length; i++) {
        out.push(normalized[i]);
      }
    }

    const activeBits = hasLct ? lctBits : gctBits;
    const minCodeSize = Math.max(2, activeBits + 1);
    out.push(minCodeSize);

    const orderedIndices = frame.interlaced
      ? interlaceIndices(frame.indices, frame.width, frame.height)
      : frame.indices;
    const compressed = lzwEncode(orderedIndices, minCodeSize);
    writeSubBlocks(out, compressed);
  }

  // Trailer
  out.push(0x3b);
  return new Uint8Array(out);
}

/**
 * Generates a vibrant, genuine multi-frame animated GIF89a with moving geometric shapes,
 * smooth gradient equalizer bars, and transparent outer rounded corners.
 */
export function buildDemoAnimatedGif(): Uint8Array {
  const width = DEMO_GIF_WIDTH;
  const height = DEMO_GIF_HEIGHT;
  const frameCount = DEMO_GIF_FRAME_COUNT;

  // 32-color palette: index 0 = transparent sentinel
  const palette: [number, number, number][] = [
    [0, 0, 0], // 0: transparent
    [15, 23, 42], // 1: deep slate bg
    [22, 33, 58], // 2: mid slate bg
    [30, 41, 69], // 3: light slate grid
    [51, 65, 85], // 4: border slate
    [13, 148, 136], // 5: teal deep
    [20, 184, 166], // 6: teal bright
    [45, 212, 191], // 7: aqua highlight
    [37, 99, 235], // 8: cobalt
    [59, 130, 246], // 9: sky blue
    [96, 165, 250], // 10: ice blue
    [147, 197, 253], // 11: pale blue
    [124, 58, 237], // 12: violet
    [168, 85, 247], // 13: orchid
    [236, 72, 153], // 14: magenta
    [244, 114, 182], // 15: pink
    [245, 158, 11], // 16: amber
    [251, 191, 36], // 17: gold
    [248, 250, 252], // 18: crisp white
    [203, 213, 225], // 19: silver
    [100, 116, 139], // 20: muted slate
    [16, 185, 129], // 21: emerald
    [52, 211, 153], // 22: mint
    [239, 68, 68], // 23: coral red
    [14, 116, 144], // 24: cyan dark
    [6, 182, 212], // 25: cyan
    [34, 211, 238], // 26: cyan glow
    [79, 70, 229], // 27: indigo
    [99, 102, 241], // 28: periwinkle
    [217, 70, 239], // 29: fuchsia
    [253, 224, 71], // 30: lemon
    [15, 118, 110], // 31: forest teal
  ];

  const gct = new Uint8Array(palette.length * 3);
  for (let i = 0; i < palette.length; i++) {
    gct[i * 3] = palette[i][0];
    gct[i * 3 + 1] = palette[i][1];
    gct[i * 3 + 2] = palette[i][2];
  }

  const barColors = [5, 6, 7, 25, 26, 9, 10, 28, 12, 13, 29, 14, 15, 16, 17, 21];
  const cornerRadius = 16;

  const frames: EncodeGifFrameSpec[] = [];
  for (let f = 0; f < frameCount; f++) {
    const t = f / frameCount;
    const theta = t * Math.PI * 2;
    const indices = new Uint8Array(width * height);

    const orbX = width * 0.5 + Math.cos(theta) * (width * 0.28);
    const orbY = height * 0.36 + Math.sin(theta * 2) * 14;
    const satelliteX = width * 0.5 + Math.cos(theta + Math.PI) * (width * 0.34);
    const satelliteY = height * 0.36 + Math.sin(theta * 2 + Math.PI * 0.5) * 18;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        // Rounded transparent corners
        const dxCorner =
          x < cornerRadius
            ? cornerRadius - x
            : x >= width - cornerRadius
              ? x - (width - cornerRadius - 1)
              : 0;
        const dyCorner =
          y < cornerRadius
            ? cornerRadius - y
            : y >= height - cornerRadius
              ? y - (height - cornerRadius - 1)
              : 0;
        if (dxCorner > 0 && dyCorner > 0 && dxCorner * dxCorner + dyCorner * dyCorner > cornerRadius * cornerRadius) {
          indices[y * width + x] = 0;
          continue;
        }

        // Background gradient bands + subtle grid
        let color = y > 96 ? 1 : y > 48 ? 2 : 1;
        if (x % 24 === 0 || y % 24 === 0) {
          color = 3;
        }

        // Border frame
        if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
          color = 4;
        }

        // Horizontal rainbow gradient ribbon along bottom
        if (y >= height - 14 && y < height - 6 && x >= 18 && x < width - 18) {
          const prog = (x - 18) / (width - 36);
          const shifted = (prog + t) % 1;
          color = barColors[Math.floor(shifted * barColors.length) % barColors.length];
        }

        // Animated equalizer bars in middle-lower band
        if (y >= 64 && y < 118 && x >= 24 && x < width - 24) {
          const localX = x - 24;
          const barPitch = 12;
          const barIdx = Math.floor(localX / barPitch);
          const inBarX = localX % barPitch;
          if (inBarX < 8 && barIdx < 16) {
            const wave = 0.25 + 0.72 * Math.abs(Math.sin(theta + barIdx * 0.42));
            const barH = Math.round(wave * 50);
            const barTop = 118 - barH;
            if (y >= barTop) {
              color = barColors[(barIdx + f) % barColors.length];
              if (y <= barTop + 2) {
                color = 18;
              }
            }
          }
        }

        // Moving prism orb with glow halo
        const odx = x - orbX;
        const ody = y - orbY;
        const od2 = odx * odx + ody * ody;
        if (od2 < 100) {
          color = 18;
        } else if (od2 < 289) {
          color = 26;
        } else if (od2 < 529) {
          color = 8;
        }

        // Counter-orbiting warm accent orb
        const sdx = x - satelliteX;
        const sdy = y - satelliteY;
        const sd2 = sdx * sdx + sdy * sdy;
        if (sd2 < 64) {
          color = 30;
        } else if (sd2 < 196) {
          color = 16;
        } else if (sd2 < 324) {
          color = 14;
        }

        indices[y * width + x] = color;
      }
    }

    frames.push({
      left: 0,
      top: 0,
      width,
      height,
      indices,
      delayCs: DEMO_GIF_DELAY_CS,
      disposal: 1,
      transparentIndex: 0,
    });
  }

  return encodeGif89a({
    width,
    height,
    globalColorTable: gct,
    backgroundColorIndex: 0,
    loopCount: 0,
    frames,
  });
}

/**
 * Forces positive even dimensions (>= 2) required by H.264 / yuv420p video encoders.
 */
export function computeEvenDimensions(
  width: number,
  height: number,
  scale = 1,
): { width: number; height: number } {
  const safeScale = Number.isFinite(scale) && scale > 0 ? Math.min(4, Math.max(0.1, scale)) : 1;
  const rawW = Math.max(2, Math.round(Math.max(1, width) * safeScale));
  const rawH = Math.max(2, Math.round(Math.max(1, height) * safeScale));
  const evenW = rawW % 2 === 0 ? rawW : rawW + 1;
  const evenH = rawH % 2 === 0 ? rawH : rawH + 1;
  return { width: evenW, height: evenH };
}

/**
 * Computes total output duration in milliseconds given repeat count and playback speed.
 */
export function computeConvertedDurationMs(
  durationMs: number,
  loopRepeat: number,
  speed: number,
): number {
  const safeDuration = Math.max(0, Number.isFinite(durationMs) ? durationMs : 0);
  const safeRepeat = Math.max(1, Math.min(10, Math.round(Number.isFinite(loopRepeat) ? loopRepeat : 1)));
  const safeSpeed = Math.max(0.25, Math.min(4, Number.isFinite(speed) ? speed : 1));
  return Math.round((safeDuration * safeRepeat) / safeSpeed);
}

/**
 * Lists MP4 and WebM MIME candidates with browser support flags ordered by preference.
 */
export function recommendVideoMimeTypes(
  isSupported: (mime: string) => boolean,
  preference: VideoContainerPreference = 'auto',
): VideoFormatCandidate[] {
  const mp4List: VideoFormatCandidate[] = MP4_MIME_CANDIDATES.map((c) => ({
    container: 'mp4',
    ext: 'mp4',
    mimeType: c.mimeType,
    codecLabel: c.codecLabel,
    supported: Boolean(isSupported(c.mimeType)),
  }));

  const webmList: VideoFormatCandidate[] = WEBM_MIME_CANDIDATES.map((c) => ({
    container: 'webm',
    ext: 'webm',
    mimeType: c.mimeType,
    codecLabel: c.codecLabel,
    supported: Boolean(isSupported(c.mimeType)),
  }));

  if (preference === 'webm') {
    return [...webmList, ...mp4List];
  }
  return [...mp4List, ...webmList];
}

export function pickVideoMimeType(
  isSupported: (mime: string) => boolean,
  preference: VideoContainerPreference = 'auto',
): VideoFormatCandidate | null {
  const candidates = recommendVideoMimeTypes(isSupported, preference);
  return candidates.find((c) => c.supported) ?? null;
}

/**
 * Estimates realistic GIF -> MP4 (H.264), WebM VP9, and WebM VP8 output sizes
 * based on resolution, frame rate, duration, and typical inter-frame video compression gains.
 */
export function estimateVideoBytes(params: {
  gifBytes: number;
  width: number;
  height: number;
  durationMs: number;
  avgFps: number;
  loopRepeat?: number;
  speed?: number;
  bitrateMbps?: number;
}): VideoSizeEstimate {
  const gifBytes = Math.max(1, Math.round(params.gifBytes));
  const width = Math.max(2, params.width);
  const height = Math.max(2, params.height);
  const durationSec = Math.max(0.1, params.durationMs / 1000);
  const effectiveFps = Math.max(1, Math.min(60, params.avgFps || 12));
  const loopRepeat = Math.max(1, params.loopRepeat ?? 1);
  const speed = Math.max(0.25, params.speed ?? 1);
  const convertedSec = Math.max(0.1, (durationSec * loopRepeat) / speed);
  const bitrateMbps = Math.max(0.2, params.bitrateMbps ?? 2);

  // Bits-per-pixel motion baseline for crisp H.264 CRF~23 animation
  const pixelsPerSec = width * height * effectiveFps;
  const h264Bps = Math.max(120_000, pixelsPerSec * 0.095);
  const rawMp4Bytes = Math.round((h264Bps * durationSec) / 8) + 4096;

  // Typical GIF→H.264 savings land around 70%–92% depending on GIF efficiency
  const minRealisticMp4 = Math.round(gifBytes * 0.08);
  const maxRealisticMp4 = Math.round(gifBytes * 0.34);
  const mp4EstimatedBytes = Math.max(
    minRealisticMp4,
    Math.min(maxRealisticMp4, rawMp4Bytes),
  );

  // VP9 is typically ~22% smaller than H.264; VP8 ~12% larger
  const webmVp9EstimatedBytes = Math.max(1024, Math.round(mp4EstimatedBytes * 0.78));
  const webmVp8EstimatedBytes = Math.max(1024, Math.round(mp4EstimatedBytes * 1.12));

  // Ceiling size at the selected MediaRecorder target bitrate over converted duration
  const targetBitrateBytes = Math.round((bitrateMbps * 1_000_000 * convertedSec) / 8);

  const mp4SavingsFraction = Math.max(0, Math.min(0.99, (gifBytes - mp4EstimatedBytes) / gifBytes));
  const webmVp9SavingsFraction = Math.max(
    0,
    Math.min(0.99, (gifBytes - webmVp9EstimatedBytes) / gifBytes),
  );
  const webmVp8SavingsFraction = Math.max(
    0,
    Math.min(0.99, (gifBytes - webmVp8EstimatedBytes) / gifBytes),
  );

  return {
    gifBytes,
    mp4EstimatedBytes,
    webmVp9EstimatedBytes,
    webmVp8EstimatedBytes,
    targetBitrateBytes,
    mp4SavingsFraction,
    webmVp9SavingsFraction,
    webmVp8SavingsFraction,
  };
}

function quoteCliArg(name: string): string {
  const cleaned = name.replace(/["`$\\]/g, '').trim() || 'animation.gif';
  return `"${cleaned}"`;
}

export function buildOutputFileName(inputName: string, ext: 'mp4' | 'webm'): string {
  const base = inputName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  const safeBase = base || 'converted-animation';
  return `${safeBase}.${ext}`;
}

export function buildFfmpegMp4Command(
  inputName: string,
  options: FfmpegCommandOptions,
): string {
  const outName = buildOutputFileName(inputName, 'mp4');
  const scaleFactor = Number.isFinite(options.scale) && options.scale > 0 ? options.scale : 1;
  const speed = Number.isFinite(options.speed) && options.speed > 0 ? options.speed : 1;
  const loopRepeat = Math.max(1, Math.round(options.loopRepeat || 1));
  const streamLoopArg = loopRepeat > 1 ? `-stream_loop ${loopRepeat - 1} ` : '';

  const filters: string[] = [];
  if (Math.abs(speed - 1) > 0.001) {
    filters.push(`setpts=${(1 / speed).toFixed(3)}*PTS`);
  }
  if (Math.abs(scaleFactor - 1) > 0.001) {
    filters.push(`scale=trunc(iw*${scaleFactor}/2)*2:trunc(ih*${scaleFactor}/2)*2`);
  } else {
    filters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2');
  }

  return `ffmpeg -y ${streamLoopArg}-i ${quoteCliArg(inputName)} -movflags faststart -pix_fmt yuv420p -vf "${filters.join(',')}" -c:v libx264 -crf 21 -preset medium ${quoteCliArg(outName)}`;
}

export function buildFfmpegWebmCommand(
  inputName: string,
  options: Pick<FfmpegCommandOptions, 'scale' | 'speed' | 'loopRepeat' | 'bitrateMbps'>,
): string {
  const outName = buildOutputFileName(inputName, 'webm');
  const scaleFactor = Number.isFinite(options.scale) && options.scale > 0 ? options.scale : 1;
  const speed = Number.isFinite(options.speed) && options.speed > 0 ? options.speed : 1;
  const loopRepeat = Math.max(1, Math.round(options.loopRepeat || 1));
  const bitrateK = Math.max(250, Math.round((options.bitrateMbps || 2) * 1000));
  const streamLoopArg = loopRepeat > 1 ? `-stream_loop ${loopRepeat - 1} ` : '';

  const filters: string[] = [];
  if (Math.abs(speed - 1) > 0.001) {
    filters.push(`setpts=${(1 / speed).toFixed(3)}*PTS`);
  }
  if (Math.abs(scaleFactor - 1) > 0.001) {
    filters.push(`scale=trunc(iw*${scaleFactor}/2)*2:trunc(ih*${scaleFactor}/2)*2`);
  } else {
    filters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2');
  }

  return `ffmpeg -y ${streamLoopArg}-i ${quoteCliArg(inputName)} -c:v libvpx-vp9 -b:v ${bitrateK}k -crf 30 -pix_fmt yuv420p -auto-alt-ref 0 -vf "${filters.join(',')}" ${quoteCliArg(outName)}`;
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0.00 s';
  const totalSec = ms / 1000;
  if (totalSec < 60) {
    return `${totalSec.toFixed(2)} s`;
  }
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec - mins * 60;
  return `${mins}:${secs.toFixed(2).padStart(5, '0')}`;
}
