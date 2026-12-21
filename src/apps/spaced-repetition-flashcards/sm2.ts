export type Rating = 'again' | 'hard' | 'good' | 'easy';
export type CardStatus = 'new' | 'learning' | 'review';
export type StatusFilter = 'all' | 'due' | 'new' | 'learning' | 'review';
export type StarterDeckId = 'web-performance' | 'vietnamese-greetings' | 'js-async';
export type ImportFormat = 'auto' | 'csv' | 'tsv' | 'json';
export type ImportMergeMode = 'append' | 'replace';
export type ExportFormat = 'csv' | 'tsv' | 'json';

export type Flashcard = {
  id: string;
  front: string;
  back: string;
  hint: string;
  tags: string[];
  reps: number;
  intervalDays: number;
  easeFactor: number;
  lapses: number;
  dueAt: number;
  lastReviewedAt: number | null;
  status: CardStatus;
};

export type ReviewRecord = {
  cardId: string;
  rating: Rating;
  reviewedAt: number;
};

export type Deck = {
  version: 1;
  id: string;
  title: string;
  cards: Flashcard[];
  createdAt: number;
  updatedAt: number;
};

export type IntervalPreview = {
  rating: Rating;
  unit: 'm' | 'd';
  value: number;
  intervalDays: number;
  nextReps: number;
  nextEaseFactor: number;
  nextDueAt: number;
  nextStatus: CardStatus;
};

export type DeckStats = {
  total: number;
  dueNow: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  reviewedCount: number;
  passedCount: number;
  retentionRate: number;
  averageEase: number;
  masteredCount: number;
};

export type ForecastDay = {
  dayOffset: number;
  count: number;
  isToday: boolean;
};

export type DueForecast = {
  days: ForecastDay[];
  maxCount: number;
  beyondCount: number;
  totalScheduled: number;
};

export type ImportError =
  | 'empty'
  | 'too-large'
  | 'too-many-cards'
  | 'invalid-json'
  | 'invalid-schema'
  | 'invalid-cards'
  | 'no-valid-rows';

export type CardInput = {
  front: string;
  back: string;
  hint?: string;
  tags?: string[] | string;
};

export type FilterOptions = {
  query: string;
  tag: string;
  status: StatusFilter;
  now: number;
};

export type CardValidationError = 'empty-front' | 'empty-back' | 'deck-full';

export const MIN_EASE_FACTOR = 1.3;
export const INITIAL_EASE_FACTOR = 2.5;
export const MAX_EASE_FACTOR = 5.0;
export const MAX_CARDS = 500;
export const MAX_TEXT_LENGTH = 500;
export const MAX_TAG_LENGTH = 40;
export const MAX_TAGS_PER_CARD = 8;
export const MAX_DECK_TITLE_LENGTH = 100;
export const MAX_IMPORT_BYTES = 500_000;
export const MAX_INTERVAL_DAYS = 3650;
export const LEARNING_RETRY_MINUTES = 10;
export const MS_PER_MINUTE = 60_000;
export const MS_PER_DAY = 86_400_000;
export const FORECAST_DAYS = 14;
export const MASTERED_INTERVAL_DAYS = 21;

export const RATINGS: readonly Rating[] = ['again', 'hard', 'good', 'easy'];
export const STARTER_DECK_IDS: readonly StarterDeckId[] = [
  'web-performance',
  'vietnamese-greetings',
  'js-async',
];

const QUALITY_MAP: Record<Rating, number> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
};

let idCounter = 0;

export function makeId(prefix = 'card'): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

function roundEase(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeTags(raw: string[] | string | undefined): string[] {
  if (!raw) return [];
  const items: string[] = Array.isArray(raw) ? raw : raw.split(/[;,]/);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const cleaned = item.trim().slice(0, MAX_TAG_LENGTH);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= MAX_TAGS_PER_CARD) break;
  }
  return result;
}

export function createCard(input: CardInput, id?: string): Flashcard {
  return {
    id: id && id.trim() ? id.trim() : makeId('c'),
    front: input.front.trim().slice(0, MAX_TEXT_LENGTH),
    back: input.back.trim().slice(0, MAX_TEXT_LENGTH),
    hint: (input.hint ?? '').trim().slice(0, MAX_TEXT_LENGTH),
    tags: normalizeTags(input.tags),
    reps: 0,
    intervalDays: 0,
    easeFactor: INITIAL_EASE_FACTOR,
    lapses: 0,
    dueAt: 0,
    lastReviewedAt: null,
    status: 'new',
  };
}

/**
 * Computes the next ease factor using the authentic SM-2 formula:
 * EF' = max(1.3, EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
 */
export function nextEaseFactor(currentEf: number, rating: Rating): number {
  const q = QUALITY_MAP[rating];
  const diff = 5 - q;
  const delta = 0.1 - diff * (0.08 + diff * 0.02);
  return roundEase(clamp(currentEf + delta, MIN_EASE_FACTOR, MAX_EASE_FACTOR));
}

/**
 * Applies one SM-2 review to a card and returns an immutable updated copy.
 */
export function reviewCard(card: Flashcard, rating: Rating, now: number): Flashcard {
  const ef = nextEaseFactor(card.easeFactor, rating);

  if (rating === 'again') {
    return {
      ...card,
      reps: 0,
      intervalDays: 0,
      easeFactor: ef,
      lapses: card.lapses + 1,
      dueAt: now + LEARNING_RETRY_MINUTES * MS_PER_MINUTE,
      lastReviewedAt: now,
      status: 'learning',
    };
  }

  let intervalDays: number;
  let nextReps: number;

  if (rating === 'hard') {
    if (card.reps === 0) {
      nextReps = 1;
      intervalDays = 1;
    } else if (card.reps === 1) {
      nextReps = 2;
      intervalDays = 3;
    } else {
      nextReps = card.reps + 1;
      intervalDays = Math.max(card.intervalDays + 1, Math.round(card.intervalDays * 1.2));
    }
  } else if (rating === 'good') {
    if (card.reps === 0) {
      nextReps = 1;
      intervalDays = 1;
    } else if (card.reps === 1) {
      nextReps = 2;
      intervalDays = 6;
    } else {
      nextReps = card.reps + 1;
      intervalDays = Math.max(card.intervalDays + 1, Math.round(card.intervalDays * card.easeFactor));
    }
  } else {
    // easy
    if (card.reps === 0) {
      nextReps = 1;
      intervalDays = 4;
    } else if (card.reps === 1) {
      nextReps = 2;
      intervalDays = 10;
    } else {
      nextReps = card.reps + 1;
      intervalDays = Math.max(card.intervalDays + 2, Math.round(card.intervalDays * ef * 1.3));
    }
  }

  const clampedDays = clamp(intervalDays, 1, MAX_INTERVAL_DAYS);

  return {
    ...card,
    reps: nextReps,
    intervalDays: clampedDays,
    easeFactor: ef,
    dueAt: now + clampedDays * MS_PER_DAY,
    lastReviewedAt: now,
    status: 'review',
  };
}

export function previewRating(card: Flashcard, rating: Rating, now: number): IntervalPreview {
  const updated = reviewCard(card, rating, now);
  if (rating === 'again') {
    return {
      rating,
      unit: 'm',
      value: LEARNING_RETRY_MINUTES,
      intervalDays: 0,
      nextReps: updated.reps,
      nextEaseFactor: updated.easeFactor,
      nextDueAt: updated.dueAt,
      nextStatus: updated.status,
    };
  }
  return {
    rating,
    unit: 'd',
    value: updated.intervalDays,
    intervalDays: updated.intervalDays,
    nextReps: updated.reps,
    nextEaseFactor: updated.easeFactor,
    nextDueAt: updated.dueAt,
    nextStatus: updated.status,
  };
}

export function previewAllRatings(card: Flashcard, now: number): IntervalPreview[] {
  return RATINGS.map((rating) => previewRating(card, rating, now));
}

export function isCardDue(card: Flashcard, now: number): boolean {
  return card.dueAt <= now;
}

const STATUS_PRIORITY: Record<CardStatus, number> = {
  learning: 0,
  review: 1,
  new: 2,
};

export function getDueQueue(cards: readonly Flashcard[], now: number): Flashcard[] {
  const due: { card: Flashcard; index: number }[] = [];
  for (let i = 0; i < cards.length; i += 1) {
    if (isCardDue(cards[i], now)) {
      due.push({ card: cards[i], index: i });
    }
  }
  due.sort((a, b) => {
    const pDiff = STATUS_PRIORITY[a.card.status] - STATUS_PRIORITY[b.card.status];
    if (pDiff !== 0) return pDiff;
    if (a.card.status !== 'new' && a.card.dueAt !== b.card.dueAt) {
      return a.card.dueAt - b.card.dueAt;
    }
    return a.index - b.index;
  });
  return due.map((entry) => entry.card);
}

export function collectAllTags(cards: readonly Flashcard[]): string[] {
  const tagMap = new Map<string, string>();
  for (const card of cards) {
    for (const tag of card.tags) {
      const key = tag.toLowerCase();
      if (!tagMap.has(key)) tagMap.set(key, tag);
    }
  }
  return Array.from(tagMap.values()).sort((a, b) => a.localeCompare(b));
}

export function filterCards(cards: readonly Flashcard[], options: FilterOptions): Flashcard[] {
  const needle = options.query.trim().toLowerCase();
  const tagNeedle = options.tag.trim().toLowerCase();
  return cards.filter((card) => {
    if (options.status === 'due' && !isCardDue(card, options.now)) return false;
    if (
      (options.status === 'new' ||
        options.status === 'learning' ||
        options.status === 'review') &&
      card.status !== options.status
    ) {
      return false;
    }
    if (tagNeedle && !card.tags.some((t) => t.toLowerCase() === tagNeedle)) {
      return false;
    }
    if (!needle) return true;
    const haystack = [card.front, card.back, card.hint, ...card.tags].join(' ').toLowerCase();
    return haystack.includes(needle);
  });
}

export function computeDeckStats(
  cards: readonly Flashcard[],
  reviews: readonly ReviewRecord[],
  now: number,
): DeckStats {
  let dueNow = 0;
  let newCount = 0;
  let learningCount = 0;
  let reviewCount = 0;
  let easeSum = 0;
  let masteredCount = 0;

  for (const card of cards) {
    if (isCardDue(card, now)) dueNow += 1;
    if (card.status === 'new') newCount += 1;
    else if (card.status === 'learning') learningCount += 1;
    else reviewCount += 1;
    easeSum += card.easeFactor;
    if (card.intervalDays >= MASTERED_INTERVAL_DAYS) masteredCount += 1;
  }

  let passedCount = 0;
  for (const entry of reviews) {
    if (entry.rating !== 'again') passedCount += 1;
  }
  const reviewedCount = reviews.length;
  const retentionRate = reviewedCount > 0 ? passedCount / reviewedCount : 0;
  const averageEase = cards.length > 0 ? roundEase(easeSum / cards.length) : INITIAL_EASE_FACTOR;

  return {
    total: cards.length,
    dueNow,
    newCount,
    learningCount,
    reviewCount,
    reviewedCount,
    passedCount,
    retentionRate,
    averageEase,
    masteredCount,
  };
}

export function computeDueForecast(
  cards: readonly Flashcard[],
  now: number,
  numDays: number = FORECAST_DAYS,
): DueForecast {
  const safeDays = Math.max(1, Math.min(60, Math.floor(numDays)));
  const counts: number[] = Array.from({ length: safeDays }, () => 0);
  let beyondCount = 0;

  for (const card of cards) {
    if (card.dueAt <= now || card.status === 'learning') {
      counts[0] += 1;
      continue;
    }
    const dayOffset = Math.max(0, Math.round((card.dueAt - now) / MS_PER_DAY));
    if (dayOffset >= safeDays) {
      beyondCount += 1;
    } else {
      counts[dayOffset] += 1;
    }
  }

  let maxCount = 0;
  let totalScheduled = 0;
  const days: ForecastDay[] = counts.map((count, idx) => {
    if (count > maxCount) maxCount = count;
    totalScheduled += count;
    return {
      dayOffset: idx,
      count,
      isToday: idx === 0,
    };
  });

  return {
    days,
    maxCount,
    beyondCount,
    totalScheduled,
  };
}

export function addCardToDeck(
  deck: Deck,
  input: CardInput,
  now: number,
): { ok: true; deck: Deck; card: Flashcard } | { ok: false; error: CardValidationError } {
  if (deck.cards.length >= MAX_CARDS) {
    return { ok: false, error: 'deck-full' };
  }
  const front = input.front.trim();
  const back = input.back.trim();
  if (!front) return { ok: false, error: 'empty-front' };
  if (!back) return { ok: false, error: 'empty-back' };
  const card = createCard({ front, back, hint: input.hint, tags: input.tags });
  return {
    ok: true,
    card,
    deck: {
      ...deck,
      cards: [...deck.cards, card],
      updatedAt: now,
    },
  };
}

export function updateCardInDeck(
  deck: Deck,
  cardId: string,
  input: CardInput,
  now: number,
): { ok: true; deck: Deck } | { ok: false; error: CardValidationError } {
  const front = input.front.trim();
  const back = input.back.trim();
  if (!front) return { ok: false, error: 'empty-front' };
  if (!back) return { ok: false, error: 'empty-back' };
  const cards = deck.cards.map((card) =>
    card.id === cardId
      ? {
          ...card,
          front: front.slice(0, MAX_TEXT_LENGTH),
          back: back.slice(0, MAX_TEXT_LENGTH),
          hint: (input.hint ?? '').trim().slice(0, MAX_TEXT_LENGTH),
          tags: normalizeTags(input.tags),
        }
      : card,
  );
  return { ok: true, deck: { ...deck, cards, updatedAt: now } };
}

export function deleteCardFromDeck(deck: Deck, cardId: string, now: number): Deck {
  return {
    ...deck,
    cards: deck.cards.filter((c) => c.id !== cardId),
    updatedAt: now,
  };
}

export function applyReviewToDeck(
  deck: Deck,
  cardId: string,
  rating: Rating,
  now: number,
): Deck {
  const cards = deck.cards.map((card) =>
    card.id === cardId ? reviewCard(card, rating, now) : card,
  );
  return { ...deck, cards, updatedAt: now };
}

export function resetCardProgress(card: Flashcard): Flashcard {
  return {
    ...card,
    reps: 0,
    intervalDays: 0,
    easeFactor: INITIAL_EASE_FACTOR,
    lapses: 0,
    dueAt: 0,
    lastReviewedAt: null,
    status: 'new',
  };
}

export function resetDeckCardScheduling(deck: Deck, cardId: string, now: number): Deck {
  return {
    ...deck,
    cards: deck.cards.map((c) => (c.id === cardId ? resetCardProgress(c) : c)),
    updatedAt: now,
  };
}

export function resetDeckScheduling(deck: Deck, now: number): Deck {
  return {
    ...deck,
    cards: deck.cards.map(resetCardProgress),
    updatedAt: now,
  };
}

export function mergeCardsIntoDeck(
  deck: Deck,
  incoming: readonly Flashcard[],
  mode: ImportMergeMode,
  now: number,
): { ok: true; deck: Deck; added: number } | { ok: false; error: ImportError } {
  if (mode === 'replace') {
    if (incoming.length > MAX_CARDS) {
      return { ok: false, error: 'too-many-cards' };
    }
    return {
      ok: true,
      added: incoming.length,
      deck: {
        ...deck,
        cards: incoming.slice(0, MAX_CARDS),
        updatedAt: now,
      },
    };
  }
  const available = MAX_CARDS - deck.cards.length;
  if (available <= 0 || incoming.length > available) {
    return { ok: false, error: 'too-many-cards' };
  }
  const existingIds = new Set(deck.cards.map((c) => c.id));
  const uniqueIncoming = incoming.map((card) =>
    existingIds.has(card.id) ? { ...card, id: makeId('c') } : card,
  );
  return {
    ok: true,
    added: uniqueIncoming.length,
    deck: {
      ...deck,
      cards: [...deck.cards, ...uniqueIncoming],
      updatedAt: now,
    },
  };
}

// ---------------------------------------------------------------------------
// RFC 4180 CSV & Anki TSV Parsing / Formula-Safe Export
// ---------------------------------------------------------------------------

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeSpreadsheetFormula(value: string): string {
  if (!value) return value;
  if (FORMULA_PREFIX_RE.test(value)) {
    return "'" + value;
  }
  return value;
}

export function encodeCsvField(raw: string): string {
  const safe = sanitizeSpreadsheetFormula(raw);
  if (/[",\r\n]/.test(safe)) {
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  return safe;
}

export function encodeTsvField(raw: string): string {
  const flattened = raw.replace(/\r\n|\r|\n/g, ' ').replaceAll('\t', ' ');
  return sanitizeSpreadsheetFormula(flattened);
}

export function exportDeckCsv(deck: Deck): string {
  const lines: string[] = ['front,back,hint,tags'];
  for (const card of deck.cards) {
    const row = [
      encodeCsvField(card.front),
      encodeCsvField(card.back),
      encodeCsvField(card.hint),
      encodeCsvField(card.tags.join(';')),
    ];
    lines.push(row.join(','));
  }
  return lines.join('\n');
}

export function exportDeckTsv(deck: Deck): string {
  const lines: string[] = [];
  for (const card of deck.cards) {
    const row = [
      encodeTsvField(card.front),
      encodeTsvField(card.back),
      encodeTsvField(card.hint),
      encodeTsvField(card.tags.join(' ')),
    ];
    lines.push(row.join('\t'));
  }
  return lines.join('\n');
}

export function exportDeckJson(deck: Deck): string {
  return JSON.stringify(deck, null, 2);
}

export function stripBom(text: string): string {
  return text.startsWith('\uFEFF') ? text.slice(1) : text;
}

export function detectDelimiter(raw: string): ',' | '\t' {
  const cleaned = stripBom(raw);
  let inQuotes = false;
  let tabs = 0;
  let commas = 0;
  let sawContent = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (ch === '"') {
      if (inQuotes && cleaned[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      sawContent = true;
      continue;
    }
    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      if (sawContent) break;
      continue;
    }
    if (!inQuotes) {
      if (ch === '\t') tabs += 1;
      else if (ch === ',') commas += 1;
      else if (ch.trim() !== '') sawContent = true;
    }
  }

  return tabs > 0 && tabs >= commas ? '\t' : ',';
}

/**
 * Full RFC 4180 parser supporting quoted delimiters, embedded newlines,
 * and doubled quotes ("").
 */
export function parseDelimited(raw: string, delimiter: ',' | '\t'): string[][] {
  const input = stripBom(raw);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
      i += 1;
      continue;
    }

    if (ch === delimiter) {
      row.push(field);
      field = '';
      i += 1;
      continue;
    }

    if (ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += input[i + 1] === '\n' ? 2 : 1;
      continue;
    }

    if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
      continue;
    }

    field += ch;
    i += 1;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

const FRONT_HEADERS = new Set(['front', 'question', 'term', 'prompt']);
const BACK_HEADERS = new Set(['back', 'answer', 'definition', 'meaning']);

function isHeaderRow(row: readonly string[]): boolean {
  if (row.length < 2) return false;
  const c0 = row[0].trim().toLowerCase();
  const c1 = row[1].trim().toLowerCase();
  return FRONT_HEADERS.has(c0) && BACK_HEADERS.has(c1);
}

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function importCardsFromDelimited(
  raw: string,
  format: 'auto' | 'csv' | 'tsv',
):
  | { ok: true; cards: Flashcard[]; skippedRows: number; delimiter: ',' | '\t' }
  | { ok: false; error: ImportError } {
  const trimmed = stripBom(raw).trim();
  if (!trimmed) return { ok: false, error: 'empty' };
  if (utf8ByteLength(trimmed) > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'too-large' };
  }

  const delimiter: ',' | '\t' = format === 'auto' ? detectDelimiter(trimmed) : format === 'tsv' ? '\t' : ',';
  const rows = parseDelimited(trimmed, delimiter);
  if (rows.length === 0) return { ok: false, error: 'no-valid-rows' };

  const startIndex = isHeaderRow(rows[0]) ? 1 : 0;
  const cards: Flashcard[] = [];
  let skippedRows = 0;

  for (let i = startIndex; i < rows.length; i += 1) {
    const r = rows[i];
    const front = (r[0] ?? '').trim();
    const back = (r[1] ?? '').trim();
    if (!front || !back) {
      skippedRows += 1;
      continue;
    }
    const hint = (r[2] ?? '').trim();
    const rawTags = (r[3] ?? '').trim();
    const tags = delimiter === '\t'
      ? rawTags.split(/[;,\s]+/).filter(Boolean)
      : rawTags.split(/[;]+/).filter(Boolean);
    cards.push(createCard({ front, back, hint, tags }));
    if (cards.length > MAX_CARDS) {
      return { ok: false, error: 'too-many-cards' };
    }
  }

  if (cards.length === 0) {
    return { ok: false, error: 'no-valid-rows' };
  }

  return { ok: true, cards, skippedRows, delimiter };
}

function isValidStatus(value: unknown): value is CardStatus {
  return value === 'new' || value === 'learning' || value === 'review';
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function importDeckJson(
  raw: string,
): { ok: true; deck: Deck } | { ok: false; error: ImportError } {
  const trimmed = stripBom(raw).trim();
  if (!trimmed) return { ok: false, error: 'empty' };
  if (utf8ByteLength(trimmed) > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'too-large' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'invalid-json' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'invalid-schema' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1 || !Array.isArray(obj.cards)) {
    return { ok: false, error: 'invalid-schema' };
  }

  if (obj.cards.length === 0) {
    return { ok: false, error: 'invalid-cards' };
  }
  if (obj.cards.length > MAX_CARDS) {
    return { ok: false, error: 'too-many-cards' };
  }

  const seenIds = new Set<string>();
  const cards: Flashcard[] = [];

  for (const item of obj.cards) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'invalid-cards' };
    }
    const c = item as Record<string, unknown>;
    if (typeof c.id !== 'string' || !c.id.trim() || seenIds.has(c.id)) {
      return { ok: false, error: 'invalid-cards' };
    }
    if (typeof c.front !== 'string' || !c.front.trim()) {
      return { ok: false, error: 'invalid-cards' };
    }
    if (typeof c.back !== 'string' || !c.back.trim()) {
      return { ok: false, error: 'invalid-cards' };
    }
    if (
      !isFiniteNonNegative(c.reps) ||
      !isFiniteNonNegative(c.intervalDays) ||
      c.intervalDays > MAX_INTERVAL_DAYS ||
      typeof c.easeFactor !== 'number' ||
      !Number.isFinite(c.easeFactor) ||
      c.easeFactor < MIN_EASE_FACTOR ||
      c.easeFactor > MAX_EASE_FACTOR ||
      !isFiniteNonNegative(c.lapses) ||
      !isFiniteNonNegative(c.dueAt) ||
      !isValidStatus(c.status)
    ) {
      return { ok: false, error: 'invalid-cards' };
    }
    const lastReviewedAt =
      c.lastReviewedAt === null || c.lastReviewedAt === undefined
        ? null
        : isFiniteNonNegative(c.lastReviewedAt)
          ? c.lastReviewedAt
          : null;
    const rawTags = Array.isArray(c.tags)
      ? c.tags.filter((t): t is string => typeof t === 'string')
      : [];

    seenIds.add(c.id);
    cards.push({
      id: c.id.trim(),
      front: c.front.trim().slice(0, MAX_TEXT_LENGTH),
      back: c.back.trim().slice(0, MAX_TEXT_LENGTH),
      hint: typeof c.hint === 'string' ? c.hint.trim().slice(0, MAX_TEXT_LENGTH) : '',
      tags: normalizeTags(rawTags),
      reps: Math.floor(c.reps),
      intervalDays: Math.round(c.intervalDays),
      easeFactor: roundEase(c.easeFactor),
      lapses: Math.floor(c.lapses),
      dueAt: Math.round(c.dueAt),
      lastReviewedAt,
      status: c.status,
    });
  }

  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim().slice(0, MAX_DECK_TITLE_LENGTH)
      : 'Flashcard Deck';
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : makeId('deck');
  const createdAt = isFiniteNonNegative(obj.createdAt) ? obj.createdAt : 0;
  const updatedAt = isFiniteNonNegative(obj.updatedAt) ? obj.updatedAt : createdAt;

  return {
    ok: true,
    deck: {
      version: 1,
      id,
      title,
      cards,
      createdAt,
      updatedAt,
    },
  };
}

// ---------------------------------------------------------------------------
// 3 Built-in Starter Decks
// ---------------------------------------------------------------------------

type SeedCard = {
  id: string;
  front: string;
  back: string;
  hint: string;
  tags: string[];
};

const WEB_PERF_SEED: readonly SeedCard[] = [
  {
    id: 'wp-1',
    front: 'LCP (Largest Contentful Paint)',
    back: 'Measures loading performance — the time until the largest visible text block or image renders. Good score: <= 2.5s.',
    hint: 'Core Web Vital for perceived load speed',
    tags: ['cwv', 'loading'],
  },
  {
    id: 'wp-2',
    front: 'CLS (Cumulative Layout Shift)',
    back: 'Measures visual stability by quantifying unexpected element shifts during page life. Good score: <= 0.1.',
    hint: 'Reserve width/height on images and embeds',
    tags: ['cwv', 'stability'],
  },
  {
    id: 'wp-3',
    front: 'INP (Interaction to Next Paint)',
    back: 'Measures responsiveness across all user clicks, taps, and key presses during a visit. Good score: <= 200ms.',
    hint: 'Replaced FID as a Core Web Vital in 2024',
    tags: ['cwv', 'interactivity'],
  },
  {
    id: 'wp-4',
    front: 'TTFB (Time to First Byte)',
    back: 'Time from the browser sending an HTTP request until it receives the very first byte of the response.',
    hint: 'DNS + TCP/TLS + server processing time',
    tags: ['network', 'loading'],
  },
  {
    id: 'wp-5',
    front: 'Tree Shaking',
    back: 'Build-time dead-code elimination that drops unused ES module exports from the final JavaScript bundle.',
    hint: 'Requires static import/export syntax',
    tags: ['bundling', 'js'],
  },
  {
    id: 'wp-6',
    front: 'Code Splitting',
    back: 'Breaking a large bundle into smaller on-demand chunks loaded via dynamic import() when actually needed.',
    hint: 'Reduces initial JS parse and execution cost',
    tags: ['bundling', 'loading'],
  },
  {
    id: 'wp-7',
    front: 'Critical Rendering Path',
    back: 'Sequence the browser executes to paint pixels: DOM + CSSOM -> Render Tree -> Layout -> Paint -> Composite.',
    hint: 'Render-blocking CSS delays first paint',
    tags: ['rendering', 'browser'],
  },
  {
    id: 'wp-8',
    front: 'Resource Hint: preconnect',
    back: 'Tells the browser to perform DNS lookup, TCP handshake, and TLS negotiation early for an important third-party origin.',
    hint: 'Use sparingly for origins needed immediately',
    tags: ['network', 'html'],
  },
];

const VIETNAMESE_SEED: readonly SeedCard[] = [
  {
    id: 'vi-1',
    front: 'Xin chào',
    back: 'Hello / Hi (polite all-purpose greeting)',
    hint: 'Pronounced roughly: sin chow',
    tags: ['greeting', 'basic'],
  },
  {
    id: 'vi-2',
    front: 'Cảm ơn bạn rất nhiều',
    back: 'Thank you very much',
    hint: 'Replace "bạn" with anh/chị/em to match age',
    tags: ['polite', 'basic'],
  },
  {
    id: 'vi-3',
    front: 'Bạn khỏe không?',
    back: 'How are you?',
    hint: 'Literally: you healthy question-word',
    tags: ['greeting', 'question'],
  },
  {
    id: 'vi-4',
    front: 'Rất vui được gặp bạn',
    back: 'Nice to meet you',
    hint: 'Literally: very happy to meet you',
    tags: ['greeting', 'polite'],
  },
  {
    id: 'vi-5',
    front: 'Xin lỗi',
    back: 'Sorry / Excuse me',
    hint: 'Used for both apologies and getting attention',
    tags: ['polite', 'basic'],
  },
  {
    id: 'vi-6',
    front: 'Tạm biệt',
    back: 'Goodbye',
    hint: 'Formal; friends often say "bai" or "hẹn gặp lại"',
    tags: ['farewell', 'basic'],
  },
  {
    id: 'vi-7',
    front: 'Hẹn gặp lại',
    back: 'See you again / See you later',
    hint: 'Literally: promise meet again',
    tags: ['farewell', 'polite'],
  },
  {
    id: 'vi-8',
    front: 'Chúc ngủ ngon',
    back: 'Good night (sleep well)',
    hint: 'Literally: wish sleep delicious',
    tags: ['farewell', 'daily'],
  },
];

const JS_ASYNC_SEED: readonly SeedCard[] = [
  {
    id: 'js-1',
    front: 'Closure',
    back: 'A function bundled together with references to its surrounding lexical environment, allowing access to outer variables after the outer function returns.',
    hint: 'Commonly used for private state and factories',
    tags: ['closures', 'scope'],
  },
  {
    id: 'js-2',
    front: 'Lexical Scoping',
    back: 'Variable visibility is determined by where functions and blocks are written in source code, not where they are called at runtime.',
    hint: 'Static scope vs dynamic scope',
    tags: ['scope', 'fundamentals'],
  },
  {
    id: 'js-3',
    front: 'Microtask Queue',
    back: 'High-priority job queue (Promise callbacks, queueMicrotask) drained completely after the call stack empties and before the next macrotask or repaint.',
    hint: 'Runs before setTimeout(fn, 0)',
    tags: ['async', 'event-loop'],
  },
  {
    id: 'js-4',
    front: 'Promise.all vs Promise.allSettled',
    back: 'Promise.all rejects immediately on the first failure; Promise.allSettled waits for every promise and returns each fulfilled or rejected outcome.',
    hint: 'Fail-fast vs complete status report',
    tags: ['promises', 'async'],
  },
  {
    id: 'js-5',
    front: 'async / await',
    back: 'Syntactic sugar over Promises: an async function always returns a Promise, and await pauses execution of that function until the Promise settles.',
    hint: 'Wrap await calls in try/catch for errors',
    tags: ['promises', 'async'],
  },
  {
    id: 'js-6',
    front: 'Temporal Dead Zone (TDZ)',
    back: 'Period between entering a block scope and executing a let/const declaration during which reading the binding throws a ReferenceError.',
    hint: 'Does not throw for var (hoisted as undefined)',
    tags: ['scope', 'hoisting'],
  },
  {
    id: 'js-7',
    front: 'Debounce vs Throttle',
    back: 'Debounce waits until events pause for N ms before firing once; Throttle fires at most once every N ms while events continue.',
    hint: 'Search input = debounce; scroll = throttle',
    tags: ['closures', 'patterns'],
  },
  {
    id: 'js-8',
    front: 'Stale Closure Bug',
    back: 'Occurs when a memoized callback or timer captures an outdated variable value from an earlier render or scope execution.',
    hint: 'Fix with fresh dependencies or a mutable ref',
    tags: ['closures', 'debugging'],
  },
];

const SEED_MAP: Record<StarterDeckId, readonly SeedCard[]> = {
  'web-performance': WEB_PERF_SEED,
  'vietnamese-greetings': VIETNAMESE_SEED,
  'js-async': JS_ASYNC_SEED,
};

export function createStarterDeck(
  deckId: StarterDeckId,
  title: string,
  now: number,
): Deck {
  const seed = SEED_MAP[deckId];
  return {
    version: 1,
    id: deckId,
    title: title.trim().slice(0, MAX_DECK_TITLE_LENGTH) || deckId,
    cards: seed.map((entry) =>
      createCard(
        {
          front: entry.front,
          back: entry.back,
          hint: entry.hint,
          tags: entry.tags,
        },
        entry.id,
      ),
    ),
    createdAt: now,
    updatedAt: now,
  };
}
