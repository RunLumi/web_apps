export type QuadrantId = 'q1' | 'q2' | 'q3' | 'q4';

export type TemplateId = 'founder' | 'sprint' | 'personal';

export type SortMode = 'score' | 'estimate' | 'due' | 'manual';

export type FocusMetric = 'minutes' | 'count';

export type FocusHealthStatus = 'optimal' | 'balanced' | 'firefighting' | 'drifting' | 'empty';

export type MatrixErrorCode =
  | 'EMPTY_TITLE'
  | 'TITLE_TOO_LONG'
  | 'INVALID_QUADRANT'
  | 'INVALID_SCORE'
  | 'INVALID_ESTIMATE'
  | 'INVALID_DATE'
  | 'TAG_TOO_LONG'
  | 'NOTES_TOO_LONG'
  | 'MAX_TASKS_REACHED'
  | 'TASK_NOT_FOUND'
  | 'INVALID_JSON'
  | 'INVALID_BACKUP_SCHEMA'
  | 'BACKUP_TOO_LARGE';

export type Result<T> = { ok: true; value: T } | { ok: false; error: MatrixErrorCode };

export type QuadrantMeta = {
  id: QuadrantId;
  code: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  urgent: boolean;
  important: boolean;
  color: string;
  tint: string;
  borderTint: string;
};

export type MatrixTask = {
  id: string;
  title: string;
  quadrant: QuadrantId;
  urgency: number;
  importance: number;
  estimateMin: number;
  dueDate: string;
  tag: string;
  done: boolean;
  notes: string;
  createdOrder: number;
};

export type TaskDraft = {
  title: string;
  quadrant: QuadrantId;
  urgency?: number;
  importance?: number;
  estimateMin?: number;
  dueDate?: string;
  tag?: string;
  notes?: string;
  done?: boolean;
};

export type TaskPatch = Partial<Omit<MatrixTask, 'id' | 'createdOrder'>>;

export type HistoryState = {
  past: MatrixTask[][];
  present: MatrixTask[];
  future: MatrixTask[][];
};

export type QuadrantStat = {
  id: QuadrantId;
  count: number;
  openCount: number;
  doneCount: number;
  minutes: number;
  openMinutes: number;
  countRatio: number;
  minuteRatio: number;
};

export type FocusHealthReport = {
  metric: FocusMetric;
  totalTasks: number;
  openTasks: number;
  doneTasks: number;
  totalMinutes: number;
  openMinutes: number;
  quadrants: Record<QuadrantId, QuadrantStat>;
  strategicRatio: number;
  firefightingRatio: number;
  noiseRatio: number;
  clutterRatio: number;
  firefightingOverload: boolean;
  healthScore: number;
  status: FocusHealthStatus;
};

export type ExportLabels = {
  title: string;
  quadrantNames: Record<QuadrantId, string>;
  healthScoreLabel: string;
  statusLabel: string;
  statusNames: Record<FocusHealthStatus, string>;
  openTasksLabel: string;
  openMinutesLabel: string;
  firefightingWarning: string;
  scorePrefix: string;
  estimateUnit: string;
  duePrefix: string;
  emptyQuadrant: string;
};

export type TemplateTaskSpec = {
  id: string;
  titleKey: string;
  defaultTitle: string;
  quadrant: QuadrantId;
  urgency: number;
  importance: number;
  estimateMin: number;
  dueDate: string;
  tagKey: string;
  defaultTag: string;
  done: boolean;
  notesKey?: string;
  defaultNotes?: string;
};

export const QUADRANTS: readonly QuadrantId[] = ['q1', 'q2', 'q3', 'q4'];

export const TEMPLATE_IDS: readonly TemplateId[] = ['founder', 'sprint', 'personal'];

export const QUADRANT_META: Record<QuadrantId, QuadrantMeta> = {
  q1: {
    id: 'q1',
    code: 'Q1',
    urgent: true,
    important: true,
    color: '#c93b3b',
    tint: 'rgba(201, 59, 59, 0.08)',
    borderTint: 'rgba(201, 59, 59, 0.32)',
  },
  q2: {
    id: 'q2',
    code: 'Q2',
    urgent: false,
    important: true,
    color: '#1b8a6b',
    tint: 'rgba(27, 138, 107, 0.09)',
    borderTint: 'rgba(27, 138, 107, 0.34)',
  },
  q3: {
    id: 'q3',
    code: 'Q3',
    urgent: true,
    important: false,
    color: '#b87a14',
    tint: 'rgba(184, 122, 20, 0.09)',
    borderTint: 'rgba(184, 122, 20, 0.32)',
  },
  q4: {
    id: 'q4',
    code: 'Q4',
    urgent: false,
    important: false,
    color: '#5f6f7f',
    tint: 'rgba(95, 111, 127, 0.09)',
    borderTint: 'rgba(95, 111, 127, 0.28)',
  },
};

export const MAX_TASKS = 120;
export const MAX_TITLE_LENGTH = 120;
export const MAX_TAG_LENGTH = 32;
export const MAX_NOTES_LENGTH = 400;
export const MIN_SCORE = 1;
export const MAX_SCORE = 5;
export const MIN_ESTIMATE_MIN = 5;
export const MAX_ESTIMATE_MIN = 960;
export const DEFAULT_ESTIMATE_MIN = 30;
export const MAX_HISTORY = 40;
export const FIREFIGHTING_WARN_RATIO = 0.4;
export const BACKUP_APP_ID = 'eisenhower-priority-matrix';
export const BACKUP_VERSION = 1;
export const MAX_IMPORT_BYTES = 250_000;

export const SCORE_OPTIONS: readonly number[] = [1, 2, 3, 4, 5];
export const ESTIMATE_PRESETS: readonly number[] = [15, 30, 45, 60, 90, 120, 180];

export const TEMPLATE_SPECS: Record<TemplateId, readonly TemplateTaskSpec[]> = {
  founder: [
    {
      id: 'f-1',
      titleKey: 'tplFounder1',
      defaultTitle: 'Approve Q4 payroll & tax remittance',
      quadrant: 'q1',
      urgency: 5,
      importance: 5,
      estimateMin: 30,
      dueDate: '2026-12-22',
      tagKey: 'tagFinance',
      defaultTag: 'Finance',
      done: false,
    },
    {
      id: 'f-2',
      titleKey: 'tplFounder2',
      defaultTitle: 'Resolve EU checkout webhook timeout',
      quadrant: 'q1',
      urgency: 5,
      importance: 5,
      estimateMin: 60,
      dueDate: '2026-12-21',
      tagKey: 'tagProduct',
      defaultTag: 'Product',
      done: false,
    },
    {
      id: 'f-3',
      titleKey: 'tplFounder3',
      defaultTitle: 'Draft 2027 annual strategy memo',
      quadrant: 'q2',
      urgency: 2,
      importance: 5,
      estimateMin: 90,
      dueDate: '2026-12-28',
      tagKey: 'tagStrategy',
      defaultTag: 'Strategy',
      done: false,
    },
    {
      id: 'f-4',
      titleKey: 'tplFounder4',
      defaultTitle: 'Design onboarding retention sprint',
      quadrant: 'q2',
      urgency: 2,
      importance: 4,
      estimateMin: 60,
      dueDate: '2026-12-30',
      tagKey: 'tagProduct',
      defaultTag: 'Product',
      done: false,
    },
    {
      id: 'f-5',
      titleKey: 'tplFounder5',
      defaultTitle: 'Prepare 1:1 career coaching notes',
      quadrant: 'q2',
      urgency: 1,
      importance: 4,
      estimateMin: 30,
      dueDate: '2026-12-29',
      tagKey: 'tagTeam',
      defaultTag: 'Team',
      done: false,
    },
    {
      id: 'f-6',
      titleKey: 'tplFounder6',
      defaultTitle: 'Book travel for January summit',
      quadrant: 'q3',
      urgency: 4,
      importance: 2,
      estimateMin: 30,
      dueDate: '2026-12-24',
      tagKey: 'tagOps',
      defaultTag: 'Ops',
      done: false,
    },
    {
      id: 'f-7',
      titleKey: 'tplFounder7',
      defaultTitle: 'Format partner deck appendix slides',
      quadrant: 'q3',
      urgency: 3,
      importance: 2,
      estimateMin: 30,
      dueDate: '2026-12-23',
      tagKey: 'tagSales',
      defaultTag: 'Sales',
      done: false,
    },
    {
      id: 'f-8',
      titleKey: 'tplFounder8',
      defaultTitle: 'Audit unused Slack emoji packs',
      quadrant: 'q4',
      urgency: 1,
      importance: 1,
      estimateMin: 30,
      dueDate: '',
      tagKey: 'tagMisc',
      defaultTag: 'Misc',
      done: false,
    },
  ],
  sprint: [
    {
      id: 's-1',
      titleKey: 'tplSprint1',
      defaultTitle: 'Patch auth token refresh regression',
      quadrant: 'q1',
      urgency: 5,
      importance: 5,
      estimateMin: 90,
      dueDate: '2026-12-21',
      tagKey: 'tagSecurity',
      defaultTag: 'Security',
      done: false,
    },
    {
      id: 's-2',
      titleKey: 'tplSprint2',
      defaultTitle: 'Restore nightly backup alert pipeline',
      quadrant: 'q1',
      urgency: 5,
      importance: 4,
      estimateMin: 60,
      dueDate: '2026-12-22',
      tagKey: 'tagInfra',
      defaultTag: 'Infra',
      done: false,
    },
    {
      id: 's-3',
      titleKey: 'tplSprint3',
      defaultTitle: 'Unblock payment retry queue backlog',
      quadrant: 'q1',
      urgency: 4,
      importance: 5,
      estimateMin: 45,
      dueDate: '2026-12-22',
      tagKey: 'tagBackend',
      defaultTag: 'Backend',
      done: false,
    },
    {
      id: 's-4',
      titleKey: 'tplSprint4',
      defaultTitle: 'Write ADR for multi-region cache',
      quadrant: 'q2',
      urgency: 2,
      importance: 5,
      estimateMin: 60,
      dueDate: '2026-12-29',
      tagKey: 'tagArch',
      defaultTag: 'Architecture',
      done: false,
    },
    {
      id: 's-5',
      titleKey: 'tplSprint5',
      defaultTitle: 'Add end-to-end checkout smoke suite',
      quadrant: 'q2',
      urgency: 2,
      importance: 4,
      estimateMin: 90,
      dueDate: '2026-12-30',
      tagKey: 'tagQuality',
      defaultTag: 'Quality',
      done: false,
    },
    {
      id: 's-6',
      titleKey: 'tplSprint6',
      defaultTitle: 'Export CSV stats for marketing sync',
      quadrant: 'q3',
      urgency: 4,
      importance: 2,
      estimateMin: 20,
      dueDate: '2026-12-23',
      tagKey: 'tagOps',
      defaultTag: 'Ops',
      done: false,
    },
    {
      id: 's-7',
      titleKey: 'tplSprint7',
      defaultTitle: 'Rename staging banner label for demo',
      quadrant: 'q3',
      urgency: 3,
      importance: 1,
      estimateMin: 15,
      dueDate: '2026-12-23',
      tagKey: 'tagFrontend',
      defaultTag: 'Frontend',
      done: true,
    },
    {
      id: 's-8',
      titleKey: 'tplSprint8',
      defaultTitle: 'Restyle internal status footer font',
      quadrant: 'q4',
      urgency: 1,
      importance: 1,
      estimateMin: 30,
      dueDate: '',
      tagKey: 'tagMisc',
      defaultTag: 'Misc',
      done: false,
    },
  ],
  personal: [
    {
      id: 'p-1',
      titleKey: 'tplPersonal1',
      defaultTitle: 'Pay electricity and fiber internet bill',
      quadrant: 'q1',
      urgency: 5,
      importance: 4,
      estimateMin: 15,
      dueDate: '2026-12-22',
      tagKey: 'tagFinance',
      defaultTag: 'Finance',
      done: false,
    },
    {
      id: 'p-2',
      titleKey: 'tplPersonal2',
      defaultTitle: 'Schedule annual dental check-up',
      quadrant: 'q2',
      urgency: 2,
      importance: 5,
      estimateMin: 15,
      dueDate: '2026-12-28',
      tagKey: 'tagHealth',
      defaultTag: 'Health',
      done: false,
    },
    {
      id: 'p-3',
      titleKey: 'tplPersonal3',
      defaultTitle: 'Plan Q1 emergency fund transfers',
      quadrant: 'q2',
      urgency: 1,
      importance: 5,
      estimateMin: 45,
      dueDate: '2026-12-30',
      tagKey: 'tagFinance',
      defaultTag: 'Finance',
      done: false,
    },
    {
      id: 'p-4',
      titleKey: 'tplPersonal4',
      defaultTitle: 'Strength & mobility workout session',
      quadrant: 'q2',
      urgency: 2,
      importance: 4,
      estimateMin: 60,
      dueDate: '2026-12-24',
      tagKey: 'tagHealth',
      defaultTag: 'Health',
      done: false,
    },
    {
      id: 'p-5',
      titleKey: 'tplPersonal5',
      defaultTitle: 'Confirm courier pickup window',
      quadrant: 'q3',
      urgency: 4,
      importance: 2,
      estimateMin: 15,
      dueDate: '2026-12-22',
      tagKey: 'tagHome',
      defaultTag: 'Home',
      done: false,
    },
    {
      id: 'p-6',
      titleKey: 'tplPersonal6',
      defaultTitle: 'Renew parking pass online',
      quadrant: 'q3',
      urgency: 3,
      importance: 2,
      estimateMin: 20,
      dueDate: '2026-12-25',
      tagKey: 'tagHome',
      defaultTag: 'Home',
      done: false,
    },
    {
      id: 'p-7',
      titleKey: 'tplPersonal7',
      defaultTitle: 'Sort duplicate desktop screenshots',
      quadrant: 'q4',
      urgency: 1,
      importance: 1,
      estimateMin: 25,
      dueDate: '',
      tagKey: 'tagMisc',
      defaultTag: 'Misc',
      done: false,
    },
    {
      id: 'p-8',
      titleKey: 'tplPersonal8',
      defaultTitle: 'Browse new phone wallpaper packs',
      quadrant: 'q4',
      urgency: 1,
      importance: 1,
      estimateMin: 15,
      dueDate: '',
      tagKey: 'tagMisc',
      defaultTag: 'Misc',
      done: false,
    },
  ],
};

let fallbackSeq = 1;

function nextTaskId(existing: readonly MatrixTask[]): string {
  const taken = new Set(existing.map((t) => t.id));
  while (taken.has(`task-${fallbackSeq}`)) {
    fallbackSeq += 1;
  }
  const id = `task-${fallbackSeq}`;
  fallbackSeq += 1;
  return id;
}

function nextCreatedOrder(existing: readonly MatrixTask[]): number {
  let maxOrder = 0;
  for (const t of existing) {
    if (t.createdOrder > maxOrder) maxOrder = t.createdOrder;
  }
  return maxOrder + 1;
}

export function cloneTasks(tasks: readonly MatrixTask[]): MatrixTask[] {
  return tasks.map((t) => ({ ...t }));
}

export function isQuadrantId(value: unknown): value is QuadrantId {
  return value === 'q1' || value === 'q2' || value === 'q3' || value === 'q4';
}

export function isValidScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_SCORE && value <= MAX_SCORE;
}

export function isValidEstimate(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= MIN_ESTIMATE_MIN &&
    value <= MAX_ESTIMATE_MIN
  );
}

export function isValidIsoDate(value: string): boolean {
  if (value === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yStr, mStr, dStr] = value.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(y, m - 1, d));
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === m - 1 &&
    probe.getUTCDate() === d
  );
}

export function defaultScoresForQuadrant(quadrant: QuadrantId): { urgency: number; importance: number } {
  if (quadrant === 'q1') return { urgency: 5, importance: 5 };
  if (quadrant === 'q2') return { urgency: 2, importance: 5 };
  if (quadrant === 'q3') return { urgency: 4, importance: 2 };
  return { urgency: 1, importance: 1 };
}

export function adjustScoresForQuadrant(
  urgency: number,
  importance: number,
  target: QuadrantId,
): { urgency: number; importance: number } {
  const meta = QUADRANT_META[target];
  const nextUrgency = meta.urgent
    ? Math.max(3, Math.min(MAX_SCORE, urgency))
    : Math.max(MIN_SCORE, Math.min(2, urgency));
  const nextImportance = meta.important
    ? Math.max(3, Math.min(MAX_SCORE, importance))
    : Math.max(MIN_SCORE, Math.min(2, importance));
  return { urgency: nextUrgency, importance: nextImportance };
}

export function suggestQuadrant(urgency: number, importance: number): QuadrantId {
  const isUrgent = urgency >= 3;
  const isImportant = importance >= 3;
  if (isUrgent && isImportant) return 'q1';
  if (!isUrgent && isImportant) return 'q2';
  if (isUrgent && !isImportant) return 'q3';
  return 'q4';
}

export function computePriorityScore(urgency: number, importance: number): number {
  const u = Math.max(MIN_SCORE, Math.min(MAX_SCORE, Math.round(urgency)));
  const i = Math.max(MIN_SCORE, Math.min(MAX_SCORE, Math.round(importance)));
  return u * i;
}

export function sanitizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ');
}

export function getTemplateTasks(
  templateId: TemplateId,
  labels?: Record<string, string>,
): MatrixTask[] {
  const specs = TEMPLATE_SPECS[templateId];
  return specs.map((spec, idx) => ({
    id: spec.id,
    title: labels?.[spec.titleKey] ?? spec.defaultTitle,
    quadrant: spec.quadrant,
    urgency: spec.urgency,
    importance: spec.importance,
    estimateMin: spec.estimateMin,
    dueDate: spec.dueDate,
    tag: labels?.[spec.tagKey] ?? spec.defaultTag,
    done: spec.done,
    notes: spec.notesKey ? (labels?.[spec.notesKey] ?? spec.defaultNotes ?? '') : '',
    createdOrder: idx + 1,
  }));
}

export function createTask(
  tasks: readonly MatrixTask[],
  draft: TaskDraft,
  idOverride?: string,
): Result<MatrixTask[]> {
  if (tasks.length >= MAX_TASKS) return { ok: false, error: 'MAX_TASKS_REACHED' };
  const title = draft.title.trim();
  if (!title) return { ok: false, error: 'EMPTY_TITLE' };
  if (title.length > MAX_TITLE_LENGTH) return { ok: false, error: 'TITLE_TOO_LONG' };
  if (!isQuadrantId(draft.quadrant)) return { ok: false, error: 'INVALID_QUADRANT' };

  const defaults = defaultScoresForQuadrant(draft.quadrant);
  const urgency = draft.urgency ?? defaults.urgency;
  const importance = draft.importance ?? defaults.importance;
  if (!isValidScore(urgency) || !isValidScore(importance)) {
    return { ok: false, error: 'INVALID_SCORE' };
  }

  const estimateMin = draft.estimateMin ?? DEFAULT_ESTIMATE_MIN;
  if (!isValidEstimate(estimateMin)) {
    return { ok: false, error: 'INVALID_ESTIMATE' };
  }

  const dueDate = (draft.dueDate ?? '').trim();
  if (!isValidIsoDate(dueDate)) {
    return { ok: false, error: 'INVALID_DATE' };
  }

  const tag = sanitizeTag(draft.tag ?? '');
  if (tag.length > MAX_TAG_LENGTH) {
    return { ok: false, error: 'TAG_TOO_LONG' };
  }

  const notes = (draft.notes ?? '').trim();
  if (notes.length > MAX_NOTES_LENGTH) {
    return { ok: false, error: 'NOTES_TOO_LONG' };
  }

  const candidateId = idOverride?.trim() || nextTaskId(tasks);
  const exists = tasks.some((t) => t.id === candidateId);
  const id = exists ? nextTaskId(tasks) : candidateId;

  const nextTask: MatrixTask = {
    id,
    title,
    quadrant: draft.quadrant,
    urgency,
    importance,
    estimateMin,
    dueDate,
    tag,
    done: Boolean(draft.done),
    notes,
    createdOrder: nextCreatedOrder(tasks),
  };

  return { ok: true, value: [...cloneTasks(tasks), nextTask] };
}

export function updateTask(
  tasks: readonly MatrixTask[],
  id: string,
  patch: TaskPatch,
): Result<MatrixTask[]> {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return { ok: false, error: 'TASK_NOT_FOUND' };

  const current = tasks[index]!;
  const nextTitle = patch.title !== undefined ? patch.title.trim() : current.title;
  if (!nextTitle) return { ok: false, error: 'EMPTY_TITLE' };
  if (nextTitle.length > MAX_TITLE_LENGTH) return { ok: false, error: 'TITLE_TOO_LONG' };

  const nextQuadrant = patch.quadrant !== undefined ? patch.quadrant : current.quadrant;
  if (!isQuadrantId(nextQuadrant)) return { ok: false, error: 'INVALID_QUADRANT' };

  const nextUrgency = patch.urgency !== undefined ? patch.urgency : current.urgency;
  const nextImportance = patch.importance !== undefined ? patch.importance : current.importance;
  if (!isValidScore(nextUrgency) || !isValidScore(nextImportance)) {
    return { ok: false, error: 'INVALID_SCORE' };
  }

  const nextEstimate = patch.estimateMin !== undefined ? patch.estimateMin : current.estimateMin;
  if (!isValidEstimate(nextEstimate)) return { ok: false, error: 'INVALID_ESTIMATE' };

  const nextDueDate = patch.dueDate !== undefined ? patch.dueDate.trim() : current.dueDate;
  if (!isValidIsoDate(nextDueDate)) return { ok: false, error: 'INVALID_DATE' };

  const nextTag = patch.tag !== undefined ? sanitizeTag(patch.tag) : current.tag;
  if (nextTag.length > MAX_TAG_LENGTH) return { ok: false, error: 'TAG_TOO_LONG' };

  const nextNotes = patch.notes !== undefined ? patch.notes.trim() : current.notes;
  if (nextNotes.length > MAX_NOTES_LENGTH) return { ok: false, error: 'NOTES_TOO_LONG' };

  const nextDone = patch.done !== undefined ? Boolean(patch.done) : current.done;

  const updated = cloneTasks(tasks);
  updated[index] = {
    ...current,
    title: nextTitle,
    quadrant: nextQuadrant,
    urgency: nextUrgency,
    importance: nextImportance,
    estimateMin: nextEstimate,
    dueDate: nextDueDate,
    tag: nextTag,
    notes: nextNotes,
    done: nextDone,
  };
  return { ok: true, value: updated };
}

export function moveTaskToQuadrant(
  tasks: readonly MatrixTask[],
  id: string,
  targetQuadrant: QuadrantId,
  beforeTaskId?: string,
): Result<MatrixTask[]> {
  if (!isQuadrantId(targetQuadrant)) return { ok: false, error: 'INVALID_QUADRANT' };
  const sourceIndex = tasks.findIndex((t) => t.id === id);
  if (sourceIndex === -1) return { ok: false, error: 'TASK_NOT_FOUND' };

  const list = cloneTasks(tasks);
  const [moving] = list.splice(sourceIndex, 1);
  if (!moving) return { ok: false, error: 'TASK_NOT_FOUND' };

  const adjusted = adjustScoresForQuadrant(moving.urgency, moving.importance, targetQuadrant);
  const nextMoving: MatrixTask = {
    ...moving,
    quadrant: targetQuadrant,
    urgency: adjusted.urgency,
    importance: adjusted.importance,
  };

  if (beforeTaskId && beforeTaskId !== id) {
    const targetIndex = list.findIndex((t) => t.id === beforeTaskId);
    if (targetIndex !== -1) {
      list.splice(targetIndex, 0, nextMoving);
      return {
        ok: true,
        value: list.map((task, idx) => ({ ...task, createdOrder: idx + 1 })),
      };
    }
  }

  list.push(nextMoving);
  return {
    ok: true,
    value: list.map((task, idx) => ({ ...task, createdOrder: idx + 1 })),
  };
}

export function toggleTaskDone(tasks: readonly MatrixTask[], id: string): Result<MatrixTask[]> {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return { ok: false, error: 'TASK_NOT_FOUND' };
  const next = cloneTasks(tasks);
  next[index] = { ...next[index]!, done: !next[index]!.done };
  return { ok: true, value: next };
}

export function deleteTask(tasks: readonly MatrixTask[], id: string): Result<MatrixTask[]> {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return { ok: false, error: 'TASK_NOT_FOUND' };
  return {
    ok: true,
    value: cloneTasks(tasks.filter((t) => t.id !== id)),
  };
}

export function clearCompletedTasks(tasks: readonly MatrixTask[]): MatrixTask[] {
  return cloneTasks(tasks.filter((t) => !t.done));
}

export function filterTasks(
  tasks: readonly MatrixTask[],
  query: string,
  tagFilter: string,
  hideDone: boolean,
): MatrixTask[] {
  const needle = query.trim().toLowerCase();
  const tagNeedle = sanitizeTag(tagFilter).toLowerCase();
  return tasks.filter((task) => {
    if (hideDone && task.done) return false;
    if (tagNeedle && task.tag.toLowerCase() !== tagNeedle) return false;
    if (!needle) return true;
    return (
      task.title.toLowerCase().includes(needle) ||
      task.tag.toLowerCase().includes(needle) ||
      task.notes.toLowerCase().includes(needle)
    );
  });
}

export function sortTasksForQuadrant(
  tasks: readonly MatrixTask[],
  quadrant: QuadrantId,
  sortBy: SortMode,
): MatrixTask[] {
  const items = tasks.filter((t) => t.quadrant === quadrant);
  return [...items].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (sortBy === 'score') {
      const diff =
        computePriorityScore(b.urgency, b.importance) -
        computePriorityScore(a.urgency, a.importance);
      if (diff !== 0) return diff;
    } else if (sortBy === 'estimate') {
      if (b.estimateMin !== a.estimateMin) return b.estimateMin - a.estimateMin;
    } else if (sortBy === 'due') {
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate !== b.dueDate) return a.dueDate ? -1 : 1;
    }
    return a.createdOrder - b.createdOrder;
  });
}

export function collectUniqueTags(tasks: readonly MatrixTask[]): string[] {
  const seen = new Map<string, string>();
  for (const task of tasks) {
    if (!task.tag) continue;
    const key = task.tag.toLowerCase();
    if (!seen.has(key)) seen.set(key, task.tag);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export function createHistory(initial: readonly MatrixTask[]): HistoryState {
  return {
    past: [],
    present: cloneTasks(initial),
    future: [],
  };
}

export function pushHistory(state: HistoryState, next: readonly MatrixTask[]): HistoryState {
  const past = [...state.past, cloneTasks(state.present)];
  const trimmed = past.length > MAX_HISTORY ? past.slice(past.length - MAX_HISTORY) : past;
  return {
    past: trimmed,
    present: cloneTasks(next),
    future: [],
  };
}

export function undoHistory(state: HistoryState): HistoryState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1]!;
  return {
    past: state.past.slice(0, -1),
    present: cloneTasks(previous),
    future: [cloneTasks(state.present), ...state.future].slice(0, MAX_HISTORY),
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (state.future.length === 0) return state;
  const next = state.future[0]!;
  return {
    past: [...state.past, cloneTasks(state.present)].slice(-MAX_HISTORY),
    present: cloneTasks(next),
    future: state.future.slice(1),
  };
}

export function canUndo(state: HistoryState): boolean {
  return state.past.length > 0;
}

export function canRedo(state: HistoryState): boolean {
  return state.future.length > 0;
}

export function analyzeFocusHealth(
  tasks: readonly MatrixTask[],
  metric: FocusMetric = 'minutes',
): FocusHealthReport {
  const quadrants: Record<QuadrantId, QuadrantStat> = {
    q1: { id: 'q1', count: 0, openCount: 0, doneCount: 0, minutes: 0, openMinutes: 0, countRatio: 0, minuteRatio: 0 },
    q2: { id: 'q2', count: 0, openCount: 0, doneCount: 0, minutes: 0, openMinutes: 0, countRatio: 0, minuteRatio: 0 },
    q3: { id: 'q3', count: 0, openCount: 0, doneCount: 0, minutes: 0, openMinutes: 0, countRatio: 0, minuteRatio: 0 },
    q4: { id: 'q4', count: 0, openCount: 0, doneCount: 0, minutes: 0, openMinutes: 0, countRatio: 0, minuteRatio: 0 },
  };

  let totalTasks = 0;
  let openTasks = 0;
  let doneTasks = 0;
  let totalMinutes = 0;
  let openMinutes = 0;

  for (const task of tasks) {
    const stat = quadrants[task.quadrant];
    stat.count += 1;
    stat.minutes += task.estimateMin;
    totalTasks += 1;
    totalMinutes += task.estimateMin;
    if (task.done) {
      stat.doneCount += 1;
      doneTasks += 1;
    } else {
      stat.openCount += 1;
      stat.openMinutes += task.estimateMin;
      openTasks += 1;
      openMinutes += task.estimateMin;
    }
  }

  for (const qId of QUADRANTS) {
    const stat = quadrants[qId];
    stat.countRatio = openTasks > 0 ? stat.openCount / openTasks : 0;
    stat.minuteRatio = openMinutes > 0 ? stat.openMinutes / openMinutes : 0;
  }

  const pick = (qId: QuadrantId): number =>
    metric === 'minutes' ? quadrants[qId].minuteRatio : quadrants[qId].countRatio;

  const firefightingRatio = pick('q1');
  const strategicRatio = pick('q2');
  const noiseRatio = pick('q3');
  const clutterRatio = pick('q4');
  const firefightingOverload = openTasks > 0 && firefightingRatio > FIREFIGHTING_WARN_RATIO;

  let healthScore = 0;
  let status: FocusHealthStatus = 'empty';

  if (openTasks > 0) {
    const raw = strategicRatio * 100 + firefightingRatio * 55 + noiseRatio * 25;
    const penalty = firefightingOverload
      ? Math.round((firefightingRatio - FIREFIGHTING_WARN_RATIO) * 50)
      : 0;
    healthScore = Math.max(0, Math.min(100, Math.round(raw) - penalty));

    if (firefightingOverload) {
      status = 'firefighting';
    } else if (strategicRatio >= 0.4 && clutterRatio <= 0.15) {
      status = 'optimal';
    } else if (noiseRatio + clutterRatio > 0.45) {
      status = 'drifting';
    } else {
      status = 'balanced';
    }
  }

  return {
    metric,
    totalTasks,
    openTasks,
    doneTasks,
    totalMinutes,
    openMinutes,
    quadrants,
    strategicRatio,
    firefightingRatio,
    noiseRatio,
    clutterRatio,
    firefightingOverload,
    healthScore,
    status,
  };
}

export function formatMinutesCompact(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function exportToJson(tasks: readonly MatrixTask[], exportedAt?: string): string {
  const payload = {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt: exportedAt ?? new Date().toISOString(),
    tasks: cloneTasks(tasks),
  };
  return JSON.stringify(payload, null, 2);
}

function byteLengthUtf8(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

export function importFromJson(raw: string): Result<MatrixTask[]> {
  if (byteLengthUtf8(raw) > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'BACKUP_TOO_LARGE' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'INVALID_JSON' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'INVALID_BACKUP_SCHEMA' };
  }

  const record = parsed as Record<string, unknown>;
  if (record.version !== BACKUP_VERSION || !Array.isArray(record.tasks)) {
    return { ok: false, error: 'INVALID_BACKUP_SCHEMA' };
  }

  if (record.tasks.length > MAX_TASKS) {
    return { ok: false, error: 'MAX_TASKS_REACHED' };
  }

  const result: MatrixTask[] = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < record.tasks.length; i += 1) {
    const item = record.tasks[i];
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      return { ok: false, error: 'INVALID_BACKUP_SCHEMA' };
    }
    const t = item as Record<string, unknown>;
    if (typeof t.title !== 'string') return { ok: false, error: 'INVALID_BACKUP_SCHEMA' };
    const title = t.title.trim();
    if (!title) return { ok: false, error: 'EMPTY_TITLE' };
    if (title.length > MAX_TITLE_LENGTH) return { ok: false, error: 'TITLE_TOO_LONG' };
    if (!isQuadrantId(t.quadrant)) return { ok: false, error: 'INVALID_QUADRANT' };
    if (!isValidScore(t.urgency) || !isValidScore(t.importance)) {
      return { ok: false, error: 'INVALID_SCORE' };
    }
    if (!isValidEstimate(t.estimateMin)) return { ok: false, error: 'INVALID_ESTIMATE' };
    const dueDate = typeof t.dueDate === 'string' ? t.dueDate.trim() : '';
    if (!isValidIsoDate(dueDate)) return { ok: false, error: 'INVALID_DATE' };
    const tag = typeof t.tag === 'string' ? sanitizeTag(t.tag) : '';
    if (tag.length > MAX_TAG_LENGTH) return { ok: false, error: 'TAG_TOO_LONG' };
    const notes = typeof t.notes === 'string' ? t.notes.trim() : '';
    if (notes.length > MAX_NOTES_LENGTH) return { ok: false, error: 'NOTES_TOO_LONG' };
    if (typeof t.done !== 'boolean') return { ok: false, error: 'INVALID_BACKUP_SCHEMA' };

    let id = typeof t.id === 'string' && t.id.trim() ? t.id.trim().slice(0, 64) : `task-import-${i + 1}`;
    while (usedIds.has(id)) {
      id = `${id}-${i + 1}`;
    }
    usedIds.add(id);

    const createdOrder =
      typeof t.createdOrder === 'number' && Number.isFinite(t.createdOrder)
        ? t.createdOrder
        : i + 1;

    result.push({
      id,
      title,
      quadrant: t.quadrant,
      urgency: t.urgency,
      importance: t.importance,
      estimateMin: t.estimateMin,
      dueDate,
      tag,
      done: t.done,
      notes,
      createdOrder,
    });
  }

  return { ok: true, value: result };
}

function escapeCsvCell(raw: string): string {
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(raw);
  const safe = needsFormulaGuard ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function exportToCsv(tasks: readonly MatrixTask[]): string {
  const header = [
    'id',
    'quadrant',
    'title',
    'done',
    'urgency',
    'importance',
    'score',
    'estimate_min',
    'due_date',
    'tag',
    'notes',
  ].join(',');

  const rows = tasks.map((task) =>
    [
      task.id,
      QUADRANT_META[task.quadrant].code,
      task.title,
      task.done ? 'true' : 'false',
      String(task.urgency),
      String(task.importance),
      String(computePriorityScore(task.urgency, task.importance)),
      String(task.estimateMin),
      task.dueDate,
      task.tag,
      task.notes,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}

export function exportToMarkdown(tasks: readonly MatrixTask[], labels: ExportLabels): string {
  const lines: string[] = [`# ${labels.title}`, ''];
  for (const qId of QUADRANTS) {
    const code = QUADRANT_META[qId].code;
    lines.push(`## ${code} — ${labels.quadrantNames[qId]}`);
    const items = sortTasksForQuadrant(tasks, qId, 'score');
    if (items.length === 0) {
      lines.push(`- _${labels.emptyQuadrant}_`);
    } else {
      for (const task of items) {
        const mark = task.done ? 'x' : ' ';
        const score = computePriorityScore(task.urgency, task.importance);
        const parts = [`${labels.scorePrefix} ${score}`, `${task.estimateMin}${labels.estimateUnit}`];
        if (task.dueDate) parts.push(`${labels.duePrefix} ${task.dueDate}`);
        if (task.tag) parts.push(`#${task.tag}`);
        lines.push(`- [${mark}] ${task.title} (${parts.join(' · ')})`);
        if (task.notes) {
          lines.push(`  - ${task.notes.replace(/\r?\n/g, ' ')}`);
        }
      }
    }
    lines.push('');
  }
  return lines.join('\n').trimEnd();
}

export function exportSummaryText(
  tasks: readonly MatrixTask[],
  report: FocusHealthReport,
  labels: ExportLabels,
): string {
  const pct = (ratio: number): string => `${Math.round(ratio * 100)}%`;
  const lines: string[] = [
    labels.title,
    `${labels.healthScoreLabel}: ${report.healthScore}/100 (${labels.statusNames[report.status]})`,
    `${labels.openTasksLabel}: ${report.openTasks} | ${labels.openMinutesLabel}: ${formatMinutesCompact(report.openMinutes)}`,
    '',
  ];
  for (const qId of QUADRANTS) {
    const stat = report.quadrants[qId];
    const ratio = report.metric === 'minutes' ? stat.minuteRatio : stat.countRatio;
    lines.push(
      `${QUADRANT_META[qId].code} ${labels.quadrantNames[qId]}: ${stat.openCount} (${formatMinutesCompact(stat.openMinutes)}, ${pct(ratio)})`,
    );
  }
  if (report.firefightingOverload) {
    lines.push('', `⚠ ${labels.firefightingWarning}`);
  }
  const topQ1 = sortTasksForQuadrant(tasks, 'q1', 'score').filter((t) => !t.done).slice(0, 3);
  if (topQ1.length > 0) {
    lines.push('', `${QUADRANT_META.q1.code}:`);
    for (const task of topQ1) {
      lines.push(`- ${task.title} (${formatMinutesCompact(task.estimateMin)})`);
    }
  }
  return lines.join('\n');
}
