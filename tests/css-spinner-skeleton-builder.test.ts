import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  BOUNDS,
  SKELETON_IDS,
  SPINNER_IDS,
  clampNumber,
  countUtf8Bytes,
  createDefaultConfig,
  escapeHtml,
  escapeJsxString,
  estimateGzipBytes,
  evaluateEasing,
  generateOutput,
  generateReactTsx,
  generateTailwindUtilityCss,
  isValidHexColor,
  isValidPrefix,
  normalizeHex6,
  sanitizePrefix,
  validateConfig,
} from '../src/apps/css-spinner-skeleton-builder/loader.ts';

describe('css-spinner-skeleton-builder loader logic', () => {
  it('matches the documented default worked example exactly', () => {
    const cfg = createDefaultConfig('Loading content…');
    const out = generateOutput(cfg);

    assert.equal(cfg.mode, 'spinner');
    assert.equal(cfg.spinnerId, 'classic-ring');
    assert.equal(cfg.size, 48);
    assert.equal(cfg.thickness, 4);
    assert.equal(cfg.speed, 1.0);
    assert.equal(cfg.easing, 'linear');
    assert.equal(cfg.respectReducedMotion, true);

    assert.equal(out.cssSize.utf8Bytes, 699);
    assert.equal(out.cssSize.gzipBytes, 473);
    assert.equal(out.htmlSize.utf8Bytes, 170);
    assert.equal(out.htmlSize.gzipBytes, 131);
    assert.equal(out.combinedSize.utf8Bytes, 1472);
    assert.equal(out.combinedSize.gzipBytes, 947);
  });

  it('generates valid CSS, HTML, TSX, and Tailwind v4 output for all 10 spinners', () => {
    assert.equal(SPINNER_IDS.length, 10);

    for (const spinnerId of SPINNER_IDS) {
      const cfg = {
        ...createDefaultConfig('Fetching data…'),
        mode: 'spinner' as const,
        spinnerId,
        size: 56,
        thickness: 5,
        speed: 1.2,
        prefix: 'app',
      };
      const out = generateOutput(cfg);

      assert.ok(out.css.includes('@keyframes app-'), `${spinnerId} missing @keyframes`);
      assert.ok(
        out.css.includes('@media (prefers-reduced-motion: reduce)'),
        `${spinnerId} missing reduced-motion query`,
      );
      assert.ok(out.html.includes('role="status"'), `${spinnerId} missing role="status"`);
      assert.ok(out.html.includes('aria-live="polite"'), `${spinnerId} missing aria-live="polite"`);
      assert.ok(out.html.includes('class="app-sr-only"'), `${spinnerId} missing sr-only label`);
      assert.ok(out.tailwindCss.includes('@utility app-spinner-'), `${spinnerId} missing @utility`);
      assert.ok(out.tsx.includes('export function LoadingSpinner'), `${spinnerId} missing TSX component`);
      assert.ok(out.combined.includes('<!doctype html>'), `${spinnerId} missing doctype`);
      assert.ok(out.cssSize.utf8Bytes > 0 && out.cssSize.gzipBytes > 0);
      assert.ok(out.htmlSize.utf8Bytes > 0 && out.htmlSize.gzipBytes > 0);
      assert.ok(out.combinedSize.utf8Bytes > out.cssSize.utf8Bytes);
    }
  });

  it('generates valid shimmer CSS, HTML, and Tailwind v4 output for all 6 skeleton screens', () => {
    assert.equal(SKELETON_IDS.length, 6);

    for (const skeletonId of SKELETON_IDS) {
      const cfg = {
        ...createDefaultConfig('Loading view…'),
        mode: 'skeleton' as const,
        skeletonId,
        backdrop: 'dark' as const,
        trackColor: '#1e293b',
        highlightColor: '#334155',
        prefix: 'sk',
      };
      const out = generateOutput(cfg);

      assert.ok(out.css.includes('@keyframes sk-shimmer'), `${skeletonId} missing shimmer keyframes`);
      assert.ok(
        out.css.includes('@media (prefers-reduced-motion: reduce)'),
        `${skeletonId} missing reduced-motion query`,
      );
      assert.ok(out.css.includes('#0f172a'), `${skeletonId} missing dark backdrop card color`);
      assert.ok(out.css.includes('#1e293b'), `${skeletonId} missing track color`);
      assert.ok(out.css.includes('#334155'), `${skeletonId} missing shimmer highlight color`);
      assert.ok(out.html.includes('role="status"'), `${skeletonId} missing role="status"`);
      assert.ok(out.tailwindCss.includes('@utility sk-skeleton-'), `${skeletonId} missing @utility`);
      assert.ok(out.tsx.includes('export function SkeletonLoader'), `${skeletonId} missing TSX component`);
    }
  });

  it('omits @media (prefers-reduced-motion: reduce) when disabled', () => {
    const cfg = { ...createDefaultConfig('Loading…'), respectReducedMotion: false };
    const out = generateOutput(cfg);
    assert.equal(out.css.includes('prefers-reduced-motion'), false);
  });

  it('switches primary css export to Tailwind v4 @utility when dialect is tailwind-v4', () => {
    const cfg = { ...createDefaultConfig('Loading…'), cssDialect: 'tailwind-v4' as const };
    const out = generateOutput(cfg);
    assert.ok(out.css.startsWith('/* Tailwind v4 @utility export'));
    assert.ok(out.css.includes('@utility ui-spinner-classic-ring'));
    assert.equal(out.css, generateTailwindUtilityCss(cfg));
  });

  it('escapes XSS payloads in ARIA status labels for HTML, combined, and TSX outputs', () => {
    const payload = '<script>alert("xss")</script> & \'test\'';
    const cfg = { ...createDefaultConfig(payload) };
    const out = generateOutput(cfg);

    assert.equal(out.html.includes('<script>'), false);
    assert.equal(out.combined.includes('<script>'), false);
    assert.ok(out.html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;'));
    assert.ok(out.combined.includes('<title>&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));

    const tsx = generateReactTsx(cfg);
    assert.equal(tsx.includes('<script>'), false);
    assert.ok(tsx.includes('\\u003cscript\\u003e'));
    assert.equal(escapeHtml('a<b>c'), 'a&lt;b&gt;c');
    assert.equal(escapeJsxString('say "hi" <x>'), 'say \\"hi\\" \\u003cx\\u003e');
  });

  it('validates prefixes, hex colors, and numeric bounds accurately', () => {
    assert.equal(isValidPrefix('ui'), true);
    assert.equal(isValidPrefix('my_loader-2'), true);
    assert.equal(isValidPrefix('2bad'), false);
    assert.equal(isValidPrefix('BadCap'), false);
    assert.equal(isValidPrefix('a'.repeat(25)), false);
    assert.equal(sanitizePrefix('123!!'), 'ui');
    assert.equal(sanitizePrefix('My-Prefix!'), 'my-prefix');

    assert.equal(isValidHexColor('#fff'), true);
    assert.equal(isValidHexColor('#2563EB'), true);
    assert.equal(isValidHexColor('#12345'), false);
    assert.equal(isValidHexColor('blue'), false);
    assert.equal(normalizeHex6('#0af', '#000000'), '#00aaff');

    const bad = {
      ...createDefaultConfig(''),
      prefix: 'BAD',
      primaryColor: 'not-a-hex',
      trackColor: '#12',
      highlightColor: '#zz9900',
      size: 4,
      thickness: 99,
      speed: 0.1,
      radius: -5,
    };
    const errors = validateConfig(bad);
    assert.equal(errors.prefix, 'prefix');
    assert.equal(errors.primaryColor, 'primaryColor');
    assert.equal(errors.trackColor, 'trackColor');
    assert.equal(errors.highlightColor, 'highlightColor');
    assert.equal(errors.size, 'size');
    assert.equal(errors.thickness, 'thickness');
    assert.equal(errors.speed, 'speed');
    assert.equal(errors.radius, 'radius');
    assert.equal(errors.ariaLabel, 'ariaLabel');

    assert.equal(clampNumber(999, BOUNDS.size.min, BOUNDS.size.max), BOUNDS.size.max);
    assert.equal(clampNumber(-10, BOUNDS.radius.min, BOUNDS.radius.max), BOUNDS.radius.min);
  });

  it('produces deterministic byte and gzip size estimates', () => {
    const sample = 'Loading… '.repeat(12);
    const bytes = countUtf8Bytes(sample);
    const gz = estimateGzipBytes(sample);
    assert.ok(bytes > sample.length, 'multi-byte ellipsis should increase UTF-8 byte count');
    assert.ok(gz >= 20 && gz < bytes + 18);
    assert.equal(estimateGzipBytes(sample), gz);
  });

  it('evaluates easing functions cleanly at endpoints and midpoints', () => {
    for (const easing of ['linear', 'ease', 'ease-in-out', 'cubic-smooth'] as const) {
      assert.equal(evaluateEasing(easing, 0), 0);
      assert.equal(evaluateEasing(easing, 1), 1);
      const mid = evaluateEasing(easing, 0.5);
      assert.ok(mid > 0 && mid < 1, `${easing} midpoint out of range: ${mid}`);
    }
    assert.equal(evaluateEasing('linear', 0.35), 0.35);
  });

  it('keeps 1:1 ui key parity and non-empty strings across en.json and vi.json', () => {
    const en = JSON.parse(
      readFileSync(new URL('../src/apps/css-spinner-skeleton-builder/locales/en.json', import.meta.url), 'utf8'),
    );
    const vi = JSON.parse(
      readFileSync(new URL('../src/apps/css-spinner-skeleton-builder/locales/vi.json', import.meta.url), 'utf8'),
    );

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(viKeys, enKeys);

    for (const [localeName, obj] of [
      ['en', en],
      ['vi', vi],
    ] as const) {
      assert.equal(obj.steps.length, 3, `${localeName} must have 3 steps`);
      assert.equal(obj.faqs.length, 3, `${localeName} must have 3 faqs`);
      for (const [k, v] of Object.entries(obj.ui)) {
        assert.equal(typeof v, 'string', `${localeName}.ui.${k} must be string`);
        assert.ok((v as string).trim().length > 0, `${localeName}.ui.${k} must not be empty`);
      }
      const raw = JSON.stringify(obj);
      assert.equal(raw.toLowerCase().includes('noindex'), false, `${localeName} contains noindex`);
      assert.equal(raw.includes('TODO'), false, `${localeName} contains TODO`);
    }
  });
});
