import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExportFilename,
  BUILTIN_SAMPLE_SVG,
  calculateExportGeometry,
  FALLBACK_SVG_HEIGHT,
  FALLBACK_SVG_WIDTH,
  formatByteSize,
  formatDimensions,
  formatScaleFactor,
  getCanvasMimeType,
  getFormatBadge,
  getFormatExtension,
  getLockedDimension,
  MAX_CANVAS_SIDE,
  MAX_PADDING,
  MAX_SVG_BYTES,
  normalizeHexColor,
  parseAndSanitizeSvg,
  parseLengthToPx,
  parseViewBox,
  resolveBackgroundColor,
  sanitizeSvgMarkup,
  validateSvgFileMeta,
} from '../src/apps/svg-to-png-converter/raster.ts';

test('BUILTIN_SAMPLE_SVG parses cleanly with no unsafe code or forbidden tags', () => {
  assert.equal(/<title[\s>]/i.test(BUILTIN_SAMPLE_SVG), false);
  assert.equal(/\sdir\s*=/i.test(BUILTIN_SAMPLE_SVG), false);

  const res = parseAndSanitizeSvg(BUILTIN_SAMPLE_SVG);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.width, 256);
  assert.equal(res.value.height, 256);
  assert.equal(res.value.dimensionSource, 'explicit');
  assert.equal(res.value.aspectRatio, 1);
  assert.equal(res.value.sanitize.removedScripts, 0);
  assert.equal(res.value.sanitize.removedForeignObjects, 0);
  assert.equal(res.value.sanitize.removedEventHandlers, 0);
  assert.equal(res.value.sanitize.removedUnsafeUrls, 0);
  assert.deepEqual(res.value.sanitize.externalRefs, []);
});

test('parseLengthToPx supports px, unitless, pt, mm, cm, and in while rejecting invalid units', () => {
  assert.equal(parseLengthToPx('120'), 120);
  assert.equal(parseLengthToPx('240px'), 240);
  assert.equal(parseLengthToPx(' 1.5e2PX '), 150);
  assert.equal(parseLengthToPx('150 px'), null);

  const pt = parseLengthToPx('72pt');
  assert.ok(pt !== null && Math.abs(pt - 96) < 0.001);

  const inch = parseLengthToPx('2in');
  assert.ok(inch !== null && Math.abs(inch - 192) < 0.001);

  const cm = parseLengthToPx('2.54cm');
  assert.ok(cm !== null && Math.abs(cm - 96) < 0.001);

  const mm = parseLengthToPx('25.4mm');
  assert.ok(mm !== null && Math.abs(mm - 96) < 0.001);

  assert.equal(parseLengthToPx('100%'), null);
  assert.equal(parseLengthToPx('12em'), null);
  assert.equal(parseLengthToPx('0px'), null);
  assert.equal(parseLengthToPx('-40px'), null);
  assert.equal(parseLengthToPx('auto'), null);
  assert.equal(parseLengthToPx(''), null);
  assert.equal(parseLengthToPx(null), null);
});

test('parseViewBox handles spaces, commas, negative offsets, and rejects invalid input', () => {
  assert.deepEqual(parseViewBox('0 0 240 120'), { minX: 0, minY: 0, width: 240, height: 120 });
  assert.deepEqual(parseViewBox(' -10, -5.5, 100, 50.25 '), {
    minX: -10,
    minY: -5.5,
    width: 100,
    height: 50.25,
  });

  assert.equal(parseViewBox('0 0 0 100'), null);
  assert.equal(parseViewBox('0 0 100 -20'), null);
  assert.equal(parseViewBox('0 0 100'), null);
  assert.equal(parseViewBox('0 0 abc 100'), null);
  assert.equal(parseViewBox(''), null);
});

test('parseAndSanitizeSvg resolves explicit, viewBox, mixed, and missing dimensions cleanly', () => {
  // Explicit with stroke-width trap — must NOT confuse stroke-width with width
  const withStroke = `<svg stroke-width="6" width="200" height="100" viewBox="0 0 400 200"><rect width="400" height="200"/></svg>`;
  const rExplicit = parseAndSanitizeSvg(withStroke);
  if (!rExplicit.ok) assert.fail(rExplicit.error);
  assert.equal(rExplicit.value.dimensionSource, 'explicit');
  assert.equal(rExplicit.value.width, 200);
  assert.equal(rExplicit.value.height, 100);
  assert.ok(rExplicit.value.normalizedSvg.includes('xmlns="http://www.w3.org/2000/svg"'));

  // viewBox fallback when width/height are percentage or missing
  const viewBoxOnly = `<?xml version="1.0" encoding="UTF-8"?><!-- header --><svg width="100%" viewBox="0 0 320 180"><circle cx="90" cy="90" r="60"/></svg>`;
  const rViewBox = parseAndSanitizeSvg(viewBoxOnly);
  if (!rViewBox.ok) assert.fail(rViewBox.error);
  assert.equal(rViewBox.value.dimensionSource, 'viewBox');
  assert.equal(rViewBox.value.width, 320);
  assert.equal(rViewBox.value.height, 180);
  assert.ok(rViewBox.value.normalizedSvg.includes('width="320"'));
  assert.ok(rViewBox.value.normalizedSvg.includes('height="180"'));

  // Mixed: explicit width + viewBox derives height proportionally
  const mixedW = `<svg width="480" viewBox="0 0 240 120"><rect width="240" height="120"/></svg>`;
  const rMixedW = parseAndSanitizeSvg(mixedW);
  if (!rMixedW.ok) assert.fail(rMixedW.error);
  assert.equal(rMixedW.value.dimensionSource, 'mixed');
  assert.equal(rMixedW.value.width, 480);
  assert.equal(rMixedW.value.height, 240);

  // Mixed: explicit height + viewBox derives width proportionally
  const mixedH = `<svg height="300" viewBox="0 0 200 100"><rect width="200" height="100"/></svg>`;
  const rMixedH = parseAndSanitizeSvg(mixedH);
  if (!rMixedH.ok) assert.fail(rMixedH.error);
  assert.equal(rMixedH.value.dimensionSource, 'mixed');
  assert.equal(rMixedH.value.width, 600);
  assert.equal(rMixedH.value.height, 300);

  // Missing both width/height and viewBox falls back cleanly and flags 'missing'
  const missing = `<svg><circle cx="20" cy="20" r="15"/></svg>`;
  const rMissing = parseAndSanitizeSvg(missing);
  if (!rMissing.ok) assert.fail(rMissing.error);
  assert.equal(rMissing.value.dimensionSource, 'missing');
  assert.equal(rMissing.value.width, FALLBACK_SVG_WIDTH);
  assert.equal(rMissing.value.height, FALLBACK_SVG_HEIGHT);
});

test('parseAndSanitizeSvg rejects empty, non-SVG, incomplete, and oversized markup', () => {
  const empty = parseAndSanitizeSvg('   \n  ');
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'empty');

  const noRoot = parseAndSanitizeSvg('<div>hello</div>');
  assert.equal(noRoot.ok, false);
  if (!noRoot.ok) assert.equal(noRoot.error, 'missing_svg_root');

  const unclosed = parseAndSanitizeSvg('<svg width="100" height="100"><rect/>');
  assert.equal(unclosed.ok, false);
  if (!unclosed.ok) assert.equal(unclosed.error, 'invalid_markup');

  const huge = `<svg>${'a'.repeat(MAX_SVG_BYTES + 10)}</svg>`;
  const tooLarge = parseAndSanitizeSvg(huge);
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.equal(tooLarge.error, 'too_large');
});

test('sanitizeSvgMarkup strips scripts, foreignObject, event handlers, unsafe URLs, and flags external refs', () => {
  const dirty = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" onload="alert(1)">
    <SCRIPT type="text/javascript">alert('xss')</SCRIPT>
    <script src="https://evil.example/a.js"/>
    <foreignObject width="50" height="50"><div>injected</div></foreignObject>
    <defs>
      <linearGradient id="localGrad"><stop offset="0%" stop-color="#000"/></linearGradient>
    </defs>
    <style>
      .ext { fill: url("https://cdn.example.com/tex.png"); }
      .ok { fill: url(#localGrad); }
    </style>
    <rect width="100" height="100" fill="url(#localGrad)" onclick='evil()' onmouseover=bad() style="filter: url(https://cdn.example.com/f.svg#x)"/>
    <a href="javascript:alert(2)"><text x="10" y="20">onClick = literal text</text></a>
    <a xlink:href="vbscript:msgbox(1)"><circle cx="10" cy="10" r="5"/></a>
    <image href="https://cdn.example.com/logo.png" width="20" height="20"/>
    <image href="data:image/png;base64,iVBORw0KGgo=" width="20" height="20"/>
    <image xlink:href="https://cdn.example.com/logo.png" width="20" height="20"/>
  </svg>`;

  const report = sanitizeSvgMarkup(dirty);

  assert.equal(report.removedScripts, 2);
  assert.equal(report.removedForeignObjects, 1);
  assert.equal(report.removedEventHandlers, 3);
  assert.equal(report.removedUnsafeUrls, 2);

  assert.equal(/<script/i.test(report.sanitizedSvg), false);
  assert.equal(/<foreignobject/i.test(report.sanitizedSvg), false);
  assert.equal(/\bonload=/i.test(report.sanitizedSvg), false);
  assert.equal(/\bonclick=/i.test(report.sanitizedSvg), false);
  assert.equal(/\bonmouseover=/i.test(report.sanitizedSvg), false);
  assert.equal(/javascript:/i.test(report.sanitizedSvg), false);
  assert.equal(/vbscript:/i.test(report.sanitizedSvg), false);

  // Text node content mentioning onClick must remain untouched
  assert.ok(report.sanitizedSvg.includes('onClick = literal text'));

  // External references collected uniquely; #localGrad and data:image/ excluded
  const expectedRefs: string[] = [
    'https://cdn.example.com/f.svg#x',
    'https://cdn.example.com/logo.png',
    'https://cdn.example.com/tex.png',
  ];
  assert.deepEqual([...report.externalRefs].sort(), expectedRefs);
});

test('validateSvgFileMeta enforces MIME/extension and size bounds', () => {
  assert.deepEqual(validateSvgFileMeta('icon.svg', 'image/svg+xml', 1024), {
    ok: true,
    value: true,
  });
  assert.deepEqual(validateSvgFileMeta('icon.SVG', '', 500), {
    ok: true,
    value: true,
  });
  assert.deepEqual(validateSvgFileMeta('icon.svg', 'text/xml', 500), {
    ok: true,
    value: true,
  });

  const badType = validateSvgFileMeta('photo.png', 'image/png', 1024);
  assert.equal(badType.ok, false);
  if (!badType.ok) assert.equal(badType.error, 'invalid_type');

  const empty = validateSvgFileMeta('icon.svg', 'image/svg+xml', 0);
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'empty');

  const tooLarge = validateSvgFileMeta('huge.svg', 'image/svg+xml', MAX_SVG_BYTES + 1);
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.equal(tooLarge.error, 'too_large');
});

test('worked example: 240 × 120 px SVG at 4× with 24 px padding outputs 1008 × 528 px', () => {
  const res = calculateExportGeometry({
    sourceWidth: 240,
    sourceHeight: 120,
    scaleMode: 'preset',
    scalePreset: 4,
    targetWidth: 0,
    targetHeight: 0,
    padding: 24,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.contentWidth, 960);
  assert.equal(res.value.contentHeight, 480);
  assert.equal(res.value.padding, 24);
  assert.equal(res.value.canvasWidth, 1008);
  assert.equal(res.value.canvasHeight, 528);
  assert.equal(res.value.drawX, 24);
  assert.equal(res.value.drawY, 24);
  assert.equal(res.value.drawWidth, 960);
  assert.equal(res.value.drawHeight, 480);
  assert.equal(res.value.effectiveScaleX, 4);
  assert.equal(res.value.effectiveScaleY, 4);
  assert.equal(res.value.wasClamped, false);

  // Switching to JPEG auto-enforces #FFFFFF background while keeping dimensions identical
  assert.equal(resolveBackgroundColor('jpeg', 'transparent', '#123456'), '#FFFFFF');
});

test('calculateExportGeometry clamps oversized output proportionally inside 4096 px max', () => {
  const res = calculateExportGeometry({
    sourceWidth: 1200,
    sourceHeight: 600,
    scaleMode: 'preset',
    scalePreset: 8,
    targetWidth: 0,
    targetHeight: 0,
    padding: 48,
    maxSide: MAX_CANVAS_SIDE,
  });
  if (!res.ok) assert.fail(res.error);

  // Max inner box = 4096 - 96 = 4000; 9600x4800 clamps to 4000x2000
  assert.equal(res.value.wasClamped, true);
  assert.equal(res.value.contentWidth, 4000);
  assert.equal(res.value.contentHeight, 2000);
  assert.equal(res.value.canvasWidth, 4096);
  assert.equal(res.value.canvasHeight, 2096);
  assert.equal(res.value.drawX, 48);
  assert.equal(res.value.drawY, 48);
});

test('calculateExportGeometry handles custom target, padding clamping, and error cases', () => {
  const custom = calculateExportGeometry({
    sourceWidth: 256,
    sourceHeight: 256,
    scaleMode: 'custom',
    scalePreset: 1,
    targetWidth: 512,
    targetHeight: 256,
    padding: 999,
  });
  if (!custom.ok) assert.fail(custom.error);
  assert.equal(custom.value.padding, MAX_PADDING);
  assert.equal(custom.value.canvasWidth, 512 + MAX_PADDING * 2);
  assert.equal(custom.value.canvasHeight, 256 + MAX_PADDING * 2);
  assert.equal(custom.value.effectiveScaleX, 2);
  assert.equal(custom.value.effectiveScaleY, 1);

  const badSource = calculateExportGeometry({
    sourceWidth: 0,
    sourceHeight: 100,
    scaleMode: 'preset',
    scalePreset: 2,
    targetWidth: 100,
    targetHeight: 100,
    padding: 0,
  });
  assert.equal(badSource.ok, false);
  if (!badSource.ok) assert.equal(badSource.error, 'invalid_source');

  const badTarget = calculateExportGeometry({
    sourceWidth: 100,
    sourceHeight: 100,
    scaleMode: 'custom',
    scalePreset: 1,
    targetWidth: -10,
    targetHeight: 100,
    padding: 0,
  });
  assert.equal(badTarget.ok, false);
  if (!badTarget.ok) assert.equal(badTarget.error, 'invalid_target');

  const padTooBig = calculateExportGeometry({
    sourceWidth: 100,
    sourceHeight: 100,
    scaleMode: 'preset',
    scalePreset: 1,
    targetWidth: 100,
    targetHeight: 100,
    padding: 100,
    maxSide: 200,
  });
  assert.equal(padTooBig.ok, false);
  if (!padTooBig.ok) assert.equal(padTooBig.error, 'padding_exceeds_max');
});

test('getLockedDimension preserves aspect ratio accurately', () => {
  assert.deepEqual(getLockedDimension('width', 480, 240, 120), { width: 480, height: 240 });
  assert.deepEqual(getLockedDimension('height', 360, 240, 120), { width: 720, height: 360 });
  assert.deepEqual(getLockedDimension('width', 9000, 100, 100), {
    width: MAX_CANVAS_SIDE,
    height: MAX_CANVAS_SIDE,
  });
});

test('color, MIME, filename, and formatting helpers behave accurately', () => {
  assert.equal(normalizeHexColor('#f0a'), '#FF00AA');
  assert.equal(normalizeHexColor('#1e293b'), '#1E293B');
  assert.equal(normalizeHexColor('invalid', '#112233'), '#112233');

  assert.equal(resolveBackgroundColor('png', 'transparent', '#123456'), null);
  assert.equal(resolveBackgroundColor('webp', 'transparent', '#123456'), null);
  assert.equal(resolveBackgroundColor('png', 'solid', '#0f172a'), '#0F172A');
  assert.equal(resolveBackgroundColor('jpeg', 'transparent', '#0f172a'), '#FFFFFF');
  assert.equal(resolveBackgroundColor('jpeg', 'solid', '#0f172a'), '#0F172A');

  assert.equal(getCanvasMimeType('png'), 'image/png');
  assert.equal(getCanvasMimeType('jpeg'), 'image/jpeg');
  assert.equal(getCanvasMimeType('webp'), 'image/webp');

  assert.equal(getFormatExtension('png'), 'png');
  assert.equal(getFormatExtension('jpeg'), 'jpg');
  assert.equal(getFormatExtension('webp'), 'webp');

  assert.equal(getFormatBadge('png'), 'PNG');
  assert.equal(getFormatBadge('jpeg'), 'JPEG');
  assert.equal(getFormatBadge('webp'), 'WebP');

  assert.equal(buildExportFilename('My Logo!.svg', 1008, 528, 'png'), 'my-logo-1008x528.png');
  assert.equal(buildExportFilename('   ', 256, 256, 'jpeg'), 'vector-export-256x256.jpg');

  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(2048), '2.0 KB');
  assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');

  assert.equal(formatDimensions(256, 256), '256 × 256 px');
  assert.equal(formatDimensions(100.5, 50), '100.5 × 50 px');

  assert.equal(formatScaleFactor(4, 4), '4×');
  assert.equal(formatScaleFactor(2, 1.5), '2× / 1.5×');
});
