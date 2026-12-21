import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ASPECT_PRESETS,
  buildFfmpegCommand,
  buildOutputFilename,
  computeAspectShift,
  computeBlurStackLayout,
  computeCropRect,
  computeDemoSceneState,
  computeDragPan,
  computeLetterboxLayout,
  computeOutputDimensions,
  computeSafeZoneOverlap,
  computeSafeZoneRects,
  floorEven,
  formatRatioLabel,
  formatTimecode,
  isAcceptedVideoFile,
  isValidHexColor,
  normalizeHexColor,
  RESOLUTION_TIERS,
  sanitizeCliFilename,
  sanitizeFilenameStem,
  toEven,
  validateSourceDimensions,
} from '../src/apps/vertical-video-cropper/cropMath.ts';

test('all aspect presets and resolution tiers produce even H.264-safe dimensions', () => {
  for (const preset of ASPECT_PRESETS) {
    for (const tier of RESOLUTION_TIERS) {
      const dims = computeOutputDimensions(preset.id, tier.id);
      assert.equal(dims.width % 2, 0, `${preset.id} ${tier.id} width ${dims.width} must be even`);
      assert.equal(dims.height % 2, 0, `${preset.id} ${tier.id} height ${dims.height} must be even`);
      assert.ok(dims.width >= 540, `${preset.id} ${tier.id} width too small`);
      assert.ok(dims.height >= 540, `${preset.id} ${tier.id} height too small`);
    }
  }
  assert.deepEqual(computeOutputDimensions('9:16', 'high'), { width: 1080, height: 1920 });
  assert.deepEqual(computeOutputDimensions('9:16', 'hd'), { width: 720, height: 1280 });
  assert.deepEqual(computeOutputDimensions('9:16', 'compact'), { width: 540, height: 960 });
  assert.deepEqual(computeOutputDimensions('4:5', 'high'), { width: 1080, height: 1350 });
  assert.deepEqual(computeOutputDimensions('1:1', 'high'), { width: 1080, height: 1080 });
  assert.deepEqual(computeOutputDimensions('2:3', 'high'), { width: 1000, height: 1500 });
  assert.deepEqual(computeOutputDimensions('16:9', 'high'), { width: 1920, height: 1080 });
});

test('even rounding helpers enforce minimum bounds', () => {
  assert.equal(toEven(607.5), 608);
  assert.equal(toEven(1, 2), 2);
  assert.equal(toEven(Number.NaN, 4), 4);
  assert.equal(floorEven(607.5), 606);
  assert.equal(floorEven(-10, 0), 0);
});

test('worked example: 1920x1080 to 9:16 center smart crop matches exact numbers', () => {
  const result = computeCropRect({
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1920,
    panX: 0.5,
    panY: 0.5,
    zoom: 1,
  });

  assert.deepEqual(result.rect, { x: 656, y: 0, w: 608, h: 1080 });
  assert.equal(result.sourceArea, 1920 * 1080);
  assert.equal(result.cropArea, 608 * 1080);
  assert.equal(result.rect.x % 2, 0);
  assert.equal(result.rect.y % 2, 0);
  assert.equal(result.rect.w % 2, 0);
  assert.equal(result.rect.h % 2, 0);
  assert.ok(Math.abs(result.areaKeptFraction - 608 / 1920) < 1e-6);
  assert.equal((result.areaKeptFraction * 100).toFixed(1), '31.7');
  assert.equal(result.isUpscaled, true);
});

test('crop rect handles 4:5, 1:1, portrait-to-landscape, pan extremes, and zoom clamping', () => {
  const r45 = computeCropRect({
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1350,
    panX: 0,
    panY: 0.5,
    zoom: 1,
  });
  assert.deepEqual(r45.rect, { x: 0, y: 0, w: 864, h: 1080 });

  const r11Right = computeCropRect({
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1080,
    panX: 2.5, // clamped to 1
    panY: -1, // clamped to 0
    zoom: 1,
  });
  assert.deepEqual(r11Right.rect, { x: 840, y: 0, w: 1080, h: 1080 });

  const rZoomed = computeCropRect({
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1920,
    panX: 1,
    panY: 1,
    zoom: 10, // clamped to 2.5
  });
  assert.ok(rZoomed.rect.w >= 2 && rZoomed.rect.w % 2 === 0);
  assert.ok(rZoomed.rect.h >= 2 && rZoomed.rect.h % 2 === 0);
  assert.equal(rZoomed.rect.x + rZoomed.rect.w, 1920);
  assert.equal(rZoomed.rect.y + rZoomed.rect.h, 1080);

  // Portrait source to landscape target
  const pToL = computeCropRect({
    sourceWidth: 1080,
    sourceHeight: 1920,
    targetWidth: 1920,
    targetHeight: 1080,
    panX: 0.5,
    panY: 0.5,
    zoom: 1,
  });
  assert.deepEqual(pToL.rect, { x: 0, y: 656, w: 1080, h: 608 });

  // Odd source dimensions never overflow
  const oddSrc = computeCropRect({
    sourceWidth: 1279,
    sourceHeight: 719,
    targetWidth: 720,
    targetHeight: 1280,
    panX: 1,
    panY: 1,
    zoom: 1,
  });
  assert.ok(oddSrc.rect.x + oddSrc.rect.w <= 1279);
  assert.ok(oddSrc.rect.y + oddSrc.rect.h <= 719);
  assert.equal(oddSrc.rect.w % 2, 0);
  assert.equal(oddSrc.rect.h % 2, 0);
});

test('worked example: blurred background stack geometry and clamping', () => {
  const layout = computeBlurStackLayout({
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1920,
    fgOffsetY: 0,
    bgZoom: 1.15,
  });

  assert.deepEqual(layout.foreground, { x: 0, y: 656, w: 1080, h: 608 });
  assert.equal(layout.topBarPx, 656);
  assert.equal(layout.bottomBarPx, 656);
  assert.equal(layout.topBarPx + layout.foreground.h + layout.bottomBarPx, 1920);
  assert.deepEqual(layout.background, { x: -1423, y: -144, w: 3926, h: 2208 });
  assert.equal(layout.wasClamped, false);

  const clamped = computeLetterboxLayout({
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1920,
    fgOffsetY: -0.35,
  });
  assert.equal(clamped.foreground.y, 0);
  assert.equal(clamped.wasClamped, true);
});

test('safe-zone rects and overlap detection match TikTok, Reels, Shorts specs', () => {
  assert.equal(computeSafeZoneRects('none', 1080, 1920), null);

  const tiktok = computeSafeZoneRects('tiktok', 1080, 1920);
  assert.ok(tiktok);
  assert.deepEqual(tiktok.top, { x: 0, y: 0, w: 1080, h: 192 });
  assert.deepEqual(tiktok.bottom, { x: 0, y: 1459, w: 1080, h: 461 });
  assert.deepEqual(tiktok.rightRail, { x: 918, y: 614, w: 162, h: 845 });

  // Full 9:16 crop overlaps all three zones
  const fullOverlap = computeSafeZoneOverlap({ x: 0, y: 0, w: 1080, h: 1920 }, tiktok);
  assert.deepEqual(fullOverlap, { top: true, bottom: true, rightRail: true, any: true });

  // Centered narrow band clears top and bottom bars
  const midOverlap = computeSafeZoneOverlap({ x: 0, y: 656, w: 800, h: 500 }, tiktok);
  assert.deepEqual(midOverlap, { top: false, bottom: false, rightRail: false, any: false });

  const reels = computeSafeZoneRects('reels', 1080, 1920);
  const shorts = computeSafeZoneRects('shorts', 1080, 1920);
  assert.ok(reels && shorts);
  assert.equal(reels.top.h, 230);
  assert.equal(shorts.bottom.h, 384);
});

test('aspect shift, ratio label, and drag-pan math', () => {
  assert.equal(formatRatioLabel(1920, 1080), '16:9');
  assert.equal(formatRatioLabel(1080, 1920), '9:16');
  assert.equal(formatRatioLabel(1080, 1350), '4:5');
  assert.equal(formatRatioLabel(1080, 1080), '1:1');

  const shift = computeAspectShift(1920, 1080, 1080, 1920);
  assert.equal(shift.orientationChange, 'landscape-to-portrait');
  assert.equal(shift.sourceLabel, '16:9');
  assert.equal(shift.targetLabel, '9:16');
  assert.ok(Math.abs(shift.ratioFactor - (16 / 9) / (9 / 16)) < 1e-4);

  const panned = computeDragPan({
    startPanX: 0.5,
    startPanY: 0.5,
    deltaPxX: 100,
    deltaPxY: 20,
    displayWidth: 640,
    displayHeight: 360,
    cropRect: { x: 656, y: 0, w: 608, h: 1080 },
    sourceWidth: 1920,
    sourceHeight: 1080,
  });
  assert.ok(panned.panX > 0.5 && panned.panX <= 1);
  assert.equal(panned.panY, 0.5);
});

test('FFmpeg CLI builder produces exact crop, blur-stack, and letterbox commands safely', () => {
  const cropCmd = buildFfmpegCommand({
    inputFilename: 'my"clip;rm -rf.mp4',
    mode: 'crop',
    presetId: '9:16',
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1920,
    cropRect: { x: 656, y: 0, w: 608, h: 1080 },
    foregroundRect: { x: 0, y: 0, w: 1080, h: 1920 },
    blurRadius: 28,
    bgBrightness: 0.85,
    letterboxStyle: 'solid',
    letterboxColor: '#0f172a',
  });
  assert.ok(cropCmd.includes('crop=608:1080:656:0,scale=1080:1920:flags=lanczos,setsar=1'));
  assert.ok(!cropCmd.includes(';'));
  assert.ok(cropCmd.includes('-pix_fmt yuv420p'));

  const blurCmd = buildFfmpegCommand({
    inputFilename: 'talk.mp4',
    mode: 'blur-stack',
    presetId: '9:16',
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1920,
    cropRect: { x: 656, y: 0, w: 608, h: 1080 },
    foregroundRect: { x: 0, y: 656, w: 1080, h: 608 },
    blurRadius: 28,
    bgBrightness: 0.85,
    letterboxStyle: 'solid',
    letterboxColor: '#0f172a',
  });
  assert.ok(blurCmd.includes('-filter_complex'));
  assert.ok(blurCmd.includes('split=2[bg][fg]'));
  assert.ok(blurCmd.includes('boxblur=luma_radius=28:luma_power=2'));
  assert.ok(blurCmd.includes('overlay=0:656,setsar=1'));

  const padCmd = buildFfmpegCommand({
    inputFilename: 'demo.mp4',
    mode: 'letterbox',
    presetId: '9:16',
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1920,
    cropRect: { x: 656, y: 0, w: 608, h: 1080 },
    foregroundRect: { x: 0, y: 656, w: 1080, h: 608 },
    blurRadius: 0,
    bgBrightness: 1,
    letterboxStyle: 'solid',
    letterboxColor: '#123',
  });
  assert.ok(padCmd.includes('pad=1080:1920:0:656:color=#112233,setsar=1'));

  const gradCmd = buildFfmpegCommand({
    inputFilename: 'demo.mp4',
    mode: 'letterbox',
    presetId: '9:16',
    sourceWidth: 1920,
    sourceHeight: 1080,
    targetWidth: 1080,
    targetHeight: 1920,
    cropRect: { x: 656, y: 0, w: 608, h: 1080 },
    foregroundRect: { x: 0, y: 656, w: 1080, h: 608 },
    blurRadius: 0,
    bgBrightness: 1,
    letterboxStyle: 'gradient',
    letterboxColor: '#0f172a',
    letterboxColorEnd: '#1e3a8a',
  });
  assert.ok(gradCmd.includes('geq='));
  assert.ok(gradCmd.includes('overlay=0:656'));
});

test('file validation, hex normalization, filenames, and demo state', () => {
  assert.equal(isAcceptedVideoFile('clip.mp4', 'video/mp4'), true);
  assert.equal(isAcceptedVideoFile('clip.MOV', ''), true);
  assert.equal(isAcceptedVideoFile('clip.webm', 'video/webm'), true);
  assert.equal(isAcceptedVideoFile('clip.m4v', ''), true);
  assert.equal(isAcceptedVideoFile('image.png', 'image/png'), false);

  assert.equal(validateSourceDimensions(1920, 1080), true);
  assert.equal(validateSourceDimensions(8, 8), false);
  assert.equal(validateSourceDimensions(10000, 1080), false);

  assert.equal(isValidHexColor('#0f172a'), true);
  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('blue'), false);
  assert.equal(normalizeHexColor('#abc'), '#aabbcc');
  assert.equal(normalizeHexColor('bad', '#0f172a'), '#0f172a');

  assert.equal(sanitizeFilenameStem('My Clip (2026)!.mp4'), 'My-Clip-2026');
  assert.equal(sanitizeCliFilename('a"b$c`d.mp4'), 'abcd.mp4');
  assert.equal(buildOutputFilename('demo.mp4', '9:16', 'blur-stack', 'webm'), 'demo-9x16-blur.webm');

  assert.equal(formatTimecode(65.4), '01:05.4');
  const demo = computeDemoSceneState(2, 8);
  assert.equal(demo.progress, 0.25);
  assert.ok(demo.speakerX > 0.5 && demo.speakerX < 0.8);
  assert.equal(demo.timeLabel, '00:02.0');
});
