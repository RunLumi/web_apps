// Pure-TypeScript GIF87a/GIF89a Decoder, Median-Cut Encoder, Timeline Editor,
// Sprite Sheet Layout, CRC-32 Stored ZIP Builder & Demo GIF Generator.
// Zero external dependencies, zero React/DOM/fetch/storage imports.

export const BOUNDS = {
  maxFileSizeBytes: 50 * 1024 * 1024,
  maxDimension: 2048,
  maxFrames: 300,
  minDelayOverrideMs: 10,
  maxDelayOverrideMs: 5000,
  browserClampThresholdMs: 20,
  browserClampFallbackMs: 100,
  minSpeed: 0.25,
  maxSpeed: 4,
  minLoopCount: 0,
  maxLoopCount: 1000,
  minSpriteCols: 1,
  maxSpriteCols: 12,
  defaultSpriteCols: 4,
  demoWidth: 160,
  demoHeight: 120,
  demoFrames: 12,
  demoDelayMs: 100,
} as const;

export const SPEED_PRESETS = [0.5, 0.75, 1, 1.5, 2, 3] as const;

export type DisposalMethod = 0 | 1 | 2 | 3;

export type DecodedGifFrame = {
  index: number;
  delayMs: number;
  delayCs: number;
  disposal: DisposalMethod;
  left: number;
  top: number;
  width: number;
  height: number;
  interlaced: boolean;
  transparent: boolean;
  rgba: Uint8Array;
};

export type DecodedGif = {
  version: 'GIF87a' | 'GIF89a';
  width: number;
  height: number;
  loopCount: number;
  frames: DecodedGifFrame[];
};

export type TimelineFrame = {
  id: string;
  sourceIndex: number;
  delayMs: number;
  overrideDelayMs: number | null;
  kept: boolean;
};

export type ResolvedFrame = {
  outputIndex: number;
  sourceIndex: number;
  id: string;
  rawDelayMs: number;
  delayMs: number;
  delayCs: number;
  isClamped: boolean;
  browserEffectiveDelayMs: number;
  startMs: number;
  isBoomerangMirror: boolean;
};

export type TimingSummary = {
  originalFrameCount: number;
  outputFrameCount: number;
  keptSourceCount: number;
  droppedCount: number;
  originalDurationMs: number;
  outputDurationMs: number;
  browserEffectiveDurationMs: number;
  avgDelayMs: number;
  minDelayMs: number;
  maxDelayMs: number;
  effectiveFps: number;
  clampedFrameCount: number;
  hasClampedFrames: boolean;
  durationRatio: number;
};

export type EncodeFrameInput = {
  width: number;
  height: number;
  rgba: Uint8Array;
  delayMs: number;
};

export type SpriteCell = {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type SpriteSheetLayout = {
  cols: number;
  rows: number;
  width: number;
  height: number;
  padding: number;
  cells: SpriteCell[];
};

export type ZipEntry = {
  name: string;
  data: Uint8Array;
};

export type DelayChartBar = {
  outputIndex: number;
  sourceIndex: number;
  delayMs: number;
  x: number;
  y: number;
  width: number;
  height: number;
  isClamped: boolean;
  isBoomerangMirror: boolean;
};

export type DelayChartData = {
  width: number;
  height: number;
  plotX: number;
  plotY: number;
  plotW: number;
  plotH: number;
  maxDelayMs: number;
  clampY: number;
  bars: DelayChartBar[];
  ticks: Array<{ valueMs: number; y: number }>;
};

export type GifErrorCode =
  | 'INVALID_HEADER'
  | 'TRUNCATED'
  | 'INVALID_DIMENSIONS'
  | 'DIMENSIONS_TOO_LARGE'
  | 'TOO_MANY_FRAMES'
  | 'MISSING_COLOR_TABLE'
  | 'NO_FRAMES'
  | 'INVALID_LZW';

export class GifDecodeError extends Error {
  readonly code: GifErrorCode;

  constructor(code: GifErrorCode, message: string) {
    super(message);
    this.name = 'GifDecodeError';
    this.code = code;
  }
}

export function isAcceptedGifFile(mimeType: string, filename: string): boolean {
  const mime = mimeType.trim().toLowerCase();
  const ext = filename.trim().toLowerCase();
  return mime === 'image/gif' || ext.endsWith('.gif');
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function writeUint16LE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >> 8) & 0xff;
}

function writeUint32LE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >> 8) & 0xff;
  target[offset + 2] = (value >> 16) & 0xff;
  target[offset + 3] = (value >> 24) & 0xff;
}

function readSubBlocks(bytes: Uint8Array, startOffset: number): { data: Uint8Array; nextOffset: number } {
  const state = { offset: startOffset };
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (state.offset < bytes.length) {
    const size = bytes[state.offset];
    state.offset += 1;
    if (size === 0) break;
    if (state.offset + size > bytes.length) {
      const avail = bytes.subarray(state.offset);
      chunks.push(avail);
      total += avail.length;
      state.offset = bytes.length;
      break;
    }
    const chunk = bytes.subarray(state.offset, state.offset + size);
    chunks.push(chunk);
    total += size;
    state.offset += size;
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return { data: out, nextOffset: state.offset };
}

function skipSubBlocks(bytes: Uint8Array, startOffset: number): number {
  let offset = startOffset;
  while (offset < bytes.length) {
    const size = bytes[offset];
    offset += 1;
    if (size === 0) break;
    offset += size;
    if (offset > bytes.length) return bytes.length;
  }
  return offset;
}

function lzwDecode(data: Uint8Array, minCodeSize: number, pixelCount: number): Uint8Array {
  if (minCodeSize < 1 || minCodeSize > 11) {
    throw new GifDecodeError('INVALID_LZW', `Unsupported LZW minimum code size: ${minCodeSize}`);
  }

  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const maxDictSize = 4096;

  const prefix = new Int32Array(maxDictSize);
  const suffix = new Uint8Array(maxDictSize);
  const lengths = new Uint16Array(maxDictSize);
  const stack = new Uint8Array(maxDictSize);

  const output = new Uint8Array(pixelCount);
  let outPos = 0;

  let codeSize = minCodeSize + 1;
  let codeMask = (1 << codeSize) - 1;
  let nextCode = eoiCode + 1;

  for (let i = 0; i < clearCode; i++) {
    prefix[i] = -1;
    suffix[i] = i;
    lengths[i] = 1;
  }

  let bitPos = 0;
  const totalBits = data.length * 8;

  const readCode = (): number => {
    if (bitPos + codeSize > totalBits) return -1;
    let byteIdx = bitPos >> 3;
    let bitOffset = bitPos & 7;
    let value = data[byteIdx] >> bitOffset;
    let bitsRead = 8 - bitOffset;
    byteIdx += 1;
    while (bitsRead < codeSize && byteIdx < data.length) {
      value |= data[byteIdx] << bitsRead;
      bitsRead += 8;
      byteIdx += 1;
    }
    bitPos += codeSize;
    return value & codeMask;
  };

  let prevCode = -1;
  let firstChar = 0;

  while (outPos < pixelCount) {
    const code = readCode();
    if (code === -1 || code === eoiCode) break;

    if (code === clearCode) {
      codeSize = minCodeSize + 1;
      codeMask = (1 << codeSize) - 1;
      nextCode = eoiCode + 1;
      prevCode = -1;
      continue;
    }

    if (prevCode === -1) {
      if (code < clearCode) {
        output[outPos] = code;
        outPos += 1;
        firstChar = code;
        prevCode = code;
      }
      continue;
    }

    let currentCode = code;
    let stackTop = 0;

    if (currentCode === nextCode) {
      stack[stackTop] = firstChar;
      stackTop += 1;
      currentCode = prevCode;
    } else if (currentCode > nextCode) {
      // Corrupt stream guard: stop gracefully without crashing
      break;
    }

    while (currentCode >= clearCode && stackTop < maxDictSize) {
      stack[stackTop] = suffix[currentCode];
      stackTop += 1;
      currentCode = prefix[currentCode];
    }

    firstChar = suffix[currentCode];
    stack[stackTop] = firstChar;
    stackTop += 1;

    while (stackTop > 0 && outPos < pixelCount) {
      stackTop -= 1;
      output[outPos] = stack[stackTop];
      outPos += 1;
    }

    if (nextCode < maxDictSize) {
      prefix[nextCode] = prevCode;
      suffix[nextCode] = firstChar;
      lengths[nextCode] = (lengths[prevCode] ?? 1) + 1;
      nextCode += 1;
      if (nextCode === (1 << codeSize) && codeSize < 12) {
        codeSize += 1;
        codeMask = (1 << codeSize) - 1;
      }
    }

    prevCode = code;
  }

  return output;
}

function deinterlaceIndices(indices: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(indices.length);
  const starts = [0, 4, 2, 1];
  const steps = [8, 8, 4, 2];
  let srcRow = 0;
  for (let pass = 0; pass < 4; pass++) {
    for (let y = starts[pass]; y < height; y += steps[pass]) {
      if (srcRow >= height) return out;
      const srcOffset = srcRow * width;
      const dstOffset = y * width;
      out.set(indices.subarray(srcOffset, srcOffset + width), dstOffset);
      srcRow += 1;
    }
  }
  return out;
}

function readColorTable(bytes: Uint8Array, offset: number, count: number): Uint8Array {
  const len = count * 3;
  if (offset + len > bytes.length) {
    throw new GifDecodeError('TRUNCATED', 'Unexpected end of file while reading color table.');
  }
  return bytes.subarray(offset, offset + len);
}

/**
 * Decodes a GIF87a or GIF89a binary buffer into full composited RGBA frames.
 */
export function decodeGifFrames(input: Uint8Array): DecodedGif {
  const bytes = new Uint8Array(input);
  if (bytes.length < 13) {
    throw new GifDecodeError('TRUNCATED', 'GIF file is too small to contain a valid header.');
  }

  const sig = String.fromCharCode(
    bytes[0],
    bytes[1],
    bytes[2],
    bytes[3],
    bytes[4],
    bytes[5],
  );
  if (sig !== 'GIF87a' && sig !== 'GIF89a') {
    throw new GifDecodeError('INVALID_HEADER', 'File does not start with a GIF87a or GIF89a header.');
  }

  const width = readUint16LE(bytes, 6);
  const height = readUint16LE(bytes, 8);
  const packed = bytes[10];

  if (width <= 0 || height <= 0) {
    throw new GifDecodeError('INVALID_DIMENSIONS', 'GIF logical screen dimensions must be positive.');
  }
  if (width > BOUNDS.maxDimension || height > BOUNDS.maxDimension) {
    throw new GifDecodeError(
      'DIMENSIONS_TOO_LARGE',
      `GIF dimensions ${width}×${height} exceed the ${BOUNDS.maxDimension}px safety limit.`,
    );
  }

  let offset = 13;
  const hasGct = (packed & 0x80) !== 0;
  const gctSize = hasGct ? 1 << ((packed & 0x07) + 1) : 0;
  const gct = hasGct ? readColorTable(bytes, offset, gctSize) : null;
  if (hasGct) offset += gctSize * 3;

  const canvas = new Uint8Array(width * height * 4);
  const frames: DecodedGifFrame[] = [];
  let loopCount = 0;

  let prevDisposal: DisposalMethod = 0;
  let prevRect = { left: 0, top: 0, width: 0, height: 0 };
  let prevSnapshot: Uint8Array | null = null;

  // Current Graphic Control Extension state
  let gceDelayCs = 10; // default 100ms if missing
  let gceDisposal: DisposalMethod = 0;
  let gceTransparent = false;
  let gceTransparentIndex = 0;
  let hasGce = false;

  while (offset < bytes.length) {
    const blockType = bytes[offset];
    offset += 1;

    if (blockType === 0x3b) {
      // Trailer
      break;
    }

    if (blockType === 0x21) {
      if (offset >= bytes.length) break;
      const extLabel = bytes[offset];
      offset += 1;

      if (extLabel === 0xf9) {
        // Graphic Control Extension
        if (offset >= bytes.length) break;
        const blockSize = bytes[offset];
        offset += 1;
        if (blockSize >= 4 && offset + blockSize <= bytes.length) {
          const gcePacked = bytes[offset];
          const rawDisposal = (gcePacked >> 2) & 0x07;
          gceDisposal = (rawDisposal <= 3 ? rawDisposal : 0) as DisposalMethod;
          gceTransparent = (gcePacked & 0x01) !== 0;
          gceDelayCs = readUint16LE(bytes, offset + 1);
          gceTransparentIndex = bytes[offset + 3];
          hasGce = true;
        }
        offset += blockSize;
        if (offset < bytes.length && bytes[offset] === 0) {
          offset += 1;
        } else {
          offset = skipSubBlocks(bytes, offset);
        }
      } else if (extLabel === 0xff) {
        // Application Extension
        if (offset >= bytes.length) break;
        const appBlockSize = bytes[offset];
        offset += 1;
        let appId = '';
        if (appBlockSize === 11 && offset + 11 <= bytes.length) {
          for (let i = 0; i < 11; i++) {
            appId += String.fromCharCode(bytes[offset + i]);
          }
        }
        offset += appBlockSize;
        const sub = readSubBlocks(bytes, offset);
        offset = sub.nextOffset;
        if ((appId === 'NETSCAPE2.0' || appId === 'ANIMEXTS1.0') && sub.data.length >= 3 && sub.data[0] === 1) {
          loopCount = readUint16LE(sub.data, 1);
        }
      } else {
        offset = skipSubBlocks(bytes, offset);
      }
      continue;
    }

    if (blockType === 0x2c) {
      // Image Descriptor
      if (offset + 9 > bytes.length) {
        throw new GifDecodeError('TRUNCATED', 'Unexpected end of file in image descriptor.');
      }

      if (frames.length >= BOUNDS.maxFrames) {
        throw new GifDecodeError(
          'TOO_MANY_FRAMES',
          `GIF exceeds the ${BOUNDS.maxFrames}-frame safety limit.`,
        );
      }

      const left = readUint16LE(bytes, offset);
      const top = readUint16LE(bytes, offset + 2);
      const frameW = readUint16LE(bytes, offset + 4);
      const frameH = readUint16LE(bytes, offset + 6);
      const imgPacked = bytes[offset + 8];
      offset += 9;

      const hasLct = (imgPacked & 0x80) !== 0;
      const interlaced = (imgPacked & 0x40) !== 0;
      const lctSize = hasLct ? 1 << ((imgPacked & 0x07) + 1) : 0;
      const colorTable = hasLct ? readColorTable(bytes, offset, lctSize) : gct;
      if (hasLct) offset += lctSize * 3;

      if (!colorTable) {
        throw new GifDecodeError('MISSING_COLOR_TABLE', 'GIF frame has neither a local nor global color table.');
      }

      if (offset >= bytes.length) {
        throw new GifDecodeError('TRUNCATED', 'Missing LZW minimum code size.');
      }
      const minCodeSize = bytes[offset];
      offset += 1;

      const compressed = readSubBlocks(bytes, offset);
      offset = compressed.nextOffset;

      const pixelCount = frameW * frameH;
      const rawIndices = lzwDecode(compressed.data, minCodeSize, pixelCount);
      const indices = interlaced ? deinterlaceIndices(rawIndices, frameW, frameH) : rawIndices;

      // Apply previous frame disposal BEFORE compositing the current frame
      if (frames.length > 0) {
        if (prevDisposal === 2) {
          const endY = Math.min(height, prevRect.top + prevRect.height);
          const endX = Math.min(width, prevRect.left + prevRect.width);
          for (let y = Math.max(0, prevRect.top); y < endY; y++) {
            for (let x = Math.max(0, prevRect.left); x < endX; x++) {
              const p = (y * width + x) * 4;
              canvas[p] = 0;
              canvas[p + 1] = 0;
              canvas[p + 2] = 0;
              canvas[p + 3] = 0;
            }
          }
        } else if (prevDisposal === 3 && prevSnapshot) {
          canvas.set(prevSnapshot);
        }
      }

      const currentDisposal: DisposalMethod = hasGce ? gceDisposal : 0;
      const currentSnapshot = currentDisposal === 3 ? new Uint8Array(canvas) : null;
      const colorCount = Math.floor(colorTable.length / 3);

      // Composite current frame pixels onto logical canvas
      for (let fy = 0; fy < frameH; fy++) {
        const dy = top + fy;
        if (dy < 0 || dy >= height) continue;
        for (let fx = 0; fx < frameW; fx++) {
          const dx = left + fx;
          if (dx < 0 || dx >= width) continue;
          const colorIdx = indices[fy * frameW + fx];
          if (gceTransparent && colorIdx === gceTransparentIndex) {
            continue;
          }
          if (colorIdx >= colorCount) continue;
          const cPos = colorIdx * 3;
          const dPos = (dy * width + dx) * 4;
          canvas[dPos] = colorTable[cPos];
          canvas[dPos + 1] = colorTable[cPos + 1];
          canvas[dPos + 2] = colorTable[cPos + 2];
          canvas[dPos + 3] = 255;
        }
      }

      const delayCs = hasGce ? gceDelayCs : 10;
      frames.push({
        index: frames.length,
        delayMs: delayCs * 10,
        delayCs,
        disposal: currentDisposal,
        left,
        top,
        width: frameW,
        height: frameH,
        interlaced,
        transparent: gceTransparent,
        rgba: new Uint8Array(canvas),
      });

      prevDisposal = currentDisposal;
      prevRect = { left, top, width: frameW, height: frameH };
      prevSnapshot = currentSnapshot;

      // Reset GCE state for next frame
      gceDelayCs = 10;
      gceDisposal = 0;
      gceTransparent = false;
      gceTransparentIndex = 0;
      hasGce = false;
      continue;
    }

    // Unknown introducer byte: stop cleanly if we already decoded frames
    if (frames.length > 0) break;
    throw new GifDecodeError('TRUNCATED', `Unexpected GIF block byte: 0x${blockType.toString(16)}`);
  }

  if (frames.length === 0) {
    throw new GifDecodeError('NO_FRAMES', 'GIF contains no decodable image frames.');
  }

  return {
    version: sig,
    width,
    height,
    loopCount,
    frames,
  };
}

// ---------------------------------------------------------------------------
// Median-Cut Color Quantizer + GIF89a LZW Encoder
// ---------------------------------------------------------------------------

type ColorBucket = {
  r: number;
  g: number;
  b: number;
  count: number;
};

type ColorBox = {
  buckets: ColorBucket[];
  rMin: number;
  rMax: number;
  gMin: number;
  gMax: number;
  bMin: number;
  bMax: number;
  totalCount: number;
};

function makeColorBox(buckets: ColorBucket[]): ColorBox {
  let rMin = 255;
  let rMax = 0;
  let gMin = 255;
  let gMax = 0;
  let bMin = 255;
  let bMax = 0;
  let totalCount = 0;
  for (const item of buckets) {
    if (item.r < rMin) rMin = item.r;
    if (item.r > rMax) rMax = item.r;
    if (item.g < gMin) gMin = item.g;
    if (item.g > gMax) gMax = item.g;
    if (item.b < bMin) bMin = item.b;
    if (item.b > bMax) bMax = item.b;
    totalCount += item.count;
  }
  return { buckets, rMin, rMax, gMin, gMax, bMin, bMax, totalCount };
}

function quantizeMedianCut(
  frames: readonly EncodeFrameInput[],
  maxColors: number,
): { palette: Uint8Array; colorCount: number; hasTransparency: boolean; transparentIndex: number } {
  const hist = new Map<number, number>();
  let hasTransparency = false;

  let totalPixels = 0;
  for (const frame of frames) {
    totalPixels += frame.width * frame.height;
  }
  const sampleStep = totalPixels > 250_000 ? Math.max(1, Math.floor(totalPixels / 180_000)) : 1;

  let pixelCounter = 0;
  for (const frame of frames) {
    const data = frame.rgba;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) {
        hasTransparency = true;
        pixelCounter += 1;
        continue;
      }
      if (sampleStep > 1 && pixelCounter % sampleStep !== 0) {
        pixelCounter += 1;
        continue;
      }
      pixelCounter += 1;
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      hist.set(key, (hist.get(key) ?? 0) + 1);
    }
  }

  const transparentIndex = hasTransparency ? 0 : -1;
  const maxOpaque = hasTransparency ? Math.max(1, maxColors - 1) : Math.max(2, maxColors);

  const buckets: ColorBucket[] = [];
  for (const [key, count] of hist.entries()) {
    buckets.push({
      r: (key >> 16) & 0xff,
      g: (key >> 8) & 0xff,
      b: key & 0xff,
      count,
    });
  }

  let opaqueColors: Array<[number, number, number]>;

  if (buckets.length === 0) {
    opaqueColors = [[0, 0, 0]];
  } else if (buckets.length <= maxOpaque) {
    opaqueColors = buckets.map((b) => [b.r, b.g, b.b]);
  } else {
    const boxes: ColorBox[] = [makeColorBox(buckets)];
    while (boxes.length < maxOpaque) {
      let bestIdx = -1;
      let bestScore = -1;
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (box.buckets.length < 2) continue;
        const rRange = box.rMax - box.rMin;
        const gRange = box.gMax - box.gMin;
        const bRange = box.bMax - box.bMin;
        const maxRange = Math.max(rRange, gRange, bRange);
        const score = maxRange * Math.log2(box.totalCount + 1);
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) break;

      const box = boxes.splice(bestIdx, 1)[0];
      const rRange = box.rMax - box.rMin;
      const gRange = box.gMax - box.gMin;
      const bRange = box.bMax - box.bMin;

      if (rRange >= gRange && rRange >= bRange) {
        box.buckets.sort((a, b) => a.r - b.r);
      } else if (gRange >= bRange) {
        box.buckets.sort((a, b) => a.g - b.g);
      } else {
        box.buckets.sort((a, b) => a.b - b.b);
      }

      const half = box.totalCount / 2;
      let acc = 0;
      let splitIdx = 1;
      for (let i = 0; i < box.buckets.length - 1; i++) {
        acc += box.buckets[i].count;
        if (acc >= half) {
          splitIdx = i + 1;
          break;
        }
      }
      boxes.push(makeColorBox(box.buckets.slice(0, splitIdx)));
      boxes.push(makeColorBox(box.buckets.slice(splitIdx)));
    }

    opaqueColors = boxes.map((box) => {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let wSum = 0;
      for (const item of box.buckets) {
        rSum += item.r * item.count;
        gSum += item.g * item.count;
        bSum += item.b * item.count;
        wSum += item.count;
      }
      if (wSum === 0) return [0, 0, 0] as [number, number, number];
      return [
        Math.round(rSum / wSum),
        Math.round(gSum / wSum),
        Math.round(bSum / wSum),
      ] as [number, number, number];
    });
  }

  const usedCount = opaqueColors.length + (hasTransparency ? 1 : 0);
  let colorTableSize = 2;
  while (colorTableSize < usedCount && colorTableSize < 256) {
    colorTableSize <<= 1;
  }

  const palette = new Uint8Array(colorTableSize * 3);
  let writeIdx = hasTransparency ? 1 : 0;
  for (const [r, g, b] of opaqueColors) {
    if (writeIdx >= colorTableSize) break;
    palette[writeIdx * 3] = r;
    palette[writeIdx * 3 + 1] = g;
    palette[writeIdx * 3 + 2] = b;
    writeIdx += 1;
  }

  return {
    palette,
    colorCount: colorTableSize,
    hasTransparency,
    transparentIndex,
  };
}

function mapRgbaToPalette(
  rgba: Uint8Array,
  palette: Uint8Array,
  colorCount: number,
  hasTransparency: boolean,
  transparentIndex: number,
  cache: Map<number, number>,
): Uint8Array {
  const pixelCount = Math.floor(rgba.length / 4);
  const indices = new Uint8Array(pixelCount);
  const startIdx = hasTransparency ? 1 : 0;

  for (let p = 0; p < pixelCount; p++) {
    const i = p * 4;
    if (hasTransparency && rgba[i + 3] < 128) {
      indices[p] = transparentIndex;
      continue;
    }
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const key = (r << 16) | (g << 8) | b;
    const cached = cache.get(key);
    if (cached !== undefined) {
      indices[p] = cached;
      continue;
    }
    let bestIdx = startIdx;
    let bestDist = Number.MAX_SAFE_INTEGER;
    for (let c = startIdx; c < colorCount; c++) {
      const cp = c * 3;
      const dr = r - palette[cp];
      const dg = g - palette[cp + 1];
      const db = b - palette[cp + 2];
      // Weighted perceptual RGB distance
      const dist = dr * dr * 2 + dg * dg * 4 + db * db * 3;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = c;
        if (dist === 0) break;
      }
    }
    if (cache.size < 65_536) {
      cache.set(key, bestIdx);
    }
    indices[p] = bestIdx;
  }

  return indices;
}

function lzwEncode(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const maxCode = 4096;

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const dict = new Map<number, number>();

  const outBytes: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;

  const emitCode = (code: number): void => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      outBytes.push(bitBuffer & 0xff);
      bitBuffer >>= 8;
      bitCount -= 8;
    }
  };

  emitCode(clearCode);

  if (indices.length > 0) {
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = prefix * 256 + k;
      const found = dict.get(key);
      if (found !== undefined) {
        prefix = found;
      } else {
        emitCode(prefix);
        if (nextCode < maxCode) {
          dict.set(key, nextCode);
          if (nextCode === (1 << codeSize) && codeSize < 12) {
            codeSize += 1;
          }
          nextCode += 1;
        } else {
          emitCode(clearCode);
          dict.clear();
          codeSize = minCodeSize + 1;
          nextCode = eoiCode + 1;
        }
        prefix = k;
      }
    }
    emitCode(prefix);
  }

  emitCode(eoiCode);
  if (bitCount > 0) {
    outBytes.push(bitBuffer & 0xff);
  }

  // Wrap into GIF sub-blocks (max 255 bytes each) + terminator 0x00
  const resultLen = 1 + outBytes.length + Math.ceil(outBytes.length / 255) + 1;
  const result = new Uint8Array(resultLen);
  let pos = 0;
  result[pos] = minCodeSize;
  pos += 1;

  let idx = 0;
  while (idx < outBytes.length) {
    const chunkSize = Math.min(255, outBytes.length - idx);
    result[pos] = chunkSize;
    pos += 1;
    for (let j = 0; j < chunkSize; j++) {
      result[pos] = outBytes[idx + j];
      pos += 1;
    }
    idx += chunkSize;
  }

  result[pos] = 0;
  pos += 1;
  return result.subarray(0, pos);
}

function concatChunks(chunks: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const chunk of chunks) total += chunk.length;
  const buf = new ArrayBuffer(total);
  const out = new Uint8Array(buf);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

/**
 * Encodes one or more full-canvas RGBA frames into a genuine GIF89a file
 * using Median-Cut quantization, LZW compression, and NETSCAPE2.0 looping.
 */
export function encodeGifFrames(
  frames: readonly EncodeFrameInput[],
  options?: { loopCount?: number; maxColors?: number },
): Uint8Array<ArrayBuffer> {
  if (frames.length === 0) {
    throw new GifDecodeError('NO_FRAMES', 'At least one frame is required to encode a GIF.');
  }
  const width = frames[0].width;
  const height = frames[0].height;
  const loopCount = clampInt(options?.loopCount ?? 0, BOUNDS.minLoopCount, BOUNDS.maxLoopCount);
  const maxColors = clampInt(options?.maxColors ?? 256, 2, 256);

  const { palette, colorCount, hasTransparency, transparentIndex } = quantizeMedianCut(
    frames,
    maxColors,
  );

  let colorBits = 1;
  while ((1 << colorBits) < colorCount && colorBits < 8) {
    colorBits += 1;
  }
  const minCodeSize = Math.max(2, colorBits);

  const chunks: Uint8Array[] = [];

  // Header "GIF89a"
  chunks.push(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]));

  // Logical Screen Descriptor
  const lsd = new Uint8Array(7);
  writeUint16LE(lsd, 0, width);
  writeUint16LE(lsd, 2, height);
  // GCT flag=1, color resolution=(colorBits-1), sort=0, GCT size=(colorBits-1)
  lsd[4] = 0x80 | ((colorBits - 1) << 4) | (colorBits - 1);
  lsd[5] = 0; // background color index
  lsd[6] = 0; // pixel aspect ratio
  chunks.push(lsd);

  // Global Color Table
  chunks.push(palette);

  // NETSCAPE2.0 loop extension
  const netscape = new Uint8Array([
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01,
    loopCount & 0xff,
    (loopCount >> 8) & 0xff,
    0x00,
  ]);
  chunks.push(netscape);

  const cache = new Map<number, number>();

  for (const frame of frames) {
    const delayCs = Math.max(0, Math.min(65535, Math.round(Math.max(0, frame.delayMs) / 10)));

    // Graphic Control Extension
    const gce = new Uint8Array(8);
    gce[0] = 0x21;
    gce[1] = 0xf9;
    gce[2] = 0x04;
    // Disposal 2 if transparent (restore to background), 1 if opaque (do not dispose)
    const disposal = hasTransparency ? 2 : 1;
    gce[3] = (disposal << 2) | (hasTransparency ? 1 : 0);
    writeUint16LE(gce, 4, delayCs);
    gce[6] = hasTransparency ? transparentIndex : 0;
    gce[7] = 0x00;
    chunks.push(gce);

    // Image Descriptor
    const desc = new Uint8Array(10);
    desc[0] = 0x2c;
    writeUint16LE(desc, 1, 0);
    writeUint16LE(desc, 3, 0);
    writeUint16LE(desc, 5, width);
    writeUint16LE(desc, 7, height);
    desc[9] = 0x00;
    chunks.push(desc);

    // Quantized indices + LZW block data
    const indices = mapRgbaToPalette(
      frame.rgba,
      palette,
      colorCount,
      hasTransparency,
      transparentIndex,
      cache,
    );
    chunks.push(lzwEncode(indices, minCodeSize));
  }

  // Trailer
  chunks.push(new Uint8Array([0x3b]));

  return concatChunks(chunks);
}

// ---------------------------------------------------------------------------
// Timeline Editing Helpers
// ---------------------------------------------------------------------------

export function createTimelineFromDecoded(decoded: DecodedGif): TimelineFrame[] {
  return decoded.frames.map((frame) => ({
    id: `f-${frame.index}`,
    sourceIndex: frame.index,
    delayMs: frame.delayMs,
    overrideDelayMs: null,
    kept: true,
  }));
}

export function resetTimeline(decoded: DecodedGif): TimelineFrame[] {
  return createTimelineFromDecoded(decoded);
}

export function isDelayBrowserClamped(delayMs: number): boolean {
  return delayMs < BOUNDS.browserClampThresholdMs;
}

export function browserEffectiveDelayMs(delayMs: number): number {
  return isDelayBrowserClamped(delayMs) ? BOUNDS.browserClampFallbackMs : delayMs;
}

export function applySpeedMultiplier(delayMs: number, speed: number): number {
  const safeSpeed = clampNum(speed, BOUNDS.minSpeed, BOUNDS.maxSpeed);
  if (delayMs <= 0) return 0;
  const scaled = delayMs / safeSpeed;
  // Quantize to GIF centisecond resolution (multiples of 10ms)
  const quantized = Math.round(scaled / 10) * 10;
  return Math.max(10, Math.min(60_000, quantized));
}

export function resolvePlaybackSequence(
  timeline: readonly TimelineFrame[],
  options: { speed: number; reverse: boolean; boomerang: boolean },
): ResolvedFrame[] {
  const kept = timeline.filter((f) => f.kept);
  if (kept.length === 0) return [];

  const ordered = options.reverse ? [...kept].reverse() : [...kept];

  const expanded: Array<{ frame: TimelineFrame; isMirror: boolean }> = ordered.map((frame) => ({
    frame,
    isMirror: false,
  }));

  if (options.boomerang && ordered.length >= 3) {
    for (let i = ordered.length - 2; i >= 1; i--) {
      expanded.push({ frame: ordered[i], isMirror: true });
    }
  }

  let cursorMs = 0;
  return expanded.map(({ frame, isMirror }, outputIndex) => {
    const rawDelayMs = frame.overrideDelayMs !== null ? frame.overrideDelayMs : frame.delayMs;
    const delayMs = applySpeedMultiplier(rawDelayMs, options.speed);
    const delayCs = Math.round(delayMs / 10);
    const isClamped = isDelayBrowserClamped(delayMs);
    const effectiveMs = browserEffectiveDelayMs(delayMs);
    const startMs = cursorMs;
    cursorMs += delayMs;
    return {
      outputIndex,
      sourceIndex: frame.sourceIndex,
      id: frame.id,
      rawDelayMs,
      delayMs,
      delayCs,
      isClamped,
      browserEffectiveDelayMs: effectiveMs,
      startMs,
      isBoomerangMirror: isMirror,
    };
  });
}

export function moveFrame(
  timeline: readonly TimelineFrame[],
  index: number,
  direction: -1 | 1,
): TimelineFrame[] {
  const target = index + direction;
  if (index < 0 || index >= timeline.length || target < 0 || target >= timeline.length) {
    return [...timeline];
  }
  const next = [...timeline];
  const temp = next[index];
  next[index] = next[target];
  next[target] = temp;
  return next;
}

export function toggleFrameKept(timeline: readonly TimelineFrame[], index: number): TimelineFrame[] {
  if (index < 0 || index >= timeline.length) return [...timeline];
  return timeline.map((f, i) => (i === index ? { ...f, kept: !f.kept } : f));
}

export function setFrameDelayOverride(
  timeline: readonly TimelineFrame[],
  index: number,
  delayMs: number | null,
): TimelineFrame[] {
  if (index < 0 || index >= timeline.length) return [...timeline];
  const sanitized =
    delayMs === null
      ? null
      : Math.max(
          BOUNDS.minDelayOverrideMs,
          Math.min(BOUNDS.maxDelayOverrideMs, Math.round(delayMs / 10) * 10),
        );
  return timeline.map((f, i) => (i === index ? { ...f, overrideDelayMs: sanitized } : f));
}

export function applyGlobalDelay(timeline: readonly TimelineFrame[], delayMs: number): TimelineFrame[] {
  const sanitized = Math.max(
    BOUNDS.minDelayOverrideMs,
    Math.min(BOUNDS.maxDelayOverrideMs, Math.round(delayMs / 10) * 10),
  );
  return timeline.map((f) => ({ ...f, overrideDelayMs: sanitized }));
}

export function decimateFrames(timeline: readonly TimelineFrame[], dropEveryN: number): TimelineFrame[] {
  const n = Math.max(2, Math.floor(dropEveryN));
  const kept = timeline.filter((f) => f.kept);
  if (kept.length <= 1) return [...timeline];
  let keptSeq = 0;
  return timeline.map((frame) => {
    if (!frame.kept) return frame;
    const keepThis = keptSeq % n === 0;
    keptSeq += 1;
    return { ...frame, kept: keepThis };
  });
}

export function computeTimingSummary(
  sequence: readonly ResolvedFrame[],
  originalFrames: readonly DecodedGifFrame[],
  keptSourceCount: number,
): TimingSummary {
  const originalDelays: number[] = originalFrames.map((f) => f.delayMs);
  const originalDurationMs = originalDelays.reduce((sum, d) => sum + d, 0);

  const outputDelays: number[] = sequence.map((f) => f.delayMs);
  const outputDurationMs = outputDelays.reduce((sum, d) => sum + d, 0);

  const browserDelays: number[] = sequence.map((f) => f.browserEffectiveDelayMs);
  const browserEffectiveDurationMs = browserDelays.reduce((sum, d) => sum + d, 0);

  const clampedFrameCount = sequence.filter((f) => f.isClamped).length;
  const minDelayMs = outputDelays.length > 0 ? Math.min(...outputDelays) : 0;
  const maxDelayMs = outputDelays.length > 0 ? Math.max(...outputDelays) : 0;
  const avgDelayMs = outputDelays.length > 0 ? outputDurationMs / outputDelays.length : 0;
  const effectiveFps =
    outputDurationMs > 0 ? (sequence.length / (outputDurationMs / 1000)) : 0;
  const durationRatio = originalDurationMs > 0 ? outputDurationMs / originalDurationMs : 1;

  return {
    originalFrameCount: originalFrames.length,
    outputFrameCount: sequence.length,
    keptSourceCount,
    droppedCount: Math.max(0, originalFrames.length - keptSourceCount),
    originalDurationMs,
    outputDurationMs,
    browserEffectiveDurationMs,
    avgDelayMs,
    minDelayMs,
    maxDelayMs,
    effectiveFps,
    clampedFrameCount,
    hasClampedFrames: clampedFrameCount > 0,
    durationRatio,
  };
}

// ---------------------------------------------------------------------------
// Sprite Sheet Layout
// ---------------------------------------------------------------------------

export function computeSpriteSheetLayout(
  frameCount: number,
  frameWidth: number,
  frameHeight: number,
  columns: number,
  padding = 8,
): SpriteSheetLayout {
  if (frameCount <= 0 || frameWidth <= 0 || frameHeight <= 0) {
    return { cols: 0, rows: 0, width: 0, height: 0, padding, cells: [] };
  }
  const safeCols = Math.min(
    frameCount,
    clampInt(columns, BOUNDS.minSpriteCols, BOUNDS.maxSpriteCols),
  );
  const rows = Math.ceil(frameCount / safeCols);
  const safePad = Math.max(0, Math.round(padding));
  const width = safePad + safeCols * frameWidth + safeCols * safePad;
  const height = safePad + rows * frameHeight + rows * safePad;

  const cells: SpriteCell[] = [];
  for (let i = 0; i < frameCount; i++) {
    const col = i % safeCols;
    const row = Math.floor(i / safeCols);
    cells.push({
      index: i,
      x: safePad + col * (frameWidth + safePad),
      y: safePad + row * (frameHeight + safePad),
      width: frameWidth,
      height: frameHeight,
    });
  }

  return {
    cols: safeCols,
    rows,
    width,
    height,
    padding: safePad,
    cells,
  };
}

// ---------------------------------------------------------------------------
// Frame Delay SVG Chart Geometry
// ---------------------------------------------------------------------------

export function buildDelayChartData(sequence: readonly ResolvedFrame[]): DelayChartData {
  const width = 640;
  const height = 180;
  const padLeft = 48;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const delays: number[] = sequence.map((f) => f.delayMs);
  const rawMax = delays.length > 0 ? Math.max(...delays, 100) : 100;
  const maxDelayMs = Math.ceil(rawMax / 50) * 50;

  const clampY = padTop + plotH - (BOUNDS.browserClampThresholdMs / maxDelayMs) * plotH;

  const count = sequence.length;
  const gap = count > 36 ? 1 : count > 18 ? 2 : 4;
  const slotW = count > 0 ? plotW / count : plotW;
  const barW = Math.max(2, slotW - gap);

  const bars: DelayChartBar[] = sequence.map((frame, i) => {
    const barH = Math.max(3, (frame.delayMs / maxDelayMs) * plotH);
    const x = padLeft + i * slotW + gap / 2;
    const y = padTop + plotH - barH;
    return {
      outputIndex: frame.outputIndex,
      sourceIndex: frame.sourceIndex,
      delayMs: frame.delayMs,
      x,
      y,
      width: barW,
      height: barH,
      isClamped: frame.isClamped,
      isBoomerangMirror: frame.isBoomerangMirror,
    };
  });

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
    const valueMs = Math.round(maxDelayMs * frac);
    const y = padTop + plotH - frac * plotH;
    return { valueMs, y };
  });

  return {
    width,
    height,
    plotX: padLeft,
    plotY: padTop,
    plotW,
    plotH,
    maxDelayMs,
    clampY,
    bars,
    ticks,
  };
}

// ---------------------------------------------------------------------------
// Pure-TS CRC-32 + Stored ZIP Builder
// ---------------------------------------------------------------------------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const textEncoder = new TextEncoder();

export function buildStoredZip(entries: readonly ZipEntry[]): Uint8Array<ArrayBuffer> {
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = textEncoder.encode(entry.name);
    const data = entry.data;
    const checksum = crc32(data);

    // Local File Header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    writeUint32LE(localHeader, 0, 0x04034b50); // signature
    writeUint16LE(localHeader, 4, 20); // version needed
    writeUint16LE(localHeader, 6, 0x0800); // UTF-8 filename flag
    writeUint16LE(localHeader, 8, 0); // method 0 = store
    writeUint16LE(localHeader, 10, 0); // mod time
    writeUint16LE(localHeader, 12, 0); // mod date
    writeUint32LE(localHeader, 14, checksum);
    writeUint32LE(localHeader, 18, data.length);
    writeUint32LE(localHeader, 22, data.length);
    writeUint16LE(localHeader, 26, nameBytes.length);
    writeUint16LE(localHeader, 28, 0); // extra len
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader);
    localChunks.push(data);

    // Central Directory File Header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    writeUint32LE(centralHeader, 0, 0x02014b50); // signature
    writeUint16LE(centralHeader, 4, 20); // version made by
    writeUint16LE(centralHeader, 6, 20); // version needed
    writeUint16LE(centralHeader, 8, 0x0800); // UTF-8 filename flag
    writeUint16LE(centralHeader, 10, 0); // method 0 = store
    writeUint16LE(centralHeader, 12, 0);
    writeUint16LE(centralHeader, 14, 0);
    writeUint32LE(centralHeader, 16, checksum);
    writeUint32LE(centralHeader, 20, data.length);
    writeUint32LE(centralHeader, 24, data.length);
    writeUint16LE(centralHeader, 28, nameBytes.length);
    writeUint16LE(centralHeader, 30, 0); // extra len
    writeUint16LE(centralHeader, 32, 0); // comment len
    writeUint16LE(centralHeader, 34, 0); // disk number
    writeUint16LE(centralHeader, 36, 0); // internal attrs
    writeUint32LE(centralHeader, 38, 0); // external attrs
    writeUint32LE(centralHeader, 42, offset);
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  let centralSize = 0;
  for (const c of centralChunks) centralSize += c.length;

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  writeUint32LE(eocd, 0, 0x06054b50);
  writeUint16LE(eocd, 4, 0);
  writeUint16LE(eocd, 6, 0);
  writeUint16LE(eocd, 8, entries.length);
  writeUint16LE(eocd, 10, entries.length);
  writeUint32LE(eocd, 12, centralSize);
  writeUint32LE(eocd, 16, offset);
  writeUint16LE(eocd, 20, 0);

  return concatChunks([...localChunks, ...centralChunks, eocd]);
}

// ---------------------------------------------------------------------------
// Built-in 12-Frame Animated Demo GIF89a Generator
// ---------------------------------------------------------------------------

function fillRect(
  rgba: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  rw: number,
  rh: number,
  color: readonly [number, number, number],
): void {
  const startX = Math.max(0, Math.round(x0));
  const startY = Math.max(0, Math.round(y0));
  const endX = Math.min(w, Math.round(x0 + rw));
  const endY = Math.min(h, Math.round(y0 + rh));
  for (let y = startY; y < endY; y++) {
    for (let x = startX; x < endX; x++) {
      const p = (y * w + x) * 4;
      rgba[p] = color[0];
      rgba[p + 1] = color[1];
      rgba[p + 2] = color[2];
      rgba[p + 3] = 255;
    }
  }
}

function fillCircle(
  rgba: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number,
  color: readonly [number, number, number],
): void {
  const r2 = radius * radius;
  const startX = Math.max(0, Math.floor(cx - radius));
  const endX = Math.min(w - 1, Math.ceil(cx + radius));
  const startY = Math.max(0, Math.floor(cy - radius));
  const endY = Math.min(h - 1, Math.ceil(cy + radius));
  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        const p = (y * w + x) * 4;
        rgba[p] = color[0];
        rgba[p + 1] = color[1];
        rgba[p + 2] = color[2];
        rgba[p + 3] = 255;
      }
    }
  }
}

function drawRingArc(
  rgba: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  sweepAngle: number,
  color: readonly [number, number, number],
): void {
  const minR2 = innerR * innerR;
  const maxR2 = outerR * outerR;
  const startX = Math.max(0, Math.floor(cx - outerR));
  const endX = Math.min(w - 1, Math.ceil(cx + outerR));
  const startY = Math.max(0, Math.floor(cy - outerR));
  const endY = Math.min(h - 1, Math.ceil(cy + outerR));
  const tau = Math.PI * 2;
  const normStart = ((startAngle % tau) + tau) % tau;

  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < minR2 || d2 > maxR2) continue;
      let ang = Math.atan2(dy, dx);
      if (ang < 0) ang += tau;
      const delta = ((ang - normStart) % tau + tau) % tau;
      if (delta <= sweepAngle) {
        const p = (y * w + x) * 4;
        rgba[p] = color[0];
        rgba[p + 1] = color[1];
        rgba[p + 2] = color[2];
        rgba[p + 3] = 255;
      }
    }
  }
}

/**
 * Generates a crisp 12-frame colorful animated telemetry loader & equalizer GIF89a.
 */
export function buildDemoGifBytes(): Uint8Array<ArrayBuffer> {
  const w = BOUNDS.demoWidth;
  const h = BOUNDS.demoHeight;
  const frameCount = BOUNDS.demoFrames;

  const bg: readonly [number, number, number] = [15, 23, 42];
  const grid: readonly [number, number, number] = [30, 41, 59];
  const border: readonly [number, number, number] = [51, 65, 85];
  const track: readonly [number, number, number] = [39, 53, 74];
  const white: readonly [number, number, number] = [248, 250, 252];
  const barColors: readonly (readonly [number, number, number])[] = [
    [56, 189, 248],  // sky cyan
    [52, 211, 153],  // emerald
    [251, 191, 36],  // amber
    [251, 113, 133], // coral rose
    [167, 139, 250], // violet
    [34, 211, 238],  // bright cyan
  ];

  const frames: EncodeFrameInput[] = [];

  for (let f = 0; f < frameCount; f++) {
    const rgba = new Uint8Array(w * h * 4);
    const phase = (f / frameCount) * Math.PI * 2;

    // Background fill
    fillRect(rgba, w, h, 0, 0, w, h, bg);

    // Subtle calibration grid
    for (let x = 20; x < w; x += 20) {
      fillRect(rgba, w, h, x, 0, 1, h, grid);
    }
    for (let y = 20; y < h; y += 20) {
      fillRect(rgba, w, h, 0, y, w, 1, grid);
    }

    // Crisp outer border
    fillRect(rgba, w, h, 0, 0, w, 2, border);
    fillRect(rgba, w, h, 0, h - 2, w, 2, border);
    fillRect(rgba, w, h, 0, 0, 2, h, border);
    fillRect(rgba, w, h, w - 2, 0, 2, h, border);

    // Left: orbiting telemetry ring loader
    const cx = 44;
    const cy = 54;
    drawRingArc(rgba, w, h, cx, cy, 20, 26, 0, Math.PI * 2, track);
    const arcColor = barColors[f % barColors.length];
    const startAngle = -Math.PI / 2 + phase;
    drawRingArc(rgba, w, h, cx, cy, 20, 26, startAngle, Math.PI * 1.15, arcColor);
    const dotX = cx + Math.cos(startAngle) * 23;
    const dotY = cy + Math.sin(startAngle) * 23;
    fillCircle(rgba, w, h, dotX, dotY, 4.5, white);
    fillCircle(rgba, w, h, cx, cy, 7, barColors[(f + 2) % barColors.length]);
    fillCircle(rgba, w, h, cx, cy, 3, bg);

    // Right: 6 animated equalizer bars
    const baseLineY = 82;
    for (let b = 0; b < 6; b++) {
      const wave = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(phase + b * 0.95));
      const bh = Math.round(10 + wave * 46);
      const bx = 82 + b * 11;
      fillRect(rgba, w, h, bx, baseLineY - bh, 8, bh, barColors[b]);
      fillRect(rgba, w, h, bx, baseLineY - bh, 8, 3, white);
    }
    fillRect(rgba, w, h, 80, baseLineY + 2, 68, 2, border);

    // Bottom: 12 discrete frame dots + sweeping progress bar
    for (let d = 0; d < frameCount; d++) {
      const dx = 22 + d * 10;
      const isCurrent = d === f;
      const isPast = d < f;
      fillRect(
        rgba,
        w,
        h,
        dx,
        98,
        6,
        6,
        isCurrent ? white : isPast ? barColors[0] : track,
      );
    }

    const barW = Math.round(((f + 1) / frameCount) * (w - 24));
    fillRect(rgba, w, h, 12, 110, w - 24, 4, track);
    fillRect(rgba, w, h, 12, 110, barW, 4, arcColor);

    frames.push({
      width: w,
      height: h,
      rgba,
      delayMs: BOUNDS.demoDelayMs,
    });
  }

  return encodeGifFrames(frames, { loopCount: 0, maxColors: 64 });
}

// ---------------------------------------------------------------------------
// Filename Helpers
// ---------------------------------------------------------------------------

export function sanitizeFilenameStem(name: string): string {
  const base = name.replace(/\.[^/.]+$/, '').trim().toLowerCase();
  const cleaned = base
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'animation';
}

export function buildEditedGifFilename(
  stem: string,
  options: { speed: number; reverse: boolean; boomerang: boolean },
): string {
  const parts = [sanitizeFilenameStem(stem)];
  if (Math.abs(options.speed - 1) > 0.001) {
    parts.push(`${options.speed}x`.replace('.', 'p'));
  }
  if (options.reverse) parts.push('rev');
  if (options.boomerang) parts.push('boomerang');
  return `${parts.join('_')}_edited.gif`;
}

export function buildSpriteSheetFilename(stem: string, cols: number, frameCount: number): string {
  return `${sanitizeFilenameStem(stem)}_sheet_${cols}col_${frameCount}f.png`;
}

export function buildFramePngFilename(stem: string, frameIndex: number): string {
  return `${sanitizeFilenameStem(stem)}_frame-${String(frameIndex + 1).padStart(3, '0')}.png`;
}

export function buildFramesZipFilename(stem: string, frameCount: number): string {
  return `${sanitizeFilenameStem(stem)}_frames_${frameCount}f.zip`;
}
