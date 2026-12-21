import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addToShortlist,
  formatShortlistCsv,
  formatShortlistTxt,
  generateAcronymCandidates,
  generateBackronym,
  MAX_CUSTOM_WORD_LENGTH,
  MAX_PHRASE_LENGTH,
  MAX_PHRASE_WORDS,
  MAX_SHORTLIST_SIZE,
  removeFromShortlist,
  scoreAcronym,
  THEME_IDS,
  WORD_BANKS,
  type ShortlistItem,
} from '../src/apps/acronym-backronym-generator/acronym.ts';

test('wordbanks cover all 5 themes and A-Z with unique matching-initial words', () => {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  assert.equal(THEME_IDS.length, 5);

  for (const theme of THEME_IDS) {
    const bank = WORD_BANKS[theme];
    for (const letter of letters) {
      const words = bank[letter];
      assert.ok(Array.isArray(words), `${theme}.${letter} must exist`);
      assert.ok(words.length >= 6, `${theme}.${letter} must have at least 6 words`);

      const seen = new Set<string>();
      for (const word of words) {
        assert.ok(word.trim().length > 0, `${theme}.${letter} has empty word`);
        assert.equal(
          word[0].toUpperCase(),
          letter,
          `${theme}.${letter} word "${word}" does not start with ${letter}`,
        );
        const key = word.toLowerCase();
        assert.equal(seen.has(key), false, `${theme}.${letter} has duplicate word "${word}"`);
        seen.add(key);
      }
    }
  }
});

test('worked example: SMART Goals matches exact verified numbers', () => {
  const res = generateAcronymCandidates('Specific Measurable Achievable Relevant Timebound');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const smart = res.data.candidates.find((c) => c.code === 'SMART');
  assert.ok(smart);
  assert.equal(smart.style, 'initials');
  assert.equal(smart.scores.overall, 91);
  assert.equal(smart.scores.pronounceability, 85);
  assert.equal(smart.scores.lengthScore, 100);
  assert.equal(smart.scores.vowelBalance, 84);
  assert.equal(smart.scores.cleanliness, 100);
  assert.equal(smart.scores.cvPattern, 'CCVCC');
  assert.equal(smart.scores.matchedCommonWord, 'SMART');
  assert.equal(smart.scores.grade, 'S');

  const smeart = res.data.candidates.find((c) => c.code === 'SMEART');
  assert.ok(smeart);
  assert.equal(smeart.scores.overall, 89);
  assert.equal(smeart.scores.grade, 'S');

  const spmeacre = res.data.candidates.find((c) => c.code === 'SPMEACRE');
  assert.ok(spmeacre);
  assert.equal(spmeacre.scores.overall, 76);
  assert.equal(spmeacre.scores.grade, 'A');
});

test('worked example: Fast Local Utility flags FLU collision and builds FALOUT', () => {
  const res = generateAcronymCandidates('Fast Local Utility');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const flu = res.data.candidates.find((c) => c.code === 'FLU');
  assert.ok(flu);
  assert.equal(flu.scores.overall, 94);
  assert.equal(flu.scores.grade, 'S');
  assert.equal(flu.scores.matchedCommonWord, 'FLU');

  const falout = res.data.candidates.find((c) => c.code === 'FALOUT');
  assert.ok(falout);
  assert.equal(falout.style, 'syllabic');
  assert.equal(falout.scores.overall, 94);
  assert.equal(falout.scores.pronounceability, 95);
  assert.equal(falout.scores.cvPattern, 'CVCVVC');
  assert.equal(falout.scores.matchedCommonWord, null);
});

test('worked example: LUMI tech seed #1 is deterministic and scores 100/100', () => {
  const runA = generateBackronym('LUMI', 'tech', 1);
  const runB = generateBackronym('LUMI', 'tech', 1);
  assert.equal(runA.ok, true);
  assert.equal(runB.ok, true);
  if (!runA.ok || !runB.ok) return;

  assert.equal(runA.data.expansion, 'Layered Unified Mobile Instant');
  assert.equal(runA.data.expansion, runB.data.expansion);
  assert.equal(runA.data.scores.overall, 100);
  assert.equal(runA.data.scores.grade, 'S');
  assert.equal(runA.data.scores.cvPattern, 'CVCV');
  assert.equal(runA.data.scores.vowelRatio, 0.5);
});

test('stopword skipping, custom toggles, and Unicode diacritics folding work', () => {
  const res = generateAcronymCandidates('Association of Modern Web Tools');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.deepEqual(res.data.stopwordFlags, [false, true, false, false, false]);
  assert.ok(res.data.candidates.some((c) => c.code === 'AOMWT' && c.style === 'initials'));
  assert.ok(res.data.candidates.some((c) => c.code === 'AMWT' && c.style === 'skipStopwords'));

  const custom = generateAcronymCandidates('Association of Modern Web Tools', [
    true,
    false,
    true,
    false,
    true,
  ]);
  assert.equal(custom.ok, true);
  if (!custom.ok) return;
  assert.ok(custom.data.candidates.some((c) => c.code === 'AMT' && c.style === 'custom'));

  const vi = generateAcronymCandidates('Đo lường dữ liệu');
  assert.equal(vi.ok, true);
  if (!vi.ok) return;
  assert.ok(vi.data.candidates.some((c) => c.code === 'DLDL'));
});

test('scoreAcronym handles edge cases and non-initial Y vowel rule', () => {
  const empty = scoreAcronym('');
  assert.equal(empty.overall, 0);
  assert.equal(empty.grade, 'D');

  const sync = scoreAcronym('SYNC');
  assert.equal(sync.cvPattern, 'CVCC');
  assert.equal(sync.vowels, 1);

  const consonantsOnly = scoreAcronym('XZRK');
  assert.equal(consonantsOnly.vowels, 0);
  assert.ok(consonantsOnly.overall < 55);

  const nonInitialY = scoreAcronym('XYZK');
  assert.equal(nonInitialY.vowels, 1);
  assert.equal(nonInitialY.cvPattern, 'CVCC');

  const vowelsOnly = scoreAcronym('AEIOU');
  assert.equal(vowelsOnly.consonants, 0);
  assert.ok(vowelsOnly.vowelBalance === 35);

  const messy = scoreAcronym('QQ-ZZ');
  assert.ok(messy.cleanliness < 80);
});

test('backronym locking preserves locked and custom slots across shuffles', () => {
  const base = generateBackronym('SHIP', 'business', 1);
  assert.equal(base.ok, true);
  if (!base.ok) return;

  const locked = generateBackronym('SHIP', 'business', 9, {
    0: { word: 'Stellar', locked: true, custom: true },
    2: { word: base.data.slots[2].word, locked: true, custom: false },
  });
  assert.equal(locked.ok, true);
  if (!locked.ok) return;

  assert.equal(locked.data.slots[0].word, 'Stellar');
  assert.equal(locked.data.slots[0].locked, true);
  assert.equal(locked.data.slots[0].custom, true);
  assert.equal(locked.data.slots[2].word, base.data.slots[2].word);
  assert.equal(locked.data.slots[2].locked, true);
});

test('backronym folds accents in target word', () => {
  const res = generateBackronym('lúmi', 'creative', 5);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.data.normalizedWord, 'LUMI');
  assert.equal(res.data.slots.length, 4);
});

test('shortlist enforces dedupe, max size, removal, and exports TXT/CSV safely', () => {
  let list: ShortlistItem[] = [];
  const itemA: ShortlistItem = {
    id: 'a1',
    kind: 'acronym',
    code: 'SMART',
    expansion: 'Specific, Measurable, "Achievable"',
    overallScore: 91,
    grade: 'S',
  };

  const added = addToShortlist(list, itemA);
  assert.equal(added.ok, true);
  if (!added.ok) return;
  list = added.data;

  // Duplicate ignored
  const dup = addToShortlist(list, { ...itemA, id: 'a2' });
  assert.equal(dup.ok, true);
  if (!dup.ok) return;
  assert.equal(dup.data.length, 1);

  const txt = formatShortlistTxt(list);
  assert.ok(txt.includes('SMART — Specific, Measurable, "Achievable" (91/100, S)'));

  const csv = formatShortlistCsv(list);
  assert.ok(csv.startsWith('Kind,Acronym,Expansion,Theme,Score,Grade\n'));
  assert.ok(csv.includes('"Specific, Measurable, ""Achievable"""'));

  // Fill up to max 20
  for (let i = 1; i < MAX_SHORTLIST_SIZE; i += 1) {
    const res = addToShortlist(list, {
      id: `item-${i}`,
      kind: 'backronym',
      code: 'LUMI',
      expansion: `Expansion ${i}`,
      theme: 'tech',
      overallScore: 90,
      grade: 'S',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    list = res.data;
  }
  assert.equal(list.length, MAX_SHORTLIST_SIZE);

  const overflow = addToShortlist(list, {
    id: 'overflow',
    kind: 'backronym',
    code: 'FLOW',
    expansion: 'Fast Lean Open Work',
    theme: 'tech',
    overallScore: 92,
    grade: 'S',
  });
  assert.equal(overflow.ok, false);
  if (!overflow.ok) {
    assert.equal(overflow.error, 'SHORTLIST_FULL');
  }

  const afterRemove = removeFromShortlist(list, 'a1');
  assert.equal(afterRemove.length, MAX_SHORTLIST_SIZE - 1);
});

test('input validation returns explicit error codes for bounds and invalid input', () => {
  const emptyPhrase = generateAcronymCandidates('   ');
  assert.deepEqual(emptyPhrase, { ok: false, error: 'PHRASE_EMPTY' });

  const tooLongPhrase = generateAcronymCandidates('a'.repeat(MAX_PHRASE_LENGTH + 1));
  assert.deepEqual(tooLongPhrase, { ok: false, error: 'PHRASE_TOO_LONG' });

  const tooManyWords = generateAcronymCandidates(
    Array.from({ length: MAX_PHRASE_WORDS + 1 }, () => 'go').join(' '),
  );
  assert.deepEqual(tooManyWords, { ok: false, error: 'TOO_MANY_WORDS' });

  assert.deepEqual(generateBackronym('', 'tech', 1), { ok: false, error: 'WORD_EMPTY' });
  assert.deepEqual(generateBackronym('A', 'tech', 1), { ok: false, error: 'WORD_TOO_SHORT' });
  assert.deepEqual(generateBackronym('ABCDEFGHIJK', 'tech', 1), {
    ok: false,
    error: 'WORD_TOO_LONG',
  });
  assert.deepEqual(generateBackronym('LU 1', 'tech', 1), {
    ok: false,
    error: 'WORD_INVALID_CHARS',
  });
  assert.deepEqual(
    generateBackronym('LUMI', 'tech', 1, {
      0: { word: 'L'.repeat(MAX_CUSTOM_WORD_LENGTH + 1), locked: true },
    }),
    { ok: false, error: 'CUSTOM_WORD_TOO_LONG' },
  );
});
