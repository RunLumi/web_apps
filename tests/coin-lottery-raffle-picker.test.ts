import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COIN_BATCH_SIZES,
  LOTTERY_PRESETS,
  MAX_RAFFLE_ENTRIES,
  MAX_RAFFLE_LABEL_LENGTH,
  MAX_UINT32,
  UINT32_RANGE,
  combinations,
  computeCoinStats,
  computeRaffleOdds,
  createEmptyCoinStats,
  drawUniqueSorted,
  flipCoinBatch,
  formatRaffleAuditLog,
  generateLotteryDraw,
  mergeCoinStats,
  nextUnbiasedInt,
  parseRaffleEntries,
  randomIntInclusive,
  rejectionSampleLimit,
  rejectionSampleStats,
  runWeightedRaffle,
  type CoinSide,
} from '../src/apps/coin-lottery-raffle-picker/fairRandom.ts';

function seqUint32(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return value;
  };
}

test('rejection sampling computes exact cutoffs and eliminates modulo bias', () => {
  // Powerball main pool range = 69: 2^32 = 4,294,967,296 = 69 * 62,245,902 + 58
  assert.equal(UINT32_RANGE % 69, 58);
  assert.equal(rejectionSampleLimit(69), 4_294_967_238);
  const pbStats = rejectionSampleStats(69);
  assert.equal(pbStats.discardedValues, 58);
  assert.equal(pbStats.limit + pbStats.discardedValues, UINT32_RANGE);
  assert.ok(pbStats.acceptanceRate > 0.9999999 && pbStats.acceptanceRate < 1);

  // Even divisor (coin flip range = 2): zero discarded values
  const coinStats = rejectionSampleStats(2);
  assert.equal(coinStats.limit, UINT32_RANGE);
  assert.equal(coinStats.discardedValues, 0);

  // Reject two values in the biased tail [4294967238, 4294967295], then accept 4294967237.
  const biasedTail = seqUint32([4_294_967_238, MAX_UINT32, 4_294_967_237]);
  const res = nextUnbiasedInt(69, biasedTail);
  assert.equal(res.rejected, 2);
  assert.equal(res.value, 68);

  // Range = 6: limit = 4,294,967,292 (discards 4 values: 292..295)
  assert.equal(rejectionSampleLimit(6), 4_294_967_292);
  const dieRes = nextUnbiasedInt(6, seqUint32([4_294_967_292, 4_294_967_295, 17]));
  assert.equal(dieRes.rejected, 2);
  assert.equal(dieRes.value, 5);

  // Bounds errors
  assert.throws(() => rejectionSampleLimit(0), RangeError);
  assert.throws(() => rejectionSampleLimit(-3), RangeError);
  assert.throws(() => rejectionSampleLimit(1.5), RangeError);
  assert.throws(() => rejectionSampleLimit(UINT32_RANGE + 1), RangeError);
  assert.throws(() => nextUnbiasedInt(10, () => -1), RangeError);
  assert.throws(() => nextUnbiasedInt(10, () => UINT32_RANGE), RangeError);
  assert.throws(() => nextUnbiasedInt(10, () => 0.5), RangeError);
  assert.throws(() => nextUnbiasedInt(69, () => MAX_UINT32, 5));

  // randomIntInclusive supports arbitrary integer intervals
  const incl = randomIntInclusive(10, 15, seqUint32([4]));
  assert.equal(incl.value, 14);
  assert.equal(incl.rejected, 0);
  assert.throws(() => randomIntInclusive(5, 3), RangeError);
});

test('coin flip batch sizes, exact counts, deviation %, and streak tracking', () => {
  assert.deepEqual([...COIN_BATCH_SIZES], [1, 5, 10, 50, 100, 1000]);

  const sequence: CoinSide[] = [
    'heads',
    'heads',
    'heads',
    'tails',
    'tails',
    'tails',
    'tails',
    'heads',
    'heads',
    'tails',
  ];
  const stats = computeCoinStats(sequence, 3);
  assert.equal(stats.total, 10);
  assert.equal(stats.heads, 5);
  assert.equal(stats.tails, 5);
  assert.equal(stats.headsRate, 0.5);
  assert.equal(stats.tailsRate, 0.5);
  assert.equal(stats.deviationPct, 0);
  assert.equal(stats.longestHeadsStreak, 3);
  assert.equal(stats.longestTailsStreak, 4);
  assert.equal(stats.longestStreakSide, 'tails');
  assert.equal(stats.longestStreakLength, 4);
  assert.equal(stats.currentStreakSide, 'tails');
  assert.equal(stats.currentStreakLength, 1);
  assert.equal(stats.lastSide, 'tails');
  assert.equal(stats.totalRejected, 3);

  // Incremental merge matches batch compute identically
  const part1 = mergeCoinStats(createEmptyCoinStats(), sequence.slice(0, 5), 1);
  const part2 = mergeCoinStats(part1, sequence.slice(5), 2);
  assert.deepEqual(part2, stats);

  // Signed deviation: 7 heads out of 10 = 70% -> +20 percentage points from 50%
  const skewed = computeCoinStats(['heads', 'heads', 'heads', 'heads', 'heads', 'heads', 'heads', 'tails', 'tails', 'tails']);
  assert.ok(Math.abs(skewed.deviationPct - 20) < 1e-9);

  // Deterministic flip batch with injectable RNG
  const det = flipCoinBatch(5, seqUint32([0, 1, 2, 3, 5]));
  assert.deepEqual(det.flips, ['heads', 'tails', 'heads', 'tails', 'tails']);
  assert.equal(det.rejected, 0);

  // Real Web Crypto CSPRNG smoke test for largest batch size (1000)
  const live = flipCoinBatch(1000);
  assert.equal(live.flips.length, 1000);
  assert.equal(live.rejected, 0);
  assert.throws(() => flipCoinBatch(0), RangeError);
  assert.throws(() => flipCoinBatch(1001), RangeError);
});

test('lottery presets match exact odds and produce unique sorted lines', () => {
  assert.equal(combinations(69, 5) * 26, 292_201_338);
  assert.equal(combinations(70, 5) * 25, 302_575_350);
  assert.equal(combinations(50, 5) * combinations(12, 2), 139_838_160);
  assert.equal(combinations(49, 6), 13_983_816);
  assert.equal(combinations(45, 6), 8_145_060);

  const expectedOdds: Record<string, number> = {
    powerball: 292_201_338,
    megaMillions: 302_575_350,
    euroMillions: 139_838_160,
    lotto649: 13_983_816,
    vietlottMega645: 8_145_060,
  };

  for (const [id, spec] of Object.entries(LOTTERY_PRESETS)) {
    const draw = generateLotteryDraw(spec, 5);
    assert.equal(draw.ok, true);
    assert.equal(draw.lines.length, 5);
    if (id in expectedOdds) {
      assert.equal(draw.fullOdds, expectedOdds[id]);
    }

    for (const line of draw.lines) {
      assert.equal(line.main.length, spec.mainCount);
      assert.equal(new Set(line.main).size, spec.mainCount);
      for (let i = 0; i < line.main.length; i += 1) {
        assert.ok(line.main[i] >= 1 && line.main[i] <= spec.mainMax);
        if (i > 0) assert.ok(line.main[i] > line.main[i - 1]);
      }

      assert.equal(line.bonus.length, spec.bonusCount);
      assert.equal(new Set(line.bonus).size, spec.bonusCount);
      for (let i = 0; i < line.bonus.length; i += 1) {
        assert.ok(line.bonus[i] >= 1 && line.bonus[i] <= spec.bonusMax);
        if (i > 0) assert.ok(line.bonus[i] > line.bonus[i - 1]);
      }
    }
  }

  // Deterministic drawUniqueSorted check via partial Fisher-Yates on [1..10]:
  // draw 9 -> pick 10 (swap 1 to idx 9), draw 0 -> pick 2, draw 2 -> pick 5 (swap 3 to idx 4), draw 1 -> pick 3
  const fixed = drawUniqueSorted(4, 10, seqUint32([9, 0, 2, 1]));
  assert.deepEqual(fixed.numbers, [2, 3, 5, 10]);

  // Validation error paths
  assert.deepEqual(
    generateLotteryDraw({ mainCount: 0, mainMax: 49, bonusCount: 0, bonusMax: 0 }, 1),
    { ok: false, error: 'invalidMainCount' },
  );
  assert.deepEqual(
    generateLotteryDraw({ mainCount: 6, mainMax: 5, bonusCount: 0, bonusMax: 0 }, 1),
    { ok: false, error: 'invalidMainMax' },
  );
  assert.deepEqual(
    generateLotteryDraw({ mainCount: 6, mainMax: 49, bonusCount: 5, bonusMax: 10 }, 1),
    { ok: false, error: 'invalidBonusCount' },
  );
  assert.deepEqual(
    generateLotteryDraw({ mainCount: 6, mainMax: 49, bonusCount: 2, bonusMax: 1 }, 1),
    { ok: false, error: 'invalidBonusMax' },
  );
  assert.deepEqual(
    generateLotteryDraw({ mainCount: 6, mainMax: 49, bonusCount: 0, bonusMax: 0 }, 11),
    { ok: false, error: 'invalidLineCount' },
  );
});

test('weighted raffle worked example: Alice:5, Bob:2, Carol:1 exact probabilities and conditional draw', () => {
  const parsed = parseRaffleEntries('Alice:5\nBob:2\nCarol:1');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.totalWeight, 8);
  assert.equal(parsed.totalTickets, 800);

  const odds = computeRaffleOdds(parsed.entries);
  assert.equal(odds[0].probability, 0.625);
  assert.equal(odds[1].probability, 0.25);
  assert.equal(odds[2].probability, 0.125);
  const sum = odds.reduce((acc, item) => acc + item.probability, 0);
  assert.ok(Math.abs(sum - 1.0) < 1e-12);

  // Ticket 250 picks Alice (tickets 0..499). Remaining: Bob (200) + Carol (100) = 300 tickets.
  // Ticket 150 picks Bob (tickets 0..199) with drawProbability 200/300 = 2/3.
  const draw = runWeightedRaffle(parsed.entries, 2, true, seqUint32([250, 150]));
  assert.equal(draw.ok, true);
  assert.equal(draw.winners.length, 2);
  assert.equal(draw.winners[0].entry.label, 'Alice');
  assert.equal(draw.winners[0].initialProbability, 0.625);
  assert.equal(draw.winners[0].drawProbability, 0.625);
  assert.equal(draw.winners[1].entry.label, 'Bob');
  assert.equal(draw.winners[1].initialProbability, 0.25);
  assert.ok(Math.abs(draw.winners[1].drawProbability - 2 / 3) < 1e-12);
  assert.deepEqual(
    draw.remaining.map((e) => e.label),
    ['Carol'],
  );

  // Audit log formatting
  const audit = formatRaffleAuditLog(draw, (f) => `${(f * 100).toFixed(1)}%`, {
    header: 'Audit',
    modeLine: 'Mode: Without replacement',
    winnerLine: (rank, name, init, at) => `#${rank} ${name} (${init} -> ${at})`,
    rejectedLine: 'Rejected: 0',
    remainingLabel: 'Remaining',
    noneLabel: 'None',
  });
  assert.ok(audit.includes('#1 Alice (62.5% -> 62.5%)'));
  assert.ok(audit.includes('#2 Bob (25.0% -> 66.7%)'));
  assert.ok(audit.includes('Remaining: Carol'));
});

test('weighted raffle supports bulk lists, replacement modes, and rejects malformed inputs', () => {
  const bulk = parseRaffleEntries('Maya, Liam; Noah, Chloe');
  assert.equal(bulk.ok, true);
  assert.equal(bulk.entries.length, 4);
  assert.equal(bulk.totalTickets, 400);

  // With replacement allows repeated winners even when winnerCount > entries.length
  const withRep = runWeightedRaffle(bulk.entries, 6, false, seqUint32([0, 0, 100, 100, 200, 300]));
  assert.equal(withRep.ok, true);
  assert.equal(withRep.winners.length, 6);
  assert.equal(withRep.winners[0].entry.label, 'Maya');
  assert.equal(withRep.winners[1].entry.label, 'Maya');
  assert.equal(withRep.remaining.length, 4);

  // Without replacement guarantees unique winners
  const withoutRep = runWeightedRaffle(bulk.entries, 4, true);
  assert.equal(withoutRep.ok, true);
  assert.equal(new Set(withoutRep.winners.map((w) => w.entry.id)).size, 4);
  assert.equal(withoutRep.remaining.length, 0);

  // Colon in title without numeric weight stays label with default weight 1
  const colonLabel = parseRaffleEntries('Team: Alpha\nTeam: Beta:2.5');
  assert.equal(colonLabel.ok, true);
  assert.equal(colonLabel.entries[0].label, 'Team: Alpha');
  assert.equal(colonLabel.entries[0].weight, 1);
  assert.equal(colonLabel.entries[1].label, 'Team: Beta');
  assert.equal(colonLabel.entries[1].weight, 2.5);

  // Malformed pool and weight errors
  assert.deepEqual(parseRaffleEntries('  \n  '), { ok: false, error: 'empty' });
  assert.deepEqual(parseRaffleEntries('Solo'), { ok: false, error: 'tooFew' });

  for (const bad of ['0', '-5', '0.001', '10001', 'NaN', 'Infinity', '']) {
    const res = parseRaffleEntries(`Alice:${bad}\nBob`);
    assert.equal(res.ok, false);
    assert.equal(res.error, 'invalidWeight');
    assert.equal(res.line, 1);
  }

  assert.equal(parseRaffleEntries(':3\nBob').ok, false);
  const tooLong = parseRaffleEntries(`${'X'.repeat(MAX_RAFFLE_LABEL_LENGTH + 1)}\nBob`);
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) assert.equal(tooLong.error, 'labelTooLong');
  const tooMany = Array.from({ length: MAX_RAFFLE_ENTRIES + 1 }, (_, i) => `P${i}`).join('\n');
  const tooManyRes = parseRaffleEntries(tooMany);
  assert.equal(tooManyRes.ok, false);
  if (!tooManyRes.ok) assert.equal(tooManyRes.error, 'tooMany');

  // Winner count errors
  assert.deepEqual(runWeightedRaffle(bulk.entries, 0, true), {
    ok: false,
    error: 'invalidWinnerCount',
  });
  assert.deepEqual(runWeightedRaffle(bulk.entries, 5, true), {
    ok: false,
    error: 'tooManyWinners',
  });
});
