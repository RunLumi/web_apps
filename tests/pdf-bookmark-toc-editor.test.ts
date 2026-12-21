import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addOutlineItem,
  applyPageOffset,
  buildDefaultOutputFilename,
  buildOutlineTree,
  buildTocLayout,
  canIndentItem,
  canOutdentItem,
  clampLevel,
  clampPage,
  computeSizeDelta,
  createOutlineItem,
  DEFAULT_DEMO_PAGE_COUNT,
  DEMO_HANDBOOK_PAGES,
  detectNonWinAnsiChars,
  duplicateOutlineItem,
  exportOutlineJson,
  importOutlineJson,
  indentOutlineItem,
  isLargePdfFile,
  LARGE_PDF_THRESHOLD_BYTES,
  MAX_OUTLINE_LEVEL,
  moveOutlineItem,
  normalizeOutlineLevels,
  outdentOutlineItem,
  parseBulkOutline,
  planPdfOutlineDictionary,
  removeOutlineItem,
  SAMPLE_OUTLINE_ITEMS,
  sanitizeOutputFilename,
  serializeOutlineToMarkdown,
  serializeOutlineToText,
  summarizeOutline,
  updateOutlineItem,
  type OutlineItem,
} from '../src/apps/pdf-bookmark-toc-editor/outline.ts';

test('worked example: 8-page demo handbook and starter outline match exact documented metrics', () => {
  assert.equal(DEMO_HANDBOOK_PAGES.length, DEFAULT_DEMO_PAGE_COUNT);
  assert.equal(DEMO_HANDBOOK_PAGES.length, 8);

  const summary = summarizeOutline(SAMPLE_OUTLINE_ITEMS, 8);
  assert.equal(summary.total, 11);
  assert.equal(summary.rootCount, 5);
  assert.deepEqual(summary.levelCounts, [5, 5, 1, 0]);
  assert.equal(summary.maxDepth, 3);
  assert.equal(summary.coveredPageCount, 8);
  assert.equal(summary.coverageFraction, 1);
  assert.equal(summary.outOfRangeCount, 0);
  assert.equal(summary.emptyTitleCount, 0);

  const tocOff = buildTocLayout(SAMPLE_OUTLINE_ITEMS, 8, false);
  const tocOn = buildTocLayout(SAMPLE_OUTLINE_ITEMS, 8, true);
  assert.equal(tocOff.find((e) => e.id === 'bm-2')?.displayPage, 2);
  assert.equal(tocOn.find((e) => e.id === 'bm-2')?.displayPage, 3);
  assert.equal(tocOff.find((e) => e.id === 'bm-11')?.displayPage, 8);
  assert.equal(tocOn.find((e) => e.id === 'bm-11')?.displayPage, 9);
});

test('clampLevel and clampPage enforce strict bounds', () => {
  assert.equal(clampLevel(-2), 0);
  assert.equal(clampLevel(1.6), 2);
  assert.equal(clampLevel(9), MAX_OUTLINE_LEVEL);
  assert.equal(clampLevel(Number.NaN), 0);

  assert.equal(clampPage(0, 8), 1);
  assert.equal(clampPage(-5, 8), 1);
  assert.equal(clampPage(99, 8), 8);
  assert.equal(clampPage(3.4, 8), 3);
  assert.equal(clampPage(5, 0), 1);
});

test('normalizeOutlineLevels prevents invalid level jumps and clamps root to 0', () => {
  const messy: OutlineItem[] = [
    { id: 'a', title: 'Root', page: 1, level: 2 },
    { id: 'b', title: 'Child', page: 2, level: 3 },
    { id: 'c', title: 'Grandchild', page: 3, level: 3 },
    { id: 'd', title: 'Great-grandchild', page: 4, level: 3 },
  ];
  const normalized = normalizeOutlineLevels(messy);
  assert.deepEqual(
    normalized.map((item) => item.level),
    [0, 1, 2, 3],
  );
});

test('indent, outdent, move, duplicate, add, update, and remove work cleanly', () => {
  const start: OutlineItem[] = [
    { id: '1', title: 'Chapter 1', page: 1, level: 0, open: true },
    { id: '2', title: 'Section 1.1', page: 2, level: 0, open: true },
    { id: '3', title: 'Section 1.2', page: 3, level: 0, open: true },
  ];

  assert.equal(canIndentItem(start, '1'), false);
  assert.equal(canIndentItem(start, '2'), true);
  assert.equal(canOutdentItem(start, '2'), false);

  const indented = indentOutlineItem(start, '2');
  assert.equal(indented[1].level, 1);
  assert.equal(canOutdentItem(indented, '2'), true);
  assert.equal(canIndentItem(indented, '2'), false); // Cannot jump to level 2 under level 0

  const outdented = outdentOutlineItem(indented, '2');
  assert.equal(outdented[1].level, 0);

  const movedUp = moveOutlineItem(indented, '2', 'up');
  assert.equal(movedUp[0].id, '2');
  assert.equal(movedUp[0].level, 0); // Re-normalized at index 0

  const movedDown = moveOutlineItem(start, '1', 'down');
  assert.deepEqual(movedDown.map((x) => x.id), ['2', '1', '3']);

  const added = addOutlineItem(
    start,
    createOutlineItem({ id: '4', title: 'Inserted', page: 2, level: 1 }, 10),
    '1',
  );
  assert.deepEqual(added.map((x) => x.id), ['1', '4', '2', '3']);
  assert.equal(added[1].level, 1);

  const duplicated = duplicateOutlineItem(added, '4', '5');
  assert.deepEqual(duplicated.map((x) => x.id), ['1', '4', '5', '2', '3']);

  const updated = updateOutlineItem(duplicated, '5', { title: 'Renamed', page: 99 }, 10);
  assert.equal(updated.find((x) => x.id === '5')?.title, 'Renamed');
  assert.equal(updated.find((x) => x.id === '5')?.page, 10);

  const removed = removeOutlineItem(updated, '4');
  assert.deepEqual(removed.map((x) => x.id), ['1', '5', '2', '3']);
});

test('applyPageOffset shifts pages and clamps within 1..pageCount', () => {
  const shiftedUp = applyPageOffset(SAMPLE_OUTLINE_ITEMS, 2, 10);
  assert.equal(shiftedUp[0].page, 3);
  assert.equal(shiftedUp[10].page, 10);

  const shiftedDown = applyPageOffset(SAMPLE_OUTLINE_ITEMS, -3, 8);
  assert.equal(shiftedDown[0].page, 1);
  assert.equal(shiftedDown[10].page, 5);
});

test('buildOutlineTree constructs exact nested tree', () => {
  const tree = buildOutlineTree(SAMPLE_OUTLINE_ITEMS);
  assert.equal(tree.length, 5);
  assert.equal(tree[0].id, 'bm-1');
  assert.equal(tree[0].children.length, 0);
  assert.equal(tree[1].id, 'bm-2');
  assert.equal(tree[1].children.length, 2);
  assert.equal(tree[2].id, 'bm-5');
  assert.equal(tree[2].children.length, 3);
  assert.equal(tree[2].children[1].children.length, 1);
  assert.equal(tree[2].children[1].children[0].id, 'bm-8');
});

test('planPdfOutlineDictionary produces exact ISO 32000 sibling/parent/count links', () => {
  const items: OutlineItem[] = [
    { id: 'c1', title: 'Ch 1', page: 1, level: 0, open: true },
    { id: 's11', title: '1.1', page: 2, level: 1, open: true },
    { id: 's12', title: '1.2', page: 3, level: 1, open: true },
    { id: 'c2', title: 'Ch 2', page: 4, level: 0, open: false },
    { id: 's21', title: '2.1', page: 5, level: 1, open: true },
    { id: 's211', title: '2.1.1', page: 6, level: 2, open: true },
    { id: 'blank', title: '   ', page: 7, level: 0, open: true }, // should be skipped
  ];

  const plan = planPdfOutlineDictionary(items, 8, 1);
  assert.equal(plan.entries.length, 6);
  assert.equal(plan.rootFirstIndex, 0);
  assert.equal(plan.rootLastIndex, 3);
  // Root visible: c1 (1 + 2 open kids) + c2 (1, collapsed so 0 visible kids) = 4
  assert.equal(plan.rootVisibleCount, 4);

  const [c1, s11, s12, c2, s21, s211] = plan.entries;
  assert.equal(c1.parentIndex, null);
  assert.equal(c1.prevIndex, null);
  assert.equal(c1.nextIndex, 3);
  assert.equal(c1.firstChildIndex, 1);
  assert.equal(c1.lastChildIndex, 2);
  assert.equal(c1.signedCount, 2);
  assert.equal(c1.targetPage, 2); // 1 + offset 1

  assert.equal(s11.parentIndex, 0);
  assert.equal(s11.prevIndex, null);
  assert.equal(s11.nextIndex, 2);
  assert.equal(s11.signedCount, 0);

  assert.equal(s12.parentIndex, 0);
  assert.equal(s12.prevIndex, 1);
  assert.equal(s12.nextIndex, null);

  assert.equal(c2.parentIndex, null);
  assert.equal(c2.prevIndex, 0);
  assert.equal(c2.nextIndex, null);
  assert.equal(c2.firstChildIndex, 4);
  assert.equal(c2.lastChildIndex, 4);
  assert.equal(c2.totalDescendantCount, 2);
  assert.equal(c2.visibleDescendantCount, 2);
  assert.equal(c2.signedCount, -2); // negative because open === false

  assert.equal(s21.parentIndex, 3);
  assert.equal(s21.firstChildIndex, 5);
  assert.equal(s21.lastChildIndex, 5);
  assert.equal(s21.signedCount, 1);

  assert.equal(s211.parentIndex, 4);
  assert.equal(s211.targetPage, 7); // 6 + offset 1
});

test('parseBulkOutline supports indented pipes, Markdown headings, dot leaders, and comments', () => {
  const input = [
    '// Comment line ignored',
    'Chapter 1: Intro | 1',
    '  1.1 Setup | 2',
    '\t\t1.1.1 Deep | 3',
    '# Chapter 2: Guide | 4',
    '## 2.1 Practice ...... 6',
    'Invalid | notanumber',
    'Chapter 3: Overflow | 99',
  ].join('\n');

  const parsed = parseBulkOutline(input, 8, 't');
  assert.equal(parsed.skippedLines, 1);
  assert.equal(parsed.clampedPages, 1);
  assert.equal(parsed.items.length, 6);

  assert.deepEqual(
    parsed.items.map((i) => [i.title, i.level, i.page]),
    [
      ['Chapter 1: Intro', 0, 1],
      ['1.1 Setup', 1, 2],
      ['1.1.1 Deep', 2, 3],
      ['Chapter 2: Guide', 0, 4],
      ['2.1 Practice', 1, 6],
      ['Chapter 3: Overflow', 0, 8],
    ],
  );
});

test('serializeOutlineToText and serializeOutlineToMarkdown round-trip cleanly', () => {
  const text = serializeOutlineToText(SAMPLE_OUTLINE_ITEMS);
  const reParsedText = parseBulkOutline(text, 8, 'rt1');
  assert.equal(reParsedText.skippedLines, 0);
  assert.deepEqual(
    reParsedText.items.map((i) => [i.title, i.level, i.page]),
    SAMPLE_OUTLINE_ITEMS.map((i) => [i.title, i.level, i.page]),
  );

  const md = serializeOutlineToMarkdown(SAMPLE_OUTLINE_ITEMS);
  const reParsedMd = parseBulkOutline(md, 8, 'rt2');
  assert.equal(reParsedMd.skippedLines, 0);
  assert.deepEqual(
    reParsedMd.items.map((i) => [i.title, i.level, i.page]),
    SAMPLE_OUTLINE_ITEMS.map((i) => [i.title, i.level, i.page]),
  );
});

test('exportOutlineJson and importOutlineJson handle valid and invalid payloads', () => {
  const json = exportOutlineJson(SAMPLE_OUTLINE_ITEMS, 'My Handbook');
  const imported = importOutlineJson(json, 8, 'j');
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.docTitle, 'My Handbook');
    assert.equal(imported.items.length, 11);
    assert.equal(imported.items[7].level, 2);
  }

  const badJson = importOutlineJson('{broken', 8);
  assert.deepEqual(badJson, { ok: false, error: 'invalidJson' });

  const badShape = importOutlineJson('{"foo":"bar"}', 8);
  assert.deepEqual(badShape, { ok: false, error: 'invalidShape' });

  const empty = importOutlineJson('[]', 8);
  assert.deepEqual(empty, { ok: false, error: 'empty' });
});

test('filename sanitization, size delta, large file check, and WinAnsi detection', () => {
  assert.equal(buildDefaultOutputFilename('report.pdf'), 'report-bookmarked.pdf');
  assert.equal(buildDefaultOutputFilename(''), 'document-bookmarked.pdf');
  assert.equal(sanitizeOutputFilename('my:bad*name'), 'my-bad-name.pdf');

  assert.deepEqual(computeSizeDelta(1000, 800), {
    deltaBytes: -200,
    fraction: 0.2,
    direction: 'smaller',
  });
  assert.deepEqual(computeSizeDelta(1000, 1250), {
    deltaBytes: 250,
    fraction: 0.25,
    direction: 'larger',
  });
  assert.deepEqual(computeSizeDelta(1000, 1000), {
    deltaBytes: 0,
    fraction: 0,
    direction: 'same',
  });

  assert.equal(isLargePdfFile(LARGE_PDF_THRESHOLD_BYTES - 1), false);
  assert.equal(isLargePdfFile(LARGE_PDF_THRESHOLD_BYTES), true);

  assert.equal(detectNonWinAnsiChars('Chapter 1: Overview — 2026'), false);
  assert.equal(detectNonWinAnsiChars('Chương 1: Giới thiệu'), true);
});
