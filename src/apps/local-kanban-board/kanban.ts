export const BOARD_SCHEMA = 'runlumi-local-kanban-board' as const;
export const BOARD_VERSION = 1 as const;

export const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const ESTIMATE_POINTS = [1, 2, 3, 5, 8, 13] as const;
export type EstimatePoint = (typeof ESTIMATE_POINTS)[number];

export const SORT_MODES = ['manual', 'priority', 'dueDate'] as const;
export type SortMode = (typeof SORT_MODES)[number];

export const TEMPLATE_IDS = [
  'product-launch',
  'personal-weekly',
  'content-pipeline',
] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const MIN_COLUMNS = 1;
export const MAX_COLUMNS = 10;
export const MAX_CARDS = 300;
export const MAX_BOARD_TITLE_LENGTH = 80;
export const MAX_COLUMN_TITLE_LENGTH = 40;
export const MAX_TITLE_LENGTH = 100;
export const MAX_DESCRIPTION_LENGTH = 600;
export const MAX_TAGS_PER_CARD = 8;
export const MAX_TAG_LENGTH = 24;
export const MAX_CHECKLIST_ITEMS = 25;
export const MAX_CHECKLIST_TEXT_LENGTH = 120;
export const MAX_WIP_LIMIT = 99;
export const MAX_IMPORT_BYTES = 512_000;
export const MAX_HISTORY_STEPS = 40;
export const DEFAULT_REFERENCE_DATE = '2026-12-21';

export type ChecklistItem = {
  id: string;
  text: string;
  done: boolean;
};

export type KanbanCard = {
  id: string;
  columnId: string;
  title: string;
  description: string;
  priority: Priority;
  tags: string[];
  dueDate: string;
  estimate: EstimatePoint | null;
  checklist: ChecklistItem[];
  createdAt: string;
};

export type KanbanColumn = {
  id: string;
  title: string;
  wipLimit: number | null;
  isDone: boolean;
};

export type KanbanBoard = {
  schema: typeof BOARD_SCHEMA;
  version: typeof BOARD_VERSION;
  title: string;
  columns: KanbanColumn[];
  cards: KanbanCard[];
  updatedAt: string;
};

export type BoardHistory = {
  past: KanbanBoard[];
  present: KanbanBoard;
  future: KanbanBoard[];
};

export type BoardFilter = {
  query: string;
  priority: Priority | 'all';
  tag: string;
  overdueOnly: boolean;
  sort: SortMode;
};

export type CardInput = {
  columnId: string;
  title: string;
  description?: string;
  priority?: Priority;
  tags?: string[];
  dueDate?: string;
  estimate?: EstimatePoint | null;
  checklist?: ChecklistItem[];
};

export type ColumnMetric = {
  id: string;
  title: string;
  count: number;
  wipLimit: number | null;
  overWip: boolean;
  isDone: boolean;
  points: number;
};

export type BoardMetrics = {
  totalCards: number;
  doneCards: number;
  completionRate: number;
  overdueCount: number;
  totalPoints: number;
  donePoints: number;
  wipAlertCount: number;
  checklistDone: number;
  checklistTotal: number;
  priorityCounts: Record<Priority, number>;
  columnStats: ColumnMetric[];
};

export type KanbanErrorCode =
  | 'boardTitleEmpty'
  | 'boardTitleTooLong'
  | 'columnTitleEmpty'
  | 'columnTitleTooLong'
  | 'tooManyColumns'
  | 'minOneColumn'
  | 'columnNotFound'
  | 'invalidWipLimit'
  | 'cardTitleEmpty'
  | 'cardTitleTooLong'
  | 'descriptionTooLong'
  | 'tooManyCards'
  | 'cardNotFound'
  | 'invalidPriority'
  | 'invalidEstimate'
  | 'invalidDueDate'
  | 'tooManyTags'
  | 'tagTooLong'
  | 'tooManyChecklistItems'
  | 'checklistTextTooLong'
  | 'importTooLarge'
  | 'importInvalidJson'
  | 'importInvalidSchema'
  | 'importUnsupportedVersion'
  | 'importInvalidData';

export type KanbanError = {
  code: KanbanErrorCode;
  limit?: number;
};

export type KanbanResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: KanbanError };

const PRIORITY_RANK: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

let localIdSeq = 0;

export function makeId(prefix: string): string {
  localIdSeq += 1;
  const rand = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .padStart(4, '0');
  return `${prefix}-${Date.now().toString(36)}-${localIdSeq.toString(36)}-${rand}`;
}

export function cleanText(value: string): string {
  return value.replace(CONTROL_CHARS_RE, '').trim();
}

export function isPriority(value: unknown): value is Priority {
  return typeof value === 'string' && (PRIORITIES as readonly string[]).includes(value);
}

export function isEstimatePoint(value: unknown): value is EstimatePoint {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    (ESTIMATE_POINTS as readonly number[]).includes(value)
  );
}

export function isSortMode(value: unknown): value is SortMode {
  return typeof value === 'string' && (SORT_MODES as readonly string[]).includes(value);
}

export function isTemplateId(value: unknown): value is TemplateId {
  return typeof value === 'string' && (TEMPLATE_IDS as readonly string[]).includes(value);
}

export function isValidDateString(value: string): boolean {
  if (!value) return true;
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1970 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function addDaysIso(baseDate: string, days: number): string {
  const safeBase = isValidDateString(baseDate) && baseDate ? baseDate : DEFAULT_REFERENCE_DATE;
  const [y, m, d] = safeBase.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function isCardOverdue(
  card: KanbanCard,
  todayIso: string,
  isDoneColumn: boolean,
): boolean {
  if (isDoneColumn || !card.dueDate || !isValidDateString(card.dueDate)) return false;
  const ref = isValidDateString(todayIso) && todayIso ? todayIso : DEFAULT_REFERENCE_DATE;
  return card.dueDate < ref;
}

export function parseTags(raw: string): string[] {
  const parts = raw.split(',');
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const tag = cleanText(part).slice(0, MAX_TAG_LENGTH);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= MAX_TAGS_PER_CARD) break;
  }
  return out;
}

export function formatTags(tags: readonly string[]): string {
  return tags.join(', ');
}

export function getChecklistProgress(card: KanbanCard): { done: number; total: number } {
  const total = card.checklist.length;
  let done = 0;
  for (const item of card.checklist) {
    if (item.done) done += 1;
  }
  return { done, total };
}

export function createDefaultFilter(): BoardFilter {
  return {
    query: '',
    priority: 'all',
    tag: '',
    overdueOnly: false,
    sort: 'manual',
  };
}

function cloneBoard(board: KanbanBoard): KanbanBoard {
  return {
    schema: BOARD_SCHEMA,
    version: BOARD_VERSION,
    title: board.title,
    updatedAt: board.updatedAt,
    columns: board.columns.map((col) => ({ ...col })),
    cards: board.cards.map((card) => ({
      ...card,
      tags: [...card.tags],
      checklist: card.checklist.map((item) => ({ ...item })),
    })),
  };
}

export function createBoardFromTemplate(
  templateId: TemplateId,
  referenceDate: string = DEFAULT_REFERENCE_DATE,
): KanbanBoard {
  const today =
    isValidDateString(referenceDate) && referenceDate
      ? referenceDate
      : DEFAULT_REFERENCE_DATE;

  if (templateId === 'personal-weekly') {
    return {
      schema: BOARD_SCHEMA,
      version: BOARD_VERSION,
      title: 'Personal Weekly Tasks',
      updatedAt: today,
      columns: [
        { id: 'col-inbox', title: 'Inbox', wipLimit: null, isDone: false },
        { id: 'col-today', title: 'Today', wipLimit: 3, isDone: false },
        { id: 'col-waiting', title: 'Waiting', wipLimit: 4, isDone: false },
        { id: 'col-done', title: 'Done', wipLimit: null, isDone: true },
      ],
      cards: [
        {
          id: 'pw-1',
          columnId: 'col-inbox',
          title: 'Plan weekend hike route',
          description: 'Check trail elevation, parking fees, and weather window.',
          priority: 'low',
          tags: ['personal', 'health'],
          dueDate: addDaysIso(today, 5),
          estimate: 1,
          checklist: [
            { id: 'pw-1-a', text: 'Download offline map', done: false },
            { id: 'pw-1-b', text: 'Pack water filter', done: false },
          ],
          createdAt: addDaysIso(today, -2),
        },
        {
          id: 'pw-2',
          columnId: 'col-inbox',
          title: 'Renew car registration online',
          description: 'Submit mileage reading and verify mailing address.',
          priority: 'medium',
          tags: ['admin'],
          dueDate: addDaysIso(today, 8),
          estimate: 2,
          checklist: [],
          createdAt: addDaysIso(today, -1),
        },
        {
          id: 'pw-3',
          columnId: 'col-today',
          title: 'Review monthly budget spreadsheet',
          description: 'Reconcile utilities, groceries, and subscription renewals.',
          priority: 'high',
          tags: ['finance'],
          dueDate: addDaysIso(today, -1),
          estimate: 2,
          checklist: [
            { id: 'pw-3-a', text: 'Categorize card charges', done: true },
            { id: 'pw-3-b', text: 'Cancel unused streaming plan', done: false },
          ],
          createdAt: addDaysIso(today, -3),
        },
        {
          id: 'pw-4',
          columnId: 'col-today',
          title: 'Buy groceries for weeknight meals',
          description: 'Focus on vegetables, salmon, rice, and coffee beans.',
          priority: 'medium',
          tags: ['errands', 'home'],
          dueDate: addDaysIso(today, 0),
          estimate: 1,
          checklist: [
            { id: 'pw-4-a', text: 'Check pantry staples', done: true },
            { id: 'pw-4-b', text: 'Pick up fresh herbs', done: false },
          ],
          createdAt: addDaysIso(today, -1),
        },
        {
          id: 'pw-5',
          columnId: 'col-waiting',
          title: 'Confirm dentist appointment time',
          description: 'Waiting for clinic SMS confirmation for Thursday morning.',
          priority: 'low',
          tags: ['health', 'admin'],
          dueDate: addDaysIso(today, 3),
          estimate: 1,
          checklist: [],
          createdAt: addDaysIso(today, -4),
        },
        {
          id: 'pw-6',
          columnId: 'col-done',
          title: 'Back up laptop photos to SSD',
          description: 'Verified checksums across 2026 travel folders.',
          priority: 'high',
          tags: ['tech', 'home'],
          dueDate: addDaysIso(today, -2),
          estimate: 2,
          checklist: [
            { id: 'pw-6-a', text: 'Copy camera RAW files', done: true },
            { id: 'pw-6-b', text: 'Label backup folder', done: true },
          ],
          createdAt: addDaysIso(today, -5),
        },
      ],
    };
  }

  if (templateId === 'content-pipeline') {
    return {
      schema: BOARD_SCHEMA,
      version: BOARD_VERSION,
      title: 'Content Pipeline',
      updatedAt: today,
      columns: [
        { id: 'col-ideas', title: 'Ideas', wipLimit: null, isDone: false },
        { id: 'col-drafting', title: 'Drafting', wipLimit: 2, isDone: false },
        { id: 'col-editing', title: 'Editing', wipLimit: 2, isDone: false },
        { id: 'col-published', title: 'Published', wipLimit: null, isDone: true },
      ],
      cards: [
        {
          id: 'cp-1',
          columnId: 'col-ideas',
          title: 'Zero-server browser tools roundup',
          description: 'Compare 8 privacy-first utilities that work offline.',
          priority: 'medium',
          tags: ['blog', 'privacy'],
          dueDate: addDaysIso(today, 9),
          estimate: 5,
          checklist: [
            { id: 'cp-1-a', text: 'Outline comparison criteria', done: false },
          ],
          createdAt: addDaysIso(today, -3),
        },
        {
          id: 'cp-2',
          columnId: 'col-drafting',
          title: 'How WIP limits double team focus',
          description: 'Include before/after cycle time charts and quick rules.',
          priority: 'high',
          tags: ['newsletter', 'agile'],
          dueDate: addDaysIso(today, 1),
          estimate: 5,
          checklist: [
            { id: 'cp-2-a', text: 'Draft opening story', done: true },
            { id: 'cp-2-b', text: 'Add metric examples', done: false },
          ],
          createdAt: addDaysIso(today, -4),
        },
        {
          id: 'cp-3',
          columnId: 'col-drafting',
          title: 'Short video: 60-second Kanban setup',
          description: 'Screen recording showing keyboard moves and JSON backup.',
          priority: 'medium',
          tags: ['video', 'social'],
          dueDate: addDaysIso(today, 3),
          estimate: 3,
          checklist: [
            { id: 'cp-3-a', text: 'Write voiceover script', done: true },
            { id: 'cp-3-b', text: 'Record clean capture', done: false },
          ],
          createdAt: addDaysIso(today, -2),
        },
        {
          id: 'cp-4',
          columnId: 'col-editing',
          title: 'Practical TypeScript 5.8 migration guide',
          description: 'Fact-check strict mode examples and code snippets.',
          priority: 'urgent',
          tags: ['blog', 'typescript'],
          dueDate: addDaysIso(today, -1),
          estimate: 3,
          checklist: [
            { id: 'cp-4-a', text: 'Copy-edit headings', done: true },
            { id: 'cp-4-b', text: 'Verify test output', done: false },
          ],
          createdAt: addDaysIso(today, -6),
        },
        {
          id: 'cp-5',
          columnId: 'col-published',
          title: 'Q4 reader survey takeaways',
          description: 'Published newsletter recap with downloadable CSV summary.',
          priority: 'low',
          tags: ['newsletter', 'analytics'],
          dueDate: addDaysIso(today, -3),
          estimate: 2,
          checklist: [
            { id: 'cp-5-a', text: 'Schedule social threads', done: true },
            { id: 'cp-5-b', text: 'Archive raw notes', done: true },
          ],
          createdAt: addDaysIso(today, -8),
        },
      ],
    };
  }

  // Default: product-launch
  return {
    schema: BOARD_SCHEMA,
    version: BOARD_VERSION,
    title: 'Product Launch Sprint',
    updatedAt: today,
    columns: [
      { id: 'col-backlog', title: 'Backlog', wipLimit: null, isDone: false },
      { id: 'col-progress', title: 'In Progress', wipLimit: 3, isDone: false },
      { id: 'col-review', title: 'Review', wipLimit: 2, isDone: false },
      { id: 'col-done', title: 'Done', wipLimit: null, isDone: true },
    ],
    cards: [
      {
        id: 'pl-1',
        columnId: 'col-backlog',
        title: 'Finalize launch blog post',
        description: 'Confirm hero screenshot, changelog highlights, and CTA link.',
        priority: 'medium',
        tags: ['content', 'marketing'],
        dueDate: addDaysIso(today, 4),
        estimate: 3,
        checklist: [
          { id: 'pl-1-a', text: 'Add customer quote', done: false },
          { id: 'pl-1-b', text: 'Proofread meta description', done: false },
        ],
        createdAt: addDaysIso(today, -4),
      },
      {
        id: 'pl-2',
        columnId: 'col-backlog',
        title: 'Prepare support FAQ macros',
        description: 'Draft fast answers for billing, exports, and seat upgrades.',
        priority: 'low',
        tags: ['support', 'docs'],
        dueDate: addDaysIso(today, 6),
        estimate: 2,
        checklist: [
          { id: 'pl-2-a', text: 'Review refund phrasing', done: false },
          { id: 'pl-2-b', text: 'Tag helpdesk articles', done: false },
        ],
        createdAt: addDaysIso(today, -3),
      },
      {
        id: 'pl-3',
        columnId: 'col-progress',
        title: 'Audit Stripe checkout edge cases',
        description: 'Verify SCA retries, proration totals, and coupon expiration.',
        priority: 'urgent',
        tags: ['billing', 'backend'],
        dueDate: addDaysIso(today, -1),
        estimate: 5,
        checklist: [
          { id: 'pl-3-a', text: 'Test failed card webhook', done: true },
          { id: 'pl-3-b', text: 'Check VAT invoice lines', done: true },
          { id: 'pl-3-c', text: 'Verify annual toggle math', done: false },
        ],
        createdAt: addDaysIso(today, -5),
      },
      {
        id: 'pl-4',
        columnId: 'col-progress',
        title: 'Polish onboarding checklist flow',
        description: 'Reduce first-run setup to three focused steps on mobile.',
        priority: 'high',
        tags: ['ui', 'growth'],
        dueDate: addDaysIso(today, 2),
        estimate: 5,
        checklist: [
          { id: 'pl-4-a', text: 'Trim modal copy', done: true },
          { id: 'pl-4-b', text: 'Check RTL button spacing', done: false },
        ],
        createdAt: addDaysIso(today, -4),
      },
      {
        id: 'pl-5',
        columnId: 'col-progress',
        title: 'Run Lighthouse accessibility sweep',
        description: 'Target 98+ score on pricing, docs, and dashboard routes.',
        priority: 'medium',
        tags: ['qa', 'frontend'],
        dueDate: addDaysIso(today, 3),
        estimate: 3,
        checklist: [
          { id: 'pl-5-a', text: 'Fix low-contrast badge', done: true },
          { id: 'pl-5-b', text: 'Audit focus ring order', done: false },
        ],
        createdAt: addDaysIso(today, -3),
      },
      {
        id: 'pl-6',
        columnId: 'col-review',
        title: 'Approve pricing comparison table',
        description: 'Ensure tier limits match final contract documentation.',
        priority: 'high',
        tags: ['marketing', 'ui'],
        dueDate: addDaysIso(today, 1),
        estimate: 2,
        checklist: [
          { id: 'pl-6-a', text: 'Confirm enterprise line items', done: true },
          { id: 'pl-6-b', text: 'Verify mobile scroll overflow', done: true },
        ],
        createdAt: addDaysIso(today, -5),
      },
      {
        id: 'pl-7',
        columnId: 'col-done',
        title: 'Migrate production database indexes',
        description: 'Added composite index on workspace_id + updated_at.',
        priority: 'high',
        tags: ['backend', 'infra'],
        dueDate: addDaysIso(today, -3),
        estimate: 8,
        checklist: [
          { id: 'pl-7-a', text: 'Run zero-downtime migration', done: true },
          { id: 'pl-7-b', text: 'Monitor p95 query latency', done: true },
        ],
        createdAt: addDaysIso(today, -7),
      },
      {
        id: 'pl-8',
        columnId: 'col-done',
        title: 'Verify email deliverability records',
        description: 'SPF, DKIM, and DMARC alignment passing on all senders.',
        priority: 'low',
        tags: ['infra', 'ops'],
        dueDate: addDaysIso(today, -2),
        estimate: 3,
        checklist: [
          { id: 'pl-8-a', text: 'Test Gmail inbox placement', done: true },
          { id: 'pl-8-b', text: 'Rotate DKIM selector note', done: true },
        ],
        createdAt: addDaysIso(today, -6),
      },
    ],
  };
}

export function createEmptyBoard(
  title: string = 'Untitled Board',
  referenceDate: string = DEFAULT_REFERENCE_DATE,
): KanbanBoard {
  const safeTitle = cleanText(title).slice(0, MAX_BOARD_TITLE_LENGTH) || 'Untitled Board';
  const today =
    isValidDateString(referenceDate) && referenceDate
      ? referenceDate
      : DEFAULT_REFERENCE_DATE;
  return {
    schema: BOARD_SCHEMA,
    version: BOARD_VERSION,
    title: safeTitle,
    updatedAt: today,
    columns: [
      { id: 'col-todo', title: 'To Do', wipLimit: null, isDone: false },
      { id: 'col-doing', title: 'In Progress', wipLimit: 3, isDone: false },
      { id: 'col-done', title: 'Done', wipLimit: null, isDone: true },
    ],
    cards: [],
  };
}

export function createHistory(initial: KanbanBoard): BoardHistory {
  return {
    past: [],
    present: cloneBoard(initial),
    future: [],
  };
}

export function commitBoard(history: BoardHistory, next: KanbanBoard): BoardHistory {
  const past = [...history.past, cloneBoard(history.present)];
  if (past.length > MAX_HISTORY_STEPS) {
    past.splice(0, past.length - MAX_HISTORY_STEPS);
  }
  return {
    past,
    present: cloneBoard(next),
    future: [],
  };
}

export function undoBoard(history: BoardHistory): BoardHistory {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: cloneBoard(previous),
    future: [cloneBoard(history.present), ...history.future].slice(0, MAX_HISTORY_STEPS),
  };
}

export function redoBoard(history: BoardHistory): BoardHistory {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, cloneBoard(history.present)].slice(-MAX_HISTORY_STEPS),
    present: cloneBoard(next),
    future: history.future.slice(1),
  };
}

export function canUndo(history: BoardHistory): boolean {
  return history.past.length > 0;
}

export function canRedo(history: BoardHistory): boolean {
  return history.future.length > 0;
}

function normalizeWipLimit(value: number | null | undefined): KanbanResult<number | null> {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_WIP_LIMIT) {
    return { ok: false, error: { code: 'invalidWipLimit', limit: MAX_WIP_LIMIT } };
  }
  return { ok: true, value };
}

function validateCardFields(
  input: CardInput,
): KanbanResult<{
  title: string;
  description: string;
  priority: Priority;
  tags: string[];
  dueDate: string;
  estimate: EstimatePoint | null;
  checklist: ChecklistItem[];
}> {
  const title = cleanText(input.title);
  if (!title) return { ok: false, error: { code: 'cardTitleEmpty' } };
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: { code: 'cardTitleTooLong', limit: MAX_TITLE_LENGTH } };
  }

  const description = cleanText(input.description ?? '');
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      error: { code: 'descriptionTooLong', limit: MAX_DESCRIPTION_LENGTH },
    };
  }

  const priority: Priority = input.priority ?? 'medium';
  if (!isPriority(priority)) {
    return { ok: false, error: { code: 'invalidPriority' } };
  }

  const rawTags = input.tags ?? [];
  if (rawTags.length > MAX_TAGS_PER_CARD) {
    return { ok: false, error: { code: 'tooManyTags', limit: MAX_TAGS_PER_CARD } };
  }
  const tags: string[] = [];
  const seenTags = new Set<string>();
  for (const raw of rawTags) {
    const tag = cleanText(raw);
    if (!tag) continue;
    if (tag.length > MAX_TAG_LENGTH) {
      return { ok: false, error: { code: 'tagTooLong', limit: MAX_TAG_LENGTH } };
    }
    const key = tag.toLowerCase();
    if (!seenTags.has(key)) {
      seenTags.add(key);
      tags.push(tag);
    }
  }

  const dueDate = cleanText(input.dueDate ?? '');
  if (dueDate && !isValidDateString(dueDate)) {
    return { ok: false, error: { code: 'invalidDueDate' } };
  }

  const estimate = input.estimate ?? null;
  if (estimate !== null && !isEstimatePoint(estimate)) {
    return { ok: false, error: { code: 'invalidEstimate' } };
  }

  const rawChecklist = input.checklist ?? [];
  if (rawChecklist.length > MAX_CHECKLIST_ITEMS) {
    return {
      ok: false,
      error: { code: 'tooManyChecklistItems', limit: MAX_CHECKLIST_ITEMS },
    };
  }
  const checklist: ChecklistItem[] = [];
  const seenIds = new Set<string>();
  for (const item of rawChecklist) {
    const text = cleanText(item.text);
    if (!text) continue;
    if (text.length > MAX_CHECKLIST_TEXT_LENGTH) {
      return {
        ok: false,
        error: { code: 'checklistTextTooLong', limit: MAX_CHECKLIST_TEXT_LENGTH },
      };
    }
    const id = item.id && !seenIds.has(item.id) ? item.id : makeId('chk');
    seenIds.add(id);
    checklist.push({ id, text, done: Boolean(item.done) });
  }

  return {
    ok: true,
    value: { title, description, priority, tags, dueDate, estimate, checklist },
  };
}

function touchBoard(board: KanbanBoard, updatedAt?: string): KanbanBoard {
  return {
    ...board,
    updatedAt:
      updatedAt && isValidDateString(updatedAt) ? updatedAt : board.updatedAt,
  };
}

export function renameBoard(
  board: KanbanBoard,
  title: string,
  updatedAt?: string,
): KanbanResult<KanbanBoard> {
  const cleaned = cleanText(title);
  if (!cleaned) return { ok: false, error: { code: 'boardTitleEmpty' } };
  if (cleaned.length > MAX_BOARD_TITLE_LENGTH) {
    return {
      ok: false,
      error: { code: 'boardTitleTooLong', limit: MAX_BOARD_TITLE_LENGTH },
    };
  }
  const next = cloneBoard(board);
  next.title = cleaned;
  return { ok: true, value: touchBoard(next, updatedAt) };
}

export function addColumn(
  board: KanbanBoard,
  title: string,
  wipLimit: number | null = null,
  isDone: boolean = false,
  updatedAt?: string,
): KanbanResult<KanbanBoard> {
  if (board.columns.length >= MAX_COLUMNS) {
    return { ok: false, error: { code: 'tooManyColumns', limit: MAX_COLUMNS } };
  }
  const cleaned = cleanText(title);
  if (!cleaned) return { ok: false, error: { code: 'columnTitleEmpty' } };
  if (cleaned.length > MAX_COLUMN_TITLE_LENGTH) {
    return {
      ok: false,
      error: { code: 'columnTitleTooLong', limit: MAX_COLUMN_TITLE_LENGTH },
    };
  }
  const wipResult = normalizeWipLimit(wipLimit);
  if (!wipResult.ok) return wipResult;

  const next = cloneBoard(board);
  next.columns.push({
    id: makeId('col'),
    title: cleaned,
    wipLimit: wipResult.value,
    isDone: Boolean(isDone),
  });
  return { ok: true, value: touchBoard(next, updatedAt) };
}

export function updateColumn(
  board: KanbanBoard,
  columnId: string,
  patch: { title?: string; wipLimit?: number | null; isDone?: boolean },
  updatedAt?: string,
): KanbanResult<KanbanBoard> {
  const idx = board.columns.findIndex((c) => c.id === columnId);
  if (idx === -1) return { ok: false, error: { code: 'columnNotFound' } };

  const current = board.columns[idx];
  let title = current.title;
  if (patch.title !== undefined) {
    const cleaned = cleanText(patch.title);
    if (!cleaned) return { ok: false, error: { code: 'columnTitleEmpty' } };
    if (cleaned.length > MAX_COLUMN_TITLE_LENGTH) {
      return {
        ok: false,
        error: { code: 'columnTitleTooLong', limit: MAX_COLUMN_TITLE_LENGTH },
      };
    }
    title = cleaned;
  }

  let wipLimit = current.wipLimit;
  if (patch.wipLimit !== undefined) {
    const wipResult = normalizeWipLimit(patch.wipLimit);
    if (!wipResult.ok) return wipResult;
    wipLimit = wipResult.value;
  }

  const next = cloneBoard(board);
  next.columns[idx] = {
    ...current,
    title,
    wipLimit,
    isDone: patch.isDone !== undefined ? Boolean(patch.isDone) : current.isDone,
  };
  return { ok: true, value: touchBoard(next, updatedAt) };
}

export function moveColumn(
  board: KanbanBoard,
  columnId: string,
  direction: 'left' | 'right',
  updatedAt?: string,
): KanbanResult<KanbanBoard> {
  const idx = board.columns.findIndex((c) => c.id === columnId);
  if (idx === -1) return { ok: false, error: { code: 'columnNotFound' } };
  const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= board.columns.length) {
    return { ok: true, value: cloneBoard(board) };
  }
  const next = cloneBoard(board);
  const [moved] = next.columns.splice(idx, 1);
  next.columns.splice(targetIdx, 0, moved);
  return { ok: true, value: touchBoard(next, updatedAt) };
}

export function deleteColumn(
  board: KanbanBoard,
  columnId: string,
  fallbackColumnId?: string,
  updatedAt?: string,
): KanbanResult<KanbanBoard> {
  if (board.columns.length <= MIN_COLUMNS) {
    return { ok: false, error: { code: 'minOneColumn' } };
  }
  const idx = board.columns.findIndex((c) => c.id === columnId);
  if (idx === -1) return { ok: false, error: { code: 'columnNotFound' } };

  const next = cloneBoard(board);
  next.columns.splice(idx, 1);
  const targetCol =
    fallbackColumnId && next.columns.some((c) => c.id === fallbackColumnId)
      ? fallbackColumnId
      : fallbackColumnId === undefined
        ? next.columns[0].id
        : '';

  if (targetCol) {
    next.cards = next.cards.map((card) =>
      card.columnId === columnId ? { ...card, columnId: targetCol } : card,
    );
  } else {
    next.cards = next.cards.filter((card) => card.columnId !== columnId);
  }
  return { ok: true, value: touchBoard(next, updatedAt) };
}

export function createCard(
  board: KanbanBoard,
  input: CardInput,
  todayIso: string = DEFAULT_REFERENCE_DATE,
): KanbanResult<KanbanBoard> {
  if (board.cards.length >= MAX_CARDS) {
    return { ok: false, error: { code: 'tooManyCards', limit: MAX_CARDS } };
  }
  if (!board.columns.some((c) => c.id === input.columnId)) {
    return { ok: false, error: { code: 'columnNotFound' } };
  }
  const validated = validateCardFields(input);
  if (!validated.ok) return validated;

  const createdAt =
    isValidDateString(todayIso) && todayIso ? todayIso : DEFAULT_REFERENCE_DATE;
  const next = cloneBoard(board);
  next.cards.push({
    id: makeId('card'),
    columnId: input.columnId,
    ...validated.value,
    createdAt,
  });
  return { ok: true, value: touchBoard(next, createdAt) };
}

export function updateCard(
  board: KanbanBoard,
  cardId: string,
  patch: Partial<CardInput>,
  updatedAt?: string,
): KanbanResult<KanbanBoard> {
  const idx = board.cards.findIndex((c) => c.id === cardId);
  if (idx === -1) return { ok: false, error: { code: 'cardNotFound' } };

  const current = board.cards[idx];
  const columnId = patch.columnId ?? current.columnId;
  if (!board.columns.some((c) => c.id === columnId)) {
    return { ok: false, error: { code: 'columnNotFound' } };
  }

  const validated = validateCardFields({
    columnId,
    title: patch.title ?? current.title,
    description: patch.description ?? current.description,
    priority: patch.priority ?? current.priority,
    tags: patch.tags ?? current.tags,
    dueDate: patch.dueDate ?? current.dueDate,
    estimate: patch.estimate !== undefined ? patch.estimate : current.estimate,
    checklist: patch.checklist ?? current.checklist,
  });
  if (!validated.ok) return validated;

  const next = cloneBoard(board);
  next.cards[idx] = {
    ...current,
    columnId,
    ...validated.value,
  };
  return { ok: true, value: touchBoard(next, updatedAt) };
}

export function deleteCard(
  board: KanbanBoard,
  cardId: string,
  updatedAt?: string,
): KanbanResult<KanbanBoard> {
  const idx = board.cards.findIndex((c) => c.id === cardId);
  if (idx === -1) return { ok: false, error: { code: 'cardNotFound' } };
  const next = cloneBoard(board);
  next.cards.splice(idx, 1);
  return { ok: true, value: touchBoard(next, updatedAt) };
}

export function toggleChecklistItem(
  board: KanbanBoard,
  cardId: string,
  itemId: string,
  updatedAt?: string,
): KanbanResult<KanbanBoard> {
  const idx = board.cards.findIndex((c) => c.id === cardId);
  if (idx === -1) return { ok: false, error: { code: 'cardNotFound' } };
  const next = cloneBoard(board);
  const card = next.cards[idx];
  card.checklist = card.checklist.map((item) =>
    item.id === itemId ? { ...item, done: !item.done } : item,
  );
  return { ok: true, value: touchBoard(next, updatedAt) };
}

export function moveCard(
  board: KanbanBoard,
  cardId: string,
  targetColumnId: string,
  targetIndex?: number,
  updatedAt?: string,
): KanbanResult<KanbanBoard> {
  const cardIdx = board.cards.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) return { ok: false, error: { code: 'cardNotFound' } };
  if (!board.columns.some((c) => c.id === targetColumnId)) {
    return { ok: false, error: { code: 'columnNotFound' } };
  }

  const next = cloneBoard(board);
  const [movingCard] = next.cards.splice(cardIdx, 1);
  movingCard.columnId = targetColumnId;

  const targetColPositions: number[] = [];
  for (let i = 0; i < next.cards.length; i += 1) {
    if (next.cards[i].columnId === targetColumnId) {
      targetColPositions.push(i);
    }
  }

  if (targetIndex === undefined || targetIndex >= targetColPositions.length) {
    const insertAt =
      targetColPositions.length > 0
        ? targetColPositions[targetColPositions.length - 1] + 1
        : next.cards.length;
    next.cards.splice(insertAt, 0, movingCard);
  } else {
    const clamped = Math.max(0, Math.min(targetIndex, targetColPositions.length));
    const insertAt =
      clamped < targetColPositions.length
        ? targetColPositions[clamped]
        : next.cards.length;
    next.cards.splice(insertAt, 0, movingCard);
  }

  return { ok: true, value: touchBoard(next, updatedAt) };
}

export function moveCardByOffset(
  board: KanbanBoard,
  cardId: string,
  direction: 'left' | 'right' | 'up' | 'down',
  updatedAt?: string,
): KanbanResult<KanbanBoard> {
  const card = board.cards.find((c) => c.id === cardId);
  if (!card) return { ok: false, error: { code: 'cardNotFound' } };

  const colIdx = board.columns.findIndex((c) => c.id === card.columnId);
  if (colIdx === -1) return { ok: false, error: { code: 'columnNotFound' } };

  if (direction === 'left' || direction === 'right') {
    const nextColIdx = direction === 'left' ? colIdx - 1 : colIdx + 1;
    if (nextColIdx < 0 || nextColIdx >= board.columns.length) {
      return { ok: true, value: cloneBoard(board) };
    }
    return moveCard(board, cardId, board.columns[nextColIdx].id, undefined, updatedAt);
  }

  const colCards = board.cards.filter((c) => c.columnId === card.columnId);
  const pos = colCards.findIndex((c) => c.id === cardId);
  const nextPos = direction === 'up' ? pos - 1 : pos + 1;
  if (nextPos < 0 || nextPos >= colCards.length) {
    return { ok: true, value: cloneBoard(board) };
  }
  return moveCard(board, cardId, card.columnId, nextPos, updatedAt);
}

export function collectAllTags(board: KanbanBoard): string[] {
  const map = new Map<string, string>();
  for (const card of board.cards) {
    for (const tag of card.tags) {
      const key = tag.toLowerCase();
      if (!map.has(key)) map.set(key, tag);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
}

export function matchesFilter(
  card: KanbanCard,
  filter: BoardFilter,
  isDoneColumn: boolean,
  todayIso: string,
): boolean {
  if (filter.priority !== 'all' && card.priority !== filter.priority) return false;
  if (filter.tag) {
    const target = filter.tag.toLowerCase();
    if (!card.tags.some((t) => t.toLowerCase() === target)) return false;
  }
  if (filter.overdueOnly && !isCardOverdue(card, todayIso, isDoneColumn)) return false;
  const query = cleanText(filter.query).toLowerCase();
  if (query) {
    const haystack = [
      card.title,
      card.description,
      card.tags.join(' '),
      card.checklist.map((item) => item.text).join(' '),
    ]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  return true;
}

export function filterAndSortColumnCards(
  board: KanbanBoard,
  columnId: string,
  filter: BoardFilter,
  todayIso: string = DEFAULT_REFERENCE_DATE,
): KanbanCard[] {
  const column = board.columns.find((c) => c.id === columnId);
  if (!column) return [];
  const filtered = board.cards.filter(
    (card) =>
      card.columnId === columnId &&
      matchesFilter(card, filter, column.isDone, todayIso),
  );
  if (filter.sort === 'manual') return filtered;
  const sorted = [...filtered];
  if (filter.sort === 'priority') {
    sorted.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  } else if (filter.sort === 'dueDate') {
    sorted.sort((a, b) => {
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    });
  }
  return sorted;
}

export function countMatchingCards(
  board: KanbanBoard,
  filter: BoardFilter,
  todayIso: string = DEFAULT_REFERENCE_DATE,
): number {
  let count = 0;
  for (const col of board.columns) {
    count += filterAndSortColumnCards(board, col.id, filter, todayIso).length;
  }
  return count;
}

export function isColumnOverWip(board: KanbanBoard, columnId: string): boolean {
  const col = board.columns.find((c) => c.id === columnId);
  if (!col || col.wipLimit === null) return false;
  const count = board.cards.filter((card) => card.columnId === columnId).length;
  return count > col.wipLimit;
}

export function computeBoardMetrics(
  board: KanbanBoard,
  todayIso: string = DEFAULT_REFERENCE_DATE,
): BoardMetrics {
  const priorityCounts: Record<Priority, number> = {
    urgent: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  const colMap = new Map<string, KanbanColumn>();
  const colCounts = new Map<string, number>();
  const colPoints = new Map<string, number>();
  for (const col of board.columns) {
    colMap.set(col.id, col);
    colCounts.set(col.id, 0);
    colPoints.set(col.id, 0);
  }

  let doneCards = 0;
  let overdueCount = 0;
  let totalPoints = 0;
  let donePoints = 0;
  let checklistDone = 0;
  let checklistTotal = 0;

  for (const card of board.cards) {
    const col = colMap.get(card.columnId);
    const isDone = Boolean(col?.isDone);
    const pts = card.estimate ?? 0;

    priorityCounts[card.priority] += 1;
    colCounts.set(card.columnId, (colCounts.get(card.columnId) ?? 0) + 1);
    colPoints.set(card.columnId, (colPoints.get(card.columnId) ?? 0) + pts);

    totalPoints += pts;
    if (isDone) {
      doneCards += 1;
      donePoints += pts;
    }
    if (isCardOverdue(card, todayIso, isDone)) {
      overdueCount += 1;
    }
    const progress = getChecklistProgress(card);
    checklistDone += progress.done;
    checklistTotal += progress.total;
  }

  let wipAlertCount = 0;
  const columnStats: ColumnMetric[] = board.columns.map((col) => {
    const count = colCounts.get(col.id) ?? 0;
    const overWip = col.wipLimit !== null && count > col.wipLimit;
    if (overWip) wipAlertCount += 1;
    return {
      id: col.id,
      title: col.title,
      count,
      wipLimit: col.wipLimit,
      overWip,
      isDone: col.isDone,
      points: colPoints.get(col.id) ?? 0,
    };
  });

  const totalCards = board.cards.length;
  return {
    totalCards,
    doneCards,
    completionRate: totalCards > 0 ? doneCards / totalCards : 0,
    overdueCount,
    totalPoints,
    donePoints,
    wipAlertCount,
    checklistDone,
    checklistTotal,
    priorityCounts,
    columnStats,
  };
}

export function exportBoardJson(board: KanbanBoard): string {
  return JSON.stringify(cloneBoard(board), null, 2);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function importBoardJson(raw: string): KanbanResult<KanbanBoard> {
  const bytes = new TextEncoder().encode(raw).byteLength;
  if (bytes > MAX_IMPORT_BYTES) {
    return { ok: false, error: { code: 'importTooLarge', limit: MAX_IMPORT_BYTES } };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: { code: 'importInvalidJson' } };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: { code: 'importInvalidSchema' } };
  }
  if (parsed.schema !== BOARD_SCHEMA) {
    return { ok: false, error: { code: 'importInvalidSchema' } };
  }
  if (parsed.version !== BOARD_VERSION) {
    return { ok: false, error: { code: 'importUnsupportedVersion' } };
  }

  if (typeof parsed.title !== 'string') {
    return { ok: false, error: { code: 'importInvalidData' } };
  }
  const title = cleanText(parsed.title);
  if (!title || title.length > MAX_BOARD_TITLE_LENGTH) {
    return { ok: false, error: { code: 'importInvalidData' } };
  }

  const updatedAt =
    typeof parsed.updatedAt === 'string' && isValidDateString(parsed.updatedAt) && parsed.updatedAt
      ? parsed.updatedAt
      : DEFAULT_REFERENCE_DATE;

  if (
    !Array.isArray(parsed.columns) ||
    parsed.columns.length < MIN_COLUMNS ||
    parsed.columns.length > MAX_COLUMNS
  ) {
    return { ok: false, error: { code: 'importInvalidData' } };
  }

  const columns: KanbanColumn[] = [];
  const columnIds = new Set<string>();
  for (const rawCol of parsed.columns) {
    if (!isPlainObject(rawCol)) {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    if (typeof rawCol.id !== 'string' || typeof rawCol.title !== 'string') {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    const colId = cleanText(rawCol.id);
    const colTitle = cleanText(rawCol.title);
    if (!colId || columnIds.has(colId) || !colTitle || colTitle.length > MAX_COLUMN_TITLE_LENGTH) {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    const rawWip = rawCol.wipLimit;
    let wipLimit: number | null = null;
    if (rawWip !== null && rawWip !== undefined) {
      const wipCheck = normalizeWipLimit(rawWip as number);
      if (!wipCheck.ok) return { ok: false, error: { code: 'importInvalidData' } };
      wipLimit = wipCheck.value;
    }
    columnIds.add(colId);
    columns.push({
      id: colId,
      title: colTitle,
      wipLimit,
      isDone: Boolean(rawCol.isDone),
    });
  }

  if (!Array.isArray(parsed.cards) || parsed.cards.length > MAX_CARDS) {
    return { ok: false, error: { code: 'importInvalidData' } };
  }

  const cards: KanbanCard[] = [];
  const cardIds = new Set<string>();
  for (const rawCard of parsed.cards) {
    if (!isPlainObject(rawCard)) {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    if (
      typeof rawCard.id !== 'string' ||
      typeof rawCard.columnId !== 'string' ||
      typeof rawCard.title !== 'string'
    ) {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    const cardId = cleanText(rawCard.id);
    const columnId = cleanText(rawCard.columnId);
    if (!cardId || cardIds.has(cardId) || !columnIds.has(columnId)) {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    if (rawCard.priority !== undefined && !isPriority(rawCard.priority)) {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    if (
      rawCard.estimate !== undefined &&
      rawCard.estimate !== null &&
      !isEstimatePoint(rawCard.estimate)
    ) {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    if (
      rawCard.description !== undefined &&
      typeof rawCard.description !== 'string'
    ) {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    if (rawCard.dueDate !== undefined && typeof rawCard.dueDate !== 'string') {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    if (
      rawCard.tags !== undefined &&
      (!Array.isArray(rawCard.tags) || rawCard.tags.some((t) => typeof t !== 'string'))
    ) {
      return { ok: false, error: { code: 'importInvalidData' } };
    }
    let checklist: ChecklistItem[] = [];
    if (rawCard.checklist !== undefined) {
      if (!Array.isArray(rawCard.checklist) || rawCard.checklist.length > MAX_CHECKLIST_ITEMS) {
        return { ok: false, error: { code: 'importInvalidData' } };
      }
      for (const rawItem of rawCard.checklist) {
        if (!isPlainObject(rawItem) || typeof rawItem.text !== 'string') {
          return { ok: false, error: { code: 'importInvalidData' } };
        }
        const itemText = cleanText(rawItem.text);
        if (!itemText || itemText.length > MAX_CHECKLIST_TEXT_LENGTH) {
          return { ok: false, error: { code: 'importInvalidData' } };
        }
        checklist.push({
          id: typeof rawItem.id === 'string' && cleanText(rawItem.id) ? cleanText(rawItem.id) : makeId('chk'),
          text: itemText,
          done: Boolean(rawItem.done),
        });
      }
    }

    const validated = validateCardFields({
      columnId,
      title: rawCard.title,
      description: rawCard.description ?? '',
      priority: rawCard.priority ?? 'medium',
      tags: rawCard.tags ?? [],
      dueDate: rawCard.dueDate ?? '',
      estimate: rawCard.estimate ?? null,
      checklist,
    });
    if (!validated.ok) {
      return { ok: false, error: { code: 'importInvalidData' } };
    }

    const createdAt =
      typeof rawCard.createdAt === 'string' &&
      isValidDateString(rawCard.createdAt) &&
      rawCard.createdAt
        ? rawCard.createdAt
        : updatedAt;

    cardIds.add(cardId);
    cards.push({
      id: cardId,
      columnId,
      ...validated.value,
      createdAt,
    });
  }

  return {
    ok: true,
    value: {
      schema: BOARD_SCHEMA,
      version: BOARD_VERSION,
      title,
      columns,
      cards,
      updatedAt,
    },
  };
}

export function exportBoardMarkdown(
  board: KanbanBoard,
  todayIso: string = DEFAULT_REFERENCE_DATE,
): string {
  const lines: string[] = [];
  lines.push(`# ${board.title}`);
  lines.push('');

  for (const col of board.columns) {
    const colCards = board.cards.filter((c) => c.columnId === col.id);
    const wipSuffix =
      col.wipLimit !== null ? ` [WIP ${colCards.length}/${col.wipLimit}]` : '';
    lines.push(`## ${col.title}${wipSuffix}`);
    if (colCards.length === 0) {
      lines.push('_No cards_');
    } else {
      for (const card of colCards) {
        const meta: string[] = [card.priority.toUpperCase()];
        if (card.estimate !== null) meta.push(`${card.estimate}pt`);
        if (card.dueDate) {
          const overdue = isCardOverdue(card, todayIso, col.isDone);
          meta.push(`due ${card.dueDate}${overdue ? ' (OVERDUE)' : ''}`);
        }
        if (card.tags.length > 0) {
          meta.push(card.tags.map((t) => `#${t}`).join(' '));
        }
        const checkbox = col.isDone ? '[x]' : '[ ]';
        lines.push(`- ${checkbox} **${card.title}** (${meta.join(' · ')})`);
        if (card.description) {
          lines.push(`  - ${card.description}`);
        }
        for (const item of card.checklist) {
          lines.push(`  - [${item.done ? 'x' : ' '}] ${item.text}`);
        }
      }
    }
    lines.push('');
  }

  return lines.join('\n').trimEnd() + '\n';
}

function csvEscape(value: string): string {
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function exportBoardCsv(
  board: KanbanBoard,
  todayIso: string = DEFAULT_REFERENCE_DATE,
): string {
  const colMap = new Map<string, KanbanColumn>();
  for (const col of board.columns) colMap.set(col.id, col);

  const header = [
    'Column',
    'Title',
    'Priority',
    'Estimate',
    'Due Date',
    'Overdue',
    'Tags',
    'Checklist',
    'Description',
  ];
  const rows: string[] = [header.map(csvEscape).join(',')];

  for (const col of board.columns) {
    const colCards = board.cards.filter((c) => c.columnId === col.id);
    for (const card of colCards) {
      const progress = getChecklistProgress(card);
      const checklistText = progress.total > 0 ? `${progress.done}/${progress.total}` : '';
      const overdueText = isCardOverdue(card, todayIso, col.isDone) ? 'Yes' : 'No';
      const cols = [
        colMap.get(card.columnId)?.title ?? '',
        card.title,
        card.priority,
        card.estimate !== null ? String(card.estimate) : '',
        card.dueDate,
        overdueText,
        card.tags.join('; '),
        checklistText,
        card.description,
      ];
      rows.push(cols.map(csvEscape).join(','));
    }
  }

  return rows.join('\r\n') + '\r\n';
}

export function buildExportFilename(
  boardTitle: string,
  ext: 'json' | 'md' | 'csv',
): string {
  const slug = cleanText(boardTitle)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'kanban-board'}.${ext}`;
}
