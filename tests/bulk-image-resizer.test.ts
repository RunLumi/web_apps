import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOutputFilename,
  buildStepHalvingPlan,
  computeBatchSavings,
  computeTargetDimensions,
  crc32,
  createStoreZip,
  dedupeFilenames,
  DEFAULT_SETTINGS,
  DEMO_PHOTO_SPECS,
  estimateOutputBytes,
  formatToExtension,
  isValidHexColor,
  MAX_BATCH_FILES,
  MAX_FILE_BYTES,
  normalizeHexColor,
  RESIZE_PRESETS,
  resolveOutputFormat,
  validateBatchAdmission,
  validateFileMeta,
  validateResizeSettings,
  type ResizeSettings,
} from '../src/apps/bulk-image-resizer/resize.ts';

function makeSettings(overrides: Partial<ResizeSettings>): ResizeSettings {
  return { ...DEFAULT_SETTINGS, ...overrides };
}

test('worked example: Max Long Edge 1200 px with upscale guard ON', () => {
  const settings = makeSettings({
    mode: 'long-edge',
    longEdge: 1200,
    preventUpscale: true,
    format: 'image/webp',
    filenameTemplate: '{name}_{w}x{h}',
  });

  const coastal = computeTargetDimensions(2400, 1600, settings);
  assert.equal(coastal.targetWidth, 1200);
  assert.equal(coastal.targetHeight, 800);
  assert.equal(coastal.skippedUpscale, false);
  assert.equal(Math.round(coastal.areaChangePct), -75);

  const atelier = computeTargetDimensions(1600, 2400, settings);
  assert.equal(atelier.targetWidth, 800);
  assert.equal(atelier.targetHeight, 1200);
  assert.equal(atelier.skippedUpscale, false);
  assert.equal(Math.round(atelier.areaChangePct), -75);

  const small = computeTargetDimensions(800, 600, settings);
  assert.equal(small.targetWidth, 800);
  assert.equal(small.targetHeight, 600);
  assert.equal(small.skippedUpscale, true);
  assert.equal(small.areaChangePct, 0);

  const summary = computeBatchSavings([
    {
      sourceWidth: 2400,
      sourceHeight: 1600,
      targetWidth: coastal.targetWidth,
      targetHeight: coastal.targetHeight,
      originalBytes: 2_840_000,
      outputBytes: 600_000,
      skippedUpscale: coastal.skippedUpscale,
    },
    {
      sourceWidth: 1600,
      sourceHeight: 2400,
      targetWidth: atelier.targetWidth,
      targetHeight: atelier.targetHeight,
      originalBytes: 2_420_000,
      outputBytes: 520_000,
      skippedUpscale: atelier.skippedUpscale,
    },
    {
      sourceWidth: 800,
      sourceHeight: 600,
      targetWidth: small.targetWidth,
      targetHeight: small.targetHeight,
      originalBytes: 900_000,
      outputBytes: 290_000,
      skippedUpscale: small.skippedUpscale,
    },
  ]);

  assert.equal(summary.totalOriginalPixels, 8_160_000);
  assert.equal(summary.totalTargetPixels, 2_400_000);
  assert.equal(summary.totalOriginalPixels - summary.totalTargetPixels, 5_760_000);
  assert.equal(Number(summary.pixelReductionPct.toFixed(1)), 70.6);
  assert.equal(summary.resizedCount, 2);
  assert.equal(summary.skippedCount, 1);

  const filename = buildOutputFilename(
    'coastal-horizon.jpg',
    '{name}_{w}x{h}',
    coastal.targetWidth,
    coastal.targetHeight,
    'image/webp',
    'image/jpeg',
  );
  assert.equal(filename, 'coastal-horizon_1200x800.webp');
});

test('percent mode scales cleanly and respects upscale guard', () => {
  const half = computeTargetDimensions(2000, 1000, makeSettings({ mode: 'percent', percent: 50 }));
  assert.equal(half.targetWidth, 1000);
  assert.equal(half.targetHeight, 500);
  assert.equal(half.skippedUpscale, false);
  assert.equal(half.areaChangePct, -75);

  const blocked = computeTargetDimensions(
    1000,
    800,
    makeSettings({ mode: 'percent', percent: 150, preventUpscale: true }),
  );
  assert.equal(blocked.targetWidth, 1000);
  assert.equal(blocked.targetHeight, 800);
  assert.equal(blocked.skippedUpscale, true);

  const allowed = computeTargetDimensions(
    1000,
    800,
    makeSettings({ mode: 'percent', percent: 150, preventUpscale: false }),
  );
  assert.equal(allowed.targetWidth, 1500);
  assert.equal(allowed.targetHeight, 1200);
  assert.equal(allowed.skippedUpscale, false);
});

test('exact width and exact height preserve aspect ratio', () => {
  const byWidth = computeTargetDimensions(
    2400,
    1600,
    makeSettings({ mode: 'width', width: 1200, preventUpscale: true }),
  );
  assert.equal(byWidth.targetWidth, 1200);
  assert.equal(byWidth.targetHeight, 800);

  const byHeight = computeTargetDimensions(
    1600,
    2400,
    makeSettings({ mode: 'height', height: 1200, preventUpscale: true }),
  );
  assert.equal(byHeight.targetWidth, 800);
  assert.equal(byHeight.targetHeight, 1200);

  const skippedWidth = computeTargetDimensions(
    600,
    400,
    makeSettings({ mode: 'width', width: 1200, preventUpscale: true }),
  );
  assert.equal(skippedWidth.skippedUpscale, true);
  assert.equal(skippedWidth.targetWidth, 600);
});

test('fit-box contains proportionally without cropping or padding', () => {
  const wide = computeTargetDimensions(
    2560,
    1080,
    makeSettings({ mode: 'fit-box', width: 1280, height: 1280, preventUpscale: true }),
  );
  assert.equal(wide.targetWidth, 1280);
  assert.equal(wide.targetHeight, 540);
  assert.equal(wide.needsPadFill, false);

  const tall = computeTargetDimensions(
    1600,
    2400,
    makeSettings({ mode: 'fit-box', width: 1000, height: 1200, preventUpscale: true }),
  );
  assert.equal(tall.targetWidth, 800);
  assert.equal(tall.targetHeight, 1200);
});

test('exact mode supports cover crop, contain pad, and stretch', () => {
  const cover = computeTargetDimensions(
    2400,
    1600,
    makeSettings({ mode: 'exact', width: 1080, height: 1080, fitStrategy: 'cover' }),
  );
  assert.equal(cover.targetWidth, 1080);
  assert.equal(cover.targetHeight, 1080);
  assert.equal(cover.cropWidth, 1600);
  assert.equal(cover.cropHeight, 1600);
  assert.equal(cover.cropX, 400);
  assert.equal(cover.cropY, 0);
  assert.equal(cover.needsPadFill, false);

  const contain = computeTargetDimensions(
    2400,
    1600,
    makeSettings({ mode: 'exact', width: 1080, height: 1080, fitStrategy: 'contain' }),
  );
  assert.equal(contain.targetWidth, 1080);
  assert.equal(contain.targetHeight, 1080);
  assert.equal(contain.drawWidth, 1080);
  assert.equal(contain.drawHeight, 720);
  assert.equal(contain.drawX, 0);
  assert.equal(contain.drawY, 180);
  assert.equal(contain.needsPadFill, true);

  const stretch = computeTargetDimensions(
    2400,
    1600,
    makeSettings({ mode: 'exact', width: 1200, height: 630, fitStrategy: 'stretch' }),
  );
  assert.equal(stretch.targetWidth, 1200);
  assert.equal(stretch.targetHeight, 630);
  assert.equal(stretch.cropWidth, 2400);
  assert.equal(stretch.cropHeight, 1600);
  assert.equal(stretch.needsPadFill, false);
});

test('built-in demo specs and quick presets are valid and crisp', () => {
  assert.equal(DEMO_PHOTO_SPECS.length, 4);
  assert.deepEqual(
    DEMO_PHOTO_SPECS.map((s) => `${s.width}x${s.height}`),
    ['2400x1600', '1600x2400', '1800x1800', '2560x1080'],
  );
  assert.equal(RESIZE_PRESETS.length, 8);
  for (const preset of RESIZE_PRESETS) {
    const merged = makeSettings(preset.settings);
    assert.deepEqual(validateResizeSettings(merged), []);
  }
});

test('step-halving downscale plan halves iteratively to target', () => {
  const steps = buildStepHalvingPlan(4000, 3000, 500, 375);
  assert.deepEqual(steps, [
    { width: 2000, height: 1500 },
    { width: 1000, height: 750 },
    { width: 500, height: 375 },
  ]);

  const direct = buildStepHalvingPlan(1200, 800, 800, 533);
  assert.deepEqual(direct, [{ width: 800, height: 533 }]);
});

test('filename templating, sanitization, deduplication, and format resolution', () => {
  assert.equal(resolveOutputFormat('original', 'image/png'), 'image/png');
  assert.equal(resolveOutputFormat('image/webp', 'image/jpeg'), 'image/webp');
  assert.equal(formatToExtension('image/jpeg'), 'jpg');
  assert.equal(formatToExtension('image/webp'), 'webp');
  assert.equal(formatToExtension('image/png'), 'png');

  assert.equal(
    buildOutputFilename('My Photo!.PNG', '{name}_{w}x{h}', 1200, 800, 'image/jpeg', 'image/png'),
    'My-Photo!_1200x800.jpg',
  );
  assert.equal(
    buildOutputFilename('shot.jpg', '{name}_resized', 800, 600, 'original', 'image/jpeg'),
    'shot_resized.jpg',
  );
  assert.equal(
    buildOutputFilename('hero.webp', '_web', 1200, 630, 'image/webp', 'image/webp'),
    'hero_web.webp',
  );
  assert.equal(
    buildOutputFilename('hero.jpg', '   ', 640, 480, 'image/png', 'image/jpeg'),
    'hero_640x480.png',
  );

  assert.deepEqual(dedupeFilenames(['a.jpg', 'A.jpg', 'a.jpg', 'b.png']), [
    'a.jpg',
    'A-2.jpg',
    'a-3.jpg',
    'b.png',
  ]);
  // A generated name must not collide with a real name that appears later in the batch.
  assert.deepEqual(dedupeFilenames(['a.png', 'a.png', 'a-2.png']), ['a.png', 'a-2.png', 'a-2-2.png']);
  const crowded = dedupeFilenames(['x.jpg', 'x.jpg', 'x-2.jpg', 'x-2.jpg']);
  assert.equal(new Set(crowded.map((name) => name.toLowerCase())).size, 4);
  assert.deepEqual(dedupeFilenames(['README', 'README']), ['README', 'README-2']);
});

test('validation helpers enforce bounds, MIME types, batch limits, and hex colors', () => {
  assert.deepEqual(validateFileMeta('pic.jpg', 'image/jpeg', 12000), {
    ok: true,
    normalizedMime: 'image/jpeg',
  });
  assert.deepEqual(validateFileMeta('pic.webp', '', 5000), {
    ok: true,
    normalizedMime: 'image/webp',
  });
  assert.deepEqual(validateFileMeta('empty.png', 'image/png', 0), {
    ok: false,
    error: 'empty',
  });
  assert.deepEqual(validateFileMeta('huge.png', 'image/png', MAX_FILE_BYTES + 1), {
    ok: false,
    error: 'too_large',
  });
  assert.deepEqual(validateFileMeta('doc.pdf', 'application/pdf', 2000), {
    ok: false,
    error: 'type',
  });

  assert.deepEqual(validateBatchAdmission(48, 5, MAX_BATCH_FILES), {
    acceptedCount: 2,
    rejectedCount: 3,
  });

  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('#1a2b3c'), true);
  assert.equal(isValidHexColor('123456'), false);
  assert.equal(normalizeHexColor('#abc'), '#AABBCC');
  assert.equal(normalizeHexColor('bad'), '#FFFFFF');

  assert.deepEqual(
    validateResizeSettings(makeSettings({ mode: 'percent', percent: 500, bgHex: 'nope' })),
    ['percent', 'bgHex'],
  );
  assert.deepEqual(validateResizeSettings(makeSettings({ mode: 'width', width: 4 })), ['width']);
});

test('estimateOutputBytes scales downward with smaller dimensions and WebP format', () => {
  const sameJpeg = estimateOutputBytes(
    2_000_000,
    2400,
    1600,
    2400,
    1600,
    'image/jpeg',
    'image/jpeg',
    85,
  );
  const halfWebp = estimateOutputBytes(2_000_000, 2400, 1600, 1200, 800, 'image/jpeg', 'image/webp', 80);
  assert.ok(halfWebp < sameJpeg * 0.4);
});

test('crc32 matches standard IEEE 802.3 vector', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(bytes), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0x00000000);
});

test('createStoreZip writes valid UTF-8 STORE ZIP binary structure', () => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const payloadA = encoder.encode('hello-resize-a');
  const payloadB = new Uint8Array([0, 1, 2, 3, 254, 255]);
  const unicodeName = 'ảnh-mẫu_1200x800.webp';

  const zip = createStoreZip([
    { name: 'coastal_1200x800.jpg', data: payloadA, modifiedAt: new Date(2026, 0, 15, 10, 30, 0) },
    { name: unicodeName, data: payloadB, modifiedAt: new Date(2026, 0, 15, 10, 30, 0) },
  ]);

  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

  // Verify local header 1
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(6, true), 0x0800); // UTF-8 flag
  assert.equal(view.getUint16(8, true), 0); // STORE method
  assert.equal(view.getUint32(14, true), crc32(payloadA));
  assert.equal(view.getUint32(18, true), payloadA.length);
  assert.equal(view.getUint32(22, true), payloadA.length);
  const nameLen1 = view.getUint16(26, true);
  assert.equal(decoder.decode(zip.subarray(30, 30 + nameLen1)), 'coastal_1200x800.jpg');
  const dataStart1 = 30 + nameLen1;
  assert.deepEqual(zip.subarray(dataStart1, dataStart1 + payloadA.length), payloadA);

  // Verify local header 2 (UTF-8 filename)
  const offset2 = dataStart1 + payloadA.length;
  assert.equal(view.getUint32(offset2, true), 0x04034b50);
  assert.equal(view.getUint16(offset2 + 6, true), 0x0800);
  assert.equal(view.getUint32(offset2 + 14, true), crc32(payloadB));
  const nameLen2 = view.getUint16(offset2 + 26, true);
  assert.equal(decoder.decode(zip.subarray(offset2 + 30, offset2 + 30 + nameLen2)), unicodeName);
  const dataStart2 = offset2 + 30 + nameLen2;
  assert.deepEqual(zip.subarray(dataStart2, dataStart2 + payloadB.length), payloadB);

  // Verify EOCD record
  const eocdOffset = zip.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 2);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  assert.equal(cdOffset, dataStart2 + payloadB.length);
  assert.equal(view.getUint32(cdOffset, true), 0x02014b50);
});
