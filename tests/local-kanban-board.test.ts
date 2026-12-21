import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addColumn,
  addDaysIso,
  BOARD_SCHEMA,
  BOARD_VERSION,
  buildExportFilename,
  canRedo,
  canUndo,
  collectAllTags,
  commitBoard,
  computeBoardMetrics,
  countMatchingCards,
  createBoardFromTemplate,
  createCard,
  createDefaultFilter,
  createEmptyBoard,
  createHistory,
  deleteCard,
  deleteColumn,
  exportBoardCsv,
  exportBoardJson,
  exportBoardMarkdown,
  filterAndSortColumnCards,
  getChecklistProgress,
  importBoardJson,
  isCardOverdue,
  isColumnOverWip,
  isValidDateString,
  MAX_CHECKLIST_ITEMS,
  MAX_COLUMNS,
  MAX_DESCRIPTION_LENGTH,
  MAX_IMPORT_BYTES,
  MAX_TITLE_LENGTH,
  MAX_WIP_LIMIT,
  moveCard,
  moveCardByOffset,
  moveColumn,
  parseTags,
  redoBoard,
  renameBoard,
  toggleChecklistItem,
  undoBoard,
  updateCard,
  updateColumn,
} from '../src/apps/local-kanban-board/kanban.ts';

const REF_DATE = '2026-12-21';

describe('local-kanban-board templates & worked example', () => {
  it('matches exact worked example metrics for Product Launch Sprint', () => {
    const board = createBoardFromTemplate('product-launch', REF_DATE);
    assert.equal(board.schema, BOARD_SCHEMA);
    assert.equal(board.version, BOARD_VERSION);
    assert.equal(board.title, 'Product Launch Sprint');
    assert.equal(board.columns.length, 4);

    const metrics = computeBoardMetrics(board, REF_DATE);
    assert.equal(metrics.totalCards, 8);
    assert.equal(metrics.doneCards, 2);
    assert.equal(metrics.completionRate, 0.25);
    assert.equal(metrics.overdueCount, 1);
    assert.equal(metrics.totalPoints, 31);
    assert.equal(metrics.donePoints, 11);
    assert.equal(metrics.checklistDone, 10);
    assert.equal(metrics.checklistTotal, 17);
    assert.equal(metrics.wipAlertCount, 0);

    assert.deepEqual(metrics.priorityCounts, {
      urgent: 1,
      high: 3,
      medium: 2,
      low: 2,
    });

    assert.deepEqual(
      metrics.columnStats.map((c) => ({
        title: c.title,
        count: c.count,
        wipLimit: c.wipLimit,
        overWip: c.overWip,
      })),
      [
        { title: 'Backlog', count: 2, wipLimit: null, overWip: false },
        { title: 'In Progress', count: 3, wipLimit: 3, overWip: false },
        { title: 'Review', count: 1, wipLimit: 2, overWip: false },
        { title: 'Done', count: 2, wipLimit: null, overWip: false },
      ],
    );

    const overdueCard = board.cards.find((c) => c.id === 'pl-3');
    assert.ok(overdueCard);
    assert.equal(overdueCard.dueDate, '2026-12-20');
    assert.equal(isCardOverdue(overdueCard, REF_DATE, false), true);
  });

  it('loads all three realistic templates and blank board cleanly', () => {
    const personal = createBoardFromTemplate('personal-weekly', REF_DATE);
    const content = createBoardFromTemplate('content-pipeline', REF_DATE);
    const blank = createEmptyBoard('My Sprint', REF_DATE);

    assert.equal(personal.columns.length, 4);
    assert.ok(personal.cards.length >= 5);
    assert.equal(content.columns.length, 4);
    assert.ok(content.cards.length >= 4);
    assert.equal(blank.columns.length, 3);
    assert.equal(blank.cards.length, 0);
  });
});

describe('date & tag utilities', () => {
  it('validates real calendar dates strictly', () => {
    assert.equal(isValidDateString(''), true);
    assert.equal(isValidDateString('2026-12-21'), true);
    assert.equal(isValidDateString('2024-02-29'), true);
    assert.equal(isValidDateString('2025-02-29'), false);
    assert.equal(isValidDateString('2026-13-01'), false);
    assert.equal(isValidDateString('21-12-2026'), false);
    assert.equal(addDaysIso('2026-12-30', 3), '2027-01-02');
  });

  it('deduplicates and trims comma-separated tags', () => {
    assert.deepEqual(
      parseTags('  Frontend, billing , frontend, QA,  , '),
      ['Frontend', 'billing', 'QA'],
    );
    assert.ok(collectAllTags(createBoardFromTemplate('product-launch', REF_DATE)).includes('billing'));
  });
});

describe('column CRUD, ordering, and WIP alerts', () => {
  it('adds, updates, moves, and deletes columns while migrating cards', () => {
    let board = createBoardFromTemplate('product-launch', REF_DATE);
    const addRes = addColumn(board, 'QA Verification', 2, false, REF_DATE);
    assert.equal(addRes.ok, true);
    if (!addRes.ok) return;
    board = addRes.value;
    assert.equal(board.columns.length, 5);
    const qaCol = board.columns[4];

    const badWip = updateColumn(board, qaCol.id, { wipLimit: MAX_WIP_LIMIT + 1 });
    assert.equal(badWip.ok, false);

    const updRes = updateColumn(board, qaCol.id, { title: 'QA Gate', wipLimit: 1 });
    assert.equal(updRes.ok, true);
    if (!updRes.ok) return;
    board = updRes.value;
    assert.equal(board.columns[4].title, 'QA Gate');
    assert.equal(board.columns[4].wipLimit, 1);

    const moveRes = moveColumn(board, qaCol.id, 'left');
    assert.equal(moveRes.ok, true);
    if (!moveRes.ok) return;
    board = moveRes.value;
    assert.equal(board.columns[3].id, qaCol.id);

    const delRes = deleteColumn(board, 'col-review');
    assert.equal(delRes.ok, true);
    if (!delRes.ok) return;
    board = delRes.value;
    // Card pl-6 from deleted Review column migrates to first remaining column (col-backlog)
    const migrated = board.cards.find((c) => c.id === 'pl-6');
    assert.equal(migrated?.columnId, board.columns[0].id);
  });

  it('prevents deleting the last column and enforces column limits', () => {
    let board = createEmptyBoard('Single', REF_DATE);
    board.columns = [{ id: 'only', title: 'Only', wipLimit: null, isDone: false }];
    const delLast = deleteColumn(board, 'only');
    assert.equal(delLast.ok, false);
    if (!delLast.ok) assert.equal(delLast.error.code, 'minOneColumn');

    for (let i = 1; i < MAX_COLUMNS; i += 1) {
      const added = addColumn(board, `Col ${i}`);
      assert.equal(added.ok, true);
      if (added.ok) board = added.value;
    }
    const overflow = addColumn(board, 'Extra');
    assert.equal(overflow.ok, false);
    if (!overflow.ok) assert.equal(overflow.error.code, 'tooManyColumns');
  });

  it('triggers WIP alert when a column exceeds its WIP limit', () => {
    const board = createBoardFromTemplate('product-launch', REF_DATE);
    assert.equal(isColumnOverWip(board, 'col-progress'), false);

    const added = createCard(
      board,
      {
        columnId: 'col-progress',
        title: 'Fourth parallel task',
        priority: 'high',
        estimate: 2,
      },
      REF_DATE,
    );
    assert.equal(added.ok, true);
    if (!added.ok) return;

    assert.equal(isColumnOverWip(added.value, 'col-progress'), true);
    const metrics = computeBoardMetrics(added.value, REF_DATE);
    assert.equal(metrics.wipAlertCount, 1);
  });
});

describe('card CRUD, validation, checklist, and movement', () => {
  it('validates card bounds and rejects invalid input cleanly', () => {
    const board = createBoardFromTemplate('product-launch', REF_DATE);

    const emptyTitle = createCard(board, { columnId: 'col-backlog', title: '   ' });
    assert.equal(emptyTitle.ok, false);
    if (!emptyTitle.ok) assert.equal(emptyTitle.error.code, 'cardTitleEmpty');

    const longTitle = createCard(board, {
      columnId: 'col-backlog',
      title: 'x'.repeat(MAX_TITLE_LENGTH + 1),
    });
    assert.equal(longTitle.ok, false);
    if (!longTitle.ok) assert.equal(longTitle.error.code, 'cardTitleTooLong');

    const longDesc = createCard(board, {
      columnId: 'col-backlog',
      title: 'Valid title',
      description: 'd'.repeat(MAX_DESCRIPTION_LENGTH + 1),
    });
    assert.equal(longDesc.ok, false);
    if (!longDesc.ok) assert.equal(longDesc.error.code, 'descriptionTooLong');

    const badDate = createCard(board, {
      columnId: 'col-backlog',
      title: 'Bad date card',
      dueDate: '2026-02-30',
    });
    assert.equal(badDate.ok, false);
    if (!badDate.ok) assert.equal(badDate.error.code, 'invalidDueDate');

    const tooManySubtasks = createCard(board, {
      columnId: 'col-backlog',
      title: 'Subtask overflow',
      checklist: Array.from({ length: MAX_CHECKLIST_ITEMS + 1 }, (_, i) => ({
        id: `s-${i}`,
        text: `Item ${i}`,
        done: false,
      })),
    });
    assert.equal(tooManySubtasks.ok, false);
    if (!tooManySubtasks.ok) assert.equal(tooManySubtasks.error.code, 'tooManyChecklistItems');
  });

  it('creates, updates, toggles checklist, moves left/right/up/down, and deletes cards', () => {
    let board = createBoardFromTemplate('product-launch', REF_DATE);
    const created = createCard(
      board,
      {
        columnId: 'col-backlog',
        title: 'Write release notes',
        priority: 'high',
        estimate: 3,
        tags: ['docs', 'launch'],
        checklist: [
          { id: 'c1', text: 'Summarize API changes', done: false },
          { id: 'c2', text: 'Add screenshots', done: true },
        ],
      },
      REF_DATE,
    );
    assert.equal(created.ok, true);
    if (!created.ok) return;
    board = created.value;
    const card = board.cards[board.cards.length - 1];
    assert.deepEqual(getChecklistProgress(card), { done: 1, total: 2 });

    const toggled = toggleChecklistItem(board, card.id, 'c1');
    assert.equal(toggled.ok, true);
    if (!toggled.ok) return;
    board = toggled.value;
    assert.deepEqual(
      getChecklistProgress(board.cards.find((c) => c.id === card.id)!),
      { done: 2, total: 2 },
    );

    const movedUp = moveCardByOffset(board, card.id, 'up');
    assert.equal(movedUp.ok, true);
    if (!movedUp.ok) return;
    board = movedUp.value;
    const backlogIds = board.cards
      .filter((c) => c.columnId === 'col-backlog')
      .map((c) => c.id);
    assert.equal(backlogIds[1], card.id);

    const movedRight = moveCardByOffset(board, card.id, 'right');
    assert.equal(movedRight.ok, true);
    if (!movedRight.ok) return;
    board = movedRight.value;
    assert.equal(
      board.cards.find((c) => c.id === card.id)?.columnId,
      'col-progress',
    );

    const movedLeft = moveCardByOffset(board, card.id, 'left');
    assert.equal(movedLeft.ok, true);
    if (!movedLeft.ok) return;
    board = movedLeft.value;
    assert.equal(
      board.cards.find((c) => c.id === card.id)?.columnId,
      'col-backlog',
    );

    const movedDown = moveCardByOffset(board, card.id, 'down');
    assert.equal(movedDown.ok, true);
    if (!movedDown.ok) return;
    board = movedDown.value;

    const updated = updateCard(board, card.id, { title: 'Publish release notes', estimate: 5 });
    assert.equal(updated.ok, true);
    if (!updated.ok) return;
    board = updated.value;
    assert.equal(board.cards.find((c) => c.id === card.id)?.estimate, 5);

    const movedDirect = moveCard(board, card.id, 'col-done', 0);
    assert.equal(movedDirect.ok, true);
    if (!movedDirect.ok) return;
    board = movedDirect.value;
    assert.equal(board.cards.find((c) => c.id === card.id)?.columnId, 'col-done');

    const deleted = deleteCard(board, card.id);
    assert.equal(deleted.ok, true);
    if (!deleted.ok) return;
    assert.equal(deleted.value.cards.some((c) => c.id === card.id), false);
  });
});

describe('undo/redo history', () => {
  it('supports undo, redo, and clears future stack on new commit', () => {
    const initial = createBoardFromTemplate('product-launch', REF_DATE);
    let history = createHistory(initial);
    assert.equal(canUndo(history), false);
    assert.equal(canRedo(history), false);

    const renamed = renameBoard(history.present, 'Sprint 42');
    assert.equal(renamed.ok, true);
    if (!renamed.ok) return;
    history = commitBoard(history, renamed.value);
    assert.equal(history.present.title, 'Sprint 42');
    assert.equal(canUndo(history), true);

    history = undoBoard(history);
    assert.equal(history.present.title, 'Product Launch Sprint');
    assert.equal(canRedo(history), true);

    history = redoBoard(history);
    assert.equal(history.present.title, 'Sprint 42');

    history = undoBoard(history);
    const branched = renameBoard(history.present, 'Sprint 43');
    assert.equal(branched.ok, true);
    if (!branched.ok) return;
    history = commitBoard(history, branched.value);
    assert.equal(canRedo(history), false);
    assert.equal(history.present.title, 'Sprint 43');
  });
});

describe('filtering & sorting', () => {
  it('filters by query, priority, tag, overdueOnly, and sorts cleanly', () => {
    const board = createBoardFromTemplate('product-launch', REF_DATE);

    const overdueFilter = { ...createDefaultFilter(), overdueOnly: true };
    assert.equal(countMatchingCards(board, overdueFilter, REF_DATE), 1);

    const tagFilter = { ...createDefaultFilter(), tag: 'infra' };
    assert.equal(countMatchingCards(board, tagFilter, REF_DATE), 2);

    const queryFilter = { ...createDefaultFilter(), query: 'webhook' };
    assert.equal(countMatchingCards(board, queryFilter, REF_DATE), 1);

    const sortPriority = { ...createDefaultFilter(), sort: 'priority' as const };
    const inProgressSorted = filterAndSortColumnCards(
      board,
      'col-progress',
      sortPriority,
      REF_DATE,
    );
    assert.deepEqual(
      inProgressSorted.map((c) => c.priority),
      ['urgent', 'high', 'medium'],
    );

    const sortDue = { ...createDefaultFilter(), sort: 'dueDate' as const };
    const dueSorted = filterAndSortColumnCards(board, 'col-progress', sortDue, REF_DATE);
    assert.deepEqual(
      dueSorted.map((c) => c.id),
      ['pl-3', 'pl-4', 'pl-5'],
    );
  });
});

describe('JSON, Markdown, and CSV import/export', () => {
  it('round-trips board cleanly through JSON export/import', () => {
    const board = createBoardFromTemplate('product-launch', REF_DATE);
    const json = exportBoardJson(board);
    const restored = importBoardJson(json);
    assert.equal(restored.ok, true);
    if (!restored.ok) return;
    assert.deepEqual(restored.value, board);
  });

  it('rejects malformed, oversized, wrong-schema, and corrupted JSON backups', () => {
    const badJson = importBoardJson('{not json');
    assert.equal(badJson.ok, false);
    if (!badJson.ok) assert.equal(badJson.error.code, 'importInvalidJson');

    const tooLarge = importBoardJson(' '.repeat(MAX_IMPORT_BYTES + 10));
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.error.code, 'importTooLarge');

    const wrongSchema = importBoardJson(JSON.stringify({ schema: 'other', version: 1 }));
    assert.equal(wrongSchema.ok, false);
    if (!wrongSchema.ok) assert.equal(wrongSchema.error.code, 'importInvalidSchema');

    const badVersion = importBoardJson(
      JSON.stringify({ schema: BOARD_SCHEMA, version: 99 }),
    );
    assert.equal(badVersion.ok, false);
    if (!badVersion.ok) assert.equal(badVersion.error.code, 'importUnsupportedVersion');

    const danglingCol = createBoardFromTemplate('product-launch', REF_DATE);
    danglingCol.cards[0].columnId = 'missing-col';
    const resDangling = importBoardJson(exportBoardJson(danglingCol));
    assert.equal(resDangling.ok, false);
    if (!resDangling.ok) assert.equal(resDangling.error.code, 'importInvalidData');

    const duplicateIds = createBoardFromTemplate('product-launch', REF_DATE);
    duplicateIds.cards[1].id = duplicateIds.cards[0].id;
    const resDup = importBoardJson(exportBoardJson(duplicateIds));
    assert.equal(resDup.ok, false);
    if (!resDup.ok) assert.equal(resDup.error.code, 'importInvalidData');
  });

  it('exports Markdown checklist and formula-safe RFC 4180 CSV', () => {
    let board = createBoardFromTemplate('product-launch', REF_DATE);
    const risky = createCard(
      board,
      {
        columnId: 'col-backlog',
        title: '=SUM(A1:A2), "quoted"',
        description: 'Line 1\nLine 2',
      },
      REF_DATE,
    );
    assert.equal(risky.ok, true);
    if (!risky.ok) return;
    board = risky.value;

    const md = exportBoardMarkdown(board, REF_DATE);
    assert.ok(md.includes('# Product Launch Sprint'));
    assert.ok(md.includes('## In Progress [WIP 3/3]'));
    assert.ok(md.includes('(OVERDUE)'));
    assert.ok(md.includes('- [x] Test failed card webhook'));

    const csv = exportBoardCsv(board, REF_DATE);
    assert.ok(csv.startsWith('Column,Title,Priority,Estimate,Due Date,Overdue,Tags,Checklist,Description\r\n'));
    assert.ok(csv.includes('"\'=SUM(A1:A2), ""quoted"""'));

    assert.equal(buildExportFilename('Sprint Ra Mắt Sản Phẩm!', 'json'), 'sprint-ra-mat-san-pham.json');
  });
});
