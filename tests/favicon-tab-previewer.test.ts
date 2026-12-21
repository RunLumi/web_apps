import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BROWSER_SURFACES,
  FAVICON_PRESETS,
  ICON_SIZE_CHECKLIST,
  MAX_UPLOAD_BYTES,
  auditFaviconContrast,
  buildFaviconSvg,
  classifyContrast,
  createDefaultConfig,
  escapeXml,
  formatSvgByteSize,
  generateFaviconHtml,
  generateWebManifest,
  getContrastRatio,
  getRelativeLuminance,
  invertColorForDark,
  normalizeHex,
  roundRatio,
  sanitizeDomain,
  svgToDataUri,
  validateDomain,
  validateHexColor,
  validateIconFile,
} from '../src/apps/favicon-tab-previewer/favicon.ts';

describe('favicon-tab-previewer color & WCAG contrast math', () => {
  it('normalizes valid 3- and 6-digit hex colors and rejects invalid input', () => {
    assert.equal(normalizeHex('#fff'), '#ffffff');
    assert.equal(normalizeHex('0aB'), '#00aabb');
    assert.equal(normalizeHex(' #1D4ED8 '), '#1d4ed8');
    assert.equal(normalizeHex('#12345'), '');
    assert.equal(normalizeHex('not-a-hex'), '');
    assert.deepEqual(validateHexColor(''), { ok: false, code: 'empty' });
    assert.deepEqual(validateHexColor('#ggg'), { ok: false, code: 'invalid_hex' });
    assert.deepEqual(validateHexColor('#0f7'), { ok: true, value: '#00ff77' });
  });

  it('computes accurate WCAG 2.1 relative luminance and contrast ratio', () => {
    assert.equal(getRelativeLuminance('#000000'), 0);
    assert.equal(getRelativeLuminance('#ffffff'), 1);
    assert.equal(roundRatio(getContrastRatio('#000000', '#ffffff')), 21);
    assert.equal(roundRatio(getContrastRatio('#1d4ed8', '#1d4ed8')), 1);
    assert.equal(roundRatio(getContrastRatio('#1d4ed8', '#ffffff')), 6.7);
    assert.equal(roundRatio(getContrastRatio('#60a5fa', '#0f172a')), 7.02);
  });

  it('classifies WCAG contrast grades properly', () => {
    assert.equal(classifyContrast(7.02), 'aaa');
    assert.equal(classifyContrast(4.75), 'aa');
    assert.equal(classifyContrast(3.1), 'aa_large');
    assert.equal(classifyContrast(1.8), 'low');
    assert.equal(classifyContrast(1.08), 'vanishes');
  });
});

describe('favicon-tab-previewer contrast audit & worked example', () => {
  it('covers Chrome, Safari, Firefox, Bookmarks Bar, and Google SERP surfaces', () => {
    const groups = new Set(BROWSER_SURFACES.map((s) => s.group));
    assert.deepEqual(groups, new Set(['chrome', 'safari', 'firefox', 'bookmarks', 'serp']));
    assert.equal(BROWSER_SURFACES.length, 11);
  });

  it('matches exact worked example figures for the default adaptive badge', () => {
    const config = createDefaultConfig();
    const audit = auditFaviconContrast(config);
    const adaptiveSvg = buildFaviconSvg(config, 'adaptive');

    assert.equal(formatSvgByteSize(adaptiveSvg), 484);
    assert.equal(audit.passingCount, 11);
    assert.equal(audit.vanishingCount, 0);
    assert.equal(audit.lightMinRatio, 5.11);
    assert.equal(audit.darkMinRatio, 4.75);
    assert.equal(audit.legibilityScore, 92);

    const chromeLightInactive = audit.rows.find((r) => r.surface.id === 'chrome_light_inactive');
    const chromeDarkActive = audit.rows.find((r) => r.surface.id === 'chrome_dark_active');
    const chromeDarkInactive = audit.rows.find((r) => r.surface.id === 'chrome_dark_inactive');
    const googleSerp = audit.rows.find((r) => r.surface.id === 'google_serp');

    assert.equal(chromeLightInactive?.surfaceRatio, 5.11);
    assert.equal(chromeDarkActive?.surfaceRatio, 4.75);
    assert.equal(chromeDarkInactive?.surfaceRatio, 6.33);
    assert.equal(chromeDarkInactive?.innerRatio, 7.02);
    assert.equal(googleSerp?.surfaceRatio, 6.7);
  });

  it('flags the bare dark trap preset as vanishing on all 5 dark surfaces', () => {
    const config = createDefaultConfig(FAVICON_PRESETS.dark_trap);
    const audit = auditFaviconContrast(config);

    assert.equal(audit.vanishingDark, true);
    assert.equal(audit.vanishingLight, false);
    assert.equal(audit.vanishingCount, 5);
    assert.equal(audit.legibilityScore, 13);

    const chromeDarkInactive = audit.rows.find((r) => r.surface.id === 'chrome_dark_inactive');
    assert.equal(chromeDarkInactive?.surfaceRatio, 1.08);
    assert.equal(chromeDarkInactive?.grade, 'vanishes');
    assert.equal(chromeDarkInactive?.noteCode, 'vanishes_surface');
  });

  it('flags white bare icon as vanishing in light mode', () => {
    const config = createDefaultConfig({
      shape: 'none',
      lightFg: '#f8fafc',
      darkFg: '#f8fafc',
    });
    const audit = auditFaviconContrast(config);

    assert.equal(audit.vanishingLight, true);
    assert.equal(audit.vanishingDark, false);
    assert.ok(audit.lightMinRatio < 1.5);
  });

  it('flags low inner contrast when badge foreground blends into badge background', () => {
    const config = createDefaultConfig({
      shape: 'circle',
      lightBg: '#1d4ed8',
      lightFg: '#1e40af',
      darkBg: '#60a5fa',
      darkFg: '#0f172a',
    });
    const audit = auditFaviconContrast(config);
    const lightActive = audit.rows.find((r) => r.surface.id === 'chrome_light_active');
    assert.equal(lightActive?.noteCode, 'vanishes_inner');
    assert.equal(lightActive?.vanishes, true);
  });
});

describe('favicon-tab-previewer adaptive SVG & escaping', () => {
  it('generates valid adaptive SVG with prefers-color-scheme CSS and no forbidden tags/attrs', () => {
    const config = createDefaultConfig({ symbol: 'monogram', monogram: 'A&<"' });
    const svg = buildFaviconSvg(config, 'adaptive');

    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'));
    assert.ok(svg.endsWith('</svg>'));
    assert.ok(svg.includes('@media (prefers-color-scheme:dark)'));
    assert.ok(!svg.includes('<title>'));
    assert.ok(!svg.includes('dir='));
    // Truncated to 2 chars ("A&") and XML-escaped ("A&amp;")
    assert.ok(svg.includes('>A&amp;</text>'));
  });

  it('escapes all XML special characters', () => {
    assert.equal(escapeXml(`<tag attr="x" alt='y'>&`), '&lt;tag attr=&quot;x&quot; alt=&#39;y&#39;&gt;&amp;');
  });

  it('generates forced light and dark SVG previews without media query', () => {
    const config = createDefaultConfig();
    const lightSvg = buildFaviconSvg(config, 'light');
    const darkSvg = buildFaviconSvg(config, 'dark');

    assert.ok(!lightSvg.includes('@media'));
    assert.ok(!darkSvg.includes('@media'));
    assert.ok(lightSvg.includes('#1d4ed8'));
    assert.ok(darkSvg.includes('#60a5fa'));
  });

  it('builds valid SVGs across every shape and symbol combination', () => {
    const shapes = ['circle', 'rounded', 'square', 'none'] as const;
    const symbols = ['monogram', 'geometric', 'spark', 'shield', 'bars', 'orbit'] as const;

    for (const shape of shapes) {
      for (const symbol of symbols) {
        const svg = buildFaviconSvg(createDefaultConfig({ shape, symbol }), 'adaptive');
        assert.ok(svg.startsWith('<svg '));
        assert.ok(svg.endsWith('</svg>'));
        assert.ok(svg.includes('@media (prefers-color-scheme:dark)'));
        assert.ok(svgToDataUri(svg).startsWith('data:image/svg+xml;charset=utf-8,'));
      }
    }
  });

  it('inverts dark and light colors sensibly for dark mode', () => {
    const lifted = invertColorForDark('#1d4ed8');
    const darkened = invertColorForDark('#ffffff');
    assert.ok(getRelativeLuminance(lifted) > getRelativeLuminance('#1d4ed8'));
    assert.equal(darkened, '#0f172a');
  });

  it('counts UTF-8 byte size accurately including multi-byte glyphs', () => {
    assert.equal(formatSvgByteSize('abc'), 3);
    assert.equal(formatSvgByteSize('é'), 2);
    assert.equal(formatSvgByteSize('🚀'), 4);
  });
});

describe('favicon-tab-previewer HTML, manifest, checklist & validators', () => {
  it('generates safe HTML link pack without example.com URLs', () => {
    const html = generateFaviconHtml(createDefaultConfig());
    assert.ok(html.includes('<link rel="icon" href="/favicon.ico" sizes="32x32">'));
    assert.ok(html.includes('<link rel="icon" href="/favicon.svg" type="image/svg+xml">'));
    assert.ok(html.includes('<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">'));
    assert.ok(html.includes('<link rel="manifest" href="/site.webmanifest">'));
    assert.ok(html.includes('prefers-color-scheme: light'));
    assert.ok(html.includes('prefers-color-scheme: dark'));
    assert.ok(!html.includes('example.com'));
  });

  it('generates valid site.webmanifest JSON with 192 & 512 maskable icons', () => {
    const raw = generateWebManifest(
      createDefaultConfig({
        siteName: 'Northstar QA',
        shortName: 'Northstar',
        themeColor: '#0f766e',
        lightBg: '#f0fdfa',
        manifestDisplay: 'minimal-ui',
      }),
    );
    const parsed = JSON.parse(raw);

    assert.equal(parsed.name, 'Northstar QA');
    assert.equal(parsed.short_name, 'Northstar');
    assert.equal(parsed.theme_color, '#0f766e');
    assert.equal(parsed.background_color, '#f0fdfa');
    assert.equal(parsed.display, 'minimal-ui');
    assert.equal(parsed.icons.length, 3);
    assert.equal(parsed.icons[0].sizes, '192x192');
    assert.equal(parsed.icons[1].sizes, '512x512');
    assert.equal(parsed.icons[2].purpose, 'maskable');
  });

  it('exposes PNG export checklist including 16, 32, 180, and 512', () => {
    const exportSizes = ICON_SIZE_CHECKLIST.filter((s) => s.exportPng).map((s) => s.size);
    assert.deepEqual(exportSizes, [16, 32, 180, 512]);
  });

  it('validates and sanitizes domain names and uploaded icon files', () => {
    assert.deepEqual(validateDomain(''), { ok: false, code: 'empty' });
    assert.deepEqual(validateDomain('bad domain'), { ok: false, code: 'invalid_domain' });
    assert.deepEqual(validateDomain('a'.repeat(65) + '.com'), { ok: false, code: 'too_long' });
    assert.deepEqual(validateDomain('https://LumiStudio.Design/docs'), {
      ok: true,
      value: 'lumistudio.design',
    });
    assert.equal(sanitizeDomain('https://My-App.IO/path?x=1'), 'my-app.io');

    assert.deepEqual(validateIconFile('icon.png', 'image/png', 1024), { ok: true, extension: 'png' });
    assert.deepEqual(validateIconFile('mark.svg', 'image/svg+xml', 512), { ok: true, extension: 'svg' });
    assert.deepEqual(validateIconFile('fav.ico', 'image/x-icon', 4096), { ok: true, extension: 'ico' });
    assert.deepEqual(validateIconFile('pic.webp', 'image/webp', 2048), { ok: true, extension: 'webp' });
    assert.deepEqual(validateIconFile('empty.png', 'image/png', 0), { ok: false, code: 'empty_file' });
    assert.deepEqual(validateIconFile('big.png', 'image/png', MAX_UPLOAD_BYTES + 1), {
      ok: false,
      code: 'file_too_large',
    });
    assert.deepEqual(validateIconFile('virus.exe', 'application/octet-stream', 500), {
      ok: false,
      code: 'unsupported_type',
    });
  });
});
