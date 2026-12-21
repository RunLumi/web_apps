import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStoredZip,
  buildTileFilename,
  buildZipFilename,
  computeGridSpec,
  computeGridTiles,
  computeImagePlacement,
  computeUploadOrder,
  crc32,
  DEFAULT_OPTIONS,
  isAcceptedImageMime,
  isValidHexColor,
  sortTilesByUploadOrder,
  validateSplitterOptions,
} from '../src/apps/instagram-grid-splitter/gridSplit.ts';

test('grid specs compute exact dimensions, megapixels, and aspect ratios', () => {
  const s3x3Portrait = computeGridSpec('3x3', '4:5');
  assert.equal(s3x3Portrait.cols, 3);
  assert.equal(s3x3Portrait.rows, 3);
  assert.equal(s3x3Portrait.totalTiles, 9);
  assert.equal(s3x3Portrait.tileWidth, 1080);
  assert.equal(s3x3Portrait.tileHeight, 1350);
  assert.equal(s3x3Portrait.canvasWidth, 3240);
  assert.equal(s3x3Portrait.canvasHeight, 4050);
  assert.equal(Number(s3x3Portrait.megapixels.toFixed(2)), 13.12);
  assert.equal(s3x3Portrait.aspectRatioLabel, '4:5');

  const s3x3Square = computeGridSpec('3x3', '1:1');
  assert.equal(s3x3Square.canvasWidth, 3240);
  assert.equal(s3x3Square.canvasHeight, 3240);
  assert.equal(Number(s3x3Square.megapixels.toFixed(2)), 10.5);
  assert.equal(s3x3Square.aspectRatioLabel, '1:1');

  const s3x3Tall = computeGridSpec('3x3', '3:4');
  assert.equal(s3x3Tall.canvasWidth, 3240);
  assert.equal(s3x3Tall.canvasHeight, 4320);
  assert.equal(s3x3Tall.aspectRatioLabel, '3:4');

  const s3x1Banner = computeGridSpec('3x1', '1:1');
  assert.equal(s3x1Banner.totalTiles, 3);
  assert.equal(s3x1Banner.canvasWidth, 3240);
  assert.equal(s3x1Banner.canvasHeight, 1080);
  assert.equal(s3x1Banner.aspectRatioLabel, '3:1');

  const s3x2 = computeGridSpec('3x2', '4:5');
  assert.equal(s3x2.totalTiles, 6);
  assert.equal(s3x2.canvasWidth, 3240);
  assert.equal(s3x2.canvasHeight, 2700);
  assert.equal(s3x2.aspectRatioLabel, '6:5');

  const s3x4 = computeGridSpec('3x4', '1:1');
  assert.equal(s3x4.totalTiles, 12);
  assert.equal(s3x4.canvasWidth, 3240);
  assert.equal(s3x4.canvasHeight, 4320);
  assert.equal(s3x4.aspectRatioLabel, '3:4');
});

test('reverse upload order maps bottom-right to #1 and top-left to #N', () => {
  assert.equal(computeUploadOrder(2, 2, 3, 3), 1);
  assert.equal(computeUploadOrder(2, 1, 3, 3), 2);
  assert.equal(computeUploadOrder(2, 0, 3, 3), 3);
  assert.equal(computeUploadOrder(1, 2, 3, 3), 4);
  assert.equal(computeUploadOrder(1, 1, 3, 3), 5);
  assert.equal(computeUploadOrder(1, 0, 3, 3), 6);
  assert.equal(computeUploadOrder(0, 2, 3, 3), 7);
  assert.equal(computeUploadOrder(0, 1, 3, 3), 8);
  assert.equal(computeUploadOrder(0, 0, 3, 3), 9);

  assert.throws(() => computeUploadOrder(-1, 0, 3, 3), RangeError);
  assert.throws(() => computeUploadOrder(3, 0, 3, 3), RangeError);
  assert.throws(() => computeUploadOrder(0, 3, 3, 3), RangeError);
  assert.throws(() => computeUploadOrder(0, 0, 0, 3), RangeError);
});

test('tile and ZIP filenames match exact upload sequence conventions', () => {
  assert.equal(buildTileFilename(1, 9, 2, 2, 'image/jpeg'), '01-post-first-row3-col3.jpg');
  assert.equal(buildTileFilename(2, 9, 2, 1, 'image/jpeg'), '02-post-row3-col2.jpg');
  assert.equal(buildTileFilename(9, 9, 0, 0, 'image/jpeg'), '09-post-last-row1-col1.jpg');
  assert.equal(buildTileFilename(12, 12, 0, 0, 'image/png'), '12-post-last-row1-col1.png');
  assert.equal(buildTileFilename(1, 12, 3, 2, 'image/webp'), '01-post-first-row4-col3.webp');

  assert.equal(buildZipFilename('3x3', '1:1', 'image/jpeg'), 'instagram-grid-3x3-1x1-jpg.zip');
  assert.equal(buildZipFilename('3x3', '4:5', 'image/png'), 'instagram-grid-3x3-4x5-png.zip');
  assert.equal(buildZipFilename('3x4', '3:4', 'image/webp'), 'instagram-grid-3x4-3x4-webp.zip');

  const tiles = computeGridTiles('3x3', '4:5', 'image/jpeg');
  assert.equal(tiles.length, 9);
  assert.equal(tiles[0].uploadOrder, 9);
  assert.equal(tiles[0].isLast, true);
  assert.equal(tiles[8].uploadOrder, 1);
  assert.equal(tiles[8].isFirst, true);

  const ordered = sortTilesByUploadOrder(tiles);
  assert.equal(ordered[0].filename, '01-post-first-row3-col3.jpg');
  assert.equal(ordered[8].filename, '09-post-last-row1-col1.jpg');
});

test('worked example: 4000x3000 photo in 3x3 4:5 Cover mode centered', () => {
  const spec = computeGridSpec('3x3', '4:5');
  const placement = computeImagePlacement(
    4000,
    3000,
    spec.canvasWidth,
    spec.canvasHeight,
    'cover',
    0,
    0,
    1,
  );
  assert.equal(Math.abs(placement.scale - 1.35) < 1e-9, true);
  assert.equal(Math.round(placement.drawWidth), 5400);
  assert.equal(Math.round(placement.drawHeight), 4050);
  assert.equal(Math.round(placement.drawX), -1080);
  assert.equal(Math.round(placement.drawY), 0);
  assert.equal(placement.isCropped, true);

  // Panning far left (-50%) reveals left edge (drawX = 0)
  const left = computeImagePlacement(4000, 3000, 3240, 4050, 'cover', -50, 0, 1);
  assert.equal(Math.round(left.drawX), 0);

  // Panning far right (+50%) reveals right edge (drawX = 3240 - 5400 = -2160)
  const right = computeImagePlacement(4000, 3000, 3240, 4050, 'cover', 50, 0, 1);
  assert.equal(Math.round(right.drawX), -2160);
});

test('contain mode shows entire image without crop and clamps pan/zoom bounds', () => {
  const contain = computeImagePlacement(4000, 3000, 3240, 4050, 'contain', 0, 0, 1);
  assert.equal(Math.abs(contain.scale - 0.81) < 1e-9, true);
  assert.equal(Math.round(contain.drawWidth), 3240);
  assert.equal(Math.round(contain.drawHeight), 2430);
  assert.equal(Math.round(contain.drawX), 0);
  assert.equal(Math.round(contain.drawY), 810);
  assert.equal(contain.isCropped, false);

  // Clamping out-of-range zoom & pan
  const clamped = computeImagePlacement(1000, 1000, 1000, 1000, 'cover', 999, -999, 99);
  assert.equal(clamped.scale, 2.5);
  assert.equal(Math.round(clamped.drawWidth), 2500);
  assert.equal(Math.round(clamped.drawX), -1500);
  assert.equal(Math.round(clamped.drawY), 0);

  assert.throws(() => computeImagePlacement(0, 1000, 1000, 1000, 'cover', 0, 0, 1), RangeError);
  assert.throws(() => computeImagePlacement(1000, 1000, -10, 1000, 'cover', 0, 0, 1), RangeError);
});

test('validation, MIME type, and hex color helpers enforce bounds', () => {
  assert.deepEqual(validateSplitterOptions(DEFAULT_OPTIONS), []);
  assert.deepEqual(
    validateSplitterOptions({
      ...DEFAULT_OPTIONS,
      panX: 60,
      zoom: 0.5,
      qualityPct: 20,
      backgroundColor: '#xyz',
    }),
    ['errorPanRange', 'errorZoomRange', 'errorQualityRange', 'errorBackgroundColor'],
  );

  assert.equal(isAcceptedImageMime('image/png'), true);
  assert.equal(isAcceptedImageMime('image/jpeg'), true);
  assert.equal(isAcceptedImageMime('image/webp'), true);
  assert.equal(isAcceptedImageMime('image/gif'), true);
  assert.equal(isAcceptedImageMime('image/svg+xml'), false);
  assert.equal(isAcceptedImageMime('application/pdf'), false);

  assert.equal(isValidHexColor('#0f172a'), true);
  assert.equal(isValidHexColor('#FFFFFF'), true);
  assert.equal(isValidHexColor('#fff'), false);
  assert.equal(isValidHexColor('0f172a'), false);
});

test('crc32 matches canonical IEEE 802.3 vector', () => {
  const encoder = new TextEncoder();
  assert.equal(crc32(encoder.encode('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0x00000000);
});

test('buildStoredZip creates a structurally valid method-0 archive with intact payloads', () => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const entries = [
    { name: '01-post-first-row3-col3.jpg', data: encoder.encode('tile-one-bytes') },
    { name: '02-post-row3-col2.jpg', data: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]) },
  ];

  const zip = buildStoredZip(entries);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

  // Verify local file headers & stored bytes
  let offset = 0;
  const localOffsets: number[] = [];
  for (const expected of entries) {
    localOffsets.push(offset);
    assert.equal(view.getUint32(offset, true), 0x04034b50); // LFH sig
    assert.equal(view.getUint16(offset + 6, true), 0x0800); // UTF-8 bit
    assert.equal(view.getUint16(offset + 8, true), 0); // Method 0 (STORE)
    assert.equal(view.getUint32(offset + 14, true), crc32(expected.data));
    const compSize = view.getUint32(offset + 18, true);
    const uncompSize = view.getUint32(offset + 22, true);
    const nameLen = view.getUint16(offset + 26, true);
    assert.equal(compSize, expected.data.length);
    assert.equal(uncompSize, expected.data.length);
    const name = decoder.decode(zip.subarray(offset + 30, offset + 30 + nameLen));
    assert.equal(name, expected.name);
    const payload = zip.subarray(offset + 30 + nameLen, offset + 30 + nameLen + compSize);
    assert.deepEqual(payload, expected.data);
    offset += 30 + nameLen + compSize;
  }

  // Verify central directory
  const cdStart = offset;
  for (let i = 0; i < entries.length; i += 1) {
    assert.equal(view.getUint32(offset, true), 0x02014b50); // CDH sig
    const nameLen = view.getUint16(offset + 28, true);
    const relOffset = view.getUint32(offset + 42, true);
    assert.equal(relOffset, localOffsets[i]);
    const name = decoder.decode(zip.subarray(offset + 46, offset + 46 + nameLen));
    assert.equal(name, entries[i].name);
    offset += 46 + nameLen;
  }
  const cdSize = offset - cdStart;

  // Verify EOCD record
  assert.equal(view.getUint32(offset, true), 0x06054b50); // EOCD sig
  assert.equal(view.getUint16(offset + 8, true), entries.length);
  assert.equal(view.getUint16(offset + 10, true), entries.length);
  assert.equal(view.getUint32(offset + 12, true), cdSize);
  assert.equal(view.getUint32(offset + 16, true), cdStart);
  assert.equal(offset + 22, zip.length);

  // Empty ZIP is a valid 22-byte EOCD
  const emptyZip = buildStoredZip([]);
  assert.equal(emptyZip.length, 22);
  const emptyView = new DataView(emptyZip.buffer, emptyZip.byteOffset, emptyZip.byteLength);
  assert.equal(emptyView.getUint32(0, true), 0x06054b50);
  assert.equal(emptyView.getUint16(10, true), 0);
});
