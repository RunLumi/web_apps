import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compareAlgorithms,
  DEMO_SPRITES,
  ensureUniqueSpriteKeys,
  generateCss,
  generateExportCode,
  generateHtmlPreview,
  generateJsonArray,
  generateJsonHash,
  generateScss,
  hasOverlappingOuterBounds,
  keyFromFilename,
  MAX_SPRITES,
  nextPowerOfTwo,
  PACKING_ALGORITHMS,
  packSprites,
  sanitizeCssPrefix,
  sanitizeImageFilename,
  sanitizeSpriteKey,
  type PackResult,
  type SpriteInput,
} from '../src/apps/sprite-sheet-packer-generator/packer.ts';

function isPowerOfTwo(n: number): boolean {
  return n > 0 && (n & (n - 1)) === 0;
}

function assertPackInvariants(
  result: PackResult,
  expectedPadding: number,
  expectedBorder: number,
  expectedExtrude: number,
  expectPot: boolean,
): void {
  assert.equal(hasOverlappingOuterBounds(result), false, 'Sprites must never overlap');

  if (expectPot) {
    assert.equal(isPowerOfTwo(result.sheetWidth), true, `sheetWidth ${result.sheetWidth} must be POT`);
    assert.equal(isPowerOfTwo(result.sheetHeight), true, `sheetHeight ${result.sheetHeight} must be POT`);
  }

  assert.ok(result.contentWidth <= result.sheetWidth);
  assert.ok(result.contentHeight <= result.sheetHeight);
  assert.equal(result.sheetArea, result.sheetWidth * result.sheetHeight);
  assert.equal(result.wastedArea, result.sheetArea - result.spriteArea);
  assert.ok(result.efficiency > 0 && result.efficiency <= 1);

  for (const s of result.sprites) {
    assert.equal(s.extrude, expectedExtrude);
    assert.equal(s.x, s.outerX + expectedExtrude);
    assert.equal(s.y, s.outerY + expectedExtrude);
    assert.equal(s.outerWidth, s.width + expectedExtrude * 2);
    assert.equal(s.outerHeight, s.height + expectedExtrude * 2);
    assert.ok(s.outerX >= expectedBorder, `${s.key} outerX violates border`);
    assert.ok(s.outerY >= expectedBorder, `${s.key} outerY violates border`);
    assert.ok(
      s.outerX + s.outerWidth <= result.sheetWidth - expectedBorder,
      `${s.key} right edge violates border`,
    );
    assert.ok(
      s.outerY + s.outerHeight <= result.sheetHeight - expectedBorder,
      `${s.key} bottom edge violates border`,
    );
  }

  // Pairwise minimum gap between outer boxes must be >= expectedPadding
  for (let i = 0; i < result.sprites.length; i += 1) {
    const a = result.sprites[i];
    for (let j = i + 1; j < result.sprites.length; j += 1) {
      const b = result.sprites[j];
      const gapX = Math.max(b.outerX - (a.outerX + a.outerWidth), a.outerX - (b.outerX + b.outerWidth));
      const gapY = Math.max(b.outerY - (a.outerY + a.outerHeight), a.outerY - (b.outerY + b.outerHeight));
      assert.ok(
        gapX >= expectedPadding || gapY >= expectedPadding,
        `Padding violated between ${a.key} and ${b.key}: gapX=${gapX}, gapY=${gapY}, need=${expectedPadding}`,
      );
    }
  }
}

test('nextPowerOfTwo computes smallest power of two >= n', () => {
  assert.equal(nextPowerOfTwo(0), 1);
  assert.equal(nextPowerOfTwo(1), 1);
  assert.equal(nextPowerOfTwo(2), 2);
  assert.equal(nextPowerOfTwo(3), 4);
  assert.equal(nextPowerOfTwo(64), 64);
  assert.equal(nextPowerOfTwo(65), 128);
  assert.equal(nextPowerOfTwo(126), 128);
  assert.equal(nextPowerOfTwo(129), 256);
  assert.equal(nextPowerOfTwo(513), 1024);
  assert.equal(nextPowerOfTwo(2048), 2048);
});

test('worked example numbers match exact packer output', () => {
  const guil = packSprites(DEMO_SPRITES, {
    algorithm: 'guillotine',
    padding: 2,
    border: 2,
    extrude: 1,
    powerOfTwo: true,
  });
  assert.equal(guil.ok, true);
  assert.equal(guil.value.spriteArea, 10716);
  assert.equal(guil.value.sheetWidth, 128);
  assert.equal(guil.value.sheetHeight, 128);
  assert.equal(guil.value.sheetArea, 16384);
  assert.equal(guil.value.wastedArea, 5668);
  assert.equal((guil.value.efficiency * 100).toFixed(1), '65.4');
  assertPackInvariants(guil.value, 2, 2, 1, true);

  const shelf = packSprites(DEMO_SPRITES, {
    algorithm: 'shelf',
    padding: 2,
    border: 2,
    extrude: 1,
    powerOfTwo: true,
  });
  assert.equal(shelf.ok, true);
  assert.equal(shelf.value.sheetWidth, 128);
  assert.equal(shelf.value.sheetHeight, 256);
  assert.equal((shelf.value.efficiency * 100).toFixed(1), '32.7');
  assertPackInvariants(shelf.value, 2, 2, 1, true);

  const grid = packSprites(DEMO_SPRITES, {
    algorithm: 'grid',
    padding: 2,
    border: 2,
    extrude: 1,
    powerOfTwo: true,
  });
  assert.equal(grid.ok, true);
  assert.equal(grid.value.sheetWidth, 256);
  assert.equal(grid.value.sheetHeight, 256);
  assert.equal((grid.value.efficiency * 100).toFixed(1), '16.4');
  assertPackInvariants(grid.value, 2, 2, 1, true);
});

test('all algorithms satisfy zero-overlap, padding, border, and extrude invariants', () => {
  const mixedSprites: SpriteInput[] = Array.from({ length: 30 }, (_, i) => ({
    id: `s-${i}`,
    key: `icon_${i}`,
    width: 10 + ((i * 17) % 54),
    height: 8 + ((i * 23) % 48),
  }));

  const configs = [
    { padding: 0, border: 0, extrude: 0, powerOfTwo: false },
    { padding: 4, border: 6, extrude: 1, powerOfTwo: false },
    { padding: 8, border: 4, extrude: 2, powerOfTwo: true },
  ];

  for (const alg of PACKING_ALGORITHMS) {
    for (const cfg of configs) {
      const outcome = packSprites(mixedSprites, { algorithm: alg, ...cfg });
      assert.equal(outcome.ok, true, `${alg} failed for ${JSON.stringify(cfg)}`);
      assert.equal(outcome.value.sprites.length, mixedSprites.length);
      assertPackInvariants(outcome.value, cfg.padding, cfg.border, cfg.extrude, cfg.powerOfTwo);
    }
  }
});

test('single sprite boundary packs tightly with zero negative coords', () => {
  const single: SpriteInput[] = [{ id: 'only', key: 'hero', width: 32, height: 16 }];
  const outcome = packSprites(single, {
    algorithm: 'guillotine',
    padding: 4,
    border: 2,
    extrude: 1,
    powerOfTwo: false,
  });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.value.sheetWidth, 32 + 2 + 4);
  assert.equal(outcome.value.sheetHeight, 16 + 2 + 4);
  assert.equal(outcome.value.sprites[0].x, 3);
  assert.equal(outcome.value.sprites[0].y, 3);
  assertPackInvariants(outcome.value, 4, 2, 1, false);
});

test('compareAlgorithms returns results for all three algorithms', () => {
  const results = compareAlgorithms(DEMO_SPRITES, {
    padding: 2,
    border: 2,
    extrude: 0,
    powerOfTwo: false,
  });
  assert.equal(results.length, 3);
  assert.deepEqual(
    results.map((r) => r.algorithm),
    ['guillotine', 'shelf', 'grid'],
  );
  for (const entry of results) {
    assert.equal(entry.outcome.ok, true);
    assertPackInvariants(entry.outcome.value, 2, 2, 0, false);
  }
});

test('key sanitization, filename extraction, and duplicate disambiguation', () => {
  assert.equal(sanitizeSpriteKey('  Golden Coin!.png '), 'golden-coin-png');
  assert.equal(sanitizeSpriteKey('123-badge'), 's-123-badge');
  assert.equal(sanitizeSpriteKey('Đồng Xu Vàng'), 'dong-xu-vang');
  assert.equal(sanitizeSpriteKey('!!!'), 'sprite');
  assert.equal(keyFromFilename('Knight_Shield.final.png'), 'knight_shield-final');
  assert.equal(sanitizeCssPrefix('99 UI!!'), 'ui');
  assert.equal(sanitizeImageFilename('hero atlas'), 'hero-atlas.png');
  assert.equal(sanitizeImageFilename('  '), 'sprites.png');

  const unique = ensureUniqueSpriteKeys([
    { id: '1', key: 'coin', width: 16, height: 16 },
    { id: '2', key: 'coin-2', width: 16, height: 16 },
    { id: '3', key: 'Coin!', width: 16, height: 16 },
    { id: '4', key: 'coin', width: 16, height: 16 },
  ]);
  assert.deepEqual(
    unique.map((u) => u.sanitizedKey),
    ['coin', 'coin-2', 'coin-3', 'coin-4'],
  );
});

test('CSS, SCSS, JSON Hash, JSON Array, and HTML generators output valid code', () => {
  const sprites: SpriteInput[] = [
    { id: 'a', key: 'Coin Icon!', width: 24, height: 24 },
    { id: 'b', key: 'Heart', width: 20, height: 18 },
  ];
  const outcome = packSprites(sprites, {
    algorithm: 'shelf',
    padding: 0,
    border: 0,
    extrude: 0,
    powerOfTwo: false,
  });
  assert.equal(outcome.ok, true);
  const res = outcome.value;

  const css = generateCss(res, { imageName: 'ui-atlas', classPrefix: 'ico' });
  assert.match(css, /\.ico \{/);
  assert.match(css, /url\("ui-atlas\.png"\)/);
  assert.match(css, /\.ico-coin-icon \{/);
  assert.match(css, /\.ico-heart \{/);
  assert.match(css, /background-position: 0 0;/);

  const scss = generateScss(res, { imageName: 'ui-atlas.png', classPrefix: 'ico' });
  assert.match(scss, /\$ico-map:/);
  assert.match(scss, /@mixin ico\(\$name\)/);
  assert.match(scss, /"coin-icon":/);

  const jsonHashRaw = generateJsonHash(res, { imageName: 'ui-atlas.png' });
  const jsonHash = JSON.parse(jsonHashRaw);
  assert.equal(jsonHash.meta.image, 'ui-atlas.png');
  assert.equal(jsonHash.meta.size.w, res.sheetWidth);
  assert.equal(jsonHash.meta.size.h, res.sheetHeight);
  assert.equal(jsonHash.frames['coin-icon'].frame.w, 24);
  assert.equal(jsonHash.frames.heart.rotated, false);

  const jsonArrRaw = generateJsonArray(res, { imageName: 'ui-atlas.png' });
  const jsonArr = JSON.parse(jsonArrRaw);
  assert.equal(Array.isArray(jsonArr.frames), true);
  assert.equal(jsonArr.frames.length, 2);
  assert.equal(jsonArr.frames[0].filename, 'coin-icon');

  const html = generateHtmlPreview(res, { imageName: 'ui-atlas.png', classPrefix: 'ico' });
  assert.match(html, /class="ico ico-coin-icon"/);

  const bundle = generateExportCode('json-hash', res, { imageName: 'ui-atlas.png', classPrefix: 'ico' });
  assert.equal(bundle.extension, 'json');
  assert.equal(bundle.mimeType, 'application/json');
});

test('error paths reject empty, invalid, oversized, and overflowing inputs', () => {
  const emptyRes = packSprites([], {
    algorithm: 'guillotine',
    padding: 0,
    border: 0,
    extrude: 0,
    powerOfTwo: false,
  });
  assert.deepEqual(emptyRes, { ok: false, error: 'empty' });

  const badOpt = packSprites(DEMO_SPRITES, {
    algorithm: 'guillotine',
    padding: -1,
    border: 0,
    extrude: 0,
    powerOfTwo: false,
  });
  assert.deepEqual(badOpt, { ok: false, error: 'invalid_options' });

  const badDim = packSprites([{ id: '1', key: 'x', width: 0, height: 10 }], {
    algorithm: 'shelf',
    padding: 0,
    border: 0,
    extrude: 0,
    powerOfTwo: false,
  });
  assert.deepEqual(badDim, { ok: false, error: 'invalid_dimensions' });

  const tooMany = packSprites(
    Array.from({ length: MAX_SPRITES + 1 }, (_, i) => ({
      id: `${i}`,
      key: `s${i}`,
      width: 8,
      height: 8,
    })),
    { algorithm: 'grid', padding: 0, border: 0, extrude: 0, powerOfTwo: false },
  );
  assert.deepEqual(tooMany, { ok: false, error: 'too_many_sprites' });

  const overflow = packSprites(
    Array.from({ length: 12 }, (_, i) => ({
      id: `${i}`,
      key: `huge${i}`,
      width: 2048,
      height: 2048,
    })),
    { algorithm: 'guillotine', padding: 2, border: 2, extrude: 1, powerOfTwo: true },
  );
  assert.deepEqual(overflow, { ok: false, error: 'sheet_overflow' });
});
