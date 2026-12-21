import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeReadability,
  buildSentenceSegments,
  countSyllables,
  DEFAULT_HIGHLIGHTS,
  formatAnalysisCsv,
  formatAuditReport,
  formatReadingDuration,
  getAudienceForGrade,
  getEaseBand,
  getPresetText,
  isFogComplexWord,
  MAX_TEXT_LENGTH,
  SAMPLE_PRESETS,
  splitSentences,
} from '../src/apps/readability-score-checker/readability.ts';

test('countSyllables handles common, silent-e, suffix, hiatus, and exception words', () => {
  const cases: Array<[string, number]> = [
    ['the', 1],
    ['cat', 1],
    ['smile', 1],
    ['make', 1],
    ['makes', 1],
    ['walked', 1],
    ['worked', 1],
    ['skipped', 1],
    ['table', 2],
    ['simple', 2],
    ['apple', 2],
    ['area', 3],
    ['idea', 3],
    ['science', 2],
    ['quiet', 2],
    ['queue', 1],
    ['people', 2],
    ['business', 2],
    ['different', 3],
    ['every', 2],
    ['family', 3],
    ['recipe', 3],
    ['simile', 3],
    ['catastrophe', 4],
    ['created', 3],
    ['decided', 3],
    ['needed', 2],
    ['started', 2],
    ['boxes', 2],
    ['clauses', 2],
    ['sentences', 3],
    ['example', 3],
    ['beautiful', 3],
    ['algorithm', 4],
    ['approximately', 5],
    ['readability', 5],
    ['documentation', 5],
    ['complicated', 4],
    ['utilization', 5],
    ['notwithstanding', 4],
    ['aforementioned', 4],
    ['methodology', 5],
  ];

  for (const [word, expected] of cases) {
    assert.equal(countSyllables(word), expected, `Expected "${word}" to have ${expected} syllables`);
  }

  assert.equal(countSyllables(''), 0);
  assert.equal(countSyllables('12345'), 0);
  assert.equal(countSyllables('hello!'), 2);
});

test('isFogComplexWord excludes inflectional -ed/-es/-ing bumps from 2-syllable stems', () => {
  assert.equal(isFogComplexWord('created', 3), false); // create = 2
  assert.equal(isFogComplexWord('decided', 3), false); // decide = 2
  assert.equal(isFogComplexWord('beautiful', 3), true);
  assert.equal(isFogComplexWord('algorithm', 4), true);
  assert.equal(isFogComplexWord('documentation', 5), true);
  assert.equal(isFogComplexWord('simple', 2), false);
});

test('splitSentences preserves abbreviations, initials, decimals, ellipses, and offsets', () => {
  const sample =
    'Dr. Patel met Mr. Lin in the U.S. at 3.14 p.m. today! Wait... Are you sure? Yes, e.g., Fig. 2 shows 94.2% uptime.';
  const sentences = splitSentences(sample);
  assert.equal(sentences.length, 4);
  assert.equal(sentences[0].text, 'Dr. Patel met Mr. Lin in the U.S. at 3.14 p.m. today!');
  assert.equal(sentences[1].text, 'Wait...');
  assert.equal(sentences[2].text, 'Are you sure?');
  assert.equal(sentences[3].text, 'Yes, e.g., Fig. 2 shows 94.2% uptime.');

  // Verify exact character offsets match original string
  for (const s of sentences) {
    assert.equal(sample.slice(s.start, s.end), s.text);
  }
});

test('splitSentences separates blank-line headings without punctuation', () => {
  const text = 'Quick Setup Guide\n\nOpen settings and press save.';
  const sentences = splitSentences(text);
  assert.equal(sentences.length, 2);
  assert.equal(sentences[0].text, 'Quick Setup Guide');
  assert.equal(sentences[1].text, 'Open settings and press save.');
});

test('analyzeReadability matches all 6 canonical formulas on a verified passage', () => {
  // Exact canonical sentence:
  // 2 sentences, 10 words total, verify manually against formulas
  const text = 'The cat sat on the mat. Dogs run fast today.';
  const res = analyzeReadability(text);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const d = res.data;
  assert.equal(d.isEmpty, false);
  assert.equal(d.wordCount, 10);
  assert.equal(d.sentenceCount, 2);
  assert.equal(d.paragraphCount, 1);
  // Words & syllables:
  // The(1) cat(1) sat(1) on(1) the(1) mat(1) = 6
  // Dogs(1) run(1) fast(1) today(2) = 5 -> total 11
  assert.equal(d.syllableCount, 11);
  assert.equal(d.polysyllableCount, 0);
  assert.equal(d.fogComplexCount, 0);

  // avgWordsPerSentence = 5, avgSyllablesPerWord = 1.1
  // FRE = 206.835 - 1.015 * 5 - 84.6 * 1.1 = 206.835 - 5.075 - 93.06 = 108.7 -> clamped 100.0
  assert.equal(d.scores?.fleschEaseRaw, 108.7);
  assert.equal(d.scores?.fleschEase, 100);
  assert.equal(d.scores?.fleschEaseBand, 'veryEasy');

  // FKGL = 0.39 * 5 + 11.8 * 1.1 - 15.59 = 1.95 + 12.98 - 15.59 = -0.66 -> clamped 0
  assert.equal(d.scores?.fleschKincaidGrade, 0);

  // Fog = 0.4 * (5 + 0) = 2.0
  assert.equal(d.scores?.gunningFog, 2);

  // SMOG = 1.043 * sqrt(0) + 3.1291 = 3.1
  assert.equal(d.scores?.smog, 3.1);
  assert.equal(d.scores?.smogLowSample, true);

  // Letters: The(3)+cat(3)+sat(3)+on(2)+the(3)+mat(3)+Dogs(4)+run(3)+fast(4)+today(5) = 33
  // L = 330, S = 20 -> CLI = 0.0588*330 - 0.296*20 - 15.8 = 19.404 - 5.92 - 15.8 = -2.316 -> 0
  assert.equal(d.letterCount, 33);
  assert.equal(d.scores?.colemanLiau, 0);

  // ARI = 4.71*(3.3) + 0.5*(5) - 21.43 = 15.543 + 2.5 - 21.43 = -3.387 -> 0
  assert.equal(d.scores?.ari, 0);
  assert.equal(d.scores?.consensusGrade, 0);
  assert.equal(d.scores?.audience, 'elementary');
});

test('analyzeReadability detects passive voice, adverbs, filler qualifiers, and plain-English swaps', () => {
  const text =
    'The report was carefully reviewed in order to utilize very simple words. However, many teams just skip this step.';
  const res = analyzeReadability(text);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const d = res.data;
  assert.equal(d.passiveCount, 1);
  assert.equal(d.passives[0].text, 'was carefully reviewed');

  const adverbWords = d.words.filter((w) => w.isAdverb).map((w) => w.normalized);
  assert.deepEqual(adverbWords, ['carefully']);

  const swapPhrases = d.swaps.map((s) => s.phrase);
  assert.ok(swapPhrases.includes('in order to'));
  assert.ok(swapPhrases.includes('utilize'));
  assert.ok(swapPhrases.includes('very'));
  assert.ok(swapPhrases.includes('however'));
  assert.ok(swapPhrases.includes('just'));

  // Non-overlapping segments reconstruct the exact sentence text
  const segs = buildSentenceSegments(d.sentences[0], { ...DEFAULT_HIGHLIGHTS, complex: true });
  assert.equal(segs.map((s) => s.text).join(''), d.sentences[0].text);
});

test('all 5 sample presets analyze cleanly and reflect expected readability tiers', () => {
  assert.equal(SAMPLE_PRESETS.length, 5);
  const grades = new Map<string, number>();

  for (const preset of SAMPLE_PRESETS) {
    const res = analyzeReadability(preset.text);
    assert.equal(res.ok, true, `Preset ${preset.id} should succeed`);
    if (!res.ok || !res.data.scores) continue;
    grades.set(preset.id, res.data.scores.consensusGrade);
    assert.ok(res.data.wordCount >= 20, `Preset ${preset.id} should have realistic length`);
    assert.ok(res.data.sentenceCount >= 3, `Preset ${preset.id} should have multiple sentences`);
  }

  // Verify clear relative ordering: marketing <= guide < science < legal
  assert.ok((grades.get('marketing') ?? 99) < (grades.get('science') ?? 0));
  assert.ok((grades.get('guide') ?? 99) < (grades.get('legal') ?? 0));
  assert.ok((grades.get('science') ?? 99) < (grades.get('legal') ?? 0));
  assert.ok((grades.get('legal') ?? 0) >= 14, 'Legal preset should be college-graduate/legal grade');
  assert.ok((grades.get('marketing') ?? 99) <= 6, 'Marketing preset should be punchy low grade');
  assert.ok((grades.get('guide') ?? 99) <= 8, 'Guide preset should be plain-English general grade');

  // Verify mixed default sample showcases all highlight categories
  const mixedRes = analyzeReadability(getPresetText('mixed'));
  assert.equal(mixedRes.ok, true);
  if (mixedRes.ok) {
    assert.ok(mixedRes.data.hardSentenceCount >= 1);
    assert.ok(mixedRes.data.veryHardSentenceCount >= 1);
    assert.ok(mixedRes.data.passiveCount >= 1);
    assert.ok(mixedRes.data.adverbCount >= 1);
    assert.ok(mixedRes.data.fillerCount >= 3);
    assert.ok(mixedRes.data.polysyllableCount >= 3);
  }
});

test('boundary checks: empty text, whitespace-only, and over-limit error', () => {
  const emptyRes = analyzeReadability('');
  assert.equal(emptyRes.ok, true);
  if (emptyRes.ok) assert.equal(emptyRes.data.isEmpty, true);

  const wsRes = analyzeReadability('   \n\n\t  ');
  assert.equal(wsRes.ok, true);
  if (wsRes.ok) assert.equal(wsRes.data.isEmpty, true);

  const overRes = analyzeReadability('a'.repeat(MAX_TEXT_LENGTH + 1));
  assert.equal(overRes.ok, false);
  if (!overRes.ok) assert.equal(overRes.error, 'INPUT_TOO_LONG');
});

test('band helpers, duration formatter, audit report, and CSV export work cleanly', () => {
  assert.equal(getEaseBand(92), 'veryEasy');
  assert.equal(getEaseBand(83), 'easy');
  assert.equal(getEaseBand(74), 'fairlyEasy');
  assert.equal(getEaseBand(65), 'standard');
  assert.equal(getEaseBand(55), 'fairlyDifficult');
  assert.equal(getEaseBand(40), 'difficult');
  assert.equal(getEaseBand(12), 'veryDifficult');

  assert.equal(getAudienceForGrade(4.5), 'elementary');
  assert.equal(getAudienceForGrade(7.2), 'general');
  assert.equal(getAudienceForGrade(10.8), 'highSchool');
  assert.equal(getAudienceForGrade(14.1), 'college');
  assert.equal(getAudienceForGrade(17.5), 'academic');

  assert.equal(formatReadingDuration(45, 'min', 'sec'), '45 sec');
  assert.equal(formatReadingDuration(120, 'min', 'sec'), '2 min');
  assert.equal(formatReadingDuration(125, 'min', 'sec'), '2 min 5 sec');

  const res = analyzeReadability('Short text is great. "Quotes, here" work fine.');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = formatAnalysisCsv(res.data);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].startsWith('sentence,words,syllables'));
  assert.ok(lines[2].includes('"""Quotes, here"" work fine."'));

  const report = formatAuditReport(res.data, {
    title: 'Readability Report',
    consensusGrade: 'Consensus Grade',
    audience: 'Audience',
    audienceLabel: 'General Public',
    fleschEase: 'Flesch Reading Ease',
    easeBandLabel: 'Very Easy',
    fkgl: 'FKGL',
    gunningFog: 'Gunning Fog',
    smog: 'SMOG',
    colemanLiau: 'Coleman-Liau',
    ari: 'ARI',
    words: 'Words',
    sentences: 'Sentences',
    syllables: 'Syllables',
    avgWordsPerSentence: 'Avg Words/Sentence',
    avgSyllablesPerWord: 'Avg Syllables/Word',
    polysyllables: 'Polysyllables',
    readingTime: 'Reading Time',
    hardSentences: 'Hard Sentences',
    veryHardSentences: 'Very Hard Sentences',
    passiveVoice: 'Passive Voice',
    adverbs: 'Adverbs',
    fillerWords: 'Filler Words',
    topSwaps: 'Top Swaps',
    minutesUnit: 'min',
    secondsUnit: 'sec',
  });
  assert.ok(report.includes('Readability Report'));
  assert.ok(report.includes('Words: 8'));
});
