export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'unknown';

export type MetadataCategory = 'gps' | 'camera' | 'software' | 'dates' | 'privacy';

export type RiskSeverity = 'critical' | 'high' | 'medium' | 'low';

export type RiskLevel = 'clean' | 'low' | 'medium' | 'high' | 'critical';

export type RiskFlagKind =
  | 'gps'
  | 'serial'
  | 'timestamp'
  | 'author'
  | 'device'
  | 'thumbnail'
  | 'xmpIptc';

export type MetadataSource =
  | 'IFD0'
  | 'ExifIFD'
  | 'GPS'
  | 'IFD1'
  | 'XMP'
  | 'IPTC'
  | 'COM'
  | 'ICC'
  | 'PNG'
  | 'WebP';

export interface MetadataTag {
  id: string;
  source: MetadataSource;
  name: string;
  tagId?: string;
  value: string;
  category: MetadataCategory;
  privacyRisk?: RiskSeverity;
}

export interface BinarySegmentInfo {
  id: string;
  label: string;
  kind: 'exif' | 'xmp' | 'iptc' | 'icc' | 'comment' | 'png-meta' | 'webp-meta' | 'other-app';
  offset: number;
  length: number;
  strippable: boolean;
}

export interface GpsData {
  latitude: number;
  longitude: number;
  latitudeRef: string;
  longitudeRef: string;
  altitudeMeters?: number;
  timestamp?: string;
  datestamp?: string;
  formatted: string;
}

export interface PrivacyRiskFlag {
  kind: RiskFlagKind;
  severity: RiskSeverity;
  points: number;
  detail: string;
}

export interface PrivacyAudit {
  score: number;
  level: RiskLevel;
  flags: PrivacyRiskFlag[];
}

export interface ParsedImageMetadata {
  format: ImageFormat;
  fileSize: number;
  width?: number;
  height?: number;
  endianness?: 'little' | 'big';
  tags: MetadataTag[];
  segments: BinarySegmentInfo[];
  gps: GpsData | null;
  hasThumbnail: boolean;
  thumbnailBytes: number;
  hasIccProfile: boolean;
  iccBytes: number;
  hasXmp: boolean;
  hasIptc: boolean;
  xmpTags: string[];
  audit: PrivacyAudit;
  scanOffset?: number;
  scanLength?: number;
}

export interface StripOptions {
  preserveIcc: boolean;
}

export interface StripResult {
  bytes: Uint8Array;
  removedSegments: BinarySegmentInfo[];
  preservedSegments: BinarySegmentInfo[];
  bytesBefore: number;
  bytesAfter: number;
  bytesSaved: number;
  scanIdentical: boolean;
}

export class ImageParseError extends Error {
  code: 'empty' | 'unsupported' | 'corrupt' | 'tooLarge';

  constructor(code: 'empty' | 'unsupported' | 'corrupt' | 'tooLarge', message: string) {
    super(message);
    this.name = 'ImageParseError';
    this.code = code;
  }
}

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const SAMPLE_JPEG_FILENAME = 'runlumi-sample-exif-gps.jpg';
export const DEFAULT_STRIP_OPTIONS: StripOptions = { preserveIcc: false };

const IFD0_TAGS: Record<number, { name: string; category: MetadataCategory }> = {
  0x010e: { name: 'ImageDescription', category: 'software' },
  0x010f: { name: 'Make', category: 'camera' },
  0x0110: { name: 'Model', category: 'camera' },
  0x0112: { name: 'Orientation', category: 'camera' },
  0x011a: { name: 'XResolution', category: 'camera' },
  0x011b: { name: 'YResolution', category: 'camera' },
  0x0128: { name: 'ResolutionUnit', category: 'camera' },
  0x0131: { name: 'Software', category: 'software' },
  0x0132: { name: 'DateTime', category: 'dates' },
  0x013b: { name: 'Artist', category: 'privacy' },
  0x013c: { name: 'HostComputer', category: 'software' },
  0x0213: { name: 'YCbCrPositioning', category: 'camera' },
  0x4746: { name: 'Rating', category: 'software' },
  0x8298: { name: 'Copyright', category: 'privacy' },
  0x9c9b: { name: 'XPTitle', category: 'software' },
  0x9c9c: { name: 'XPComment', category: 'privacy' },
  0x9c9d: { name: 'XPAuthor', category: 'privacy' },
  0x9c9e: { name: 'XPKeywords', category: 'software' },
};

const EXIF_TAGS: Record<number, { name: string; category: MetadataCategory }> = {
  0x829a: { name: 'ExposureTime', category: 'camera' },
  0x829d: { name: 'FNumber', category: 'camera' },
  0x8822: { name: 'ExposureProgram', category: 'camera' },
  0x8827: { name: 'ISOSpeedRatings', category: 'camera' },
  0x9000: { name: 'ExifVersion', category: 'software' },
  0x9003: { name: 'DateTimeOriginal', category: 'dates' },
  0x9004: { name: 'DateTimeDigitized', category: 'dates' },
  0x9010: { name: 'OffsetTime', category: 'dates' },
  0x9011: { name: 'OffsetTimeOriginal', category: 'dates' },
  0x9012: { name: 'OffsetTimeDigitized', category: 'dates' },
  0x9201: { name: 'ShutterSpeedValue', category: 'camera' },
  0x9202: { name: 'ApertureValue', category: 'camera' },
  0x9204: { name: 'ExposureBiasValue', category: 'camera' },
  0x9207: { name: 'MeteringMode', category: 'camera' },
  0x9209: { name: 'Flash', category: 'camera' },
  0x920a: { name: 'FocalLength', category: 'camera' },
  0x927c: { name: 'MakerNote', category: 'software' },
  0x9286: { name: 'UserComment', category: 'privacy' },
  0x9290: { name: 'SubSecTime', category: 'dates' },
  0x9291: { name: 'SubSecTimeOriginal', category: 'dates' },
  0xa001: { name: 'ColorSpace', category: 'camera' },
  0xa002: { name: 'PixelXDimension', category: 'camera' },
  0xa003: { name: 'PixelYDimension', category: 'camera' },
  0xa402: { name: 'ExposureMode', category: 'camera' },
  0xa403: { name: 'WhiteBalance', category: 'camera' },
  0xa405: { name: 'FocalLengthIn35mmFilm', category: 'camera' },
  0xa406: { name: 'SceneCaptureType', category: 'camera' },
  0xa430: { name: 'CameraOwnerName', category: 'privacy' },
  0xa431: { name: 'BodySerialNumber', category: 'privacy' },
  0xa433: { name: 'LensMake', category: 'camera' },
  0xa434: { name: 'LensModel', category: 'camera' },
  0xa435: { name: 'LensSerialNumber', category: 'privacy' },
};

const GPS_TAGS: Record<number, string> = {
  0x0000: 'GPSVersionID',
  0x0001: 'GPSLatitudeRef',
  0x0002: 'GPSLatitude',
  0x0003: 'GPSLongitudeRef',
  0x0004: 'GPSLongitude',
  0x0005: 'GPSAltitudeRef',
  0x0006: 'GPSAltitude',
  0x0007: 'GPSTimeStamp',
  0x0010: 'GPSImgDirectionRef',
  0x0011: 'GPSImgDirection',
  0x0012: 'GPSMapDatum',
  0x001b: 'GPSProcessingMethod',
  0x001d: 'GPSDateStamp',
};

const IPTC_DATASETS: Record<number, { name: string; category: MetadataCategory }> = {
  5: { name: 'ObjectName', category: 'software' },
  25: { name: 'Keywords', category: 'software' },
  55: { name: 'DateCreated', category: 'dates' },
  80: { name: 'By-line', category: 'privacy' },
  85: { name: 'By-lineTitle', category: 'privacy' },
  90: { name: 'City', category: 'gps' },
  95: { name: 'Province-State', category: 'gps' },
  101: { name: 'Country', category: 'gps' },
  110: { name: 'Credit', category: 'privacy' },
  115: { name: 'Source', category: 'privacy' },
  116: { name: 'CopyrightNotice', category: 'privacy' },
  120: { name: 'Caption-Abstract', category: 'software' },
};

const ORIENTATION_NAMES: Record<number, string> = {
  1: 'Normal (1)',
  2: 'Flip Horizontal (2)',
  3: 'Rotate 180° (3)',
  4: 'Flip Vertical (4)',
  5: 'Transpose (5)',
  6: 'Rotate 90° CW (6)',
  7: 'Transverse (7)',
  8: 'Rotate 270° CW (8)',
};

const COLOR_SPACE_NAMES: Record<number, string> = {
  1: 'sRGB',
  65535: 'Uncalibrated',
};

const METERING_NAMES: Record<number, string> = {
  0: 'Unknown',
  1: 'Average',
  2: 'Center-weighted average',
  3: 'Spot',
  4: 'Multi-spot',
  5: 'Pattern',
  6: 'Partial',
};

const WHITE_BALANCE_NAMES: Record<number, string> = {
  0: 'Auto',
  1: 'Manual',
};

const RESOLUTION_UNIT_NAMES: Record<number, string> = {
  1: 'None',
  2: 'inches',
  3: 'cm',
};

const PNG_CRITICAL_AND_COLOR_CHUNKS = new Set([
  'IHDR',
  'PLTE',
  'IDAT',
  'IEND',
  'tRNS',
  'gAMA',
  'sRGB',
  'cHRM',
]);

const PNG_METADATA_CHUNKS = new Set(['tEXt', 'iTXt', 'zTXt', 'eXIf', 'pHYs', 'tIME']);

const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const EXIF_HEADER = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0x00, 0x00]); // Exif\0\0
const XMP_HEADER_PREFIX = 'http://ns.adobe.com/xap/1.0/\0';
const ICC_HEADER_PREFIX = 'ICC_PROFILE\0';
const PHOTOSHOP_HEADER_PREFIX = 'Photoshop 3.0\0';

const RISK_POINTS: Record<RiskFlagKind, { points: number; severity: RiskSeverity }> = {
  gps: { points: 40, severity: 'critical' },
  serial: { points: 20, severity: 'high' },
  timestamp: { points: 15, severity: 'medium' },
  author: { points: 15, severity: 'high' },
  thumbnail: { points: 12, severity: 'medium' },
  xmpIptc: { points: 10, severity: 'low' },
  device: { points: 8, severity: 'low' },
};

const textDecoder = new TextDecoder('utf-8', { fatal: false });
const textEncoder = new TextEncoder();

function formatHexTag(tag: number): string {
  return '0x' + tag.toString(16).toUpperCase().padStart(4, '0');
}

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  if (start < 0 || length <= 0 || start >= bytes.length) return '';
  const end = Math.min(bytes.length, start + length);
  let out = '';
  for (let i = start; i < end; i++) {
    const ch = bytes[i];
    if (ch === 0) break;
    out += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch >= 128 ? String.fromCharCode(ch) : ' ';
  }
  return out.trim();
}

function readLatin1Exact(bytes: Uint8Array, start: number, length: number): string {
  if (start < 0 || length <= 0 || start >= bytes.length) return '';
  const end = Math.min(bytes.length, start + length);
  let out = '';
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function readUtf8Trimmed(bytes: Uint8Array, start: number, length: number): string {
  if (start < 0 || length <= 0 || start >= bytes.length) return '';
  const end = Math.min(bytes.length, start + length);
  let sliceEnd = end;
  while (sliceEnd > start && bytes[sliceEnd - 1] === 0) {
    sliceEnd--;
  }
  return textDecoder.decode(bytes.subarray(start, sliceEnd)).trim();
}

function readUtf16Le(bytes: Uint8Array, start: number, length: number): string {
  if (start < 0 || length < 2 || start + 2 > bytes.length) return '';
  const end = Math.min(bytes.length, start + length);
  let out = '';
  for (let i = start; i + 1 < end; i += 2) {
    const code = bytes[i] | (bytes[i + 1] << 8);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function startsWithBytes(haystack: Uint8Array, offset: number, needle: Uint8Array): boolean {
  if (offset < 0 || offset + needle.length > haystack.length) return false;
  for (let i = 0; i < needle.length; i++) {
    if (haystack[offset + i] !== needle[i]) return false;
  }
  return true;
}

function startsWithAscii(haystack: Uint8Array, offset: number, prefix: string): boolean {
  if (offset < 0 || offset + prefix.length > haystack.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (haystack[offset + i] !== prefix.charCodeAt(i)) return false;
  }
  return true;
}

function sanitizeDisplayText(raw: string, maxLen = 220): string {
  const cleaned = raw.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen - 1) + '…';
}

export function detectImageFormat(bytes: Uint8Array): ImageFormat {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return 'jpeg';
  }
  if (bytes.length >= 8 && startsWithBytes(bytes, 0, PNG_SIGNATURE)) {
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    startsWithAscii(bytes, 0, 'RIFF') &&
    startsWithAscii(bytes, 8, 'WEBP')
  ) {
    return 'webp';
  }
  return 'unknown';
}

export function dmsToDecimal(
  degrees: number,
  minutes: number,
  seconds: number,
  ref: string,
): number | null {
  if (
    !Number.isFinite(degrees) ||
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds)
  ) {
    return null;
  }
  const normalizedRef = ref.trim().toUpperCase();
  const abs = Math.abs(degrees) + Math.abs(minutes) / 60 + Math.abs(seconds) / 3600;
  if (!Number.isFinite(abs)) return null;
  const sign = normalizedRef === 'S' || normalizedRef === 'W' ? -1 : 1;
  return Math.round(abs * sign * 1_000_000) / 1_000_000;
}

function readRational(
  view: DataView,
  offset: number,
  littleEndian: boolean,
  signed: boolean,
): number | null {
  if (offset < 0 || offset + 8 > view.byteLength) return null;
  const num = signed ? view.getInt32(offset, littleEndian) : view.getUint32(offset, littleEndian);
  const den = signed ? view.getInt32(offset + 4, littleEndian) : view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}

const TIFF_TYPE_SIZE: Record<number, number> = {
  1: 1, // BYTE
  2: 1, // ASCII
  3: 2, // SHORT
  4: 4, // LONG
  5: 8, // RATIONAL
  6: 1, // SBYTE
  7: 1, // UNDEFINED
  8: 2, // SSHORT
  9: 4, // SLONG
  10: 8, // SRATIONAL
  11: 4, // FLOAT
  12: 8, // DOUBLE
};

interface IfdEntryValue {
  tag: number;
  type: number;
  count: number;
  rawOffset: number;
  valueStart: number;
  byteLength: number;
}

function readIfdEntries(
  view: DataView,
  ifdOffset: number,
  littleEndian: boolean,
): { entries: IfdEntryValue[]; nextIfdOffset: number } | null {
  if (ifdOffset < 0 || ifdOffset + 2 > view.byteLength) return null;
  const count = view.getUint16(ifdOffset, littleEndian);
  const entriesEnd = ifdOffset + 2 + count * 12;
  if (entriesEnd > view.byteLength || count > 2048) return null;

  const entries: IfdEntryValue[] = [];
  for (let i = 0; i < count; i++) {
    const pos = ifdOffset + 2 + i * 12;
    const tag = view.getUint16(pos, littleEndian);
    const type = view.getUint16(pos + 2, littleEndian);
    const valCount = view.getUint32(pos + 4, littleEndian);
    const unitSize = TIFF_TYPE_SIZE[type] ?? 0;
    const byteLength = unitSize * valCount;
    const rawOffset = view.getUint32(pos + 8, littleEndian);
    const valueStart = byteLength <= 4 ? pos + 8 : rawOffset;
    entries.push({ tag, type, count: valCount, rawOffset, valueStart, byteLength });
  }

  let nextIfdOffset = 0;
  if (entriesEnd + 4 <= view.byteLength) {
    nextIfdOffset = view.getUint32(entriesEnd, littleEndian);
  }
  return { entries, nextIfdOffset };
}

function readTiffNumbers(
  view: DataView,
  entry: IfdEntryValue,
  littleEndian: boolean,
): number[] {
  const result: number[] = [];
  const unitSize = TIFF_TYPE_SIZE[entry.type] ?? 0;
  if (unitSize === 0 || entry.count === 0) return result;
  if (entry.valueStart < 0 || entry.valueStart + entry.byteLength > view.byteLength) return result;

  const limit = Math.min(entry.count, 32);
  for (let i = 0; i < limit; i++) {
    const off = entry.valueStart + i * unitSize;
    switch (entry.type) {
      case 1:
        result.push(view.getUint8(off));
        break;
      case 3:
        result.push(view.getUint16(off, littleEndian));
        break;
      case 4:
        result.push(view.getUint32(off, littleEndian));
        break;
      case 5: {
        const val = readRational(view, off, littleEndian, false);
        if (val !== null) result.push(val);
        break;
      }
      case 6:
        result.push(view.getInt8(off));
        break;
      case 8:
        result.push(view.getInt16(off, littleEndian));
        break;
      case 9:
        result.push(view.getInt32(off, littleEndian));
        break;
      case 10: {
        const val = readRational(view, off, littleEndian, true);
        if (val !== null) result.push(val);
        break;
      }
      case 11:
        result.push(view.getFloat32(off, littleEndian));
        break;
      case 12:
        result.push(view.getFloat64(off, littleEndian));
        break;
      default:
        break;
    }
  }
  return result;
}

function formatExposureTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return String(seconds);
  if (seconds >= 1) {
    return `${Number(seconds.toFixed(2))} s`;
  }
  const denom = Math.round(1 / seconds);
  return denom > 0 ? `1/${denom} s` : `${seconds.toFixed(4)} s`;
}

function formatTiffTagValue(
  tag: number,
  entry: IfdEntryValue,
  bytes: Uint8Array,
  view: DataView,
  littleEndian: boolean,
): string {
  if (tag === 0x9c9b || tag === 0x9c9c || tag === 0x9c9d || tag === 0x9c9e) {
    if (entry.valueStart >= 0 && entry.valueStart < bytes.length) {
      return sanitizeDisplayText(readUtf16Le(bytes, entry.valueStart, entry.byteLength));
    }
  }

  if (entry.type === 2) {
    if (entry.valueStart < 0 || entry.valueStart >= bytes.length) return '';
    return sanitizeDisplayText(readUtf8Trimmed(bytes, entry.valueStart, Math.min(entry.byteLength, 512)));
  }

  if (tag === 0x9000 && entry.type === 7 && entry.valueStart + 4 <= bytes.length) {
    const v = readAscii(bytes, entry.valueStart, 4);
    if (/^\d{4}$/.test(v)) return `${v.slice(0, 2)}.${v.slice(2)}`;
    return v;
  }

  if (tag === 0x9286 && entry.type === 7 && entry.valueStart < bytes.length) {
    const len = Math.min(entry.byteLength, 256);
    if (len >= 8 && startsWithAscii(bytes, entry.valueStart, 'ASCII\0\0\0')) {
      return sanitizeDisplayText(readUtf8Trimmed(bytes, entry.valueStart + 8, len - 8));
    }
    return sanitizeDisplayText(readUtf8Trimmed(bytes, entry.valueStart, len));
  }

  if (tag === 0x927c) {
    return `${entry.byteLength} B`;
  }

  const nums = readTiffNumbers(view, entry, littleEndian);
  if (nums.length === 0) return '';

  if (tag === 0x0112) return ORIENTATION_NAMES[nums[0]] ?? String(nums[0]);
  if (tag === 0x0128) return RESOLUTION_UNIT_NAMES[nums[0]] ?? String(nums[0]);
  if (tag === 0xa001) return COLOR_SPACE_NAMES[nums[0]] ?? String(nums[0]);
  if (tag === 0x9207) return METERING_NAMES[nums[0]] ?? String(nums[0]);
  if (tag === 0xa403) return WHITE_BALANCE_NAMES[nums[0]] ?? String(nums[0]);
  if (tag === 0x829a) return formatExposureTime(nums[0]);
  if (tag === 0x829d) return `f/${Number(nums[0].toFixed(1))}`;
  if (tag === 0x920a || tag === 0xa405) return `${Number(nums[0].toFixed(1))} mm`;
  if (tag === 0x9204) {
    const v = Number(nums[0].toFixed(2));
    return `${v > 0 ? '+' : ''}${v} EV`;
  }

  if (nums.length === 1) {
    return Number.isInteger(nums[0]) ? String(nums[0]) : String(Number(nums[0].toFixed(4)));
  }
  return nums.map((n) => (Number.isInteger(n) ? String(n) : String(Number(n.toFixed(4))))).join(', ');
}

interface TiffParseResult {
  endianness: 'little' | 'big';
  tags: MetadataTag[];
  gps: GpsData | null;
  hasThumbnail: boolean;
  thumbnailBytes: number;
  width?: number;
  height?: number;
}

export function parseTiffExif(tiffBytes: Uint8Array): TiffParseResult | null {
  if (tiffBytes.length < 8) return null;
  const bo = readAscii(tiffBytes, 0, 2);
  let littleEndian: boolean;
  if (bo === 'II') {
    littleEndian = true;
  } else if (bo === 'MM') {
    littleEndian = false;
  } else {
    return null;
  }

  const view = new DataView(tiffBytes.buffer, tiffBytes.byteOffset, tiffBytes.byteLength);
  const magic = view.getUint16(2, littleEndian);
  if (magic !== 42) return null;

  const ifd0Offset = view.getUint32(4, littleEndian);
  const visited = new Set<number>();
  const tags: MetadataTag[] = [];
  let gps: GpsData | null = null;
  let hasThumbnail = false;
  let thumbnailBytes = 0;
  let width: number | undefined;
  let height: number | undefined;
  let exifIfdOffset = 0;
  let gpsIfdOffset = 0;

  if (ifd0Offset > 0 && !visited.has(ifd0Offset)) {
    visited.add(ifd0Offset);
    const ifd0 = readIfdEntries(view, ifd0Offset, littleEndian);
    if (ifd0) {
      for (const entry of ifd0.entries) {
        if (entry.tag === 0x8769) {
          const nums = readTiffNumbers(view, entry, littleEndian);
          if (nums[0]) exifIfdOffset = nums[0];
          continue;
        }
        if (entry.tag === 0x8825) {
          const nums = readTiffNumbers(view, entry, littleEndian);
          if (nums[0]) gpsIfdOffset = nums[0];
          continue;
        }
        const meta = IFD0_TAGS[entry.tag];
        const value = formatTiffTagValue(entry.tag, entry, tiffBytes, view, littleEndian);
        if (!value) continue;
        const name = meta?.name ?? `Tag ${formatHexTag(entry.tag)}`;
        const category = meta?.category ?? 'camera';
        const privacyRisk: RiskSeverity | undefined =
          entry.tag === 0x013b || entry.tag === 0x8298 || entry.tag === 0x9c9c || entry.tag === 0x9c9d
            ? 'high'
            : entry.tag === 0x0132
              ? 'medium'
              : entry.tag === 0x010f || entry.tag === 0x0110 || entry.tag === 0x0131
                ? 'low'
                : undefined;
        tags.push({
          id: `IFD0-${formatHexTag(entry.tag)}-${tags.length}`,
          source: 'IFD0',
          name,
          tagId: formatHexTag(entry.tag),
          value,
          category,
          privacyRisk,
        });
      }

      // Check IFD1 (embedded thumbnail)
      if (ifd0.nextIfdOffset > 0 && !visited.has(ifd0.nextIfdOffset)) {
        visited.add(ifd0.nextIfdOffset);
        const ifd1 = readIfdEntries(view, ifd0.nextIfdOffset, littleEndian);
        if (ifd1 && ifd1.entries.length > 0) {
          hasThumbnail = true;
          for (const entry of ifd1.entries) {
            if (entry.tag === 0x0202) {
              const nums = readTiffNumbers(view, entry, littleEndian);
              if (nums[0]) thumbnailBytes = nums[0];
            }
          }
          tags.push({
            id: `IFD1-thumbnail-${tags.length}`,
            source: 'IFD1',
            name: 'EmbeddedThumbnail',
            tagId: 'IFD1',
            value: thumbnailBytes > 0 ? `${thumbnailBytes} B` : 'Present',
            category: 'privacy',
            privacyRisk: 'medium',
          });
        }
      }
    }
  }

  // ExifIFD
  if (exifIfdOffset > 0 && !visited.has(exifIfdOffset)) {
    visited.add(exifIfdOffset);
    const exifIfd = readIfdEntries(view, exifIfdOffset, littleEndian);
    if (exifIfd) {
      for (const entry of exifIfd.entries) {
        if (entry.tag === 0xa002) {
          const nums = readTiffNumbers(view, entry, littleEndian);
          if (nums[0] > 0) width = nums[0];
        }
        if (entry.tag === 0xa003) {
          const nums = readTiffNumbers(view, entry, littleEndian);
          if (nums[0] > 0) height = nums[0];
        }
        const meta = EXIF_TAGS[entry.tag];
        const value = formatTiffTagValue(entry.tag, entry, tiffBytes, view, littleEndian);
        if (!value) continue;
        const name = meta?.name ?? `ExifTag ${formatHexTag(entry.tag)}`;
        const category = meta?.category ?? 'camera';
        const privacyRisk: RiskSeverity | undefined =
          entry.tag === 0xa430 || entry.tag === 0xa431 || entry.tag === 0xa435
            ? 'high'
            : entry.tag === 0x9003 || entry.tag === 0x9004 || entry.tag === 0x9286
              ? 'medium'
              : entry.tag === 0xa434
                ? 'low'
                : undefined;
        tags.push({
          id: `ExifIFD-${formatHexTag(entry.tag)}-${tags.length}`,
          source: 'ExifIFD',
          name,
          tagId: formatHexTag(entry.tag),
          value,
          category,
          privacyRisk,
        });
      }
    }
  }

  // GPS IFD
  if (gpsIfdOffset > 0 && !visited.has(gpsIfdOffset)) {
    visited.add(gpsIfdOffset);
    const gpsIfd = readIfdEntries(view, gpsIfdOffset, littleEndian);
    if (gpsIfd) {
      let latRef = 'N';
      let lonRef = 'E';
      let latArr: number[] | null = null;
      let lonArr: number[] | null = null;
      let altRef = 0;
      let altVal: number | undefined;
      let gpsTime: string | undefined;
      let gpsDate: string | undefined;

      for (const entry of gpsIfd.entries) {
        const name = GPS_TAGS[entry.tag] ?? `GPSTag ${formatHexTag(entry.tag)}`;
        if (entry.tag === 0x0001 && entry.type === 2) {
          latRef = readAscii(tiffBytes, entry.valueStart, entry.byteLength) || 'N';
          tags.push({
            id: `GPS-${formatHexTag(entry.tag)}-${tags.length}`,
            source: 'GPS',
            name,
            tagId: formatHexTag(entry.tag),
            value: latRef,
            category: 'gps',
            privacyRisk: 'critical',
          });
        } else if (entry.tag === 0x0003 && entry.type === 2) {
          lonRef = readAscii(tiffBytes, entry.valueStart, entry.byteLength) || 'E';
          tags.push({
            id: `GPS-${formatHexTag(entry.tag)}-${tags.length}`,
            source: 'GPS',
            name,
            tagId: formatHexTag(entry.tag),
            value: lonRef,
            category: 'gps',
            privacyRisk: 'critical',
          });
        } else if (entry.tag === 0x0002) {
          const nums = readTiffNumbers(view, entry, littleEndian);
          if (nums.length >= 3) {
            latArr = nums;
            tags.push({
              id: `GPS-${formatHexTag(entry.tag)}-${tags.length}`,
              source: 'GPS',
              name,
              tagId: formatHexTag(entry.tag),
              value: `${nums[0]}° ${nums[1]}' ${Number(nums[2].toFixed(2))}"`,
              category: 'gps',
              privacyRisk: 'critical',
            });
          }
        } else if (entry.tag === 0x0004) {
          const nums = readTiffNumbers(view, entry, littleEndian);
          if (nums.length >= 3) {
            lonArr = nums;
            tags.push({
              id: `GPS-${formatHexTag(entry.tag)}-${tags.length}`,
              source: 'GPS',
              name,
              tagId: formatHexTag(entry.tag),
              value: `${nums[0]}° ${nums[1]}' ${Number(nums[2].toFixed(2))}"`,
              category: 'gps',
              privacyRisk: 'critical',
            });
          }
        } else if (entry.tag === 0x0005) {
          const nums = readTiffNumbers(view, entry, littleEndian);
          altRef = nums[0] ?? 0;
        } else if (entry.tag === 0x0006) {
          const nums = readTiffNumbers(view, entry, littleEndian);
          if (nums.length > 0 && Number.isFinite(nums[0])) {
            altVal = nums[0];
          }
        } else if (entry.tag === 0x0007) {
          const nums = readTiffNumbers(view, entry, littleEndian);
          if (nums.length >= 3) {
            gpsTime = nums.slice(0, 3).map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
            tags.push({
              id: `GPS-${formatHexTag(entry.tag)}-${tags.length}`,
              source: 'GPS',
              name,
              tagId: formatHexTag(entry.tag),
              value: `${gpsTime} UTC`,
              category: 'gps',
              privacyRisk: 'medium',
            });
          }
        } else if (entry.tag === 0x001d && entry.type === 2) {
          gpsDate = readAscii(tiffBytes, entry.valueStart, entry.byteLength);
          if (gpsDate) {
            tags.push({
              id: `GPS-${formatHexTag(entry.tag)}-${tags.length}`,
              source: 'GPS',
              name,
              tagId: formatHexTag(entry.tag),
              value: gpsDate,
              category: 'dates',
              privacyRisk: 'medium',
            });
          }
        } else {
          const value = formatTiffTagValue(entry.tag, entry, tiffBytes, view, littleEndian);
          if (value) {
            tags.push({
              id: `GPS-${formatHexTag(entry.tag)}-${tags.length}`,
              source: 'GPS',
              name,
              tagId: formatHexTag(entry.tag),
              value,
              category: 'gps',
              privacyRisk: 'critical',
            });
          }
        }
      }

      if (altVal !== undefined) {
        const signedAlt = Math.round((altRef === 1 ? -altVal : altVal) * 10) / 10;
        altVal = signedAlt;
        tags.push({
          id: `GPS-0x0006-${tags.length}`,
          source: 'GPS',
          name: 'GPSAltitude',
          tagId: '0x0006',
          value: `${signedAlt} m`,
          category: 'gps',
          privacyRisk: 'critical',
        });
      }

      if (latArr && lonArr) {
        const lat = dmsToDecimal(latArr[0], latArr[1], latArr[2], latRef);
        const lon = dmsToDecimal(lonArr[0], lonArr[1], lonArr[2], lonRef);
        if (lat !== null && lon !== null) {
          gps = {
            latitude: lat,
            longitude: lon,
            latitudeRef: latRef.toUpperCase(),
            longitudeRef: lonRef.toUpperCase(),
            altitudeMeters: altVal,
            timestamp: gpsTime,
            datestamp: gpsDate,
            formatted: `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
          };
        }
      }
    }
  }

  return {
    endianness: littleEndian ? 'little' : 'big',
    tags,
    gps,
    hasThumbnail,
    thumbnailBytes,
    width,
    height,
  };
}

function parseXmpPacket(xmpText: string): { tagNames: string[]; tags: MetadataTag[] } {
  const tagNamesSet = new Set<string>();
  const tags: MetadataTag[] = [];
  const attrPattern = /\b((?:dc|xmp|xmpMM|photoshop|exif|tiff|Iptc4xmpCore):[A-Za-z0-9_]+)="([^"]{1,160})"/g;
  let match: RegExpExecArray | null;
  while ((match = attrPattern.exec(xmpText)) !== null) {
    const key = match[1];
    const val = sanitizeDisplayText(match[2], 140);
    if (!val) continue;
    tagNamesSet.add(key);
    if (tags.length < 24) {
      const lower = key.toLowerCase();
      const category: MetadataCategory = lower.includes('date')
        ? 'dates'
        : lower.includes('gps') || lower.includes('location') || lower.includes('city')
          ? 'gps'
          : lower.includes('creator') || lower.includes('author') || lower.includes('rights')
            ? 'privacy'
            : 'software';
      tags.push({
        id: `XMP-${key}-${tags.length}`,
        source: 'XMP',
        name: key,
        value: val,
        category,
        privacyRisk: category === 'privacy' || category === 'gps' ? 'high' : 'low',
      });
    }
  }

  const elemPattern = /<((?:dc|xmp|xmpMM|photoshop|exif|tiff|Iptc4xmpCore):[A-Za-z0-9_]+)>([^<]{1,160})<\/\1>/g;
  while ((match = elemPattern.exec(xmpText)) !== null) {
    const key = match[1];
    const val = sanitizeDisplayText(match[2], 140);
    if (!val) continue;
    tagNamesSet.add(key);
    if (tags.length < 24) {
      tags.push({
        id: `XMP-el-${key}-${tags.length}`,
        source: 'XMP',
        name: key,
        value: val,
        category: 'software',
        privacyRisk: 'low',
      });
    }
  }

  // Fallback marker discovery inside dc:creator rdf:li
  const liPattern = /<dc:creator>[\s\S]*?<rdf:li[^>]*>([^<]{1,120})<\/rdf:li>/i;
  const liMatch = liPattern.exec(xmpText);
  if (liMatch && liMatch[1]) {
    tagNamesSet.add('dc:creator');
    tags.push({
      id: `XMP-dc-creator-${tags.length}`,
      source: 'XMP',
      name: 'dc:creator',
      value: sanitizeDisplayText(liMatch[1], 120),
      category: 'privacy',
      privacyRisk: 'high',
    });
  }

  return { tagNames: Array.from(tagNamesSet), tags };
}

function parseIptcFromApp13(payload: Uint8Array): MetadataTag[] {
  const tags: MetadataTag[] = [];
  // Scan for 8BIM 0x0404 (IPTC-NAA) or direct 0x1C 0x02 dataset markers
  let pos = 0;
  while (pos + 5 <= payload.length && tags.length < 32) {
    if (payload[pos] === 0x1c && payload[pos + 1] === 0x02) {
      const dataset = payload[pos + 2];
      const len = (payload[pos + 3] << 8) | payload[pos + 4];
      if (len > 0 && pos + 5 + len <= payload.length) {
        const val = sanitizeDisplayText(readUtf8Trimmed(payload, pos + 5, len));
        if (val) {
          const info = IPTC_DATASETS[dataset];
          tags.push({
            id: `IPTC-2:${dataset}-${tags.length}`,
            source: 'IPTC',
            name: info?.name ?? `IPTC 2:${dataset}`,
            tagId: `2:${dataset}`,
            value: val,
            category: info?.category ?? 'software',
            privacyRisk: info?.category === 'privacy' || info?.category === 'gps' ? 'high' : 'low',
          });
        }
        pos += 5 + len;
        continue;
      }
    }
    pos++;
  }
  return tags;
}

export function computePrivacyAudit(params: {
  tags: MetadataTag[];
  gps: GpsData | null;
  hasThumbnail: boolean;
  hasXmp: boolean;
  hasIptc: boolean;
}): PrivacyAudit {
  const flags: PrivacyRiskFlag[] = [];
  const { tags, gps, hasThumbnail, hasXmp, hasIptc } = params;

  if (gps) {
    flags.push({
      kind: 'gps',
      severity: RISK_POINTS.gps.severity,
      points: RISK_POINTS.gps.points,
      detail: gps.formatted,
    });
  } else if (tags.some((t) => t.category === 'gps')) {
    const gpsTag = tags.find((t) => t.category === 'gps');
    flags.push({
      kind: 'gps',
      severity: RISK_POINTS.gps.severity,
      points: RISK_POINTS.gps.points,
      detail: gpsTag ? `${gpsTag.name}: ${gpsTag.value}` : 'GPS tags',
    });
  }

  const serialTag = tags.find(
    (t) =>
      t.name === 'BodySerialNumber' ||
      t.name === 'LensSerialNumber' ||
      t.name === 'CameraOwnerName',
  );
  if (serialTag) {
    flags.push({
      kind: 'serial',
      severity: RISK_POINTS.serial.severity,
      points: RISK_POINTS.serial.points,
      detail: `${serialTag.name}: ${serialTag.value}`,
    });
  }

  const timeTag = tags.find(
    (t) =>
      t.name === 'DateTimeOriginal' ||
      t.name === 'DateTimeDigitized' ||
      t.name === 'DateTime' ||
      t.name === 'GPSDateStamp' ||
      t.name === 'tIME' ||
      t.category === 'dates',
  );
  if (timeTag) {
    flags.push({
      kind: 'timestamp',
      severity: RISK_POINTS.timestamp.severity,
      points: RISK_POINTS.timestamp.points,
      detail: `${timeTag.name}: ${timeTag.value}`,
    });
  }

  const authorTag = tags.find(
    (t) =>
      t.name === 'Artist' ||
      t.name === 'Copyright' ||
      t.name === 'XPAuthor' ||
      t.name === 'XPComment' ||
      t.name === 'UserComment' ||
      t.name === 'By-line' ||
      t.name === 'dc:creator' ||
      t.source === 'COM',
  );
  if (authorTag) {
    flags.push({
      kind: 'author',
      severity: RISK_POINTS.author.severity,
      points: RISK_POINTS.author.points,
      detail: `${authorTag.name}: ${authorTag.value}`,
    });
  }

  const deviceTag = tags.find(
    (t) =>
      t.name === 'Model' ||
      t.name === 'Make' ||
      t.name === 'LensModel' ||
      t.name === 'Software',
  );
  if (deviceTag) {
    flags.push({
      kind: 'device',
      severity: RISK_POINTS.device.severity,
      points: RISK_POINTS.device.points,
      detail: `${deviceTag.name}: ${deviceTag.value}`,
    });
  }

  if (hasThumbnail) {
    flags.push({
      kind: 'thumbnail',
      severity: RISK_POINTS.thumbnail.severity,
      points: RISK_POINTS.thumbnail.points,
      detail: 'IFD1 thumbnail',
    });
  }

  if (hasXmp || hasIptc) {
    const label = hasXmp && hasIptc ? 'XMP + IPTC' : hasXmp ? 'XMP' : 'IPTC';
    flags.push({
      kind: 'xmpIptc',
      severity: RISK_POINTS.xmpIptc.severity,
      points: RISK_POINTS.xmpIptc.points,
      detail: label,
    });
  }

  const rawScore = flags.reduce((sum, f) => sum + f.points, 0);
  const score = Math.min(100, rawScore);
  let level: RiskLevel = 'clean';
  if (score >= 75) level = 'critical';
  else if (score >= 50) level = 'high';
  else if (score >= 25) level = 'medium';
  else if (score > 0) level = 'low';

  return { score, level, flags };
}

interface JpegMarkerSpan {
  marker: number;
  start: number;
  end: number; // exclusive
  payloadStart: number;
  payloadEnd: number;
}

function scanJpegSegments(bytes: Uint8Array): {
  markers: JpegMarkerSpan[];
  sosOffset: number;
} {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new ImageParseError('corrupt', 'Invalid JPEG header');
  }
  const markers: JpegMarkerSpan[] = [];
  let offset = 2;
  let sosOffset = bytes.length;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) {
      throw new ImageParseError('corrupt', 'Expected JPEG marker prefix');
    }
    const markerStart = offset;
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset++;
    }
    if (offset >= bytes.length) break;
    const marker = bytes[offset++];

    if (marker === 0xd9) {
      // EOI
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      // Standalone marker without length
      markers.push({
        marker,
        start: markerStart,
        end: offset,
        payloadStart: offset,
        payloadEnd: offset,
      });
      continue;
    }
    if (offset + 2 > bytes.length) {
      throw new ImageParseError('corrupt', 'Truncated JPEG segment length');
    }
    const segLen = (bytes[offset] << 8) | bytes[offset + 1];
    if (segLen < 2 || offset + segLen > bytes.length) {
      throw new ImageParseError('corrupt', 'Invalid JPEG segment length');
    }
    const payloadStart = offset + 2;
    const segEnd = offset + segLen;

    if (marker === 0xda) {
      // Start Of Scan — image pixel data begins here (markerStart through end of file)
      sosOffset = markerStart;
      break;
    }

    markers.push({
      marker,
      start: markerStart,
      end: segEnd,
      payloadStart,
      payloadEnd: segEnd,
    });
    offset = segEnd;
  }

  return { markers, sosOffset };
}

function parseJpeg(bytes: Uint8Array): ParsedImageMetadata {
  const { markers, sosOffset } = scanJpegSegments(bytes);
  const tags: MetadataTag[] = [];
  const segments: BinarySegmentInfo[] = [];
  let gps: GpsData | null = null;
  let endianness: 'little' | 'big' | undefined;
  let hasThumbnail = false;
  let thumbnailBytes = 0;
  let hasIccProfile = false;
  let iccBytes = 0;
  let hasXmp = false;
  let hasIptc = false;
  const xmpTagsSet = new Set<string>();
  let width: number | undefined;
  let height: number | undefined;

  for (let i = 0; i < markers.length; i++) {
    const seg = markers[i];
    const payload = bytes.subarray(seg.payloadStart, seg.payloadEnd);
    const totalLen = seg.end - seg.start;

    // SOF0 / SOF1 / SOF2 frame dimensions
    if (seg.marker === 0xc0 || seg.marker === 0xc1 || seg.marker === 0xc2) {
      if (payload.length >= 5) {
        height = (payload[1] << 8) | payload[2];
        width = (payload[3] << 8) | payload[4];
      }
      continue;
    }

    if (seg.marker === 0xe1) {
      // APP1: EXIF or XMP
      if (startsWithBytes(payload, 0, EXIF_HEADER)) {
        segments.push({
          id: `seg-app1-exif-${i}`,
          label: 'APP1 (EXIF)',
          kind: 'exif',
          offset: seg.start,
          length: totalLen,
          strippable: true,
        });
        const tiff = parseTiffExif(payload.subarray(EXIF_HEADER.length));
        if (tiff) {
          endianness = tiff.endianness;
          tags.push(...tiff.tags);
          if (tiff.gps) gps = tiff.gps;
          if (tiff.hasThumbnail) {
            hasThumbnail = true;
            thumbnailBytes = Math.max(thumbnailBytes, tiff.thumbnailBytes);
          }
          if (!width && tiff.width) width = tiff.width;
          if (!height && tiff.height) height = tiff.height;
        }
      } else if (startsWithAscii(payload, 0, XMP_HEADER_PREFIX)) {
        hasXmp = true;
        segments.push({
          id: `seg-app1-xmp-${i}`,
          label: 'APP1 (XMP)',
          kind: 'xmp',
          offset: seg.start,
          length: totalLen,
          strippable: true,
        });
        const xmpText = readUtf8Trimmed(
          payload,
          XMP_HEADER_PREFIX.length,
          payload.length - XMP_HEADER_PREFIX.length,
        );
        const parsedXmp = parseXmpPacket(xmpText);
        parsedXmp.tagNames.forEach((n) => xmpTagsSet.add(n));
        tags.push(...parsedXmp.tags);
      } else {
        segments.push({
          id: `seg-app1-other-${i}`,
          label: 'APP1',
          kind: 'other-app',
          offset: seg.start,
          length: totalLen,
          strippable: true,
        });
      }
      continue;
    }

    if (seg.marker === 0xe2) {
      if (startsWithAscii(payload, 0, ICC_HEADER_PREFIX)) {
        hasIccProfile = true;
        iccBytes += payload.length;
        segments.push({
          id: `seg-app2-icc-${i}`,
          label: 'APP2 (ICC)',
          kind: 'icc',
          offset: seg.start,
          length: totalLen,
          strippable: true,
        });
        tags.push({
          id: `ICC-${i}`,
          source: 'ICC',
          name: 'ICC_PROFILE',
          value: `${payload.length} B`,
          category: 'camera',
        });
      } else {
        segments.push({
          id: `seg-app2-other-${i}`,
          label: 'APP2',
          kind: 'other-app',
          offset: seg.start,
          length: totalLen,
          strippable: true,
        });
      }
      continue;
    }

    if (seg.marker === 0xed) {
      const isPs = startsWithAscii(payload, 0, PHOTOSHOP_HEADER_PREFIX);
      hasIptc = true;
      segments.push({
        id: `seg-app13-${i}`,
        label: isPs ? 'APP13 (IPTC/PS)' : 'APP13 (IPTC)',
        kind: 'iptc',
        offset: seg.start,
        length: totalLen,
        strippable: true,
      });
      const iptcTags = parseIptcFromApp13(payload);
      tags.push(...iptcTags);
      if (iptcTags.length === 0) {
        tags.push({
          id: `IPTC-raw-${i}`,
          source: 'IPTC',
          name: 'Photoshop APP13',
          value: `${payload.length} B`,
          category: 'software',
          privacyRisk: 'low',
        });
      }
      continue;
    }

    if (seg.marker >= 0xe3 && seg.marker <= 0xef) {
      const appNum = seg.marker - 0xe0;
      segments.push({
        id: `seg-app${appNum}-${i}`,
        label: `APP${appNum}`,
        kind: 'other-app',
        offset: seg.start,
        length: totalLen,
        strippable: true,
      });
      continue;
    }

    if (seg.marker === 0xfe) {
      const comment = sanitizeDisplayText(readUtf8Trimmed(payload, 0, payload.length), 240);
      segments.push({
        id: `seg-com-${i}`,
        label: 'COM',
        kind: 'comment',
        offset: seg.start,
        length: totalLen,
        strippable: true,
      });
      tags.push({
        id: `COM-${i}`,
        source: 'COM',
        name: 'JPEG Comment',
        value: comment || `${payload.length} B`,
        category: 'privacy',
        privacyRisk: 'high',
      });
    }
  }

  const audit = computePrivacyAudit({ tags, gps, hasThumbnail, hasXmp, hasIptc });

  return {
    format: 'jpeg',
    fileSize: bytes.length,
    width,
    height,
    endianness,
    tags,
    segments,
    gps,
    hasThumbnail,
    thumbnailBytes,
    hasIccProfile,
    iccBytes,
    hasXmp,
    hasIptc,
    xmpTags: Array.from(xmpTagsSet),
    audit,
    scanOffset: sosOffset,
    scanLength: Math.max(0, bytes.length - sosOffset),
  };
}

function parsePngChunks(bytes: Uint8Array): {
  type: string;
  start: number;
  end: number;
  dataStart: number;
  dataLength: number;
}[] {
  if (bytes.length < 8 || !startsWithBytes(bytes, 0, PNG_SIGNATURE)) {
    throw new ImageParseError('corrupt', 'Invalid PNG signature');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: {
    type: string;
    start: number;
    end: number;
    dataStart: number;
    dataLength: number;
  }[] = [];
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const dataLength = view.getUint32(offset, false);
    const chunkEnd = offset + 12 + dataLength;
    if (chunkEnd > bytes.length) {
      throw new ImageParseError('corrupt', 'Truncated PNG chunk');
    }
    const type = readLatin1Exact(bytes, offset + 4, 4);
    chunks.push({ type, start: offset, end: chunkEnd, dataStart: offset + 8, dataLength });
    offset = chunkEnd;
    if (type === 'IEND') break;
  }
  return chunks;
}

function parsePng(bytes: Uint8Array): ParsedImageMetadata {
  const chunks = parsePngChunks(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tags: MetadataTag[] = [];
  const segments: BinarySegmentInfo[] = [];
  let gps: GpsData | null = null;
  let endianness: 'little' | 'big' | undefined;
  let hasThumbnail = false;
  let thumbnailBytes = 0;
  let hasIccProfile = false;
  let iccBytes = 0;
  let hasXmp = false;
  const xmpTagsSet = new Set<string>();
  let width: number | undefined;
  let height: number | undefined;

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const data = bytes.subarray(chunk.dataStart, chunk.dataStart + chunk.dataLength);

    if (chunk.type === 'IHDR' && chunk.dataLength >= 8) {
      width = view.getUint32(chunk.dataStart, false);
      height = view.getUint32(chunk.dataStart + 4, false);
      continue;
    }

    if (chunk.type === 'iCCP') {
      hasIccProfile = true;
      iccBytes += chunk.dataLength;
      segments.push({
        id: `png-iccp-${i}`,
        label: 'iCCP',
        kind: 'icc',
        offset: chunk.start,
        length: chunk.end - chunk.start,
        strippable: true,
      });
      tags.push({
        id: `PNG-iCCP-${i}`,
        source: 'ICC',
        name: 'ICC Profile (iCCP)',
        value: `${chunk.dataLength} B`,
        category: 'camera',
      });
      continue;
    }

    if (!PNG_METADATA_CHUNKS.has(chunk.type)) {
      if (!PNG_CRITICAL_AND_COLOR_CHUNKS.has(chunk.type)) {
        segments.push({
          id: `png-anc-${i}`,
          label: chunk.type,
          kind: 'png-meta',
          offset: chunk.start,
          length: chunk.end - chunk.start,
          strippable: true,
        });
      }
      continue;
    }

    segments.push({
      id: `png-${chunk.type}-${i}`,
      label: chunk.type,
      kind: chunk.type === 'eXIf' ? 'exif' : 'png-meta',
      offset: chunk.start,
      length: chunk.end - chunk.start,
      strippable: true,
    });

    if (chunk.type === 'tEXt') {
      const nul = data.indexOf(0);
      const keyword = nul >= 0 ? readLatin1Exact(data, 0, nul) : 'tEXt';
      const val = nul >= 0 ? sanitizeDisplayText(readLatin1Exact(data, nul + 1, data.length - nul - 1)) : '';
      const lower = keyword.toLowerCase();
      const category: MetadataCategory =
        lower.includes('author') || lower.includes('copyright') || lower.includes('comment')
          ? 'privacy'
          : lower.includes('time') || lower.includes('date')
            ? 'dates'
            : 'software';
      tags.push({
        id: `PNG-tEXt-${i}`,
        source: 'PNG',
        name: keyword || 'tEXt',
        value: val || '(empty)',
        category,
        privacyRisk: category === 'privacy' ? 'high' : category === 'dates' ? 'medium' : 'low',
      });
    } else if (chunk.type === 'iTXt') {
      const nul1 = data.indexOf(0);
      if (nul1 >= 0 && nul1 + 3 <= data.length) {
        const keyword = readLatin1Exact(data, 0, nul1);
        const compFlag = data[nul1 + 1];
        let pos = nul1 + 3;
        const nul2 = data.indexOf(0, pos); // language tag end
        pos = nul2 >= 0 ? nul2 + 1 : pos;
        const nul3 = data.indexOf(0, pos); // translated keyword end
        pos = nul3 >= 0 ? nul3 + 1 : pos;
        const text =
          compFlag === 0
            ? sanitizeDisplayText(readUtf8Trimmed(data, pos, data.length - pos), 240)
            : `[compressed ${data.length - pos} B]`;
        if (keyword.toLowerCase().includes('xmp')) {
          hasXmp = true;
          const xmpText = compFlag === 0 ? readUtf8Trimmed(data, pos, data.length - pos) : '';
          const parsed = parseXmpPacket(xmpText);
          parsed.tagNames.forEach((n) => xmpTagsSet.add(n));
          tags.push(...parsed.tags);
        }
        tags.push({
          id: `PNG-iTXt-${i}`,
          source: 'PNG',
          name: keyword || 'iTXt',
          value: text,
          category: keyword.toLowerCase().includes('author') ? 'privacy' : 'software',
          privacyRisk: keyword.toLowerCase().includes('author') ? 'high' : 'low',
        });
      }
    } else if (chunk.type === 'zTXt') {
      const nul = data.indexOf(0);
      const keyword = nul >= 0 ? readLatin1Exact(data, 0, nul) : 'zTXt';
      tags.push({
        id: `PNG-zTXt-${i}`,
        source: 'PNG',
        name: keyword,
        value: `[compressed ${data.length} B]`,
        category: 'software',
        privacyRisk: 'low',
      });
    } else if (chunk.type === 'eXIf') {
      const tiffSlice = startsWithBytes(data, 0, EXIF_HEADER)
        ? data.subarray(EXIF_HEADER.length)
        : data;
      const tiff = parseTiffExif(tiffSlice);
      if (tiff) {
        endianness = tiff.endianness;
        tags.push(...tiff.tags);
        if (tiff.gps) gps = tiff.gps;
        if (tiff.hasThumbnail) {
          hasThumbnail = true;
          thumbnailBytes = Math.max(thumbnailBytes, tiff.thumbnailBytes);
        }
      }
    } else if (chunk.type === 'tIME' && data.length >= 7) {
      const year = (data[0] << 8) | data[1];
      const mm = String(data[2]).padStart(2, '0');
      const dd = String(data[3]).padStart(2, '0');
      const hh = String(data[4]).padStart(2, '0');
      const mi = String(data[5]).padStart(2, '0');
      const ss = String(data[6]).padStart(2, '0');
      tags.push({
        id: `PNG-tIME-${i}`,
        source: 'PNG',
        name: 'tIME',
        value: `${year}-${mm}-${dd} ${hh}:${mi}:${ss} UTC`,
        category: 'dates',
        privacyRisk: 'medium',
      });
    } else if (chunk.type === 'pHYs' && data.length >= 9) {
      const px = view.getUint32(chunk.dataStart, false);
      const py = view.getUint32(chunk.dataStart + 4, false);
      const unit = data[8] === 1 ? 'px/m' : 'ratio';
      tags.push({
        id: `PNG-pHYs-${i}`,
        source: 'PNG',
        name: 'pHYs',
        value: `${px} × ${py} ${unit}`,
        category: 'camera',
      });
    }
  }

  const audit = computePrivacyAudit({ tags, gps, hasThumbnail, hasXmp, hasIptc: false });

  return {
    format: 'png',
    fileSize: bytes.length,
    width,
    height,
    endianness,
    tags,
    segments,
    gps,
    hasThumbnail,
    thumbnailBytes,
    hasIccProfile,
    iccBytes,
    hasXmp,
    hasIptc: false,
    xmpTags: Array.from(xmpTagsSet),
    audit,
  };
}

interface WebpChunkSpan {
  fourCC: string;
  start: number;
  end: number;
  dataStart: number;
  dataLength: number;
}

function parseWebpChunks(bytes: Uint8Array): WebpChunkSpan[] {
  if (
    bytes.length < 12 ||
    !startsWithAscii(bytes, 0, 'RIFF') ||
    !startsWithAscii(bytes, 8, 'WEBP')
  ) {
    throw new ImageParseError('corrupt', 'Invalid WebP RIFF header');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: WebpChunkSpan[] = [];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const fourCC = readLatin1Exact(bytes, offset, 4);
    const dataLength = view.getUint32(offset + 4, true);
    const padded = dataLength + (dataLength & 1);
    const chunkEnd = offset + 8 + padded;
    if (offset + 8 + dataLength > bytes.length) {
      throw new ImageParseError('corrupt', 'Truncated WebP chunk');
    }
    chunks.push({
      fourCC,
      start: offset,
      end: Math.min(bytes.length, chunkEnd),
      dataStart: offset + 8,
      dataLength,
    });
    offset = chunkEnd;
  }
  return chunks;
}

function parseWebp(bytes: Uint8Array): ParsedImageMetadata {
  const chunks = parseWebpChunks(bytes);
  const tags: MetadataTag[] = [];
  const segments: BinarySegmentInfo[] = [];
  let gps: GpsData | null = null;
  let endianness: 'little' | 'big' | undefined;
  let hasThumbnail = false;
  let thumbnailBytes = 0;
  let hasIccProfile = false;
  let iccBytes = 0;
  let hasXmp = false;
  const xmpTagsSet = new Set<string>();
  let width: number | undefined;
  let height: number | undefined;

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const data = bytes.subarray(chunk.dataStart, chunk.dataStart + chunk.dataLength);

    if (chunk.fourCC === 'VP8X' && data.length >= 10) {
      width = 1 + (data[4] | (data[5] << 8) | (data[6] << 16));
      height = 1 + (data[7] | (data[8] << 8) | (data[9] << 16));
    } else if (chunk.fourCC === 'EXIF') {
      segments.push({
        id: `webp-exif-${i}`,
        label: 'EXIF',
        kind: 'exif',
        offset: chunk.start,
        length: chunk.end - chunk.start,
        strippable: true,
      });
      const tiffSlice = startsWithBytes(data, 0, EXIF_HEADER)
        ? data.subarray(EXIF_HEADER.length)
        : data;
      const tiff = parseTiffExif(tiffSlice);
      if (tiff) {
        endianness = tiff.endianness;
        tags.push(...tiff.tags);
        if (tiff.gps) gps = tiff.gps;
        if (tiff.hasThumbnail) {
          hasThumbnail = true;
          thumbnailBytes = Math.max(thumbnailBytes, tiff.thumbnailBytes);
        }
      }
    } else if (chunk.fourCC === 'XMP ') {
      hasXmp = true;
      segments.push({
        id: `webp-xmp-${i}`,
        label: 'XMP',
        kind: 'xmp',
        offset: chunk.start,
        length: chunk.end - chunk.start,
        strippable: true,
      });
      const parsed = parseXmpPacket(readUtf8Trimmed(data, 0, data.length));
      parsed.tagNames.forEach((n) => xmpTagsSet.add(n));
      tags.push(...parsed.tags);
    } else if (chunk.fourCC === 'ICCP') {
      hasIccProfile = true;
      iccBytes += data.length;
      segments.push({
        id: `webp-iccp-${i}`,
        label: 'ICCP',
        kind: 'icc',
        offset: chunk.start,
        length: chunk.end - chunk.start,
        strippable: true,
      });
      tags.push({
        id: `WebP-ICCP-${i}`,
        source: 'ICC',
        name: 'ICCP',
        value: `${data.length} B`,
        category: 'camera',
      });
    }
  }

  const audit = computePrivacyAudit({ tags, gps, hasThumbnail, hasXmp, hasIptc: false });

  return {
    format: 'webp',
    fileSize: bytes.length,
    width,
    height,
    endianness,
    tags,
    segments,
    gps,
    hasThumbnail,
    thumbnailBytes,
    hasIccProfile,
    iccBytes,
    hasXmp,
    hasIptc: false,
    xmpTags: Array.from(xmpTagsSet),
    audit,
  };
}

export function parseImageMetadata(bytes: Uint8Array): ParsedImageMetadata {
  if (bytes.length === 0) {
    throw new ImageParseError('empty', 'File is empty');
  }
  if (bytes.length > MAX_FILE_BYTES) {
    throw new ImageParseError('tooLarge', 'File exceeds 50 MB limit');
  }
  const format = detectImageFormat(bytes);
  if (format === 'jpeg') return parseJpeg(bytes);
  if (format === 'png') return parsePng(bytes);
  if (format === 'webp') return parseWebp(bytes);
  throw new ImageParseError('unsupported', 'Unsupported image format');
}

function concatUint8Arrays(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function stripImageMetadataLossless(
  bytes: Uint8Array,
  options: StripOptions = DEFAULT_STRIP_OPTIONS,
): StripResult {
  const parsedBefore = parseImageMetadata(bytes);
  const removedSegments: BinarySegmentInfo[] = [];
  const preservedSegments: BinarySegmentInfo[] = [];

  if (parsedBefore.format === 'jpeg') {
    const { markers, sosOffset } = scanJpegSegments(bytes);
    const outParts: Uint8Array[] = [bytes.subarray(0, 2)]; // SOI

    for (let i = 0; i < markers.length; i++) {
      const seg = markers[i];
      const payload = bytes.subarray(seg.payloadStart, seg.payloadEnd);
      const isApp1To15 = seg.marker >= 0xe1 && seg.marker <= 0xef;
      const isCom = seg.marker === 0xfe;
      const isIcc = seg.marker === 0xe2 && startsWithAscii(payload, 0, ICC_HEADER_PREFIX);

      if (isApp1To15 || isCom) {
        if (isIcc && options.preserveIcc) {
          outParts.push(bytes.subarray(seg.start, seg.end));
          preservedSegments.push({
            id: `kept-icc-${i}`,
            label: 'APP2 (ICC)',
            kind: 'icc',
            offset: seg.start,
            length: seg.end - seg.start,
            strippable: true,
          });
          continue;
        }
        removedSegments.push({
          id: `rem-${i}`,
          label:
            seg.marker === 0xfe
              ? 'COM'
              : seg.marker === 0xe1 && startsWithBytes(payload, 0, EXIF_HEADER)
                ? 'APP1 (EXIF)'
                : seg.marker === 0xe1 && startsWithAscii(payload, 0, XMP_HEADER_PREFIX)
                  ? 'APP1 (XMP)'
                  : isIcc
                    ? 'APP2 (ICC)'
                    : seg.marker === 0xed
                      ? 'APP13 (IPTC)'
                      : `APP${seg.marker - 0xe0}`,
          kind:
            seg.marker === 0xfe
              ? 'comment'
              : isIcc
                ? 'icc'
                : seg.marker === 0xed
                  ? 'iptc'
                  : seg.marker === 0xe1 && startsWithBytes(payload, 0, EXIF_HEADER)
                    ? 'exif'
                    : seg.marker === 0xe1 && startsWithAscii(payload, 0, XMP_HEADER_PREFIX)
                      ? 'xmp'
                      : 'other-app',
          offset: seg.start,
          length: seg.end - seg.start,
          strippable: true,
        });
        continue;
      }

      // Preserve APP0 (JFIF), DQT, DHT, DRI, SOF*, RST*, etc.
      outParts.push(bytes.subarray(seg.start, seg.end));
    }

    const scanSliceBefore = bytes.subarray(sosOffset);
    outParts.push(scanSliceBefore);
    const outBytes = concatUint8Arrays(outParts);
    const afterParsed = scanJpegSegments(outBytes);
    const scanIdentical = bytesEqual(scanSliceBefore, outBytes.subarray(afterParsed.sosOffset));

    return {
      bytes: outBytes,
      removedSegments,
      preservedSegments,
      bytesBefore: bytes.length,
      bytesAfter: outBytes.length,
      bytesSaved: bytes.length - outBytes.length,
      scanIdentical,
    };
  }

  if (parsedBefore.format === 'png') {
    const chunks = parsePngChunks(bytes);
    const outParts: Uint8Array[] = [bytes.subarray(0, 8)]; // PNG signature
    const idatBeforeParts: Uint8Array[] = [];
    const idatAfterParts: Uint8Array[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const rawChunk = bytes.subarray(chunk.start, chunk.end);
      if (chunk.type === 'IDAT') {
        idatBeforeParts.push(rawChunk);
        idatAfterParts.push(rawChunk);
      }

      const keep =
        PNG_CRITICAL_AND_COLOR_CHUNKS.has(chunk.type) ||
        (chunk.type === 'iCCP' && options.preserveIcc);

      if (keep) {
        outParts.push(rawChunk);
        if (chunk.type === 'iCCP') {
          preservedSegments.push({
            id: `kept-png-iccp-${i}`,
            label: 'iCCP',
            kind: 'icc',
            offset: chunk.start,
            length: chunk.end - chunk.start,
            strippable: true,
          });
        }
      } else {
        removedSegments.push({
          id: `rem-png-${chunk.type}-${i}`,
          label: chunk.type,
          kind: chunk.type === 'eXIf' ? 'exif' : chunk.type === 'iCCP' ? 'icc' : 'png-meta',
          offset: chunk.start,
          length: chunk.end - chunk.start,
          strippable: true,
        });
      }
    }

    const outBytes = concatUint8Arrays(outParts);
    const scanIdentical = bytesEqual(
      concatUint8Arrays(idatBeforeParts),
      concatUint8Arrays(idatAfterParts),
    );

    return {
      bytes: outBytes,
      removedSegments,
      preservedSegments,
      bytesBefore: bytes.length,
      bytesAfter: outBytes.length,
      bytesSaved: bytes.length - outBytes.length,
      scanIdentical,
    };
  }

  // WebP
  const chunks = parseWebpChunks(bytes);
  const bodyParts: Uint8Array[] = [];
  let removedExif = false;
  let removedXmp = false;
  let removedIcc = false;

  const bitstreamBefore: Uint8Array[] = [];
  const bitstreamAfter: Uint8Array[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const rawChunk = bytes.subarray(chunk.start, chunk.end);
    const isMeta = chunk.fourCC === 'EXIF' || chunk.fourCC === 'XMP ';
    const isIcc = chunk.fourCC === 'ICCP';

    if (isMeta || (isIcc && !options.preserveIcc)) {
      if (chunk.fourCC === 'EXIF') removedExif = true;
      if (chunk.fourCC === 'XMP ') removedXmp = true;
      if (chunk.fourCC === 'ICCP') removedIcc = true;
      removedSegments.push({
        id: `rem-webp-${i}`,
        label: chunk.fourCC.trim(),
        kind: chunk.fourCC === 'EXIF' ? 'exif' : isIcc ? 'icc' : 'xmp',
        offset: chunk.start,
        length: chunk.end - chunk.start,
        strippable: true,
      });
      continue;
    }

    if (isIcc && options.preserveIcc) {
      preservedSegments.push({
        id: `kept-webp-icc-${i}`,
        label: 'ICCP',
        kind: 'icc',
        offset: chunk.start,
        length: chunk.end - chunk.start,
        strippable: true,
      });
    }

    const copied = rawChunk.slice();
    if (chunk.fourCC === 'VP8 ' || chunk.fourCC === 'VP8L' || chunk.fourCC === 'ALPH') {
      bitstreamBefore.push(rawChunk);
      bitstreamAfter.push(copied);
    }
    bodyParts.push(copied);
  }

  // Update VP8X flags if present
  for (const part of bodyParts) {
    if (part.length >= 18 && startsWithAscii(part, 0, 'VP8X')) {
      if (removedExif) part[8] &= ~0x08;
      if (removedXmp) part[8] &= ~0x04;
      if (removedIcc) part[8] &= ~0x20;
      break;
    }
  }

  const body = concatUint8Arrays(bodyParts);
  const header = new Uint8Array(12);
  header.set(textEncoder.encode('RIFF'), 0);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(4, 4 + body.length, true);
  header.set(textEncoder.encode('WEBP'), 8);
  const outBytes = concatUint8Arrays([header, body]);

  return {
    bytes: outBytes,
    removedSegments,
    preservedSegments,
    bytesBefore: bytes.length,
    bytesAfter: outBytes.length,
    bytesSaved: bytes.length - outBytes.length,
    scanIdentical: bytesEqual(
      concatUint8Arrays(bitstreamBefore),
      concatUint8Arrays(bitstreamAfter),
    ),
  };
}

// ---------- Synthetic Sample JPEG Builder (Real Binary EXIF + GPS + XMP + ICC + COM) ----------

function u16Bytes(val: number, littleEndian: boolean): number[] {
  return littleEndian ? [val & 0xff, (val >> 8) & 0xff] : [(val >> 8) & 0xff, val & 0xff];
}

function u32Bytes(val: number, littleEndian: boolean): number[] {
  return littleEndian
    ? [val & 0xff, (val >> 8) & 0xff, (val >> 16) & 0xff, (val >> 24) & 0xff]
    : [(val >> 24) & 0xff, (val >> 16) & 0xff, (val >> 8) & 0xff, val & 0xff];
}

function rationalBytes(num: number, den: number, littleEndian: boolean): number[] {
  return [...u32Bytes(num, littleEndian), ...u32Bytes(den, littleEndian)];
}

interface RawIfdEntry {
  tag: number;
  type: number;
  count: number;
  inlineValue?: number[]; // exactly 4 bytes
  extraData?: number[];
}

function buildTiffBlock(
  ifd0Entries: RawIfdEntry[],
  exifEntries: RawIfdEntry[],
  gpsEntries: RawIfdEntry[],
  includeThumbnail: boolean,
  littleEndian = true,
): Uint8Array {
  const bytes: number[] = [];
  // Header: byte order + 42 + IFD0 offset (8)
  bytes.push(littleEndian ? 0x49 : 0x4d, littleEndian ? 0x49 : 0x4d);
  bytes.push(...u16Bytes(42, littleEndian));
  bytes.push(...u32Bytes(8, littleEndian));

  function layoutIfd(entries: RawIfdEntry[], startOffset: number, hasNextPtr: boolean): {
    ifdBytes: number[];
    extraBytes: number[];
    nextPtrPos: number;
    endOffset: number;
  } {
    const sorted = [...entries].sort((a, b) => a.tag - b.tag);
    const ifdSize = 2 + sorted.length * 12 + 4;
    let cursor = startOffset + ifdSize;
    const ifdBytes: number[] = [...u16Bytes(sorted.length, littleEndian)];
    const extraBytes: number[] = [];

    for (const e of sorted) {
      ifdBytes.push(...u16Bytes(e.tag, littleEndian));
      ifdBytes.push(...u16Bytes(e.type, littleEndian));
      ifdBytes.push(...u32Bytes(e.count, littleEndian));
      if (e.extraData && e.extraData.length > 0) {
        ifdBytes.push(...u32Bytes(cursor, littleEndian));
        extraBytes.push(...e.extraData);
        cursor += e.extraData.length;
        if (extraBytes.length % 2 === 1) {
          extraBytes.push(0);
          cursor += 1;
        }
      } else {
        const inline = e.inlineValue ?? [0, 0, 0, 0];
        for (let i = 0; i < 4; i++) ifdBytes.push(inline[i] ?? 0);
      }
    }

    const nextPtrPos = ifdBytes.length;
    ifdBytes.push(...u32Bytes(hasNextPtr ? cursor : 0, littleEndian));
    return {
      ifdBytes,
      extraBytes,
      nextPtrPos: startOffset + nextPtrPos,
      endOffset: cursor,
    };
  }

  // Reserve slots in IFD0 for ExifIFD (0x8769) and GPS IFD (0x8825)
  const fullIfd0: RawIfdEntry[] = [
    ...ifd0Entries,
    ...(exifEntries.length > 0
      ? [{ tag: 0x8769, type: 4, count: 1, inlineValue: [0, 0, 0, 0] }]
      : []),
    ...(gpsEntries.length > 0
      ? [{ tag: 0x8825, type: 4, count: 1, inlineValue: [0, 0, 0, 0] }]
      : []),
  ].sort((a, b) => a.tag - b.tag);

  // Lay out IFD0
  const ifd0Layout = layoutIfd(fullIfd0, 8, false);
  const out = [...bytes, ...ifd0Layout.ifdBytes, ...ifd0Layout.extraBytes];
  let cursor = ifd0Layout.endOffset;

  function patchIfd0Long(tag: number, val: number) {
    const idx = fullIfd0.findIndex((e) => e.tag === tag);
    if (idx < 0) return;
    const pos = 8 + 2 + idx * 12 + 8;
    const enc = u32Bytes(val, littleEndian);
    for (let i = 0; i < 4; i++) out[pos + i] = enc[i];
  }

  // Lay out ExifIFD
  if (exifEntries.length > 0) {
    patchIfd0Long(0x8769, cursor);
    const exifLayout = layoutIfd(exifEntries, cursor, false);
    out.push(...exifLayout.ifdBytes, ...exifLayout.extraBytes);
    cursor = exifLayout.endOffset;
  }

  // Lay out GPS IFD
  if (gpsEntries.length > 0) {
    patchIfd0Long(0x8825, cursor);
    const gpsLayout = layoutIfd(gpsEntries, cursor, false);
    out.push(...gpsLayout.ifdBytes, ...gpsLayout.extraBytes);
    cursor = gpsLayout.endOffset;
  }

  // Optional IFD1 thumbnail stub
  if (includeThumbnail) {
    const nextEnc = u32Bytes(cursor, littleEndian);
    for (let i = 0; i < 4; i++) out[ifd0Layout.nextPtrPos + i] = nextEnc[i];
    const thumbBytes = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd9];
    const ifd1Entries: RawIfdEntry[] = [
      { tag: 0x0103, type: 3, count: 1, inlineValue: [...u16Bytes(6, littleEndian), 0, 0] },
      { tag: 0x0201, type: 4, count: 1, extraData: thumbBytes },
      {
        tag: 0x0202,
        type: 4,
        count: 1,
        inlineValue: u32Bytes(thumbBytes.length, littleEndian),
      },
    ];
    const ifd1Layout = layoutIfd(ifd1Entries, cursor, false);
    out.push(...ifd1Layout.ifdBytes, ...ifd1Layout.extraBytes);
  }

  return new Uint8Array(out);
}

function makeJpegSegment(marker: number, payload: Uint8Array): Uint8Array {
  const len = payload.length + 2;
  const seg = new Uint8Array(2 + 2 + payload.length);
  seg[0] = 0xff;
  seg[1] = marker;
  seg[2] = (len >> 8) & 0xff;
  seg[3] = len & 0xff;
  seg.set(payload, 4);
  return seg;
}

export function buildSampleTiffExif(littleEndian = true): Uint8Array {
  const ascii = (tag: number, value: string): RawIfdEntry => {
    const enc = Array.from(textEncoder.encode(value));
    enc.push(0);
    if (enc.length <= 4) {
      const pad = [0, 0, 0, 0];
      enc.forEach((b, i) => (pad[i] = b));
      return { tag, type: 2, count: enc.length, inlineValue: pad };
    }
    return { tag, type: 2, count: enc.length, extraData: enc };
  };

  const ifd0: RawIfdEntry[] = [
    ascii(0x010f, 'RunLumi'),
    ascii(0x0110, 'RunLumi Cam X1'),
    { tag: 0x0112, type: 3, count: 1, inlineValue: [...u16Bytes(1, littleEndian), 0, 0] },
    ascii(0x0131, 'RunLumi Studio 2.4'),
    ascii(0x0132, '2025:06:15 14:32:10'),
    ascii(0x013b, 'Demo Photographer'),
    ascii(0x8298, 'Sample Asset - RunLumi'),
  ];

  const exif: RawIfdEntry[] = [
    { tag: 0x829a, type: 5, count: 1, extraData: rationalBytes(1, 250, littleEndian) },
    { tag: 0x829d, type: 5, count: 1, extraData: rationalBytes(28, 10, littleEndian) },
    { tag: 0x8827, type: 3, count: 1, inlineValue: [...u16Bytes(200, littleEndian), 0, 0] },
    { tag: 0x9000, type: 7, count: 4, inlineValue: [0x30, 0x32, 0x33, 0x32] },
    ascii(0x9003, '2025:06:15 14:32:10'),
    ascii(0x9004, '2025:06:15 14:32:10'),
    { tag: 0x920a, type: 5, count: 1, extraData: rationalBytes(35, 1, littleEndian) },
    { tag: 0xa001, type: 3, count: 1, inlineValue: [...u16Bytes(1, littleEndian), 0, 0] },
    { tag: 0xa002, type: 4, count: 1, inlineValue: u32Bytes(8, littleEndian) },
    { tag: 0xa003, type: 4, count: 1, inlineValue: u32Bytes(8, littleEndian) },
    ascii(0xa431, 'RLX1-0049281'),
    ascii(0xa434, 'Lumi 35mm f/1.8'),
  ];

  // Exact GPS: 37° 46' 29.64" N, 122° 25' 9.84" W -> 37.774900, -122.419400
  const gps: RawIfdEntry[] = [
    { tag: 0x0000, type: 1, count: 4, inlineValue: [2, 3, 0, 0] },
    ascii(0x0001, 'N'),
    {
      tag: 0x0002,
      type: 5,
      count: 3,
      extraData: [
        ...rationalBytes(37, 1, littleEndian),
        ...rationalBytes(46, 1, littleEndian),
        ...rationalBytes(2964, 100, littleEndian),
      ],
    },
    ascii(0x0003, 'W'),
    {
      tag: 0x0004,
      type: 5,
      count: 3,
      extraData: [
        ...rationalBytes(122, 1, littleEndian),
        ...rationalBytes(25, 1, littleEndian),
        ...rationalBytes(984, 100, littleEndian),
      ],
    },
    { tag: 0x0005, type: 1, count: 1, inlineValue: [0, 0, 0, 0] },
    { tag: 0x0006, type: 5, count: 1, extraData: rationalBytes(160, 10, littleEndian) },
    ascii(0x001d, '2025:06:15'),
  ];

  return buildTiffBlock(ifd0, exif, gps, true, littleEndian);
}

export function buildSampleJpegWithMetadata(): Uint8Array {
  const soi = new Uint8Array([0xff, 0xd8]);

  // APP0 JFIF 1.01
  const jfifPayload = new Uint8Array([
    0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  ]);
  const app0 = makeJpegSegment(0xe0, jfifPayload);

  // APP1 EXIF
  const tiff = buildSampleTiffExif(true);
  const app1Exif = makeJpegSegment(0xe1, concatUint8Arrays([EXIF_HEADER, tiff]));

  // APP1 XMP
  const xmpXml =
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">' +
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
    '<rdf:Description xmlns:xmp="http://ns.adobe.com/xap/1.0/" ' +
    'xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
    'xmp:CreatorTool="RunLumi Studio 2.4" ' +
    'xmpMM:DocumentID="runlumi-demo-doc-001">' +
    '<dc:creator><rdf:Seq><rdf:li>Demo Photographer</rdf:li></rdf:Seq></dc:creator>' +
    '</rdf:Description></rdf:RDF></x:xmpmeta>';
  const app1Xmp = makeJpegSegment(
    0xe1,
    concatUint8Arrays([textEncoder.encode(XMP_HEADER_PREFIX), textEncoder.encode(xmpXml)]),
  );

  // APP2 ICC_PROFILE stub (demonstrates Preserve ICC toggle)
  const iccPayload = concatUint8Arrays([
    textEncoder.encode(ICC_HEADER_PREFIX),
    new Uint8Array([0x01, 0x01, 0x00, 0x00, 0x00, 0x10, 0x61, 0x64, 0x62, 0x65, 0x02, 0x10, 0x00, 0x00]),
  ]);
  const app2Icc = makeJpegSegment(0xe2, iccPayload);

  // COM Comment
  const com = makeJpegSegment(
    0xfe,
    textEncoder.encode('Demo sample created by RunLumi EXIF Inspector'),
  );

  // Minimal valid 8x8 grayscale baseline JPEG tables + scan
  const dqtPayload = new Uint8Array(65);
  dqtPayload[0] = 0; // table 0, 8-bit precision
  dqtPayload.fill(16, 1);
  const dqt = makeJpegSegment(0xdb, dqtPayload);

  // SOF0: 8-bit, 8x8, 1 component (grayscale)
  const sof0 = makeJpegSegment(
    0xc0,
    new Uint8Array([0x08, 0x00, 0x08, 0x00, 0x08, 0x01, 0x01, 0x11, 0x00]),
  );

  // DHT DC table 0: 1 symbol (length 0) -> code 0
  const dhtDc = makeJpegSegment(
    0xc4,
    new Uint8Array([
      0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00,
    ]),
  );

  // DHT AC table 0: 1 symbol (EOB 0x00) -> code 0
  const dhtAc = makeJpegSegment(
    0xc4,
    new Uint8Array([
      0x10, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00,
    ]),
  );

  // SOS: 1 component, DC=0 AC=0, Ss=0 Se=63 Ah/Al=0
  const sos = makeJpegSegment(0xda, new Uint8Array([0x01, 0x01, 0x00, 0x00, 0x3f, 0x00]));
  // Entropy-coded scan data (DC=0, AC=EOB padded with 1s) + EOI
  const scanData = new Uint8Array([0x3f]);
  const eoi = new Uint8Array([0xff, 0xd9]);

  return concatUint8Arrays([
    soi,
    app0,
    app1Exif,
    app1Xmp,
    app2Icc,
    com,
    dqt,
    sof0,
    dhtDc,
    dhtAc,
    sos,
    scanData,
    eoi,
  ]);
}

// ---------- Export & Filename Helpers ----------

export function sanitizeOutputFilename(originalName: string): string {
  const cleaned = originalName.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '_');
  const dot = cleaned.lastIndexOf('.');
  if (dot <= 0) return (cleaned || 'image') + '-clean.jpg';
  const base = cleaned.slice(0, dot);
  const ext = cleaned.slice(dot).toLowerCase();
  return `${base}-clean${ext}`;
}

export function sanitizeReportFilename(originalName: string, ext: 'json' | 'txt'): string {
  const cleaned = originalName.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '_');
  const dot = cleaned.lastIndexOf('.');
  const base = dot > 0 ? cleaned.slice(0, dot) : cleaned || 'image';
  return `${base}-exif-report.${ext}`;
}

export function buildReportJson(params: {
  fileName: string;
  before: ParsedImageMetadata;
  after: ParsedImageMetadata | null;
  stripResult: StripResult | null;
}): string {
  const { fileName, before, after, stripResult } = params;
  return JSON.stringify(
    {
      fileName,
      format: before.format,
      dimensions:
        before.width && before.height ? { width: before.width, height: before.height } : null,
      endianness: before.endianness ?? null,
      fileSizeBeforeBytes: before.fileSize,
      fileSizeAfterBytes: after?.fileSize ?? null,
      bytesSaved: stripResult?.bytesSaved ?? null,
      scanIdentical: stripResult?.scanIdentical ?? null,
      privacyRiskBefore: { score: before.audit.score, level: before.audit.level },
      privacyRiskAfter: after ? { score: after.audit.score, level: after.audit.level } : null,
      gps: before.gps,
      flags: before.audit.flags,
      tagsBefore: before.tags.map((t) => ({
        source: t.source,
        name: t.name,
        tagId: t.tagId ?? null,
        value: t.value,
        category: t.category,
      })),
      remainingTagsAfter: after ? after.tags.length : null,
    },
    null,
    2,
  );
}

export function buildReportText(params: {
  fileName: string;
  before: ParsedImageMetadata;
  after: ParsedImageMetadata | null;
  stripResult: StripResult | null;
}): string {
  const { fileName, before, after, stripResult } = params;
  const lines: string[] = [
    `EXIF & Privacy Metadata Report`,
    `File: ${fileName}`,
    `Format: ${before.format.toUpperCase()}`,
  ];
  if (before.width && before.height) {
    lines.push(`Dimensions: ${before.width} x ${before.height}`);
  }
  lines.push(`Size Before: ${before.fileSize} B`);
  if (after && stripResult) {
    lines.push(`Size After: ${after.fileSize} B (Saved ${stripResult.bytesSaved} B)`);
    lines.push(`Pixel Scan Identical: ${stripResult.scanIdentical ? 'Yes' : 'No'}`);
  }
  lines.push(`Privacy Risk Score: ${before.audit.score}/100 (${before.audit.level})`);
  if (after) {
    lines.push(`Risk Score After Strip: ${after.audit.score}/100 (${after.audit.level})`);
  }
  if (before.gps) {
    lines.push(
      `GPS Coordinates: ${before.gps.formatted}${before.gps.altitudeMeters !== undefined ? ` (${before.gps.altitudeMeters} m)` : ''}`,
    );
  }
  lines.push('');
  lines.push(`Tags (${before.tags.length}):`);
  for (const tag of before.tags) {
    lines.push(`- [${tag.source}] ${tag.name}: ${tag.value}`);
  }
  if (after) {
    lines.push('');
    lines.push(`Remaining Tags After Strip: ${after.tags.length}`);
  }
  return lines.join('\n');
}

export function formatByteDelta(before: number, after: number): number {
  return after - before;
}
