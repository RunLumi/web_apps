import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  analyzeCardCopy,
  buildExportFilename,
  buildSocialMetaTags,
  CARD_PALETTES,
  CARD_SIZES,
  CARD_TEMPLATES,
  computeContrastRatio,
  computeCoverDrawRect,
  computeHeadlineLayout,
  computeSafeZoneRect,
  DEFAULT_IMAGE_URL,
  DEFAULT_PAGE_URL,
  escapeHtmlAttr,
  evaluateContrast,
  extractMonogram,
  formatByteSize,
  getCanvasMimeType,
  getCardPalette,
  getCardSize,
  getCardTemplate,
  MAX_IMAGE_FILE_BYTES,
  mixHexColors,
  normalizeHexColor,
  parseHexColor,
  sanitizeDomain,
  sanitizeUrl,
  TITLE_WARN_CHARS,
  validateBackgroundFileMeta,
  validateImageDimensions,
  wrapTextLines,
} from '../src/apps/og-social-card-image-maker/ogCard.ts';

describe('og-social-card-image-maker presets & worked example', () => {
  it('exposes 4 standard sizes, 6 editorial templates, and 8 high-contrast palettes', () => {
    assert.equal(CARD_SIZES.length, 4);
    assert.deepEqual(
      CARD_SIZES.map((s) => `${s.width}x${s.height}`),
      ['1200x630', '1200x675', '1600x900', '1080x1080'],
    );
    assert.equal(CARD_TEMPLATES.length, 6);
    assert.equal(CARD_PALETTES.length, 8);
    assert.equal(getCardSize('og').width, 1200);
    assert.equal(getCardTemplate('blog-photo').supportsBackgroundImage, true);
    assert.equal(getCardTemplate('docs-changelog').supportsVersion, true);
    assert.equal(getCardTemplate('quote-editorial').supportsAuthor, true);
  });

  it('guarantees WCAG AAA headline contrast on all 8 curated palettes', () => {
    for (const pal of CARD_PALETTES) {
      const result = evaluateContrast(pal.text, pal.bg);
      assert.equal(
        result.level,
        'AAA',
        `Expected palette ${pal.id} to achieve AAA, got ${result.ratio.toFixed(2)}:1 (${result.level})`,
      );
      assert.ok(result.ratio >= 7);
    }
  });

  it('matches the documented worked example exactly', () => {
    const obsidian = getCardPalette('obsidian-indie');
    assert.equal(obsidian.text, '#FAFAFA');
    assert.equal(obsidian.bg, '#09090B');

    const contrast = evaluateContrast(obsidian.text, obsidian.bg);
    assert.equal(contrast.ratio.toFixed(2), '19.06');
    assert.equal(contrast.level, 'AAA');

    const twitterRect = computeSafeZoneRect(1200, 630, 'twitter');
    assert.equal(twitterRect.width, 1120);
    assert.equal(twitterRect.height, 630);
    assert.equal(twitterRect.cropX, 40);
    assert.equal(twitterRect.cropY, 0);
    assert.equal(twitterRect.insetX, 67);
    assert.equal(twitterRect.insetY, 38);
    assert.equal(twitterRect.isCropped, true);

    const headline = 'Ship faster social cards without opening Figma';
    const copy = analyzeCardCopy(headline, 'Supporting line');
    assert.equal(copy.titleLength, 46);
    assert.equal(copy.titleTruncated, false);
    assert.equal(copy.titleStatus, 'optimal');
  });
});

describe('color & WCAG contrast utilities', () => {
  it('parses and normalizes 3-digit and 6-digit hex colors with safe fallback', () => {
    assert.deepEqual(parseHexColor('#fff'), { r: 255, g: 255, b: 255 });
    assert.deepEqual(parseHexColor('09090b'), { r: 9, g: 9, b: 11 });
    assert.equal(parseHexColor('not-a-color'), null);
    assert.equal(normalizeHexColor('#abc', '#000000'), '#AABBCC');
    assert.equal(normalizeHexColor('invalid', '#123456'), '#123456');
  });

  it('computes classic WCAG reference contrast ratios', () => {
    assert.equal(computeContrastRatio('#FFFFFF', '#000000').toFixed(2), '21.00');
    assert.equal(computeContrastRatio('#777777', '#FFFFFF').toFixed(2), '4.48');
    assert.equal(evaluateContrast('#777777', '#FFFFFF').level, 'AA-large');
    assert.equal(evaluateContrast('#CCCCCC', '#FFFFFF').level, 'fail');
    assert.equal(mixHexColors('#000000', '#FFFFFF', 0.5), '#808080');
  });
});

describe('safe-zone overlay math', () => {
  it('keeps canonical 1200x630 uncropped for LinkedIn & Discord and 16:9 uncropped for X', () => {
    const li = computeSafeZoneRect(1200, 630, 'linkedin');
    assert.equal(li.isCropped, false);
    assert.equal(li.cropX, 0);
    assert.equal(li.cropY, 0);

    const dc = computeSafeZoneRect(1200, 630, 'discord');
    assert.equal(dc.isCropped, false);
    assert.equal(dc.insetX, 96);
    assert.equal(dc.insetY, 50);

    const xHd = computeSafeZoneRect(1600, 900, 'twitter');
    assert.equal(xHd.isCropped, false);
    assert.equal(xHd.width, 1600);
    assert.equal(xHd.height, 900);
  });

  it('crops 1080x1080 square vertically for X/Twitter 16:9 feeds', () => {
    const rect = computeSafeZoneRect(1080, 1080, 'twitter');
    assert.equal(rect.isCropped, true);
    assert.equal(rect.width, 1080);
    assert.equal(rect.height, 608);
    assert.equal(rect.cropY, 236);
  });

  it('returns full frame when safe zone is disabled', () => {
    const none = computeSafeZoneRect(1200, 630, 'none');
    assert.equal(none.isCropped, false);
    assert.equal(none.insetX, 0);
    assert.equal(none.insetY, 0);
  });
});

describe('typography wrapping & headline layout', () => {
  it('wraps text cleanly and truncates overflow with an ellipsis', () => {
    const measure = (s: string) => s.length * 10;
    const fitted = wrapTextLines('Alpha beta gamma delta', 120, 3, measure);
    assert.equal(fitted.truncated, false);
    assert.deepEqual(fitted.lines, ['Alpha beta', 'gamma delta']);

    const clipped = wrapTextLines('One two three four five six seven eight', 80, 2, measure);
    assert.equal(clipped.truncated, true);
    assert.equal(clipped.lines.length, 2);
    assert.ok(clipped.lines[1].endsWith('…'));
  });

  it('shrinks headline font size step-by-step to avoid truncation', () => {
    const shortLayout = computeHeadlineLayout('Launch day', 900, 72, 32, 3, 1.08);
    assert.equal(shortLayout.fontSize, 72);
    assert.equal(shortLayout.truncated, false);

    const longTitle = 'A comprehensive guide to shipping ultra fast browser-based design tools without external servers';
    const shrunk = computeHeadlineLayout(longTitle, 520, 72, 30, 3, 1.08);
    assert.ok(shrunk.fontSize < 72);
    assert.ok(shrunk.fontSize >= 30);
    assert.ok(shrunk.lines.length <= 3);
  });
});

describe('copy analysis & HTML meta tag generation', () => {
  it('flags empty titles and headlines longer than 65 characters', () => {
    assert.equal(analyzeCardCopy('   ', '').titleStatus, 'empty');
    assert.equal(analyzeCardCopy('a'.repeat(TITLE_WARN_CHARS), '').titleTruncated, false);
    assert.equal(analyzeCardCopy('a'.repeat(TITLE_WARN_CHARS + 1), '').titleTruncated, true);
    assert.equal(analyzeCardCopy('Title', 'b'.repeat(156)).subtitleTruncated, true);
  });

  it('escapes HTML entities and sanitizes unsafe URLs in generated meta tags', () => {
    assert.equal(escapeHtmlAttr('<a "hi" & \'yo\'>'), '&lt;a &quot;hi&quot; &amp; &#39;yo&#39;&gt;');
    assert.equal(sanitizeUrl('javascript:alert(1)', DEFAULT_PAGE_URL), DEFAULT_PAGE_URL);
    assert.equal(sanitizeUrl('runlumi.app/blog'), 'https://runlumi.app/blog');
    assert.equal(sanitizeDomain('https://runlumi.app/webapps/test?a=1'), 'runlumi.app');

    const tags = buildSocialMetaTags({
      title: 'Fast "OG" & <Card> Maker',
      description: "Build's preview locally",
      pageUrl: 'javascript:evil()',
      imageUrl: 'https://runlumi.app/webapps/og/test.png',
      siteName: 'runlumi.app',
      twitterHandle: 'runlumi',
      width: 1200,
      height: 630,
    });

    assert.ok(tags.includes('content="Fast &quot;OG&quot; &amp; &lt;Card&gt; Maker"'));
    assert.ok(tags.includes('content="Build&#39;s preview locally"'));
    assert.ok(tags.includes(`content="${DEFAULT_PAGE_URL}"`));
    assert.ok(tags.includes('content="1200"'));
    assert.ok(tags.includes('content="630"'));
    assert.ok(tags.includes('<meta name="twitter:creator" content="@runlumi" />'));
    assert.ok(!tags.includes('javascript:'));
    assert.ok(!tags.includes('example.com'));
    assert.ok(DEFAULT_IMAGE_URL.startsWith('https://runlumi.app/'));
  });
});

describe('media bounds, cover geometry & export helpers', () => {
  it('validates uploaded photo type, size, and pixel limits', () => {
    assert.deepEqual(validateBackgroundFileMeta({ type: 'image/png', size: 1024 }), { ok: true });
    assert.deepEqual(validateBackgroundFileMeta({ type: 'image/gif', size: 1024 }), { ok: false, code: 'type' });
    assert.deepEqual(validateBackgroundFileMeta({ type: 'image/jpeg', size: 0 }), { ok: false, code: 'size' });
    assert.deepEqual(
      validateBackgroundFileMeta({ type: 'image/webp', size: MAX_IMAGE_FILE_BYTES + 1 }),
      { ok: false, code: 'size' },
    );

    assert.deepEqual(validateImageDimensions(1920, 1080), { ok: true });
    assert.deepEqual(validateImageDimensions(0, 1080), { ok: false, code: 'dimensions' });
    assert.deepEqual(validateImageDimensions(6000, 5000), { ok: false, code: 'pixels' });
  });

  it('computes cover crop rects, monograms, filenames, mime types, and byte sizes', () => {
    const wide = computeCoverDrawRect(2000, 1000, 1200, 630);
    assert.equal(wide.sy, 0);
    assert.ok(wide.sx > 0);
    assert.equal(wide.dw, 1200);
    assert.equal(wide.dh, 630);

    const tall = computeCoverDrawRect(1000, 2000, 1200, 630);
    assert.equal(tall.sx, 0);
    assert.ok(tall.sy > 0);

    assert.equal(extractMonogram('Minh Nguyen'), 'MN');
    assert.equal(extractMonogram('Lumi'), 'LU');
    assert.equal(extractMonogram('   '), 'OG');

    assert.equal(
      buildExportFilename('Tạo ảnh OG đẹp mắt!', 'og', 'png'),
      'tao-anh-og-dep-mat-1200x630.png',
    );
    assert.equal(buildExportFilename('', 'square', 'webp'), 'og-card-1080x1080.webp');
    assert.equal(getCanvasMimeType('png'), 'image/png');
    assert.equal(getCanvasMimeType('jpeg'), 'image/jpeg');
    assert.equal(getCanvasMimeType('webp'), 'image/webp');
    assert.equal(formatByteSize(512), '512 B');
    assert.equal(formatByteSize(2048), '2.0 KB');
    assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');
  });
});

describe('locale JSON parity & hygiene', () => {
  it('has exact 1:1 ui keys, non-empty strings, 3 steps, 3 faqs, and no example.com URLs', () => {
    const en = JSON.parse(
      readFileSync(new URL('../src/apps/og-social-card-image-maker/locales/en.json', import.meta.url), 'utf8'),
    );
    const vi = JSON.parse(
      readFileSync(new URL('../src/apps/og-social-card-image-maker/locales/vi.json', import.meta.url), 'utf8'),
    );

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(viKeys, enKeys);

    assert.equal(en.steps.length, 3);
    assert.equal(vi.steps.length, 3);
    assert.equal(en.faqs.length, 3);
    assert.equal(vi.faqs.length, 3);

    for (const [label, pack] of [['en', en], ['vi', vi]] as const) {
      const raw = JSON.stringify(pack);
      assert.ok(!raw.includes('TODO'), `${label} locale must not contain TODO`);
      assert.ok(!raw.includes('example.com'), `${label} locale must not contain example.com`);
      for (const key of enKeys) {
        assert.ok(
          typeof pack.ui[key] === 'string' && pack.ui[key].trim().length > 0,
          `${label}.ui.${key} must be a non-empty string`,
        );
      }
    }
  });
});
