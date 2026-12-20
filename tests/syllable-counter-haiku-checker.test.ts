import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzePoem,
  classifyReadabilityBand,
  countEnglishSyllables,
  detectLanguage,
  detectVietnameseTone,
  isBangTone,
  MAX_INPUT_CHARS,
  POEM_PRESETS,
} from '../src/apps/syllable-counter-haiku-checker/syllables.ts';

test('English exception dictionary covers tricky core words', () => {
  const expected: Record<string, number> = {
    fire: 1,
    hour: 1,
    quiet: 2,
    poem: 2,
    every: 2,
    beautiful: 3,
    queue: 1,
    area: 3,
    idea: 3,
    recipe: 3,
    smile: 1,
    rhythm: 2,
    people: 2,
    chocolate: 2,
    business: 2,
  };

  for (const [word, count] of Object.entries(expected)) {
    const result = countEnglishSyllables(word);
    assert.equal(result.syllables, count, `Expected "${word}" to have ${count} syllables`);
    assert.equal(result.source, 'exception', `Expected "${word}" to come from exception dict`);
  }
});

test('English heuristic handles silent-e, consonant+le, and -ely endings', () => {
  assert.equal(countEnglishSyllables('make').syllables, 1);
  assert.equal(countEnglishSyllables('cake').syllables, 1);
  assert.equal(countEnglishSyllables('lake').syllables, 1);
  assert.equal(countEnglishSyllables('note').syllables, 1);
  assert.equal(countEnglishSyllables('table').syllables, 2);
  assert.equal(countEnglishSyllables('apple').syllables, 2);
  assert.equal(countEnglishSyllables('purple').syllables, 2);
  assert.equal(countEnglishSyllables('candle').syllables, 2);
  assert.equal(countEnglishSyllables('lovely').syllables, 2);
  assert.equal(countEnglishSyllables('safely').syllables, 2);
  assert.equal(countEnglishSyllables('completely').syllables, 3);
});

test('English heuristic handles -ed and -es endings accurately', () => {
  assert.equal(countEnglishSyllables('walked').syllables, 1);
  assert.equal(countEnglishSyllables('jumped').syllables, 1);
  assert.equal(countEnglishSyllables('played').syllables, 1);
  assert.equal(countEnglishSyllables('typed').syllables, 1);
  assert.equal(countEnglishSyllables('wanted').syllables, 2);
  assert.equal(countEnglishSyllables('needed').syllables, 2);
  assert.equal(countEnglishSyllables('started').syllables, 2);
  assert.equal(countEnglishSyllables('painted').syllables, 2);

  assert.equal(countEnglishSyllables('makes').syllables, 1);
  assert.equal(countEnglishSyllables('games').syllables, 1);
  assert.equal(countEnglishSyllables('boxes').syllables, 2);
  assert.equal(countEnglishSyllables('dishes').syllables, 2);
  assert.equal(countEnglishSyllables('watches').syllables, 2);
  assert.equal(countEnglishSyllables('classes').syllables, 2);
});

test('Hyphenated words sum their parts', () => {
  assert.equal(countEnglishSyllables('well-known').syllables, 2);
  assert.equal(countEnglishSyllables('mother-in-law').syllables, 4);
  assert.equal(countEnglishSyllables('five-year-old').syllables, 3);
});

test('Worked example Haiku passes 5-7-5 with exact readability telemetry', () => {
  const haikuPreset = POEM_PRESETS.find((p) => p.id === 'haiku')!;
  const res = analyzePoem(haikuPreset.text, { formId: 'haiku', language: 'en' });

  assert.equal(res.detectedLanguage, 'en');
  assert.equal(res.isValid, true);
  assert.deepEqual(
    res.lines.map((l) => l.syllables),
    [5, 7, 5],
  );
  assert.deepEqual(
    res.lines.map((l) => l.status),
    ['exact', 'exact', 'exact'],
  );
  assert.equal(res.totalWords, 13);
  assert.equal(res.totalSyllables, 17);
  assert.ok(res.readability !== null);
  assert.equal(res.readability.sentences, 2);
  assert.equal(res.readability.polysyllabicWords, 0);
  assert.equal(res.readability.avgWordsPerSentence, 6.5);
  assert.equal(res.readability.avgSyllablesPerWord, 1.3);
  assert.equal(res.readability.fleschReadingEase, 89.6);
  assert.equal(res.readability.fleschKincaidGrade, 2.4);
  assert.equal(res.readability.band, 'easy');
});

test('Haiku fails on mismatch, missing line, or extra line', () => {
  const bad = analyzePoem('Old pond\nA frog jumps into the pond\nSplash silence again', {
    formId: 'haiku',
  });
  assert.equal(bad.isValid, false);
  assert.equal(bad.lines[0]?.status, 'mismatch');
  assert.equal(bad.lines[0]?.diff, -3);

  const missing = analyzePoem('An old silent pond\nA frog jumps into the pond', {
    formId: 'haiku',
  });
  assert.equal(missing.isValid, false);
  assert.equal(missing.lines.length, 3);
  assert.equal(missing.lines[2]?.status, 'missing');

  const extra = analyzePoem(
    'An old silent pond\nA frog jumps into the pond\nSplash! Silence again.\nOne more line here',
    { formId: 'haiku' },
  );
  assert.equal(extra.isValid, false);
  assert.equal(extra.lines[3]?.status, 'extra');
});

test('All starter presets validate their target poetic forms', () => {
  for (const preset of POEM_PRESETS) {
    const res = analyzePoem(preset.text, {
      formId: preset.form,
      language: preset.language,
    });
    assert.equal(
      res.isValid,
      true,
      `Preset "${preset.id}" should pass form "${preset.form}", got counts: ${res.lines.map((l) => l.syllables).join('-')}`,
    );
  }
});

test('Limerick allows ±1 tolerance per line and fails on ±2', () => {
  const near = analyzePoem(
    'There once was a bright coder named Kay\nWho typed through the night and the day\nShe found one small bug\nAnd gave it a shrug\nThen shipped it and went out to play',
    { formId: 'limerick' },
  );
  // Line 1 has 9 syllables (target 8, tolerance ±1)
  assert.equal(near.lines[0]?.syllables, 9);
  assert.equal(near.lines[0]?.status, 'close');
  assert.equal(near.lines[0]?.withinTolerance, true);
  assert.equal(near.isValid, true);

  const far = analyzePoem(
    'There once was a very bright coder named Kay\nWho typed through the night and the day\nShe found one small bug\nAnd gave it a shrug\nThen shipped it and went out to play',
    { formId: 'limerick' },
  );
  assert.equal(far.lines[0]?.status, 'mismatch');
  assert.equal(far.isValid, false);
});

test('Vietnamese Lục Bát counts 1 tiếng = 1 syllable and detects tones', () => {
  const lucbatText = POEM_PRESETS.find((p) => p.id === 'lucbat')!.text;
  assert.equal(detectLanguage(lucbatText), 'vi');

  const res = analyzePoem(lucbatText, { formId: 'lucbat', language: 'auto' });
  assert.equal(res.detectedLanguage, 'vi');
  assert.equal(res.isValid, true);
  assert.deepEqual(
    res.lines.map((l) => l.syllables),
    [6, 8, 6, 8],
  );
  assert.equal(res.totalWords, 28);
  assert.equal(res.totalSyllables, 28);

  // Odd line count fails Lục Bát
  const odd = analyzePoem('Công cha như núi Thái Sơn,\nNghĩa mẹ như nước trong nguồn chảy ra.\nMột lòng thờ mẹ kính cha,', {
    formId: 'lucbat',
  });
  assert.equal(odd.isValid, false);
  assert.equal(odd.oddLineCountError, true);

  // Tone detection across all 6 Vietnamese tones
  assert.equal(detectVietnameseTone('cha'), 'ngang');
  assert.equal(detectVietnameseTone('tròn'), 'huyen');
  assert.equal(detectVietnameseTone('núi'), 'sac');
  assert.equal(detectVietnameseTone('chảy'), 'hoi');
  assert.equal(detectVietnameseTone('nghĩa'), 'nga');
  assert.equal(detectVietnameseTone('mẹ'), 'nang');
  assert.equal(isBangTone('ngang'), true);
  assert.equal(isBangTone('huyen'), true);
  assert.equal(isBangTone('sac'), false);
  assert.equal(isBangTone('hoi'), false);
  assert.equal(isBangTone('nga'), false);
  assert.equal(isBangTone('nang'), false);
});

test('Manual word override updates totals, validity, and ignores invalid values', () => {
  // Make line 1 fail haiku by overriding "pond" from 1 -> 2 (affects lines 1 & 2)
  const overridden = analyzePoem(
    'An old silent pond\nA frog jumps into the pond—\nSplash! Silence again.',
    { formId: 'haiku', overrides: { pond: 2 } },
  );
  assert.deepEqual(
    overridden.lines.map((l) => l.syllables),
    [6, 8, 5],
  );
  assert.equal(overridden.lines[0]?.status, 'close');
  assert.equal(overridden.totalSyllables, 19);
  assert.equal(overridden.isValid, false);
  assert.equal(overridden.lines[0]?.words[3]?.overridden, true);
  assert.equal(overridden.lines[0]?.words[3]?.source, 'override');

  // Out-of-bounds override is ignored
  const ignored = analyzePoem('An old silent pond\nA frog jumps into the pond—\nSplash! Silence again.', {
    formId: 'haiku',
    overrides: { pond: 0 },
  });
  assert.equal(ignored.isValid, true);
  assert.equal(ignored.totalSyllables, 17);
});

test('Flesch readability formula matches manual calculation', () => {
  // "Beautiful poetry inspires." -> 3 words, 1 sentence, beautiful(3) + poetry(3) + inspires(2) = 8 syllables
  // Wait: check "inspires": vowel groups [i, i, e] = 3 - 1 silent e = 2
  const res = analyzePoem('Beautiful poetry inspires.', { formId: 'haiku', language: 'en' });
  assert.ok(res.readability !== null);
  assert.equal(res.readability.words, 3);
  assert.equal(res.readability.sentences, 1);
  assert.equal(res.readability.syllables, 8);
  assert.equal(res.readability.polysyllabicWords, 2);

  // FRE = 206.835 - 1.015 * 3 - 84.6 * (8/3) = 206.835 - 3.045 - 225.6 = -21.81 -> -21.8
  assert.equal(res.readability.fleschReadingEase, -21.8);
  // FKGL = 0.39 * 3 + 11.8 * (8/3) - 15.59 = 1.17 + 31.4666 - 15.59 = 17.0466 -> 17
  assert.equal(res.readability.fleschKincaidGrade, 17);
  assert.equal(classifyReadabilityBand(95), 'veryEasy');
  assert.equal(classifyReadabilityBand(65), 'standard');
  assert.equal(classifyReadabilityBand(20), 'veryConfusing');
});

test('Empty input and oversized input bounds', () => {
  const empty = analyzePoem('   \n\n  ', { formId: 'haiku' });
  assert.equal(empty.nonEmptyLineCount, 0);
  assert.equal(empty.totalWords, 0);
  assert.equal(empty.totalSyllables, 0);
  assert.equal(empty.isValid, false);
  assert.equal(empty.readability, null);
  assert.equal(empty.lines.length, 3);

  assert.throws(() => analyzePoem('a'.repeat(MAX_INPUT_CHARS + 1)));
});
