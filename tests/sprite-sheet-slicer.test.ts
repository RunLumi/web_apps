import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeFramePixels,
  buildAtlasManifest,
  buildPlaybackSequence,
  computeSliceGrid,
  crc32,
  createZipStore,
  dedupeFrameNames,
  DEMO_COLS,
  DEMO_FRAME_HEIGHT,
  DEMO_FRAME_WIDTH,
  DEMO_ROWS,
  DEMO_SHEET_HEIGHT,
  DEMO_SHEET_WIDTH,
  deriveBasePrefixFromFilename,
  formatByteSize,
  formatFrameName,
  generateDemoRobotSheetRgba,
  getPlaybackFrameIndex,
  MAX_CELLS,
  MAX_FILE_BYTES,
  sanitizePrefix,
  validateSheetFileMeta,
} from '../src/apps/sprite-sheet-slicer/slicer.ts';

describe('sprite-sheet-slicer grid math', () => {
  it('slices the 128×64 demo sheet into 4×2 cells of 32×32', () => {
    const res = computeSliceGrid(DEMO_SHEET_WIDTH, DEMO_SHEET_HEIGHT, {
      mode: 'grid',
      cols: DEMO_COLS,
      rows: DEMO_ROWS,
      frameWidth: DEMO_FRAME_WIDTH,
      frameHeight: DEMO_FRAME_HEIGHT,
      marginX: 0,
      marginY: 0,
      spacingX: 0,
      spacingY: 0,
    });
    assert.equal(res.error, null);
    assert.equal(res.cols, 4);
    assert.equal(res.rows, 2);
    assert.equal(res.cellWidth, 32);
    assert.equal(res.cellHeight, 32);
    assert.equal(res.remainderX, 0);
    assert.equal(res.remainderY, 0);
    assert.equal(res.frames.length, 8);
    assert.deepEqual(
      res.frames[0],
      { id: 'r0_c0', index: 0, row: 0, col: 0, x: 0, y: 0, w: 32, h: 32 },
    );
    assert.deepEqual(
      res.frames[7],
      { id: 'r1_c3', index: 7, row: 1, col: 3, x: 96, y: 32, w: 32, h: 32 },
    );
  });

  it('matches the worked example: 138×70 px sheet with 32×32 cells, 2 px margin & 2 px spacing', () => {
    const res = computeSliceGrid(138, 70, {
      mode: 'size',
      cols: 1,
      rows: 1,
      frameWidth: 32,
      frameHeight: 32,
      marginX: 2,
      marginY: 2,
      spacingX: 2,
      spacingY: 2,
    });
    assert.equal(res.error, null);
    assert.equal(res.cols, 4);
    assert.equal(res.rows, 2);
    assert.equal(res.cellWidth, 32);
    assert.equal(res.cellHeight, 32);
    assert.equal(res.remainderX, 0);
    assert.equal(res.remainderY, 0);
    assert.equal(res.frames.length, 8);

    // Exact worked-example coordinates
    assert.deepEqual({ x: res.frames[0].x, y: res.frames[0].y }, { x: 2, y: 2 });
    assert.deepEqual({ x: res.frames[5].x, y: res.frames[5].y }, { x: 36, y: 36 });
    assert.deepEqual({ x: res.frames[7].x, y: res.frames[7].y }, { x: 104, y: 36 });

    // 7 non-empty exported frames named hero_01.png through hero_07.png
    const exportedNames = Array.from({ length: 7 }, (_, idx) =>
      formatFrameName('{prefix}_{index:02d}', 'hero', Math.floor(idx / 4), idx % 4, idx, 1),
    );
    assert.deepEqual(exportedNames, [
      'hero_01.png',
      'hero_02.png',
      'hero_03.png',
      'hero_04.png',
      'hero_05.png',
      'hero_06.png',
      'hero_07.png',
    ]);
  });

  it('computes remainders cleanly when dimensions do not divide evenly', () => {
    const res = computeSliceGrid(130, 67, {
      mode: 'grid',
      cols: 4,
      rows: 2,
      frameWidth: 32,
      frameHeight: 32,
      marginX: 0,
      marginY: 0,
      spacingX: 0,
      spacingY: 0,
    });
    assert.equal(res.error, null);
    assert.equal(res.cellWidth, 32);
    assert.equal(res.cellHeight, 33);
    assert.equal(res.remainderX, 2);
    assert.equal(res.remainderY, 1);
  });

  it('caps output cells at MAX_CELLS and flags truncated', () => {
    const res = computeSliceGrid(100, 100, {
      mode: 'size',
      cols: 1,
      rows: 1,
      frameWidth: 2,
      frameHeight: 2,
      marginX: 0,
      marginY: 0,
      spacingX: 0,
      spacingY: 0,
    });
    assert.equal(res.error, null);
    assert.equal(res.truncated, true);
    assert.equal(res.frames.length, MAX_CELLS);
  });

  it('reports explicit errors on invalid dimensions, margins, and frame sizes', () => {
    assert.equal(
      computeSliceGrid(0, 64, {
        mode: 'grid',
        cols: 2,
        rows: 2,
        frameWidth: 32,
        frameHeight: 32,
        marginX: 0,
        marginY: 0,
        spacingX: 0,
        spacingY: 0,
      }).error,
      'invalid_dimensions',
    );
    assert.equal(
      computeSliceGrid(128, 64, {
        mode: 'grid',
        cols: 0,
        rows: 2,
        frameWidth: 32,
        frameHeight: 32,
        marginX: 0,
        marginY: 0,
        spacingX: 0,
        spacingY: 0,
      }).error,
      'invalid_grid',
    );
    assert.equal(
      computeSliceGrid(64, 64, {
        mode: 'grid',
        cols: 4,
        rows: 4,
        frameWidth: 16,
        frameHeight: 16,
        marginX: 30,
        marginY: 30,
        spacingX: 5,
        spacingY: 5,
      }).error,
      'margin_overflow',
    );
    assert.equal(
      computeSliceGrid(64, 64, {
        mode: 'size',
        cols: 1,
        rows: 1,
        frameWidth: 70,
        frameHeight: 32,
        marginX: 0,
        marginY: 0,
        spacingX: 0,
        spacingY: 0,
      }).error,
      'frame_too_large',
    );
  });
});

describe('pixel analysis, empty frame detection, and demo sprite sheet', () => {
  it('detects empty frames and tight-trims non-empty frames accurately', () => {
    const w = 16;
    const h = 8;
    const rgba = new Uint8ClampedArray(w * h * 4);

    // Put a 3x2 opaque sprite inside cell (8..15, 0..7) at (10,2)-(12,3)
    for (let y = 2; y <= 3; y++) {
      for (let x = 10; x <= 12; x++) {
        const i = (y * w + x) * 4;
        rgba[i] = 255;
        rgba[i + 1] = 100;
        rgba[i + 2] = 50;
        rgba[i + 3] = 255;
      }
    }
    // Add a faint alpha=3 ghost pixel in the left cell
    const ghostIdx = (4 * w + 4) * 4 + 3;
    rgba[ghostIdx] = 3;

    const emptyStrict = analyzeFramePixels(rgba, w, { x: 0, y: 0, w: 8, h: 8 }, 0);
    assert.equal(emptyStrict.empty, false);

    const emptyThreshold = analyzeFramePixels(rgba, w, { x: 0, y: 0, w: 8, h: 8 }, 5);
    assert.equal(emptyThreshold.empty, true);
    assert.equal(emptyThreshold.w, 0);
    assert.equal(emptyThreshold.h, 0);

    const trimmed = analyzeFramePixels(rgba, w, { x: 8, y: 0, w: 8, h: 8 }, 0);
    assert.equal(trimmed.empty, false);
    assert.equal(trimmed.trimmed, true);
    assert.equal(trimmed.x, 10);
    assert.equal(trimmed.y, 2);
    assert.equal(trimmed.w, 3);
    assert.equal(trimmed.h, 2);
    assert.equal(trimmed.spriteSourceX, 2);
    assert.equal(trimmed.spriteSourceY, 2);
    assert.equal(trimmed.sourceW, 8);
    assert.equal(trimmed.sourceH, 8);
  });

  it('generates 8 non-empty crisp frames with transparent padding for trimming', () => {
    const rgba = generateDemoRobotSheetRgba();
    assert.equal(rgba.length, DEMO_SHEET_WIDTH * DEMO_SHEET_HEIGHT * 4);

    for (let i = 0; i < 8; i++) {
      const col = i % DEMO_COLS;
      const row = Math.floor(i / DEMO_COLS);
      const trim = analyzeFramePixels(
        rgba,
        DEMO_SHEET_WIDTH,
        {
          x: col * DEMO_FRAME_WIDTH,
          y: row * DEMO_FRAME_HEIGHT,
          w: DEMO_FRAME_WIDTH,
          h: DEMO_FRAME_HEIGHT,
        },
        0,
      );
      assert.equal(trim.empty, false, `Demo frame ${i} should not be empty`);
      assert.equal(trim.trimmed, true, `Demo frame ${i} should have trimmable padding`);
      assert.ok(trim.w >= 14 && trim.w <= 28);
      assert.ok(trim.h >= 16 && trim.h <= 30);
    }
  });
});

describe('naming, playback sequences, atlas manifest, and validation', () => {
  it('formats frame names with zero-padding, row/col tokens, and sanitization', () => {
    assert.equal(
      formatFrameName('{prefix}_{index:02d}', 'hero', 0, 2, 3, 1),
      'hero_04.png',
    );
    assert.equal(
      formatFrameName('{prefix}_r{row}_c{col}', 'Lumi Bot!', 1, 3, 7, 0),
      'Lumi_Bot!_r1_c3.png',
    );
    assert.equal(
      formatFrameName('{prefix}-{index:03d}', 'walk/run:*?', 0, 0, 0, 1),
      'walkrun-001.png',
    );
    assert.deepEqual(dedupeFrameNames(['a.png', 'a.png', 'A.png', 'b.png']), [
      'a.png',
      'a_2.png',
      'A_3.png',
      'b.png',
    ]);
    assert.equal(sanitizePrefix('   /\\my sprite.. '), 'my_sprite');
    assert.equal(deriveBasePrefixFromFilename('slime-walk.v2.png'), 'slime-walk.v2');
  });

  it('builds loop and ping-pong playback sequences cleanly', () => {
    assert.deepEqual(buildPlaybackSequence(0, 'loop'), []);
    assert.deepEqual(buildPlaybackSequence(1, 'pingpong'), [0]);
    assert.deepEqual(buildPlaybackSequence(2, 'pingpong'), [0, 1]);
    assert.deepEqual(buildPlaybackSequence(4, 'loop'), [0, 1, 2, 3]);
    assert.deepEqual(buildPlaybackSequence(4, 'pingpong'), [0, 1, 2, 3, 2, 1]);
    assert.equal(getPlaybackFrameIndex(4, 4, 'pingpong'), 2);
    assert.equal(getPlaybackFrameIndex(-1, 4, 'loop'), 3);
  });

  it('emits TexturePacker-compatible atlas.json with trim offsets', () => {
    const manifest = buildAtlasManifest(
      'hero.png',
      138,
      70,
      {
        mode: 'size',
        trimTransparent: true,
        marginX: 2,
        marginY: 2,
        spacingX: 2,
        spacingY: 2,
      },
      4,
      2,
      [
        {
          filename: 'hero_01.png',
          rect: { id: 'r0_c0', index: 0, row: 0, col: 0, x: 2, y: 2, w: 32, h: 32 },
          trim: {
            x: 6,
            y: 4,
            w: 22,
            h: 26,
            empty: false,
            trimmed: true,
            spriteSourceX: 4,
            spriteSourceY: 2,
            sourceW: 32,
            sourceH: 32,
          },
        },
      ],
    );
    assert.equal(manifest.meta.frameCount, 1);
    assert.equal(manifest.meta.trimmed, true);
    assert.deepEqual(manifest.frames['hero_01.png'].frame, { x: 2, y: 2, w: 32, h: 32 });
    assert.deepEqual(manifest.frames['hero_01.png'].spriteSourceSize, {
      x: 4,
      y: 2,
      w: 22,
      h: 26,
    });
    assert.deepEqual(manifest.frames['hero_01.png'].sourceSize, { w: 32, h: 32 });
  });

  it('validates uploaded sheet file metadata and formats byte sizes', () => {
    assert.deepEqual(validateSheetFileMeta('hero.png', 'image/png', 1024), { ok: true });
    assert.deepEqual(validateSheetFileMeta('hero.webp', '', 1024), { ok: true });
    assert.deepEqual(validateSheetFileMeta('empty.png', 'image/png', 0), {
      ok: false,
      error: 'empty',
    });
    assert.deepEqual(validateSheetFileMeta('huge.png', 'image/png', MAX_FILE_BYTES + 1), {
      ok: false,
      error: 'too_large',
    });
    assert.deepEqual(validateSheetFileMeta('sheet.svg', 'image/svg+xml', 512), {
      ok: false,
      error: 'type',
    });
    assert.equal(formatByteSize(0), '0 B');
    assert.equal(formatByteSize(512), '512 B');
    assert.equal(formatByteSize(2048), '2.0 KB');
  });
});

describe('IEEE 802.3 CRC-32 and pure-TS UTF-8 STORE ZIP writer', () => {
  it('computes the standard CRC-32 vector for "123456789"', () => {
    const data = new TextEncoder().encode('123456789');
    assert.equal(crc32(data), 0xcbf43926);
  });

  it('writes a structurally valid UTF-8 STORE ZIP archive with matching CRCs and payloads', () => {
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    const entryA = enc.encode('PNG_FAKE_BYTES_A');
    const entryB = enc.encode('{"frames":{}}');

    const zip = createZipStore([
      { name: 'nhân_vật_01.png', data: entryA },
      { name: 'atlas.json', data: entryB },
    ]);

    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

    // Check local header 1
    assert.equal(view.getUint32(0, true), 0x04034b50);
    assert.equal(view.getUint16(6, true), 0x0800); // UTF-8 flag
    assert.equal(view.getUint16(8, true), 0); // STORE method
    assert.equal(view.getUint32(14, true), crc32(entryA));
    assert.equal(view.getUint32(18, true), entryA.length);
    assert.equal(view.getUint32(22, true), entryA.length);
    const nameLen1 = view.getUint16(26, true);
    assert.equal(dec.decode(zip.slice(30, 30 + nameLen1)), 'nhân_vật_01.png');
    assert.deepEqual(
      zip.slice(30 + nameLen1, 30 + nameLen1 + entryA.length),
      entryA,
    );

    // Verify EOCD at tail
    const eocdOffset = zip.length - 22;
    assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
    assert.equal(view.getUint16(eocdOffset + 8, true), 2);
    assert.equal(view.getUint16(eocdOffset + 10, true), 2);

    const cdOffset = view.getUint32(eocdOffset + 16, true);
    assert.equal(view.getUint32(cdOffset, true), 0x02014b50);
    assert.equal(view.getUint16(cdOffset + 8, true), 0x0800);
    assert.equal(view.getUint32(cdOffset + 16, true), crc32(entryA));
    assert.equal(view.getUint32(cdOffset + 42, true), 0);

    // Verify second central directory header points directly at local header 2
    const cd1Len = 46 + view.getUint16(cdOffset + 28, true);
    const cd2Offset = cdOffset + cd1Len;
    assert.equal(view.getUint32(cd2Offset, true), 0x02014b50);
    const local2Offset = view.getUint32(cd2Offset + 42, true);
    assert.equal(view.getUint32(local2Offset, true), 0x04034b50);
    const nameLen2 = view.getUint16(local2Offset + 26, true);
    assert.equal(dec.decode(zip.slice(local2Offset + 30, local2Offset + 30 + nameLen2)), 'atlas.json');
    assert.deepEqual(
      zip.slice(local2Offset + 30 + nameLen2, local2Offset + 30 + nameLen2 + entryB.length),
      entryB,
    );
  });
});
