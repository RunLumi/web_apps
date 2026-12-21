import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BOUNDS,
  createMulberry32,
  DEFAULT_CLEANUP_OPTIONS,
  fisherYatesShuffle,
  formatResultCsv,
  formatResultText,
  formatSeedHex,
  generateSeedString,
  hashSeedToUint32,
  parsePool,
  parseWeightedLine,
  runDraw,
  SAMPLE_PLAIN_LINES,
  SAMPLE_WEIGHTED_LINES,
  stripLeadingPrefix,
} from '../src/apps/line-shuffler-random-picker/shuffler.ts';

test('hashSeedToUint32 and Mulberry32 are deterministic and uniform-bounded', () => {
  const hashA = hashSeedToUint32('raffle-2026');
  const hashB = hashSeedToUint32('raffle-2026');
  const hashC = hashSeedToUint32('raffle-2027');

  assert.equal(hashA, hashB);
  assert.notEqual(hashA, hashC);
  assert.equal(formatSeedHex(hashA), '0xFCAC5BE0');

  const rng1 = createMulberry32('raffle-2026');
  const rng2 = createMulberry32('raffle-2026');
  for (let i = 0; i < 50; i += 1) {
    const v1 = rng1();
    const v2 = rng2();
    assert.equal(v1, v2);
    assert.ok(v1 >= 0 && v1 < 1);
  }

  const generated = generateSeedString(createMulberry32(42));
  assert.match(generated, /^[0-9a-f]{8}$/);
});

test('verified worked examples match locale documentation verbatim', () => {
  const plainPool = parsePool(SAMPLE_PLAIN_LINES, DEFAULT_CLEANUP_OPTIONS);
  assert.equal(plainPool.uniqueCount, 12);
  assert.equal(plainPool.totalWeight, 12);

  const plainPick = runDraw(plainPool, {
    mode: 'pick',
    rngMode: 'seed',
    seed: 'raffle-2026',
    pickCount: 3,
    withReplacement: false,
    weighted: false,
    groupCount: 3,
  });
  assert.equal(plainPick.ok, true);
  if (plainPick.ok && plainPick.result.mode === 'pick') {
    assert.equal(formatSeedHex(plainPick.result.seedHash ?? 0), '0xFCAC5BE0');
    assert.deepEqual(
      plainPick.result.items.map((x) => x.label),
      ['Priya Nair', 'Omar Farooq', 'Liam O’Connor'],
    );
  }

  const weightedPool = parsePool(SAMPLE_WEIGHTED_LINES, {
    ...DEFAULT_CLEANUP_OPTIONS,
    weightedMode: true,
  });
  assert.equal(weightedPool.uniqueCount, 12);
  assert.equal(weightedPool.totalWeight, 40);
  assert.equal(weightedPool.entries[0].label, 'Maya Lin');
  assert.equal(weightedPool.entries[0].odds, 5 / 40);

  const weightedPick = runDraw(weightedPool, {
    mode: 'pick',
    rngMode: 'seed',
    seed: 'raffle-2026',
    pickCount: 3,
    withReplacement: false,
    weighted: true,
    groupCount: 3,
  });
  assert.equal(weightedPick.ok, true);
  if (weightedPick.ok && weightedPick.result.mode === 'pick') {
    assert.deepEqual(
      weightedPick.result.items.map((x) => x.label),
      ['Nadia Benali', 'Sofia Morales', 'Minh Nguyen'],
    );
  }
});

test('fisherYatesShuffle preserves multiset without mutating input', () => {
  const input = ['A', 'B', 'C', 'D', 'E', 'F'];
  const snapshot = input.slice();
  const shuffled = fisherYatesShuffle(input, createMulberry32('test-seed'));

  assert.deepEqual(input, snapshot);
  assert.deepEqual([...shuffled].sort(), [...input].sort());
  assert.notDeepEqual(shuffled, input);

  assert.deepEqual(fisherYatesShuffle(['Solo'], createMulberry32('solo')), ['Solo']);
});

test('stripLeadingPrefix and parseWeightedLine handle edge cases cleanly', () => {
  assert.deepEqual(stripLeadingPrefix('1. Alice'), { text: 'Alice', stripped: true });
  assert.deepEqual(stripLeadingPrefix('12) Bob'), { text: 'Bob', stripped: true });
  assert.deepEqual(stripLeadingPrefix('- Carol'), { text: 'Carol', stripped: true });
  assert.deepEqual(stripLeadingPrefix('• Dave'), { text: 'Dave', stripped: true });
  assert.deepEqual(stripLeadingPrefix('[x] Eve'), { text: 'Eve', stripped: true });
  assert.deepEqual(stripLeadingPrefix('Plain Name'), { text: 'Plain Name', stripped: false });

  assert.deepEqual(parseWeightedLine('Maya Lin | 5'), { label: 'Maya Lin', weight: 5, valid: true });
  assert.deepEqual(parseWeightedLine('Team A: 2.5'), { label: 'Team A', weight: 2.5, valid: true });
  assert.deepEqual(parseWeightedLine('Entry 1:3'), { label: 'Entry 1', weight: 3, valid: true });
  // Times and URLs remain unsplit
  assert.deepEqual(parseWeightedLine('10:30'), { label: '10:30', weight: 1, valid: true });
  assert.deepEqual(parseWeightedLine('https://runlumi.app/tool'), {
    label: 'https://runlumi.app/tool',
    weight: 1,
    valid: true,
  });
  // Invalid weights flagged
  assert.equal(parseWeightedLine('Bad | 0').valid, false);
  assert.equal(parseWeightedLine('Bad | -2').valid, false);
  assert.equal(parseWeightedLine('Bad: 0').valid, false);
  assert.equal(parseWeightedLine(`TooBig | ${BOUNDS.maxWeight + 1}`).valid, false);
});

test('parsePool cleanup pipeline tracks blanks, prefixes, duplicates, and invalid weights', () => {
  const messy = [
    '  1. Alice  ',
    '',
    '- alice',
    '• Bob',
    '   ',
    '2) Carol',
    'Invalid | -5',
  ].join('\n');

  const ciPool = parsePool(messy, {
    trimWhitespace: true,
    ignoreBlankLines: true,
    removeDuplicates: true,
    caseSensitiveDuplicates: false,
    stripPrefixes: true,
    weightedMode: true,
  });
  assert.equal(ciPool.blankLinesRemoved, 2);
  assert.equal(ciPool.prefixesStripped, 4);
  assert.equal(ciPool.duplicatesRemoved, 1);
  assert.equal(ciPool.invalidWeightLines.length, 1);
  assert.equal(ciPool.invalidWeightLines[0].lineNumber, 7);
  assert.deepEqual(
    ciPool.entries.map((e) => e.label),
    ['Alice', 'Bob', 'Carol'],
  );

  const csPool = parsePool(messy, {
    trimWhitespace: true,
    ignoreBlankLines: true,
    removeDuplicates: true,
    caseSensitiveDuplicates: true,
    stripPrefixes: true,
    weightedMode: false,
  });
  assert.equal(csPool.duplicatesRemoved, 0);
  assert.equal(csPool.uniqueCount, 5);
});

test('weighted draws strongly favor heavier weights both with and without replacement', () => {
  const pool = parsePool('Heavy | 90\nLightA | 5\nLightB | 5', {
    ...DEFAULT_CLEANUP_OPTIONS,
    weightedMode: true,
  });

  let heavyNoReplace = 0;
  let heavyWithReplace = 0;
  const trials = 300;
  for (let i = 0; i < trials; i += 1) {
    const resNoRep = runDraw(pool, {
      mode: 'pick',
      rngMode: 'seed',
      seed: `nr-${i}`,
      pickCount: 1,
      withReplacement: false,
      weighted: true,
      groupCount: 2,
    });
    if (resNoRep.ok && resNoRep.result.mode === 'pick' && resNoRep.result.items[0].label === 'Heavy') {
      heavyNoReplace += 1;
    }

    const resRep = runDraw(pool, {
      mode: 'pick',
      rngMode: 'seed',
      seed: `wr-${i}`,
      pickCount: 1,
      withReplacement: true,
      weighted: true,
      groupCount: 2,
    });
    if (resRep.ok && resRep.result.mode === 'pick' && resRep.result.items[0].label === 'Heavy') {
      heavyWithReplace += 1;
    }
  }

  // Expected ~270/300 (90%) — assert comfortable statistical band
  assert.ok(heavyNoReplace > 235 && heavyNoReplace < 298, `got ${heavyNoReplace}`);
  assert.ok(heavyWithReplace > 235 && heavyWithReplace < 298, `got ${heavyWithReplace}`);

  // With replacement permits K > pool size
  const overDraw = runDraw(pool, {
    mode: 'pick',
    rngMode: 'seed',
    seed: 'rep-over',
    pickCount: 10,
    withReplacement: true,
    weighted: true,
    groupCount: 2,
  });
  assert.equal(overDraw.ok, true);
  if (overDraw.ok && overDraw.result.mode === 'pick') {
    assert.equal(overDraw.result.items.length, 10);
  }
});

test('splitIntoGroups deals balanced round-robin groups with size diff <= 1', () => {
  const pool = parsePool('A\nB\nC\nD\nE\nF\nG\nH\nI\nJ', DEFAULT_CLEANUP_OPTIONS);
  const outcome = runDraw(pool, {
    mode: 'groups',
    rngMode: 'seed',
    seed: 'team-draw',
    pickCount: 3,
    withReplacement: false,
    weighted: false,
    groupCount: 3,
  });
  assert.equal(outcome.ok, true);
  if (outcome.ok && outcome.result.mode === 'groups') {
    const sizes = outcome.result.groups.map((g) => g.length);
    assert.deepEqual(sizes, [4, 3, 3]);
    const flattened = outcome.result.groups.flat().map((e) => e.label).sort();
    assert.deepEqual(flattened, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']);
  }
});

test('runDraw enforces all validation bounds and returns explicit error codes', () => {
  const emptyPool = parsePool('   \n  ', DEFAULT_CLEANUP_OPTIONS);
  assert.deepEqual(
    runDraw(emptyPool, {
      mode: 'shuffle',
      rngMode: 'seed',
      seed: 'abc',
      pickCount: 1,
      withReplacement: false,
      weighted: false,
      groupCount: 2,
    }),
    { ok: false, error: 'emptyPool' },
  );

  const smallPool = parsePool('One\nTwo\nThree', DEFAULT_CLEANUP_OPTIONS);
  assert.deepEqual(
    runDraw(smallPool, {
      mode: 'shuffle',
      rngMode: 'seed',
      seed: '   ',
      pickCount: 1,
      withReplacement: false,
      weighted: false,
      groupCount: 2,
    }),
    { ok: false, error: 'emptySeed' },
  );

  assert.deepEqual(
    runDraw(smallPool, {
      mode: 'shuffle',
      rngMode: 'seed',
      seed: 'x'.repeat(BOUNDS.maxSeedLength + 1),
      pickCount: 1,
      withReplacement: false,
      weighted: false,
      groupCount: 2,
    }),
    { ok: false, error: 'seedTooLong' },
  );

  assert.deepEqual(
    runDraw(smallPool, {
      mode: 'pick',
      rngMode: 'seed',
      seed: 'ok',
      pickCount: 0,
      withReplacement: false,
      weighted: false,
      groupCount: 2,
    }),
    { ok: false, error: 'invalidPickCount' },
  );

  assert.deepEqual(
    runDraw(smallPool, {
      mode: 'pick',
      rngMode: 'seed',
      seed: 'ok',
      pickCount: 4,
      withReplacement: false,
      weighted: false,
      groupCount: 2,
    }),
    { ok: false, error: 'pickExceedsPool' },
  );

  assert.deepEqual(
    runDraw(smallPool, {
      mode: 'groups',
      rngMode: 'seed',
      seed: 'ok',
      pickCount: 1,
      withReplacement: false,
      weighted: false,
      groupCount: 1,
    }),
    { ok: false, error: 'invalidGroupCount' },
  );

  assert.deepEqual(
    runDraw(smallPool, {
      mode: 'groups',
      rngMode: 'seed',
      seed: 'ok',
      pickCount: 1,
      withReplacement: false,
      weighted: false,
      groupCount: 4,
    }),
    { ok: false, error: 'groupsExceedPool' },
  );

  const oversized = parsePool('a'.repeat(BOUNDS.maxInputChars + 1), DEFAULT_CLEANUP_OPTIONS);
  assert.equal(oversized.tooLong, true);
  assert.deepEqual(
    runDraw(oversized, {
      mode: 'shuffle',
      rngMode: 'seed',
      seed: 'ok',
      pickCount: 1,
      withReplacement: false,
      weighted: false,
      groupCount: 2,
    }),
    { ok: false, error: 'tooLong' },
  );
});

test('formatResultText and formatResultCsv properly format and escape entries', () => {
  const pool = parsePool('Alpha, "One" | 3\nBeta | 1', {
    ...DEFAULT_CLEANUP_OPTIONS,
    weightedMode: true,
  });
  const pickOutcome = runDraw(pool, {
    mode: 'pick',
    rngMode: 'seed',
    seed: 'csv-test',
    pickCount: 2,
    withReplacement: false,
    weighted: true,
    groupCount: 2,
  });
  assert.equal(pickOutcome.ok, true);
  if (pickOutcome.ok) {
    const plain = formatResultText(pickOutcome.result, { numberOutput: true, groupPrefix: 'Group' });
    assert.ok(plain.startsWith('1. '));
    const csv = formatResultCsv(pickOutcome.result, {
      rank: 'Rank',
      pick: 'Pick',
      group: 'Group',
      member: 'No.',
      item: 'Entry',
      weight: 'Weight',
      odds: 'Odds %',
    });
    assert.ok(csv.startsWith('Pick,Entry,Weight,Odds %'));
    assert.ok(csv.includes('"Alpha, ""One"""'));
  }

  const groupOutcome = runDraw(pool, {
    mode: 'groups',
    rngMode: 'seed',
    seed: 'grp-csv',
    pickCount: 1,
    withReplacement: false,
    weighted: true,
    groupCount: 2,
  });
  assert.equal(groupOutcome.ok, true);
  if (groupOutcome.ok) {
    const txt = formatResultText(groupOutcome.result, { numberOutput: false, groupPrefix: 'Nhóm' });
    assert.ok(txt.includes('Nhóm 1'));
    assert.ok(txt.includes('Nhóm 2'));
    const csv = formatResultCsv(groupOutcome.result, {
      rank: 'Rank',
      pick: 'Pick',
      group: 'Group',
      member: 'No.',
      item: 'Entry',
      weight: 'Weight',
      odds: 'Odds %',
    });
    assert.ok(csv.startsWith('Group,No.,Entry,Weight'));
  }
});

test('EN and VI locales have exact 1:1 ui key parity and clean content', () => {
  const baseDir = path.resolve(
    path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')),
    '../src/apps/line-shuffler-random-picker/locales',
  );
  const en = JSON.parse(fs.readFileSync(path.join(baseDir, 'en.json'), 'utf8'));
  const vi = JSON.parse(fs.readFileSync(path.join(baseDir, 'vi.json'), 'utf8'));

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(enKeys, viKeys);

  for (const [label, pack] of [
    ['en', en],
    ['vi', vi],
  ] as const) {
    assert.ok(pack.title.length > 10, `${label} title too short`);
    assert.ok(pack.description.length > 30, `${label} description too short`);
    assert.equal(pack.steps.length, 3, `${label} should have 3 steps`);
    assert.ok(pack.example.includes('0xFCAC5BE0'), `${label} example missing verified hash`);
    assert.equal(pack.faqs.length, 3, `${label} should have 3 faqs`);
    const raw = JSON.stringify(pack);
    assert.equal(/TODO|noindex|example\.com/i.test(raw), false, `${label} contains forbidden token`);
    for (const [k, v] of Object.entries(pack.ui)) {
      assert.equal(typeof v, 'string', `${label}.ui.${k} must be string`);
      assert.ok((v as string).trim().length > 0, `${label}.ui.${k} must not be empty`);
    }
  }
});
