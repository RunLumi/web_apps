import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeThumbnailPixels,
  auditThumbnailSpec,
  buildExportFilename,
  clamp,
  computeAuditSheetLayout,
  computeCoverFitRect,
  computeOverlayGeometry,
  computeTimestampPillGeometry,
  estimateCompressionStatus,
  formatAspectRatioLabel,
  formatDurationSeconds,
  MAX_UPLOAD_BYTES,
  parseDurationString,
  rec709Luminance,
  sanitizeFilenameStem,
  validateThumbnailFile,
  YOUTUBE_IDEAL_HEIGHT,
  YOUTUBE_IDEAL_WIDTH,
  YOUTUBE_MAX_BYTES,
  YOUTUBE_SAFE_BYTES,
} from '../src/apps/youtube-thumbnail-safe-zone/thumbnail.ts';

function fillRgba(
  width: number,
  height: number,
  fn: (x: number, y: number) => [number, number, number],
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = fn(x, y);
      const o = (y * width + x) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    }
  }
  return data;
}

test('validateThumbnailFile accepts valid PNG/JPEG/WebP and rejects bad inputs', () => {
  assert.deepEqual(
    validateThumbnailFile({ name: 'cover.png', type: 'image/png', size: 120_000 }),
    { ok: true },
  );
  assert.deepEqual(
    validateThumbnailFile({ name: 'PHOTO.JPG', type: 'image/jpeg', size: 800_000 }),
    { ok: true },
  );
  assert.deepEqual(
    validateThumbnailFile({ name: 'thumb.webp', type: 'image/webp', size: 420_000 }),
    { ok: true },
  );
  assert.deepEqual(
    validateThumbnailFile({ name: 'fallback.png', type: '', size: 1024 }),
    { ok: true },
  );
  assert.deepEqual(
    validateThumbnailFile({ name: 'empty.png', type: 'image/png', size: 0 }),
    { ok: false, reason: 'empty' },
  );
  assert.deepEqual(
    validateThumbnailFile({ name: 'huge.png', type: 'image/png', size: MAX_UPLOAD_BYTES + 1 }),
    { ok: false, reason: 'too_large' },
  );
  assert.deepEqual(
    validateThumbnailFile({ name: 'anim.gif', type: 'image/gif', size: 50_000 }),
    { ok: false, reason: 'unsupported_type' },
  );
  assert.deepEqual(
    validateThumbnailFile({ name: 'vector.svg', type: 'image/svg+xml', size: 4_000 }),
    { ok: false, reason: 'unsupported_type' },
  );
  assert.deepEqual(
    validateThumbnailFile({ name: 'fake.png', type: 'text/plain', size: 100 }),
    { ok: false, reason: 'unsupported_type' },
  );
});

test('parseDurationString and formatDurationSeconds handle valid and invalid inputs', () => {
  assert.equal(formatDurationSeconds(0), '0:00');
  assert.equal(formatDurationSeconds(45), '0:45');
  assert.equal(formatDurationSeconds(754), '12:34');
  assert.equal(formatDurationSeconds(3862), '1:04:22');

  const short = parseDurationString('12:34');
  assert.equal(short.valid, true);
  assert.equal(short.normalized, '12:34');
  assert.equal(short.totalSeconds, 754);
  assert.equal(short.charCount, 5);
  assert.equal(short.hasHours, false);

  const rawSec = parseDurationString('754');
  assert.equal(rawSec.valid, true);
  assert.equal(rawSec.normalized, '12:34');

  const long = parseDurationString('1:04:22');
  assert.equal(long.valid, true);
  assert.equal(long.normalized, '1:04:22');
  assert.equal(long.totalSeconds, 3862);
  assert.equal(long.charCount, 7);
  assert.equal(long.hasHours, true);

  assert.equal(parseDurationString('').valid, false);
  assert.equal(parseDurationString('12:60').valid, false);
  assert.equal(parseDurationString('1:75:00').valid, false);
  assert.equal(parseDurationString('-5:10').valid, false);
  assert.equal(parseDurationString('abc').valid, false);
  assert.equal(parseDurationString('123:45:67:89').valid, false);
});

test('computeTimestampPillGeometry matches worked example exact pixels', () => {
  const pillShort = computeTimestampPillGeometry('12:34', YOUTUBE_IDEAL_WIDTH, YOUTUBE_IDEAL_HEIGHT);
  assert.equal(pillShort.widthPx, 152);
  assert.equal(pillShort.heightPx, 71);
  assert.equal(pillShort.marginPx, 28);
  assert.equal(pillShort.pxRect.x, 1100);
  assert.equal(pillShort.pxRect.y, 621);
  assert.equal(pillShort.charCount, 5);

  const pillLong = computeTimestampPillGeometry('1:04:22', YOUTUBE_IDEAL_WIDTH, YOUTUBE_IDEAL_HEIGHT);
  assert.equal(pillLong.widthPx, 191);
  assert.equal(pillLong.heightPx, 71);
  assert.equal(pillLong.marginPx, 28);
  assert.equal(pillLong.pxRect.x, 1061);
  assert.equal(pillLong.pxRect.y, 621);
  assert.equal(pillLong.charCount, 7);

  // Confirm 1:04:22 is exactly 39 px wider than 12:34 on 1280x720
  assert.equal(pillLong.widthPx - pillShort.widthPx, 39);
});

test('computeOverlayGeometry clamps watched percent and keeps rects inside [0, 1]', () => {
  const geom = computeOverlayGeometry('12:34', 150);
  assert.equal(geom.progressBar.w, 1);

  const geomNeg = computeOverlayGeometry('12:34', -20);
  assert.equal(geomNeg.progressBar.w, 0);

  const geomMid = computeOverlayGeometry('1:04:22', 38);
  assert.equal(geomMid.progressBar.w, 0.38);
  assert.ok(geomMid.timestamp.x + geomMid.timestamp.w < 1);
  assert.ok(geomMid.timestamp.y + geomMid.timestamp.h < 1);
  assert.ok(geomMid.watchLater.y < geomMid.addToQueue.y);
  assert.equal(geomMid.titleFocus.x, 0.06);
  assert.equal(geomMid.titleFocus.w, 0.88);
});

test('analyzeThumbnailPixels distinguishes clean, punchy, and timestamp-colliding images', () => {
  assert.equal(Math.round(rec709Luminance(255, 255, 255)), 255);
  assert.equal(Math.round(rec709Luminance(0, 0, 0)), 0);

  // Empty buffer guard
  const empty = analyzeThumbnailPixels(new Uint8ClampedArray(0), 0, 0, '12:34');
  assert.equal(empty.qualityScore, 0);
  assert.equal(empty.contrastRatio, 1);

  const w = 160;
  const h = 90;

  // Flat uniform gray
  const flat = fillRgba(w, h, () => [128, 128, 128]);
  const flatMetrics = analyzeThumbnailPixels(flat, w, h, '12:34');
  assert.equal(flatMetrics.dynamicRange, 0);
  assert.equal(flatMetrics.contrastRatio, 1);
  assert.equal(flatMetrics.contrastLevel, 'low');
  assert.equal(flatMetrics.clutterScore, 0);
  assert.equal(flatMetrics.timestampCollisionRisk, 0);

  // Punchy dark/bright split with calm dark bottom-right timestamp corner
  const clean = fillRgba(w, h, (x, y) => {
    if (x < w * 0.45 && y < h * 0.72) return [245, 240, 230];
    return [18, 22, 30];
  });
  const cleanMetrics = analyzeThumbnailPixels(clean, w, h, '12:34');
  assert.equal(cleanMetrics.contrastLevel, 'punchy');
  assert.equal(cleanMetrics.timestampRiskLevel, 'low');
  assert.equal(cleanMetrics.clutterLevel, 'clean');
  assert.ok(cleanMetrics.qualityScore >= 85);

  // Noisy high-contrast 3px vertical stripes directly inside bottom-right timestamp zone
  const busyCorner = fillRgba(w, h, (x, y) => {
    if (x >= w * 0.8 && y >= h * 0.8) {
      return Math.floor(x / 3) % 2 === 0 ? [255, 255, 255] : [0, 0, 0];
    }
    return x < w * 0.5 ? [240, 240, 240] : [25, 25, 35];
  });
  const busyMetrics = analyzeThumbnailPixels(busyCorner, w, h, '1:04:22');
  assert.ok(busyMetrics.timestampEdgeDensity > 0.5);
  assert.equal(busyMetrics.timestampRiskLevel, 'high');
  assert.ok(busyMetrics.timestampCollisionRisk > cleanMetrics.timestampCollisionRisk + 50);
});

test('auditThumbnailSpec verifies exact worked example numbers and boundary cases', () => {
  // Worked example A: passing 1280x720 under 2 MB
  const pass = auditThumbnailSpec({
    width: 1280,
    height: 720,
    sizeBytes: 1_480_000,
    durationText: '1:04:22',
    quality: null,
  });
  assert.equal(pass.exactIdealResolution, true);
  assert.equal(pass.resolutionStatus, 'pass');
  assert.equal(pass.aspectLabel, '16:9');
  assert.equal(pass.aspectDeltaPct, 0);
  assert.equal(pass.aspectStatus, 'pass');
  assert.equal(pass.fileSizeStatus, 'pass');
  assert.equal(pass.fileSizeOverLimitBytes, 0);
  assert.equal(pass.percentOfLimit, 70.6);
  assert.equal(pass.overallStatus, 'pass');
  assert.equal(pass.readinessScore, 100);

  // Worked example B: failing 2,400,000 B file
  const over = auditThumbnailSpec({
    width: 1280,
    height: 720,
    sizeBytes: 2_400_000,
    durationText: '12:34',
    quality: null,
  });
  assert.equal(over.fileSizeStatus, 'fail');
  assert.equal(over.fileSizeOverLimitBytes, 302_848);
  assert.equal(over.percentOfLimit, 114.4);
  assert.equal(over.overallStatus, 'fail');
  assert.equal(over.readinessScore, 67);

  // Decimal/binary boundary caution zone (between 2,000,000 and 2,097,152)
  const near = auditThumbnailSpec({
    width: 1280,
    height: 720,
    sizeBytes: YOUTUBE_SAFE_BYTES + 10_000,
    durationText: '12:34',
    quality: null,
  });
  assert.equal(near.fileSizeStatus, 'warn');
  assert.equal(near.overallStatus, 'warn');

  // Exact binary 2 MiB ceiling passes warn threshold (not fail)
  assert.equal(estimateCompressionStatus(YOUTUBE_MAX_BYTES).overLimit, false);
  assert.equal(estimateCompressionStatus(YOUTUBE_MAX_BYTES + 1).overLimit, true);

  // Below minimum 640x360 fails resolution
  const tiny = auditThumbnailSpec({
    width: 480,
    height: 270,
    sizeBytes: 120_000,
    durationText: '5:00',
    quality: null,
  });
  assert.equal(tiny.resolutionStatus, 'fail');
  assert.equal(tiny.overallStatus, 'fail');

  // 1:1 square fails 16:9 check
  const square = auditThumbnailSpec({
    width: 1080,
    height: 1080,
    sizeBytes: 500_000,
    durationText: '5:00',
    quality: null,
  });
  assert.equal(square.aspectLabel, '1:1');
  assert.equal(square.aspectStatus, 'fail');

  // Slight drift (1280x700) warns on aspect ratio
  const drift = auditThumbnailSpec({
    width: 1280,
    height: 700,
    sizeBytes: 500_000,
    durationText: 'bad',
    quality: null,
  });
  assert.equal(drift.aspectStatus, 'warn');
  assert.equal(drift.durationStatus, 'warn');
});

test('helpers: clamp, aspect label, cover crop, filename sanitization, audit sheet layout', () => {
  assert.equal(clamp(NaN, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp(-2, 0, 10), 0);

  assert.equal(formatAspectRatioLabel(1280, 720), '16:9');
  assert.equal(formatAspectRatioLabel(1600, 1000), '16:10');
  assert.equal(formatAspectRatioLabel(1024, 768), '4:3');
  assert.equal(formatAspectRatioLabel(1080, 1920), '9:16');
  assert.equal(formatAspectRatioLabel(0, 0), '0:0');

  // Wider source cropped horizontally
  const cropWide = computeCoverFitRect(2000, 720, 1280, 720);
  assert.equal(cropWide.srcW, 1280);
  assert.equal(cropWide.srcX, 360);
  assert.equal(cropWide.srcY, 0);

  // Taller source cropped vertically
  const cropTall = computeCoverFitRect(1280, 1000, 1280, 720);
  assert.equal(cropTall.srcH, 720);
  assert.equal(cropTall.srcY, 140);
  assert.equal(cropTall.srcX, 0);

  assert.equal(sanitizeFilenameStem('My Summer Vlog #1!!.PNG'), 'my-summer-vlog-1');
  assert.equal(sanitizeFilenameStem('!!!.jpg'), 'youtube-thumbnail');
  assert.equal(buildExportFilename('Cover.png', '1280x720', 'image/jpeg'), 'cover-1280x720.jpg');
  assert.equal(buildExportFilename('Cover.png', '1280x720', 'image/webp'), 'cover-1280x720.webp');
  assert.equal(buildExportFilename('Cover.jpg', 'safe-zone-audit', 'image/png'), 'cover-safe-zone-audit.png');

  const sheet = computeAuditSheetLayout(1600, 1020);
  assert.equal(sheet.width, 1600);
  assert.equal(sheet.mainPreview.w, 960);
  assert.equal(sheet.mainPreview.h, 540);
  assert.ok(sheet.sidebarPanel.w > 400);
});
