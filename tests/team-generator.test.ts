import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  MAX_ROTATE_PEOPLE,
  pairKey,
  pairStats,
  recordRound,
  rotateRound,
  teams,
} from '../src/apps/team-generator/teams.ts';

const people = (n: number) => Array.from({ length: n }, (_, i) => `Person ${i + 1}`);
// With this value every Fisher-Yates swap picks the same index, so the order stays as entered.
const keepOrder = () => 0.999999;
// Small deterministic generator (mulberry32) so shuffles are repeatable in tests.
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const sizes = (groups: string[][]) => groups.map((group) => group.length);

describe('team-generator teams()', () => {
  it('deals 11 people into 3 teams of four, four and three in entry order', () => {
    const groups = teams(people(11), 3, keepOrder);
    assert.deepEqual(sizes(groups), [4, 4, 3]);
    assert.deepEqual(groups[0], ['Person 1', 'Person 4', 'Person 7', 'Person 10']);
  });

  it('places every name exactly once and keeps team sizes within one of each other', () => {
    const roster = people(37);
    for (const count of [2, 5, 9, 36]) {
      const groups = teams(roster, count, seeded(count * 7919));
      assert.equal(groups.length, count);
      assert.deepEqual([...groups.flat()].sort(), [...roster].sort());
      const sz = sizes(groups);
      assert.ok(Math.max(...sz) - Math.min(...sz) <= 1, `sizes ${sz.join(',')}`);
    }
  });

  it('accepts the smallest case of two teams with two people', () => {
    assert.deepEqual(sizes(teams(people(2), 2)), [1, 1]);
  });

  it('accepts the 50-team cap and spreads the remainder over the first teams', () => {
    const groups = teams(people(120), 50, keepOrder);
    assert.equal(groups.length, 50);
    assert.equal(
      groups.reduce((total, group) => total + group.length, 0),
      120,
    );
    assert.equal(groups.filter((group) => group.length === 3).length, 20);
    assert.equal(groups.filter((group) => group.length === 2).length, 30);
  });

  it('accepts exactly 1,000 people and rejects 1,001 with a names error', () => {
    assert.equal(teams(people(1000), 2).length, 2);
    assert.throws(() => teams(people(1001), 2), { name: 'RangeError', message: 'names' });
  });

  it('rejects team counts that are not whole numbers from 2 up to the smaller of 50 and the head count', () => {
    for (const count of [0, 1, -2, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(() => teams(people(10), count), { name: 'RangeError', message: 'count' });
    }
    assert.throws(() => teams(people(3), 4), { message: 'count' });
    assert.throws(() => teams(people(60), 51), { message: 'count' });
    assert.throws(() => teams([], 2), { message: 'count' });
  });

  it('keeps repeated names as separate entries', () => {
    const groups = teams(['Ana', 'Ana', 'Ben'], 2, keepOrder);
    assert.deepEqual(groups.flat().sort(), ['Ana', 'Ana', 'Ben']);
  });

  it('does not change the names array it was given', () => {
    const roster = people(6);
    const copy = [...roster];
    teams(roster, 2, seeded(42));
    assert.deepEqual(roster, copy);
  });
});

describe('team-generator partner rotation across rounds', () => {
  it('achieves zero repeat pairings on 12 people in 4 teams across 3 rounds', () => {
    const roster = people(12);
    const rng = seeded(20270102);
    let history = new Map<string, number>();
    for (let r = 0; r < 3; r++) {
      const { groups, indexGroups } = rotateRound(roster, 4, history, rng);
      assert.deepEqual(sizes(groups), [3, 3, 3, 3]);
      assert.deepEqual([...groups.flat()].sort(), [...roster].sort());
      history = recordRound(history, indexGroups);
    }
    assert.deepEqual(pairStats(history), { uniquePairs: 36, repeatedPairs: 0, maxPairCount: 1 });
  });

  it('achieves zero repeat pairings on 8 people in 4 pairs across 5 rounds', () => {
    const roster = people(8);
    const rng = seeded(42);
    let history = new Map<string, number>();
    for (let r = 0; r < 5; r++) {
      const { groups, indexGroups } = rotateRound(roster, 4, history, rng);
      assert.deepEqual(sizes(groups), [2, 2, 2, 2]);
      history = recordRound(history, indexGroups);
    }
    assert.deepEqual(pairStats(history), { uniquePairs: 20, repeatedPairs: 0, maxPairCount: 1 });
  });

  it('tracks identical names distinctly by person index and enforces MAX_ROTATE_PEOPLE', () => {
    const roster = ['Ana', 'Ana', 'Ben', 'Cam'];
    assert.equal(pairKey(3, 1), '1:3');
    const rng = seeded(7);
    let history = new Map<string, number>();
    for (let r = 0; r < 3; r++) {
      const { indexGroups } = rotateRound(roster, 2, history, rng);
      history = recordRound(history, indexGroups);
    }
    // 4 people in 2 pairs across 3 rounds cover all 6 possible distinct pairs once each.
    assert.deepEqual(pairStats(history), { uniquePairs: 6, repeatedPairs: 0, maxPairCount: 1 });
    assert.throws(() => rotateRound(people(MAX_ROTATE_PEOPLE + 1), 2, new Map()), {
      name: 'RangeError',
      message: 'rotate',
    });
  });

  it('provides translated rotation UI labels across all 51 locales', () => {
    const dir = new URL('../src/apps/team-generator/locales/', import.meta.url);
    const en = JSON.parse(readFileSync(new URL('en.json', dir), 'utf8'));
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
    assert.equal(files.length, 51);
    for (const file of files) {
      const loc = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
      for (const key of ['rotatePartners', 'round', 'repeatPairs']) {
        assert.ok(typeof loc.ui[key] === 'string' && loc.ui[key].trim().length > 0, `${file}.${key}`);
        if (file !== 'en.json') assert.notEqual(loc.ui[key], en.ui[key], `${file}.${key}`);
      }
    }
  });
});
