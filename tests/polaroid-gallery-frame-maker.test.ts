import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildExportFilename,
  computeCaptionMetrics,
  computeCardLayout,
  computeDateStampMetrics,
  computeOutputCanvas,
  computePhotoDrawPlan,
  computeRotatedBoundingBox,
  DEFAULT_PAPER_HEX,
  extensionForMime,
  formatByteSize,
  formatFilmDateStamp,
  getContrastInkColor,
  isLosslessExport,
  isValidHexColor,
  MAX_FILE_BYTES,
  normalizeHexColor,
  sanitizeFilenameStem,
  validateImageFileMeta,
} from '../src/apps/polaroid-gallery-frame-maker/frame.ts';

describe('polaroid-gallery-frame-maker frame geometry', () => {
  it('matches the exact worked example for Classic Polaroid 88×107 mm at 1600 px long edge', () => {
    const card = computeCardLayout({
      style: 'polaroid',
      sourceWidth: 3000,
      sourceHeight: 2000,
      longEdgePx: 1600,
      borderScale: 1.0,
      doubleMat: false,
      hasCaption: false,
    });

    assert.equal(card.width, 1316);
    assert.equal(card.height, 1600);
    assert.equal(card.sidePad, 67);
    assert.equal(card.topPad, 67);
    assert.equal(card.bottomPad, 351);
    assert.equal(card.window.x, 67);
    assert.equal(card.window.y, 67);
    assert.equal(card.window.w, 1182);
    assert.equal(card.window.h, 1182);
    assert.equal(card.aspectRatioLabel, '88:107');

    const crop = computePhotoDrawPlan(3000, 2000, card.window, 'cover', 1.0, 0, 0);
    assert.equal(crop.sx, 500);
    assert.equal(crop.sy, 0);
    assert.equal(crop.sw, 2000);
    assert.equal(crop.sh, 2000);
    assert.equal(crop.canPanX, true);
    assert.equal(crop.canPanY, false);
  });

  it('computes Square Instant 1:1 outer card and balanced square window', () => {
    const card = computeCardLayout({
      style: 'square-instant',
      sourceWidth: 1500,
      sourceHeight: 1000,
      longEdgePx: 1600,
      borderScale: 1.0,
      doubleMat: false,
      hasCaption: false,
    });

    assert.equal(card.width, 1600);
    assert.equal(card.height, 1600);
    assert.equal(card.window.w, card.window.h);
    assert.ok(card.bottomPad > card.topPad);
    assert.equal(card.aspectRatioLabel, '1:1');
  });

  it('computes authentic Fujifilm Instax Mini tall card proportions', () => {
    const card = computeCardLayout({
      style: 'instax-mini',
      sourceWidth: 1200,
      sourceHeight: 1600,
      longEdgePx: 1600,
      borderScale: 1.0,
      doubleMat: false,
      hasCaption: false,
    });

    assert.equal(card.width, 1005);
    assert.equal(card.height, 1600);
    const windowRatio = card.window.w / card.window.h;
    const realRatio = 46 / 62;
    assert.ok(Math.abs(windowRatio - realRatio) < 0.01);
    assert.equal(card.aspectRatioLabel, '54:86');
  });

  it('adapts Museum Gallery Mat dynamically to photo aspect and supports double mat', () => {
    const single = computeCardLayout({
      style: 'gallery-mat',
      sourceWidth: 3000,
      sourceHeight: 2000,
      longEdgePx: 2000,
      borderScale: 1.0,
      doubleMat: false,
      hasCaption: false,
    });
    assert.equal(single.width, 2000);
    assert.equal(single.cornerRadius, 0);
    assert.equal(single.innerMatInset, 0);
    assert.equal(single.topPad, single.bottomPad);
    assert.equal(single.topPad, single.sidePad);

    const doubled = computeCardLayout({
      style: 'gallery-mat',
      sourceWidth: 3000,
      sourceHeight: 2000,
      longEdgePx: 2000,
      borderScale: 1.0,
      doubleMat: true,
      hasCaption: true,
    });
    assert.equal(doubled.isDoubleMat, true);
    assert.ok(doubled.innerMatInset > 0);
    assert.ok(doubled.bottomPad > doubled.topPad);
  });

  it('clamps extreme border scale values cleanly', () => {
    const thin = computeCardLayout({
      style: 'polaroid',
      sourceWidth: 1000,
      sourceHeight: 1000,
      longEdgePx: 1200,
      borderScale: 0.1,
      doubleMat: false,
      hasCaption: false,
    });
    const minClamped = computeCardLayout({
      style: 'polaroid',
      sourceWidth: 1000,
      sourceHeight: 1000,
      longEdgePx: 1200,
      borderScale: 0.5,
      doubleMat: false,
      hasCaption: false,
    });
    assert.equal(thin.sidePad, minClamped.sidePad);
    assert.equal(thin.bottomPad, minClamped.bottomPad);

    const thick = computeCardLayout({
      style: 'polaroid',
      sourceWidth: 1000,
      sourceHeight: 1000,
      longEdgePx: 1200,
      borderScale: 9.0,
      doubleMat: false,
      hasCaption: false,
    });
    const maxClamped = computeCardLayout({
      style: 'polaroid',
      sourceWidth: 1000,
      sourceHeight: 1000,
      longEdgePx: 1200,
      borderScale: 2.0,
      doubleMat: false,
      hasCaption: false,
    });
    assert.equal(thick.sidePad, maxClamped.sidePad);
    assert.equal(thick.bottomPad, maxClamped.bottomPad);
  });
});

describe('polaroid-gallery-frame-maker crop & fit math', () => {
  it('clamps pan offsets strictly inside source bounds when zoomed in cover mode', () => {
    const win = { x: 50, y: 50, w: 1000, h: 1000 };
    const planRight = computePhotoDrawPlan(2000, 1000, win, 'cover', 2.0, 250, 180);
    assert.equal(planRight.sw, 500);
    assert.equal(planRight.sh, 500);
    assert.equal(planRight.sx, 1500);
    assert.equal(planRight.sy, 500);
    assert.equal(planRight.canPanX, true);
    assert.equal(planRight.canPanY, true);

    const planLeft = computePhotoDrawPlan(2000, 1000, win, 'cover', 2.0, -500, -500);
    assert.equal(planLeft.sx, 0);
    assert.equal(planLeft.sy, 0);
  });

  it('letterboxes whole photo centered inside window in contain mode', () => {
    const win = { x: 100, y: 80, w: 800, h: 800 };
    const wide = computePhotoDrawPlan(2000, 1000, win, 'contain', 2.0, 50, -50);
    assert.equal(wide.sx, 0);
    assert.equal(wide.sy, 0);
    assert.equal(wide.sw, 2000);
    assert.equal(wide.sh, 1000);
    assert.equal(wide.dw, 800);
    assert.equal(wide.dh, 400);
    assert.equal(wide.dx, 100);
    assert.equal(wide.dy, 280);
    assert.equal(wide.zoom, 1);
    assert.equal(wide.canPanX, false);
    assert.equal(wide.canPanY, false);

    const tall = computePhotoDrawPlan(1000, 2000, win, 'contain', 1.0, 0, 0);
    assert.equal(tall.dw, 400);
    assert.equal(tall.dh, 800);
    assert.equal(tall.dx, 300);
    assert.equal(tall.dy, 80);
  });
});

describe('polaroid-gallery-frame-maker backdrop & rotation bounding box', () => {
  it('expands bounding box accurately when tilted', () => {
    const flat = computeRotatedBoundingBox(1000, 1200, 0);
    assert.equal(flat.width, 1000);
    assert.equal(flat.height, 1200);

    const tilted = computeRotatedBoundingBox(1000, 1200, 8);
    assert.ok(tilted.width > 1000);
    assert.ok(tilted.height > 1200);
    const rad = (8 * Math.PI) / 180;
    assert.equal(tilted.width, Math.ceil(1000 * Math.cos(rad) + 1200 * Math.sin(rad)));
    assert.equal(tilted.height, Math.ceil(1000 * Math.sin(rad) + 1200 * Math.cos(rad)));
  });

  it('keeps exact card size with backdrop disabled and expands with shadow & tilt enabled', () => {
    const card = computeCardLayout({
      style: 'polaroid',
      sourceWidth: 1500,
      sourceHeight: 1000,
      longEdgePx: 1600,
      borderScale: 1.0,
      doubleMat: false,
      hasCaption: false,
    });

    const plain = computeOutputCanvas(card, {
      enabled: false,
      transparent: true,
      dropShadow: true,
      tiltDeg: 6,
      padPct: 12,
    });
    assert.equal(plain.width, card.width);
    assert.equal(plain.height, card.height);
    assert.equal(plain.rotationDeg, 0);
    assert.equal(plain.shadowBlur, 0);
    assert.equal(plain.hasBackdrop, false);

    const studio = computeOutputCanvas(card, {
      enabled: true,
      transparent: true,
      dropShadow: true,
      tiltDeg: 15,
      padPct: 10,
    });
    assert.equal(studio.rotationDeg, 8);
    assert.equal(studio.isTransparent, true);
    assert.ok(studio.width > card.width);
    assert.ok(studio.height > card.height);
    assert.ok(studio.shadowBlur > 0);
  });
});

describe('polaroid-gallery-frame-maker color, typography, files & formatting', () => {
  it('validates and normalizes hex colors and chooses contrasting caption ink', () => {
    assert.equal(isValidHexColor('#fff'), true);
    assert.equal(isValidHexColor('#F7F3E8'), true);
    assert.equal(isValidHexColor('F7F3E8'), false);
    assert.equal(isValidHexColor('#12345'), false);

    assert.equal(normalizeHexColor('#abc'), '#AABBCC');
    assert.equal(normalizeHexColor('18181b'), '#18181B');
    assert.equal(normalizeHexColor('not-a-color', '#EFE9DC'), '#EFE9DC');
    assert.equal(normalizeHexColor(''), DEFAULT_PAPER_HEX);

    assert.equal(getContrastInkColor('#FFFFFF'), '#262629');
    assert.equal(getContrastInkColor('#18181B'), '#F2EFE9');
  });

  it('formats analog film date stamps and computes caption/stamp positions', () => {
    const stamp = formatFilmDateStamp(new Date(2026, 11, 20));
    assert.equal(stamp, "'26 12 20");

    const card = computeCardLayout({
      style: 'polaroid',
      sourceWidth: 1500,
      sourceHeight: 1000,
      longEdgePx: 1600,
      borderScale: 1.0,
      doubleMat: false,
      hasCaption: true,
    });
    const leftCaption = computeCaptionMetrics(card, 'serif', 'left');
    const centerCaption = computeCaptionMetrics(card, 'mono', 'center');
    const rightCaption = computeCaptionMetrics(card, 'handwriting', 'right');
    assert.ok(leftCaption.x < centerCaption.x);
    assert.ok(centerCaption.x < rightCaption.x);
    assert.ok(centerCaption.y > card.window.y + card.window.h);

    const dateMetrics = computeDateStampMetrics(card.window);
    assert.ok(dateMetrics.x < card.window.x + card.window.w);
    assert.ok(dateMetrics.y < card.window.y + card.window.h);
    assert.ok(dateMetrics.fontSize >= 12);
  });

  it('validates image upload metadata and rejects empty, oversized, or unsupported files', () => {
    const empty = validateImageFileMeta('shot.jpg', 'image/jpeg', 0);
    if (empty.ok) assert.fail('Expected empty error');
    assert.equal(empty.error, 'empty');

    const oversized = validateImageFileMeta('raw.png', 'image/png', MAX_FILE_BYTES + 1);
    if (oversized.ok) assert.fail('Expected too_large error');
    assert.equal(oversized.error, 'too_large');

    const bad = validateImageFileMeta('notes.pdf', 'application/pdf', 2048);
    if (bad.ok) assert.fail('Expected unsupported_type error');
    assert.equal(bad.error, 'unsupported_type');

    const valid = validateImageFileMeta('Sunset_01.JPEG', '', 512000);
    if (!valid.ok) assert.fail(valid.error);
    assert.equal(valid.value.mime, 'image/jpeg');
    assert.equal(valid.value.ext, '.jpeg');
  });

  it('sanitizes filenames, maps export extensions, and formats byte sizes', () => {
    assert.equal(sanitizeFilenameStem('My Summer Trip!! (2026).JPG'), 'my-summer-trip-2026');
    assert.equal(sanitizeFilenameStem('***'), 'framed-photo');

    assert.equal(buildExportFilename('Big Sur Dusk.png', 'polaroid', 'image/png'), 'big-sur-dusk-polaroid.png');
    assert.equal(buildExportFilename('Portrait.heic', 'instax-mini', 'image/jpeg'), 'portrait-instax-mini.jpg');
    assert.equal(buildExportFilename('Gallery Shot.webp', 'gallery-mat', 'image/webp'), 'gallery-shot-gallery-mat.webp');

    assert.equal(extensionForMime('image/png'), 'png');
    assert.equal(extensionForMime('image/jpeg'), 'jpg');
    assert.equal(extensionForMime('image/webp'), 'webp');
    assert.equal(isLosslessExport('image/png'), true);
    assert.equal(isLosslessExport('image/jpeg'), false);
    assert.equal(isLosslessExport('image/webp'), false);

    assert.equal(formatByteSize(0), '0 B');
    assert.equal(formatByteSize(512), '512 B');
    assert.equal(formatByteSize(1536), '1.5 KB');
    assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');
  });
});
