import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyOutline,
  applyUnsharpMask,
  buildSizeFilename,
  buildStoredZip,
  buildZipFilename,
  computePlacementRect,
  computeStepHalvingSizes,
  crc32,
  DEFAULT_PROCESSING_OPTIONS,
  evaluateByteLimit,
  findOpaqueBounds,
  getPlatformPack,
  hexToRgb,
  isValidHexColor,
  MAX_FILE_BYTES,
  normalizeHexColor,
  PLATFORM_PACKS,
  processEmoteForSize,
  removeEdgeBackground,
  resizeRgba,
  sanitizeEmoteName,
  stripFileExtension,
  trimTransparentBorders,
  validateEmoteFileMeta,
  type RgbaImage,
} from '../src/apps/twitch-emote-badge-resizer/emote.ts';

function makeImage(
  width: number,
  height: number,
  rgba: readonly [number, number, number, number] = [0, 0, 0, 0],
): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = rgba[0];
    data[i * 4 + 1] = rgba[1];
    data[i * 4 + 2] = rgba[2];
    data[i * 4 + 3] = rgba[3];
  }
  return { width, height, data };
}

function setPixel(
  img: RgbaImage,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a: number,
): void {
  const idx = (y * img.width + x) * 4;
  img.data[idx] = r;
  img.data[idx + 1] = g;
  img.data[idx + 2] = b;
  img.data[idx + 3] = a;
}

function getPixel(img: RgbaImage, x: number, y: number): [number, number, number, number] {
  const idx = (y * img.width + x) * 4;
  return [img.data[idx], img.data[idx + 1], img.data[idx + 2], img.data[idx + 3]];
}

describe('platform size packs', () => {
  it('defines all six required streaming and chat platform packs', () => {
    assert.equal(PLATFORM_PACKS.length, 6);
    assert.deepEqual(getPlatformPack('twitch-emote').sizes, [112, 56, 28]);
    assert.equal(getPlatformPack('twitch-emote').maxBytes, 1_048_576);

    assert.deepEqual(getPlatformPack('twitch-badge').sizes, [72, 36, 18]);
    assert.equal(getPlatformPack('twitch-badge').maxBytes, 25_600);

    assert.deepEqual(getPlatformPack('discord-emote').sizes, [128]);
    assert.equal(getPlatformPack('discord-emote').maxBytes, 262_144);

    assert.deepEqual(getPlatformPack('discord-sticker').sizes, [320]);
    assert.equal(getPlatformPack('discord-sticker').maxBytes, 524_288);

    assert.deepEqual(getPlatformPack('youtube-emote').sizes, [48, 24]);
    assert.equal(getPlatformPack('youtube-emote').maxBytes, 1_048_576);

    assert.deepEqual(getPlatformPack('slack-kick-emoji').sizes, [128]);
    assert.equal(getPlatformPack('slack-kick-emoji').maxBytes, 131_072);
  });
});

describe('worked example verification (512×512 with 400×360 visible box at 56,40)', () => {
  it('matches exact pixel placements for 112, 56, and 28 px at 5% contain padding', () => {
    const img = makeImage(512, 512, [0, 0, 0, 0]);
    // Paint opaque 400x360 box starting at (56, 40)
    for (let y = 40; y < 400; y++) {
      for (let x = 56; x < 456; x++) {
        setPixel(img, x, y, 255, 193, 7, 255);
      }
    }

    const trimmed = trimTransparentBorders(img);
    assert.equal(trimmed.trimmed, true);
    assert.deepEqual(trimmed.bounds, { x: 56, y: 40, width: 400, height: 360 });

    const r112 = computePlacementRect(400, 360, 112, 'contain', 5);
    assert.deepEqual(r112, { sx: 0, sy: 0, sw: 400, sh: 360, dx: 6, dy: 11, dw: 100, dh: 90 });

    const r56 = computePlacementRect(400, 360, 56, 'contain', 5);
    assert.deepEqual(r56, { sx: 0, sy: 0, sw: 400, sh: 360, dx: 3, dy: 6, dw: 50, dh: 45 });

    const r28 = computePlacementRect(400, 360, 28, 'contain', 5);
    assert.deepEqual(r28, { sx: 0, sy: 0, sw: 400, sh: 360, dx: 1, dy: 3, dw: 26, dh: 23 });

    assert.equal(buildSizeFilename('hype_star', 112), 'hype_star_112x112.png');
    assert.equal(buildSizeFilename('hype_star', 56), 'hype_star_56x56.png');
    assert.equal(buildSizeFilename('hype_star', 28), 'hype_star_28x28.png');
    assert.equal(buildZipFilename('hype_star', 'twitch-emote'), 'hype_star_twitch-emote.zip');
  });
});

describe('validation, sanitization, and color helpers', () => {
  it('validates uploaded image metadata and bounds', () => {
    assert.deepEqual(validateEmoteFileMeta('cat.png', 'image/png', 1024), { ok: true });
    assert.deepEqual(validateEmoteFileMeta('dog.WEBP', '', 2048), { ok: true });
    assert.deepEqual(validateEmoteFileMeta('empty.png', 'image/png', 0), {
      ok: false,
      error: 'empty',
    });
    assert.deepEqual(validateEmoteFileMeta('huge.png', 'image/png', MAX_FILE_BYTES + 1), {
      ok: false,
      error: 'too_large',
    });
    assert.deepEqual(validateEmoteFileMeta('notes.pdf', 'application/pdf', 512), {
      ok: false,
      error: 'type',
    });
  });

  it('sanitizes emote names including Vietnamese diacritics and punctuation', () => {
    assert.equal(sanitizeEmoteName('  Hype Star!!  '), 'hype_star');
    assert.equal(sanitizeEmoteName('Đẹp-quá-trời'), 'dep_qua_troi');
    assert.equal(sanitizeEmoteName('   ???   '), 'hype_star');
    assert.equal(stripFileExtension('my.cool.emote.png'), 'my.cool.emote');
  });

  it('validates and converts hex colors', () => {
    assert.equal(isValidHexColor('#fff'), true);
    assert.equal(isValidHexColor('9146ff'), true);
    assert.equal(isValidHexColor('#12345'), false);
    assert.equal(normalizeHexColor('0fa'), '#00FFAA');
    assert.deepEqual(hexToRgb('#FF8000'), { r: 255, g: 128, b: 0 });
  });
});

describe('byte-limit evaluator', () => {
  it('classifies pass, warn (>=85%), and fail (>100%) correctly', () => {
    const pass = evaluateByteLimit(10_000, 25_600);
    assert.equal(pass.status, 'pass');
    assert.equal(pass.remainingBytes, 15_600);

    const warn = evaluateByteLimit(Math.ceil(25_600 * 0.85), 25_600);
    assert.equal(warn.status, 'warn');

    const fail = evaluateByteLimit(25_601, 25_600);
    assert.equal(fail.status, 'fail');
    assert.equal(fail.remainingBytes, -1);
  });
});

describe('pure pixel processing pipeline', () => {
  it('handles blank and full-frame images in trimTransparentBorders', () => {
    const blank = makeImage(16, 16, [0, 0, 0, 0]);
    assert.equal(findOpaqueBounds(blank), null);
    assert.equal(trimTransparentBorders(blank).trimmed, false);

    const full = makeImage(16, 16, [255, 0, 0, 255]);
    assert.equal(trimTransparentBorders(full).trimmed, false);
    assert.deepEqual(trimTransparentBorders(full).bounds, { x: 0, y: 0, width: 16, height: 16 });
  });

  it('removes edge-connected background color while preserving enclosed interior pixels', () => {
    // 7x7 white background, 5x5 black ring, 1x1 white center pixel at (3,3)
    const img = makeImage(7, 7, [255, 255, 255, 255]);
    for (let y = 1; y <= 5; y++) {
      for (let x = 1; x <= 5; x++) {
        if (x === 3 && y === 3) continue; // Keep interior white dot
        setPixel(img, x, y, 20, 20, 20, 255);
      }
    }

    const cleared = removeEdgeBackground(img, 10);
    assert.equal(getPixel(cleared, 0, 0)[3], 0); // outer corner cleared
    assert.equal(getPixel(cleared, 6, 6)[3], 0); // bottom-right corner cleared
    assert.equal(getPixel(cleared, 1, 1)[3], 255); // ring preserved
    assert.equal(getPixel(cleared, 3, 3)[3], 255); // enclosed interior white preserved!
  });

  it('computes cover crop, pad-bottom placement, and step-halving ladder', () => {
    const cover = computePlacementRect(800, 400, 100, 'cover', 0);
    assert.deepEqual(cover, { sx: 200, sy: 0, sw: 400, sh: 400, dx: 0, dy: 0, dw: 100, dh: 100 });

    const bottom = computePlacementRect(400, 200, 100, 'pad-bottom', 5);
    assert.equal(bottom.dx, 5);
    assert.equal(bottom.dw, 90);
    assert.equal(bottom.dh, 45);
    assert.equal(bottom.dy, 100 - 5 - 45); // flush against bottom padding

    const steps = computeStepHalvingSizes(512, 512, 28, 28);
    assert.deepEqual(steps, [
      { width: 256, height: 256 },
      { width: 128, height: 128 },
      { width: 64, height: 64 },
      { width: 32, height: 32 },
    ]);
  });

  it('resizes with both smooth and pixel-art modes accurately', () => {
    const checker = makeImage(4, 4, [0, 0, 0, 255]);
    setPixel(checker, 0, 0, 255, 0, 0, 255);
    setPixel(checker, 1, 0, 255, 0, 0, 255);
    setPixel(checker, 0, 1, 255, 0, 0, 255);
    setPixel(checker, 1, 1, 255, 0, 0, 255);

    const pixelOut = resizeRgba(checker, 8, 'contain', 0, 'pixel');
    assert.deepEqual(getPixel(pixelOut.image, 0, 0), [255, 0, 0, 255]);
    assert.deepEqual(getPixel(pixelOut.image, 3, 3), [255, 0, 0, 255]);
    assert.deepEqual(getPixel(pixelOut.image, 7, 7), [0, 0, 0, 255]);

    const smoothOut = resizeRgba(checker, 8, 'contain', 0, 'smooth');
    assert.equal(smoothOut.image.width, 8);
    assert.equal(smoothOut.image.height, 8);
    assert.equal(getPixel(smoothOut.image, 0, 0)[0], 255);
  });

  it('adds a circular outline around opaque pixels without altering interior color', () => {
    const dot = makeImage(11, 11, [0, 0, 0, 0]);
    setPixel(dot, 5, 5, 255, 0, 0, 255);

    const outlined = applyOutline(dot, 2, '#FFFFFF');
    assert.deepEqual(getPixel(outlined, 5, 5), [255, 0, 0, 255]); // interior intact
    const neighbor = getPixel(outlined, 5, 3);
    assert.equal(neighbor[0], 255);
    assert.equal(neighbor[1], 255);
    assert.equal(neighbor[2], 255);
    assert.ok(neighbor[3] > 200);
    assert.equal(getPixel(outlined, 0, 0)[3], 0); // far corner untouched
  });

  it('applies unsharp mask while keeping alpha channel strictly unchanged', () => {
    const img = makeImage(5, 5, [100, 100, 100, 180]);
    setPixel(img, 2, 2, 200, 200, 200, 180);

    const sharpened = applyUnsharpMask(img, 80);
    assert.ok(getPixel(sharpened, 2, 2)[0] > 200); // contrast boosted
    assert.equal(getPixel(sharpened, 2, 2)[3], 180); // alpha preserved identically
  });

  it('runs end-to-end processEmoteForSize with outline inset protection', () => {
    const src = makeImage(64, 64, [255, 100, 50, 255]);
    const res = processEmoteForSize(src, 28, {
      ...DEFAULT_PROCESSING_OPTIONS,
      paddingPct: 0,
      outlineEnabled: true,
      outlinePx: 2,
      outlineColor: '#FFFFFF',
    });
    assert.equal(res.image.width, 28);
    assert.equal(res.image.height, 28);
    assert.equal(res.placement.dx, 2); // auto-inset prevented outline clipping
    assert.equal(res.placement.dw, 24);
  });
});

describe('CRC32 and STORE ZIP writer', () => {
  it('matches IEEE 802.3 CRC-32 standard vector', () => {
    const bytes = new TextEncoder().encode('123456789');
    assert.equal(crc32(bytes), 0xcbf43926);
  });

  it('produces a structurally valid STORE ZIP archive with matching CRCs and filenames', () => {
    const f1 = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const f2 = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 9, 8]);
    const zip = buildStoredZip([
      { name: 'hype_star_112x112.png', data: f1 },
      { name: 'hype_star_28x28.png', data: f2 },
    ]);
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    const decoder = new TextDecoder();

    // First local header
    assert.equal(view.getUint32(0, true), 0x04034b50);
    assert.equal(view.getUint16(8, true), 0); // STORE method
    assert.equal(view.getUint32(14, true), crc32(f1));
    assert.equal(view.getUint32(18, true), f1.length);
    const name1Len = view.getUint16(26, true);
    assert.equal(decoder.decode(zip.subarray(30, 30 + name1Len)), 'hype_star_112x112.png');
    assert.deepEqual(zip.subarray(30 + name1Len, 30 + name1Len + f1.length), f1);

    // End of central directory at tail
    const eocdOffset = zip.byteLength - 22;
    assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
    assert.equal(view.getUint16(eocdOffset + 8, true), 2);
    assert.equal(view.getUint16(eocdOffset + 10, true), 2);

    const centralOffset = view.getUint32(eocdOffset + 16, true);
    assert.equal(view.getUint32(centralOffset, true), 0x02014b50);
  });
});
