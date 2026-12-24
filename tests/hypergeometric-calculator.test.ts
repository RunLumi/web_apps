import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DECK_PRESETS,
  MAX_DECK_SIZE,
  bigIntRatioToNumber,
  calculateHypergeometric,
  combinations,
  countMatchingCards,
  drawHand,
  formatPercent,
  nextTabIndex,
  parseDeckText,
  parseStrictInteger,
  shuffleDeck,
} from '../src/apps/hypergeometric-calculator/hypergeometric.ts';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function approxEqual(actual: number, expected: number, epsilon = 1e-12, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    message ?? `Expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

describe('combinations and BigInt ratio conversion', () => {
  it('computes exact binomial coefficients', () => {
    assert.equal(combinations(52, 5), 2598960n);
    assert.equal(combinations(48, 4), 194580n);
    assert.equal(combinations(4, 1), 4n);
    assert.equal(combinations(5, 0), 1n);
    assert.equal(combinations(5, 5), 1n);
    assert.equal(combinations(5, 6), 0n);
    assert.equal(combinations(47, 2), 1081n);
  });

  it('converts huge BigInt ratios accurately without overflow', () => {
    const c200 = combinations(200, 100);
    const halfWays = combinations(100, 50) * combinations(100, 50);
    const prob = bigIntRatioToNumber(halfWays, c200);
    assert.ok(Number.isFinite(prob));
    assert.ok(prob > 0.11 && prob < 0.12);
    assert.equal(bigIntRatioToNumber(0n, 100n), 0);
    assert.equal(bigIntRatioToNumber(100n, 100n), 1);
  });
});

describe('calculateHypergeometric', () => {
  it('matches exact worked example: standard 52-card deck, 4 Aces, draw 5, k = 1', () => {
    const res = calculateHypergeometric({ N: 52, K: 4, n: 5, k: 1 });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const d = res.data;
    assert.equal(d.totalWays, 2598960n);
    approxEqual(d.exact, 778320 / 2598960, 1e-12); // 29.94736...%
    approxEqual(d.exact, 0.2994736356080894, 1e-9);
    approxEqual(d.atLeast, 886656 / 2598960, 1e-12); // 34.11580...%
    approxEqual(d.atLeast, 0.34115800166220336, 1e-9);
    approxEqual(d.atMost, 2490624 / 2598960, 1e-12); // 95.83156...%
    approxEqual(d.lessThan, 1712304 / 2598960, 1e-12); // 65.88420...%
    approxEqual(d.greaterThan, 108336 / 2598960, 1e-12); // 4.16844...%
    approxEqual(d.mean, 5 * (4 / 52), 1e-12);
    approxEqual(d.stdDev, Math.sqrt(d.variance), 1e-12);

    const sumProb = d.distribution.reduce((acc, row) => acc + row.probability, 0);
    approxEqual(sumProb, 1.0, 1e-12);
    const sumWays = d.distribution.reduce((acc, row) => acc + row.ways, 0n);
    assert.equal(sumWays, d.totalWays);
  });

  it('calculates Poker flush draw (47, 9, 2, 1)', () => {
    const res = calculateHypergeometric({ N: 47, K: 9, n: 2, k: 1 });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    approxEqual(res.data.exact, 342 / 1081, 1e-12);
    approxEqual(res.data.atLeast, 378 / 1081, 1e-12);
    approxEqual(res.data.lessThan, 703 / 1081, 1e-12);
    approxEqual(res.data.greaterThan, 36 / 1081, 1e-12);
  });

  it('calculates MTG opening hand (60, 24, 7, 3)', () => {
    const res = calculateHypergeometric({ N: 60, K: 24, n: 7, k: 3 });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const total = combinations(60, 7);
    const exact3 = combinations(24, 3) * combinations(36, 4);
    const atLeast3 =
      exact3 +
      combinations(24, 4) * combinations(36, 3) +
      combinations(24, 5) * combinations(36, 2) +
      combinations(24, 6) * combinations(36, 1) +
      combinations(24, 7) * combinations(36, 0);

    approxEqual(res.data.exact, bigIntRatioToNumber(exact3, total), 1e-12);
    approxEqual(res.data.atLeast, bigIntRatioToNumber(atLeast3, total), 1e-12);
    approxEqual(res.data.exact, 119223720 / 386206920, 1e-12);
    approxEqual(res.data.exact, 0.3087042563, 1e-9);
    approxEqual(res.data.mean, 2.8, 1e-12);
    const sumProb = res.data.distribution.reduce((acc, row) => acc + row.probability, 0);
    approxEqual(sumProb, 1.0, 1e-12);
  });

  it('calculates Commander Sol Ring odds (99, 1, 8, 1)', () => {
    const res = calculateHypergeometric({ N: 99, K: 1, n: 8, k: 1 });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    approxEqual(res.data.exact, 8 / 99, 1e-12);
    approxEqual(res.data.atLeast, 8 / 99, 1e-12);
    approxEqual(res.data.lessThan, 91 / 99, 1e-12);
    assert.equal(res.data.greaterThan, 0);
  });

  it('maintains exact BigInt precision at N = 200 and N = 500', () => {
    const res200 = calculateHypergeometric({ N: 200, K: 100, n: 100, k: 50 });
    assert.equal(res200.ok, true);
    if (!res200.ok) return;

    assert.equal(res200.data.mean, 50);
    approxEqual(res200.data.lessThan, res200.data.greaterThan, 1e-12);
    approxEqual(
      res200.data.lessThan + res200.data.exact + res200.data.greaterThan,
      1.0,
      1e-12,
    );
    const sumWays200 = res200.data.distribution.reduce((acc, r) => acc + r.ways, 0n);
    assert.equal(sumWays200, res200.data.totalWays);
    const sumProb200 = res200.data.distribution.reduce((acc, r) => acc + r.probability, 0);
    approxEqual(sumProb200, 1.0, 1e-12);

    const res500 = calculateHypergeometric({ N: MAX_DECK_SIZE, K: 250, n: 250, k: 125 });
    assert.equal(res500.ok, true);
    if (!res500.ok) return;
    const sumWays500 = res500.data.distribution.reduce((acc, r) => acc + r.ways, 0n);
    assert.equal(sumWays500, res500.data.totalWays);
    approxEqual(
      res500.data.lessThan + res500.data.exact + res500.data.greaterThan,
      1.0,
      1e-12,
    );
  });

  it('handles edge cases and guarantees all presets succeed', () => {
    for (const preset of DECK_PRESETS) {
      const res = calculateHypergeometric(preset.input);
      assert.equal(res.ok, true, `Preset ${preset.id} should succeed`);
    }

    // k below minX (guaranteed >= 3 successes)
    const guaranteed = calculateHypergeometric({ N: 52, K: 50, n: 5, k: 1 });
    assert.equal(guaranteed.ok, true);
    if (guaranteed.ok) {
      assert.equal(guaranteed.data.exact, 0);
      assert.equal(guaranteed.data.atLeast, 1);
      assert.equal(guaranteed.data.atMost, 0);
      assert.equal(guaranteed.data.greaterThan, 1);
      assert.equal(guaranteed.data.lessThan, 0);
    }

    // N = 1, K = 1, n = 1, k = 1
    const single = calculateHypergeometric({ N: 1, K: 1, n: 1, k: 1 });
    assert.equal(single.ok, true);
    if (single.ok) {
      assert.equal(single.data.exact, 1);
      assert.equal(single.data.variance, 0);
      assert.equal(single.data.stdDev, 0);
    }

    // n = 0
    const zeroDraw = calculateHypergeometric({ N: 52, K: 4, n: 0, k: 0 });
    assert.equal(zeroDraw.ok, true);
    if (zeroDraw.ok) {
      assert.equal(zeroDraw.data.exact, 1);
      assert.equal(zeroDraw.data.mean, 0);
    }
  });

  it('rejects invalid parameters with discriminated union errors', () => {
    const r1 = calculateHypergeometric({ N: 0, K: 0, n: 0, k: 0 });
    assert.equal(r1.ok, false);
    if (!r1.ok) assert.equal(r1.error, 'INVALID_POPULATION');

    const r2 = calculateHypergeometric({ N: 501, K: 4, n: 5, k: 1 });
    assert.equal(r2.ok, false);
    if (!r2.ok) assert.equal(r2.error, 'POPULATION_TOO_LARGE');

    const r3 = calculateHypergeometric({ N: 52, K: 53, n: 5, k: 1 });
    assert.equal(r3.ok, false);
    if (!r3.ok) assert.equal(r3.error, 'INVALID_SUCCESSES');

    const r4 = calculateHypergeometric({ N: 52, K: -1, n: 5, k: 0 });
    assert.equal(r4.ok, false);
    if (!r4.ok) assert.equal(r4.error, 'INVALID_SUCCESSES');

    const r5 = calculateHypergeometric({ N: 52, K: 4, n: 53, k: 1 });
    assert.equal(r5.ok, false);
    if (!r5.ok) assert.equal(r5.error, 'INVALID_DRAWS');

    const r6 = calculateHypergeometric({ N: 52, K: 4, n: 5, k: 5 });
    assert.equal(r6.ok, false);
    if (!r6.ok) assert.equal(r6.error, 'INVALID_TARGET');

    const r7 = calculateHypergeometric({ N: 52.5, K: 4, n: 5, k: 1 });
    assert.equal(r7.ok, false);
    if (!r7.ok) assert.equal(r7.error, 'NON_INTEGER');

    const r8 = calculateHypergeometric({ N: 52, K: 4, n: 5, k: -1 });
    assert.equal(r8.ok, false);
    if (!r8.ok) assert.equal(r8.error, 'INVALID_TARGET');
  });
});

describe('parseStrictInteger', () => {
  it('parses valid integer strings and rejects invalid ones', () => {
    assert.equal(parseStrictInteger('52'), 52);
    assert.equal(parseStrictInteger(' 0 '), 0);
    assert.equal(parseStrictInteger('-3'), -3);
    assert.equal(parseStrictInteger(''), null);
    assert.equal(parseStrictInteger('5.5'), null);
    assert.equal(parseStrictInteger('12abc'), null);
  });
});

describe('parseDeckText and Fisher-Yates shuffler', () => {
  it('parses count x name, count name, single lines, and comments', () => {
    const raw = `
      # Sample deck
      // Ignored comment
      4 x Ace of Spades
      2x Lightning Bolt
      3 Island
      Sol Ring
    `;
    const parsed = parseDeckText(raw);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.equal(parsed.data.cards.length, 10);
    assert.equal(parsed.data.groups.length, 4);
    assert.equal(countMatchingCards(parsed.data.cards, 'ace'), 4);
    assert.equal(countMatchingCards(parsed.data.cards, 'bolt'), 2);
    assert.equal(countMatchingCards(parsed.data.cards, ''), 0);
  });

  it('rejects empty, oversized, or invalid count decklists', () => {
    const empty = parseDeckText('   \n# comment only\n');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'EMPTY_DECK');

    const zeroCount = parseDeckText('0 x Ace');
    assert.equal(zeroCount.ok, false);
    if (!zeroCount.ok) assert.equal(zeroCount.error, 'INVALID_COUNT');

    const tooLarge = parseDeckText('501 x Island');
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.error, 'INVALID_COUNT');

    const combinedTooLarge = parseDeckText('300 x Island\n201 x Mountain');
    assert.equal(combinedTooLarge.ok, false);
    if (!combinedTooLarge.ok) assert.equal(combinedTooLarge.error, 'DECK_TOO_LARGE');
  });

  it('shuffles deterministically with seeded RNG and preserves all elements without mutation', () => {
    const original = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const snapshot = original.slice();

    const first = shuffleDeck(original, createSeededRng(42));
    const second = shuffleDeck(original, createSeededRng(42));
    const different = shuffleDeck(original, createSeededRng(99));

    assert.deepEqual(original, snapshot);
    assert.deepEqual(first, second);
    assert.notDeepEqual(first, original);
    assert.notDeepEqual(first, different);
    assert.deepEqual([...first].sort(), [...original].sort());
  });

  it('draws a hand and preserves deck partition', () => {
    const deck = Array.from({ length: 52 }, (_, i) => `Card ${i + 1}`);
    const draw = drawHand(deck, 5, createSeededRng(123));
    assert.equal(draw.ok, true);
    if (!draw.ok) return;

    assert.equal(draw.data.hand.length, 5);
    assert.equal(draw.data.remaining.length, 47);
    assert.equal(draw.data.shuffled.length, 52);
    assert.deepEqual([...draw.data.hand, ...draw.data.remaining], draw.data.shuffled);
    assert.deepEqual([...draw.data.shuffled].sort(), [...deck].sort());

    const badCount = drawHand(deck, 53, createSeededRng(123));
    assert.equal(badCount.ok, false);
    if (!badCount.ok) assert.equal(badCount.error, 'INVALID_DRAW_COUNT');

    const emptyDraw = drawHand([], 0, createSeededRng(123));
    assert.equal(emptyDraw.ok, false);
    if (!emptyDraw.ok) assert.equal(emptyDraw.error, 'EMPTY_DECK');
  });
});

describe('percentages of near-impossible and near-certain outcomes', () => {
  it('never shows a possible outcome as 0% or an uncertain one as 100%', () => {
    const res = calculateHypergeometric({ N: 500, K: 250, n: 250, k: 1 });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.ok(res.data.exact > 0);
    assert.ok(res.data.atLeast < 1);
    assert.equal(formatPercent(res.data.exact, 'en'), '<0.01%');
    assert.equal(formatPercent(res.data.atLeast, 'en'), '>99.99%');
    assert.match(formatPercent(res.data.exact, 'de'), /^<0,01\s%$/);
  });

  it('keeps certain, impossible and boundary values unchanged', () => {
    assert.equal(formatPercent(0, 'en'), '0.00%');
    assert.equal(formatPercent(1, 'en'), '100.00%');
    assert.equal(formatPercent(0.0001, 'en'), '0.01%');
    assert.equal(formatPercent(0.9999, 'en'), '99.99%');
    assert.equal(formatPercent(0.00004, 'en'), '<0.01%');
    assert.equal(formatPercent(0.99996, 'en'), '>99.99%');
    assert.equal(bigIntRatioToNumber(10n ** 40n - 1n, 10n ** 40n) < 1, true);
  });
});

describe('tab keyboard navigation', () => {
  it('moves with arrows, Home and End, wrapping at both ends', () => {
    assert.equal(nextTabIndex('ArrowRight', 0, 2), 1);
    assert.equal(nextTabIndex('ArrowRight', 1, 2), 0);
    assert.equal(nextTabIndex('ArrowLeft', 0, 2), 1);
    assert.equal(nextTabIndex('Home', 1, 2), 0);
    assert.equal(nextTabIndex('End', 0, 2), 1);
  });

  it('mirrors arrows in right-to-left text and ignores other keys', () => {
    assert.equal(nextTabIndex('ArrowLeft', 0, 3, true), 1);
    assert.equal(nextTabIndex('ArrowRight', 0, 3, true), 2);
    assert.equal(nextTabIndex('Tab', 0, 2), null);
    assert.equal(nextTabIndex('a', 1, 2), null);
  });

  it('leaves Alt, Ctrl and Cmd arrow shortcuts to the browser (Alt+Left is Back)', () => {
    const app = readFileSync(
      new URL('../src/apps/hypergeometric-calculator/App.tsx', import.meta.url),
      'utf8',
    );
    assert.match(
      app,
      /if\s*\(\s*event\.altKey\s*\|\|\s*event\.ctrlKey\s*\|\|\s*event\.metaKey\s*\)\s*return;/,
    );
  });
});

describe('screen reader announcements', () => {
  it('announces the headline probability only, not the chart and full table', () => {
    const app = readFileSync(
      new URL('../src/apps/hypergeometric-calculator/App.tsx', import.meta.url),
      'utf8',
    );
    const calculator = app.slice(
      app.indexOf('id="panel-calculator"'),
      app.indexOf('id="panel-shuffler"'),
    );
    assert.equal(calculator.match(/aria-live/g)?.length, 1);
    const live = calculator.slice(calculator.indexOf('aria-live'));
    const region = live.slice(0, live.indexOf('</div>'));
    assert.match(region, /aria-atomic="true"/);
    assert.match(region, /ui\.labelExact/);
    assert.match(region, /calcResult\.exact/);
    assert.doesNotMatch(region, /<table|<svg/);
    // The region must stay mounted while the result changes: the condition goes inside it.
    assert.match(
      calculator,
      /\{ui\.resultsHeading\}<\/h2>\s*(\{\/\*[\s\S]*?\*\/\}\s*)?<div\s+aria-live="polite"\s+aria-atomic="true"\s*>\s*\{calcResult\s+&&/,
    );
    assert.match(calculator, /<p role="alert">/);
  });
});
