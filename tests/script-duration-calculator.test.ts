import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeScript,
  buildCueSheetCsv,
  buildCueSheetText,
  clampWpm,
  countWords,
  csvEscape,
  DEFAULT_FILLER_PHRASES,
  DEFAULT_PAUSE_SECONDS,
  DEFAULT_SFX_SECONDS,
  detectFillers,
  formatClock,
  formatSignedDelta,
  MAX_SCRIPT_CHARS,
  MAX_SINGLE_PAUSE_SECONDS,
  PACE_PRESETS,
  parseTargetTime,
  solveTimeBudget,
  VI_FILLER_PHRASES,
  type CueSheetLabels,
} from '../src/apps/script-duration-calculator/scriptTiming.ts';

const TEST_LABELS: CueSheetLabels = {
  defaultSectionName: 'Opening',
  colSection: 'Section',
  colStart: 'Start',
  colEnd: 'End',
  colDuration: 'Length',
  colWords: 'Words',
  colPause: 'Pause',
  colShare: 'Share',
  totalLabel: 'Total',
  summaryHeader: 'Script Timing Cue Sheet',
  wpmLabel: 'Pace (WPM)',
  wordsLabel: 'Words',
  pauseLabel: 'Pauses',
  runtimeLabel: 'Runtime',
  targetLabel: 'Target',
  secondsUnit: 's',
};

test('worked example matches exact numbers documented in locales', () => {
  const script = [
    '[INTRO]',
    'Welcome back to Signal Craft. Today we break down how to structure a crisp ten minute episode without rushing your main idea. [PAUSE 2s]',
    '',
    '[HOST]',
    'Start by writing your hook in under forty words so listeners immediately know why the topic matters. Keep each sentence tight and conversational. [SFX 3s]',
    '',
    '[OUTRO]',
    "Thanks for listening. Subscribe for next week's deep dive into audio editing workflows. [BEAT]",
  ].join('\n');

  const result = analyzeScript(script, { wpm: 150, targetSeconds: 60 });

  assert.equal(result.sections.length, 3);

  assert.equal(result.sections[0].label, 'INTRO');
  assert.equal(result.sections[0].words, 22);
  assert.ok(Math.abs(result.sections[0].speakingSeconds - 8.8) < 1e-9);
  assert.equal(result.sections[0].pauseSeconds, 2.0);
  assert.ok(Math.abs(result.sections[0].totalSeconds - 10.8) < 1e-9);
  assert.equal(formatClock(result.sections[0].startSeconds), '00:00');
  assert.equal(formatClock(result.sections[0].endSeconds), '00:11');

  assert.equal(result.sections[1].label, 'HOST');
  assert.equal(result.sections[1].words, 23);
  assert.ok(Math.abs(result.sections[1].speakingSeconds - 9.2) < 1e-9);
  assert.equal(result.sections[1].pauseSeconds, 3.0);
  assert.ok(Math.abs(result.sections[1].totalSeconds - 12.2) < 1e-9);
  assert.equal(formatClock(result.sections[1].startSeconds), '00:11');
  assert.equal(formatClock(result.sections[1].endSeconds), '00:23');

  assert.equal(result.sections[2].label, 'OUTRO');
  assert.equal(result.sections[2].words, 13);
  assert.ok(Math.abs(result.sections[2].speakingSeconds - 5.2) < 1e-9);
  assert.equal(result.sections[2].pauseSeconds, 1.5);
  assert.ok(Math.abs(result.sections[2].totalSeconds - 6.7) < 1e-9);
  assert.equal(formatClock(result.sections[2].startSeconds), '00:23');
  assert.equal(formatClock(result.sections[2].endSeconds), '00:30');

  assert.equal(result.totalWords, 58);
  assert.ok(Math.abs(result.totalSpeakingSeconds - 23.2) < 1e-9);
  assert.equal(result.totalPauseSeconds, 6.5);
  assert.ok(Math.abs(result.totalSeconds - 29.7) < 1e-9);
  assert.equal(formatClock(result.totalSeconds), '00:30');
  assert.equal(result.totalPauseCount, 3);

  assert.ok(result.target !== null);
  assert.equal(result.target.status, 'under');
  assert.equal(result.target.roundedDeltaSeconds, -30);
  assert.equal(formatSignedDelta(result.target.roundedDeltaSeconds), '-00:30');
  assert.ok(Math.abs(result.target.availableSpeakingSeconds - 53.5) < 1e-9);
  assert.equal(result.target.targetWords, 134);
  assert.equal(result.target.wordsToAdjust, -76);
  assert.equal(result.target.neededWpm, 65.0);
});

test('parses markdown headings, inline tags, and default opening section', () => {
  const script = [
    'Opening line before any section header.',
    '## Deep Dive',
    'Two spoken words.',
    '[SPONSOR] Buy our imaginary mic today.',
  ].join('\n');

  const result = analyzeScript(script, { wpm: 150 });
  assert.equal(result.sections.length, 3);
  assert.equal(result.sections[0].isDefaultLabel, true);
  assert.equal(result.sections[0].words, 6);
  assert.equal(result.sections[1].label, 'Deep Dive');
  assert.equal(result.sections[1].words, 3);
  assert.equal(result.sections[2].label, 'SPONSOR');
  assert.equal(result.sections[2].words, 5);
});

test('pauses, beats, sfx, and music cues never inflate word counts', () => {
  const script = [
    '[INTRO]',
    'One [PAUSE 2s] two [PAUSE: 2.5s] three [PAUSE 1500ms] four.',
    '[BEAT]',
    '[SFX]',
    '[SFX 3.5s]',
    '[MUSIC 4s]',
  ].join('\n');

  const result = analyzeScript(script, { wpm: 120 });
  assert.equal(result.totalWords, 4);
  assert.equal(result.totalPauseCount, 7);
  const expectedPause = 2 + 2.5 + 1.5 + DEFAULT_PAUSE_SECONDS + DEFAULT_SFX_SECONDS + 3.5 + 4;
  assert.ok(Math.abs(result.totalPauseSeconds - expectedPause) < 1e-9);
});

test('clamps oversized pauses and truncates huge scripts', () => {
  const huge = 'word '.repeat(Math.ceil(MAX_SCRIPT_CHARS / 5) + 50);
  const truncatedRes = analyzeScript(huge);
  assert.equal(truncatedRes.warnings.scriptTruncated, true);
  assert.equal(truncatedRes.totalChars, MAX_SCRIPT_CHARS);

  const clampedRes = analyzeScript('[INTRO]\nHello [PAUSE 9999s] world.');
  assert.equal(clampedRes.warnings.clampedPauseCount, 1);
  assert.equal(clampedRes.totalPauseSeconds, MAX_SINGLE_PAUSE_SECONDS);
});

test('countWords handles unicode, contractions, numbers, and bare punctuation', () => {
  assert.equal(countWords("We don't skip 2025 — or maybe... yes!"), 7);
  assert.equal(countWords('Xin chào Việt Nam hôm nay'), 6);
  assert.equal(countWords('— ... ***'), 0);
});

test('clampWpm enforces [80, 260] bounds and handles non-finite inputs', () => {
  assert.equal(clampWpm(40), 80);
  assert.equal(clampWpm(400), 260);
  assert.equal(clampWpm(152.4), 152);
  assert.equal(clampWpm(Number.NaN), 150);
  assert.equal(clampWpm(Number.POSITIVE_INFINITY), 150);
});

test('parseTargetTime accepts MM:SS and H:MM:SS and rejects bad inputs', () => {
  assert.deepEqual(parseTargetTime('10:00'), { ok: true, seconds: 600 });
  assert.deepEqual(parseTargetTime('01:30'), { ok: true, seconds: 90 });
  assert.deepEqual(parseTargetTime('1:05:00'), { ok: true, seconds: 3900 });
  assert.deepEqual(parseTargetTime(''), { ok: false, error: 'empty' });
  assert.deepEqual(parseTargetTime('10'), { ok: false, error: 'format' });
  assert.deepEqual(parseTargetTime('05:65'), { ok: false, error: 'format' });
  assert.deepEqual(parseTargetTime('00:05'), { ok: false, error: 'range' });
  assert.deepEqual(parseTargetTime('4:00:00'), { ok: false, error: 'range' });
});

test('solveTimeBudget covers over, under, exact, and pause-exceeds-target', () => {
  const over = solveTimeBudget(300, 10, 150, 120);
  assert.equal(over.status, 'over');
  assert.equal(over.roundedDeltaSeconds, 10);
  assert.equal(over.wordsToAdjust, 25); // cut 25 words
  assert.equal(over.neededWpmStatus, 'comfortable');

  const exact = solveTimeBudget(150, 0, 150, 60);
  assert.equal(exact.status, 'exact');
  assert.equal(exact.roundedDeltaSeconds, 0);
  assert.equal(exact.wordsToAdjust, 0);

  const impossible = solveTimeBudget(50, 90, 150, 60);
  assert.equal(impossible.pauseExceedsTarget, true);
  assert.equal(impossible.neededWpm, null);
  assert.equal(impossible.neededWpmStatus, 'impossible');
});

test('detectFillers matches non-overlapping phrases with strict word boundaries', () => {
  const hits = detectFillers(
    'Um, you know, I actually liked my umbrella. Basically, sort of, you know?',
    DEFAULT_FILLER_PHRASES,
  );
  const byPhrase = new Map(hits.map((h) => [h.phrase, h.count]));
  assert.equal(byPhrase.get('you know'), 2);
  assert.equal(byPhrase.get('um'), 1);
  assert.equal(byPhrase.get('actually'), 1);
  assert.equal(byPhrase.get('basically'), 1);
  assert.equal(byPhrase.get('sort of'), 1);
  assert.equal(byPhrase.has('like'), false); // "liked" must not match "like"

  const viHits = detectFillers(
    'Thực ra nói chung là mình kiểu như rất thích cách làm này.',
    VI_FILLER_PHRASES,
  );
  const viMap = new Map(viHits.map((h) => [h.phrase, h.count]));
  assert.equal(viMap.get('thực ra'), 1);
  assert.equal(viMap.get('nói chung là'), 1);
  assert.equal(viMap.get('kiểu như'), 1);
});

test('flags sentences longer than 28 words and leaves <=28-word sentences clean', () => {
  const exactly28Words =
    'This single breathless sentence intentionally keeps adding extra descriptive clauses and filler details until the spoken word count pushes comfortably past twenty eight words without stopping right here.';
  const over28Words =
    'This single breathless sentence intentionally keeps adding extra descriptive clauses and filler details until the spoken word count pushes comfortably past thirty two words in a row without pausing for a quick breath.';
  assert.equal(countWords(exactly28Words), 28);
  assert.ok(countWords(over28Words) > 28);
  const shortSentence = 'This sentence is crisp and easy to read aloud.';
  const result = analyzeScript(`[HOST]\n${shortSentence} ${exactly28Words} ${over28Words}`);
  assert.equal(result.longSentences.length, 1);
  assert.equal(result.longSentences[0].wordCount, countWords(over28Words));
  assert.equal(result.longSentences[0].sectionLabel, 'HOST');
});

test('speed comparison covers all 5 pace presets with exact pause inclusion', () => {
  const result = analyzeScript('[INTRO]\n' + 'word '.repeat(150) + '[PAUSE 10s]', {
    wpm: 150,
    targetSeconds: 70,
  });
  assert.equal(result.speedComparison.length, PACE_PRESETS.length);
  const std = result.speedComparison.find((s) => s.presetId === 'standard');
  assert.ok(std);
  assert.equal(std.wpm, 150);
  assert.equal(std.totalSeconds, 70);
  assert.equal(std.formatted, '01:10');
  assert.equal(std.deltaFromTargetSeconds, 0);
});

test('csvEscape prevents formula injection and exports valid CSV/TXT cue sheets', () => {
  assert.equal(csvEscape('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(csvEscape('+1+2'), "'+1+2");
  assert.equal(csvEscape('Hello, "World"'), '"Hello, ""World"""');

  const analysis = analyzeScript('[=ATTACK]\nOne two three four [PAUSE 2s]', {
    wpm: 120,
    targetSeconds: 60,
  });

  const csv = buildCueSheetCsv(analysis, TEST_LABELS);
  assert.ok(csv.includes("'=ATTACK"));
  assert.ok(csv.includes('Total'));

  const txt = buildCueSheetText(analysis, TEST_LABELS);
  assert.ok(txt.includes('Script Timing Cue Sheet'));
  assert.ok(txt.includes('00:00–00:04'));
  assert.ok(txt.includes('Target: 01:00'));
});

test('empty script returns clean zeroed analysis without errors', () => {
  const result = analyzeScript('   \n\n  ');
  assert.equal(result.totalWords, 0);
  assert.equal(result.totalSeconds, 0);
  assert.equal(result.totalPauseSeconds, 0);
  assert.equal(result.sections.length, 0);
  assert.equal(result.fillers.length, 0);
  assert.equal(result.longSentences.length, 0);
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(3661), '1:01:01');
});
