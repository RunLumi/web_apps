import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BOUNDS,
  buildOutputFilename,
  buildStoredZip,
  buildZipFilename,
  computeBatchSummary,
  computeSizeDelta,
  computeTargetDimensions,
  crc32,
  dateToDosDateTime,
  deduplicateFilenames,
  DEFAULT_SETTINGS,
  detectInputFormatLabel,
  getMattePresetId,
  isSupportedInputMimeOrName,
  isValidHexColor,
  normalizeHexColor,
  sanitizeFilenameFragment,
  stripExtension,
  validateSettings,
  type BatchItemStatsInput,
  type ConversionSettings,
} from '../src/apps/webp-batch-converter/batchConvert.ts';

type ParsedZipEntry = {
  name: string;
  flags: number;
  method: number;
  crc: number;
  compressedSize: number;
  uncompressedSize: number;
  data: Uint8Array;
};

function parseStoredZip(zip: Uint8Array): ParsedZipEntry[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const decoder = new TextDecoder();

  // Locate EOCD at the end (no comment in our builder)
  assert.ok(zip.byteLength >= 22, 'ZIP must be at least 22 bytes');
  const eocdOffset = zip.byteLength - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50, 'Invalid EOCD signature');

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralDirSize = view.getUint32(eocdOffset + 12, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  assert.equal(centralDirOffset + centralDirSize, eocdOffset, 'Central directory size mismatch');

  const entries: ParsedZipEntry[] = [];
  let cdCursor = centralDirOffset;

  for (let i = 0; i < totalEntries; i += 1) {
    assert.equal(view.getUint32(cdCursor, true), 0x02014b50, 'Invalid central header signature');
    const flags = view.getUint16(cdCursor + 8, true);
    const method = view.getUint16(cdCursor + 10, true);
    const crc = view.getUint32(cdCursor + 16, true);
    const compressedSize = view.getUint32(cdCursor + 20, true);
    const uncompressedSize = view.getUint32(cdCursor + 24, true);
    const nameLen = view.getUint16(cdCursor + 28, true);
    const extraLen = view.getUint16(cdCursor + 30, true);
    const commentLen = view.getUint16(cdCursor + 32, true);
    const localOffset = view.getUint32(cdCursor + 42, true);

    const cdName = decoder.decode(zip.subarray(cdCursor + 46, cdCursor + 46 + nameLen));
    cdCursor += 46 + nameLen + extraLen + commentLen;

    // Verify matching local file header
    assert.equal(view.getUint32(localOffset, true), 0x04034b50, 'Invalid local header signature');
    const localFlags = view.getUint16(localOffset + 6, true);
    const localMethod = view.getUint16(localOffset + 8, true);
    const localCrc = view.getUint32(localOffset + 14, true);
    const localCompSize = view.getUint32(localOffset + 18, true);
    const localUncompSize = view.getUint32(localOffset + 22, true);
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);

    assert.equal(localFlags, flags);
    assert.equal(localMethod, method);
    assert.equal(localCrc, crc);
    assert.equal(localCompSize, compressedSize);
    assert.equal(localUncompSize, uncompressedSize);
    assert.equal(localNameLen, nameLen);

    const localName = decoder.decode(
      zip.subarray(localOffset + 30, localOffset + 30 + localNameLen),
    );
    assert.equal(localName, cdName);

    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const data = zip.subarray(dataStart, dataStart + compressedSize);
    assert.equal(data.byteLength, uncompressedSize);
    assert.equal(crc32(data), crc, `CRC mismatch for ${cdName}`);

    entries.push({
      name: cdName,
      flags,
      method,
      crc,
      compressedSize,
      uncompressedSize,
      data,
    });
  }

  assert.equal(cdCursor, eocdOffset, 'Central directory cursor did not finish at EOCD');
  return entries;
}

describe('CRC-32 & DOS timestamp', () => {
  it('matches standard IEEE 802.3 CRC-32 test vectors', () => {
    const encoder = new TextEncoder();
    assert.equal(crc32(new Uint8Array(0)), 0x00000000);
    assert.equal(crc32(encoder.encode('123456789')), 0xcbf43926);
    assert.equal(crc32(encoder.encode('Hello, WebP!')), crc32(encoder.encode('Hello, WebP!')));
  });

  it('encodes and clamps MS-DOS date/time cleanly', () => {
    const normal = dateToDosDateTime(new Date('2026-06-15T14:30:20Z'));
    assert.equal(normal.dosDate, ((2026 - 1980) << 9) | (6 << 5) | 15);
    assert.equal(normal.dosTime, (14 << 11) | (30 << 5) | 10);

    const early = dateToDosDateTime(new Date('1970-01-01T00:00:00Z'));
    assert.equal(early.dosDate, (0 << 9) | (1 << 5) | 1);

    const late = dateToDosDateTime(new Date('2150-12-31T23:59:59Z'));
    assert.equal(late.dosDate, ((2107 - 1980) << 9) | (12 << 5) | 31);
  });
});

describe('Color validation & matte presets', () => {
  it('validates and normalizes hex colors', () => {
    assert.equal(isValidHexColor('#FFFFFF'), true);
    assert.equal(isValidHexColor('#1a2b3c'), true);
    assert.equal(isValidHexColor('#fff'), false);
    assert.equal(isValidHexColor('FFFFFF'), false);
    assert.equal(isValidHexColor('#ZZZZZZ'), false);

    assert.equal(normalizeHexColor('#fff'), '#FFFFFF');
    assert.equal(normalizeHexColor('0f0'), '#00FF00');
    assert.equal(normalizeHexColor('12abef'), '#12ABEF');
    assert.equal(normalizeHexColor('xyz'), null);
    assert.equal(normalizeHexColor('12345'), null);

    assert.equal(getMattePresetId('#ffffff'), 'white');
    assert.equal(getMattePresetId('#000'), 'black');
    assert.equal(getMattePresetId('#e5e7eb'), 'light-gray');
    assert.equal(getMattePresetId('#2563eb'), 'custom');
  });
});

describe('Settings validation', () => {
  it('accepts default settings and reports boundary errors', () => {
    assert.deepEqual(validateSettings(DEFAULT_SETTINGS), []);

    const bad: ConversionSettings = {
      format: 'jpeg',
      quality: 5,
      matteColor: 'not-hex',
      resize: {
        mode: 'bounding-box',
        maxWidth: 4,
        maxHeight: 20000,
        scalePct: 10,
      },
      filename: {
        prefix: 'a'.repeat(BOUNDS.maxPrefixSuffixLen + 1),
        suffix: 'b'.repeat(BOUNDS.maxPrefixSuffixLen + 1),
        lowercase: false,
      },
    };
    const errors = validateSettings(bad);
    assert.ok(errors.includes('quality-range'));
    assert.ok(errors.includes('matte-hex'));
    assert.ok(errors.includes('max-width-range'));
    assert.ok(errors.includes('max-height-range'));
    assert.ok(errors.includes('prefix-length'));
    assert.ok(errors.includes('suffix-length'));

    const badScale: ConversionSettings = {
      ...DEFAULT_SETTINGS,
      resize: { ...DEFAULT_SETTINGS.resize, mode: 'scale', scalePct: 10 },
    };
    assert.deepEqual(validateSettings(badScale), ['scale-range']);
  });
});

describe('Input format detection', () => {
  it('supports WebP, PNG, JPG/JPEG, GIF, BMP, SVG and rejects unsupported types', () => {
    assert.equal(isSupportedInputMimeOrName('image/webp', 'photo.webp'), true);
    assert.equal(isSupportedInputMimeOrName('', 'banner.SVG'), true);
    assert.equal(isSupportedInputMimeOrName('image/jpeg', 'pic.bin'), true);
    assert.equal(isSupportedInputMimeOrName('application/pdf', 'doc.pdf'), false);
    assert.equal(isSupportedInputMimeOrName('text/plain', 'notes.txt'), false);

    assert.equal(detectInputFormatLabel('image/webp', 'a.png'), 'WEBP');
    assert.equal(detectInputFormatLabel('', 'photo.jpeg'), 'JPG');
    assert.equal(detectInputFormatLabel('', 'art.svg'), 'SVG');
    assert.equal(detectInputFormatLabel('', 'unknown.xyz'), 'IMG');
  });
});

describe('Resize dimension math', () => {
  it('preserves aspect ratio and never upscales in fit modes', () => {
    assert.deepEqual(
      computeTargetDimensions(2400, 1600, {
        mode: 'original',
        maxWidth: 800,
        maxHeight: 800,
        scalePct: 50,
      }),
      { width: 2400, height: 1600, scaled: false },
    );

    assert.deepEqual(
      computeTargetDimensions(2400, 1600, {
        mode: 'max-width',
        maxWidth: 1200,
        maxHeight: 1200,
        scalePct: 100,
      }),
      { width: 1200, height: 800, scaled: true },
    );

    assert.deepEqual(
      computeTargetDimensions(800, 600, {
        mode: 'max-width',
        maxWidth: 1200,
        maxHeight: 1200,
        scalePct: 100,
      }),
      { width: 800, height: 600, scaled: false },
    );

    assert.deepEqual(
      computeTargetDimensions(1000, 2000, {
        mode: 'max-height',
        maxWidth: 1200,
        maxHeight: 1000,
        scalePct: 100,
      }),
      { width: 500, height: 1000, scaled: true },
    );

    assert.deepEqual(
      computeTargetDimensions(2000, 1000, {
        mode: 'bounding-box',
        maxWidth: 800,
        maxHeight: 800,
        scalePct: 100,
      }),
      { width: 800, height: 400, scaled: true },
    );

    assert.deepEqual(
      computeTargetDimensions(1000, 2000, {
        mode: 'bounding-box',
        maxWidth: 800,
        maxHeight: 800,
        scalePct: 100,
      }),
      { width: 400, height: 800, scaled: true },
    );

    assert.deepEqual(
      computeTargetDimensions(800, 600, {
        mode: 'scale',
        maxWidth: 1600,
        maxHeight: 1600,
        scalePct: 50,
      }),
      { width: 400, height: 300, scaled: true },
    );
  });

  it('throws on non-positive or non-finite source dimensions', () => {
    assert.throws(() =>
      computeTargetDimensions(0, 100, {
        mode: 'original',
        maxWidth: 100,
        maxHeight: 100,
        scalePct: 100,
      }),
    );
    assert.throws(() =>
      computeTargetDimensions(Number.NaN, 100, {
        mode: 'scale',
        maxWidth: 100,
        maxHeight: 100,
        scalePct: 50,
      }),
    );
  });
});

describe('Filename templating, sanitization & deduplication', () => {
  it('sanitizes unsafe path characters and preserves clean stems', () => {
    assert.equal(stripExtension('folder/my.photo.webp'), 'my.photo');
    assert.equal(stripExtension('noext'), 'noext');
    assert.equal(sanitizeFilenameFragment('a<b>c:d"e/f\\g|h?i*j'), 'abcdefghij');

    assert.equal(
      buildOutputFilename('Hero Banner.webp', 'jpeg', {
        prefix: 'web-',
        suffix: '-opt',
        lowercase: true,
      }),
      'web-hero-banner-opt.jpg',
    );
    assert.equal(
      buildOutputFilename('---.webp', 'png', {
        prefix: '',
        suffix: '-converted',
        lowercase: false,
      }),
      'image-converted.png',
    );
    assert.equal(
      buildOutputFilename('.../.webp', 'png', {
        prefix: '',
        suffix: '-converted',
        lowercase: false,
      }),
      'webp-converted.png',
    );
  });

  it('deduplicates case-insensitive filename collisions deterministically', () => {
    const out = deduplicateFilenames([
      'web-icon-opt.jpg',
      'WEB-ICON-OPT.jpg',
      'web-icon-opt.jpg',
      'web-icon-opt-2.jpg',
    ]);
    assert.deepEqual(out, [
      'web-icon-opt.jpg',
      'WEB-ICON-OPT-2.jpg',
      'web-icon-opt-3.jpg',
      'web-icon-opt-2-2.jpg',
    ]);
  });
});

describe('Worked example & aggregate savings math', () => {
  it('verifies every exact figure from the documented worked example', () => {
    // Resize dimensions
    assert.deepEqual(
      computeTargetDimensions(2400, 1600, {
        mode: 'bounding-box',
        maxWidth: 1200,
        maxHeight: 1200,
        scalePct: 100,
      }),
      { width: 1200, height: 800, scaled: true },
    );
    assert.deepEqual(
      computeTargetDimensions(512, 512, {
        mode: 'bounding-box',
        maxWidth: 1200,
        maxHeight: 1200,
        scalePct: 100,
      }),
      { width: 512, height: 512, scaled: false },
    );

    // Output filenames with collision-safe deduplication
    const template = { prefix: 'web-', suffix: '-opt', lowercase: true };
    const rawNames = [
      buildOutputFilename('Hero Banner.webp', 'jpeg', template),
      buildOutputFilename('icon.webp', 'jpeg', template),
      buildOutputFilename('Icon.png', 'jpeg', template),
    ];
    const finalNames = deduplicateFilenames(rawNames);
    assert.deepEqual(finalNames, [
      'web-hero-banner-opt.jpg',
      'web-icon-opt.jpg',
      'web-icon-opt-2.jpg',
    ]);

    // Per-file deltas
    const d1 = computeSizeDelta(420_000, 180_000);
    assert.equal(d1.deltaBytes, -240_000);
    assert.equal(d1.direction, 'saved');
    assert.equal(d1.deltaPct.toFixed(1), '-57.1');

    const d2 = computeSizeDelta(90_000, 54_000);
    assert.equal(d2.deltaBytes, -36_000);
    assert.equal(d2.direction, 'saved');
    assert.equal(d2.deltaPct.toFixed(1), '-40.0');

    const d3 = computeSizeDelta(110_000, 121_000);
    assert.equal(d3.deltaBytes, 11_000);
    assert.equal(d3.direction, 'expanded');
    assert.equal(d3.deltaPct.toFixed(1), '10.0');

    // Batch aggregate summary
    const items: BatchItemStatsInput[] = [
      { id: '1', name: 'Hero Banner.webp', inputBytes: 420_000, outputBytes: 180_000, status: 'done' },
      { id: '2', name: 'icon.webp', inputBytes: 90_000, outputBytes: 54_000, status: 'done' },
      { id: '3', name: 'Icon.png', inputBytes: 110_000, outputBytes: 121_000, status: 'done' },
    ];
    const summary = computeBatchSummary(items);
    assert.equal(summary.totalFiles, 3);
    assert.equal(summary.doneCount, 3);
    assert.equal(summary.totalInputBytes, 620_000);
    assert.equal(summary.totalOutputBytes, 355_000);
    assert.equal(summary.netDeltaBytes, -265_000);
    assert.equal(summary.netDeltaPct.toFixed(1), '-42.7');
    assert.ok(summary.largestSaving);
    assert.equal(summary.largestSaving.name, 'Hero Banner.webp');
    assert.equal(summary.largestSaving.savedBytes, 240_000);
    assert.equal(summary.largestSaving.savedPct.toFixed(1), '57.1');

    // Exact stored ZIP archive size for the 3 converted outputs
    assert.equal(buildZipFilename('jpeg', 3), 'webp-batch-3-jpg.zip');
    const zip = buildStoredZip([
      { name: finalNames[0], data: new Uint8Array(180_000) },
      { name: finalNames[1], data: new Uint8Array(54_000) },
      { name: finalNames[2], data: new Uint8Array(121_000) },
    ]);
    assert.equal(zip.byteLength, 355_364);
  });

  it('handles zero-byte, empty, ready, and error states safely', () => {
    const empty = computeBatchSummary([]);
    assert.equal(empty.totalFiles, 0);
    assert.equal(empty.netDeltaPct, 0);
    assert.equal(empty.largestSaving, null);

    const mixed: BatchItemStatsInput[] = [
      { id: 'a', name: 'a.webp', inputBytes: 100_000, status: 'ready' },
      { id: 'b', name: 'b.webp', inputBytes: 50_000, outputBytes: 60_000, status: 'done' },
      { id: 'c', name: 'c.webp', inputBytes: 20_000, status: 'error' },
    ];
    const summary = computeBatchSummary(mixed);
    assert.equal(summary.totalFiles, 3);
    assert.equal(summary.readyCount, 1);
    assert.equal(summary.doneCount, 1);
    assert.equal(summary.errorCount, 1);
    assert.equal(summary.totalInputBytes, 170_000);
    assert.equal(summary.convertedInputBytes, 50_000);
    assert.equal(summary.totalOutputBytes, 60_000);
    assert.equal(summary.netDeltaBytes, 10_000);
    assert.equal(summary.largestSaving, null);
  });
});

describe('Pure stored ZIP archive builder', () => {
  it('builds a valid method-0 ZIP with UTF-8 flag, exact CRCs, and deduplicated names', () => {
    const encoder = new TextEncoder();
    const alpha = encoder.encode('Alpha WebP payload');
    const beta = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const unicode = encoder.encode('Tiếng Việt content');

    const zip = buildStoredZip([
      { name: '../unsafe/image.png', data: alpha, modifiedAt: new Date('2026-05-01T10:00:00Z') },
      { name: 'unsafe/image.png', data: beta, modifiedAt: new Date('2026-05-01T10:00:00Z') },
      { name: 'ảnh-mẫu.jpg', data: unicode, modifiedAt: new Date('2026-05-01T10:00:00Z') },
    ]);

    const parsed = parseStoredZip(zip);
    assert.equal(parsed.length, 3);

    assert.equal(parsed[0].name, 'unsafe/image.png');
    assert.equal(parsed[0].method, 0);
    assert.equal(parsed[0].flags, 0x0800);
    assert.deepEqual(parsed[0].data, alpha);

    assert.equal(parsed[1].name, 'unsafe/image-2.png');
    assert.equal(parsed[1].method, 0);
    assert.equal(parsed[1].flags, 0x0800);
    assert.deepEqual(parsed[1].data, beta);

    assert.equal(parsed[2].name, 'ảnh-mẫu.jpg');
    assert.equal(parsed[2].method, 0);
    assert.equal(parsed[2].flags, 0x0800);
    assert.deepEqual(parsed[2].data, unicode);
  });

  it('builds a valid empty ZIP archive with EOCD only', () => {
    const zip = buildStoredZip([]);
    assert.equal(zip.byteLength, 22);
    const parsed = parseStoredZip(zip);
    assert.equal(parsed.length, 0);
  });
});
