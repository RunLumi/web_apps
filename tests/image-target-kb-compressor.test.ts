import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BYTES_PER_KB,
  MAX_INPUT_BYTES,
  MAX_INPUT_PIXELS,
  MAX_TARGET_KB,
  MIN_TARGET_KB,
  bytesToKb,
  computeSavingsFraction,
  computeScaledDimensions,
  formatOutputFilename,
  isValidMatteColor,
  kbToBytes,
  solveTargetFileSize,
  validateImageDimensions,
  validateImageFile,
  validateTargetKb,
} from '../src/apps/image-target-kb-compressor/targetSize.ts';

/** Deterministic mock image encoder: bytes scale linearly with pixel area and quadratically with quality. */
function makeMockEncoder(basePerPixel = 0.04, qualityWeight = 0.25) {
  return async ({ width, height, quality }: { width: number; height: number; quality: number }) => ({
    bytes: Math.round(width * height * (basePerPixel + qualityWeight * quality * quality)),
    data: { width, height, quality },
  });
}

describe('targetSize helpers', () => {
  it('converts KB and bytes using binary 1024-byte KB', () => {
    assert.equal(BYTES_PER_KB, 1024);
    assert.equal(kbToBytes(50), 51_200);
    assert.equal(kbToBytes(200), 204_800);
    assert.equal(kbToBytes(1024), 1_048_576);
    assert.equal(bytesToKb(51_200), 50);
    assert.equal(bytesToKb(1_048_576), 1024);
  });

  it('validates custom target KB bounds strictly', () => {
    assert.deepEqual(validateTargetKb('50'), { ok: true, value: 50 });
    assert.deepEqual(validateTargetKb(' 1,024 '), { ok: true, value: 1024 });
    assert.deepEqual(validateTargetKb(String(MIN_TARGET_KB)), { ok: true, value: MIN_TARGET_KB });
    assert.deepEqual(validateTargetKb(String(MAX_TARGET_KB)), { ok: true, value: MAX_TARGET_KB });
    assert.deepEqual(validateTargetKb(''), { ok: false, error: 'empty' });
    assert.deepEqual(validateTargetKb('   '), { ok: false, error: 'empty' });
    assert.deepEqual(validateTargetKb('abc'), { ok: false, error: 'invalid' });
    assert.deepEqual(validateTargetKb('50.5'), { ok: false, error: 'invalid' });
    assert.deepEqual(validateTargetKb('4'), { ok: false, error: 'range' });
    assert.deepEqual(validateTargetKb('10001'), { ok: false, error: 'range' });
    assert.deepEqual(validateTargetKb('-20'), { ok: false, error: 'range' });
  });

  it('validates accepted MIME types, file size, and pixel dimensions', () => {
    assert.deepEqual(validateImageFile('image/jpeg', 500_000), { ok: true });
    assert.deepEqual(validateImageFile('image/png', 1_200_000), { ok: true });
    assert.deepEqual(validateImageFile('image/webp', 800_000), { ok: true });
    assert.deepEqual(validateImageFile('image/gif', 200_000), { ok: true });
    assert.deepEqual(validateImageFile('image/bmp', 200_000), { ok: true });
    assert.deepEqual(validateImageFile('image/svg+xml', 10_000), { ok: false, error: 'format' });
    assert.deepEqual(validateImageFile('application/pdf', 10_000), { ok: false, error: 'format' });
    assert.deepEqual(validateImageFile('image/jpeg', 0), { ok: false, error: 'size' });
    assert.deepEqual(validateImageFile('image/jpeg', MAX_INPUT_BYTES + 1), {
      ok: false,
      error: 'size',
    });

    assert.deepEqual(validateImageDimensions(1600, 1200), { ok: true });
    assert.deepEqual(validateImageDimensions(6000, 4000), { ok: true });
    assert.deepEqual(validateImageDimensions(6001, 4000), { ok: false, error: 'dimensions' });
    assert.deepEqual(validateImageDimensions(0, 100), { ok: false, error: 'dimensions' });
    assert.ok(6000 * 4000 === MAX_INPUT_PIXELS);
  });

  it('computes scaled dimensions while preserving aspect ratio', () => {
    assert.deepEqual(computeScaledDimensions(1600, 1200, 1), { width: 1600, height: 1200 });
    assert.deepEqual(computeScaledDimensions(1600, 1200, 0.85), { width: 1360, height: 1020 });
    assert.deepEqual(computeScaledDimensions(1600, 1200, 0.85 * 0.85), {
      width: 1156,
      height: 867,
    });
    assert.deepEqual(computeScaledDimensions(100, 50, 0.001), { width: 1, height: 1 });
  });

  it('validates matte fill hex colors and generates clean filenames', () => {
    assert.equal(isValidMatteColor('#ffffff'), true);
    assert.equal(isValidMatteColor('#00A8FF'), true);
    assert.equal(isValidMatteColor('#fff'), false);
    assert.equal(isValidMatteColor('white'), false);

    assert.equal(formatOutputFilename('Passport Photo 2026.PNG', 50, 'image/jpeg'), 'Passport-Photo-2026-50kb.jpg');
    assert.equal(formatOutputFilename('resume_headshot.webp', 200, 'image/webp'), 'resume_headshot-200kb.webp');
    assert.equal(formatOutputFilename('   .png', 100, 'image/jpeg'), 'image-100kb.jpg');
  });

  it('computes savings fraction cleanly including growth edge case', () => {
    assert.equal(computeSavingsFraction(1000, 250), 0.75);
    assert.equal(computeSavingsFraction(1000, 1200), -0.2);
    assert.equal(computeSavingsFraction(0, 100), 0);
  });
});

describe('solveTargetFileSize', () => {
  it('accepts maxQuality immediately when original already fits budget', async () => {
    const encoder = makeMockEncoder(0.01, 0.05);
    const result = await solveTargetFileSize(kbToBytes(200), encoder, {
      originalWidth: 800,
      originalHeight: 600,
      originalBytes: 180_000,
    });

    assert.equal(result.metTarget, true);
    assert.equal(result.width, 800);
    assert.equal(result.height, 600);
    assert.equal(result.quality, 0.98);
    assert.equal(result.resizeStep, 0);
    assert.equal(result.attempts.length, 1);
    assert.equal(result.attempts[0].status, 'bestFit');
    assert.ok(result.bytes <= kbToBytes(200));
  });

  it('binary-searches highest quality strictly <= 200 KB at native resolution (worked example)', async () => {
    const encoder = makeMockEncoder(0.04, 0.25);
    const targetBytes = kbToBytes(200);
    const result = await solveTargetFileSize(targetBytes, encoder, {
      originalWidth: 1600,
      originalHeight: 1200,
      originalBytes: 614_400,
    });

    assert.equal(result.metTarget, true);
    assert.equal(result.width, 1600);
    assert.equal(result.height, 1200);
    assert.equal(result.resizeStep, 0);
    assert.ok(result.bytes <= targetBytes);
    assert.equal(result.quality, 0.513);
    assert.equal(result.bytes, 203_121);
    assert.equal(result.attempts[result.bestAttemptIndex].status, 'bestFit');
    assert.equal(result.attempts.length, 10); // max + min + 8 binary search iterations
  });

  it('steps down dimensions when min quality exceeds 50 KB with smart resize enabled', async () => {
    const encoder = makeMockEncoder(0.04, 0.25);
    const targetBytes = kbToBytes(50);
    const result = await solveTargetFileSize(targetBytes, encoder, {
      originalWidth: 1600,
      originalHeight: 1200,
      allowResize: true,
      scaleFactor: 0.85,
      originalBytes: 614_400,
    });

    assert.equal(result.metTarget, true);
    assert.equal(result.resizeStep, 2);
    assert.equal(result.width, 1156);
    assert.equal(result.height, 867);
    assert.ok(result.bytes <= targetBytes);
    assert.equal(result.quality, 0.21);
    assert.equal(result.bytes, 51_140);
    assert.ok(result.attempts.some((a) => a.width === 1600 && a.status === 'tooLarge'));
    assert.ok(result.attempts.some((a) => a.width === 1360 && a.status === 'tooLarge'));
    assert.equal(result.attempts[result.bestAttemptIndex].status, 'bestFit');
  });

  it('reports metTarget false with smallest candidate when smart resize is disabled', async () => {
    const encoder = makeMockEncoder(0.04, 0.25);
    const targetBytes = kbToBytes(50);
    const result = await solveTargetFileSize(targetBytes, encoder, {
      originalWidth: 1600,
      originalHeight: 1200,
      allowResize: false,
      originalBytes: 614_400,
    });

    assert.equal(result.metTarget, false);
    assert.equal(result.resizeStep, 0);
    assert.equal(result.width, 1600);
    assert.equal(result.height, 1200);
    assert.equal(result.quality, 0.1);
    assert.ok(result.bytes > targetBytes);
    assert.equal(result.attempts[result.bestAttemptIndex].status, 'bestFit');
    assert.equal(result.attempts[result.bestAttemptIndex].withinTarget, false);
  });

  it('respects minimum dimension floor and never upscales tiny images', async () => {
    const encoder = makeMockEncoder(0.2, 0.5);
    const targetBytes = kbToBytes(5);
    const result = await solveTargetFileSize(targetBytes, encoder, {
      originalWidth: 200,
      originalHeight: 150,
      allowResize: true,
      minDimensionPx: 64,
      maxResizeSteps: 10,
    });

    const minHeights: number[] = result.attempts.map((a) => a.height);
    assert.ok(Math.min(...minHeights) >= 64);

    const tinyResult = await solveTargetFileSize(kbToBytes(10), encoder, {
      originalWidth: 40,
      originalHeight: 30,
      allowResize: true,
      minDimensionPx: 64,
    });
    assert.equal(tinyResult.width, 40);
    assert.equal(tinyResult.height, 30);
  });

  it('handles invalid options and abort signals safely', async () => {
    const encoder = makeMockEncoder();
    await assert.rejects(() =>
      solveTargetFileSize(0, encoder, { originalWidth: 100, originalHeight: 100 }),
    );
    await assert.rejects(() =>
      solveTargetFileSize(50_000, encoder, { originalWidth: 0, originalHeight: 100 }),
    );
    await assert.rejects(() =>
      solveTargetFileSize(50_000, encoder, {
        originalWidth: 100,
        originalHeight: 100,
        minQuality: 0.9,
        maxQuality: 0.5,
      }),
    );
    await assert.rejects(() =>
      solveTargetFileSize(50_000, encoder, {
        originalWidth: 100,
        originalHeight: 100,
        scaleFactor: 1.0,
      }),
    );
    await assert.rejects(() =>
      solveTargetFileSize(50_000, encoder, {
        originalWidth: 100,
        originalHeight: 100,
        shouldAbort: () => true,
      }),
    );
  });
});
