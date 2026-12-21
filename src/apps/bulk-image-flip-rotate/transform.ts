export const MAX_BATCH_FILES = 40;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MIN_STRAIGHTEN_DEG = -45;
export const MAX_STRAIGHTEN_DEG = 45;
export const STRAIGHTEN_STEP_DEG = 0.5;
export const MIN_QUALITY_PCT = 10;
export const MAX_QUALITY_PCT = 100;
export const DEFAULT_QUALITY_PCT = 90;
export const MAX_SUFFIX_LENGTH = 40;
export const DEFAULT_SUFFIX = '_rotated';

export const ACCEPTED_IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const ACCEPTED_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'] as const;
export const OUTPUT_FORMATS = ['original', 'image/png', 'image/jpeg', 'image/webp'] as const;
export const FILL_MODES = ['white', 'black', 'transparent'] as const;
export const QUARTER_TURNS = [0, 90, 180, 270] as const;

export type QuarterTurn = (typeof QUARTER_TURNS)[number];
export type ResolvedMime = (typeof ACCEPTED_IMAGE_MIMES)[number];
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];
export type FillMode = (typeof FILL_MODES)[number];
export type EditScope = 'all' | 'selected';

export type ImageTransform = {
  rotationDeg: QuarterTurn;
  straightenDeg: number;
  flipH: boolean;
  flipV: boolean;
};

export type BoundingBox = {
  width: number;
  height: number;
  roundedWidth: number;
  roundedHeight: number;
  totalAngleDeg: number;
  totalAngleRad: number;
};

export type InscribedRect = {
  width: number;
  height: number;
  roundedWidth: number;
  roundedHeight: number;
  x: number;
  y: number;
  scale: number;
  areaRetainedFraction: number;
};

export type ExportGeometry = {
  sourceWidth: number;
  sourceHeight: number;
  postQuarterWidth: number;
  postQuarterHeight: number;
  rotatedWidth: number;
  rotatedHeight: number;
  outputWidth: number;
  outputHeight: number;
  cropRect: InscribedRect;
  autoCropped: boolean;
  totalAngleDeg: number;
  areaRetainedFraction: number;
};

export type AffineMatrix = {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
};

export type TransformBadgeSummary = {
  rotationLabel: string;
  straightenLabel: string;
  hasFlipH: boolean;
  hasFlipV: boolean;
  isModified: boolean;
};

export type FileValidationResult =
  | { ok: true; mime: ResolvedMime }
  | { ok: false; error: 'empty' | 'too_large' | 'unsupported_type' };

export type BatchAdmissionResult = {
  acceptedCount: number;
  rejectedCount: number;
};

export type ZipEntryInput = {
  name: string;
  data: Uint8Array;
  mtime?: Date;
};

export const DEFAULT_TRANSFORM: ImageTransform = {
  rotationDeg: 0,
  straightenDeg: 0,
  flipH: false,
  flipV: false,
};

/**
 * Normalizes any integer multiple of 90° into the canonical range {0, 90, 180, 270}.
 */
export function normalizeQuarterTurn(deg: number): QuarterTurn {
  if (!Number.isFinite(deg)) return 0;
  const snapped = Math.round(deg / 90) * 90;
  const mod = ((snapped % 360) + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

/**
 * Clamps a custom straighten angle to [-45°, +45°] rounded to the nearest 0.5°.
 */
export function clampStraightenDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const clamped = Math.max(MIN_STRAIGHTEN_DEG, Math.min(MAX_STRAIGHTEN_DEG, deg));
  const stepped = Math.round(clamped / STRAIGHTEN_STEP_DEG) * STRAIGHTEN_STEP_DEG;
  return Object.is(stepped, -0) ? 0 : stepped;
}

/**
 * Clamps compression quality percentage to [10, 100].
 */
export function clampQualityPct(pct: number): number {
  if (!Number.isFinite(pct)) return DEFAULT_QUALITY_PCT;
  return Math.max(MIN_QUALITY_PCT, Math.min(MAX_QUALITY_PCT, Math.round(pct)));
}

/**
 * Returns a fresh transform after rotating 90° clockwise or counter-clockwise.
 */
export function rotateTransformBy90(
  transform: ImageTransform,
  direction: 'cw' | 'ccw',
): ImageTransform {
  const delta = direction === 'cw' ? 90 : -90;
  return {
    ...transform,
    rotationDeg: normalizeQuarterTurn(transform.rotationDeg + delta),
  };
}

/**
 * Returns a fresh transform after rotating 180°.
 */
export function rotateTransformBy180(transform: ImageTransform): ImageTransform {
  return {
    ...transform,
    rotationDeg: normalizeQuarterTurn(transform.rotationDeg + 180),
  };
}

/**
 * Toggles horizontal mirror flip.
 */
export function toggleFlipHorizontal(transform: ImageTransform): ImageTransform {
  return { ...transform, flipH: !transform.flipH };
}

/**
 * Toggles vertical mirror flip.
 */
export function toggleFlipVertical(transform: ImageTransform): ImageTransform {
  return { ...transform, flipV: !transform.flipV };
}

/**
 * Returns true if any rotation, straighten angle, or flip is active.
 */
export function isTransformModified(transform: ImageTransform): boolean {
  return (
    transform.rotationDeg !== 0 ||
    transform.straightenDeg !== 0 ||
    transform.flipH ||
    transform.flipV
  );
}

/**
 * Normalizes total angle in degrees into (-180, 180].
 */
export function normalizeSignedAngleDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let mod = ((deg % 360) + 360) % 360;
  if (mod > 180) mod -= 360;
  return Object.is(mod, -0) ? 0 : Math.round(mod * 100) / 100;
}

/**
 * Exact cos/sin snapped cleanly for multiples of 90° so exact right-angle
 * rotations never suffer floating-point drift like 1e-16.
 */
function exactTrig(deg: number): { cos: number; sin: number; rad: number } {
  const norm = ((deg % 360) + 360) % 360;
  const rad = (norm * Math.PI) / 180;
  if (norm === 0) return { cos: 1, sin: 0, rad: 0 };
  if (norm === 90) return { cos: 0, sin: 1, rad: Math.PI / 2 };
  if (norm === 180) return { cos: -1, sin: 0, rad: Math.PI };
  if (norm === 270) return { cos: 0, sin: -1, rad: (3 * Math.PI) / 2 };
  return { cos: Math.cos(rad), sin: Math.sin(rad), rad };
}

/**
 * Computes the exact axis-aligned bounding box of a rectangle of size
 * (sourceWidth × sourceHeight) rotated by `angleDeg`.
 */
export function computeRotatedBoundingBox(
  sourceWidth: number,
  sourceHeight: number,
  angleDeg: number,
): BoundingBox {
  const w = Math.max(1, sourceWidth);
  const h = Math.max(1, sourceHeight);
  const totalAngleDeg = normalizeSignedAngleDeg(angleDeg);
  const { cos, sin, rad } = exactTrig(totalAngleDeg);
  const absC = Math.abs(cos);
  const absS = Math.abs(sin);
  const width = w * absC + h * absS;
  const height = w * absS + h * absC;

  return {
    width,
    height,
    roundedWidth: Math.max(1, Math.round(width)),
    roundedHeight: Math.max(1, Math.round(height)),
    totalAngleDeg,
    totalAngleRad: rad,
  };
}

/**
 * Computes the largest centered axis-aligned rectangle of matching aspect ratio
 * (w0 : h0) inscribed inside a w0 × h0 rectangle rotated by `straightenDeg`.
 *
 * Derivation: corners (±k*w0/2, ±k*h0/2) rotated back by -θ must fit inside
 * [-w0/2, w0/2] × [-h0/2, h0/2], yielding:
 *   k = min(w0 / (w0*|cosθ| + h0*|sinθ|), h0 / (w0*|sinθ| + h0*|cosθ|)).
 */
export function computeLargestInscribedRect(
  postQuarterWidth: number,
  postQuarterHeight: number,
  straightenDeg: number,
): InscribedRect {
  const w0 = Math.max(1, postQuarterWidth);
  const h0 = Math.max(1, postQuarterHeight);
  const clamped = clampStraightenDeg(straightenDeg);
  const bbox = computeRotatedBoundingBox(w0, h0, clamped);

  if (clamped === 0) {
    return {
      width: w0,
      height: h0,
      roundedWidth: Math.max(1, Math.round(w0)),
      roundedHeight: Math.max(1, Math.round(h0)),
      x: 0,
      y: 0,
      scale: 1,
      areaRetainedFraction: 1,
    };
  }

  const absAngle = Math.abs(clamped);
  const { cos, sin } = exactTrig(absAngle);
  const kWidth = w0 / (w0 * cos + h0 * sin);
  const kHeight = h0 / (w0 * sin + h0 * cos);
  const scale = Math.max(0, Math.min(1, Math.min(kWidth, kHeight)));

  const width = w0 * scale;
  const height = h0 * scale;
  const x = (bbox.width - width) / 2;
  const y = (bbox.height - height) / 2;
  const areaRetainedFraction = scale * scale;

  return {
    width,
    height,
    roundedWidth: Math.max(1, Math.round(width)),
    roundedHeight: Math.max(1, Math.round(height)),
    x,
    y,
    scale,
    areaRetainedFraction,
  };
}

/**
 * Computes full geometry for rendering/exporting an image with the given
 * transform and auto-crop setting.
 */
export function computeExportGeometry(
  sourceWidth: number,
  sourceHeight: number,
  transform: ImageTransform,
  autoCrop: boolean,
): ExportGeometry {
  const sw = Math.max(1, Math.round(sourceWidth));
  const sh = Math.max(1, Math.round(sourceHeight));
  const quarter = normalizeQuarterTurn(transform.rotationDeg);
  const straighten = clampStraightenDeg(transform.straightenDeg);

  const swapsAxes = quarter === 90 || quarter === 270;
  const postQuarterWidth = swapsAxes ? sh : sw;
  const postQuarterHeight = swapsAxes ? sw : sh;

  const bbox = computeRotatedBoundingBox(postQuarterWidth, postQuarterHeight, straighten);
  const cropRect = computeLargestInscribedRect(postQuarterWidth, postQuarterHeight, straighten);
  const autoCropped = autoCrop && straighten !== 0;

  const outputWidth = autoCropped ? cropRect.roundedWidth : bbox.roundedWidth;
  const outputHeight = autoCropped ? cropRect.roundedHeight : bbox.roundedHeight;
  const areaRetainedFraction = autoCropped ? cropRect.areaRetainedFraction : 1;

  return {
    sourceWidth: sw,
    sourceHeight: sh,
    postQuarterWidth,
    postQuarterHeight,
    rotatedWidth: bbox.roundedWidth,
    rotatedHeight: bbox.roundedHeight,
    outputWidth,
    outputHeight,
    cropRect,
    autoCropped,
    totalAngleDeg: normalizeSignedAngleDeg(quarter + straighten),
    areaRetainedFraction,
  };
}

/**
 * Builds a 2D affine transformation matrix compatible with HTML5 Canvas
 * `ctx.setTransform(a, b, c, d, e, f)` that maps source pixels (x, y) to
 * output canvas pixels (x', y'):
 *   M = T(ow/2, oh/2) * R(totalAngle) * S(sx, sy) * T(-sw/2, -sh/2)
 */
export function buildTransformMatrix(
  sourceWidth: number,
  sourceHeight: number,
  outputWidth: number,
  outputHeight: number,
  transform: ImageTransform,
): AffineMatrix {
  const sw = Math.max(1, sourceWidth);
  const sh = Math.max(1, sourceHeight);
  const ow = Math.max(1, outputWidth);
  const oh = Math.max(1, outputHeight);

  const quarter = normalizeQuarterTurn(transform.rotationDeg);
  const straighten = clampStraightenDeg(transform.straightenDeg);
  const { cos, sin } = exactTrig(quarter + straighten);

  const sx = transform.flipH ? -1 : 1;
  const sy = transform.flipV ? -1 : 1;

  const a = cos * sx;
  const b = sin * sx;
  const c = -sin * sy;
  const d = cos * sy;
  const e = ow / 2 - (a * (sw / 2) + c * (sh / 2));
  const f = oh / 2 - (b * (sw / 2) + d * (sh / 2));

  const clean = (v: number): number => (Object.is(v, -0) ? 0 : Math.abs(v) < 1e-12 ? 0 : v);
  return { a: clean(a), b: clean(b), c: clean(c), d: clean(d), e: clean(e), f: clean(f) };
}

/**
 * Applies a 2D affine matrix to a point (x, y).
 */
export function applyAffineMatrix(
  matrix: AffineMatrix,
  x: number,
  y: number,
): { x: number; y: number } {
  return {
    x: matrix.a * x + matrix.c * y + matrix.e,
    y: matrix.b * x + matrix.d * y + matrix.f,
  };
}

/**
 * Returns structured display badges for an image's current transform.
 */
export function summarizeTransformBadges(transform: ImageTransform): TransformBadgeSummary {
  const rotationLabel = transform.rotationDeg !== 0 ? `${transform.rotationDeg}°` : '';
  const straighten = clampStraightenDeg(transform.straightenDeg);
  const straightenLabel =
    straighten !== 0 ? `${straighten > 0 ? '+' : ''}${Number(straighten.toFixed(1))}°` : '';
  return {
    rotationLabel,
    straightenLabel,
    hasFlipH: transform.flipH,
    hasFlipV: transform.flipV,
    isModified: isTransformModified(transform),
  };
}

/**
 * Resolves a supported MIME type from file MIME metadata or filename extension.
 */
export function normalizeImageMime(mime: string, filename: string): ResolvedMime | null {
  const cleanMime = mime.trim().toLowerCase();
  if (cleanMime === 'image/png') return 'image/png';
  if (cleanMime === 'image/jpeg' || cleanMime === 'image/jpg') return 'image/jpeg';
  if (cleanMime === 'image/webp') return 'image/webp';

  const lower = filename.trim().toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return null;
}

/**
 * Validates file metadata before attempting browser decoding.
 */
export function validateImageFileMeta(
  filename: string,
  mime: string,
  sizeBytes: number,
): FileValidationResult {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  const resolved = normalizeImageMime(mime, filename);
  if (!resolved) {
    return { ok: false, error: 'unsupported_type' };
  }
  return { ok: true, mime: resolved };
}

/**
 * Enforces the batch queue cap.
 */
export function validateBatchAdmission(
  existingCount: number,
  incomingCount: number,
  maxFiles: number = MAX_BATCH_FILES,
): BatchAdmissionResult {
  const safeExisting = Math.max(0, Math.floor(existingCount));
  const safeIncoming = Math.max(0, Math.floor(incomingCount));
  const remaining = Math.max(0, maxFiles - safeExisting);
  const acceptedCount = Math.min(remaining, safeIncoming);
  return {
    acceptedCount,
    rejectedCount: Math.max(0, safeIncoming - acceptedCount),
  };
}

/**
 * Maps an output format choice and source MIME type to the concrete export MIME.
 */
export function resolveOutputMime(
  sourceMime: ResolvedMime,
  requestedFormat: OutputFormat,
): ResolvedMime {
  if (requestedFormat === 'original') return sourceMime;
  return requestedFormat;
}

/**
 * Maps a resolved image MIME type to its preferred lowercase file extension.
 */
export function mimeToExtension(mime: ResolvedMime): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * Strips path separators, Windows-forbidden filename characters, and control
 * characters from a user-supplied suffix.
 */
export function sanitizeSuffix(raw: string): string {
  const cleaned = raw
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .trim()
    .slice(0, MAX_SUFFIX_LENGTH);
  return cleaned;
}

/**
 * Builds the exported filename from source filename, suffix, and target MIME.
 */
export function buildOutputFilename(
  sourceName: string,
  suffix: string,
  mime: ResolvedMime,
): string {
  const trimmed = sourceName.trim() || 'image';
  const lastDot = trimmed.lastIndexOf('.');
  const rawStem = lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
  const safeStem = rawStem.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim() || 'image';
  const safeSuffix = sanitizeSuffix(suffix);
  const ext = mimeToExtension(mime);
  return `${safeStem}${safeSuffix}.${ext}`;
}

/**
 * Deduplicates an ordered list of filenames case-insensitively by appending
 * ` (2)`, ` (3)`, ... before the extension when collisions occur.
 */
export function dedupeFilenames(names: readonly string[]): string[] {
  const counts = new Map<string, number>();
  return names.map((original) => {
    const lower = original.toLowerCase();
    const seen = counts.get(lower) ?? 0;
    if (seen === 0) {
      counts.set(lower, 1);
      return original;
    }
    const lastDot = original.lastIndexOf('.');
    const hasExt = lastDot > 0;
    const stem = hasExt ? original.slice(0, lastDot) : original;
    const ext = hasExt ? original.slice(lastDot) : '';
    let n = seen + 1;
    let candidate = `${stem} (${n})${ext}`;
    while (counts.has(candidate.toLowerCase())) {
      n += 1;
      candidate = `${stem} (${n})${ext}`;
    }
    counts.set(lower, n);
    counts.set(candidate.toLowerCase(), 1);
    return candidate;
  });
}

/**
 * Formats byte size compactly for display (B, KB, MB).
 */
export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ---------------------------------------------------------------------------
// Pure TypeScript IEEE 802.3 CRC-32 & STORE (Method 0) ZIP Writer
// ---------------------------------------------------------------------------

const CRC32_TABLE: Uint32Array = (() => {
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

/**
 * Computes the standard IEEE 802.3 CRC-32 checksum (unsigned 32-bit integer).
 */
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function encodeDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime: dosTime & 0xffff, dosDate: dosDate & 0xffff };
}

/**
 * Builds a valid, zero-dependency STORE (compression method 0) ZIP archive
 * as a `Uint8Array`. Sets the UTF-8 filename flag (0x0800) and automatically
 * deduplicates colliding entry names.
 */
export function buildStoreZipBytes(entries: readonly ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const safeNames = dedupeFilenames(
    entries.map((entry) => entry.name.replace(/^[/\\]+/, '').trim() || 'file.bin'),
  );

  type PreparedEntry = {
    nameBytes: Uint8Array;
    data: Uint8Array;
    crc: number;
    dosTime: number;
    dosDate: number;
    localHeaderOffset: number;
  };

  const prepared: PreparedEntry[] = [];
  let localSectionSize = 0;
  let centralDirSize = 0;
  const fallbackDate = new Date(2026, 0, 1, 0, 0, 0);

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const nameBytes = encoder.encode(safeNames[i]);
    const { dosTime, dosDate } = encodeDosDateTime(entry.mtime ?? fallbackDate);
    const crc = crc32(entry.data);
    prepared.push({
      nameBytes,
      data: entry.data,
      crc,
      dosTime,
      dosDate,
      localHeaderOffset: localSectionSize,
    });
    localSectionSize += 30 + nameBytes.length + entry.data.length;
    centralDirSize += 46 + nameBytes.length;
  }

  const totalSize = localSectionSize + centralDirSize + 22;
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);
  let offset = 0;

  // Local File Headers + raw file payloads (Method 0: STORE)
  for (const item of prepared) {
    view.setUint32(offset, 0x04034b50, true); // Local file header signature
    view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(offset + 6, 0x0800, true); // General purpose flag: UTF-8
    view.setUint16(offset + 8, 0, true); // Compression method: STORE
    view.setUint16(offset + 10, item.dosTime, true);
    view.setUint16(offset + 12, item.dosDate, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.data.length, true); // Compressed size
    view.setUint32(offset + 22, item.data.length, true); // Uncompressed size
    view.setUint16(offset + 26, item.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true); // Extra field length
    offset += 30;

    output.set(item.nameBytes, offset);
    offset += item.nameBytes.length;

    output.set(item.data, offset);
    offset += item.data.length;
  }

  const centralDirOffset = offset;

  // Central Directory File Headers
  for (const item of prepared) {
    view.setUint32(offset, 0x02014b50, true); // Central directory signature
    view.setUint16(offset + 4, 20, true); // Version made by
    view.setUint16(offset + 6, 20, true); // Version needed to extract
    view.setUint16(offset + 8, 0x0800, true); // General purpose flag: UTF-8
    view.setUint16(offset + 10, 0, true); // Compression method: STORE
    view.setUint16(offset + 12, item.dosTime, true);
    view.setUint16(offset + 14, item.dosDate, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.data.length, true); // Compressed size
    view.setUint32(offset + 24, item.data.length, true); // Uncompressed size
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true); // Extra field length
    view.setUint16(offset + 32, 0, true); // File comment length
    view.setUint16(offset + 34, 0, true); // Disk number start
    view.setUint16(offset + 36, 0, true); // Internal file attributes
    view.setUint32(offset + 38, 0, true); // External file attributes
    view.setUint32(offset + 42, item.localHeaderOffset, true);
    offset += 46;

    output.set(item.nameBytes, offset);
    offset += item.nameBytes.length;
  }

  // End of Central Directory Record (EOCD)
  view.setUint32(offset, 0x06054b50, true); // EOCD signature
  view.setUint16(offset + 4, 0, true); // Number of this disk
  view.setUint16(offset + 6, 0, true); // Disk where central directory starts
  view.setUint16(offset + 8, prepared.length, true); // Entries on this disk
  view.setUint16(offset + 10, prepared.length, true); // Total entries
  view.setUint32(offset + 12, centralDirSize, true);
  view.setUint32(offset + 16, centralDirOffset, true);
  view.setUint16(offset + 20, 0, true); // ZIP file comment length

  return output;
}
