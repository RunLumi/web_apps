import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCornellLayout,
  DEFAULT_CORNELL_CONFIG,
  getTotalRulingCount,
  MAX_CUE_WIDTH_PCT,
  MAX_LINE_SPACING_MM,
  MAX_MARGIN_MM,
  MAX_PAGES,
  MAX_SUMMARY_HEIGHT_PCT,
  MIN_CUE_WIDTH_PCT,
  MIN_LINE_SPACING_MM,
  MIN_MARGIN_MM,
  MIN_PAGES,
  MIN_SUMMARY_HEIGHT_PCT,
  paginateEditorNotes,
  PAPER_SIZES,
  round2,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  validateCornellConfig,
  wrapTextToLines,
  type CornellConfig,
} from '../src/apps/cornell-notes-pdf-generator/cornell.ts';

test('paper sizes match standard PostScript point dimensions', () => {
  assert.deepEqual(
    { w: PAPER_SIZES.a4.widthPt, h: PAPER_SIZES.a4.heightPt },
    { w: 595.28, h: 841.89 },
  );
  assert.deepEqual(
    { w: PAPER_SIZES.letter.widthPt, h: PAPER_SIZES.letter.heightPt },
    { w: 612, h: 792 },
  );
  assert.deepEqual(
    { w: PAPER_SIZES.a5.widthPt, h: PAPER_SIZES.a5.heightPt },
    { w: 419.53, h: 595.28 },
  );
});

test('worked example on A4 portrait matches documented metrics exactly', () => {
  const layout = buildCornellLayout({
    ...DEFAULT_CORNELL_CONFIG,
    mode: 'template',
    paper: 'a4',
    ruling: 'lined',
    cueWidthPct: 30,
    summaryHeightPct: 20,
    lineSpacingMm: 7,
    marginTopMm: 14,
    marginBottomMm: 14,
    marginSideMm: 14,
    showHeader: true,
    showSectionLabels: true,
    showPageNumbers: true,
    pageCount: 5,
  });

  assert.equal(layout.pageWidth, 595.28);
  assert.equal(layout.pageHeight, 841.89);
  assert.equal(layout.marginTopPt, 39.69);
  assert.equal(layout.contentWidth, 515.9);
  assert.equal(layout.contentHeight, 748.51);
  assert.equal(layout.header?.box.height, 54);
  assert.equal(layout.body.height, 688.51);
  assert.equal(layout.cueWidth, 154.77);
  assert.equal(layout.notesWidth, 361.13);
  assert.equal(layout.mainHeight, 550.81);
  assert.equal(layout.summaryHeight, 137.7);
  assert.equal(layout.lineSpacingPt, 19.84);
  assert.equal(layout.cueRuling.rowCount, 26);
  assert.equal(layout.summaryRuling.rowCount, 6);
  assert.equal(getTotalRulingCount(layout), 32);
  assert.equal(sanitizeOutputFilename('', 'a4', 'template'), 'cornell-a4-template.pdf');
});

test('cue/notes/summary geometry sums cleanly inside printable margins across all sizes', () => {
  const configs: CornellConfig[] = [
    { ...DEFAULT_CORNELL_CONFIG, paper: 'a4', cueWidthPct: 20, summaryHeightPct: 15 },
    {
      ...DEFAULT_CORNELL_CONFIG,
      paper: 'letter',
      cueWidthPct: 40,
      summaryHeightPct: 30,
      showHeader: false,
      showSectionLabels: false,
      showPageNumbers: false,
    },
    {
      ...DEFAULT_CORNELL_CONFIG,
      paper: 'a5',
      cueWidthPct: 33,
      summaryHeightPct: 22,
      marginTopMm: 10,
      marginBottomMm: 12,
      marginSideMm: 9,
    },
  ];

  for (const cfg of configs) {
    const l = buildCornellLayout(cfg);

    assert.equal(round2(l.cueWidth + l.notesWidth), l.contentWidth);
    assert.equal(round2(l.mainHeight + l.summaryHeight), l.body.height);
    assert.equal(l.cue.box.x, l.contentLeft);
    assert.equal(l.notes.box.x, round2(l.cue.box.x + l.cue.box.width));
    assert.equal(round2(l.notes.box.x + l.notes.box.width), l.contentRight);
    assert.equal(l.summary.box.y, round2(l.body.y + l.mainHeight));
    assert.equal(round2(l.summary.box.y + l.summary.box.height), l.contentBottom);
    assert.ok(l.contentLeft >= l.marginSidePt - 0.01);
    assert.ok(l.contentRight <= l.pageWidth - l.marginSidePt + 0.01);
    assert.ok(l.contentTop >= l.marginTopPt - 0.01);
    assert.ok(l.contentBottom <= l.pageHeight - l.marginBottomPt + 0.01);
  }
});

test('validateCornellConfig clamps out-of-range and non-finite inputs safely', () => {
  const low = validateCornellConfig({
    ...DEFAULT_CORNELL_CONFIG,
    cueWidthPct: 2,
    summaryHeightPct: -5,
    lineSpacingMm: Number.NaN,
    marginTopMm: 1,
    marginBottomMm: 0,
    marginSideMm: -10,
    pageCount: 0,
  });
  assert.equal(low.cueWidthPct, MIN_CUE_WIDTH_PCT);
  assert.equal(low.summaryHeightPct, MIN_SUMMARY_HEIGHT_PCT);
  assert.equal(low.lineSpacingMm, MIN_LINE_SPACING_MM);
  assert.equal(low.marginTopMm, MIN_MARGIN_MM);
  assert.equal(low.marginBottomMm, MIN_MARGIN_MM);
  assert.equal(low.marginSideMm, MIN_MARGIN_MM);
  assert.equal(low.pageCount, MIN_PAGES);

  const high = validateCornellConfig({
    ...DEFAULT_CORNELL_CONFIG,
    cueWidthPct: 95,
    summaryHeightPct: 80,
    lineSpacingMm: 50,
    marginTopMm: 100,
    marginBottomMm: 100,
    marginSideMm: 100,
    pageCount: 999,
  });
  assert.equal(high.cueWidthPct, MAX_CUE_WIDTH_PCT);
  assert.equal(high.summaryHeightPct, MAX_SUMMARY_HEIGHT_PCT);
  assert.equal(high.lineSpacingMm, MAX_LINE_SPACING_MM);
  assert.equal(high.marginTopMm, MAX_MARGIN_MM);
  assert.equal(high.marginBottomMm, MAX_MARGIN_MM);
  assert.equal(high.marginSideMm, MAX_MARGIN_MM);
  assert.equal(high.pageCount, MAX_PAGES);
});

test('ruling styles produce valid coordinates strictly within zone inner bounds', () => {
  const blank = buildCornellLayout({ ...DEFAULT_CORNELL_CONFIG, ruling: 'blank' });
  assert.equal(blank.notesRuling.rowCount, 0);
  assert.equal(blank.notesRuling.colCount, 0);
  assert.equal(getTotalRulingCount(blank), 0);

  const lined = buildCornellLayout({ ...DEFAULT_CORNELL_CONFIG, ruling: 'lined' });
  assert.ok(lined.notesRuling.horizontalYs.length > 10);
  assert.equal(lined.notesRuling.verticalXs.length, 0);
  assert.equal(lined.notesRuling.dotXs.length, 0);
  for (const y of lined.notesRuling.horizontalYs) {
    assert.ok(y > lined.notes.inner.y && y <= lined.notes.inner.y + lined.notes.inner.height);
  }

  const grid = buildCornellLayout({ ...DEFAULT_CORNELL_CONFIG, ruling: 'grid' });
  assert.ok(grid.notesRuling.horizontalYs.length > 10);
  assert.ok(grid.notesRuling.verticalXs.length > 8);
  for (const x of grid.notesRuling.verticalXs) {
    assert.ok(x > grid.notes.inner.x && x <= grid.notes.inner.x + grid.notes.inner.width);
  }

  const dot = buildCornellLayout({ ...DEFAULT_CORNELL_CONFIG, ruling: 'dot' });
  assert.ok(dot.notesRuling.dotXs.length > 5);
  assert.ok(dot.notesRuling.dotYs.length > 10);
  assert.ok(dot.notesRuling.dotXs[0] > dot.notes.inner.x);
  assert.ok(
    dot.notesRuling.dotXs[dot.notesRuling.dotXs.length - 1] <
      dot.notes.inner.x + dot.notes.inner.width,
  );
  assert.ok(dot.notesRuling.dotYs[0] > dot.notes.inner.y);
  assert.ok(
    dot.notesRuling.dotYs[dot.notesRuling.dotYs.length - 1] <
      dot.notes.inner.y + dot.notes.inner.height,
  );
});

test('text wrapping handles empty input, newlines, word wrap, and long unbroken words', () => {
  assert.deepEqual(wrapTextToLines('', 120, 10), []);
  assert.deepEqual(wrapTextToLines('   \n  ', 120, 10), []);

  const wrapped = wrapTextToLines('Alpha beta gamma delta\n\nSecond paragraph line here', 95, 10);
  assert.ok(wrapped.length >= 4);
  assert.ok(wrapped.includes(''));

  const longWord = 'Supercalifragilisticexpialidocious';
  const broken = wrapTextToLines(longWord, 70, 10);
  assert.ok(broken.length >= 3);
  assert.equal(broken.join(''), longWord);
});

test('paginateEditorNotes overflows long notes onto multiple pages and places summary on last page', () => {
  const cfg: CornellConfig = {
    ...DEFAULT_CORNELL_CONFIG,
    mode: 'editor',
    paper: 'a5',
    lineSpacingMm: 9,
    cueText: Array.from({ length: 24 }, (_, i) => `Cue Q${i + 1}?`).join('\n'),
    notesText: Array.from({ length: 30 }, (_, i) => `Note line number ${i + 1} with study details.`).join('\n'),
    summaryText: 'Final takeaway summarizing every key concept cleanly.',
  };

  const layout = buildCornellLayout(cfg);
  const res = paginateEditorNotes(cfg, layout);

  assert.ok(res.pageCount >= 2);
  assert.equal(res.truncated, false);
  assert.equal(res.pages[0].summaryLines.length, 0);
  assert.ok(res.pages[res.pageCount - 1].summaryLines.length > 0);
});

test('paginateEditorNotes flags truncation when exceeding 20 pages or summary capacity', () => {
  const hugeNotes = Array.from({ length: 700 }, (_, i) => `Line ${i + 1}`).join('\n');
  const cfg: CornellConfig = {
    ...DEFAULT_CORNELL_CONFIG,
    mode: 'editor',
    paper: 'a5',
    lineSpacingMm: 10,
    notesText: hugeNotes,
  };
  const layout = buildCornellLayout(cfg);
  const res = paginateEditorNotes(cfg, layout);
  assert.equal(res.pageCount, MAX_PAGES);
  assert.equal(res.truncated, true);
});

test('WinAnsi sanitizers transliterate Vietnamese diacritics and preserve multiline breaks', () => {
  const input = 'Đường phân – Tổng quan “Hô hấp tế bào” • 30→32 ATP…';
  const single = sanitizeWinAnsi(input);
  assert.equal(single, 'Duong phan - Tong quan "Ho hap te bao" - 30->32 ATP...');

  const multi = sanitizeWinAnsiMultiline('Dòng 1: Đáp án\r\nDòng 2: Ghi chú\n\nDòng 4');
  assert.equal(multi, 'Dong 1: Dap an\nDong 2: Ghi chu\n\nDong 4');
});

test('sanitizeOutputFilename creates clean lowercase PDF filenames', () => {
  assert.equal(
    sanitizeOutputFilename('Tổng quan: Hô hấp Tế bào!', 'a4', 'editor'),
    'tong-quan-ho-hap-te-bao.pdf',
  );
  assert.equal(sanitizeOutputFilename('', 'letter', 'template'), 'cornell-letter-template.pdf');
  assert.equal(sanitizeOutputFilename('', 'a4', 'editor'), 'cornell-study-notes.pdf');
});
