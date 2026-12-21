// Pure TypeScript ISO/IEC 18004 QR Code Matrix Generator (Versions 1–15, Byte mode UTF-8)
// Zero React, DOM, fetch, or storage dependencies.

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

export type QrErrorCode = 'empty-payload' | 'payload-too-long';

export type QrMatrix = {
  version: number;
  size: number;
  ecc: ErrorCorrectionLevel;
  mask: number;
  penalty: number;
  byteLength: number;
  capacityBytes: number;
  utilization: number;
  dataCodewords: number;
  ecCodewords: number;
  totalModules: number;
  darkModules: number;
  modules: boolean[][];
  isFunction: boolean[][];
  isFinder: boolean[][];
  remainderBits: number;
  maskPenalties: readonly number[];
};

export type QrEncodeResult =
  | { ok: true; matrix: QrMatrix }
  | { ok: false; error: QrErrorCode; byteLength?: number; maxBytes?: number };

export const MIN_VERSION = 1;
export const MAX_VERSION = 15;
export const DEFAULT_QUIET_ZONE = 4;
export const ECC_LEVELS: readonly ErrorCorrectionLevel[] = ['L', 'M', 'Q', 'H'];

export const ECC_RECOVERY_PERCENT: Record<ErrorCorrectionLevel, number> = {
  L: 7,
  M: 15,
  Q: 25,
  H: 30,
};

// Format info 2-bit ECC indicator per ISO/IEC 18004 Table 12
const ECC_FORMAT_BITS: Record<ErrorCorrectionLevel, number> = {
  L: 1, // 01
  M: 0, // 00
  Q: 3, // 11
  H: 2, // 10
};

// Remainder bits per ISO/IEC 18004 Table 1 (index = version)
export const REMAINDER_BITS: readonly number[] = [
  0, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0, 0, 0, 0, 3, 3,
];

// Alignment pattern center coordinates per ISO/IEC 18004 Annex E (index = version)
export const ALIGNMENT_PATTERNS: readonly (readonly number[])[] = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
];

// Reed-Solomon block spec per ISO/IEC 18004 Table 9:
// [ecCodewordsPerBlock, group1Blocks, group1DataCodewords, group2Blocks, group2DataCodewords]
type RsBlockSpec = readonly [number, number, number, number, number];

export const RS_BLOCK_TABLE: Record<
  ErrorCorrectionLevel,
  readonly (RsBlockSpec | null)[]
> = {
  L: [
    null,
    [7, 1, 19, 0, 0], // v1
    [10, 1, 34, 0, 0], // v2
    [15, 1, 55, 0, 0], // v3
    [20, 1, 80, 0, 0], // v4
    [26, 1, 108, 0, 0], // v5
    [18, 2, 68, 0, 0], // v6
    [20, 2, 78, 0, 0], // v7
    [24, 2, 97, 0, 0], // v8
    [30, 2, 116, 0, 0], // v9
    [18, 2, 68, 2, 69], // v10
    [20, 4, 81, 0, 0], // v11
    [24, 2, 92, 2, 93], // v12
    [26, 4, 107, 0, 0], // v13
    [30, 3, 115, 1, 116], // v14
    [22, 5, 87, 1, 88], // v15
  ],
  M: [
    null,
    [10, 1, 16, 0, 0], // v1
    [16, 1, 28, 0, 0], // v2
    [26, 1, 44, 0, 0], // v3
    [18, 2, 32, 0, 0], // v4
    [24, 2, 43, 0, 0], // v5
    [16, 4, 27, 0, 0], // v6
    [18, 4, 31, 0, 0], // v7
    [22, 2, 38, 2, 39], // v8
    [22, 3, 36, 2, 37], // v9
    [26, 4, 43, 1, 44], // v10
    [30, 1, 50, 4, 51], // v11
    [22, 6, 36, 2, 37], // v12
    [22, 8, 37, 1, 38], // v13
    [24, 4, 40, 5, 41], // v14
    [24, 5, 41, 5, 42], // v15
  ],
  Q: [
    null,
    [13, 1, 13, 0, 0], // v1
    [22, 1, 22, 0, 0], // v2
    [18, 2, 17, 0, 0], // v3
    [26, 2, 24, 0, 0], // v4
    [18, 2, 15, 2, 16], // v5
    [24, 4, 19, 0, 0], // v6
    [18, 2, 14, 4, 15], // v7
    [22, 4, 18, 2, 19], // v8
    [20, 4, 16, 4, 17], // v9
    [24, 6, 19, 2, 20], // v10
    [28, 4, 22, 4, 23], // v11
    [26, 4, 20, 6, 21], // v12
    [24, 8, 20, 4, 21], // v13
    [20, 11, 16, 5, 17], // v14
    [30, 5, 24, 7, 25], // v15
  ],
  H: [
    null,
    [17, 1, 9, 0, 0], // v1
    [28, 1, 16, 0, 0], // v2
    [22, 2, 13, 0, 0], // v3
    [16, 4, 9, 0, 0], // v4
    [22, 2, 11, 2, 12], // v5
    [28, 4, 15, 0, 0], // v6
    [26, 4, 13, 1, 14], // v7
    [26, 4, 14, 2, 15], // v8
    [24, 4, 12, 4, 13], // v9
    [28, 6, 15, 2, 16], // v10
    [24, 3, 12, 8, 13], // v11
    [28, 7, 14, 4, 15], // v12
    [22, 12, 11, 4, 12], // v13
    [24, 11, 12, 5, 13], // v14
    [24, 11, 12, 7, 13], // v15
  ],
};

// GF(256) lookup tables using primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

export function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

export function gfPow(exponent: number): number {
  return GF_EXP[((exponent % 255) + 255) % 255];
}

export function rsGeneratorPoly(ecLength: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < ecLength; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = gfPow(i);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

export function rsComputeEc(data: Uint8Array, ecLength: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLength);
  const rem = new Uint8Array(ecLength);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecLength - 1; j++) {
      rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    rem[ecLength - 1] = gfMul(gen[ecLength], factor);
  }
  return rem;
}

export function getVersionStats(version: number, ecc: ErrorCorrectionLevel): {
  size: number;
  dataCodewords: number;
  ecCodewords: number;
  totalCodewords: number;
  byteCapacity: number;
  charCountBits: number;
  spec: RsBlockSpec;
} {
  const spec = RS_BLOCK_TABLE[ecc][version];
  if (!spec) {
    throw new RangeError(`Unsupported QR version: ${version}`);
  }
  const [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] = spec;
  const dataCodewords = g1Blocks * g1Data + g2Blocks * g2Data;
  const totalBlocks = g1Blocks + g2Blocks;
  const ecCodewords = totalBlocks * ecPerBlock;
  const totalCodewords = dataCodewords + ecCodewords;
  const charCountBits = version <= 9 ? 8 : 16;
  const byteCapacity = Math.floor((dataCodewords * 8 - 4 - charCountBits) / 8);
  return {
    size: 17 + 4 * version,
    dataCodewords,
    ecCodewords,
    totalCodewords,
    byteCapacity,
    charCountBits,
    spec,
  };
}

export function getMaxByteCapacity(ecc: ErrorCorrectionLevel): number {
  return getVersionStats(MAX_VERSION, ecc).byteCapacity;
}

export function encodeUtf8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function selectVersion(
  byteLength: number,
  ecc: ErrorCorrectionLevel,
): number | null {
  for (let v = MIN_VERSION; v <= MAX_VERSION; v++) {
    if (byteLength <= getVersionStats(v, ecc).byteCapacity) {
      return v;
    }
  }
  return null;
}

function pushBits(target: number[], value: number, bitCount: number): void {
  for (let i = bitCount - 1; i >= 0; i--) {
    target.push((value >>> i) & 1);
  }
}

function buildDataCodewords(
  bytes: Uint8Array,
  version: number,
  ecc: ErrorCorrectionLevel,
): Uint8Array {
  const { dataCodewords, charCountBits } = getVersionStats(version, ecc);
  const maxBits = dataCodewords * 8;
  const bits: number[] = [];

  // Byte mode indicator: 0100
  pushBits(bits, 0b0100, 4);
  // Character count indicator (byte length)
  pushBits(bits, bytes.length, charCountBits);
  // Payload bytes
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bits, bytes[i], 8);
  }
  // Terminator (up to 4 zero bits)
  const terminator = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < terminator; i++) {
    bits.push(0);
  }
  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = new Uint8Array(dataCodewords);
  let idx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) {
      byte = (byte << 1) | bits[i + j];
    }
    codewords[idx++] = byte;
  }

  // Alternating pad bytes: 0xEC, 0x11
  let padToggle = true;
  while (idx < dataCodewords) {
    codewords[idx++] = padToggle ? 0xec : 0x11;
    padToggle = !padToggle;
  }
  return codewords;
}

function interleaveBlocks(
  dataCodewords: Uint8Array,
  version: number,
  ecc: ErrorCorrectionLevel,
): Uint8Array {
  const { totalCodewords, spec } = getVersionStats(version, ecc);
  const [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] = spec;

  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < g1Blocks; i++) {
    const block = dataCodewords.slice(offset, offset + g1Data);
    offset += g1Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEc(block, ecPerBlock));
  }
  for (let i = 0; i < g2Blocks; i++) {
    const block = dataCodewords.slice(offset, offset + g2Data);
    offset += g2Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEc(block, ecPerBlock));
  }

  const output = new Uint8Array(totalCodewords);
  let pos = 0;
  const maxDataLen = Math.max(g1Data, g2Data);
  for (let col = 0; col < maxDataLen; col++) {
    for (let b = 0; b < dataBlocks.length; b++) {
      if (col < dataBlocks[b].length) {
        output[pos++] = dataBlocks[b][col];
      }
    }
  }
  for (let col = 0; col < ecPerBlock; col++) {
    for (let b = 0; b < ecBlocks.length; b++) {
      output[pos++] = ecBlocks[b][col];
    }
  }
  return output;
}

// BCH(15, 5) format info with generator 0x537 and XOR mask 0x5412
export function computeFormatBits(
  ecc: ErrorCorrectionLevel,
  mask: number,
): number {
  const data = (ECC_FORMAT_BITS[ecc] << 3) | (mask & 7);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

// BCH(18, 6) version info with generator 0x1F25 (used for version >= 7)
export function computeVersionBits(version: number): number {
  if (version < 7) return 0;
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x1f25 << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function createEmptyGrid(size: number): boolean[][] {
  return Array.from({ length: size }, () => Array<boolean>(size).fill(false));
}

function cloneGrid(grid: boolean[][]): boolean[][] {
  return grid.map((row) => row.slice());
}

function setFunctionModule(
  modules: boolean[][],
  isFunction: boolean[][],
  r: number,
  c: number,
  dark: boolean,
): void {
  modules[r][c] = dark;
  isFunction[r][c] = true;
}

function placeFinderPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  isFinder: boolean[][],
  top: number,
  left: number,
  size: number,
): void {
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = top + dr;
      const c = left + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      let dark = false;
      if (inOuter) {
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        dark = onBorder || inCore;
        isFinder[r][c] = true;
      }
      setFunctionModule(modules, isFunction, r, c, dark);
    }
  }
}

function placeAlignmentPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  centerR: number,
  centerC: number,
): void {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      const dark = dist !== 1;
      setFunctionModule(modules, isFunction, centerR + dr, centerC + dc, dark);
    }
  }
}

function reserveFunctionPatterns(version: number): {
  modules: boolean[][];
  isFunction: boolean[][];
  isFinder: boolean[][];
} {
  const size = 17 + 4 * version;
  const modules = createEmptyGrid(size);
  const isFunction = createEmptyGrid(size);
  const isFinder = createEmptyGrid(size);

  // 3 finder patterns + separators
  placeFinderPattern(modules, isFunction, isFinder, 0, 0, size);
  placeFinderPattern(modules, isFunction, isFinder, 0, size - 7, size);
  placeFinderPattern(modules, isFunction, isFinder, size - 7, 0, size);

  // Timing patterns (row 6 and col 6)
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    if (!isFunction[6][i]) setFunctionModule(modules, isFunction, 6, i, dark);
    if (!isFunction[i][6]) setFunctionModule(modules, isFunction, i, 6, dark);
  }

  // Alignment patterns (skip corners overlapping finder patterns)
  const coords = ALIGNMENT_PATTERNS[version];
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      const isCorner =
        (i === 0 && j === 0) ||
        (i === 0 && j === coords.length - 1) ||
        (i === coords.length - 1 && j === 0);
      if (isCorner) continue;
      placeAlignmentPattern(modules, isFunction, coords[i], coords[j]);
    }
  }

  // Dark module per ISO/IEC 18004 Section 7.9
  setFunctionModule(modules, isFunction, size - 8, 8, true);

  // Reserve format info areas (actual bits placed after masking)
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunction[8][i] = true;
      isFunction[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i++) {
    isFunction[8][i] = true;
  }
  for (let i = size - 7; i < size; i++) {
    isFunction[i][8] = true;
  }

  // Place version info blocks (version >= 7)
  if (version >= 7) {
    const versionBits = computeVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((versionBits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunctionModule(modules, isFunction, a, b, bit);
      setFunctionModule(modules, isFunction, b, a, bit);
    }
  }

  return { modules, isFunction, isFinder };
}

function drawFormatBits(
  modules: boolean[][],
  ecc: ErrorCorrectionLevel,
  mask: number,
): void {
  const size = modules.length;
  const bits = computeFormatBits(ecc, mask);

  const copy1Coords: readonly (readonly [number, number])[] = [
    [8, 0],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 7],
    [8, 8],
    [7, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
    [1, 8],
    [0, 8],
  ];
  for (let i = 0; i < 15; i++) {
    const bit = ((bits >>> (14 - i)) & 1) === 1;
    const [r, c] = copy1Coords[i];
    modules[r][c] = bit;
  }

  for (let i = 0; i < 7; i++) {
    const bit = ((bits >>> (14 - i)) & 1) === 1;
    modules[size - 1 - i][8] = bit;
  }
  for (let i = 7; i < 15; i++) {
    const bit = ((bits >>> (14 - i)) & 1) === 1;
    modules[8][size - 15 + i] = bit;
  }
}

export function placeDataBits(
  modules: boolean[][],
  isFunction: boolean[][],
  codewords: Uint8Array,
): number {
  const size = modules.length;
  const totalBits = codewords.length * 8;
  let bitIndex = 0;
  let placedSlots = 0;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFunction[r][c]) continue;
        placedSlots++;
        if (bitIndex < totalBits) {
          const byte = codewords[bitIndex >>> 3];
          const bit = ((byte >>> (7 - (bitIndex & 7))) & 1) === 1;
          modules[r][c] = bit;
          bitIndex++;
        } else {
          modules[r][c] = false;
        }
      }
    }
    upward = !upward;
  }
  return placedSlots;
}

export function shouldInvertMask(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function applyMask(
  modules: boolean[][],
  isFunction: boolean[][],
  mask: number,
): boolean[][] {
  const size = modules.length;
  const masked = cloneGrid(modules);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isFunction[r][c] && shouldInvertMask(mask, r, c)) {
        masked[r][c] = !masked[r][c];
      }
    }
  }
  return masked;
}

function countFinderPatternPenalty(line: readonly boolean[]): number {
  let penalty = 0;
  const len = line.length;
  for (let i = 0; i <= len - 11; i++) {
    const match1 =
      line[i] &&
      !line[i + 1] &&
      line[i + 2] &&
      line[i + 3] &&
      line[i + 4] &&
      !line[i + 5] &&
      line[i + 6] &&
      !line[i + 7] &&
      !line[i + 8] &&
      !line[i + 9] &&
      !line[i + 10];
    const match2 =
      !line[i] &&
      !line[i + 1] &&
      !line[i + 2] &&
      !line[i + 3] &&
      line[i + 4] &&
      !line[i + 5] &&
      line[i + 6] &&
      line[i + 7] &&
      line[i + 8] &&
      !line[i + 9] &&
      line[i + 10];
    if (match1) penalty += 40;
    if (match2) penalty += 40;
  }
  return penalty;
}

export function computePenaltyScore(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;

  const colLine = new Array<boolean>(size);
  for (let r = 0; r < size; r++) {
    const row = modules[r];
    let runColor = row[0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (row[c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = row[c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
    score += countFinderPatternPenalty(row);
  }

  for (let c = 0; c < size; c++) {
    for (let r = 0; r < size; r++) {
      colLine[r] = modules[r][c];
    }
    let runColor = colLine[0];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (colLine[r] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = colLine[r];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
    score += countFinderPatternPenalty(colLine);
  }

  // Rule N2: 2x2 blocks of identical color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const color = modules[r][c];
      if (
        modules[r][c + 1] === color &&
        modules[r + 1][c] === color &&
        modules[r + 1][c + 1] === color
      ) {
        score += 3;
      }
    }
  }

  // Rule N4: balance of dark vs light modules
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) darkCount++;
    }
  }
  const total = size * size;
  const percent = (darkCount * 100) / total;
  const k = Math.floor(Math.abs(percent - 50) / 5);
  score += k * 10;

  return score;
}

export function encodeQr(
  text: string,
  ecc: ErrorCorrectionLevel = 'M',
): QrEncodeResult {
  if (text.length === 0) {
    return { ok: false, error: 'empty-payload' };
  }

  const bytes = encodeUtf8Bytes(text);
  const maxBytes = getMaxByteCapacity(ecc);
  const version = selectVersion(bytes.length, ecc);
  if (version === null) {
    return {
      ok: false,
      error: 'payload-too-long',
      byteLength: bytes.length,
      maxBytes,
    };
  }

  const stats = getVersionStats(version, ecc);
  const dataCodewords = buildDataCodewords(bytes, version, ecc);
  const interleaved = interleaveBlocks(dataCodewords, version, ecc);
  const { modules: baseModules, isFunction, isFinder } =
    reserveFunctionPatterns(version);
  const placedSlots = placeDataBits(baseModules, isFunction, interleaved);

  let bestMask = 0;
  let bestPenalty = Number.POSITIVE_INFINITY;
  let bestModules = baseModules;
  const maskPenalties: number[] = [];

  for (let mask = 0; mask < 8; mask++) {
    const candidate = applyMask(baseModules, isFunction, mask);
    drawFormatBits(candidate, ecc, mask);
    const penalty = computePenaltyScore(candidate);
    maskPenalties.push(penalty);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  const size = bestModules.length;
  let darkModules = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (bestModules[r][c]) darkModules++;
    }
  }

  return {
    ok: true,
    matrix: {
      version,
      size,
      ecc,
      mask: bestMask,
      penalty: bestPenalty,
      byteLength: bytes.length,
      capacityBytes: stats.byteCapacity,
      utilization: stats.byteCapacity > 0 ? bytes.length / stats.byteCapacity : 0,
      dataCodewords: stats.dataCodewords,
      ecCodewords: stats.ecCodewords,
      totalModules: size * size,
      darkModules,
      modules: bestModules,
      isFunction,
      isFinder,
      remainderBits: placedSlots - interleaved.length * 8,
      maskPenalties,
    },
  };
}
