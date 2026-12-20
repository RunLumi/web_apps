import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_OPTIONS,
  MAX_SVG_BYTES,
  SAMPLE_BLOATED_SVG,
  SAMPLE_SECURITY_SVG,
  optimizeSvg,
  svgToCssDataUri,
  svgToPreviewDataUri,
  type OptimizeOptions,
} from '../src/apps/svg-optimizer-cleaner/svgoLite.ts';

function opts(overrides: Partial<OptimizeOptions> = {}): OptimizeOptions {
  return { ...DEFAULT_OPTIONS, ...overrides };
}

test('optimizes the built-in bloated Inkscape SVG sample cleanly', () => {
  const res = optimizeSvg(SAMPLE_BLOATED_SVG, DEFAULT_OPTIONS);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const { value } = res;
  assert.ok(value.originalBytes > value.optimizedBytes);
  assert.equal(value.savedBytes, value.originalBytes - value.optimizedBytes);
  assert.ok(value.savingsPercent > 40, `Expected >40% savings, got ${value.savingsPercent}%`);
  assert.ok(Math.abs(value.savingsFraction - value.savedBytes / value.originalBytes) < 1e-12);
  assert.ok(value.estimatedGzipOptimized < value.estimatedGzipOriginal);

  // Stripped XML decl, DOCTYPE, comments, metadata/title/desc, editor namespaces, empty groups
  assert.ok(!value.minified.includes('<?xml'));
  assert.ok(!value.minified.includes('<!DOCTYPE'));
  assert.ok(!value.minified.includes('<!--'));
  assert.ok(!value.minified.includes('<metadata'));
  assert.ok(!value.minified.includes('<title'));
  assert.ok(!value.minified.includes('<desc'));
  assert.ok(!value.minified.includes('xmlns:inkscape'));
  assert.ok(!value.minified.includes('xmlns:sodipodi'));
  assert.ok(!value.minified.includes('inkscape:'));
  assert.ok(!value.minified.includes('sodipodi:namedview'));
  assert.ok(!value.minified.includes('sketch:type'));
  assert.ok(!value.minified.includes('empty-wrapper'));
  assert.ok(!value.minified.includes('version="1.1"'));
  assert.ok(!value.minified.includes('fill-opacity="1"'));
  assert.ok(!value.minified.includes('stop-opacity="1"'));
  assert.ok(!value.minified.includes('#ffffff'));
  assert.ok(value.minified.includes('#fff'));
  assert.ok(value.minified.includes('#123'));
  assert.ok(value.minified.includes('#f60'));
  assert.ok(value.minified.includes('#eff'));
  assert.equal(value.hasViewBox, true);
  assert.equal(value.viewBoxValue, '0 0 320 200');
  assert.ok(value.counts.xmlDeclAndDoctype === 2);
  assert.ok(value.counts.comments >= 7);
  assert.ok(value.counts.metadataTags === 3);
  assert.ok(value.counts.emptyGroups === 2);
  assert.ok(value.counts.hexColorsShortened >= 5);
  assert.ok(value.counts.numbersRounded >= 20);
  assert.ok(value.counts.defaultAttrsRemoved >= 10);
  assert.ok(value.pretty.includes('\n  <rect'));
  assert.ok(value.cssDataUri.startsWith('background-image: url("data:image/svg+xml,'));
  assert.ok(value.previewDataUri.startsWith('data:image/svg+xml;charset=utf-8,'));
});

test('strips XML declaration, DOCTYPE, comments, and metadata selectively', () => {
  const svg = `<?xml version="1.0"?><!DOCTYPE svg PUBLIC "test" "test.dtd"><!-- note --><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>T</title><desc>D</desc><metadata><info>M</info></metadata><rect width="10" height="10"/></svg>`;

  const stripped = optimizeSvg(svg, DEFAULT_OPTIONS);
  assert.equal(stripped.ok, true);
  if (!stripped.ok) return;
  assert.equal(stripped.value.counts.xmlDeclAndDoctype, 2);
  assert.equal(stripped.value.counts.comments, 1);
  assert.equal(stripped.value.counts.metadataTags, 3);
  assert.equal(
    stripped.value.minified,
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>',
  );

  const kept = optimizeSvg(
    svg,
    opts({
      removeXmlDeclAndDoctype: false,
      stripComments: false,
      stripMetadata: false,
    }),
  );
  assert.equal(kept.ok, true);
  if (!kept.ok) return;
  assert.ok(kept.value.minified.includes('<?xml'));
  assert.ok(kept.value.minified.includes('<!DOCTYPE'));
  assert.ok(kept.value.minified.includes('<!-- note -->'));
  assert.ok(kept.value.minified.includes('<title>T</title>'));
  assert.ok(kept.value.minified.includes('<metadata><info>M</info></metadata>'));
});

test('shortens collapsible #RRGGBB hex colors to #RGB and preserves non-collapsible ones', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect fill="#FFFFFF" stroke="#AaBbCc" style="color:#00ff99;background:#3b82f6" width="20" height="20"/></svg>`;
  const res = optimizeSvg(svg, DEFAULT_OPTIONS);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value.counts.hexColorsShortened, 3);
  assert.ok(res.value.minified.includes('fill="#fff"'));
  assert.ok(res.value.minified.includes('stroke="#abc"'));
  assert.ok(res.value.minified.includes('color:#0f9'));
  assert.ok(res.value.minified.includes('#3b82f6'));
});

test('rounds numeric coordinate precision across 0–5 decimals', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M 12.34567 , 23.40000 L 45.67891 , 67.00000"/></svg>`;

  const p0 = optimizeSvg(svg, opts({ precision: 0 }));
  assert.equal(p0.ok, true);
  if (p0.ok) {
    assert.ok(p0.value.minified.includes('d="M12,23L46,67"'));
  }

  const p2 = optimizeSvg(svg, opts({ precision: 2 }));
  assert.equal(p2.ok, true);
  if (p2.ok) {
    assert.ok(p2.value.minified.includes('d="M12.35,23.4L45.68,67"'));
  }

  const p4 = optimizeSvg(svg, opts({ precision: 4 }));
  assert.equal(p4.ok, true);
  if (p4.ok) {
    assert.ok(p4.value.minified.includes('d="M12.3457,23.4L45.6789,67"'));
  }
});

test('removes <script>, on* event handlers, and dangerous URLs in security pass', () => {
  const res = optimizeSvg(SAMPLE_SECURITY_SVG, DEFAULT_OPTIONS);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.ok(!res.value.minified.toLowerCase().includes('<script'));
  assert.ok(!res.value.minified.toLowerCase().includes('onload='));
  assert.ok(!res.value.minified.toLowerCase().includes('onclick='));
  assert.ok(!res.value.minified.toLowerCase().includes('onmouseover='));
  assert.ok(!res.value.minified.toLowerCase().includes('javascript:'));
  assert.equal(res.value.counts.securityThreatsRemoved, 5);

  // Even when security pass is toggled off for code view, preview URI remains sanitized
  const raw = optimizeSvg(SAMPLE_SECURITY_SVG, opts({ sanitizeSecurity: false }));
  assert.equal(raw.ok, true);
  if (!raw.ok) return;
  assert.ok(raw.value.minified.includes('<script'));
  const decodedPreview = decodeURIComponent(raw.value.previewDataUri);
  assert.ok(!decodedPreview.toLowerCase().includes('<script'));
  assert.ok(!decodedPreview.toLowerCase().includes('onclick='));
});

test('handles viewBox preservation and synthesis from width/height', () => {
  const noVb = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#000"/></svg>`;
  const preserved = optimizeSvg(noVb, opts({ preserveViewBox: true }));
  assert.equal(preserved.ok, true);
  if (preserved.ok) {
    assert.equal(preserved.value.hasViewBox, true);
    assert.equal(preserved.value.viewBoxValue, '0 0 240 120');
    assert.equal(preserved.value.counts.viewBoxAdjusted, 1);
    assert.ok(preserved.value.minified.includes('viewBox="0 0 240 120"'));
  }

  const withVb = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120"><rect width="240" height="120" fill="#000"/></svg>`;
  const dropped = optimizeSvg(withVb, opts({ preserveViewBox: false }));
  assert.equal(dropped.ok, true);
  if (dropped.ok) {
    assert.equal(dropped.value.hasViewBox, false);
    assert.equal(dropped.value.counts.viewBoxRemoved, 1);
    assert.ok(!dropped.value.minified.includes('viewBox='));
  }
});

test('collapses nested empty <g> groups iteratively', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g id="outer"><g id="inner">  </g><g/></g><rect width="10" height="10"/></svg>`;
  const res = optimizeSvg(svg, DEFAULT_OPTIONS);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value.counts.emptyGroups, 3);
  assert.ok(!res.value.minified.includes('<g'));
});

test('rejects invalid, empty, unclosed, oversized inputs and invalid precision', () => {
  assert.deepEqual(optimizeSvg('', DEFAULT_OPTIONS), { ok: false, error: 'EMPTY_INPUT' });
  assert.deepEqual(optimizeSvg('   \n\t  ', DEFAULT_OPTIONS), { ok: false, error: 'EMPTY_INPUT' });
  assert.deepEqual(optimizeSvg('<div>not an svg</div>', DEFAULT_OPTIONS), {
    ok: false,
    error: 'NOT_SVG',
  });
  assert.deepEqual(optimizeSvg('<svg viewBox="0 0 10 10"><rect width="10"/>', DEFAULT_OPTIONS), {
    ok: false,
    error: 'UNCLOSED_SVG',
  });
  assert.deepEqual(
    optimizeSvg('<svg xmlns="http://www.w3.org/2000/svg"/>', opts({ precision: 6 })),
    { ok: false, error: 'INVALID_PRECISION' },
  );
  assert.deepEqual(
    optimizeSvg('<svg xmlns="http://www.w3.org/2000/svg"/>', opts({ precision: -1 })),
    { ok: false, error: 'INVALID_PRECISION' },
  );
  const huge = `<svg xmlns="http://www.w3.org/2000/svg">${'a'.repeat(MAX_SVG_BYTES + 10)}</svg>`;
  assert.deepEqual(optimizeSvg(huge, DEFAULT_OPTIONS), { ok: false, error: 'TOO_LARGE' });
});

test('encodes CSS data URI and ensures xmlns on preview data URI', () => {
  const raw = `<svg viewBox="0 0 10 10"><rect width="10" height="10" fill="#ff0"/></svg>`;
  const css = svgToCssDataUri(raw);
  assert.equal(
    css,
    `background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 10 10'%3E%3Crect width='10' height='10' fill='%23ff0'/%3E%3C/svg%3E");`,
  );
  const preview = svgToPreviewDataUri(raw);
  assert.ok(decodeURIComponent(preview).includes('xmlns="http://www.w3.org/2000/svg"'));
});
