import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_HISTORY,
  MAX_IMPORT_BYTES,
  MAX_TASKS,
  analyzeFocusHealth,
  canRedo,
  canUndo,
  clearCompletedTasks,
  collectUniqueTags,
  computePriorityScore,
  createHistory,
  createTask,
  deleteTask,
  exportSummaryText,
  exportToCsv,
  exportToJson,
  exportToMarkdown,
  filterTasks,
  formatMinutesCompact,
  getTemplateTasks,
  importFromJson,
  isValidIsoDate,
  moveTaskToQuadrant,
  pushHistory,
  redoHistory,
  sanitizeTag,
  sortTasksForQuadrant,
  suggestQuadrant,
  toggleTaskDone,
  undoHistory,
  updateTask,
  type ExportLabels,
} from '../src/apps/eisenhower-priority-matrix/matrix.ts';

const SAMPLE_LABELS: ExportLabels = {
  title: 'Eisenhower Priority Matrix',
  quadrantNames: {
    q1: 'Do First',
    q2: 'Schedule',
    q3: 'Delegate',
    q4: 'Eliminate',
  },
  healthScoreLabel: 'Focus health',
  statusLabel: 'Status',
  statusNames: {
    optimal: 'Optimal',
    balanced: 'Balanced',
    firefighting: 'Firefighting',
    drifting: 'Drifting',
    empty: 'All clear',
  },
  openTasksLabel: 'Open tasks',
  openMinutesLabel: 'Open time',
  firefightingWarning: 'Firefighting overload',
  scorePrefix: 'Score',
  estimateUnit: 'm',
  duePrefix: 'Due',
  emptyQuadrant: 'No tasks',
};

describe('Eisenhower Priority Matrix — worked example & templates', () => {
  it('matches the worked example for Founder Week Reset (minutes & count)', () => {
    const tasks = getTemplateTasks('founder');
    assert.equal(tasks.length, 8);

    const byMinutes = analyzeFocusHealth(tasks, 'minutes');
    assert.equal(byMinutes.openTasks, 8);
    assert.equal(byMinutes.doneTasks, 0);
    assert.equal(byMinutes.openMinutes, 360);
    assert.equal(byMinutes.quadrants.q1.openCount, 2);
    assert.equal(byMinutes.quadrants.q1.openMinutes, 90);
    assert.equal(byMinutes.quadrants.q2.openCount, 3);
    assert.equal(byMinutes.quadrants.q2.openMinutes, 180);
    assert.equal(byMinutes.quadrants.q3.openCount, 2);
    assert.equal(byMinutes.quadrants.q3.openMinutes, 60);
    assert.equal(byMinutes.quadrants.q4.openCount, 1);
    assert.equal(byMinutes.quadrants.q4.openMinutes, 30);

    assert.equal(byMinutes.firefightingRatio, 0.25);
    assert.equal(byMinutes.strategicRatio, 0.5);
    assert.equal(byMinutes.firefightingOverload, false);
    assert.equal(byMinutes.healthScore, 68);
    assert.equal(byMinutes.status, 'optimal');

    const byCount = analyzeFocusHealth(tasks, 'count');
    assert.equal(byCount.firefightingRatio, 0.25);
    assert.equal(byCount.strategicRatio, 0.375);
    assert.equal(byCount.noiseRatio, 0.25);
    assert.equal(byCount.clutterRatio, 0.125);
    assert.equal(byCount.firefightingOverload, false);
    assert.equal(byCount.healthScore, 58);
    assert.equal(byCount.status, 'balanced');
  });

  it('loads all 3 starter templates with unique IDs and valid dates', () => {
    for (const id of ['founder', 'sprint', 'personal'] as const) {
      const tasks = getTemplateTasks(id);
      assert.equal(tasks.length, 8);
      const ids = new Set(tasks.map((t) => t.id));
      assert.equal(ids.size, tasks.length);
      for (const t of tasks) {
        assert.ok(isValidIsoDate(t.dueDate));
      }
    }

    const sprint = getTemplateTasks('sprint');
    const sprintHealth = analyzeFocusHealth(sprint, 'minutes');
    assert.equal(sprintHealth.doneTasks, 1);
    assert.equal(sprintHealth.firefightingOverload, true);
    assert.equal(sprintHealth.status, 'firefighting');
  });
});

describe('Urgency × Importance scoring & quadrant suggestion', () => {
  it('computes priority scores and maps boundaries accurately', () => {
    assert.equal(computePriorityScore(5, 5), 25);
    assert.equal(computePriorityScore(2, 4), 8);
    assert.equal(computePriorityScore(1, 1), 1);

    assert.equal(suggestQuadrant(3, 3), 'q1');
    assert.equal(suggestQuadrant(2, 3), 'q2');
    assert.equal(suggestQuadrant(3, 2), 'q3');
    assert.equal(suggestQuadrant(2, 2), 'q4');
  });
});

describe('Task CRUD & validation bounds', () => {
  it('creates, updates, toggles, deletes, and clears completed tasks', () => {
    const base = getTemplateTasks('founder');
    const created = createTask(base, {
      title: '  Review board deck  ',
      quadrant: 'q2',
      estimateMin: 45,
      tag: '##Board',
      dueDate: '2026-12-31',
      notes: 'Include churn chart',
    }, 'custom-1');
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.value.length, 9);
    const added = created.value.find((t) => t.id === 'custom-1');
    assert.ok(added);
    assert.equal(added.title, 'Review board deck');
    assert.equal(added.tag, 'Board');

    const updated = updateTask(created.value, 'custom-1', {
      title: 'Finalize board deck',
      urgency: 4,
      importance: 5,
      estimateMin: 60,
    });
    assert.equal(updated.ok, true);
    if (!updated.ok) return;
    assert.equal(updated.value.find((t) => t.id === 'custom-1')?.estimateMin, 60);

    const toggled = toggleTaskDone(updated.value, 'custom-1');
    assert.equal(toggled.ok, true);
    if (!toggled.ok) return;
    assert.equal(toggled.value.find((t) => t.id === 'custom-1')?.done, true);

    const cleared = clearCompletedTasks(toggled.value);
    assert.equal(cleared.length, 8);

    const deleted = deleteTask(cleared, 'f-1');
    assert.equal(deleted.ok, true);
    if (!deleted.ok) return;
    assert.equal(deleted.value.length, 7);
  });

  it('rejects invalid titles, scores, estimates, dates, tags, notes, and overflow', () => {
    const empty = createTask([], { title: '   ', quadrant: 'q1' });
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'EMPTY_TITLE');

    const longTitle = createTask([], { title: 'a'.repeat(121), quadrant: 'q1' });
    assert.equal(longTitle.ok, false);
    if (!longTitle.ok) assert.equal(longTitle.error, 'TITLE_TOO_LONG');

    const badScore = createTask([], { title: 'Valid', quadrant: 'q1', urgency: 6 });
    assert.equal(badScore.ok, false);
    if (!badScore.ok) assert.equal(badScore.error, 'INVALID_SCORE');

    const badEstimate = createTask([], { title: 'Valid', quadrant: 'q1', estimateMin: 2 });
    assert.equal(badEstimate.ok, false);
    if (!badEstimate.ok) assert.equal(badEstimate.error, 'INVALID_ESTIMATE');

    const badDate = createTask([], { title: 'Valid', quadrant: 'q1', dueDate: '2026-02-30' });
    assert.equal(badDate.ok, false);
    if (!badDate.ok) assert.equal(badDate.error, 'INVALID_DATE');

    const badTag = createTask([], { title: 'Valid', quadrant: 'q1', tag: 't'.repeat(33) });
    assert.equal(badTag.ok, false);
    if (!badTag.ok) assert.equal(badTag.error, 'TAG_TOO_LONG');

    const badNotes = createTask([], { title: 'Valid', quadrant: 'q1', notes: 'n'.repeat(401) });
    assert.equal(badNotes.ok, false);
    if (!badNotes.ok) assert.equal(badNotes.error, 'NOTES_TOO_LONG');

    let full = [] as ReturnType<typeof getTemplateTasks>;
    for (let i = 0; i < MAX_TASKS; i += 1) {
      const r = createTask(full, { title: `Task ${i}`, quadrant: 'q2' }, `id-${i}`);
      assert.equal(r.ok, true);
      if (r.ok) full = r.value;
    }
    const overflow = createTask(full, { title: 'One too many', quadrant: 'q2' });
    assert.equal(overflow.ok, false);
    if (!overflow.ok) assert.equal(overflow.error, 'MAX_TASKS_REACHED');

    const missing = deleteTask([], 'nope');
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.error, 'TASK_NOT_FOUND');
  });
});

describe('Move across quadrants & reordering', () => {
  it('moves a task to another quadrant and adjusts scores consistently', () => {
    const base = getTemplateTasks('founder');
    const moved = moveTaskToQuadrant(base, 'f-2', 'q2');
    assert.equal(moved.ok, true);
    if (!moved.ok) return;
    const item = moved.value.find((t) => t.id === 'f-2');
    assert.ok(item);
    assert.equal(item.quadrant, 'q2');
    assert.ok(item.urgency <= 2);
    assert.ok(item.importance >= 3);

    const movedToQ4 = moveTaskToQuadrant(moved.value, 'f-2', 'q4');
    assert.equal(movedToQ4.ok, true);
    if (!movedToQ4.ok) return;
    const q4Item = movedToQ4.value.find((t) => t.id === 'f-2');
    assert.ok(q4Item);
    assert.equal(q4Item.quadrant, 'q4');
    assert.ok(q4Item.urgency <= 2);
    assert.ok(q4Item.importance <= 2);
  });

  it('reorders a task before a target card', () => {
    const base = getTemplateTasks('founder');
    const moved = moveTaskToQuadrant(base, 'f-5', 'q2', 'f-3');
    assert.equal(moved.ok, true);
    if (!moved.ok) return;
    const manual = sortTasksForQuadrant(moved.value, 'q2', 'manual');
    assert.equal(manual[0]?.id, 'f-5');
    assert.equal(manual[1]?.id, 'f-3');
  });
});

describe('Undo / Redo history stack', () => {
  it('tracks undo, redo, branch reset, and caps history depth', () => {
    const initial = getTemplateTasks('personal');
    let h = createHistory(initial);
    assert.equal(canUndo(h), false);
    assert.equal(canRedo(h), false);

    const step1 = toggleTaskDone(h.present, 'p-1');
    assert.equal(step1.ok, true);
    if (!step1.ok) return;
    h = pushHistory(h, step1.value);
    assert.equal(canUndo(h), true);
    assert.equal(h.present.find((t) => t.id === 'p-1')?.done, true);

    h = undoHistory(h);
    assert.equal(canUndo(h), false);
    assert.equal(canRedo(h), true);
    assert.equal(h.present.find((t) => t.id === 'p-1')?.done, false);

    h = redoHistory(h);
    assert.equal(canUndo(h), true);
    assert.equal(canRedo(h), false);
    assert.equal(h.present.find((t) => t.id === 'p-1')?.done, true);

    h = undoHistory(h);
    const branch = deleteTask(h.present, 'p-8');
    assert.equal(branch.ok, true);
    if (!branch.ok) return;
    h = pushHistory(h, branch.value);
    assert.equal(canRedo(h), false);

    for (let i = 0; i < MAX_HISTORY + 10; i += 1) {
      h = pushHistory(h, h.present);
    }
    assert.equal(h.past.length, MAX_HISTORY);
  });
});

describe('Focus health analyzer edge cases', () => {
  it('handles empty, drifting, and heavy firefighting overload', () => {
    const empty = analyzeFocusHealth([], 'minutes');
    assert.equal(empty.status, 'empty');
    assert.equal(empty.healthScore, 0);
    assert.equal(empty.firefightingOverload, false);

    const allQ1 = createTask([], { title: 'Fire', quadrant: 'q1', estimateMin: 60 }, 'q1-only');
    assert.equal(allQ1.ok, true);
    if (!allQ1.ok) return;
    const fire = analyzeFocusHealth(allQ1.value, 'minutes');
    assert.equal(fire.firefightingOverload, true);
    assert.equal(fire.status, 'firefighting');
    assert.equal(fire.healthScore, 25); // 55 - round(0.6 * 50) = 25

    const drifting = [
      { id: 'd1', title: 'Noise', quadrant: 'q3' as const, urgency: 4, importance: 2, estimateMin: 60, dueDate: '', tag: '', done: false, notes: '', createdOrder: 1 },
      { id: 'd2', title: 'Clutter', quadrant: 'q4' as const, urgency: 1, importance: 1, estimateMin: 40, dueDate: '', tag: '', done: false, notes: '', createdOrder: 2 },
    ];
    const driftReport = analyzeFocusHealth(drifting, 'minutes');
    assert.equal(driftReport.status, 'drifting');
    assert.equal(driftReport.healthScore, 15);
  });
});

describe('Filter, sort, tags & formatting helpers', () => {
  it('filters by query, tag, and completion status and sorts correctly', () => {
    const tasks = getTemplateTasks('sprint');
    assert.deepEqual(
      collectUniqueTags(tasks),
      ['Architecture', 'Backend', 'Frontend', 'Infra', 'Misc', 'Ops', 'Quality', 'Security'],
    );
    assert.equal(filterTasks(tasks, '', '', true).length, 7);
    assert.equal(filterTasks(tasks, 'auth', '', false).length, 1);
    assert.equal(filterTasks(tasks, '', 'ops', false).length, 1);

    const byEst = sortTasksForQuadrant(tasks, 'q1', 'estimate');
    assert.equal(byEst[0]?.id, 's-1');
    const byDue = sortTasksForQuadrant(tasks, 'q2', 'due');
    assert.equal(byDue[0]?.id, 's-4');

    assert.equal(sanitizeTag('  ##Deep   Work '), 'Deep Work');
    assert.equal(formatMinutesCompact(0), '0m');
    assert.equal(formatMinutesCompact(45), '45m');
    assert.equal(formatMinutesCompact(60), '1h');
    assert.equal(formatMinutesCompact(95), '1h 35m');
    assert.equal(isValidIsoDate(''), true);
    assert.equal(isValidIsoDate('2026-12-21'), true);
    assert.equal(isValidIsoDate('2026-02-29'), false);
    assert.equal(isValidIsoDate('2024-02-29'), true);
  });
});

describe('JSON backup/restore, Markdown, CSV & Summary exporters', () => {
  it('round-trips JSON backup and validates corrupt or oversized payloads', () => {
    const tasks = getTemplateTasks('founder');
    const json = exportToJson(tasks, '2026-12-21T00:00:00.000Z');
    const restored = importFromJson(json);
    assert.equal(restored.ok, true);
    if (!restored.ok) return;
    assert.equal(restored.value.length, tasks.length);
    assert.deepEqual(restored.value, tasks);

    const badJson = importFromJson('{not json');
    assert.equal(badJson.ok, false);
    if (!badJson.ok) assert.equal(badJson.error, 'INVALID_JSON');

    const badVersion = importFromJson(JSON.stringify({ version: 2, tasks: [] }));
    assert.equal(badVersion.ok, false);
    if (!badVersion.ok) assert.equal(badVersion.error, 'INVALID_BACKUP_SCHEMA');

    const huge = importFromJson('x'.repeat(MAX_IMPORT_BYTES + 1));
    assert.equal(huge.ok, false);
    if (!huge.ok) assert.equal(huge.error, 'BACKUP_TOO_LARGE');

    const dupIds = JSON.stringify({
      version: 1,
      tasks: [
        { id: 'dup', title: 'One', quadrant: 'q1', urgency: 4, importance: 4, estimateMin: 30, dueDate: '', tag: '', done: false, notes: '' },
        { id: 'dup', title: 'Two', quadrant: 'q2', urgency: 2, importance: 4, estimateMin: 30, dueDate: '', tag: '', done: false, notes: '' },
      ],
    });
    const deduped = importFromJson(dupIds);
    assert.equal(deduped.ok, true);
    if (!deduped.ok) return;
    assert.notEqual(deduped.value[0]?.id, deduped.value[1]?.id);
  });

  it('exports formula-safe CSV, Markdown checklists, and executive summary', () => {
    const created = createTask([], {
      title: '=SUM(A1:A2), "Quoted"',
      quadrant: 'q1',
      estimateMin: 30,
      dueDate: '2026-12-25',
      tag: 'Audit',
      notes: 'Line 1\nLine 2',
    }, 't-1');
    assert.equal(created.ok, true);
    if (!created.ok) return;

    const csv = exportToCsv(created.value);
    assert.ok(csv.includes('"\'=SUM(A1:A2), ""Quoted"""'));
    assert.ok(csv.includes('"Line 1\nLine 2"'));

    const md = exportToMarkdown(created.value, SAMPLE_LABELS);
    assert.ok(md.includes('## Q1 — Do First'));
    assert.ok(md.includes('- [ ] =SUM(A1:A2), "Quoted" (Score 25 · 30m · Due 2026-12-25 · #Audit)'));
    assert.ok(md.includes('## Q2 — Schedule\n- _No tasks_'));

    const health = analyzeFocusHealth(created.value, 'minutes');
    const summary = exportSummaryText(created.value, health, SAMPLE_LABELS);
    assert.ok(summary.includes('Focus health: 25/100 (Firefighting)'));
    assert.ok(summary.includes('⚠ Firefighting overload'));
  });
});
