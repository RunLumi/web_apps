import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  DEFAULT_SAMPLE_SVG,
  MAX_SVG_BYTES,
  applySvgRecolor,
  buildCurrentColorMap,
  buildGrayscaleMap,
  buildInvertMap,
  buildSwapMap,
  extractSvgColors,
  formatKb,
  hasListedInvalidDraft,
  invertHex,
  isValidReplacementValue,
  normalizeReplacementValue,
  parseColorToken,
  sanitizeSvgForPreview,
  toGrayscaleHex,
} from '../src/apps/svg-color-replacer/recolor.ts';

describe('svg-color-replacer', () => {
  it('prints the size in KB with the locale decimal separator', () => {
    assert.equal(formatKb('en', 1536), '1.5');
    assert.equal(formatKb('de', 1536), '1,5');
    assert.equal(formatKb('es-es', 512), '0,50');
    assert.equal(formatKb('ja', 512), '0.50');
    assert.equal(formatKb('en', 0), '0.00');
  });

  it('drops the invalid-color warning once the color is no longer in the SVG', () => {
    const before = extractSvgColors('<svg><path fill="#ff0000"/></svg>');
    const after = extractSvgColors('<svg><path fill="#0000ff"/></svg>');
    if (!before.ok || !after.ok) assert.fail('sample did not parse');
    const invalid = { '#ff0000': true };
    assert.equal(hasListedInvalidDraft(invalid, before.colors), true);
    assert.equal(hasListedInvalidDraft(invalid, after.colors), false);
    assert.equal(hasListedInvalidDraft(invalid, []), false);
  });

  it('claims only the color formats it detects and keeps meta text within limits', () => {
    const res = extractSvgColors('<svg><path fill="hsl(0 100% 50%)"/></svg>');
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.totalOccurrences, 0);
    const dir = new URL('../src/apps/svg-color-replacer/locales/', import.meta.url);
    for (const file of readdirSync(dir)) {
      const pack = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
      assert.ok(pack.title.length <= 60, `${file} title`);
      assert.ok(pack.description.length <= 155, `${file} description`);
      assert.doesNotMatch(JSON.stringify(pack), /offline|zero uploads/i, file);
    }
  });

  it('rejects rgb() values with an empty channel or alpha instead of reading them as 0', () => {
    for (const raw of ['rgb(,,)', 'rgb(255,0,)', 'rgba(0,0,0,)', 'rgb(%, 0, 0)', 'rgb(1 2 3 /)']) {
      assert.equal(parseColorToken(raw), null, raw);
      assert.equal(isValidReplacementValue(raw), false, raw);
    }
    assert.equal(parseColorToken('rgb(0,0,0)')?.key, '#000000');
  });

  it('parses hex (#rgb, #rgba, #rrggbb, #rrggbbaa), rgb/rgba, and named colors', () => {
    assert.equal(parseColorToken('#f0a')?.key, '#ff00aa');
    assert.equal(parseColorToken('#F0A8')?.key, '#ff00aa');
    assert.equal(parseColorToken('#4F46E5')?.key, '#4f46e5');
    assert.equal(parseColorToken('#4f46e580')?.key, '#4f46e5');
    assert.equal(parseColorToken('rgb(255, 0, 128)')?.key, '#ff0080');
    assert.equal(parseColorToken('rgb(100%, 0%, 50%)')?.key, '#ff0080');
    assert.equal(parseColorToken('rgba(16, 32, 64, 0.5)')?.key, '#102040');
    assert.equal(parseColorToken('rgb(16 32 64 / 50%)')?.key, '#102040');
    assert.equal(parseColorToken('CornflowerBlue')?.key, '#6495ed');
    assert.equal(parseColorToken('rebeccapurple')?.key, '#663399');
    assert.equal(parseColorToken('black')?.key, '#000000');
    assert.equal(parseColorToken('white')?.key, '#ffffff');
  });

  it('skips none, transparent, currentColor, inherit, url(), and var()', () => {
    assert.equal(parseColorToken('none'), null);
    assert.equal(parseColorToken('transparent'), null);
    assert.equal(parseColorToken('currentColor'), null);
    assert.equal(parseColorToken('inherit'), null);
    assert.equal(parseColorToken('url(#grad-1)'), null);
    assert.equal(parseColorToken('var(--accent)'), null);
  });

  it('detects colors across fill, stroke, stop-color, inline style, and <style> blocks', () => {
    const svg = `<svg viewBox="0 0 100 100">
      <defs>
        <linearGradient id="red-grad">
          <stop offset="0%" stop-color="#f00" />
          <stop offset="100%" stop-color="rgb(255, 0, 0)" />
        </linearGradient>
      </defs>
      <style>
        /* comment fill: #123456; */
        .ring { stroke: blue; stroke-width: 4; }
      </style>
      <rect id="red" data-color="#111111" fill="url(#red-grad)" stroke="none" stroke-opacity="0.5" width="100" height="100" />
      <circle cx="50" cy="50" r="20" fill="red" stroke="currentColor" />
      <path d="M10 10 L90 90" style="stroke: #0000ff; fill: transparent; stroke-width: 2" />
      <text x="10" y="20">red #00ff00</text>
      <!-- <rect fill="#abcdef" /> -->
    </svg>`;

    const res = extractSvgColors(svg);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.totalOccurrences, 5);
    assert.deepEqual(
      res.colors.map((c) => ({ key: c.key, count: c.count })),
      [
        { key: '#ff0000', count: 3 },
        { key: '#0000ff', count: 2 },
      ],
    );
  });

  it('replaces colors without mangling geometry, IDs, attributes, text, or url() refs', () => {
    const svg = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="red-bg"><stop offset="0%" stop-color="red"/></linearGradient></defs>
      <rect id="red" data-hex="#ff0000" x="10" y="10" width="100" height="100" fill="url(#red-bg)" stroke="#f00" />
      <path d="M 10 20 L 90 80 Z" fill="#ff0000" />
      <text fill="none">red #ff0000</text>
    </svg>`;

    const res = applySvgRecolor(svg, { '#ff0000': '#10b981' });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.replacedCount, 3);
    assert.equal(res.changedColors, 1);
    assert.ok(res.svg.includes('id="red-bg"'));
    assert.ok(res.svg.includes('id="red"'));
    assert.ok(res.svg.includes('data-hex="#ff0000"'));
    assert.ok(res.svg.includes('fill="url(#red-bg)"'));
    assert.ok(res.svg.includes('d="M 10 20 L 90 80 Z"'));
    assert.ok(res.svg.includes('<text fill="none">red #ff0000</text>'));
    assert.ok(res.svg.includes('stop-color="#10b981"'));
    assert.ok(res.svg.includes('stroke="#10b981"'));
    assert.ok(res.svg.includes('fill="#10b981"'));
  });

  it('preserves alpha channel on #rrggbbaa and rgba() tokens when replaced with solid hex', () => {
    const svg = `<svg viewBox="0 0 100 100">
      <rect x="0" y="0" width="50" height="50" fill="#ff000080" />
      <rect x="50" y="0" width="50" height="50" fill="rgba(255, 0, 0, 0.4)" />
    </svg>`;

    const res = applySvgRecolor(svg, { '#ff0000': '#00ff00' });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.replacedCount, 2);
    assert.ok(res.svg.includes('fill="#00ff0080"'));
    assert.ok(res.svg.includes('fill="rgba(0, 255, 0, 0.4)"'));

    const toCurrent = applySvgRecolor(svg, { '#ff0000': 'currentColor' });
    if (!toCurrent.ok) assert.fail(toCurrent.error);
    assert.ok(toCurrent.svg.includes('fill="currentColor"'));
  });

  it('swaps two colors atomically without collisions', () => {
    const svg = `<svg viewBox="0 0 100 100">
      <rect width="50" height="100" fill="#ff0000" />
      <rect x="50" width="50" height="100" fill="#0000ff" />
    </svg>`;

    const extracted = extractSvgColors(svg);
    if (!extracted.ok) assert.fail(extracted.error);

    const swapMap = buildSwapMap({}, extracted.colors, '#ff0000', '#0000ff');
    const swapped = applySvgRecolor(svg, swapMap);
    if (!swapped.ok) assert.fail(swapped.error);

    assert.equal(swapped.replacedCount, 2);
    assert.ok(swapped.svg.includes('<rect width="50" height="100" fill="#0000ff" />'));
    assert.ok(swapped.svg.includes('<rect x="50" width="50" height="100" fill="#ff0000" />'));
  });

  it('converts all detected colors to currentColor, grayscale, and invert accurately', () => {
    assert.equal(toGrayscaleHex('#4f46e5'), '#535353');
    assert.equal(toGrayscaleHex('#06b6d4'), '#939393');
    assert.equal(toGrayscaleHex('#f59e0b'), '#a6a6a6');
    assert.equal(toGrayscaleHex('#ffffff'), '#ffffff');

    assert.equal(invertHex('#4f46e5'), '#b0b91a');
    assert.equal(invertHex('#06b6d4'), '#f9492b');
    assert.equal(invertHex('#f59e0b'), '#0a61f4');
    assert.equal(invertHex('#ffffff'), '#000000');

    const extracted = extractSvgColors(DEFAULT_SAMPLE_SVG);
    if (!extracted.ok) assert.fail(extracted.error);

    assert.equal(extracted.colors.length, 4);
    assert.equal(extracted.totalOccurrences, 8);
    assert.deepEqual(
      extracted.colors.map((c) => ({ key: c.key, count: c.count })),
      [
        { key: '#06b6d4', count: 2 },
        { key: '#4f46e5', count: 2 },
        { key: '#f59e0b', count: 2 },
        { key: '#ffffff', count: 2 },
      ],
    );

    const gray = applySvgRecolor(DEFAULT_SAMPLE_SVG, buildGrayscaleMap(extracted.colors));
    if (!gray.ok) assert.fail(gray.error);
    assert.equal(gray.replacedCount, 6);
    assert.equal(gray.changedColors, 3);
    assert.ok(gray.svg.includes('stop-color="#535353"'));
    assert.ok(gray.svg.includes('stop-color="#939393"'));
    assert.ok(gray.svg.includes('fill="#a6a6a6"'));
    assert.ok(gray.svg.includes('stroke="#ffffff"'));
    assert.ok(gray.svg.includes('fill="url(#badge-grad)"'));
    assert.ok(gray.svg.includes('fill="none"'));

    const inv = applySvgRecolor(DEFAULT_SAMPLE_SVG, buildInvertMap(extracted.colors));
    if (!inv.ok) assert.fail(inv.error);
    assert.equal(inv.replacedCount, 8);
    assert.equal(inv.changedColors, 4);
    assert.ok(inv.svg.includes('stop-color="#b0b91a"'));
    assert.ok(inv.svg.includes('stop-color="#f9492b"'));
    assert.ok(inv.svg.includes('fill="#0a61f4"'));
    assert.ok(inv.svg.includes('stroke="#000000"'));

    const curr = applySvgRecolor(DEFAULT_SAMPLE_SVG, buildCurrentColorMap(extracted.colors));
    if (!curr.ok) assert.fail(curr.error);
    assert.equal(curr.replacedCount, 8);
    assert.equal(curr.changedColors, 4);
    assert.equal((curr.svg.match(/currentColor/g) ?? []).length, 8);
  });

  it('validates replacement values and normalizes safely', () => {
    assert.equal(isValidReplacementValue('#abc'), true);
    assert.equal(isValidReplacementValue('#123456'), true);
    assert.equal(isValidReplacementValue('#123456aa'), true);
    assert.equal(isValidReplacementValue('currentColor'), true);
    assert.equal(isValidReplacementValue('rgb(10, 20, 30)'), true);
    assert.equal(isValidReplacementValue('not-a-color'), false);
    assert.equal(isValidReplacementValue(''), false);

    assert.equal(normalizeReplacementValue('CURRENTCOLOR'), 'currentColor');
    assert.equal(normalizeReplacementValue('#F0A'), '#ff00aa');
    assert.equal(normalizeReplacementValue('rgb(16, 32, 64)'), '#102040');
    assert.equal(normalizeReplacementValue('invalid'), null);
  });

  it('strips dangerous elements and handlers in preview sanitizer and adds xmlns', () => {
    const dirty = `<svg viewBox="0 0 100 100" onload="alert(1)">
      <script>alert('xss')</script>
      <foreignObject width="10" height="10"><div>hi</div></foreignObject>
      <a xlink:href="javascript:alert(1)"><rect width="10" height="10" fill="#111" onclick="evil()" /></a>
    </svg>`;

    const safe = sanitizeSvgForPreview(dirty);
    assert.ok(safe.includes('xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(!safe.toLowerCase().includes('<script'));
    assert.ok(!safe.toLowerCase().includes('<foreignobject'));
    assert.ok(!safe.toLowerCase().includes('onload='));
    assert.ok(!safe.toLowerCase().includes('onclick='));
    assert.ok(!safe.toLowerCase().includes('javascript:'));
    assert.ok(safe.includes('fill="#111"'));
  });

  it('enforces empty, invalid SVG, and 500 KB max input size guards', () => {
    const emptyRes = extractSvgColors('   ');
    assert.equal(emptyRes.ok, false);
    if (!emptyRes.ok) assert.equal(emptyRes.code, 'empty');

    const badRes = extractSvgColors('<div>not an svg</div>');
    assert.equal(badRes.ok, false);
    if (!badRes.ok) assert.equal(badRes.code, 'invalidSvg');

    const hugeSvg = `<svg viewBox="0 0 10 10"><path d="${'M0 0 '.repeat(Math.ceil(MAX_SVG_BYTES / 5))}" fill="#000" /></svg>`;
    const hugeRes = extractSvgColors(hugeSvg);
    assert.equal(hugeRes.ok, false);
    if (!hugeRes.ok) assert.equal(hugeRes.code, 'tooLarge');
  });
});
