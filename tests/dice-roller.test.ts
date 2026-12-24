import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  MAX_DICE_COUNT,
  MAX_SIDES,
  MAX_TERMS,
  STANDARD_DICE,
  expectedTermAverage,
  formatAverage,
  formatExpression,
  formatRollBreakdown,
  getExpressionStats,
  parseDiceNotation,
  rollDice,
  rollDie,
} from '../src/apps/dice-roller/dice.ts';

function seqRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return value;
  };
}

test('STANDARD_DICE contains the 7 polyhedral dice', () => {
  assert.deepEqual([...STANDARD_DICE], [4, 6, 8, 10, 12, 20, 100]);
});

test('parseDiceNotation parses standard expressions and normalizes whitespace/case', () => {
  assert.deepEqual(parseDiceNotation('d100'), [{ sign: 1, count: 1, sides: 100 }]);
  assert.deepEqual(parseDiceNotation(' 2D6 + 3 '), [
    { sign: 1, count: 2, sides: 6 },
    { sign: 1, constant: 3 },
  ]);
  assert.deepEqual(parseDiceNotation('4d6KH3'), [
    { sign: 1, count: 4, sides: 6, keep: { mode: 'kh', n: 3 } },
  ]);
  assert.deepEqual(parseDiceNotation('2d20kl1'), [
    { sign: 1, count: 2, sides: 20, keep: { mode: 'kl', n: 1 } },
  ]);
  assert.deepEqual(parseDiceNotation('1d20 + 1d4 - 2'), [
    { sign: 1, count: 1, sides: 20 },
    { sign: 1, count: 1, sides: 4 },
    { sign: -1, constant: 2 },
  ]);
  assert.deepEqual(parseDiceNotation('-1d4+5'), [
    { sign: -1, count: 1, sides: 4 },
    { sign: 1, constant: 5 },
  ]);
});

test('formatExpression outputs canonical notation', () => {
  const parsed = parseDiceNotation(' 2D20KH1 + 5 - 1d4 ');
  assert.ok(parsed);
  assert.equal(formatExpression(parsed), '2d20kh1+5-1d4');
});

test('parseDiceNotation rejects invalid syntax and out-of-bounds values', () => {
  assert.equal(parseDiceNotation(''), null);
  assert.equal(parseDiceNotation('   '), null);
  assert.equal(parseDiceNotation('2d6+'), null);
  assert.equal(parseDiceNotation('2d6++1'), null);
  assert.equal(parseDiceNotation('2d6+-1'), null);
  assert.equal(parseDiceNotation('2 3d6'), null);
  assert.equal(parseDiceNotation('2d 6'), null);
  assert.equal(parseDiceNotation('2d6abc'), null);
  assert.equal(parseDiceNotation('0d6'), null);
  assert.equal(parseDiceNotation('1d0'), null);
  assert.equal(parseDiceNotation('1d1'), null);
  assert.equal(parseDiceNotation(`${MAX_DICE_COUNT + 1}d6`), null);
  assert.equal(parseDiceNotation(`1d${MAX_SIDES + 1}`), null);
  assert.equal(parseDiceNotation('2d6kh3'), null);
  assert.equal(parseDiceNotation('2d6kh0'), null);
  assert.equal(parseDiceNotation('2d6kl5'), null);
  assert.equal(parseDiceNotation('1d6+1000001'), null);

  const tooManyTerms = Array.from({ length: MAX_TERMS + 1 }, () => '1d4').join('+');
  assert.equal(parseDiceNotation(tooManyTerms), null);

  const exactMaxTerms = Array.from({ length: MAX_TERMS }, () => '1d4').join('+');
  assert.equal(parseDiceNotation(exactMaxTerms)?.length, MAX_TERMS);

  assert.ok(parseDiceNotation(`${MAX_DICE_COUNT}d${MAX_SIDES}`));
});

test('parseDiceNotation reads the typographic minus sign U+2212 as subtraction', () => {
  // The copy says "Combine up to 20 terms with + or −", and the breakdown prints U+2212.
  assert.deepEqual(parseDiceNotation('1d20\u22121d4'), [
    { sign: 1, count: 1, sides: 20 },
    { sign: -1, count: 1, sides: 4 },
  ]);
  assert.deepEqual(parseDiceNotation('\u22121d4+5'), [
    { sign: -1, count: 1, sides: 4 },
    { sign: 1, constant: 5 },
  ]);
  assert.deepEqual(parseDiceNotation('2d6 \u2212 3'), [
    { sign: 1, count: 2, sides: 6 },
    { sign: -1, constant: 3 },
  ]);
  assert.equal(parseDiceNotation('2d6\u2212\u22123'), null);
  assert.equal(parseDiceNotation('2d6\u2212+3'), null);
  assert.equal(parseDiceNotation('2d6\u2212'), null);

  const result = rollDice('2d20kh1\u22125', seqRng([0.66, 0.31]));
  assert.ok(result);
  assert.equal(result.expression, '2d20kh1-5');
  assert.equal(result.total, 9);
});

test('parseDiceNotation requires at least one die, so a bare modifier is rejected', () => {
  assert.equal(parseDiceNotation('5'), null);
  assert.equal(parseDiceNotation('+5'), null);
  assert.equal(parseDiceNotation('-5'), null);
  assert.equal(parseDiceNotation('\u22125'), null);
  assert.equal(parseDiceNotation('0'), null);
  assert.equal(getExpressionStats('5'), null);
  assert.equal(rollDice('+5'), null);

  // Boundaries: a zero modifier and the largest modifier still parse next to a die.
  assert.ok(parseDiceNotation('1d4+0'));
  assert.deepEqual(parseDiceNotation('1d6+1000000'), [
    { sign: 1, count: 1, sides: 6 },
    { sign: 1, constant: 1000000 },
  ]);
});

test('rollDice matches worked example 4d6kh3 = [6, 4, 2, 5] -> 15', () => {
  // For d6, floor(u * 6) + 1: 6 -> 5/6+eps, 4 -> 3/6+eps, 2 -> 1/6+eps, 5 -> 4/6+eps
  const result = rollDice('4d6kh3', seqRng([0.9, 0.55, 0.2, 0.75]));
  assert.ok(result);
  assert.equal(result.expression, '4d6kh3');
  assert.equal(result.total, 15);
  assert.equal(result.minPossible, 3);
  assert.equal(result.maxPossible, 18);
  assert.ok(Math.abs(result.expectedAvg - 15869 / 1296) < 1e-9);
  assert.equal(formatAverage(result.expectedAvg), '12.245');
  assert.deepEqual(result.terms[0].dice, [
    { value: 6, kept: true },
    { value: 4, kept: true },
    { value: 2, kept: false },
    { value: 5, kept: true },
  ]);
  assert.equal(formatRollBreakdown(result), '4d6kh3 [6, 4, ~2~, 5]');
});

test('rollDice matches worked example 2d20kh1+5 = [14, 7] + 5 -> 19', () => {
  // For d20: 14 -> 13/20 = 0.65, 7 -> 6/20 = 0.30
  const result = rollDice('2d20kh1+5', seqRng([0.66, 0.31]));
  assert.ok(result);
  assert.equal(result.expression, '2d20kh1+5');
  assert.equal(result.total, 19);
  assert.equal(result.minPossible, 6);
  assert.equal(result.maxPossible, 25);
  assert.ok(Math.abs(result.expectedAvg - 18.825) < 1e-9);
  assert.equal(formatAverage(result.expectedAvg), '18.825');
  assert.deepEqual(result.terms[0].dice, [
    { value: 14, kept: true },
    { value: 7, kept: false },
  ]);
  assert.equal(result.terms[0].subtotal, 14);
  assert.equal(result.terms[1].constant, 5);
  assert.equal(result.terms[1].subtotal, 5);
});

test('rollDice handles keep-lowest and negative dice terms accurately', () => {
  // 2d20kl1: 18 and 4 -> keeps 4; avg = 7.175
  const disadv = rollDice('2d20kl1', seqRng([0.86, 0.16]));
  assert.ok(disadv);
  assert.equal(disadv.total, 4);
  assert.equal(disadv.minPossible, 1);
  assert.equal(disadv.maxPossible, 20);
  assert.ok(Math.abs(disadv.expectedAvg - 7.175) < 1e-9);

  // 1d20-1d4: rolls 10 and 3 -> total 7; min = 1-4 = -3, max = 20-1 = 19, avg = 10.5-2.5 = 8
  const mixed = rollDice('1d20-1d4', seqRng([0.46, 0.6]));
  assert.ok(mixed);
  assert.equal(mixed.total, 7);
  assert.equal(mixed.terms[1].sign, -1);
  assert.equal(mixed.terms[1].subtotal, -3);
  assert.equal(mixed.minPossible, -3);
  assert.equal(mixed.maxPossible, 19);
  assert.ok(Math.abs(mixed.expectedAvg - 8) < 1e-9);
});

test('rollDice handles ties stably when keeping subset', () => {
  // All three dice roll 4 on d6; keep highest 2 keeps first two indices
  const result = rollDice('3d6kh2', seqRng([0.55, 0.55, 0.55]));
  assert.ok(result);
  assert.equal(result.total, 8);
  assert.deepEqual(result.terms[0].dice, [
    { value: 4, kept: true },
    { value: 4, kept: true },
    { value: 4, kept: false },
  ]);
});

test('expectedTermAverage matches brute force for 3d6kh2 and 3d6kl2', () => {
  let sumKh2 = 0;
  let sumKl2 = 0;
  const totalOutcomes = 6 ** 3;
  for (let a = 1; a <= 6; a += 1) {
    for (let b = 1; b <= 6; b += 1) {
      for (let c = 1; c <= 6; c += 1) {
        const sorted = [a, b, c].sort((x, y) => x - y);
        sumKl2 += sorted[0] + sorted[1];
        sumKh2 += sorted[1] + sorted[2];
      }
    }
  }

  assert.ok(
    Math.abs(
      expectedTermAverage({ sign: 1, count: 3, sides: 6, keep: { mode: 'kh', n: 2 } }) -
        sumKh2 / totalOutcomes,
    ) < 1e-12,
  );
  assert.ok(
    Math.abs(
      expectedTermAverage({ sign: 1, count: 3, sides: 6, keep: { mode: 'kl', n: 2 } }) -
        sumKl2 / totalOutcomes,
    ) < 1e-12,
  );
});

test('getExpressionStats returns null on invalid input and exact values on valid input', () => {
  assert.equal(getExpressionStats('bad'), null);
  const stats = getExpressionStats('2d6+3');
  assert.ok(stats);
  assert.deepEqual(stats, {
    expression: '2d6+3',
    minPossible: 5,
    maxPossible: 15,
    expectedAvg: 10,
  });
});

test('rollDice default CSPRNG produces values strictly within bounds', () => {
  for (let i = 0; i < 50; i += 1) {
    const result = rollDice('3d8+2');
    assert.ok(result);
    assert.ok(result.total >= 5 && result.total <= 26);
    for (const die of result.terms[0].dice ?? []) {
      assert.ok(Number.isInteger(die.value) && die.value >= 1 && die.value <= 8);
    }
  }
});

test('rollDie validates sides and handles boundary rng values', () => {
  assert.equal(rollDie(6, () => 0), 1);
  assert.equal(rollDie(6, () => 0.9999999), 6);
  assert.equal(rollDie(6, () => 1), 6);
  assert.equal(rollDie(6, () => -0.5), 1);
  assert.equal(rollDie(1), 1);
  assert.throws(() => rollDie(0), RangeError);
  assert.throws(() => rollDie(MAX_SIDES + 1), RangeError);
});

test('every locale keeps titles within 60 and descriptions within 155 characters', () => {
  const dir = new URL('../src/apps/dice-roller/locales/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { title, description } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(
      title.length > 0 && title.length <= 60,
      file + ' title has ' + title.length + ' characters',
    );
    assert.ok(
      description.length > 0 && description.length <= 155,
      file + ' description has ' + description.length + ' characters',
    );
  }
});

test('every locale example quotes the exact averages the app prints', () => {
  const dir = new URL('../src/apps/dice-roller/locales/', import.meta.url);
  const avg4d6kh3 = formatAverage(getExpressionStats('4d6kh3')!.expectedAvg);
  const avg2d20kh1 = formatAverage(getExpressionStats('2d20kh1+5')!.expectedAvg);
  assert.equal(avg4d6kh3, '12.245');
  assert.equal(avg2d20kh1, '18.825');
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { example } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(
      example.includes(avg4d6kh3) && example.includes(avg2d20kh1),
      file + ' example does not quote ' + avg4d6kh3 + ' and ' + avg2d20kh1,
    );
  }
});
