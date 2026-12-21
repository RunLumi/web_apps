// Pure TypeScript binary PDF Image XObject scanner, extractor, PNG encoder,
// deduplicator, stored ZIP builder, and sample multi-image PDF generator.
// Zero React, DOM, fetch, storage, or third-party PDF library dependencies.

export const MAX_PDF_SIZE_BYTES = 100 * 1024 * 1024;
export const LARGE_FILE_THRESHOLD_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 16_384;
export const MAX_DECODED_PIXEL_BYTES = 80 * 1024 * 1024;
export const DEFAULT_SAMPLE_FILENAME = 'lumi-image-showcase-3-pages.pdf';

export type PdfImageErrorCode = 'empty' | 'tooLarge' | 'notPdf' | 'encrypted' | 'corrupt';

export class PdfImageExtractError extends Error {
  readonly code: PdfImageErrorCode;
  constructor(code: PdfImageErrorCode, message: string) {
    super(message);
    this.name = 'PdfImageExtractError';
    this.code = code;
  }
}

export type InflateFn = (compressed: Uint8Array) => Uint8Array | Promise<Uint8Array>;
export type DeflateFn = (raw: Uint8Array) => Uint8Array | Promise<Uint8Array>;

export type ColorSpaceKind =
  | 'DeviceRGB'
  | 'DeviceGray'
  | 'DeviceCMYK'
  | 'Indexed'
  | 'ICCBased'
  | 'CalRGB'
  | 'CalGray'
  | 'Lab'
  | 'Separation'
  | 'DeviceN'
  | 'Pattern'
  | 'Unknown';

export type ImageOutputFormat = 'jpeg' | 'png' | 'jp2' | 'unsupported';
export type ExtractionMode = 'lossless-stream' | 'decoded-png' | 'unsupported';
export type AssetFilterKind = 'all' | 'jpeg' | 'png' | 'jp2' | 'unsupported';

export interface PdfImageDictInfo {
  objNum: number;
  genNum: number;
  name: string;
  width: number;
  height: number;
  bitsPerComponent: number;
  colorSpace: ColorSpaceKind;
  colorSpaceDetail: string;
  iccComponents: number | null;
  indexedBase: ColorSpaceKind | null;
  indexedHival: number;
  indexedPaletteRef: number | null;
  indexedPaletteInline: Uint8Array | null;
  filters: string[];
  predictor: number;
  decodeParmsColors: number | null;
  decodeParmsBpc: number | null;
  decodeParmsColumns: number | null;
  smaskObjNum: number | null;
  decode: number[] | null;
  isImageMask: boolean;
  declaredLength: number | null;
  lengthRef: number | null;
}

export interface ExtractedImageAsset {
  id: string;
  index: number;
  objNum: number;
  genNum: number;
  name: string;
  filename: string;
  format: ImageOutputFormat;
  extension: string;
  mimeType: string;
  extractionMode: ExtractionMode;
  status: 'extracted' | 'unsupported' | 'error';
  unsupportedReason: string | null;
  errorDetail: string | null;
  width: number;
  height: number;
  bitsPerComponent: number;
  colorSpace: ColorSpaceKind;
  colorSpaceDetail: string;
  filters: string[];
  predictor: number;
  hasAlpha: boolean;
  smaskObjNum: number | null;
  isImageMask: boolean;
  rawByteSize: number;
  outputByteSize: number;
  bytes: Uint8Array;
  fingerprint: string;
  fingerprintShort: string;
  pages: number[];
  occurrenceCount: number;
  isDuplicate: boolean;
  duplicateOfId: string | null;
  duplicateGroupCount: number;
  duplicateGroupPages: number[];
}

export interface PdfImageExtractionSummary {
  totalFound: number;
  uniqueCount: number;
  duplicatesSkipped: number;
  extractedCount: number;
  unsupportedCount: number;
  errorCount: number;
  totalEmbeddedBytes: number;
  totalOutputBytes: number;
  uniqueOutputBytes: number;
  formatCounts: {
    jpeg: number;
    png: number;
    jp2: number;
    unsupported: number;
  };
  pageCount: number;
}

export interface PdfImageExtractionResult {
  filename: string;
  pdfByteSize: number;
  assets: ExtractedImageAsset[];
  summary: PdfImageExtractionSummary;
}

export interface ExtractOptions {
  filename?: string;
  inflate?: InflateFn;
  deflate?: DeflateFn;
}

export interface GalleryFilterOptions {
  format: AssetFilterKind;
  minWidth: number;
  hideTiny: boolean;
  hideDuplicates: boolean;
}

export interface ManifestCsvHeaders {
  index: string;
  filename: string;
  objectId: string;
  format: string;
  status: string;
  width: string;
  height: string;
  colorSpace: string;
  bitsPerComponent: string;
  filters: string;
  extractionMode: string;
  embeddedBytes: string;
  outputBytes: string;
  pages: string;
  duplicate: string;
  duplicateOf: string;
  fingerprint: string;
}

// ---------------------------------------------------------------------------
// Checksums & fingerprinting (CRC-32, Adler-32, dual 64-bit FNV-1a + size)
// ---------------------------------------------------------------------------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC32_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function adler32(data: Uint8Array): number {
  let a = 1;
  let b = 0;
  const MOD = 65521;
  for (let i = 0; i < data.length; i++) {
    a = (a + data[i]) % MOD;
    b = (b + a) % MOD;
  }
  return ((b << 16) | a) >>> 0;
}

/**
 * Computes a deterministic 128-bit dual-lane FNV-1a + length hex fingerprint
 * for content-based image deduplication. Zero external crypto dependencies.
 */
export function computeContentFingerprint(bytes: Uint8Array): string {
  let h1 = 0xcbf29ce484222325n;
  let h2 = 0x84222325cbf29ce4n;
  const prime1 = 0x100000001b3n;
  const prime2 = 0x100000001b5n;
  const mask64 = 0xffffffffffffffffn;
  for (let i = 0; i < bytes.length; i++) {
    const v = BigInt(bytes[i]);
    h1 = ((h1 ^ v) * prime1) & mask64;
    h2 = ((h2 ^ (v + BigInt(i & 0xff))) * prime2) & mask64;
  }
  const lenHex = bytes.length.toString(16).padStart(8, '0');
  return `${h1.toString(16).padStart(16, '0')}${h2.toString(16).padStart(16, '0')}-${lenHex}`;
}

// ---------------------------------------------------------------------------
// Low-level byte & string helpers
// ---------------------------------------------------------------------------

function bytesToLatin1(bytes: Uint8Array, start = 0, end = bytes.length): string {
  const CHUNK = 32_768;
  let out = '';
  for (let i = start; i < end; i += CHUNK) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK, end));
    out += String.fromCharCode(...slice);
  }
  return out;
}

function latin1ToBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function utf8ToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) total += chunk.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function writeUint32BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function writeUint16LE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
}

function writeUint32LE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}

export function sanitizeBaseFilename(name: string): string {
  const stripped = name.replace(/\.[^.]+$/, '');
  const cleaned = stripped
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'pdf-images';
}

function sanitizeAssetName(name: string): string {
  return name
    .replace(/^\//, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

// ---------------------------------------------------------------------------
// Minimal PDF lexical tokenizer & dictionary parser
// ---------------------------------------------------------------------------

interface PdfDict {
  kind: 'dict';
  entries: Map<string, PdfValue>;
}

interface PdfRef {
  kind: 'ref';
  objNum: number;
  genNum: number;
}

interface PdfName {
  kind: 'name';
  value: string;
}

interface PdfStr {
  kind: 'string';
  bytes: Uint8Array;
}

type PdfValue =
  | PdfDict
  | PdfRef
  | PdfName
  | PdfStr
  | number
  | boolean
  | null
  | PdfValue[];

function isPdfWhitespace(ch: number): boolean {
  return ch === 0 || ch === 9 || ch === 10 || ch === 12 || ch === 13 || ch === 32;
}

function isPdfDelimiter(ch: number): boolean {
  return (
    ch === 40 || // (
    ch === 41 || // )
    ch === 60 || // <
    ch === 62 || // >
    ch === 91 || // [
    ch === 93 || // ]
    ch === 123 || // {
    ch === 125 || // }
    ch === 47 || // /
    ch === 37 // %
  );
}

class PdfTokenizer {
  private readonly text: string;
  pos: number;
  private readonly end: number;

  constructor(text: string, start = 0, end = text.length) {
    this.text = text;
    this.pos = start;
    this.end = end;
  }

  skipTrivia(): void {
    while (this.pos < this.end) {
      const ch = this.text.charCodeAt(this.pos);
      if (isPdfWhitespace(ch)) {
        this.pos++;
        continue;
      }
      if (ch === 37) {
        // comment until EOL
        while (this.pos < this.end) {
          const c = this.text.charCodeAt(this.pos++);
          if (c === 10 || c === 13) break;
        }
        continue;
      }
      break;
    }
  }

  private readRawToken(): string {
    this.skipTrivia();
    if (this.pos >= this.end) return '';
    const start = this.pos;
    while (this.pos < this.end) {
      const ch = this.text.charCodeAt(this.pos);
      if (isPdfWhitespace(ch) || isPdfDelimiter(ch)) break;
      this.pos++;
    }
    return this.text.slice(start, this.pos);
  }

  private readName(): PdfName {
    // expects current char to be '/'
    this.pos++;
    let out = '';
    while (this.pos < this.end) {
      const ch = this.text.charCodeAt(this.pos);
      if (isPdfWhitespace(ch) || isPdfDelimiter(ch)) break;
      if (ch === 35 && this.pos + 2 < this.end) {
        const hex = this.text.slice(this.pos + 1, this.pos + 3);
        const code = parseInt(hex, 16);
        if (!Number.isNaN(code)) {
          out += String.fromCharCode(code);
          this.pos += 3;
          continue;
        }
      }
      out += this.text[this.pos++];
    }
    return { kind: 'name', value: out };
  }

  private readLiteralString(): PdfStr {
    // expects '('
    this.pos++;
    const out: number[] = [];
    let depth = 1;
    while (this.pos < this.end && depth > 0) {
      const ch = this.text.charCodeAt(this.pos++);
      if (ch === 92 && this.pos < this.end) {
        const next = this.text.charCodeAt(this.pos++);
        if (next === 110) out.push(10); // \n
        else if (next === 114) out.push(13); // \r
        else if (next === 116) out.push(9); // \t
        else if (next === 98) out.push(8); // \b
        else if (next === 102) out.push(12); // \f
        else if (next === 40 || next === 41 || next === 92) out.push(next);
        else if (next === 13) {
          if (this.pos < this.end && this.text.charCodeAt(this.pos) === 10) this.pos++;
        } else if (next === 10) {
          // line continuation
        } else if (next >= 48 && next <= 55) {
          let oct = String.fromCharCode(next);
          for (let k = 0; k < 2 && this.pos < this.end; k++) {
            const d = this.text.charCodeAt(this.pos);
            if (d >= 48 && d <= 55) {
              oct += String.fromCharCode(d);
              this.pos++;
            } else {
              break;
            }
          }
          out.push(parseInt(oct, 8) & 0xff);
        } else {
          out.push(next);
        }
      } else if (ch === 40) {
        depth++;
        out.push(ch);
      } else if (ch === 41) {
        depth--;
        if (depth > 0) out.push(ch);
      } else {
        out.push(ch & 0xff);
      }
    }
    return { kind: 'string', bytes: new Uint8Array(out) };
  }

  private readHexString(): PdfStr {
    // expects '<'
    this.pos++;
    let hex = '';
    while (this.pos < this.end) {
      const ch = this.text.charCodeAt(this.pos++);
      if (ch === 62) break; // '>'
      if (!isPdfWhitespace(ch)) {
        hex += String.fromCharCode(ch);
      }
    }
    if (hex.length % 2 === 1) hex += '0';
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) {
      const v = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
      out[i] = Number.isNaN(v) ? 0 : v;
    }
    return { kind: 'string', bytes: out };
  }

  parseValue(depth = 0): PdfValue | undefined {
    if (depth > 24) return undefined;
    this.skipTrivia();
    if (this.pos >= this.end) return undefined;

    const ch = this.text.charCodeAt(this.pos);
    if (ch === 47) return this.readName();
    if (ch === 40) return this.readLiteralString();
    if (ch === 60) {
      if (this.pos + 1 < this.end && this.text.charCodeAt(this.pos + 1) === 60) {
        return this.parseDict(depth + 1);
      }
      return this.readHexString();
    }
    if (ch === 91) return this.parseArray(depth + 1);
    if (ch === 62 || ch === 93 || ch === 41 || ch === 125) return undefined;

    const tok = this.readRawToken();
    if (!tok) return undefined;
    if (tok === 'true') return true;
    if (tok === 'false') return false;
    if (tok === 'null') return null;

    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(tok)) {
      const num = Number(tok);
      // Look ahead for indirect reference: N G R
      if (Number.isInteger(num) && num >= 0) {
        const saved = this.pos;
        const gTok = this.readRawToken();
        if (/^\d+$/.test(gTok)) {
          const rTok = this.readRawToken();
          if (rTok === 'R') {
            return { kind: 'ref', objNum: num, genNum: Number(gTok) };
          }
        }
        this.pos = saved;
      }
      return num;
    }
    return { kind: 'name', value: tok };
  }

  parseArray(depth = 0): PdfValue[] {
    this.pos++; // skip '['
    const items: PdfValue[] = [];
    while (this.pos < this.end) {
      this.skipTrivia();
      if (this.pos >= this.end) break;
      if (this.text.charCodeAt(this.pos) === 93) {
        this.pos++;
        break;
      }
      const val = this.parseValue(depth + 1);
      if (val === undefined) break;
      items.push(val);
    }
    return items;
  }

  parseDict(depth = 0): PdfDict {
    this.pos += 2; // skip '<<'
    const entries = new Map<string, PdfValue>();
    while (this.pos < this.end) {
      this.skipTrivia();
      if (this.pos >= this.end) break;
      if (
        this.text.charCodeAt(this.pos) === 62 &&
        this.pos + 1 < this.end &&
        this.text.charCodeAt(this.pos + 1) === 62
      ) {
        this.pos += 2;
        break;
      }
      if (this.text.charCodeAt(this.pos) !== 47) {
        this.pos++;
        continue;
      }
      const key = this.readName().value;
      const val = this.parseValue(depth + 1);
      if (val === undefined) break;
      entries.set(key, val);
    }
    return { kind: 'dict', entries };
  }
}

function isDict(v: PdfValue | undefined): v is PdfDict {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && v.kind === 'dict';
}

function isRef(v: PdfValue | undefined): v is PdfRef {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && v.kind === 'ref';
}

function isName(v: PdfValue | undefined): v is PdfName {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && v.kind === 'name';
}

function isStr(v: PdfValue | undefined): v is PdfStr {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && v.kind === 'string';
}

function isNumber(v: PdfValue | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

// ---------------------------------------------------------------------------
// PDF Indirect Object & Stream Scanner
// ---------------------------------------------------------------------------

interface PdfIndirectObject {
  objNum: number;
  genNum: number;
  dict: PdfDict | null;
  value: PdfValue | undefined;
  streamData: Uint8Array | null;
  bodyText: string;
}

function findSequence(bytes: Uint8Array, seq: Uint8Array, fromIndex: number): number {
  const limit = bytes.length - seq.length;
  outer: for (let i = fromIndex; i <= limit; i++) {
    for (let j = 0; j < seq.length; j++) {
      if (bytes[i + j] !== seq[j]) continue outer;
    }
    return i;
  }
  return -1;
}

const ENDSTREAM_BYTES = latin1ToBytes('endstream');
const ENDOBJ_BYTES = latin1ToBytes('endobj');

function trimSingleTrailingEol(bytes: Uint8Array, end: number): number {
  if (end >= 2 && bytes[end - 2] === 13 && bytes[end - 1] === 10) return end - 2;
  if (end >= 1 && (bytes[end - 1] === 10 || bytes[end - 1] === 13)) return end - 1;
  return end;
}

function matchKeywordAt(bytes: Uint8Array, offset: number, kw: string): boolean {
  if (offset + kw.length > bytes.length) return false;
  for (let i = 0; i < kw.length; i++) {
    if (bytes[offset + i] !== kw.charCodeAt(i)) return false;
  }
  return true;
}

function scanPdfObjects(bytes: Uint8Array): Map<number, PdfIndirectObject> {
  const objects = new Map<number, PdfIndirectObject>();
  const len = bytes.length;
  let pos = 0;

  // Quick check: scan for "N G obj" at line/whitespace boundaries
  while (pos < len) {
    // Advance to a digit
    const ch = bytes[pos];
    if (ch < 48 || ch > 57) {
      pos++;
      continue;
    }
    // Check preceding char is boundary
    if (pos > 0) {
      const prev = bytes[pos - 1];
      if (!isPdfWhitespace(prev) && !isPdfDelimiter(prev)) {
        pos++;
        continue;
      }
    }

    const numStart = pos;
    let p = pos;
    while (p < len && bytes[p] >= 48 && bytes[p] <= 57) p++;
    if (p === numStart || p - numStart > 10) {
      pos = p + 1;
      continue;
    }
    const objNum = Number(bytesToLatin1(bytes, numStart, p));

    // whitespace
    const ws1 = p;
    while (p < len && (bytes[p] === 32 || bytes[p] === 9)) p++;
    if (p === ws1) {
      pos = p;
      continue;
    }

    // generation number
    const genStart = p;
    while (p < len && bytes[p] >= 48 && bytes[p] <= 57) p++;
    if (p === genStart || p - genStart > 6) {
      pos = p;
      continue;
    }
    const genNum = Number(bytesToLatin1(bytes, genStart, p));

    // whitespace
    const ws2 = p;
    while (p < len && (bytes[p] === 32 || bytes[p] === 9)) p++;
    if (p === ws2) {
      pos = p;
      continue;
    }

    // "obj" keyword followed by whitespace/delimiter
    if (!matchKeywordAt(bytes, p, 'obj')) {
      pos = p;
      continue;
    }
    const afterObj = p + 3;
    if (
      afterObj < len &&
      !isPdfWhitespace(bytes[afterObj]) &&
      !isPdfDelimiter(bytes[afterObj])
    ) {
      pos = afterObj;
      continue;
    }

    // Parse object header value (dict or scalar) without decoding huge binary streams
    const probeEnd = Math.min(len, afterObj + 65_536);
    const headerText = bytesToLatin1(bytes, afterObj, probeEnd);
    const tok = new PdfTokenizer(headerText, 0, headerText.length);
    const parsedValue = tok.parseValue();
    const dict = isDict(parsedValue) ? parsedValue : null;

    // Check if immediately followed by "stream" keyword
    tok.skipTrivia();
    const kwAbs = afterObj + tok.pos;
    if (dict && matchKeywordAt(bytes, kwAbs, 'stream')) {
      let dataStart = kwAbs + 6;
      // Per PDF 1.7 §7.3.8.1: stream keyword MUST be followed by \r\n or \n (rarely \r).
      if (dataStart + 1 < len && bytes[dataStart] === 13 && bytes[dataStart + 1] === 10) {
        dataStart += 2;
      } else if (dataStart < len && bytes[dataStart] === 10) {
        dataStart += 1;
      } else if (dataStart < len && bytes[dataStart] === 13) {
        dataStart += 1;
      }

      let dataEnd = -1;
      let nextPos = dataStart;

      // Trust declared integer /Length if it aligns cleanly with endstream
      const lenVal = dict.entries.get('Length');
      if (isNumber(lenVal) && Number.isInteger(lenVal) && lenVal >= 0 && dataStart + lenVal <= len) {
        const candidateEnd = dataStart + lenVal;
        let check = candidateEnd;
        while (check < len && (bytes[check] === 13 || bytes[check] === 10 || bytes[check] === 32 || bytes[check] === 9)) {
          check++;
        }
        if (matchKeywordAt(bytes, check, 'endstream')) {
          dataEnd = candidateEnd;
          nextPos = check + ENDSTREAM_BYTES.length;
        }
      }

      // Fallback scan for endstream
      if (dataEnd < 0) {
        const found = findSequence(bytes, ENDSTREAM_BYTES, dataStart);
        if (found >= 0) {
          dataEnd = trimSingleTrailingEol(bytes, found);
          nextPos = found + ENDSTREAM_BYTES.length;
        } else {
          dataEnd = len;
          nextPos = len;
        }
      }

      const streamData = bytes.subarray(dataStart, Math.max(dataStart, dataEnd));
      objects.set(objNum, {
        objNum,
        genNum,
        dict,
        value: parsedValue,
        streamData,
        bodyText: headerText.slice(0, tok.pos),
      });

      const endObjIdx = findSequence(bytes, ENDOBJ_BYTES, nextPos);
      pos = endObjIdx >= 0 ? endObjIdx + ENDOBJ_BYTES.length : nextPos;
      continue;
    }

    // Non-stream object
    const endObjIdx = findSequence(bytes, ENDOBJ_BYTES, afterObj);
    const bodyEnd = endObjIdx >= 0 ? endObjIdx : Math.min(len, afterObj + 16_384);
    const bodyText = bytesToLatin1(bytes, afterObj, Math.min(bodyEnd, afterObj + 65_536));
    objects.set(objNum, {
      objNum,
      genNum,
      dict,
      value: parsedValue,
      streamData: null,
      bodyText,
    });
    pos = endObjIdx >= 0 ? endObjIdx + ENDOBJ_BYTES.length : bodyEnd;
  }

  return objects;
}

function resolveDict(objects: Map<number, PdfIndirectObject>, v: PdfValue | undefined): PdfDict | null {
  if (isDict(v)) return v;
  if (isRef(v)) {
    const obj = objects.get(v.objNum);
    return obj?.dict ?? null;
  }
  return null;
}

function resolveValue(objects: Map<number, PdfIndirectObject>, v: PdfValue | undefined): PdfValue | undefined {
  if (isRef(v)) {
    return objects.get(v.objNum)?.value;
  }
  return v;
}

function resolveNumber(objects: Map<number, PdfIndirectObject>, v: PdfValue | undefined): number | null {
  const resolved = resolveValue(objects, v);
  return isNumber(resolved) ? resolved : null;
}

// ---------------------------------------------------------------------------
// Page Tree & XObject Resource Mapping
// ---------------------------------------------------------------------------

interface PageXObjectMap {
  pageCount: number;
  imagePages: Map<number, Set<number>>;
  imageNames: Map<number, string>;
}

function collectOrderedPageObjectNums(objects: Map<number, PdfIndirectObject>): number[] {
  // Try walking /Pages root tree first to preserve true page order
  const visited = new Set<number>();
  const ordered: number[] = [];

  const walk = (nodeNum: number): void => {
    if (visited.has(nodeNum)) return;
    visited.add(nodeNum);
    const obj = objects.get(nodeNum);
    const dict = obj?.dict;
    if (!dict) return;
    const typeVal = dict.entries.get('Type');
    const typeName = isName(typeVal) ? typeVal.value : '';
    if (typeName === 'Page') {
      ordered.push(nodeNum);
      return;
    }
    const kidsVal = resolveValue(objects, dict.entries.get('Kids'));
    if (Array.isArray(kidsVal)) {
      for (const kid of kidsVal) {
        if (isRef(kid)) walk(kid.objNum);
      }
    }
  };

  for (const obj of objects.values()) {
    const dict = obj.dict;
    if (!dict) continue;
    const t = dict.entries.get('Type');
    if (isName(t) && t.value === 'Catalog') {
      const pagesRef = dict.entries.get('Pages');
      if (isRef(pagesRef)) {
        walk(pagesRef.objNum);
      }
    }
  }

  // Fallback: collect all /Type /Page objects sorted by objNum
  if (ordered.length === 0) {
    const fallback: number[] = [];
    for (const obj of objects.values()) {
      const t = obj.dict?.entries.get('Type');
      if (isName(t) && t.value === 'Page') {
        fallback.push(obj.objNum);
      }
    }
    fallback.sort((a, b) => a - b);
    return fallback;
  }

  return ordered;
}

function buildPageXObjectMap(objects: Map<number, PdfIndirectObject>): PageXObjectMap {
  const orderedPages = collectOrderedPageObjectNums(objects);
  const imagePages = new Map<number, Set<number>>();
  const imageNames = new Map<number, string>();

  const recordRef = (objNum: number, name: string, pageNum: number, visitedForms: Set<number>): void => {
    const target = objects.get(objNum);
    if (!target?.dict) return;
    const subtype = target.dict.entries.get('Subtype');
    const subtypeName = isName(subtype) ? subtype.value : '';
    if (subtypeName === 'Image') {
      let set = imagePages.get(objNum);
      if (!set) {
        set = new Set<number>();
        imagePages.set(objNum, set);
      }
      set.add(pageNum);
      if (!imageNames.has(objNum) && name) {
        imageNames.set(objNum, name);
      }
    } else if (subtypeName === 'Form' && !visitedForms.has(objNum)) {
      visitedForms.add(objNum);
      const resDict = resolveDict(objects, target.dict.entries.get('Resources'));
      const xobjDict = resolveDict(objects, resDict?.entries.get('XObject'));
      if (xobjDict) {
        for (const [k, v] of xobjDict.entries.entries()) {
          if (isRef(v)) recordRef(v.objNum, k, pageNum, visitedForms);
        }
      }
    }
  };

  for (let i = 0; i < orderedPages.length; i++) {
    const pageNum = i + 1;
    const pageObj = objects.get(orderedPages[i]);
    const resDict = resolveDict(objects, pageObj?.dict?.entries.get('Resources'));
    const xobjDict = resolveDict(objects, resDict?.entries.get('XObject'));
    if (!xobjDict) continue;
    const visitedForms = new Set<number>();
    for (const [name, refVal] of xobjDict.entries.entries()) {
      if (isRef(refVal)) {
        recordRef(refVal.objNum, name, pageNum, visitedForms);
      }
    }
  }

  return {
    pageCount: orderedPages.length,
    imagePages,
    imageNames,
  };
}

// ---------------------------------------------------------------------------
// Color space & filter metadata parsing
// ---------------------------------------------------------------------------

function normalizeColorSpaceName(raw: string): ColorSpaceKind {
  switch (raw) {
    case 'DeviceRGB':
    case 'RGB':
      return 'DeviceRGB';
    case 'DeviceGray':
    case 'G':
      return 'DeviceGray';
    case 'DeviceCMYK':
    case 'CMYK':
      return 'DeviceCMYK';
    case 'Indexed':
    case 'I':
      return 'Indexed';
    case 'ICCBased':
      return 'ICCBased';
    case 'CalRGB':
      return 'CalRGB';
    case 'CalGray':
      return 'CalGray';
    case 'Lab':
      return 'Lab';
    case 'Separation':
      return 'Separation';
    case 'DeviceN':
      return 'DeviceN';
    case 'Pattern':
      return 'Pattern';
    default:
      return 'Unknown';
  }
}

function normalizeFilterName(raw: string): string {
  switch (raw) {
    case 'Fl':
      return 'FlateDecode';
    case 'DCT':
      return 'DCTDecode';
    case 'AHx':
      return 'ASCIIHexDecode';
    case 'A85':
      return 'ASCII85Decode';
    case 'LZW':
      return 'LZWDecode';
    case 'CCF':
      return 'CCITTFaxDecode';
    case 'RL':
      return 'RunLengthDecode';
    default:
      return raw;
  }
}

export function parseImageXObjectDict(
  objNum: number,
  genNum: number,
  dict: PdfDict,
  objects: Map<number, PdfIndirectObject>,
  fallbackName = '',
): PdfImageDictInfo | null {
  const subtype = dict.entries.get('Subtype');
  if (!isName(subtype) || subtype.value !== 'Image') return null;

  const width = resolveNumber(objects, dict.entries.get('Width')) ?? 0;
  const height = resolveNumber(objects, dict.entries.get('Height')) ?? 0;
  const imageMaskVal = dict.entries.get('ImageMask');
  const isImageMask = imageMaskVal === true;
  const bpc = resolveNumber(objects, dict.entries.get('BitsPerComponent')) ?? (isImageMask ? 1 : 8);

  const nameVal = dict.entries.get('Name');
  const name = isName(nameVal) ? nameVal.value : fallbackName || `Im${objNum}`;

  // Filters
  const filters: string[] = [];
  const filterVal = resolveValue(objects, dict.entries.get('Filter'));
  if (isName(filterVal)) {
    filters.push(normalizeFilterName(filterVal.value));
  } else if (Array.isArray(filterVal)) {
    for (const item of filterVal) {
      if (isName(item)) filters.push(normalizeFilterName(item.value));
    }
  }

  // DecodeParms (single dict or array aligned with filters)
  let predictor = 1;
  let decodeParmsColors: number | null = null;
  let decodeParmsBpc: number | null = null;
  let decodeParmsColumns: number | null = null;
  const parmsVal = resolveValue(objects, dict.entries.get('DecodeParms'));
  const parmsDict = Array.isArray(parmsVal)
    ? resolveDict(objects, parmsVal.find((p) => resolveDict(objects, p) !== null))
    : resolveDict(objects, parmsVal);
  if (parmsDict) {
    const pred = resolveNumber(objects, parmsDict.entries.get('Predictor'));
    if (pred !== null) predictor = pred;
    decodeParmsColors = resolveNumber(objects, parmsDict.entries.get('Colors'));
    decodeParmsBpc = resolveNumber(objects, parmsDict.entries.get('BitsPerComponent'));
    decodeParmsColumns = resolveNumber(objects, parmsDict.entries.get('Columns'));
  }

  // ColorSpace
  let colorSpace: ColorSpaceKind = isImageMask ? 'DeviceGray' : 'Unknown';
  let colorSpaceDetail = isImageMask ? 'ImageMask (1-bit)' : 'Unknown';
  let iccComponents: number | null = null;
  let indexedBase: ColorSpaceKind | null = null;
  let indexedHival = 0;
  let indexedPaletteRef: number | null = null;
  let indexedPaletteInline: Uint8Array | null = null;

  const csVal = resolveValue(objects, dict.entries.get('ColorSpace'));
  if (isName(csVal)) {
    colorSpace = normalizeColorSpaceName(csVal.value);
    colorSpaceDetail = colorSpace;
  } else if (Array.isArray(csVal) && csVal.length > 0 && isName(csVal[0])) {
    colorSpace = normalizeColorSpaceName(csVal[0].value);
    colorSpaceDetail = colorSpace;
    if (colorSpace === 'ICCBased' && csVal[1]) {
      const profileDict = resolveDict(objects, csVal[1]);
      const n = resolveNumber(objects, profileDict?.entries.get('N'));
      if (n !== null && (n === 1 || n === 3 || n === 4)) {
        iccComponents = n;
        colorSpaceDetail = `ICCBased (${n === 1 ? 'Gray' : n === 3 ? 'RGB' : 'CMYK'})`;
      }
    } else if (colorSpace === 'Indexed' && csVal.length >= 4) {
      const baseVal = resolveValue(objects, csVal[1]);
      if (isName(baseVal)) {
        indexedBase = normalizeColorSpaceName(baseVal.value);
      } else if (Array.isArray(baseVal) && isName(baseVal[0])) {
        const bKind = normalizeColorSpaceName(baseVal[0].value);
        indexedBase = bKind;
        if (bKind === 'ICCBased' && baseVal[1]) {
          const pDict = resolveDict(objects, baseVal[1]);
          const n = resolveNumber(objects, pDict?.entries.get('N'));
          if (n === 1) indexedBase = 'DeviceGray';
          else if (n === 3) indexedBase = 'DeviceRGB';
          else if (n === 4) indexedBase = 'DeviceCMYK';
        }
      }
      indexedHival = Math.max(0, Math.min(255, resolveNumber(objects, csVal[2]) ?? 255));
      if (isStr(csVal[3])) {
        indexedPaletteInline = csVal[3].bytes;
      } else if (isRef(csVal[3])) {
        indexedPaletteRef = csVal[3].objNum;
      }
      colorSpaceDetail = `Indexed (${indexedHival + 1} colors, ${indexedBase ?? 'RGB'})`;
    }
  }

  // SMask
  const smaskVal = dict.entries.get('SMask');
  const smaskObjNum = isRef(smaskVal) ? smaskVal.objNum : null;

  // Decode array
  let decode: number[] | null = null;
  const decodeVal = resolveValue(objects, dict.entries.get('Decode'));
  if (Array.isArray(decodeVal) && decodeVal.every((x) => isNumber(x))) {
    decode = decodeVal as number[];
  }

  // Length
  const lengthRaw = dict.entries.get('Length');
  const declaredLength = isNumber(lengthRaw) ? lengthRaw : null;
  const lengthRef = isRef(lengthRaw) ? lengthRaw.objNum : null;

  return {
    objNum,
    genNum,
    name,
    width,
    height,
    bitsPerComponent: bpc,
    colorSpace,
    colorSpaceDetail,
    iccComponents,
    indexedBase,
    indexedHival,
    indexedPaletteRef,
    indexedPaletteInline,
    filters,
    predictor,
    decodeParmsColors,
    decodeParmsBpc,
    decodeParmsColumns,
    smaskObjNum,
    decode,
    isImageMask,
    declaredLength,
    lengthRef,
  };
}

// ---------------------------------------------------------------------------
// Pre-decode helpers (ASCIIHexDecode, Predictor reversal, CMYK->RGB)
// ---------------------------------------------------------------------------

function decodeAsciiHex(input: Uint8Array): Uint8Array {
  let hex = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === 62) break; // '>' EOD
    if (isPdfWhitespace(ch)) continue;
    hex += String.fromCharCode(ch);
  }
  if (hex.length % 2 === 1) hex += '0';
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

export function reversePredictor(
  raw: Uint8Array,
  predictor: number,
  columns: number,
  colors: number,
  bitsPerComponent: number,
): Uint8Array {
  if (predictor <= 1) return raw;

  const bytesPerPixel = Math.max(1, Math.ceil((colors * bitsPerComponent) / 8));
  const rowBytes = Math.ceil((columns * colors * bitsPerComponent) / 8);

  if (predictor === 2) {
    // TIFF Predictor 2: horizontal differencing
    const out = new Uint8Array(raw);
    const rows = Math.floor(out.length / rowBytes);
    for (let r = 0; r < rows; r++) {
      const rowOffset = r * rowBytes;
      for (let i = bytesPerPixel; i < rowBytes; i++) {
        out[rowOffset + i] = (out[rowOffset + i] + out[rowOffset + i - bytesPerPixel]) & 0xff;
      }
    }
    return out;
  }

  if (predictor >= 10) {
    // PNG predictors: each row has 1 filter type byte + rowBytes payload
    const stride = rowBytes + 1;
    const rows = Math.floor(raw.length / stride);
    const out = new Uint8Array(rows * rowBytes);

    for (let r = 0; r < rows; r++) {
      const srcRow = r * stride;
      const dstRow = r * rowBytes;
      const filterType = raw[srcRow];

      for (let i = 0; i < rowBytes; i++) {
        const val = raw[srcRow + 1 + i];
        const left = i >= bytesPerPixel ? out[dstRow + i - bytesPerPixel] : 0;
        const up = r > 0 ? out[dstRow - rowBytes + i] : 0;
        const upLeft = r > 0 && i >= bytesPerPixel ? out[dstRow - rowBytes + i - bytesPerPixel] : 0;

        let decoded: number;
        switch (filterType) {
          case 0: // None
            decoded = val;
            break;
          case 1: // Sub
            decoded = (val + left) & 0xff;
            break;
          case 2: // Up
            decoded = (val + up) & 0xff;
            break;
          case 3: // Average
            decoded = (val + ((left + up) >> 1)) & 0xff;
            break;
          case 4: // Paeth
            decoded = (val + paethPredictor(left, up, upLeft)) & 0xff;
            break;
          default:
            decoded = val;
        }
        out[dstRow + i] = decoded;
      }
    }
    return out;
  }

  return raw;
}

export function cmykToRgbPixel(c: number, m: number, y: number, k: number): [number, number, number] {
  const cn = c / 255;
  const mn = m / 255;
  const yn = y / 255;
  const kn = k / 255;
  const r = Math.round(255 * (1 - cn) * (1 - kn));
  const g = Math.round(255 * (1 - mn) * (1 - kn));
  const b = Math.round(255 * (1 - yn) * (1 - kn));
  return [
    Math.max(0, Math.min(255, r)),
    Math.max(0, Math.min(255, g)),
    Math.max(0, Math.min(255, b)),
  ];
}

function unpackSamples(
  data: Uint8Array,
  width: number,
  height: number,
  components: number,
  bpc: number,
): Uint8Array {
  if (bpc === 8) return data;
  const out = new Uint8Array(width * height * components);
  const maxSample = (1 << bpc) - 1;

  if (bpc === 16) {
    const count = Math.min(out.length, Math.floor(data.length / 2));
    for (let i = 0; i < count; i++) {
      out[i] = data[i * 2]; // top 8 bits of 16-bit big-endian sample
    }
    return out;
  }

  // Sub-byte packed rows (1, 2, or 4 bpc); rows are byte-aligned per PDF spec
  const rowBits = width * components * bpc;
  const rowBytes = Math.ceil(rowBits / 8);
  let dst = 0;
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowBytes;
    let bitPos = 0;
    for (let x = 0; x < width * components; x++) {
      const byteIdx = rowStart + (bitPos >> 3);
      if (byteIdx >= data.length) {
        out[dst++] = 0;
      } else {
        const shift = 8 - bpc - (bitPos & 7);
        const rawSample = (data[byteIdx] >> shift) & maxSample;
        out[dst++] = Math.round((rawSample * 255) / maxSample);
      }
      bitPos += bpc;
    }
  }
  return out;
}

function unpackIndexValues(
  data: Uint8Array,
  width: number,
  height: number,
  bpc: number,
): Uint8Array {
  if (bpc === 8) return data;
  const out = new Uint8Array(width * height);
  const mask = (1 << bpc) - 1;
  const rowBytes = Math.ceil((width * bpc) / 8);
  let dst = 0;
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowBytes;
    let bitPos = 0;
    for (let x = 0; x < width; x++) {
      const byteIdx = rowStart + (bitPos >> 3);
      if (byteIdx >= data.length) {
        out[dst++] = 0;
      } else {
        const shift = 8 - bpc - (bitPos & 7);
        out[dst++] = (data[byteIdx] >> shift) & mask;
      }
      bitPos += bpc;
    }
  }
  return out;
}

function applyDecodeInversion(
  samples: Uint8Array,
  components: number,
  decode: number[] | null,
): void {
  if (!decode || decode.length < components * 2) return;
  let needsInversion = false;
  for (let c = 0; c < components; c++) {
    if (decode[c * 2] > decode[c * 2 + 1]) {
      needsInversion = true;
      break;
    }
  }
  if (!needsInversion) return;
  for (let i = 0; i < samples.length; i++) {
    const c = i % components;
    if (decode[c * 2] > decode[c * 2 + 1]) {
      samples[i] = 255 - samples[i];
    }
  }
}

// ---------------------------------------------------------------------------
// Pure-TS zlib stored framing & lossless PNG encoder
// ---------------------------------------------------------------------------

export function wrapZlibStored(raw: Uint8Array): Uint8Array {
  const MAX_BLOCK = 65_535;
  const numBlocks = Math.max(1, Math.ceil(raw.length / MAX_BLOCK));
  const outLen = 2 + numBlocks * 5 + raw.length + 4;
  const out = new Uint8Array(outLen);
  let pos = 0;

  // Zlib header (CMF=0x78, FLG=0x01: deflate, 32K window, no dict, valid check bits)
  out[pos++] = 0x78;
  out[pos++] = 0x01;

  let offset = 0;
  for (let b = 0; b < numBlocks; b++) {
    const chunkLen = Math.min(MAX_BLOCK, raw.length - offset);
    const isFinal = b === numBlocks - 1 ? 1 : 0;
    out[pos++] = isFinal; // BFINAL | BTYPE=00 (stored)
    out[pos++] = chunkLen & 0xff;
    out[pos++] = (chunkLen >>> 8) & 0xff;
    const nlen = (~chunkLen) & 0xffff;
    out[pos++] = nlen & 0xff;
    out[pos++] = (nlen >>> 8) & 0xff;
    if (chunkLen > 0) {
      out.set(raw.subarray(offset, offset + chunkLen), pos);
      pos += chunkLen;
      offset += chunkLen;
    }
  }

  writeUint32BE(out, pos, adler32(raw));
  return out;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(4 + 4 + data.length + 4);
  writeUint32BE(chunk, 0, data.length);
  for (let i = 0; i < 4; i++) {
    chunk[4 + i] = type.charCodeAt(i);
  }
  chunk.set(data, 8);
  const crcInput = chunk.subarray(4, 8 + data.length);
  writeUint32BE(chunk, 8 + data.length, crc32(crcInput));
  return chunk;
}

/**
 * Encodes 8-bit raw pixel bytes into a valid lossless PNG file.
 * colorType: 0 = Grayscale, 2 = RGB, 4 = Grayscale+Alpha, 6 = RGBA.
 */
export async function encodePng(
  width: number,
  height: number,
  colorType: 0 | 2 | 4 | 6,
  pixels: Uint8Array,
  deflate?: DeflateFn,
): Promise<Uint8Array> {
  const channels = colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 4 ? 2 : 4;
  const rowBytes = width * channels;
  const scanlines = new Uint8Array((rowBytes + 1) * height);

  for (let y = 0; y < height; y++) {
    const dst = y * (rowBytes + 1);
    const src = y * rowBytes;
    scanlines[dst] = 0; // PNG filter: None
    if (src + rowBytes <= pixels.length) {
      scanlines.set(pixels.subarray(src, src + rowBytes), dst + 1);
    } else if (src < pixels.length) {
      scanlines.set(pixels.subarray(src, pixels.length), dst + 1);
    }
  }

  let idatData: Uint8Array;
  if (deflate) {
    try {
      idatData = await deflate(scanlines);
    } catch {
      idatData = wrapZlibStored(scanlines);
    }
  } else {
    idatData = wrapZlibStored(scanlines);
  }

  const signature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = new Uint8Array(13);
  writeUint32BE(ihdr, 0, width);
  writeUint32BE(ihdr, 4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = colorType;
  ihdr[10] = 0; // compression method: deflate
  ihdr[11] = 0; // filter method
  ihdr[12] = 0; // interlace: none

  return concatBytes([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idatData),
    makePngChunk('IEND', new Uint8Array(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Stream decoding & SMask alpha merge
// ---------------------------------------------------------------------------

function resolveEffectiveComponents(info: PdfImageDictInfo): number {
  if (info.isImageMask) return 1;
  switch (info.colorSpace) {
    case 'DeviceGray':
    case 'CalGray':
    case 'Indexed':
      return 1;
    case 'DeviceRGB':
    case 'CalRGB':
    case 'Lab':
      return 3;
    case 'DeviceCMYK':
      return 4;
    case 'ICCBased':
      return info.iccComponents ?? 3;
    default:
      return 3;
  }
}

async function decodeFlateStream(
  rawBytes: Uint8Array,
  info: PdfImageDictInfo,
  inflate: InflateFn,
): Promise<Uint8Array> {
  const inflated = await inflate(rawBytes);
  const colors = info.decodeParmsColors ?? resolveEffectiveComponents(info);
  const bpc = info.decodeParmsBpc ?? info.bitsPerComponent;
  const columns = info.decodeParmsColumns ?? info.width;
  return reversePredictor(inflated, info.predictor, columns, colors, bpc);
}

async function decodeSmaskAlpha(
  smaskObjNum: number,
  targetWidth: number,
  targetHeight: number,
  objects: Map<number, PdfIndirectObject>,
  inflate?: InflateFn,
): Promise<Uint8Array | null> {
  const smaskObj = objects.get(smaskObjNum);
  if (!smaskObj?.dict || !smaskObj.streamData) return null;
  const sInfo = parseImageXObjectDict(smaskObj.objNum, smaskObj.genNum, smaskObj.dict, objects);
  if (!sInfo || sInfo.width <= 0 || sInfo.height <= 0) return null;
  if (sInfo.width * sInfo.height > MAX_DECODED_PIXEL_BYTES) return null;

  let raw = smaskObj.streamData;
  const filters = [...sInfo.filters];
  if (filters[0] === 'ASCIIHexDecode') {
    raw = decodeAsciiHex(raw);
    filters.shift();
  }
  let pixels: Uint8Array;
  if (filters.length === 0) {
    pixels = raw;
  } else if (filters.length === 1 && filters[0] === 'FlateDecode' && inflate) {
    pixels = await decodeFlateStream(raw, sInfo, inflate);
  } else {
    return null;
  }

  const alphaSamples = unpackSamples(pixels, sInfo.width, sInfo.height, 1, sInfo.bitsPerComponent);
  applyDecodeInversion(alphaSamples, 1, sInfo.decode);

  if (sInfo.width === targetWidth && sInfo.height === targetHeight) {
    return alphaSamples.subarray(0, targetWidth * targetHeight);
  }

  // Nearest-neighbor resample when SMask resolution differs from parent image
  const resampled = new Uint8Array(targetWidth * targetHeight);
  for (let y = 0; y < targetHeight; y++) {
    const sy = Math.min(sInfo.height - 1, Math.floor((y * sInfo.height) / targetHeight));
    for (let x = 0; x < targetWidth; x++) {
      const sx = Math.min(sInfo.width - 1, Math.floor((x * sInfo.width) / targetWidth));
      resampled[y * targetWidth + x] = alphaSamples[sy * sInfo.width + sx] ?? 255;
    }
  }
  return resampled;
}

async function resolveIndexedPalette(
  info: PdfImageDictInfo,
  objects: Map<number, PdfIndirectObject>,
  inflate?: InflateFn,
): Promise<Uint8Array | null> {
  if (info.indexedPaletteInline) return info.indexedPaletteInline;
  if (info.indexedPaletteRef === null) return null;
  const palObj = objects.get(info.indexedPaletteRef);
  if (!palObj) return null;
  if (palObj.streamData && palObj.dict) {
    const fVal = resolveValue(objects, palObj.dict.entries.get('Filter'));
    const fName = isName(fVal) ? normalizeFilterName(fVal.value) : '';
    if (fName === 'FlateDecode' && inflate) {
      return await inflate(palObj.streamData);
    }
    if (!fName) return palObj.streamData;
  }
  if (isStr(palObj.value)) return palObj.value.bytes;
  return null;
}

function buildUnsupportedReason(filters: string[]): string {
  if (filters.length === 0) return 'Unsupported raw pixel format';
  return `Unsupported filter: ${filters.join(' -> ')}`;
}

// ---------------------------------------------------------------------------
// Main PDF image extraction entry point
// ---------------------------------------------------------------------------

export async function extractImagesFromPdf(
  pdfBytes: Uint8Array,
  options: ExtractOptions = {},
): Promise<PdfImageExtractionResult> {
  const filename = options.filename?.trim() || 'document.pdf';

  if (pdfBytes.length === 0) {
    throw new PdfImageExtractError('empty', 'PDF file is empty.');
  }
  if (pdfBytes.length > MAX_PDF_SIZE_BYTES) {
    throw new PdfImageExtractError('tooLarge', 'PDF exceeds the 100 MB local processing limit.');
  }

  // Validate %PDF- header within first 1024 bytes
  const headerProbe = bytesToLatin1(pdfBytes, 0, Math.min(1024, pdfBytes.length));
  if (!headerProbe.includes('%PDF-')) {
    throw new PdfImageExtractError('notPdf', 'File does not start with a valid %PDF- header.');
  }

  const objects = scanPdfObjects(pdfBytes);
  if (objects.size === 0) {
    throw new PdfImageExtractError('corrupt', 'No PDF indirect objects could be parsed.');
  }

  // Detect PDF encryption dictionary (check Trailer / Encrypt ref)
  const tailProbe = bytesToLatin1(
    pdfBytes,
    Math.max(0, pdfBytes.length - Math.min(65_536, pdfBytes.length)),
    pdfBytes.length,
  );
  if (/\/Encrypt\s+\d+\s+\d+\s+R/.test(tailProbe)) {
    throw new PdfImageExtractError('encrypted', 'PDF is encrypted or password-protected.');
  }
  for (const obj of objects.values()) {
    const t = obj.dict?.entries.get('Type');
    if (isName(t) && t.value === 'XRef' && obj.dict?.entries.has('Encrypt')) {
      throw new PdfImageExtractError('encrypted', 'PDF is encrypted or password-protected.');
    }
    if (obj.dict?.entries.has('Filter') && obj.dict?.entries.has('O') && obj.dict?.entries.has('U')) {
      throw new PdfImageExtractError('encrypted', 'PDF is encrypted or password-protected.');
    }
  }

  const pageMap = buildPageXObjectMap(objects);
  const rawAssets: ExtractedImageAsset[] = [];
  const baseName = sanitizeBaseFilename(filename);

  // Collect image XObjects ordered by first page appearance, then objNum
  const imageObjs: PdfIndirectObject[] = [];
  for (const obj of objects.values()) {
    if (!obj.dict || !obj.streamData) continue;
    const subtype = obj.dict.entries.get('Subtype');
    if (isName(subtype) && subtype.value === 'Image') {
      imageObjs.push(obj);
    }
  }

  imageObjs.sort((a, b) => {
    const pa = pageMap.imagePages.get(a.objNum);
    const pb = pageMap.imagePages.get(b.objNum);
    const minA = pa && pa.size > 0 ? Math.min(...pa) : Number.MAX_SAFE_INTEGER;
    const minB = pb && pb.size > 0 ? Math.min(...pb) : Number.MAX_SAFE_INTEGER;
    return minA - minB || a.objNum - b.objNum;
  });

  // Skip objects that are ONLY referenced as SMask by another image XObject
  const referencedSmasks = new Set<number>();
  for (const obj of imageObjs) {
    const sm = obj.dict?.entries.get('SMask');
    if (isRef(sm)) referencedSmasks.add(sm.objNum);
  }

  let seq = 0;
  for (const obj of imageObjs) {
    if (referencedSmasks.has(obj.objNum) && !pageMap.imagePages.has(obj.objNum)) {
      continue;
    }
    const dict = obj.dict;
    const stream = obj.streamData;
    if (!dict || !stream) continue;

    const fallbackName = pageMap.imageNames.get(obj.objNum) ?? '';
    const info = parseImageXObjectDict(obj.objNum, obj.genNum, dict, objects, fallbackName);
    if (!info) continue;

    seq++;
    const pages = Array.from(pageMap.imagePages.get(obj.objNum) ?? new Set<number>()).sort(
      (a, b) => a - b,
    );
    const safeName = sanitizeAssetName(info.name) || `img-${info.objNum}`;
    const paddedIdx = String(seq).padStart(3, '0');

    // Fingerprint based on raw embedded stream + core geometry metadata
    const fingerprint = computeContentFingerprint(stream);
    const fingerprintShort = fingerprint.slice(0, 12);

    // Apply ASCIIHex pre-filter if chained
    let workBytes = stream;
    const filters = [...info.filters];
    let preFilterError: string | null = null;
    if (filters[0] === 'ASCIIHexDecode') {
      try {
        workBytes = decodeAsciiHex(workBytes);
        filters.shift();
      } catch (err) {
        preFilterError = err instanceof Error ? err.message : 'ASCIIHex decode failed';
      }
    }

    const baseRecord: ExtractedImageAsset = {
      id: `obj-${obj.objNum}-${obj.genNum}`,
      index: seq,
      objNum: obj.objNum,
      genNum: obj.genNum,
      name: info.name,
      filename: `${baseName}-${paddedIdx}-${safeName}.bin`,
      format: 'unsupported',
      extension: 'bin',
      mimeType: 'application/octet-stream',
      extractionMode: 'unsupported',
      status: 'unsupported',
      unsupportedReason: null,
      errorDetail: null,
      width: info.width,
      height: info.height,
      bitsPerComponent: info.bitsPerComponent,
      colorSpace: info.colorSpace,
      colorSpaceDetail: info.colorSpaceDetail,
      filters: info.filters,
      predictor: info.predictor,
      hasAlpha: false,
      smaskObjNum: info.smaskObjNum,
      isImageMask: info.isImageMask,
      rawByteSize: stream.length,
      outputByteSize: 0,
      bytes: new Uint8Array(0),
      fingerprint,
      fingerprintShort,
      pages,
      occurrenceCount: Math.max(1, pages.length),
      isDuplicate: false,
      duplicateOfId: null,
      duplicateGroupCount: 1,
      duplicateGroupPages: [...pages],
    };

    if (preFilterError) {
      rawAssets.push({ ...baseRecord, status: 'error', errorDetail: preFilterError });
      continue;
    }

    // Bounds guard
    if (
      info.width <= 0 ||
      info.height <= 0 ||
      info.width > MAX_IMAGE_DIMENSION ||
      info.height > MAX_IMAGE_DIMENSION
    ) {
      rawAssets.push({
        ...baseRecord,
        status: 'error',
        errorDetail: `Invalid image dimensions (${info.width}×${info.height}).`,
      });
      continue;
    }

    // Case 1: Lossless direct JPEG (/DCTDecode)
    if (filters.length === 1 && filters[0] === 'DCTDecode') {
      const outBytes = new Uint8Array(workBytes);
      rawAssets.push({
        ...baseRecord,
        filename: `${baseName}-${paddedIdx}-${safeName}.jpg`,
        format: 'jpeg',
        extension: 'jpg',
        mimeType: 'image/jpeg',
        extractionMode: 'lossless-stream',
        status: 'extracted',
        bytes: outBytes,
        outputByteSize: outBytes.length,
      });
      continue;
    }

    // Case 2: FlateDecode wrapping a DCTDecode JPEG
    if (filters.length === 2 && filters[0] === 'FlateDecode' && filters[1] === 'DCTDecode') {
      if (!options.inflate) {
        rawAssets.push({
          ...baseRecord,
          unsupportedReason: 'FlateDecode inflater unavailable',
        });
        continue;
      }
      try {
        const inflated = await options.inflate(workBytes);
        const outBytes = new Uint8Array(inflated);
        rawAssets.push({
          ...baseRecord,
          filename: `${baseName}-${paddedIdx}-${safeName}.jpg`,
          format: 'jpeg',
          extension: 'jpg',
          mimeType: 'image/jpeg',
          extractionMode: 'lossless-stream',
          status: 'extracted',
          bytes: outBytes,
          outputByteSize: outBytes.length,
        });
      } catch (err) {
        rawAssets.push({
          ...baseRecord,
          status: 'error',
          errorDetail: err instanceof Error ? err.message : 'Failed to inflate DCTDecode stream.',
        });
      }
      continue;
    }

    // Case 3: Lossless direct JPEG 2000 (/JPXDecode)
    if (filters.length === 1 && filters[0] === 'JPXDecode') {
      const outBytes = new Uint8Array(workBytes);
      rawAssets.push({
        ...baseRecord,
        filename: `${baseName}-${paddedIdx}-${safeName}.jp2`,
        format: 'jp2',
        extension: 'jp2',
        mimeType: 'image/jp2',
        extractionMode: 'lossless-stream',
        status: 'extracted',
        bytes: outBytes,
        outputByteSize: outBytes.length,
      });
      continue;
    }

    // Case 4: FlateDecode or uncompressed raw pixel buffer -> lossless PNG
    const isFlate = filters.length === 1 && filters[0] === 'FlateDecode';
    const isRaw = filters.length === 0;
    if (isFlate || isRaw) {
      const pixelCount = info.width * info.height;
      if (pixelCount * 4 > MAX_DECODED_PIXEL_BYTES) {
        rawAssets.push({
          ...baseRecord,
          status: 'error',
          errorDetail: 'Decoded pixel buffer exceeds safe memory limit.',
        });
        continue;
      }
      if (isFlate && !options.inflate) {
        rawAssets.push({
          ...baseRecord,
          unsupportedReason: 'FlateDecode inflater unavailable',
        });
        continue;
      }

      try {
        const rawPixels = isFlate
          ? await decodeFlateStream(workBytes, info, options.inflate!)
          : workBytes;

        let alphaChannel: Uint8Array | null = null;
        if (info.smaskObjNum !== null) {
          alphaChannel = await decodeSmaskAlpha(
            info.smaskObjNum,
            info.width,
            info.height,
            objects,
            options.inflate,
          );
        }

        let pngBytes: Uint8Array;
        let hasAlpha = false;

        if (info.colorSpace === 'Indexed') {
          const palette = await resolveIndexedPalette(info, objects, options.inflate);
          if (!palette) {
            rawAssets.push({
              ...baseRecord,
              status: 'unsupported',
              unsupportedReason: 'Indexed color palette could not be resolved',
            });
            continue;
          }
          const indices = unpackIndexValues(rawPixels, info.width, info.height, info.bitsPerComponent);
          const palBase = info.indexedBase ?? 'DeviceRGB';
          const palChannels = palBase === 'DeviceGray' || palBase === 'CalGray' ? 1 : palBase === 'DeviceCMYK' ? 4 : 3;
          const channels = alphaChannel ? 4 : 3;
          const rgb = new Uint8Array(pixelCount * channels);
          for (let i = 0; i < pixelCount; i++) {
            const idx = Math.min(info.indexedHival, indices[i] ?? 0);
            const po = idx * palChannels;
            let r = 0;
            let g = 0;
            let b = 0;
            if (palChannels === 1) {
              const gray = palette[po] ?? 0;
              r = gray;
              g = gray;
              b = gray;
            } else if (palChannels === 4) {
              [r, g, b] = cmykToRgbPixel(
                palette[po] ?? 0,
                palette[po + 1] ?? 0,
                palette[po + 2] ?? 0,
                palette[po + 3] ?? 0,
              );
            } else {
              r = palette[po] ?? 0;
              g = palette[po + 1] ?? 0;
              b = palette[po + 2] ?? 0;
            }
            const o = i * channels;
            rgb[o] = r;
            rgb[o + 1] = g;
            rgb[o + 2] = b;
            if (alphaChannel) rgb[o + 3] = alphaChannel[i] ?? 255;
          }
          hasAlpha = Boolean(alphaChannel);
          pngBytes = await encodePng(
            info.width,
            info.height,
            hasAlpha ? 6 : 2,
            rgb,
            options.deflate,
          );
        } else {
          const components = resolveEffectiveComponents(info);
          const samples = unpackSamples(
            rawPixels,
            info.width,
            info.height,
            components,
            info.bitsPerComponent,
          );
          applyDecodeInversion(samples, components, info.decode);

          if (components === 1) {
            if (alphaChannel) {
              const ga = new Uint8Array(pixelCount * 2);
              for (let i = 0; i < pixelCount; i++) {
                ga[i * 2] = samples[i] ?? 0;
                ga[i * 2 + 1] = alphaChannel[i] ?? 255;
              }
              hasAlpha = true;
              pngBytes = await encodePng(info.width, info.height, 4, ga, options.deflate);
            } else {
              pngBytes = await encodePng(
                info.width,
                info.height,
                0,
                samples.subarray(0, pixelCount),
                options.deflate,
              );
            }
          } else if (components === 4) {
            // DeviceCMYK / ICCBased(4) -> RGB or RGBA
            const channels = alphaChannel ? 4 : 3;
            const rgb = new Uint8Array(pixelCount * channels);
            for (let i = 0; i < pixelCount; i++) {
              const so = i * 4;
              const [r, g, b] = cmykToRgbPixel(
                samples[so] ?? 0,
                samples[so + 1] ?? 0,
                samples[so + 2] ?? 0,
                samples[so + 3] ?? 0,
              );
              const o = i * channels;
              rgb[o] = r;
              rgb[o + 1] = g;
              rgb[o + 2] = b;
              if (alphaChannel) rgb[o + 3] = alphaChannel[i] ?? 255;
            }
            hasAlpha = Boolean(alphaChannel);
            pngBytes = await encodePng(
              info.width,
              info.height,
              hasAlpha ? 6 : 2,
              rgb,
              options.deflate,
            );
          } else {
            // DeviceRGB / CalRGB / ICCBased(3)
            if (alphaChannel) {
              const rgba = new Uint8Array(pixelCount * 4);
              for (let i = 0; i < pixelCount; i++) {
                const so = i * 3;
                const o = i * 4;
                rgba[o] = samples[so] ?? 0;
                rgba[o + 1] = samples[so + 1] ?? 0;
                rgba[o + 2] = samples[so + 2] ?? 0;
                rgba[o + 3] = alphaChannel[i] ?? 255;
              }
              hasAlpha = true;
              pngBytes = await encodePng(info.width, info.height, 6, rgba, options.deflate);
            } else {
              pngBytes = await encodePng(
                info.width,
                info.height,
                2,
                samples.subarray(0, pixelCount * 3),
                options.deflate,
              );
            }
          }
        }

        rawAssets.push({
          ...baseRecord,
          filename: `${baseName}-${paddedIdx}-${safeName}.png`,
          format: 'png',
          extension: 'png',
          mimeType: 'image/png',
          extractionMode: 'decoded-png',
          status: 'extracted',
          hasAlpha,
          bytes: pngBytes,
          outputByteSize: pngBytes.length,
        });
      } catch (err) {
        rawAssets.push({
          ...baseRecord,
          status: 'error',
          errorDetail: err instanceof Error ? err.message : 'Failed to decode FlateDecode image.',
        });
      }
      continue;
    }

    // Unsupported exotic filter (CCITTFaxDecode, JBIG2Decode, LZWDecode, etc.)
    rawAssets.push({
      ...baseRecord,
      status: 'unsupported',
      unsupportedReason: buildUnsupportedReason(filters),
    });
  }

  // Deduplication pass (groups assets sharing identical raw stream fingerprint)
  const canonicalByFingerprint = new Map<string, ExtractedImageAsset>();
  const groupPagesByFingerprint = new Map<string, Set<number>>();
  const groupCountByFingerprint = new Map<string, number>();

  for (const asset of rawAssets) {
    const existing = canonicalByFingerprint.get(asset.fingerprint);
    if (!existing) {
      canonicalByFingerprint.set(asset.fingerprint, asset);
      groupPagesByFingerprint.set(asset.fingerprint, new Set(asset.pages));
      groupCountByFingerprint.set(asset.fingerprint, 1);
    } else {
      asset.isDuplicate = true;
      asset.duplicateOfId = existing.id;
      const pSet = groupPagesByFingerprint.get(asset.fingerprint)!;
      for (const p of asset.pages) pSet.add(p);
      groupCountByFingerprint.set(
        asset.fingerprint,
        (groupCountByFingerprint.get(asset.fingerprint) ?? 1) + 1,
      );
    }
  }

  for (const asset of rawAssets) {
    const pSet = groupPagesByFingerprint.get(asset.fingerprint);
    asset.duplicateGroupPages = pSet ? Array.from(pSet).sort((a, b) => a - b) : [...asset.pages];
    asset.duplicateGroupCount = groupCountByFingerprint.get(asset.fingerprint) ?? 1;
  }

  // Compute summary stats with typed numeric arrays
  const uniqueAssets = rawAssets.filter((a) => !a.isDuplicate);
  const embeddedSizes: number[] = rawAssets.map((a) => a.rawByteSize);
  const outputSizes: number[] = rawAssets.map((a) => a.outputByteSize);
  const uniqueOutputSizes: number[] = uniqueAssets.map((a) => a.outputByteSize);

  const summary: PdfImageExtractionSummary = {
    totalFound: rawAssets.length,
    uniqueCount: uniqueAssets.length,
    duplicatesSkipped: rawAssets.length - uniqueAssets.length,
    extractedCount: rawAssets.filter((a) => a.status === 'extracted').length,
    unsupportedCount: rawAssets.filter((a) => a.status === 'unsupported').length,
    errorCount: rawAssets.filter((a) => a.status === 'error').length,
    totalEmbeddedBytes: embeddedSizes.reduce((acc, n) => acc + n, 0),
    totalOutputBytes: outputSizes.reduce((acc, n) => acc + n, 0),
    uniqueOutputBytes: uniqueOutputSizes.reduce((acc, n) => acc + n, 0),
    formatCounts: {
      jpeg: rawAssets.filter((a) => a.format === 'jpeg').length,
      png: rawAssets.filter((a) => a.format === 'png').length,
      jp2: rawAssets.filter((a) => a.format === 'jp2').length,
      unsupported: rawAssets.filter((a) => a.format === 'unsupported').length,
    },
    pageCount: pageMap.pageCount,
  };

  return {
    filename,
    pdfByteSize: pdfBytes.length,
    assets: rawAssets,
    summary,
  };
}

// ---------------------------------------------------------------------------
// Gallery filtering helper
// ---------------------------------------------------------------------------

export function filterExtractedAssets(
  assets: readonly ExtractedImageAsset[],
  filters: GalleryFilterOptions,
): ExtractedImageAsset[] {
  return assets.filter((asset) => {
    if (filters.format !== 'all' && asset.format !== filters.format) return false;
    if (filters.minWidth > 0 && asset.width < filters.minWidth) return false;
    if (filters.hideTiny && Math.max(asset.width, asset.height) < 64) return false;
    if (filters.hideDuplicates && asset.isDuplicate) return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// Pure-TS Stored ZIP archive builder (UTF-8 filenames + IEEE CRC-32)
// ---------------------------------------------------------------------------

export interface ZipFileEntry {
  name: string;
  data: Uint8Array;
}

function makeUniqueZipEntryNames(entries: readonly ZipFileEntry[]): ZipFileEntry[] {
  const seen = new Map<string, number>();
  return entries.map((entry) => {
    const clean = entry.name.replace(/^\/+/, '').replace(/\\/g, '/') || 'image.bin';
    const lower = clean.toLowerCase();
    const count = seen.get(lower) ?? 0;
    seen.set(lower, count + 1);
    if (count === 0) return { name: clean, data: new Uint8Array(entry.data) };
    const dot = clean.lastIndexOf('.');
    const uniqueName =
      dot > 0 ? `${clean.slice(0, dot)}-${count + 1}${clean.slice(dot)}` : `${clean}-${count + 1}`;
    return { name: uniqueName, data: new Uint8Array(entry.data) };
  });
}

export function buildStoredZip(entries: readonly ZipFileEntry[]): Uint8Array {
  const uniqueEntries = makeUniqueZipEntryNames(entries);
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  // Fixed DOS timestamp: 2026-01-01 00:00:00
  const dosTime = 0x0000;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const entry of uniqueEntries) {
    const nameBytes = utf8ToBytes(entry.name);
    const data = entry.data;
    const checksum = crc32(data);

    // Local File Header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    writeUint32LE(lfh, 0, 0x04034b50); // signature
    writeUint16LE(lfh, 4, 20); // version needed: 2.0
    writeUint16LE(lfh, 6, 0x0800); // UTF-8 filename flag
    writeUint16LE(lfh, 8, 0); // method: stored
    writeUint16LE(lfh, 10, dosTime);
    writeUint16LE(lfh, 12, dosDate);
    writeUint32LE(lfh, 14, checksum);
    writeUint32LE(lfh, 18, data.length);
    writeUint32LE(lfh, 22, data.length);
    writeUint16LE(lfh, 26, nameBytes.length);
    writeUint16LE(lfh, 28, 0); // extra len
    lfh.set(nameBytes, 30);

    localParts.push(lfh, data);

    // Central Directory File Header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    writeUint32LE(cdh, 0, 0x02014b50); // signature
    writeUint16LE(cdh, 4, 20); // version made by
    writeUint16LE(cdh, 6, 20); // version needed
    writeUint16LE(cdh, 8, 0x0800); // UTF-8 flag
    writeUint16LE(cdh, 10, 0); // stored
    writeUint16LE(cdh, 12, dosTime);
    writeUint16LE(cdh, 14, dosDate);
    writeUint32LE(cdh, 16, checksum);
    writeUint32LE(cdh, 20, data.length);
    writeUint32LE(cdh, 24, data.length);
    writeUint16LE(cdh, 28, nameBytes.length);
    writeUint16LE(cdh, 30, 0); // extra len
    writeUint16LE(cdh, 32, 0); // comment len
    writeUint16LE(cdh, 34, 0); // disk start
    writeUint16LE(cdh, 36, 0); // internal attr
    writeUint32LE(cdh, 38, 0); // external attr
    writeUint32LE(cdh, 42, offset);
    cdh.set(nameBytes, 46);

    centralParts.push(cdh);
    offset += lfh.length + data.length;
  }

  const centralDirBytes = concatBytes(centralParts);
  const eocd = new Uint8Array(22);
  writeUint32LE(eocd, 0, 0x06054b50); // EOCD signature
  writeUint16LE(eocd, 4, 0); // disk #
  writeUint16LE(eocd, 6, 0); // cd start disk
  writeUint16LE(eocd, 8, uniqueEntries.length);
  writeUint16LE(eocd, 10, uniqueEntries.length);
  writeUint32LE(eocd, 12, centralDirBytes.length);
  writeUint32LE(eocd, 16, offset);
  writeUint16LE(eocd, 20, 0); // comment len

  return concatBytes([...localParts, centralDirBytes, eocd]);
}

// ---------------------------------------------------------------------------
// Manifest formatters (JSON + RFC 4180 formula-safe CSV)
// ---------------------------------------------------------------------------

function csvCell(value: string | number): string {
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function formatManifestJson(result: PdfImageExtractionResult): string {
  const payload = {
    sourceFile: result.filename,
    pdfByteSize: result.pdfByteSize,
    pageCount: result.summary.pageCount,
    summary: result.summary,
    images: result.assets.map((asset) => ({
      index: asset.index,
      objectId: `${asset.objNum} ${asset.genNum}`,
      name: asset.name,
      filename: asset.filename,
      format: asset.format,
      mimeType: asset.mimeType,
      status: asset.status,
      extractionMode: asset.extractionMode,
      width: asset.width,
      height: asset.height,
      bitsPerComponent: asset.bitsPerComponent,
      colorSpace: asset.colorSpace,
      colorSpaceDetail: asset.colorSpaceDetail,
      filters: asset.filters,
      predictor: asset.predictor,
      hasAlpha: asset.hasAlpha,
      embeddedBytes: asset.rawByteSize,
      outputBytes: asset.outputByteSize,
      pages: asset.pages,
      isDuplicate: asset.isDuplicate,
      duplicateOfId: asset.duplicateOfId,
      duplicateGroupCount: asset.duplicateGroupCount,
      fingerprint: asset.fingerprint,
      unsupportedReason: asset.unsupportedReason,
      errorDetail: asset.errorDetail,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function formatManifestCsv(
  assets: readonly ExtractedImageAsset[],
  headers: ManifestCsvHeaders,
): string {
  const headRow = [
    headers.index,
    headers.filename,
    headers.objectId,
    headers.format,
    headers.status,
    headers.width,
    headers.height,
    headers.colorSpace,
    headers.bitsPerComponent,
    headers.filters,
    headers.extractionMode,
    headers.embeddedBytes,
    headers.outputBytes,
    headers.pages,
    headers.duplicate,
    headers.duplicateOf,
    headers.fingerprint,
  ]
    .map(csvCell)
    .join(',');

  const dataRows = assets.map((asset) =>
    [
      asset.index,
      asset.filename,
      `${asset.objNum} ${asset.genNum}`,
      asset.format.toUpperCase(),
      asset.status,
      asset.width,
      asset.height,
      asset.colorSpaceDetail,
      asset.bitsPerComponent,
      asset.filters.join(' -> ') || 'None',
      asset.extractionMode,
      asset.rawByteSize,
      asset.outputByteSize,
      asset.pages.join('; ') || '-',
      asset.isDuplicate ? 'true' : 'false',
      asset.duplicateOfId ?? '',
      asset.fingerprint,
    ]
      .map(csvCell)
      .join(','),
  );

  return [headRow, ...dataRows].join('\r\n');
}

// ---------------------------------------------------------------------------
// Minimal valid baseline JPEG encoder (YCbCr 4:4:4, 8x8 DCT, standard Huffman)
// ---------------------------------------------------------------------------

const ZIGZAG: readonly number[] = [
  0, 1, 8, 16, 9, 2, 3, 10,
  17, 24, 32, 25, 18, 11, 4, 5,
  12, 19, 26, 33, 40, 48, 41, 34,
  27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36,
  29, 22, 15, 23, 30, 37, 44, 51,
  58, 59, 52, 45, 38, 31, 39, 46,
  53, 60, 61, 54, 47, 55, 62, 63,
];

const QTABLE_LUMA: readonly number[] = [
  16, 11, 10, 16, 24, 40, 51, 61,
  12, 12, 14, 19, 26, 58, 60, 55,
  14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77,
  24, 35, 55, 64, 81, 104, 113, 92,
  49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
];

const QTABLE_CHROMA: readonly number[] = [
  17, 18, 24, 47, 99, 99, 99, 99,
  18, 21, 26, 66, 99, 99, 99, 99,
  24, 26, 56, 99, 99, 99, 99, 99,
  47, 66, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
];

// Standard ITU-T T.81 Annex K Huffman tables
const DC_LUMA_BITS = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const DC_LUMA_VALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const DC_CHROMA_BITS = [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0];
const DC_CHROMA_VALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AC_LUMA_BITS = [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
const AC_LUMA_VALS = [
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07,
  0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08, 0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0,
  0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28,
  0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49,
  0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69,
  0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
  0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7,
  0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5,
  0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
  0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa,
];
const AC_CHROMA_BITS = [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77];
const AC_CHROMA_VALS = [
  0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71,
  0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42, 0x91, 0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0,
  0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34, 0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26,
  0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48,
  0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68,
  0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87,
  0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5,
  0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3,
  0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda,
  0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa,
];

interface HuffCode {
  code: number;
  bits: number;
}

function buildHuffCodes(counts: readonly number[], values: readonly number[]): Map<number, HuffCode> {
  const map = new Map<number, HuffCode>();
  let code = 0;
  let vi = 0;
  for (let len = 1; len <= 16; len++) {
    for (let k = 0; k < counts[len - 1]; k++) {
      map.set(values[vi++], { code, bits: len });
      code++;
    }
    code <<= 1;
  }
  return map;
}

const COS_TABLE = Array.from({ length: 8 }, (_, u) =>
  Array.from({ length: 8 }, (_, x) => Math.cos(((2 * x + 1) * u * Math.PI) / 16)),
);

function forwardDctQuantize(block: Float64Array, qtable: readonly number[]): Int32Array {
  const out = new Int32Array(64);
  for (let v = 0; v < 8; v++) {
    const cv = v === 0 ? 1 / Math.SQRT2 : 1;
    for (let u = 0; u < 8; u++) {
      const cu = u === 0 ? 1 / Math.SQRT2 : 1;
      let sum = 0;
      for (let y = 0; y < 8; y++) {
        const cosy = COS_TABLE[v][y];
        for (let x = 0; x < 8; x++) {
          sum += block[y * 8 + x] * COS_TABLE[u][x] * cosy;
        }
      }
      const coeff = 0.25 * cu * cv * sum;
      out[v * 8 + u] = Math.round(coeff / qtable[v * 8 + u]);
    }
  }
  return out;
}

function encodeCategory(val: number): { cat: number; bits: number } {
  if (val === 0) return { cat: 0, bits: 0 };
  const abs = Math.abs(val);
  let cat = 0;
  let tmp = abs;
  while (tmp > 0) {
    cat++;
    tmp >>= 1;
  }
  const bits = val > 0 ? val : val + (1 << cat) - 1;
  return { cat, bits };
}

function encodeMinimalBaselineJpeg(width: number, height: number, rgb: Uint8Array): Uint8Array {
  const out: number[] = [];
  const pushBytes = (...vals: number[]) => {
    for (const v of vals) out.push(v & 0xff);
  };
  const pushU16 = (v: number) => {
    out.push((v >>> 8) & 0xff, v & 0xff);
  };

  // SOI
  pushBytes(0xff, 0xd8);
  // APP0 JFIF
  pushBytes(0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00);
  // DQT luma
  pushBytes(0xff, 0xdb, 0x00, 0x43, 0x00);
  for (let i = 0; i < 64; i++) pushBytes(QTABLE_LUMA[ZIGZAG[i]]);
  // DQT chroma
  pushBytes(0xff, 0xdb, 0x00, 0x43, 0x01);
  for (let i = 0; i < 64; i++) pushBytes(QTABLE_CHROMA[ZIGZAG[i]]);
  // SOF0 (8-bit, 3 components, 4:4:4 sampling 1x1)
  pushBytes(0xff, 0xc0, 0x00, 0x11, 0x08);
  pushU16(height);
  pushU16(width);
  pushBytes(0x03, 0x01, 0x11, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01);

  // DHT tables
  const emitDht = (tcTh: number, bits: readonly number[], vals: readonly number[]) => {
    pushBytes(0xff, 0xc4);
    pushU16(2 + 1 + 16 + vals.length);
    pushBytes(tcTh);
    for (const b of bits) pushBytes(b);
    for (const v of vals) pushBytes(v);
  };
  emitDht(0x00, DC_LUMA_BITS, DC_LUMA_VALS);
  emitDht(0x10, AC_LUMA_BITS, AC_LUMA_VALS);
  emitDht(0x01, DC_CHROMA_BITS, DC_CHROMA_VALS);
  emitDht(0x11, AC_CHROMA_BITS, AC_CHROMA_VALS);

  // SOS
  pushBytes(0xff, 0xda, 0x00, 0x0c, 0x03, 0x01, 0x00, 0x02, 0x11, 0x03, 0x11, 0x00, 0x3f, 0x00);

  const dcLuma = buildHuffCodes(DC_LUMA_BITS, DC_LUMA_VALS);
  const acLuma = buildHuffCodes(AC_LUMA_BITS, AC_LUMA_VALS);
  const dcChroma = buildHuffCodes(DC_CHROMA_BITS, DC_CHROMA_VALS);
  const acChroma = buildHuffCodes(AC_CHROMA_BITS, AC_CHROMA_VALS);

  const bitState = { acc: 0, count: 0 };
  const writeBits = (val: number, len: number) => {
    bitState.acc = (bitState.acc << len) | (val & ((1 << len) - 1));
    bitState.count += len;
    while (bitState.count >= 8) {
      bitState.count -= 8;
      const byte = (bitState.acc >>> bitState.count) & 0xff;
      out.push(byte);
      if (byte === 0xff) out.push(0x00); // byte stuffing
    }
  };

  const encodeUnit = (
    block: Float64Array,
    qtable: readonly number[],
    dcTable: Map<number, HuffCode>,
    acTable: Map<number, HuffCode>,
    prevDc: number,
  ): number => {
    const q = forwardDctQuantize(block, qtable);
    const dc = q[0];
    const diff = dc - prevDc;
    const { cat, bits } = encodeCategory(diff);
    const dcHuff = dcTable.get(cat)!;
    writeBits(dcHuff.code, dcHuff.bits);
    if (cat > 0) writeBits(bits, cat);

    let end = 63;
    while (end > 0 && q[ZIGZAG[end]] === 0) end--;

    let zeroRun = 0;
    for (let i = 1; i <= end; i++) {
      const val = q[ZIGZAG[i]];
      if (val === 0) {
        zeroRun++;
        if (zeroRun === 16) {
          const zrl = acTable.get(0xf0)!;
          writeBits(zrl.code, zrl.bits);
          zeroRun = 0;
        }
      } else {
        const acCat = encodeCategory(val);
        const sym = (zeroRun << 4) | acCat.cat;
        const huff = acTable.get(sym)!;
        writeBits(huff.code, huff.bits);
        writeBits(acCat.bits, acCat.cat);
        zeroRun = 0;
      }
    }
    if (end < 63) {
      const eob = acTable.get(0x00)!;
      writeBits(eob.code, eob.bits);
    }
    return dc;
  };

  const prev = { y: 0, cb: 0, cr: 0 };
  const yBlk = new Float64Array(64);
  const cbBlk = new Float64Array(64);
  const crBlk = new Float64Array(64);

  for (let by = 0; by < height; by += 8) {
    for (let bx = 0; bx < width; bx += 8) {
      for (let dy = 0; dy < 8; dy++) {
        const py = Math.min(height - 1, by + dy);
        for (let dx = 0; dx < 8; dx++) {
          const px = Math.min(width - 1, bx + dx);
          const idx = (py * width + px) * 3;
          const r = rgb[idx];
          const g = rgb[idx + 1];
          const b = rgb[idx + 2];
          const bi = dy * 8 + dx;
          yBlk[bi] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
          cbBlk[bi] = -0.168736 * r - 0.331264 * g + 0.5 * b;
          crBlk[bi] = 0.5 * r - 0.418688 * g - 0.081312 * b;
        }
      }
      prev.y = encodeUnit(yBlk, QTABLE_LUMA, dcLuma, acLuma, prev.y);
      prev.cb = encodeUnit(cbBlk, QTABLE_CHROMA, dcChroma, acChroma, prev.cb);
      prev.cr = encodeUnit(crBlk, QTABLE_CHROMA, dcChroma, acChroma, prev.cr);
    }
  }

  if (bitState.count > 0) {
    const pad = 8 - bitState.count;
    writeBits((1 << pad) - 1, pad);
  }

  // EOI
  pushBytes(0xff, 0xd9);
  return new Uint8Array(out);
}

function applyPngUpFilter(raw: Uint8Array, rowBytes: number, rows: number): Uint8Array {
  const out = new Uint8Array((rowBytes + 1) * rows);
  for (let r = 0; r < rows; r++) {
    const dst = r * (rowBytes + 1);
    const src = r * rowBytes;
    out[dst] = 2; // PNG Up predictor
    for (let i = 0; i < rowBytes; i++) {
      const cur = raw[src + i];
      const up = r > 0 ? raw[src - rowBytes + i] : 0;
      out[dst + 1 + i] = (cur - up) & 0xff;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Built-in valid 3-page sample PDF generator with 5 embedded images
// ---------------------------------------------------------------------------

export interface SamplePdfBundle {
  filename: string;
  bytes: Uint8Array;
}

export async function buildSamplePdfWithImages(deflate?: DeflateFn): Promise<SamplePdfBundle> {
  const compress = async (raw: Uint8Array): Promise<Uint8Array> => {
    if (deflate) {
      try {
        return await deflate(raw);
      } catch {
        return wrapZlibStored(raw);
      }
    }
    return wrapZlibStored(raw);
  };

  // 1) Sunset Gradient Banner — 96×64 DeviceRGB /DCTDecode (true baseline JPEG)
  const bannerW = 96;
  const bannerH = 64;
  const bannerRgb = new Uint8Array(bannerW * bannerH * 3);
  for (let y = 0; y < bannerH; y++) {
    const ty = y / (bannerH - 1);
    for (let x = 0; x < bannerW; x++) {
      const tx = x / (bannerW - 1);
      const dx = tx - 0.72;
      const dy = ty - 0.34;
      const sun = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 5.2);
      const r = Math.min(255, Math.round(18 + tx * 200 + ty * 45 + sun * 220));
      const g = Math.min(255, Math.round(92 + (1 - ty) * 95 + tx * 20 + sun * 185));
      const b = Math.min(255, Math.round(150 + (1 - tx) * 80 - ty * 55 + sun * 80));
      const i = (y * bannerW + x) * 3;
      bannerRgb[i] = r;
      bannerRgb[i + 1] = g;
      bannerRgb[i + 2] = b;
    }
  }
  const bannerJpeg = encodeMinimalBaselineJpeg(bannerW, bannerH, bannerRgb);

  // 2) Geometric Brand Emblem — 48×48 DeviceRGB /FlateDecode + Predictor 12 (Up)
  //    Embedded TWICE (obj 10 on Page 1, obj 11 on Page 2) to showcase deduplication!
  const emblemSize = 48;
  const emblemRgb = new Uint8Array(emblemSize * emblemSize * 3);
  for (let y = 0; y < emblemSize; y++) {
    for (let x = 0; x < emblemSize; x++) {
      const cx = x - (emblemSize - 1) / 2;
      const cy = y - (emblemSize - 1) / 2;
      const dist = Math.sqrt(cx * cx + cy * cy);
      const i = (y * emblemSize + x) * 3;
      if (dist > 20 && dist < 23) {
        emblemRgb[i] = 13;
        emblemRgb[i + 1] = 148;
        emblemRgb[i + 2] = 136;
      } else if (Math.abs(cx) + Math.abs(cy) < 12) {
        emblemRgb[i] = 245;
        emblemRgb[i + 1] = 158;
        emblemRgb[i + 2] = 11;
      } else if (dist < 18) {
        emblemRgb[i] = 15;
        emblemRgb[i + 1] = 23;
        emblemRgb[i + 2] = 42;
      } else {
        emblemRgb[i] = 241;
        emblemRgb[i + 1] = 245;
        emblemRgb[i + 2] = 249;
      }
    }
  }
  const emblemFiltered = applyPngUpFilter(emblemRgb, emblemSize * 3, emblemSize);
  const emblemFlate = await compress(emblemFiltered);

  // 3) Grayscale Checkerboard Swatch — 32×32 DeviceGray /FlateDecode
  const checkerSize = 32;
  const checkerGray = new Uint8Array(checkerSize * checkerSize);
  for (let y = 0; y < checkerSize; y++) {
    for (let x = 0; x < checkerSize; x++) {
      const dark = (((x >> 2) + (y >> 2)) & 1) === 0;
      checkerGray[y * checkerSize + x] = dark ? 44 : 230;
    }
  }
  const checkerFlate = await compress(checkerGray);

  // 4) CMYK Print Registration Bar — 64×32 DeviceCMYK /FlateDecode
  const cmykW = 64;
  const cmykH = 32;
  const cmykRaw = new Uint8Array(cmykW * cmykH * 4);
  for (let y = 0; y < cmykH; y++) {
    for (let x = 0; x < cmykW; x++) {
      const band = Math.floor((x * 4) / cmykW);
      const o = (y * cmykW + x) * 4;
      if (band === 0) {
        cmykRaw[o] = 230; cmykRaw[o + 1] = 20; cmykRaw[o + 2] = 0; cmykRaw[o + 3] = 0; // Cyan
      } else if (band === 1) {
        cmykRaw[o] = 0; cmykRaw[o + 1] = 230; cmykRaw[o + 2] = 25; cmykRaw[o + 3] = 0; // Magenta
      } else if (band === 2) {
        cmykRaw[o] = 0; cmykRaw[o + 1] = 20; cmykRaw[o + 2] = 235; cmykRaw[o + 3] = 0; // Yellow
      } else {
        cmykRaw[o] = 0; cmykRaw[o + 1] = 0; cmykRaw[o + 2] = 0; cmykRaw[o + 3] = 235; // Black
      }
    }
  }
  const cmykFlate = await compress(cmykRaw);

  // Assemble PDF 1.4 objects with exact xref byte offsets
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let cursor = 0;

  const pushRaw = (s: string) => {
    const b = latin1ToBytes(s);
    chunks.push(b);
    cursor += b.length;
  };
  const pushBin = (b: Uint8Array) => {
    chunks.push(b);
    cursor += b.length;
  };

  const addTextObj = (objNum: number, body: string) => {
    offsets[objNum] = cursor;
    pushRaw(`${objNum} 0 obj\n${body}\nendobj\n`);
  };

  const addStreamObj = (objNum: number, dictHeader: string, data: Uint8Array) => {
    offsets[objNum] = cursor;
    pushRaw(`${objNum} 0 obj\n${dictHeader}\nstream\n`);
    pushBin(data);
    pushRaw(`\nendstream\nendobj\n`);
  };

  pushRaw('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // 1: Catalog, 2: Pages
  addTextObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  addTextObj(2, '<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>');

  // 3, 4, 5: Pages
  addTextObj(
    3,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /ImBanner 9 0 R /ImEmblemA 10 0 R >> >> /Contents 6 0 R >>',
  );
  addTextObj(
    4,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /ImEmblemB 11 0 R /ImChecker 12 0 R >> >> /Contents 7 0 R >>',
  );
  addTextObj(
    5,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /ImCmykBar 13 0 R >> >> /Contents 8 0 R >>',
  );

  // 6, 7, 8: Page content streams placing the images
  const c1 = latin1ToBytes('q 288 0 0 192 72 500 cm /ImBanner Do Q\nq 72 0 0 72 72 390 cm /ImEmblemA Do Q');
  const c2 = latin1ToBytes('q 72 0 0 72 72 620 cm /ImEmblemB Do Q\nq 128 0 0 128 72 440 cm /ImChecker Do Q');
  const c3 = latin1ToBytes('q 256 0 0 128 72 560 cm /ImCmykBar Do Q');

  addStreamObj(6, `<< /Length ${c1.length} >>`, c1);
  addStreamObj(7, `<< /Length ${c2.length} >>`, c2);
  addStreamObj(8, `<< /Length ${c3.length} >>`, c3);

  // 9..13: Image XObjects
  addStreamObj(
    9,
    `<< /Type /XObject /Subtype /Image /Name /SunsetBanner /Width ${bannerW} /Height ${bannerH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bannerJpeg.length} >>`,
    bannerJpeg,
  );
  addStreamObj(
    10,
    `<< /Type /XObject /Subtype /Image /Name /BrandEmblem /Width ${emblemSize} /Height ${emblemSize} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 12 /Colors 3 /BitsPerComponent 8 /Columns ${emblemSize} >> /Length ${emblemFlate.length} >>`,
    emblemFlate,
  );
  addStreamObj(
    11,
    `<< /Type /XObject /Subtype /Image /Name /BrandEmblem /Width ${emblemSize} /Height ${emblemSize} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 12 /Colors 3 /BitsPerComponent 8 /Columns ${emblemSize} >> /Length ${emblemFlate.length} >>`,
    emblemFlate,
  );
  addStreamObj(
    12,
    `<< /Type /XObject /Subtype /Image /Name /CheckerSwatch /Width ${checkerSize} /Height ${checkerSize} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${checkerFlate.length} >>`,
    checkerFlate,
  );
  addStreamObj(
    13,
    `<< /Type /XObject /Subtype /Image /Name /CmykRegistrationBar /Width ${cmykW} /Height ${cmykH} /ColorSpace /DeviceCMYK /BitsPerComponent 8 /Filter /FlateDecode /Length ${cmykFlate.length} >>`,
    cmykFlate,
  );

  const xrefOffset = cursor;
  const totalObjs = 14;
  pushRaw(`xref\n0 ${totalObjs}\n`);
  pushRaw('0000000000 65535 f \n');
  for (let i = 1; i < totalObjs; i++) {
    pushRaw(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushRaw(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return {
    filename: DEFAULT_SAMPLE_FILENAME,
    bytes: concatBytes(chunks),
  };
}
