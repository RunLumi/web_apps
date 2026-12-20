import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBraceSvgPath,
  buildPageLayout,
  computeBarlinePositions,
  computeChordGridColumns,
  computeChordRowGeometry,
  DEFAULT_SHEET_CONFIG,
  getPaperDimensions,
  MAX_LINE_GAP_MM,
  MAX_MARGIN_MM,
  MAX_PAGES,
  MAX_STAVES_PER_PAGE,
  MIN_LINE_GAP_MM,
  MIN_MARGIN_MM,
  MIN_PAGES,
  MIN_STAVES_PER_PAGE,
  MIN_SYSTEM_GAP_MM,
  PAPER_SIZES,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  SHEET_TEMPLATE_IDS,
  validateSheetConfig,
  type SheetConfig,
} from '../src/apps/music-staff-tab-sheet-maker/sheet.ts';

test('paper sizes match exact PDF point dimensions and swap cleanly in landscape', () => {
  assert.deepEqual(getPaperDimensions('a4', 'portrait'), {
    widthPt: 595.28,
    heightPt: 841.89,
    widthMm: 210,
    heightMm: 297,
  });
  assert.deepEqual(getPaperDimensions('a4', 'landscape'), {
    widthPt: 841.89,
    heightPt: 595.28,
    widthMm: 297,
    heightMm: 210,
  });
  assert.equal(PAPER_SIZES.letter.widthPt, 612);
  assert.equal(PAPER_SIZES.letter.heightPt, 792);
  assert.equal(PAPER_SIZES.legal.widthPt, 612);
  assert.equal(PAPER_SIZES.legal.heightPt, 1008);
  assert.equal(PAPER_SIZES.tabloid.widthPt, 792);
  assert.equal(PAPER_SIZES.tabloid.heightPt, 1224);

  const letterLand = getPaperDimensions('letter', 'landscape');
  assert.equal(letterLand.widthPt, 792);
  assert.equal(letterLand.heightPt, 612);
});

test('worked example: Autumn Fingerpicking 2-page A4 guitar TAB booklet matches exact geometry', () => {
  const cfg: SheetConfig = {
    ...DEFAULT_SHEET_CONFIG,
    template: 'guitar-tab',
    paper: 'a4',
    orientation: 'portrait',
    stavesMode: 'auto',
    lineGapMm: 2.4,
    systemGapMm: 10,
    barlinesPerStaff: 4,
    marginTopMm: 16,
    marginBottomMm: 16,
    marginSideMm: 14,
    showHeader: true,
    title: 'Autumn Fingerpicking',
    composer: 'H. Minh',
    tempo: '96 BPM',
    keySignature: 'Am',
    timeSignature: '4/4',
    showClef: true,
    chordBoxCount: 6,
    chordRowAllPages: false,
    pageCount: 2,
    showPageNumbers: true,
  };

  const p1 = buildPageLayout(cfg, 1);
  const p2 = buildPageLayout(cfg, 2);

  assert.equal(p1.pageWidth, 595.28);
  assert.equal(p1.pageHeight, 841.89);
  assert.equal(p1.contentWidth, 515.9);
  assert.equal(p1.chordStrip.length, 6);
  assert.equal(p2.chordStrip.length, 0);
  assert.equal(p1.header !== null, true);
  assert.equal(p2.header, null);

  assert.equal(p1.systems.length, 9);
  assert.equal(p2.systems.length, 11);
  assert.equal(p1.systems.length + p2.systems.length, 20);

  assert.equal(p1.systemHeightPt, 39.1);
  assert.equal(p1.systems[0].bands[0].lineGapPt, 7.82);
  assert.deepEqual(p1.systems[0].barlineXs, [188.05, 310.56, 433.08]);
  assert.equal(p1.systems[p1.systems.length - 1].bottomY, 780.55);
  assert.equal(p1.systems[p1.systems.length - 1].bottomY <= p1.pageHeight - p1.marginBottomPt, true);
  assert.equal(p1.isCramped, false);
  assert.equal(p2.isCramped, false);
  assert.equal(sanitizeOutputFilename(cfg.title, cfg.template), 'autumn-fingerpicking-sheet.pdf');
});

test('all 8 templates auto-fit cleanly inside printable margins in portrait and landscape', () => {
  for (const template of SHEET_TEMPLATE_IDS) {
    for (const paper of ['a4', 'letter', 'legal', 'tabloid'] as const) {
      for (const orientation of ['portrait', 'landscape'] as const) {
        const cfg: SheetConfig = {
          ...DEFAULT_SHEET_CONFIG,
          template,
          paper,
          orientation,
          stavesMode: 'auto',
          chordBoxCount: template === 'chord-grid' ? 0 : 6,
          pageCount: 1,
        };
        const layout = buildPageLayout(cfg, 1);
        assert.ok(layout.systems.length >= 1, `${template} ${paper} ${orientation} should fit >= 1 system`);
        assert.equal(layout.isCramped, false);
        assert.equal(layout.overflowPt, 0);

        for (const sys of layout.systems) {
          assert.ok(
            sys.topY >= layout.printableTop - 0.05,
            `${template} topY ${sys.topY} < printableTop ${layout.printableTop}`,
          );
          assert.ok(
            sys.bottomY <= layout.printableBottom + 0.05,
            `${template} bottomY ${sys.bottomY} > printableBottom ${layout.printableBottom}`,
          );
        }

        if (template === 'grand') {
          assert.equal(layout.systems[0].hasBrace, true);
          assert.equal(layout.systems[0].bands.length, 2);
          assert.equal(layout.systems[0].bands[0].kind, 'treble');
          assert.equal(layout.systems[0].bands[1].kind, 'bass');
          const brace = buildBraceSvgPath(layout.systems[0].xStart, 100, 180);
          assert.ok(brace.startsWith('M ') && brace.includes(' C '));
        } else if (template === 'notation-tab') {
          assert.equal(layout.systems[0].bands.length, 2);
          assert.equal(layout.systems[0].bands[0].kind, 'treble');
          assert.equal(layout.systems[0].bands[1].kind, 'tab6');
        } else if (template === 'guitar-tab') {
          assert.equal(layout.systems[0].bands[0].lineYs.length, 6);
        } else if (template === 'bass-tab') {
          assert.equal(layout.systems[0].bands[0].lineYs.length, 4);
        } else if (template === 'drum') {
          assert.equal(layout.systems[0].bands[0].kind, 'drum');
          assert.equal(layout.systems[0].bands[0].lineYs.length, 5);
        } else if (template === 'chord-grid') {
          assert.equal(layout.systems[0].bands.length, 0);
          assert.equal(layout.systems[0].chordBoxes.length, computeChordGridColumns(layout.contentWidth));
        }
      }
    }
  }
});

test('barline x-positions split writing span equally for 0, 2, 4, and 8 measures', () => {
  assert.deepEqual(computeBarlinePositions(40, 540, 30, 0), []);
  assert.deepEqual(computeBarlinePositions(40, 540, 30, 2), [305]);
  assert.deepEqual(computeBarlinePositions(40, 540, 30, 4), [187.5, 305, 422.5]);

  const eight = computeBarlinePositions(40, 540, 20, 8);
  assert.equal(eight.length, 7);
  for (let i = 0; i < eight.length; i += 1) {
    assert.ok(eight[i] > 60 && eight[i] < 540);
    if (i > 0) {
      assert.ok(Math.abs(eight[i] - eight[i - 1] - 60) < 0.05);
    }
  }
});

test('chord box strip boxes fit strictly inside content width with uniform spacing', () => {
  for (const count of [4, 6, 8] as const) {
    const row = computeChordRowGeometry(40, 515, 100, count, 54, 6, 5);
    assert.equal(row.boxes.length, count);
    assert.ok(row.totalHeight > 30);

    for (let i = 0; i < row.boxes.length; i += 1) {
      const b = row.boxes[i];
      assert.ok(b.x >= 40 - 0.05);
      assert.ok(b.x + b.width <= 555 + 0.05);
      assert.equal(b.stringCount, 6);
      assert.equal(b.fretCount, 5);
      if (i > 0) {
        const prev = row.boxes[i - 1];
        assert.ok(b.x > prev.x + prev.width + 8, 'Chord boxes must not overlap');
      }
    }
  }
  assert.deepEqual(computeChordRowGeometry(40, 515, 100, 0).boxes, []);
});

test('manual dense grand staff count detects cramped/overflow condition cleanly', () => {
  const dense: SheetConfig = {
    ...DEFAULT_SHEET_CONFIG,
    template: 'grand',
    paper: 'a4',
    orientation: 'portrait',
    stavesMode: 'manual',
    manualStavesPerPage: 14,
    lineGapMm: 3.2,
    systemGapMm: 10,
    chordBoxCount: 6,
    showHeader: true,
  };
  const layout = buildPageLayout(dense, 1);
  assert.equal(layout.systems.length, 14);
  assert.equal(layout.isCramped, true);
  assert.ok(layout.overflowPt > 0);
});

test('validateSheetConfig clamps extreme values into safe print bounds', () => {
  const clamped = validateSheetConfig({
    ...DEFAULT_SHEET_CONFIG,
    lineGapMm: 99,
    systemGapMm: -5,
    marginTopMm: 0,
    marginBottomMm: 100,
    marginSideMm: Number.NaN,
    manualStavesPerPage: 50,
    pageCount: 0,
    lineWeightPt: 10,
  });

  assert.equal(clamped.lineGapMm, MAX_LINE_GAP_MM);
  assert.equal(clamped.systemGapMm, MIN_SYSTEM_GAP_MM);
  assert.equal(clamped.marginTopMm, MIN_MARGIN_MM);
  assert.equal(clamped.marginBottomMm, MAX_MARGIN_MM);
  assert.equal(clamped.marginSideMm, MIN_MARGIN_MM);
  assert.equal(clamped.manualStavesPerPage, MAX_STAVES_PER_PAGE);
  assert.equal(clamped.pageCount, MIN_PAGES);

  const clampedHigh = validateSheetConfig({
    ...DEFAULT_SHEET_CONFIG,
    lineGapMm: 0.1,
    manualStavesPerPage: 1,
    pageCount: 999,
  });
  assert.equal(clampedHigh.lineGapMm, MIN_LINE_GAP_MM);
  assert.equal(clampedHigh.manualStavesPerPage, MIN_STAVES_PER_PAGE);
  assert.equal(clampedHigh.pageCount, MAX_PAGES);
});

test('sanitizeWinAnsi transliterates Vietnamese accents, smart quotes, dashes, and musical symbols', () => {
  assert.equal(
    sanitizeWinAnsi('Khúc nhạc đêm đông — “B♭ Minor” ♩ = 96…'),
    'Khuc nhac dem dong - "Bb Minor" Q = 96...',
  );
  assert.equal(sanitizeWinAnsi('F♯ × 4'), 'F# x 4');
  assert.equal(sanitizeOutputFilename('Đêm Mùa Thu — Tab #1', 'guitar-tab'), 'dem-mua-thu-tab-1-sheet.pdf');
  assert.equal(sanitizeOutputFilename('', 'grand'), 'grand-sheet.pdf');
});
