import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  auditBannerSpecs,
  BANNER_HEIGHT,
  BANNER_MAX_BYTES_BINARY,
  BANNER_MAX_BYTES_DECIMAL,
  BANNER_MIN_HEIGHT,
  BANNER_MIN_WIDTH,
  BANNER_MOBILE_WIDTH,
  BANNER_MOBILE_X,
  BANNER_SAFE_BAND_HEIGHT,
  BANNER_SAFE_BAND_Y,
  BANNER_TABLET_WIDTH,
  BANNER_TABLET_X,
  BANNER_WIDTH,
  BANNER_ZONES,
  buildExportFilename,
  clamp,
  computeCrosshairGeometry,
  computeFramedDrawRect,
  computeTextBoxLayout,
  computeZoneCropRect,
  evaluateFileSizeCompliance,
  evaluateResolutionCompliance,
  MAX_UPLOAD_BYTES,
  sanitizeHexColor,
  validateBannerFile,
} from '../src/apps/youtube-banner-safe-area/bannerSpecs.ts';

function closeTo(actual: number, expected: number, eps = 1e-6): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

describe('Official YouTube Banner Geometry', () => {
  it('defines exact canvas, tablet, mobile, and desktop specifications', () => {
    assert.equal(BANNER_WIDTH, 2560);
    assert.equal(BANNER_HEIGHT, 1440);
    assert.equal(BANNER_MIN_WIDTH, 2048);
    assert.equal(BANNER_MIN_HEIGHT, 1152);
    assert.equal(BANNER_SAFE_BAND_HEIGHT, 423);
    assert.equal(BANNER_SAFE_BAND_Y, 508.5);
    assert.equal(BANNER_TABLET_WIDTH, 1855);
    assert.equal(BANNER_TABLET_X, 352.5);
    assert.equal(BANNER_MOBILE_WIDTH, 1546);
    assert.equal(BANNER_MOBILE_X, 507);
  });

  it('matches worked example areas, crops, and percentages', () => {
    const tv = BANNER_ZONES.tv;
    assert.equal(tv.areaPx, 3_686_400);
    closeTo(tv.areaFraction, 1);
    assert.equal(tv.sideCropPx, 0);
    assert.equal(tv.topBottomCropPx, 0);

    const desktop = BANNER_ZONES.desktop;
    assert.equal(desktop.rect.x, 0);
    assert.equal(desktop.rect.y, 508.5);
    assert.equal(desktop.areaPx, 1_082_880);
    closeTo(desktop.areaFraction * 100, 29.375, 0.01);
    assert.equal(desktop.topBottomCropPx, 508.5);
    assert.equal(desktop.sideCropPx, 0);

    const tablet = BANNER_ZONES.tablet;
    assert.equal(tablet.rect.x, 352.5);
    assert.equal(tablet.rect.y, 508.5);
    assert.equal(tablet.areaPx, 784_665);
    closeTo(tablet.areaFraction * 100, 21.2854, 0.01);
    assert.equal(tablet.sideCropPx, 352.5);
    assert.equal(tablet.topBottomCropPx, 508.5);

    const mobile = BANNER_ZONES.mobile;
    assert.equal(mobile.rect.x, 507);
    assert.equal(mobile.rect.y, 508.5);
    assert.equal(mobile.areaPx, 653_958);
    closeTo(mobile.areaFraction * 100, 17.7397, 0.01);
    closeTo(mobile.widthFraction * 100, 60.3906, 0.01);
    assert.equal(mobile.sideCropPx, 507);
    assert.equal(mobile.topBottomCropPx, 508.5);
  });

  it('returns independent copies from computeZoneCropRect', () => {
    const rect = computeZoneCropRect('mobile');
    assert.deepEqual(rect, { x: 507, y: 508.5, w: 1546, h: 423 });
    rect.x = 0;
    assert.equal(BANNER_ZONES.mobile.rect.x, 507);
  });
});

describe('Framing math (Cover / Contain / Pan / Zoom)', () => {
  it('fills target cleanly in cover mode at 1x zoom', () => {
    const r = computeFramedDrawRect(2560, 1440, 1280, 720, {
      fitMode: 'cover',
      zoom: 1,
      panX: 0,
      panY: 0,
    });
    assert.equal(r.dw, 1280);
    assert.equal(r.dh, 720);
    assert.equal(r.dx, 0);
    assert.equal(r.dy, 0);
  });

  it('crops wider image symmetrically and allows panX shifting', () => {
    const center = computeFramedDrawRect(4000, 1000, 1600, 900, {
      fitMode: 'cover',
      zoom: 1,
      panX: 0,
      panY: 0,
    });
    assert.equal(center.dh, 900);
    assert.equal(center.dw, 3600);
    assert.equal(center.dx, -1000);
    assert.equal(center.dy, 0);

    const panLeft = computeFramedDrawRect(4000, 1000, 1600, 900, {
      fitMode: 'cover',
      zoom: 1,
      panX: -100,
      panY: 0,
    });
    assert.equal(panLeft.dx, 0);

    const panRight = computeFramedDrawRect(4000, 1000, 1600, 900, {
      fitMode: 'cover',
      zoom: 1,
      panX: 100,
      panY: 0,
    });
    assert.equal(panRight.dx, -2000);
  });

  it('letterboxes tall image in contain mode and clamps zoom range', () => {
    const r = computeFramedDrawRect(1000, 1000, 1600, 900, {
      fitMode: 'contain',
      zoom: 1,
      panX: 0,
      panY: 0,
    });
    assert.equal(r.dw, 900);
    assert.equal(r.dh, 900);
    assert.equal(r.dx, 350);
    assert.equal(r.dy, 0);

    const clampedHigh = computeFramedDrawRect(1600, 900, 1600, 900, {
      fitMode: 'cover',
      zoom: 9,
      panX: 0,
      panY: 0,
    });
    assert.equal(clampedHigh.dw, 4000);
    assert.equal(clampedHigh.dh, 2250);
  });

  it('returns zero rect for non-positive dimensions', () => {
    const r = computeFramedDrawRect(0, 1440, 2560, 1440, {
      fitMode: 'cover',
      zoom: 1,
      panX: 0,
      panY: 0,
    });
    assert.deepEqual(r, { dx: 0, dy: 0, dw: 0, dh: 0, overflowX: 0, overflowY: 0 });
  });
});

describe('File validation & compliance checks', () => {
  it('validates supported image formats and rejects invalid files', () => {
    assert.deepEqual(
      validateBannerFile({ name: 'art.png', type: 'image/png', size: 12000 }),
      { ok: true },
    );
    assert.deepEqual(
      validateBannerFile({ name: 'photo.JPG', type: 'image/jpeg', size: 250000 }),
      { ok: true },
    );
    assert.deepEqual(
      validateBannerFile({ name: 'banner.webp', type: '', size: 40000 }),
      { ok: true },
    );
    assert.deepEqual(
      validateBannerFile({ name: 'empty.png', type: 'image/png', size: 0 }),
      { ok: false, error: 'empty' },
    );
    assert.deepEqual(
      validateBannerFile({
        name: 'huge.png',
        type: 'image/png',
        size: MAX_UPLOAD_BYTES + 1,
      }),
      { ok: false, error: 'tooLarge' },
    );
    assert.deepEqual(
      validateBannerFile({ name: 'doc.pdf', type: 'application/pdf', size: 5000 }),
      { ok: false, error: 'unsupported' },
    );
  });

  it('verifies 6 MB worked example compliance thresholds', () => {
    const pass = evaluateFileSizeCompliance(1_850_000);
    assert.equal(pass.status, 'pass');
    closeTo(pass.decimalFraction * 100, 30.8333, 0.05);
    closeTo(pass.binaryFraction * 100, 29.405, 0.05);

    const warn = evaluateFileSizeCompliance(BANNER_MAX_BYTES_DECIMAL + 1);
    assert.equal(warn.status, 'warn');

    const atHardCap = evaluateFileSizeCompliance(BANNER_MAX_BYTES_BINARY);
    assert.equal(atHardCap.status, 'warn');

    const over = evaluateFileSizeCompliance(6_500_000);
    assert.equal(over.status, 'fail');
    assert.equal(over.deltaFromBinary, 208_544);
    closeTo(over.binaryFraction * 100, 103.3147, 0.02);
  });

  it('audits resolution and aspect ratio cleanly', () => {
    const ideal = evaluateResolutionCompliance(2560, 1440);
    assert.equal(ideal.status, 'pass');
    assert.equal(ideal.meetsIdeal, true);
    assert.equal(ideal.aspectOk, true);

    const minOnly = evaluateResolutionCompliance(2048, 1152);
    assert.equal(minOnly.status, 'warn');
    assert.equal(minOnly.meetsMinimum, true);
    assert.equal(minOnly.meetsIdeal, false);

    const badAspect = evaluateResolutionCompliance(2560, 1000);
    assert.equal(badAspect.status, 'fail');
    assert.equal(badAspect.aspectOk, false);

    const auditPass = auditBannerSpecs(2560, 1440, 1_850_000);
    assert.equal(auditPass.overall, 'pass');

    const auditFail = auditBannerSpecs(2560, 1440, 6_500_000);
    assert.equal(auditFail.overall, 'fail');
  });
});

describe('Helpers, overlay geometry, and export names', () => {
  it('clamps values and sanitizes hex colors', () => {
    assert.equal(clamp(5, 1, 10), 5);
    assert.equal(clamp(-2, 1, 10), 1);
    assert.equal(clamp(42, 1, 10), 10);
    assert.equal(clamp(Number.NaN, 1, 10), 1);

    assert.equal(sanitizeHexColor('#abc', '#000000'), '#AABBCC');
    assert.equal(sanitizeHexColor(' #1f2937 ', '#000000'), '#1F2937');
    assert.equal(sanitizeHexColor('not-a-color', '#0B1220'), '#0B1220');
  });

  it('builds safe export filenames with official dimensions', () => {
    assert.equal(
      buildExportFilename('My Studio Art.png', 'jpeg'),
      'my-studio-art-2560x1440.jpg',
    );
    assert.equal(
      buildExportFilename('!!!.webp', 'png'),
      'youtube-banner-2560x1440.png',
    );
  });

  it('computes crosshair and safe-zone text layout accurately', () => {
    const ch = computeCrosshairGeometry(2560, 1440);
    assert.equal(ch.centerX, 1280);
    assert.equal(ch.centerY, 720);
    assert.equal(ch.mobileLeftX, 507);
    assert.equal(ch.mobileRightX, 2053);
    assert.equal(ch.safeTopY, 508.5);
    assert.equal(ch.safeBottomY, 931.5);

    const centerText = computeTextBoxLayout({ align: 'center', scalePct: 100 }, 2560, 1440);
    assert.equal(centerText.anchorX, 1280);
    assert.equal(centerText.centerY, 720);
    assert.equal(centerText.safeRect.w, 1546);
    assert.equal(centerText.safeRect.h, 423);

    const leftText = computeTextBoxLayout({ align: 'left', scalePct: 100 }, 2560, 1440);
    assert.ok(leftText.anchorX > 507 && leftText.anchorX < 1280);

    const rightText = computeTextBoxLayout({ align: 'right', scalePct: 100 }, 2560, 1440);
    assert.ok(rightText.anchorX > 1280 && rightText.anchorX < 2053);
  });
});

describe('Locale parity (en.json / vi.json)', () => {
  it('has identical ui keys and zero empty or TODO strings', () => {
    const en = JSON.parse(
      readFileSync(
        new URL('../src/apps/youtube-banner-safe-area/locales/en.json', import.meta.url),
        'utf8',
      ),
    );
    const vi = JSON.parse(
      readFileSync(
        new URL('../src/apps/youtube-banner-safe-area/locales/vi.json', import.meta.url),
        'utf8',
      ),
    );

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);
    assert.equal(en.steps.length, 3);
    assert.equal(vi.steps.length, 3);
    assert.ok(en.faqs.length >= 2 && vi.faqs.length >= 2);

    for (const [langName, pack] of [
      ['en', en],
      ['vi', vi],
    ] as const) {
      for (const [k, v] of Object.entries(pack.ui)) {
        assert.equal(typeof v, 'string', `${langName}.ui.${k} must be string`);
        assert.ok((v as string).trim().length > 0, `${langName}.ui.${k} must be non-empty`);
        assert.ok(!(v as string).includes('TODO'), `${langName}.ui.${k} must not contain TODO`);
      }
    }
  });
});
