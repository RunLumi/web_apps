import { describe, it } from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {
  DEFAULT_COLOR_1,
  DEFAULT_COLOR_2,
  DEFAULT_SEED,
  POINTS_MAX,
  POINTS_MIN,
  buildSvgMarkup,
  formatBlobOutput,
  formatPathAttribute,
  generateBlob,
  generateBlobPath,
  generateBlobPoints,
  gradientCoords,
  isValidHex,
  mulberry32,
  normalizeHex,
  parseSeedInput,
  sanitizeBlobConfig,
} from '../src/apps/svg-blob-generator/blob.ts';

describe('svg-blob-generator', () => {
  it('produces identical paths and SVG markup for the same seed and config', () => {
    const a = generateBlob({ seed: 1337, points: 9, complexity: 55, contrast: 45, size: 500 });
    const b = generateBlob({ seed: 1337, points: 9, complexity: 55, contrast: 45, size: 500 });

    assert.equal(a.path, b.path);
    assert.deepEqual(a.points, b.points);
    assert.equal(
      buildSvgMarkup({ seed: 1337, points: 9, complexity: 55, contrast: 45, size: 500 }),
      buildSvgMarkup({ seed: 1337, points: 9, complexity: 55, contrast: 45, size: 500 }),
    );
  });

  it('produces different sequences from mulberry32 and different blob paths for different seeds', () => {
    const rngA = mulberry32(1);
    const rngB = mulberry32(2);
    assert.notEqual(rngA(), rngB());

    const pathA = generateBlobPath({ seed: 42 });
    const pathB = generateBlobPath({ seed: 43 });
    assert.notEqual(pathA, pathB);
  });

  it('generates a valid closed M ... C ... Z cubic Bezier path with exact segment count', () => {
    const result = generateBlob({ points: 10, seed: 99, complexity: 60 });
    assert.match(result.path, /^M -?\d+(?:\.\d+)? -?\d+(?:\.\d+)?(?: C -?\d+(?:\.\d+)? -?\d+(?:\.\d+)?, -?\d+(?:\.\d+)? -?\d+(?:\.\d+)?, -?\d+(?:\.\d+)? -?\d+(?:\.\d+)?)+ Z$/);

    const segments = result.path.match(/\bC\s/g) ?? [];
    assert.equal(segments.length, 10);
    assert.ok(result.path.endsWith(' Z'));
  });

  it('clamps point counts to [4, 16] and rounds fractional values', () => {
    assert.equal(sanitizeBlobConfig({ points: 1 }).points, POINTS_MIN);
    assert.equal(sanitizeBlobConfig({ points: 0 }).points, POINTS_MIN);
    assert.equal(sanitizeBlobConfig({ points: 50 }).points, POINTS_MAX);
    assert.equal(sanitizeBlobConfig({ points: 7.6 }).points, 8);

    const lowPoints = generateBlobPoints({
      points: 2,
      complexity: 40,
      contrast: 50,
      size: 400,
      seed: 10,
    });
    const highPoints = generateBlobPoints({
      points: 30,
      complexity: 40,
      contrast: 50,
      size: 400,
      seed: 10,
    });
    assert.equal(lowPoints.length, 4);
    assert.equal(highPoints.length, 16);
  });

  it('clamps complexity, contrast, size, angle, stroke width, and seed bounds', () => {
    const sanitized = sanitizeBlobConfig({
      complexity: 250,
      contrast: -5,
      size: 1200,
      gradientAngle: -20,
      strokeWidth: 100,
      seed: Number.NaN,
      color1: 'not-a-color',
      color2: '#ABC',
    });

    assert.equal(sanitized.complexity, 100);
    assert.equal(sanitized.contrast, 10);
    assert.equal(sanitized.size, 800);
    assert.equal(sanitized.gradientAngle, 0);
    assert.equal(sanitized.strokeWidth, 24);
    assert.equal(sanitized.seed, DEFAULT_SEED);
    assert.equal(sanitized.color1, DEFAULT_COLOR_1);
    assert.equal(sanitized.color2, '#aabbcc');
  });

  it('produces constant radius circle approximation when complexity is 0', () => {
    const pts = generateBlobPoints({
      points: 8,
      complexity: 0,
      contrast: 20,
      size: 400,
      seed: 7,
    });
    for (const p of pts) {
      const dist = Math.hypot(p.x - 200, p.y - 200);
      assert.ok(Math.abs(dist - 160) < 0.05, `expected radius ~160, got ${dist}`);
    }
  });

  it('builds valid standalone SVG markup for solid, linear-gradient, and outline modes without title or dir', () => {
    const solid = buildSvgMarkup({ fillMode: 'solid', color1: '#112233', size: 300, seed: 5 });
    assert.match(solid, /^<svg viewBox="0 0 300 300" xmlns="http:\/\/www\.w3\.org\/2000\/svg">/);
    assert.match(solid, /<path d="M .+ Z" fill="#112233" \/>/);
    assert.ok(!solid.includes('<defs>'));
    assert.ok(!solid.includes('<title'));
    assert.ok(!solid.includes('dir='));
    assert.ok(solid.endsWith('</svg>'));

    const gradient = buildSvgMarkup({
      fillMode: 'linear-gradient',
      color1: DEFAULT_COLOR_1,
      color2: DEFAULT_COLOR_2,
      gradientAngle: 90,
      seed: 12,
    });
    assert.match(gradient, /<linearGradient id="blob-grad-12" x1="0%" y1="50%" x2="100%" y2="50%">/);
    assert.match(gradient, /<stop offset="0%" stop-color="#6366f1" \/>/);
    assert.match(gradient, /<stop offset="100%" stop-color="#ec4899" \/>/);
    assert.match(gradient, /<path d="M .+ Z" fill="url\(#blob-grad-12\)" \/>/);
    assert.ok(!gradient.includes('<title'));
    assert.ok(!gradient.includes('dir='));

    const outline = buildSvgMarkup({
      fillMode: 'outline',
      color1: '#0f172a',
      strokeWidth: 8,
      seed: 18,
    });
    assert.match(
      outline,
      /<path d="M .+ Z" fill="none" stroke="#0f172a" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" \/>/,
    );
    assert.ok(!outline.includes('<defs>'));
    assert.ok(!outline.includes('<title'));
    assert.ok(!outline.includes('dir='));
  });

  it('supports path-only output format', () => {
    const pathOnly = formatBlobOutput({ seed: 42 }, 'path');
    const rawPath = generateBlobPath({ seed: 42 });

    assert.equal(pathOnly, formatPathAttribute(rawPath));
    assert.ok(pathOnly.startsWith('d="M '));
    assert.ok(pathOnly.endsWith(' Z"'));
    assert.ok(!pathOnly.includes('<svg'));
  });

  it('validates and normalizes hex colors and seed input', () => {
    assert.equal(isValidHex('#fff'), true);
    assert.equal(isValidHex('#6366F1'), true);
    assert.equal(isValidHex(' #0aB '), true);
    assert.equal(isValidHex('#12'), false);
    assert.equal(isValidHex('#12345g'), false);
    assert.equal(isValidHex('6366f1'), false);

    assert.equal(normalizeHex('#f0A'), '#ff00aa');
    assert.equal(normalizeHex('invalid', '#123456'), '#123456');

    assert.deepEqual(parseSeedInput('42'), { ok: true, value: 42 });
    assert.deepEqual(parseSeedInput('0'), { ok: true, value: 0 });
    assert.deepEqual(parseSeedInput('999999'), { ok: true, value: 999999 });
    assert.deepEqual(parseSeedInput('-1'), { ok: false });
    assert.deepEqual(parseSeedInput('12.5'), { ok: false });
    assert.deepEqual(parseSeedInput('1000000'), { ok: false });
    assert.deepEqual(parseSeedInput('abc'), { ok: false });
    assert.deepEqual(parseSeedInput(''), { ok: false });
  });

  it('computes CSS-aligned SVG linearGradient coordinates', () => {
    assert.deepEqual(gradientCoords(0), { x1: 50, y1: 100, x2: 50, y2: 0 });
    assert.deepEqual(gradientCoords(90), { x1: 0, y1: 50, x2: 100, y2: 50 });
    assert.deepEqual(gradientCoords(135), { x1: 14.6, y1: 14.6, x2: 85.4, y2: 85.4 });
    assert.deepEqual(gradientCoords(180), { x1: 50, y1: 0, x2: 50, y2: 100 });
  });

  it('matches the documented worked example for default seed 42', () => {
    const result = generateBlob();
    assert.equal(result.viewBox, '0 0 400 400');
    assert.equal(result.points.length, 8);
    assert.ok(result.path.startsWith('M 199.43 52.77 '));
    assert.ok(result.path.endsWith(' Z'));
    assert.equal((result.path.match(/\bC\s/g) ?? []).length, 8);
    assert.deepEqual(result.gradient, { x1: 14.6, y1: 14.6, x2: 85.4, y2: 85.4 });

    const radii = result.points.map((p) => Number(Math.hypot(p.x - 200, p.y - 200).toFixed(1)));
    assert.equal(Math.min(...radii), 133.6);
    assert.equal(Math.max(...radii), 155.7);
    assert.ok(radii.every((r) => r >= 128 && r <= 160));
  });
});

it('every locale pack keeps title at 60 and description at 155 characters or fewer', () => {
  const dir = new URL('../src/apps/svg-blob-generator/locales/', import.meta.url);
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const pack = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(pack.title.length <= 60, `${file} title is ${pack.title.length} characters`);
    assert.ok(
      pack.description.length <= 155,
      `${file} description is ${pack.description.length} characters`,
    );
  }
});

describe('svg-blob-generator full-width input', () => {
  it('reads seed digits typed in full width by a CJK input method', () => {
    assert.deepEqual(parseSeedInput('４２'), { ok: true, value: 42 });
    assert.deepEqual(parseSeedInput('\u3000９９９９９９ '), { ok: true, value: 999999 });
    assert.deepEqual(parseSeedInput('１０００００００'), { ok: false });
    assert.deepEqual(parseSeedInput('－１'), { ok: false });
    assert.deepEqual(parseSeedInput('４．５'), { ok: false });
    assert.deepEqual(parseSeedInput('4²'), { ok: false });
  });

  it('reads full-width hex colors and writes ASCII into the SVG', () => {
    assert.equal(isValidHex('＃ＦＦ００ａａ'), true);
    assert.equal(normalizeHex('＃ｆ０Ａ'), '#ff00aa');
    assert.equal(isValidHex('＃ｇｇｇ'), false);
    assert.match(buildSvgMarkup({ fillMode: 'solid', color1: '＃１１２２３３' }), /fill="#112233"/);
  });
});

describe('svg-blob-generator control names and errors', () => {
  const app = readFileSync(new URL('../src/apps/svg-blob-generator/App.tsx', import.meta.url), 'utf8');

  it('names the fill style and output format button groups', () => {
    assert.match(app, /role="group" aria-label=\{ui\.fillGroup\}/);
    assert.match(app, /role="group" aria-label=\{ui\.outputGroup\}/);
  });

  it('ties each error message to its input', () => {
    for (const field of ['seed', 'color1', 'color2']) {
      const valid = field === 'seed' ? 'seedCheck\\.ok' : `${field}Valid`;
      assert.match(app, new RegExp(`aria-describedby=\\{${valid} \\? undefined : ${field}ErrorId\\}`));
      assert.match(app, new RegExp(`<p id=\\{${field}ErrorId\\} role="alert">`));
    }
  });
});
