import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  buildHandoutPageLayout,
  buildNotePageLayout,
  buildOutputFilename,
  buildPreviewTokens,
  computeInterleavePlan,
  DEFAULT_INTERLEAVE_CONFIG,
  DEFAULT_SLIDE_HEIGHT_PT,
  DEFAULT_SLIDE_WIDTH_PT,
  FIXED_PAGE_SIZES_PT,
  fitRectContain,
  MAX_COPIES,
  MAX_EVERY_N,
  MAX_INPUT_SLIDES,
  MAX_MARGIN_MM,
  MAX_SPACING_MM,
  MIN_COPIES,
  MIN_EVERY_N,
  MIN_MARGIN_MM,
  MIN_SPACING_MM,
  resolvePageDimensions,
  sanitizeWinAnsi,
  validateInterleaveConfig,
} from '../src/apps/pdf-slide-notes-interleaver/interleave.ts';

test('worked example from en.json & vi.json matches exact math', () => {
  const plan = computeInterleavePlan(4, {
    ...DEFAULT_INTERLEAVE_CONFIG,
    workflow: 'interleave',
    everyN: 1,
    placement: 'after',
    copiesPerInsert: 1,
    skipFirst: 0,
    skipLast: 0,
    pageSizeMode: 'match',
    noteStyle: 'lined',
    spacingMm: 7,
    marginMm: 12,
    showHeader: true,
    showFooter: true,
  });

  assert.equal(plan.originalPages, 4);
  assert.equal(plan.insertedNotePages, 4);
  assert.equal(plan.finalPages, 8);
  assert.deepEqual(
    plan.items.map((i) => i.chipLabel),
    ['S1', 'N1', 'S2', 'N2', 'S3', 'N3', 'S4', 'N4'],
  );
  assert.equal(plan.sheetsSingleSided, 8);
  assert.equal(plan.sheetsDoubleSided, 4);
  assert.equal(plan.paperSavedSheets, 4);
  assert.equal(plan.paperSavedRatio, 0.5);

  const layout = buildNotePageLayout(DEFAULT_SLIDE_WIDTH_PT, DEFAULT_SLIDE_HEIGHT_PT, {
    noteStyle: 'lined',
    spacingMm: 7,
    marginMm: 12,
    showHeader: true,
    showFooter: true,
  });

  assert.equal(layout.marginPt, 34.02);
  assert.equal(layout.noteArea.outerBox.width, 891.96);
  assert.equal(layout.noteArea.outerBox.height, 419.96);
  assert.equal(layout.noteArea.lineCount, 21);

  assert.equal(
    buildOutputFilename('demo-deck.pdf', 'interleave', 'lined'),
    'demo-deck-notes-lined.pdf',
  );
});

test('interleave every 2 slides before/after and multiple copies', () => {
  const afterEvery2 = computeInterleavePlan(5, {
    workflow: 'interleave',
    everyN: 2,
    placement: 'after',
    copiesPerInsert: 1,
    skipFirst: 0,
    skipLast: 0,
  });
  assert.deepEqual(
    afterEvery2.items.map((i) => i.chipLabel),
    ['S1', 'S2', 'N1', 'S3', 'S4', 'N2', 'S5'],
  );
  assert.equal(afterEvery2.insertedNotePages, 2);
  assert.equal(afterEvery2.items[2].relatedSlideStart, 1);
  assert.equal(afterEvery2.items[2].relatedSlideEnd, 2);

  const beforeWithCopies = computeInterleavePlan(4, {
    workflow: 'interleave',
    everyN: 2,
    placement: 'before',
    copiesPerInsert: 2,
    skipFirst: 0,
    skipLast: 0,
  });
  assert.deepEqual(
    beforeWithCopies.items.map((i) => i.chipLabel),
    ['N1', 'N2', 'S1', 'S2', 'N3', 'N4', 'S3', 'S4'],
  );
  assert.equal(beforeWithCopies.insertedNotePages, 4);
  assert.equal(beforeWithCopies.finalPages, 8);
  assert.equal(beforeWithCopies.items[0].noteCopyIndex, 1);
  assert.equal(beforeWithCopies.items[1].noteCopyIndex, 2);
  assert.equal(beforeWithCopies.items[0].relatedSlideStart, 1);
  assert.equal(beforeWithCopies.items[0].relatedSlideEnd, 2);
});

test('skip first and last slide ranges work in both interleave and handout-2up modes', () => {
  const interleaved = computeInterleavePlan(6, {
    workflow: 'interleave',
    everyN: 1,
    placement: 'after',
    skipFirst: 1,
    skipLast: 2,
  });
  assert.deepEqual(
    interleaved.items.map((i) => i.chipLabel),
    ['S1', 'S2', 'N1', 'S3', 'N2', 'S4', 'N3', 'S5', 'S6'],
  );
  assert.equal(interleaved.eligibleSlides, 3);
  assert.equal(interleaved.skippedSlides, 3);

  const allSkipped = computeInterleavePlan(3, {
    workflow: 'interleave',
    skipFirst: 2,
    skipLast: 2,
  });
  assert.equal(allSkipped.insertedNotePages, 0);
  assert.equal(allSkipped.finalPages, 3);

  const handout = computeInterleavePlan(4, {
    workflow: 'handout-2up',
    skipFirst: 1,
    skipLast: 1,
  });
  assert.deepEqual(
    handout.items.map((i) => i.chipLabel),
    ['S1', 'H2', 'H3', 'S4'],
  );
  assert.equal(handout.handoutPages, 2);
  assert.equal(handout.finalPages, 4);
});

test('page size resolution handles match and forced Letter/A4 orientations', () => {
  const customSlide = { width: 800, height: 600 };

  assert.deepEqual(
    resolvePageDimensions('match', customSlide, 'interleave', 'stacked'),
    { width: 800, height: 600 },
  );
  assert.deepEqual(
    resolvePageDimensions('match', customSlide, 'handout-2up', 'stacked'),
    FIXED_PAGE_SIZES_PT['letter-portrait'],
  );
  assert.deepEqual(
    resolvePageDimensions('match', customSlide, 'handout-2up', 'side-by-side'),
    FIXED_PAGE_SIZES_PT['letter-landscape'],
  );
  assert.deepEqual(
    resolvePageDimensions('a4-portrait', customSlide, 'interleave', 'stacked'),
    FIXED_PAGE_SIZES_PT['a4-portrait'],
  );
  assert.deepEqual(
    resolvePageDimensions('a4-landscape', customSlide, 'handout-2up', 'stacked'),
    FIXED_PAGE_SIZES_PT['a4-landscape'],
  );
});

test('validateInterleaveConfig clamps out-of-range inputs safely', () => {
  const clamped = validateInterleaveConfig({
    everyN: 999,
    copiesPerInsert: -5,
    spacingMm: 2,
    marginMm: 50,
    skipFirst: -10,
    slideRatioPct: 90,
  });
  assert.equal(clamped.everyN, MAX_EVERY_N);
  assert.equal(clamped.copiesPerInsert, MIN_COPIES);
  assert.equal(clamped.spacingMm, MIN_SPACING_MM);
  assert.equal(clamped.marginMm, MAX_MARGIN_MM);
  assert.equal(clamped.skipFirst, 0);
  assert.equal(clamped.slideRatioPct, 60);

  const clampedMin = validateInterleaveConfig({
    everyN: 0,
    copiesPerInsert: 99,
    spacingMm: 99,
    marginMm: 1,
  });
  assert.equal(clampedMin.everyN, MIN_EVERY_N);
  assert.equal(clampedMin.copiesPerInsert, MAX_COPIES);
  assert.equal(clampedMin.spacingMm, MAX_SPACING_MM);
  assert.equal(clampedMin.marginMm, MIN_MARGIN_MM);
});

test('all 6 vector note styles compute clean geometry', () => {
  for (const style of ['lined', 'dot', 'grid', 'cornell', 'blank', 'checklist'] as const) {
    const layout = buildNotePageLayout(612, 792, {
      noteStyle: style,
      spacingMm: 7,
      marginMm: 12,
      showHeader: true,
      showFooter: true,
    });
    if (style === 'blank') {
      assert.equal(layout.noteArea.lineCount, 0);
    } else if (style === 'cornell') {
      assert.ok(layout.noteArea.cornell !== null);
      assert.ok(layout.noteArea.cornell.cueRuling.rowCount > 0);
      assert.ok(layout.noteArea.cornell.notesRuling.rowCount > 0);
      assert.ok(layout.noteArea.cornell.summaryRuling.rowCount > 0);
    } else if (style === 'checklist') {
      assert.ok(layout.noteArea.ruling.checkboxes.length > 0);
      assert.equal(layout.noteArea.lineCount, layout.noteArea.ruling.checkboxes.length);
    } else if (style === 'dot') {
      assert.ok(layout.noteArea.ruling.dotXs.length > 5);
      assert.ok(layout.noteArea.ruling.dotYs.length > 5);
    } else if (style === 'grid') {
      assert.ok(layout.noteArea.ruling.horizontalYs.length > 5);
      assert.ok(layout.noteArea.ruling.verticalXs.length > 5);
    } else {
      assert.ok(layout.noteArea.ruling.horizontalYs.length > 10);
    }
  }
});

test('handout-2up layout preserves embedded slide aspect ratio in both orientations', () => {
  const stacked = buildHandoutPageLayout(612, 792, 960, 540, {
    workflow: 'handout-2up',
    splitOrientation: 'stacked',
    slideRatioPct: 48,
    noteStyle: 'lined',
  });
  const stackedAspect = stacked.embeddedSlideRect.width / stacked.embeddedSlideRect.height;
  assert.ok(Math.abs(stackedAspect - 960 / 540) < 0.05);
  assert.ok(stacked.noteArea.outerBox.y > stacked.slideSlot.y + stacked.slideSlot.height);

  const sideBySide = buildHandoutPageLayout(792, 612, 960, 540, {
    workflow: 'handout-2up',
    splitOrientation: 'side-by-side',
    slideRatioPct: 50,
    noteStyle: 'cornell',
  });
  const sbsAspect = sideBySide.embeddedSlideRect.width / sideBySide.embeddedSlideRect.height;
  assert.ok(Math.abs(sbsAspect - 960 / 540) < 0.05);
  assert.ok(sideBySide.noteArea.outerBox.x > sideBySide.slideSlot.x + sideBySide.slideSlot.width);
});

test('fitRectContain centers content strictly inside container bounds', () => {
  const container = { x: 20, y: 30, width: 200, height: 100 };
  const fitted = fitRectContain(1600, 900, container, 5);
  assert.ok(fitted.x >= container.x + 4.9);
  assert.ok(fitted.y >= container.y + 4.9);
  assert.ok(fitted.x + fitted.width <= container.x + container.width - 4.9);
  assert.ok(fitted.y + fitted.height <= container.y + container.height - 4.9);
});

test('error and edge paths for slide counts', () => {
  assert.throws(() => computeInterleavePlan(-1, {}), /SLIDE_COUNT_NEGATIVE/);
  assert.throws(
    () => computeInterleavePlan(MAX_INPUT_SLIDES + 1, {}),
    /SLIDE_COUNT_EXCEEDS_MAX/,
  );

  const zeroPlan = computeInterleavePlan(0, {});
  assert.equal(zeroPlan.finalPages, 0);
  assert.equal(zeroPlan.paperSavedRatio, 0);
});

test('buildPreviewTokens compresses long decks cleanly with ellipsis', () => {
  const plan = computeInterleavePlan(20, { everyN: 1, placement: 'after' });
  assert.equal(plan.finalPages, 40);
  const tokens = buildPreviewTokens(plan, 9);
  assert.equal(tokens.length, 9);
  const ell = tokens.find((t) => t.kind === 'ellipsis');
  assert.ok(ell && ell.kind === 'ellipsis');
  assert.equal(ell.hiddenCount, 32);
});

test('sanitizeWinAnsi and buildOutputFilename handle Vietnamese & special chars', () => {
  assert.equal(
    sanitizeWinAnsi('Bài giảng tuần 1 — Định hướng → “Q4”'),
    'Bai giang tuan 1 - Dinh huong -> "Q4"',
  );
  assert.equal(
    buildOutputFilename('Bài Giảng Q4 (Final).pdf', 'handout-2up', 'cornell'),
    'b-i-gi-ng-q4-final-handout-cornell.pdf',
  );
  assert.equal(buildOutputFilename('', 'interleave', 'dot'), 'slides-notes-dot.pdf');
});

test('en.json and vi.json have exact 1:1 ui key parity and no empty strings', () => {
  const en = JSON.parse(
    readFileSync(
      resolve('src/apps/pdf-slide-notes-interleaver/locales/en.json'),
      'utf8',
    ),
  );
  const vi = JSON.parse(
    readFileSync(
      resolve('src/apps/pdf-slide-notes-interleaver/locales/vi.json'),
      'utf8',
    ),
  );

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(viKeys, enKeys);

  for (const k of enKeys) {
    assert.ok(String(en.ui[k]).trim().length > 0, `Empty en.ui.${k}`);
    assert.ok(String(vi.ui[k]).trim().length > 0, `Empty vi.ui.${k}`);
  }
  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.equal(en.faqs.length, 3);
  assert.equal(vi.faqs.length, 3);
});
