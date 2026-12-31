import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  ASPECT_PRESETS,
  autoCalculateSlideCount,
  buildSlideFilename,
  buildStitchedFilename,
  clampAnchor,
  clampOverlap,
  clampQuality,
  clampSlideCount,
  computeSplitPlan,
  computeStripWidth,
  formatByteSize,
  formatDimensions,
  formatPercent,
  getCanvasMimeType,
  MAX_FILE_BYTES,
  MAX_IMAGE_PIXELS,
  MAX_OVERLAP_PX,
  MAX_SLIDES,
  MIN_SLIDES,
  normalizeHexColor,
  validateImageDimensions,
  validateImageFileMeta,
  type PresetId,
} from '../src/apps/carousel-image-splitter/splitter.ts';

test('worked example: 4000x1350 panorama into 3 Portrait 4:5 slides in Cover mode', () => {
  const res = computeSplitPlan({
    srcWidth: 4000,
    srcHeight: 1350,
    presetId: 'portrait-4-5',
    slideCount: 3,
    fitMode: 'cover',
    anchor: 0.5,
    overlapPx: 0,
    format: 'png',
  });
  if (!res.ok) assert.fail(res.error);

  const plan = res.value;
  assert.equal(plan.stripWidth, 3240);
  assert.equal(plan.stripHeight, 1350);
  assert.equal(plan.stridePx, 1080);
  assert.equal(plan.adjustAxis, 'horizontal');
  assert.equal(plan.cropRect.x, 380);
  assert.equal(plan.cropRect.y, 0);
  assert.equal(plan.cropRect.width, 3240);
  assert.equal(plan.cropRect.height, 1350);
  assert.ok(Math.abs(plan.coverageRatio - 0.81) < 1e-9);
  assert.ok(plan.maxAspectDistortion < 1e-9);

  assert.equal(plan.slides.length, 3);
  assert.deepEqual(
    plan.slides.map((s) => ({
      sx: s.sx,
      sy: s.sy,
      sw: s.sw,
      sh: s.sh,
      outW: s.outputWidth,
      outH: s.outputHeight,
      filename: s.filename,
    })),
    [
      { sx: 380, sy: 0, sw: 1080, sh: 1350, outW: 1080, outH: 1350, filename: 'slide-01.png' },
      { sx: 1460, sy: 0, sw: 1080, sh: 1350, outW: 1080, outH: 1350, filename: 'slide-02.png' },
      { sx: 2540, sy: 0, sw: 1080, sh: 1350, outW: 1080, outH: 1350, filename: 'slide-03.png' },
    ],
  );
  assert.equal(plan.stitchedFilename, 'carousel-strip-3x-1080x1350.png');
});

test('sample panorama 4320x1350 matches 4 Portrait 4:5 slides with zero cropping', () => {
  const optimal = autoCalculateSlideCount(4320, 1350, 'portrait-4-5');
  assert.equal(optimal, 4);

  const res = computeSplitPlan({
    srcWidth: 4320,
    srcHeight: 1350,
    presetId: 'portrait-4-5',
    slideCount: optimal,
    fitMode: 'cover',
    anchor: 0.5,
    overlapPx: 0,
    format: 'webp',
  });
  if (!res.ok) assert.fail(res.error);

  const plan = res.value;
  assert.equal(plan.adjustAxis, 'none');
  assert.equal(plan.coverageRatio, 1);
  assert.equal(plan.cropRect.x, 0);
  assert.equal(plan.cropRect.width, 4320);
  assert.equal(plan.slides[3].filename, 'slide-04.webp');
});

test('cover mode horizontal anchor shifts crop between left, center, and right', () => {
  const make = (anchor: number) => {
    const res = computeSplitPlan({
      srcWidth: 4000,
      srcHeight: 1350,
      presetId: 'portrait-4-5',
      slideCount: 3,
      fitMode: 'cover',
      anchor,
      overlapPx: 0,
      format: 'png',
    });
    if (!res.ok) assert.fail(res.error);
    return res.value;
  };

  assert.equal(make(0).cropRect.x, 0);
  assert.equal(make(0.5).cropRect.x, 380);
  assert.equal(make(1).cropRect.x, 760);
});

test('cover mode vertical crop activates for tall images', () => {
  const res = computeSplitPlan({
    srcWidth: 2160,
    srcHeight: 2000,
    presetId: 'portrait-4-5',
    slideCount: 2,
    fitMode: 'cover',
    anchor: 0.25,
    overlapPx: 0,
    format: 'jpeg',
  });
  if (!res.ok) assert.fail(res.error);

  const plan = res.value;
  assert.equal(plan.adjustAxis, 'vertical');
  assert.equal(plan.cropRect.width, 2160);
  assert.equal(plan.cropRect.height, 1350);
  assert.equal(plan.cropRect.y, (2000 - 1350) * 0.25);
  assert.ok(plan.maxAspectDistortion < 1e-9);
  assert.equal(plan.slides[0].filename, 'slide-01.jpg');
});

test('contain mode pads top/bottom for wide image and left/right for tall image', () => {
  const wideRes = computeSplitPlan({
    srcWidth: 4000,
    srcHeight: 1000,
    presetId: 'square-1-1',
    slideCount: 2,
    fitMode: 'contain',
    anchor: 0.5,
    overlapPx: 0,
    format: 'png',
  });
  if (!wideRes.ok) assert.fail(wideRes.error);

  const wide = wideRes.value;
  assert.equal(wide.adjustAxis, 'vertical');
  assert.equal(wide.stripWidth, 2160);
  assert.equal(wide.stripHeight, 1080);
  assert.equal(wide.stripDrawRect.width, 2160);
  assert.equal(wide.stripDrawRect.height, 540);
  assert.equal(wide.stripDrawRect.y, 270);
  assert.ok(Math.abs(wide.coverageRatio - 0.5) < 1e-9);
  assert.ok(wide.maxAspectDistortion < 1e-9);

  // Tall square inside 4-slide landscape strip leaves outer slides padding-only
  const tallRes = computeSplitPlan({
    srcWidth: 1000,
    srcHeight: 1000,
    presetId: 'square-1-1',
    slideCount: 4,
    fitMode: 'contain',
    anchor: 0.5,
    overlapPx: 0,
    format: 'png',
  });
  if (!tallRes.ok) assert.fail(tallRes.error);

  const tall = tallRes.value;
  assert.equal(tall.adjustAxis, 'horizontal');
  assert.equal(tall.stripDrawRect.width, 1080);
  assert.equal(tall.stripDrawRect.x, 1620);
  assert.equal(tall.slides[0].sw, 0);
  assert.equal(tall.slides[3].sw, 0);
  assert.ok(tall.slides[1].sw > 0 && tall.slides[2].sw > 0);
  assert.ok(tall.maxAspectDistortion < 1e-9);
});

test('seam overlap shares exact boundary pixels and preserves slide dimensions', () => {
  const res = computeSplitPlan({
    srcWidth: 3160,
    srcHeight: 1350,
    presetId: 'portrait-4-5',
    slideCount: 3,
    fitMode: 'cover',
    anchor: 0.5,
    overlapPx: 40,
    format: 'png',
  });
  if (!res.ok) assert.fail(res.error);

  const plan = res.value;
  assert.equal(plan.stridePx, 1040);
  assert.equal(plan.stripWidth, 3160);
  assert.equal(computeStripWidth(1080, 3, 40), 3160);
  assert.equal(plan.coverageRatio, 1);

  assert.deepEqual(
    plan.slides.map((s) => [s.stripStartX, s.stripEndX, s.overlapLeft, s.overlapRight]),
    [
      [0, 1080, 0, 40],
      [1040, 2120, 40, 40],
      [2080, 3160, 40, 0],
    ],
  );
  assert.equal(plan.slides[1].stripStartX, plan.slides[0].stripEndX - 40);
  assert.equal(plan.slides[2].stripStartX, plan.slides[1].stripEndX - 40);
  assert.ok(plan.slides.every((s) => s.outputWidth === 1080 && s.outputHeight === 1350));
});

test('all aspect ratio presets produce distortion-free cover slices', () => {
  for (const preset of ASPECT_PRESETS) {
    const res = computeSplitPlan({
      srcWidth: 5000,
      srcHeight: 2000,
      presetId: preset.id,
      slideCount: 4,
      fitMode: 'cover',
      anchor: 0.5,
      overlapPx: 20,
      format: 'png',
    });
    if (!res.ok) assert.fail(`${preset.id}: ${res.error}`);
    assert.equal(res.value.preset.width, preset.width);
    assert.equal(res.value.preset.height, preset.height);
    assert.ok(res.value.maxAspectDistortion < 1e-9);
  }
});

test('autoCalculateSlideCount clamps to [2, 10] and accounts for overlap', () => {
  assert.equal(autoCalculateSlideCount(1080, 1080, 'square-1-1'), MIN_SLIDES);
  assert.equal(autoCalculateSlideCount(2160, 1080, 'square-1-1'), 2);
  assert.equal(autoCalculateSlideCount(5400, 1080, 'square-1-1'), 5);
  assert.equal(autoCalculateSlideCount(20000, 1000, 'square-1-1'), MAX_SLIDES);
  assert.equal(autoCalculateSlideCount(0, 1000, 'square-1-1'), 3);
  assert.equal(autoCalculateSlideCount(3160, 1350, 'portrait-4-5', 40), 3);
});

test('computeSplitPlan rejects invalid inputs with typed error codes', () => {
  const badDim = computeSplitPlan({
    srcWidth: 0,
    srcHeight: 1000,
    presetId: 'portrait-4-5',
    slideCount: 3,
    fitMode: 'cover',
    anchor: 0.5,
    overlapPx: 0,
    format: 'png',
  });
  assert.deepEqual(badDim, { ok: false, error: 'invalid_dimensions' });

  const badCount = computeSplitPlan({
    srcWidth: 3000,
    srcHeight: 1000,
    presetId: 'portrait-4-5',
    slideCount: 1,
    fitMode: 'cover',
    anchor: 0.5,
    overlapPx: 0,
    format: 'png',
  });
  assert.deepEqual(badCount, { ok: false, error: 'invalid_slide_count' });

  const badPreset = computeSplitPlan({
    srcWidth: 3000,
    srcHeight: 1000,
    presetId: 'unknown' as PresetId,
    slideCount: 3,
    fitMode: 'cover',
    anchor: 0.5,
    overlapPx: 0,
    format: 'png',
  });
  assert.deepEqual(badPreset, { ok: false, error: 'invalid_preset' });

  const badOverlap = computeSplitPlan({
    srcWidth: 3000,
    srcHeight: 1000,
    presetId: 'portrait-4-5',
    slideCount: 3,
    fitMode: 'cover',
    anchor: 0.5,
    overlapPx: MAX_OVERLAP_PX + 1,
    format: 'png',
  });
  assert.deepEqual(badOverlap, { ok: false, error: 'invalid_overlap' });
});

test('file and image dimension validation enforce MIME, size, and pixel limits', () => {
  assert.deepEqual(validateImageFileMeta('image/jpeg', 1024), { ok: true, value: true });
  assert.deepEqual(validateImageFileMeta('image/png', MAX_FILE_BYTES), { ok: true, value: true });
  assert.deepEqual(validateImageFileMeta('image/gif', 1024), { ok: false, error: 'invalid_type' });
  assert.deepEqual(validateImageFileMeta('image/webp', 0), { ok: false, error: 'file_too_large' });
  assert.deepEqual(validateImageFileMeta('image/webp', MAX_FILE_BYTES + 1), {
    ok: false,
    error: 'file_too_large',
  });

  assert.deepEqual(validateImageDimensions(4000, 1350), {
    ok: true,
    value: { width: 4000, height: 1350 },
  });
  assert.deepEqual(validateImageDimensions(-10, 500), {
    ok: false,
    error: 'invalid_dimensions',
  });
  assert.deepEqual(validateImageDimensions(10000, 5000), {
    ok: false,
    error: 'too_many_pixels',
  });
  assert.ok(10000 * 5000 > MAX_IMAGE_PIXELS);
});

test('formatting, filename, MIME, and clamp helpers behave cleanly', () => {
  assert.equal(clampSlideCount(1), MIN_SLIDES);
  assert.equal(clampSlideCount(99), MAX_SLIDES);
  assert.equal(clampSlideCount(Number.NaN), 3);

  assert.equal(clampAnchor(-2), 0);
  assert.equal(clampAnchor(2), 1);
  assert.equal(clampAnchor(Number.NaN), 0.5);

  assert.equal(clampOverlap(-5, 1080), 0);
  assert.equal(clampOverlap(500, 1080), MAX_OVERLAP_PX);
  assert.equal(clampOverlap(150, 200), 99);

  assert.equal(clampQuality(0.1), 0.5);
  assert.equal(clampQuality(1.5), 1);

  assert.equal(normalizeHexColor('#abc'), '#aabbcc');
  assert.equal(normalizeHexColor('#112233'), '#112233');
  assert.equal(normalizeHexColor('bad', '#0f172a'), '#0f172a');

  assert.equal(getCanvasMimeType('png'), 'image/png');
  assert.equal(getCanvasMimeType('jpeg'), 'image/jpeg');
  assert.equal(getCanvasMimeType('webp'), 'image/webp');

  assert.equal(buildSlideFilename(1, 'png'), 'slide-01.png');
  assert.equal(buildSlideFilename(10, 'jpeg'), 'slide-10.jpg');
  assert.equal(buildSlideFilename(3, 'webp'), 'slide-03.webp');
  assert.equal(buildStitchedFilename(4, 1080, 1350, 'jpeg'), 'carousel-strip-4x-1080x1350.jpg');

  assert.equal(formatDimensions(3240, 1350), '3240 × 1350 px');
  assert.equal(formatByteSize(0), '0 B');
  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(2048), '2.0 KB');
  assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');
});

test('file sizes and percentages use the decimal separator of the page locale', () => {
  assert.equal(formatByteSize(2048, 'de'), '2,0 KB');
  assert.equal(formatByteSize(2 * 1024 * 1024, 'es-es'), '2,00 MB');
  assert.equal(formatByteSize(2048, 'es-419'), '2.0 KB');
  assert.equal(formatByteSize(512, 'de'), '512 B');
  assert.equal(formatPercent(0.81, 'de'), '81,0');
  assert.equal(formatPercent(1, 'ja'), '100.0');
  assert.equal(formatPercent(Number.NaN, 'de'), '0,0');
});

test('byte sizes switch units on the printed value, not on the raw value', () => {
  assert.equal(formatByteSize(1023, 'en'), '1023 B');
  assert.equal(formatByteSize(1023.6, 'en'), '1.0 KB');
  assert.equal(formatByteSize(1048524, 'en'), '1023.9 KB');
  assert.equal(formatByteSize(1048570, 'en'), '1.00 MB');
  assert.equal(formatByteSize(1048576, 'en'), '1.00 MB');
  assert.equal(formatByteSize(1048570, 'de'), '1,00 MB');
});

test('copy does not call opening a local image an upload', () => {
  const en = JSON.parse(
    readFileSync(
      new URL('../src/apps/carousel-image-splitter/locales/en.json', import.meta.url),
      'utf8',
    ),
  );
  assert.doesNotMatch(en.steps[0], /upload/i);
  assert.doesNotMatch(en.ui.emptyPrompt, /upload|load|charge/i);
  assert.doesNotMatch(en.ui.loadSample, /load|upload|charge/i);
});
