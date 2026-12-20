import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyCustomOrder,
  buildReorderedPdfFilename,
  computeReorderSummary,
  createInitialHistory,
  createPageItems,
  deletePageAt,
  duplicatePageAt,
  formatOrderExpression,
  getEffectiveRotation,
  getSamplePageSpec,
  isLargePdfFile,
  LARGE_PDF_BYTES,
  MAX_UNDO_STEPS,
  movePage,
  movePageFirst,
  movePageLast,
  normalizeRotation,
  oddThenEvenPages,
  parseCustomOrder,
  pushHistory,
  resetOriginalOrder,
  restoreDeletedPages,
  reversePages,
  rotatePageAt,
  SAMPLE_PAGE_SPECS,
  undoHistory,
  type PageItem,
  type SourcePageMeta,
} from '../src/apps/pdf-page-reorder/reorder.ts';

function makeSourcePages(count: number, defaultRotation = 0): SourcePageMeta[] {
  return Array.from({ length: count }, (_, idx) => ({
    pageNumber: idx + 1,
    width: 595,
    height: 842,
    rotation: defaultRotation,
  }));
}

test('normalizeRotation and getEffectiveRotation handle wrapping and edge inputs', () => {
  assert.equal(normalizeRotation(0), 0);
  assert.equal(normalizeRotation(90), 90);
  assert.equal(normalizeRotation(180), 180);
  assert.equal(normalizeRotation(270), 270);
  assert.equal(normalizeRotation(360), 0);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(normalizeRotation(-180), 180);
  assert.equal(normalizeRotation(450), 90);
  assert.equal(normalizeRotation(88), 90);
  assert.equal(normalizeRotation(Number.NaN), 0);
  assert.equal(normalizeRotation(Number.POSITIVE_INFINITY), 0);

  assert.equal(getEffectiveRotation(90, 90), 180);
  assert.equal(getEffectiveRotation(270, 90), 0);
  assert.equal(getEffectiveRotation(0, -90), 270);
  assert.equal(getEffectiveRotation(180, 270), 90);
});

test('movePage, movePageFirst, and movePageLast reorder immutably', () => {
  const initial = createPageItems(makeSourcePages(5));
  const snapshot = initial.map((p) => p.sourcePage);

  const movedForward = movePage(initial, 0, 3);
  assert.deepEqual(
    movedForward.map((p) => p.sourcePage),
    [2, 3, 4, 1, 5],
  );
  // Original array must stay unchanged
  assert.deepEqual(
    initial.map((p) => p.sourcePage),
    snapshot,
  );

  const movedBack = movePage(initial, 4, 1);
  assert.deepEqual(
    movedBack.map((p) => p.sourcePage),
    [1, 5, 2, 3, 4],
  );

  assert.deepEqual(
    movePageFirst(initial, 3).map((p) => p.sourcePage),
    [4, 1, 2, 3, 5],
  );
  assert.deepEqual(
    movePageLast(initial, 1).map((p) => p.sourcePage),
    [1, 3, 4, 5, 2],
  );

  // Out-of-bounds and same-index calls preserve order safely
  assert.deepEqual(
    movePage(initial, -1, 2).map((p) => p.sourcePage),
    [1, 2, 3, 4, 5],
  );
  assert.deepEqual(
    movePage(initial, 2, 99).map((p) => p.sourcePage),
    [1, 2, 3, 4, 5],
  );
  assert.deepEqual(
    movePage(initial, 2, 2).map((p) => p.sourcePage),
    [1, 2, 3, 4, 5],
  );
});

test('reversePages and oddThenEvenPages handle odd and even page counts', () => {
  const six = createPageItems(makeSourcePages(6));
  assert.deepEqual(
    reversePages(six).map((p) => p.sourcePage),
    [6, 5, 4, 3, 2, 1],
  );
  assert.deepEqual(
    oddThenEvenPages(six).map((p) => p.sourcePage),
    [1, 3, 5, 2, 4, 6],
  );

  const five = createPageItems(makeSourcePages(5));
  assert.deepEqual(
    oddThenEvenPages(five).map((p) => p.sourcePage),
    [1, 3, 5, 2, 4],
  );
});

test('rotatePageAt rotates a single page independently and wraps at 360', () => {
  const items = createPageItems(makeSourcePages(3));
  const r1 = rotatePageAt(items, 1, 90);
  assert.deepEqual(
    r1.map((p) => p.rotationDelta),
    [0, 90, 0],
  );
  assert.equal(items[1].rotationDelta, 0);

  const r4 = rotatePageAt(rotatePageAt(rotatePageAt(r1, 1, 90), 1, 90), 1, 90);
  assert.equal(r4[1].rotationDelta, 0);

  // Out-of-bounds is a safe copy
  assert.deepEqual(
    rotatePageAt(items, 10, 90).map((p) => p.rotationDelta),
    [0, 0, 0],
  );
});

test('duplicatePageAt, deletePageAt, restoreDeletedPages, and resetOriginalOrder', () => {
  const source = makeSourcePages(4);
  const items = createPageItems(source);

  const duped = duplicatePageAt(items, 1, 'dup-1');
  assert.deepEqual(
    duped.map((p) => p.sourcePage),
    [1, 2, 2, 3, 4],
  );
  assert.equal(duped[1].isDuplicate, false);
  assert.equal(duped[2].isDuplicate, true);
  assert.equal(duped[2].uid, 'dup-1');

  // Rotating duplicate does not affect original
  const dupedRotated = rotatePageAt(duped, 2, 90);
  assert.equal(dupedRotated[1].rotationDelta, 0);
  assert.equal(dupedRotated[2].rotationDelta, 90);

  // Delete pages 2 (both copies) and 4
  const afterDelete = deletePageAt(deletePageAt(deletePageAt(duped, 4), 2), 1);
  assert.deepEqual(
    afterDelete.map((p) => p.sourcePage),
    [1, 3],
  );

  // Restore appends missing source pages (2 and 4) in ascending order
  const restored = restoreDeletedPages(afterDelete, source, 10);
  assert.equal(restored.restoredCount, 2);
  assert.deepEqual(
    restored.items.map((p) => p.sourcePage),
    [1, 3, 2, 4],
  );
  assert.equal(restored.nextUid, 12);

  // Restoring when nothing is missing is a no-op
  const noop = restoreDeletedPages(restored.items, source, restored.nextUid);
  assert.equal(noop.restoredCount, 0);

  // Deleting down to empty works cleanly in pure logic
  const emptyList: PageItem[] = deletePageAt(createPageItems(makeSourcePages(1)), 0);
  assert.equal(emptyList.length, 0);

  // Reset restores original ordered pages
  const reset = resetOriginalOrder(source);
  assert.deepEqual(
    reset.map((p) => p.sourcePage),
    [1, 2, 3, 4],
  );
});

test('undoHistory restores snapshots and respects MAX_UNDO_STEPS', () => {
  let state = createInitialHistory(makeSourcePages(4));
  assert.equal(state.past.length, 0);
  assert.equal(undoHistory(state), state);

  state = pushHistory(state, reversePages(state.items));
  state = pushHistory(state, deletePageAt(state.items, 0));
  assert.equal(state.past.length, 2);
  assert.deepEqual(
    state.items.map((p) => p.sourcePage),
    [3, 2, 1],
  );

  state = undoHistory(state);
  assert.deepEqual(
    state.items.map((p) => p.sourcePage),
    [4, 3, 2, 1],
  );

  state = undoHistory(state);
  assert.deepEqual(
    state.items.map((p) => p.sourcePage),
    [1, 2, 3, 4],
  );

  // Push more than MAX_UNDO_STEPS snapshots
  let capped = createInitialHistory(makeSourcePages(2));
  for (let i = 0; i < MAX_UNDO_STEPS + 10; i++) {
    capped = pushHistory(capped, reversePages(capped.items));
  }
  assert.equal(capped.past.length, MAX_UNDO_STEPS);
});

test('parseCustomOrder handles valid expressions and reports precise errors', () => {
  const mixed = parseCustomOrder('6, 1-3, 5, 4', 6);
  if (!mixed.ok) assert.fail(mixed.error.code);
  assert.deepEqual(mixed.pages, [6, 1, 2, 3, 5, 4]);

  const desc = parseCustomOrder('4–2; 1 1', 6);
  if (!desc.ok) assert.fail(desc.error.code);
  assert.deepEqual(desc.pages, [4, 3, 2, 1, 1]);

  const empty = parseCustomOrder('   ', 6);
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error.code, 'empty');

  const syntax = parseCustomOrder('1, abc, 3', 6);
  assert.equal(syntax.ok, false);
  if (!syntax.ok) {
    assert.equal(syntax.error.code, 'invalidSyntax');
    assert.equal(syntax.error.token, 'abc');
  }

  const malformedRange = parseCustomOrder('1-2-3', 6);
  assert.equal(malformedRange.ok, false);
  if (!malformedRange.ok) assert.equal(malformedRange.error.code, 'invalidSyntax');

  const oobZero = parseCustomOrder('0, 1', 6);
  assert.equal(oobZero.ok, false);
  if (!oobZero.ok) {
    assert.equal(oobZero.error.code, 'outOfRange');
    assert.equal(oobZero.error.page, 0);
  }

  const oobHigh = parseCustomOrder('1-7', 6);
  assert.equal(oobHigh.ok, false);
  if (!oobHigh.ok) {
    assert.equal(oobHigh.error.code, 'outOfRange');
    assert.equal(oobHigh.error.page, 7);
  }

  const tooMany = parseCustomOrder('1, 1, 1, 1', 6, 3);
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) {
    assert.equal(tooMany.error.code, 'tooManyPages');
    assert.equal(tooMany.error.maxPages, 3);
  }
});

test('formatOrderExpression collapses runs of 3+ and preserves short pairs/duplicates', () => {
  const source = makeSourcePages(6);
  assert.equal(formatOrderExpression(createPageItems(source)), '1-6');
  assert.equal(formatOrderExpression([]), '');

  const parsed = parseCustomOrder('6, 1, 2, 3, 5, 4', 6);
  if (!parsed.ok) assert.fail(parsed.error.code);
  const applied = applyCustomOrder(source, parsed.pages, 10);
  assert.equal(formatOrderExpression(applied.items), '6, 1-3, 5, 4');

  const dupParsed = parseCustomOrder('1, 2, 2, 4, 5, 6', 6);
  if (!dupParsed.ok) assert.fail(dupParsed.error.code);
  const dupApplied = applyCustomOrder(source, dupParsed.pages, 20);
  assert.equal(formatOrderExpression(dupApplied.items), '1, 2, 2, 4-6');
});

test('worked example from en.json and vi.json matches exact outputs', () => {
  const source = makeSourcePages(6, 0);

  // Step 1: Enter custom order 6, 1-3, 5, 4 -> [6, 1, 2, 3, 5, 4]
  const parsed = parseCustomOrder('6, 1-3, 5, 4', 6);
  if (!parsed.ok) assert.fail(parsed.error.code);
  assert.deepEqual(parsed.pages, [6, 1, 2, 3, 5, 4]);

  const applied = applyCustomOrder(source, parsed.pages, 7);
  let items: PageItem[] = applied.items;
  assert.deepEqual(
    items.map((p) => p.sourcePage),
    [6, 1, 2, 3, 5, 4],
  );

  // Step 2: Delete page 5 (at index 4)
  items = deletePageAt(items, 4);
  assert.deepEqual(
    items.map((p) => p.sourcePage),
    [6, 1, 2, 3, 4],
  );

  // Step 3: Duplicate page 6 at the start (index 0)
  items = duplicatePageAt(items, 0, 'dup-6');
  assert.deepEqual(
    items.map((p) => p.sourcePage),
    [6, 6, 1, 2, 3, 4],
  );

  // Step 4: Rotate page 4 (at index 5) by +90 deg CW
  items = rotatePageAt(items, 5, 90);
  assert.equal(items[5].sourcePage, 4);
  assert.equal(getEffectiveRotation(items[5].baseRotation, items[5].rotationDelta), 90);

  // Verify exact summary stats
  const summary = computeReorderSummary(items, 6);
  assert.equal(summary.originalCount, 6);
  assert.equal(summary.outputCount, 6);
  assert.equal(summary.deletedCount, 1);
  assert.equal(summary.duplicatedCount, 1);
  assert.equal(summary.rotatedCount, 1);
  assert.equal(summary.reordered, true);
  assert.equal(summary.hasChanges, true);

  // Verify output filename
  assert.equal(buildReorderedPdfFilename('proposal-v2.pdf'), 'proposal-v2-reordered.pdf');
});

test('computeReorderSummary detects unchanged PDFs and filename builder sanitizes names', () => {
  const initial = createPageItems(makeSourcePages(4));
  const unchanged = computeReorderSummary(initial, 4);
  assert.equal(unchanged.originalCount, 4);
  assert.equal(unchanged.outputCount, 4);
  assert.equal(unchanged.deletedCount, 0);
  assert.equal(unchanged.duplicatedCount, 0);
  assert.equal(unchanged.rotatedCount, 0);
  assert.equal(unchanged.reordered, false);
  assert.equal(unchanged.hasChanges, false);

  assert.equal(buildReorderedPdfFilename('report.PDF'), 'report-reordered.pdf');
  assert.equal(buildReorderedPdfFilename('C:\\docs\\deck.pdf'), 'deck-reordered.pdf');
  assert.equal(buildReorderedPdfFilename('deck-reordered.pdf'), 'deck-reordered.pdf');
  assert.equal(buildReorderedPdfFilename('   '), 'document-reordered.pdf');
  assert.equal(buildReorderedPdfFilename('my:bad*file?.pdf'), 'my-bad-file--reordered.pdf');
});

test('sample page specs and large file threshold are valid', () => {
  assert.equal(SAMPLE_PAGE_SPECS.length, 6);
  const colors = new Set(SAMPLE_PAGE_SPECS.map((s) => s.accentHex));
  assert.equal(colors.size, 6);
  assert.equal(getSamplePageSpec(1)?.label, 'Cover');
  assert.equal(getSamplePageSpec(6)?.label, 'Appendix');
  assert.equal(getSamplePageSpec(9), undefined);

  assert.equal(isLargePdfFile(LARGE_PDF_BYTES), false);
  assert.equal(isLargePdfFile(LARGE_PDF_BYTES + 1), true);
});
