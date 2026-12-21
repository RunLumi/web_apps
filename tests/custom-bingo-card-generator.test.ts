import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCallerColumns,
  canHaveFreeCenter,
  centerCellIndex,
  createRng,
  detectWinningLines,
  drawNextCallerItem,
  formatCardAsText,
  generateBingoDeck,
  getNumberColumnRanges,
  getWinningCellSet,
  hashSeed,
  isBlackout,
  parseColumnHeaders,
  parseCustomItems,
  requiredSquareCount,
  sanitizeWinAnsi,
  shuffleWithRng,
  type BingoConfig,
} from '../src/apps/custom-bingo-card-generator/bingo.ts';

function makeWordList(count: number): string {
  return Array.from({ length: count }, (_, i) => `Prompt ${i + 1}`).join('\n');
}

function baseConfig(overrides: Partial<BingoConfig> = {}): BingoConfig {
  return {
    mode: 'custom',
    title: 'TEST BINGO',
    columnLetters: 'BINGO',
    gridSize: 5,
    cardCount: 12,
    useFreeCenter: true,
    freeLabel: 'FREE',
    seed: 'test-seed-1',
    itemsText: makeWordList(28),
    theme: 'classic-ink',
    paperSize: 'letter',
    cardsPerPage: 4,
    includeCallerSheet: true,
    showCardNumber: true,
    showSeedFooter: true,
    ...overrides,
  };
}

describe('custom-bingo-card-generator core logic', () => {
  it('verifies the worked example: Classic 1-75, 5x5, FREE center, 12 cards, 4/page + caller sheet', () => {
    const result = generateBingoDeck(
      baseConfig({
        mode: 'numbers75',
        title: 'CLASSIC BINGO',
        columnLetters: 'BINGO',
        gridSize: 5,
        cardCount: 12,
        useFreeCenter: true,
        seed: 'classic-75',
        paperSize: 'letter',
        cardsPerPage: 4,
        includeCallerSheet: true,
      }),
    );

    assert.equal(result.ok, true);
    if (!result.ok) return;

    assert.equal(result.cards.length, 12);
    assert.equal(result.stats.uniqueCards, 12);
    assert.equal(result.stats.totalSquares, 25);
    assert.equal(result.stats.playableSquares, 24);
    assert.equal(result.stats.poolSize, 75);
    assert.equal(result.stats.pagesNeeded, 3);
    assert.equal(result.stats.callerPagesEstimate, 1);
    assert.equal(result.stats.totalPagesEstimate, 4);
    assert.equal(result.callerColumns.length, 5);
    assert.deepEqual(
      result.callerColumns.map((c) => c.items.length),
      [15, 15, 15, 15, 15],
    );

    // Every single card has exact B-I-N-G-O ranges and FREE at index 12
    const signatures = new Set<string>();
    const officialRanges = [
      [1, 15],
      [16, 30],
      [31, 45],
      [46, 60],
      [61, 75],
    ];
    for (const card of result.cards) {
      assert.equal(signatures.has(card.signature), false);
      signatures.add(card.signature);
      assert.equal(card.cells[12].isFree, true);
      assert.equal(card.cells[12].text, 'FREE');

      const seenInCard = new Set<number>();
      for (const cell of card.cells) {
        if (cell.isFree) continue;
        assert.equal(typeof cell.numericValue, 'number');
        const val = cell.numericValue!;
        const [min, max] = officialRanges[cell.col];
        assert.ok(val >= min && val <= max, `col ${cell.col} got ${val}`);
        assert.equal(seenInCard.has(val), false);
        seenInCard.add(val);
      }
      assert.equal(seenInCard.size, 24);
    }
  });

  it('produces deterministic seeded PRNG output and shuffles without mutating input', () => {
    const h1 = hashSeed('party-2026');
    const h2 = hashSeed('  party-2026  ');
    const h3 = hashSeed('party-2027');
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);

    const rngA = createRng('same-seed');
    const rngB = createRng('same-seed');
    assert.deepEqual(
      Array.from({ length: 8 }, () => rngA()),
      Array.from({ length: 8 }, () => rngB()),
    );

    const source = [1, 2, 3, 4, 5, 6];
    const shuffled = shuffleWithRng(source, createRng(42));
    assert.deepEqual(source, [1, 2, 3, 4, 5, 6]);
    assert.equal(shuffled.length, 6);
    assert.deepEqual([...shuffled].sort((a, b) => a - b), source);
  });

  it('guarantees 50 strictly unique cards in custom word mode even with minimum items', () => {
    const exactList = makeWordList(24);
    const resA = generateBingoDeck(
      baseConfig({ itemsText: exactList, cardCount: 50, seed: 'unique-50' }),
    );
    const resB = generateBingoDeck(
      baseConfig({ itemsText: exactList, cardCount: 50, seed: 'unique-50' }),
    );
    const resC = generateBingoDeck(
      baseConfig({ itemsText: exactList, cardCount: 50, seed: 'different-50' }),
    );

    assert.equal(resA.ok, true);
    assert.equal(resB.ok, true);
    assert.equal(resC.ok, true);
    if (!resA.ok || !resB.ok || !resC.ok) return;

    assert.equal(resA.cards.length, 50);
    assert.equal(resA.stats.uniqueCards, 50);
    assert.deepEqual(
      resA.cards.map((c) => c.signature),
      resB.cards.map((c) => c.signature),
    );
    assert.notDeepEqual(
      resA.cards.map((c) => c.signature),
      resC.cards.map((c) => c.signature),
    );
  });

  it('guarantees 50 unique cards in Classic 1-75 and 1-90 number modes', () => {
    const res75 = generateBingoDeck(baseConfig({ mode: 'numbers75', cardCount: 50, seed: 'n75' }));
    const res90 = generateBingoDeck(baseConfig({ mode: 'numbers90', cardCount: 50, seed: 'n90' }));
    assert.equal(res75.ok, true);
    assert.equal(res90.ok, true);
    if (!res75.ok || !res90.ok) return;

    assert.equal(res75.stats.uniqueCards, 50);
    assert.equal(res90.stats.uniqueCards, 50);
    assert.equal(res90.stats.poolSize, 90);
    assert.equal(res90.callerColumns.length, 9);

    for (const card of res90.cards) {
      const nums = card.cells.filter((c) => !c.isFree).map((c) => c.numericValue!);
      assert.equal(new Set(nums).size, 24);
      assert.ok(nums.every((n) => n >= 1 && n <= 90));
    }
  });

  it('handles 3x3, 4x4, and 5x5 FREE center rules cleanly', () => {
    assert.equal(canHaveFreeCenter(3), true);
    assert.equal(canHaveFreeCenter(4), false);
    assert.equal(canHaveFreeCenter(5), true);
    assert.equal(centerCellIndex(3), 4);
    assert.equal(centerCellIndex(5), 12);
    assert.equal(requiredSquareCount(3, true), 8);
    assert.equal(requiredSquareCount(3, false), 9);
    assert.equal(requiredSquareCount(4, true), 16);
    assert.equal(requiredSquareCount(5, true), 24);
    assert.equal(requiredSquareCount(5, false), 25);

    const res4 = generateBingoDeck(
      baseConfig({
        gridSize: 4,
        useFreeCenter: true,
        itemsText: makeWordList(16),
        cardCount: 10,
      }),
    );
    assert.equal(res4.ok, true);
    if (!res4.ok) return;
    assert.equal(res4.stats.playableSquares, 16);
    assert.ok(res4.cards[0].cells.every((c) => !c.isFree));
  });

  it('parses custom items with trimming, whitespace collapse, and case-insensitive dedupe', () => {
    const parsed = parseCustomItems('  Coffee   break \n\ncoffee break\nPet cameo\n\r\n   \nSnack time');
    assert.deepEqual(parsed, ['Coffee break', 'Pet cameo', 'Snack time']);
  });

  it('parses column headers across compact and delimited formats', () => {
    assert.deepEqual(parseColumnHeaders('MEETS', 5), ['M', 'E', 'E', 'T', 'S']);
    assert.deepEqual(parseColumnHeaders('A,B,C,D', 4), ['A', 'B', 'C', 'D']);
    assert.deepEqual(parseColumnHeaders('FUN', 3), ['F', 'U', 'N']);
    assert.deepEqual(parseColumnHeaders('', 5), ['B', 'I', 'N', 'G', 'O']);
  });

  it('returns exact partitioned ranges for 1-75 and 1-90 across grid sizes', () => {
    assert.deepEqual(getNumberColumnRanges('numbers75', 5), [
      { min: 1, max: 15 },
      { min: 16, max: 30 },
      { min: 31, max: 45 },
      { min: 46, max: 60 },
      { min: 61, max: 75 },
    ]);
    const r3 = getNumberColumnRanges('numbers75', 3);
    assert.equal(r3[0].min, 1);
    assert.equal(r3[2].max, 75);
    const r4 = getNumberColumnRanges('numbers90', 4);
    assert.equal(r4[0].min, 1);
    assert.equal(r4[3].max, 90);
  });

  it('detects rows, columns, diagonals, multiple wins, and blackout', () => {
    assert.equal(detectWinningLines(3, new Set([0, 1, 3, 4])).length, 0);

    const rowWin = detectWinningLines(3, new Set([3, 4, 5]));
    assert.equal(rowWin.length, 1);
    assert.equal(rowWin[0].kind, 'row');
    assert.equal(rowWin[0].index, 1);

    const colWin = detectWinningLines(5, new Set([2, 7, 12, 17, 22]));
    assert.equal(colWin.length, 1);
    assert.equal(colWin[0].kind, 'col');
    assert.equal(colWin[0].index, 2);

    const diagWin = detectWinningLines(3, new Set([0, 4, 8, 2, 6]));
    assert.equal(diagWin.length, 2);
    assert.deepEqual([...getWinningCellSet(diagWin)].sort((a, b) => a - b), [0, 2, 4, 6, 8]);

    assert.equal(isBlackout(3, new Set([0, 1, 2, 3, 4, 5, 6, 7])), false);
    assert.equal(isBlackout(3, new Set([0, 1, 2, 3, 4, 5, 6, 7, 8])), true);
  });

  it('draws unique items from live caller pool until exhausted', () => {
    const initial = ['B-1', 'I-20', 'N-33'];
    const rng = createRng(99);
    const seen: string[] = [];
    let remaining = initial.slice();

    for (let i = 0; i < 3; i += 1) {
      const step = drawNextCallerItem(remaining, rng);
      assert.ok(step.item !== null);
      seen.push(step.item!);
      remaining = step.remaining;
    }
    assert.equal(new Set(seen).size, 3);
    assert.equal(remaining.length, 0);
    assert.equal(drawNextCallerItem(remaining, rng).item, null);
  });

  it('formats copyable card text and builds caller columns cleanly', () => {
    const res = generateBingoDeck(baseConfig({ gridSize: 3, itemsText: makeWordList(10), cardCount: 2 }));
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const text = formatCardAsText(res.cards[0], 'Card');
    assert.ok(text.includes('TEST BINGO (Card #1)'));
    assert.equal(text.split('\n').length, 5);

    const caller = buildCallerColumns('custom', 3, ['F', 'U', 'N'], ['A', 'B', 'C', 'D']);
    assert.equal(caller.pool.length, 4);
  });

  it('sanitizes Vietnamese diacritics and special symbols for WinAnsi PDF fonts', () => {
    assert.equal(sanitizeWinAnsi('Đường dài – “Miễn phí” ★…'), 'Duong dai - "Mien phi" *...');
    assert.equal(sanitizeWinAnsi('Khám phá thiên nhiên 3×3'), 'Kham pha thien nhien 3x3');
  });

  it('validates card counts and custom item pool bounds with exact error metadata', () => {
    for (const badCount of [0, -3, 51, 2.5]) {
      const res = generateBingoDeck(baseConfig({ cardCount: badCount }));
      assert.equal(res.ok, false);
      if (!res.ok) assert.equal(res.error.code, 'invalid-card-count');
    }

    const tooFew = generateBingoDeck(baseConfig({ itemsText: makeWordList(10) }));
    assert.equal(tooFew.ok, false);
    if (!tooFew.ok) {
      assert.equal(tooFew.error.code, 'too-few-items');
      assert.equal(tooFew.error.needed, 24);
      assert.equal(tooFew.error.have, 10);
    }

    const tooMany = generateBingoDeck(baseConfig({ itemsText: makeWordList(201) }));
    assert.equal(tooMany.ok, false);
    if (!tooMany.ok) {
      assert.equal(tooMany.error.code, 'too-many-items');
      assert.equal(tooMany.error.max, 200);
      assert.equal(tooMany.error.have, 201);
    }
  });
});
