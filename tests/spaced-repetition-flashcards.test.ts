import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FORECAST_DAYS,
  INITIAL_EASE_FACTOR,
  LEARNING_RETRY_MINUTES,
  MAX_CARDS,
  MAX_IMPORT_BYTES,
  MIN_EASE_FACTOR,
  MS_PER_DAY,
  MS_PER_MINUTE,
  STARTER_DECK_IDS,
  addCardToDeck,
  applyReviewToDeck,
  collectAllTags,
  computeDeckStats,
  computeDueForecast,
  createCard,
  createStarterDeck,
  deleteCardFromDeck,
  detectDelimiter,
  encodeCsvField,
  exportDeckCsv,
  exportDeckJson,
  exportDeckTsv,
  filterCards,
  getDueQueue,
  importCardsFromDelimited,
  importDeckJson,
  mergeCardsIntoDeck,
  nextEaseFactor,
  parseDelimited,
  previewAllRatings,
  resetDeckCardScheduling,
  resetDeckScheduling,
  reviewCard,
  sanitizeSpreadsheetFormula,
  updateCardInDeck,
} from '../src/apps/spaced-repetition-flashcards/sm2.ts';

const BASE_TIME = Date.UTC(2026, 0, 1, 9, 0, 0);

test('SM-2 worked example: Good 1 -> 6 -> 15 -> Easy 51 (and Again resets reps to 0)', () => {
  const card0 = createCard({ front: 'LCP', back: 'Largest Contentful Paint' }, 'w-1');
  assert.equal(card0.reps, 0);
  assert.equal(card0.intervalDays, 0);
  assert.equal(card0.easeFactor, INITIAL_EASE_FACTOR);

  // 1st Good -> 1 day, EF 2.50
  const c1 = reviewCard(card0, 'good', BASE_TIME);
  assert.equal(c1.reps, 1);
  assert.equal(c1.intervalDays, 1);
  assert.equal(c1.easeFactor, 2.5);
  assert.equal(c1.status, 'review');
  assert.equal(c1.dueAt, BASE_TIME + 1 * MS_PER_DAY);

  // 2nd Good -> 6 days, EF 2.50
  const c2 = reviewCard(c1, 'good', c1.dueAt);
  assert.equal(c2.reps, 2);
  assert.equal(c2.intervalDays, 6);
  assert.equal(c2.easeFactor, 2.5);

  // 3rd Good -> round(6 * 2.5) = 15 days, EF 2.50
  const c3 = reviewCard(c2, 'good', c2.dueAt);
  assert.equal(c3.reps, 3);
  assert.equal(c3.intervalDays, 15);
  assert.equal(c3.easeFactor, 2.5);

  // Branch A: 4th Easy -> EF 2.60, round(15 * 2.60 * 1.3) = 51 days
  const c4Easy = reviewCard(c3, 'easy', c3.dueAt);
  assert.equal(c4Easy.reps, 4);
  assert.equal(c4Easy.easeFactor, 2.6);
  assert.equal(c4Easy.intervalDays, 51);

  // Branch B: 4th Again -> reps 0, lapses 1, EF 1.96, retry in 10 min
  const c4Again = reviewCard(c3, 'again', c3.dueAt);
  assert.equal(c4Again.reps, 0);
  assert.equal(c4Again.lapses, 1);
  assert.equal(c4Again.intervalDays, 0);
  assert.equal(c4Again.easeFactor, 1.96);
  assert.equal(c4Again.status, 'learning');
  assert.equal(c4Again.dueAt, c3.dueAt + LEARNING_RETRY_MINUTES * MS_PER_MINUTE);
});

test('SM-2 ease factor never drops below 1.30 floor', () => {
  let card = createCard({ front: 'Q', back: 'A' }, 'ef-1');
  for (let i = 0; i < 10; i += 1) {
    card = reviewCard(card, 'again', BASE_TIME + i * MS_PER_MINUTE);
  }
  assert.equal(card.easeFactor, MIN_EASE_FACTOR);
  assert.equal(card.reps, 0);
  assert.equal(card.lapses, 10);
  assert.equal(nextEaseFactor(1.3, 'again'), 1.3);
  assert.equal(nextEaseFactor(1.3, 'hard'), 1.3);
  assert.equal(nextEaseFactor(1.3, 'easy'), 1.4);
});

test('SM-2 Hard and Easy progression on new and learning cards', () => {
  const fresh = createCard({ front: 'Closure', back: 'Function + lexical env' }, 'he-1');

  const h1 = reviewCard(fresh, 'hard', BASE_TIME);
  assert.equal(h1.reps, 1);
  assert.equal(h1.intervalDays, 1);
  assert.equal(h1.easeFactor, 2.36);

  const h2 = reviewCard(h1, 'hard', h1.dueAt);
  assert.equal(h2.reps, 2);
  assert.equal(h2.intervalDays, 3);
  assert.equal(h2.easeFactor, 2.22);

  const h3 = reviewCard(h2, 'hard', h2.dueAt);
  assert.equal(h3.reps, 3);
  assert.equal(h3.intervalDays, 4);

  const e1 = reviewCard(fresh, 'easy', BASE_TIME);
  assert.equal(e1.reps, 1);
  assert.equal(e1.intervalDays, 4);
  assert.equal(e1.easeFactor, 2.6);

  const e2 = reviewCard(e1, 'easy', e1.dueAt);
  assert.equal(e2.reps, 2);
  assert.equal(e2.intervalDays, 10);
  assert.equal(e2.easeFactor, 2.7);
});

test('Interval previews match actual reviewCard output for every rating', () => {
  const newCard = createCard({ front: 'INP', back: 'Interaction to Next Paint' }, 'p-1');
  const newPreviews = previewAllRatings(newCard, BASE_TIME);
  assert.deepEqual(
    newPreviews.map((p) => `${p.value}${p.unit}`),
    ['10m', '1d', '1d', '4d'],
  );

  for (const preview of newPreviews) {
    const actual = reviewCard(newCard, preview.rating, BASE_TIME);
    assert.equal(preview.nextReps, actual.reps);
    assert.equal(preview.nextEaseFactor, actual.easeFactor);
    assert.equal(preview.nextDueAt, actual.dueAt);
    assert.equal(preview.intervalDays, actual.intervalDays);
    assert.equal(preview.nextStatus, actual.status);
  }

  const rep1Card = reviewCard(newCard, 'good', BASE_TIME);
  const rep1Previews = previewAllRatings(rep1Card, BASE_TIME + MS_PER_DAY);
  assert.deepEqual(
    rep1Previews.map((p) => `${p.value}${p.unit}`),
    ['10m', '3d', '6d', '10d'],
  );
});

test('Due queue priority orders learning retries before due reviews before new cards', () => {
  const cNew = createCard({ front: 'New', back: 'A' }, '1');
  const cReviewFuture = reviewCard(
    createCard({ front: 'Future', back: 'B' }, '2'),
    'easy',
    BASE_TIME,
  );
  const cReviewDue = reviewCard(
    createCard({ front: 'DueRev', back: 'C' }, '3'),
    'good',
    BASE_TIME - 2 * MS_PER_DAY,
  );
  const cLearning = reviewCard(
    createCard({ front: 'Learn', back: 'D' }, '4'),
    'again',
    BASE_TIME - 20 * MS_PER_MINUTE,
  );

  const queue = getDueQueue([cNew, cReviewFuture, cReviewDue, cLearning], BASE_TIME);
  assert.deepEqual(
    queue.map((c) => c.id),
    ['4', '3', '1'],
  );
});

test('Deck stats and retention rate compute accurately', () => {
  let deck = createStarterDeck('web-performance', 'Web Perf', BASE_TIME);
  deck = applyReviewToDeck(deck, 'wp-1', 'good', BASE_TIME);
  deck = applyReviewToDeck(deck, 'wp-2', 'again', BASE_TIME);
  deck = applyReviewToDeck(deck, 'wp-3', 'easy', BASE_TIME);

  const reviews = [
    { cardId: 'wp-1', rating: 'good' as const, reviewedAt: BASE_TIME },
    { cardId: 'wp-2', rating: 'again' as const, reviewedAt: BASE_TIME },
    { cardId: 'wp-3', rating: 'easy' as const, reviewedAt: BASE_TIME },
  ];

  const stats = computeDeckStats(deck.cards, reviews, BASE_TIME);
  assert.equal(stats.total, 8);
  assert.equal(stats.reviewedCount, 3);
  assert.equal(stats.passedCount, 2);
  assert.ok(Math.abs(stats.retentionRate - 2 / 3) < 1e-9);
  assert.equal(stats.learningCount, 1);
  assert.equal(stats.reviewCount, 2);
  assert.equal(stats.newCount, 5);
  // 5 new + 1 learning (10m wait means dueAt > BASE_TIME, so dueNow is 5!)
  assert.equal(stats.dueNow, 5);
});

test('14-day due forecast buckets today, upcoming days, and beyond 14 days', () => {
  const cNew = createCard({ front: 'N', back: 'A' }, 'f-0');
  const cLearn = reviewCard(createCard({ front: 'L', back: 'B' }, 'f-1'), 'again', BASE_TIME);
  const c1d = reviewCard(createCard({ front: 'D1', back: 'C' }, 'f-2'), 'good', BASE_TIME);
  const c4d = reviewCard(createCard({ front: 'D4', back: 'D' }, 'f-3'), 'easy', BASE_TIME);
  const c6d = reviewCard(
    reviewCard(createCard({ front: 'D6', back: 'E' }, 'f-4'), 'good', BASE_TIME - MS_PER_DAY),
    'good',
    BASE_TIME,
  );
  const cFar: typeof cNew = {
    ...cNew,
    id: 'f-far',
    status: 'review',
    intervalDays: 30,
    dueAt: BASE_TIME + 30 * MS_PER_DAY,
  };

  const forecast = computeDueForecast(
    [cNew, cLearn, c1d, c4d, c6d, cFar],
    BASE_TIME,
    FORECAST_DAYS,
  );
  assert.equal(forecast.days.length, 14);
  assert.equal(forecast.days[0].count, 2); // new + learning retry
  assert.equal(forecast.days[1].count, 1);
  assert.equal(forecast.days[4].count, 1);
  assert.equal(forecast.days[6].count, 1);
  assert.equal(forecast.beyondCount, 1);
  assert.equal(forecast.totalScheduled, 5);
  assert.equal(forecast.maxCount, 2);
});

test('RFC 4180 CSV handles quoted commas, embedded newlines, doubled quotes, and BOM', () => {
  const csv = [
    '\uFEFFfront,back,hint,tags',
    '"Hello, ""world""","Line 1',
    'Line 2, still back","Say it clearly",greeting;basic',
    '"Simple front","Simple back",,',
    '"Missing back","",,',
    '"",No front,,',
  ].join('\r\n');

  const rows = parseDelimited(csv, ',');
  assert.equal(rows.length, 5);
  assert.equal(rows[1][0], 'Hello, "world"');
  assert.equal(rows[1][1], 'Line 1\r\nLine 2, still back');

  const parsed = importCardsFromDelimited(csv, 'auto');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.delimiter, ',');
  assert.equal(parsed.cards.length, 2);
  assert.equal(parsed.skippedRows, 2);
  assert.equal(parsed.cards[0].front, 'Hello, "world"');
  assert.equal(parsed.cards[0].back, 'Line 1\r\nLine 2, still back');
  assert.equal(parsed.cards[0].hint, 'Say it clearly');
  assert.deepEqual(parsed.cards[0].tags, ['greeting', 'basic']);
});

test('CSV & TSV formula injection neutralization and round-trip export', () => {
  assert.equal(sanitizeSpreadsheetFormula('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeSpreadsheetFormula('+123'), "'+123");
  assert.equal(sanitizeSpreadsheetFormula('-cmd'), "'-cmd");
  assert.equal(sanitizeSpreadsheetFormula('@evil'), "'@evil");
  assert.equal(sanitizeSpreadsheetFormula('safe text'), 'safe text');
  assert.equal(encodeCsvField('=1+1, "hi"'), '"\'=1+1, ""hi"""');

  const deck = {
    version: 1 as const,
    id: 'test-export',
    title: 'Export Test',
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
    cards: [
      createCard(
        {
          front: '=FORMULA',
          back: 'Contains, comma\nand newline',
          hint: 'Use "quotes"',
          tags: ['t1', 't2'],
        },
        'e-1',
      ),
    ],
  };

  const csvOut = exportDeckCsv(deck);
  assert.ok(csvOut.startsWith('front,back,hint,tags\n'));
  assert.ok(csvOut.includes("'=FORMULA"));
  assert.ok(csvOut.includes('"Contains, comma\nand newline"'));
  assert.ok(csvOut.includes('"Use ""quotes"""'));

  const tsvOut = exportDeckTsv(deck);
  assert.ok(tsvOut.includes("'=FORMULA\tContains, comma and newline\tUse \"quotes\"\tt1 t2"));
  assert.equal(detectDelimiter(tsvOut), '\t');
});

test('Anki TSV parsing auto-detects tab delimiter and handles optional headers', () => {
  const tsv = [
    'front\tback\thint\ttags',
    'Xin chào\tHello\tSin chow\tgreeting basic',
    'Cảm ơn\tThank you\t\tpolite;daily',
    'Tạm biệt\tGoodbye',
  ].join('\n');

  assert.equal(detectDelimiter(tsv), '\t');
  const res = importCardsFromDelimited(tsv, 'auto');
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.delimiter, '\t');
  assert.equal(res.cards.length, 3);
  assert.deepEqual(res.cards[0].tags, ['greeting', 'basic']);
  assert.deepEqual(res.cards[1].tags, ['polite', 'daily']);
  assert.deepEqual(res.cards[2].tags, []);
});

test('JSON backup round-trip preserves exact SM-2 history and rejects invalid payloads', () => {
  let deck = createStarterDeck('vietnamese-greetings', 'VN', BASE_TIME);
  deck = applyReviewToDeck(deck, 'vi-1', 'good', BASE_TIME);
  deck = applyReviewToDeck(deck, 'vi-1', 'good', BASE_TIME + MS_PER_DAY);
  deck = applyReviewToDeck(deck, 'vi-2', 'again', BASE_TIME);

  const json = exportDeckJson(deck);
  const restored = importDeckJson(json);
  assert.equal(restored.ok, true);
  if (!restored.ok) return;
  assert.deepEqual(restored.deck, deck);

  const card1 = restored.deck.cards.find((c) => c.id === 'vi-1');
  assert.equal(card1?.reps, 2);
  assert.equal(card1?.intervalDays, 6);
  assert.equal(card1?.easeFactor, 2.5);

  const card2 = restored.deck.cards.find((c) => c.id === 'vi-2');
  assert.equal(card2?.lapses, 1);
  assert.equal(card2?.status, 'learning');

  // Error paths
  assert.deepEqual(importDeckJson('   '), { ok: false, error: 'empty' });
  assert.deepEqual(importDeckJson('not json'), { ok: false, error: 'invalid-json' });
  assert.deepEqual(importDeckJson(JSON.stringify({ version: 2, cards: [] })), {
    ok: false,
    error: 'invalid-schema',
  });
  assert.deepEqual(
    importDeckJson(
      JSON.stringify({
        version: 1,
        title: 'Bad',
        cards: [
          { ...card1, id: 'dup' },
          { ...card1, id: 'dup' },
        ],
      }),
    ),
    { ok: false, error: 'invalid-cards' },
  );
  assert.deepEqual(
    importDeckJson(
      JSON.stringify({
        version: 1,
        title: 'Bad EF',
        cards: [{ ...card1, easeFactor: 0.9 }],
      }),
    ),
    { ok: false, error: 'invalid-cards' },
  );
  assert.deepEqual(importDeckJson(' '.repeat(1) + 'x'.repeat(MAX_IMPORT_BYTES + 10)), {
    ok: false,
    error: 'too-large',
  });
});

test('Deck CRUD, merge bounds, filtering, and all 3 starter decks work cleanly', () => {
  for (const id of STARTER_DECK_IDS) {
    const starter = createStarterDeck(id, id, BASE_TIME);
    assert.ok(starter.cards.length >= 6);
    const ids = new Set(starter.cards.map((c) => c.id));
    assert.equal(ids.size, starter.cards.length);
  }

  let deck = createStarterDeck('js-async', 'JS', BASE_TIME);
  assert.deepEqual(addCardToDeck(deck, { front: ' ', back: 'B' }, BASE_TIME), {
    ok: false,
    error: 'empty-front',
  });
  assert.deepEqual(addCardToDeck(deck, { front: 'F', back: '' }, BASE_TIME), {
    ok: false,
    error: 'empty-back',
  });

  const added = addCardToDeck(
    deck,
    { front: 'Currying', back: 'Transform f(a,b) to f(a)(b)', tags: 'fp, closures' },
    BASE_TIME,
  );
  assert.equal(added.ok, true);
  if (!added.ok) return;
  deck = added.deck;

  const updated = updateCardInDeck(
    deck,
    added.card.id,
    { front: 'Currying (FP)', back: 'Unary chain', hint: 'Partial app', tags: 'fp' },
    BASE_TIME,
  );
  assert.equal(updated.ok, true);
  if (!updated.ok) return;
  deck = updated.deck;

  deck = applyReviewToDeck(deck, added.card.id, 'easy', BASE_TIME);
  assert.equal(
    filterCards(deck.cards, { query: 'unary', tag: 'fp', status: 'review', now: BASE_TIME })
      .length,
    1,
  );
  assert.equal(
    filterCards(deck.cards, { query: '', tag: '', status: 'due', now: BASE_TIME }).length,
    deck.cards.length - 1,
  );
  assert.ok(collectAllTags(deck.cards).includes('fp'));

  deck = resetDeckCardScheduling(deck, added.card.id, BASE_TIME);
  assert.equal(deck.cards.find((c) => c.id === added.card.id)?.status, 'new');

  deck = applyReviewToDeck(deck, added.card.id, 'good', BASE_TIME);
  deck = resetDeckScheduling(deck, BASE_TIME);
  assert.ok(deck.cards.every((c) => c.status === 'new' && c.reps === 0));

  deck = deleteCardFromDeck(deck, added.card.id, BASE_TIME);
  assert.equal(deck.cards.length, 8);

  const tooMany = Array.from({ length: MAX_CARDS }, (_, idx) =>
    createCard({ front: `F${idx}`, back: `B${idx}` }, `bulk-${idx}`),
  );
  assert.deepEqual(mergeCardsIntoDeck(deck, tooMany, 'append', BASE_TIME), {
    ok: false,
    error: 'too-many-cards',
  });
});
