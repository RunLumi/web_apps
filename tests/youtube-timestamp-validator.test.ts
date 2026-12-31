import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_DURATION,
  MAX_INPUT_LENGTH,
  SAMPLE_WITH_ISSUES,
  buildChaptersCsv,
  deduplicateChapters,
  formatDuration,
  formatTimestamp,
  generateCleanOutput,
  normalizeChapters,
  parseDurationInput,
  prependIntroChapter,
  shiftChapters,
  sortChapters,
  validateDescription,
} from '../src/apps/youtube-timestamp-validator/chapters.ts';

test('worked example in DEFAULT_DESCRIPTION passes all rules with exact durations', () => {
  const res = validateDescription(DEFAULT_DESCRIPTION, DEFAULT_DURATION);
  if (!res.ok) assert.fail(res.error.code);

  const val = res.value;
  assert.equal(val.isValid, true);
  assert.equal(val.errorCount, 0);
  assert.equal(val.warningCount, 0);
  assert.equal(val.chapters.length, 5);
  assert.equal(val.totalDurationSeconds, 750);
  assert.equal(val.totalSpanSeconds, 750);

  const durations = val.chapters.map((c) => c.durationSeconds);
  assert.deepEqual(durations, [75, 170, 195, 160, 150]);
  assert.equal(
    durations.reduce((acc, d) => acc + (d ?? 0), 0),
    750,
  );
  assert.ok(val.shortestChapter !== null);
  assert.equal(val.shortestChapter.durationSeconds, 75);
  assert.equal(val.shortestChapter.title, 'Intro & lighting kit');
});

test('supports diverse timestamp formats and ignores prose and URLs', () => {
  const text = [
    'Welcome to the stream! https://example.com/watch?v=123',
    '10:30am call is not a chapter',
    '0:00 Intro',
    '00:01:25 - Topic',
    '[02:10] Demo',
    '03:45 — Q&A',
    '• 04:15 | Wrap up',
    'More links below.',
  ].join('\n');

  const res = validateDescription(text, '5:00');
  if (!res.ok) assert.fail(res.error.code);

  assert.equal(res.value.chapters.length, 5);
  assert.deepEqual(
    res.value.chapters.map((c) => c.seconds),
    [0, 85, 130, 225, 255],
  );
  assert.deepEqual(
    res.value.chapters.map((c) => c.title),
    ['Intro', 'Topic', 'Demo', 'Q&A', 'Wrap up'],
  );
  assert.equal(res.value.hasMixedHourFormat, true);
  assert.equal(res.value.isValid, true);
  assert.ok(res.value.diagnostics.some((d) => d.code === 'mixedHourFormat'));
});

test('detects missing 0:00 start, duplicate, out-of-order, short gap, missing title, mixed hours', () => {
  const res = validateDescription(SAMPLE_WITH_ISSUES, '2:05');
  if (!res.ok) assert.fail(res.error.code);

  const codes = res.value.diagnostics.map((d) => d.code);
  assert.ok(codes.includes('firstNotZero'));
  assert.ok(codes.includes('chapterTooShort'));
  assert.ok(codes.includes('duplicateTimestamp'));
  assert.ok(codes.includes('outOfOrder'));
  assert.ok(codes.includes('missingTitle'));
  assert.ok(codes.includes('mixedHourFormat'));
  assert.ok(codes.includes('lastChapterTooShort'));
  assert.equal(res.value.isValid, false);
});

test('flags fewer than 3 chapters as error', () => {
  const text = '0:00 Start\n0:30 End';
  const res = validateDescription(text);
  if (!res.ok) assert.fail(res.error.code);

  assert.equal(res.value.isValid, false);
  const tooFew = res.value.diagnostics.find((d) => d.code === 'tooFewChapters');
  assert.ok(tooFew !== undefined);
  assert.equal(tooFew.count, 2);
});

test('flags no timestamps found when only prose is given', () => {
  const res = validateDescription('Just a normal video description without times.');
  if (!res.ok) assert.fail(res.error.code);

  assert.equal(res.value.isValid, false);
  assert.equal(res.value.chapters.length, 0);
  assert.equal(res.value.diagnostics[0].code, 'noTimestampsFound');
});

test('warns on overly long chapter titles (>100 chars) and timestamps exceeding video duration', () => {
  const longTitle = 'A'.repeat(105);
  const text = `0:00 Intro\n0:30 ${longTitle}\n2:10 Ending`;
  const res = validateDescription(text, '2:00');
  if (!res.ok) assert.fail(res.error.code);

  const codes = res.value.diagnostics.map((d) => d.code);
  assert.ok(codes.includes('titleTooLong'));
  assert.ok(codes.includes('exceedsDuration'));
  assert.equal(res.value.isValid, true);
  assert.equal(res.value.errorCount, 0);
  assert.equal(res.value.warningCount, 2);
});

test('flags invalid timestamp seconds/minutes values', () => {
  const text = '0:00 Intro\n0:75 Bad seconds\n1:99:00 Bad minutes\n2:00 End';
  const res = validateDescription(text);
  if (!res.ok) assert.fail(res.error.code);

  const invalidDiags = res.value.diagnostics.filter((d) => d.code === 'invalidTimestampValue');
  assert.equal(invalidDiags.length, 2);
  assert.equal(invalidDiags[0].line, 2);
  assert.equal(invalidDiags[1].line, 3);
  assert.equal(res.value.isValid, false);
});

test('auto-fix: sort ascending preserves prose and order stability', () => {
  const raw = 'Header note\n\n1:00 Third\n0:00 First\n0:30 Second\n\nFooter note';
  const fixed = sortChapters(raw, 'plain');
  assert.equal(fixed, 'Header note\n\n0:00 First\n0:30 Second\n1:00 Third\n\nFooter note');
});

test('auto-fix: deduplicate keeps first occurrence of duplicate timestamp', () => {
  const raw = '0:00 Intro\n0:20 Keep me\n0:20 Drop me\n1:00 Outro';
  const fixed = deduplicateChapters(raw, 'plain');
  assert.equal(fixed, '0:00 Intro\n0:20 Keep me\n1:00 Outro');
});

test('auto-fix: prepend 0:00 Intro only when first chapter is not 0:00', () => {
  const raw = '0:25 Part 1\n1:00 Part 2';
  const prepended = prependIntroChapter(raw, 'Intro', 'plain');
  assert.equal(prepended, '0:00 Intro\n0:25 Part 1\n1:00 Part 2');

  const alreadyZero = '0:00 Start\n0:25 Part 1\n1:00 Part 2';
  assert.equal(prependIntroChapter(alreadyZero, 'Intro', 'plain'), alreadyZero);
});

test('auto-fix: normalize format supports plain, dash, pipe, and bracket with consistent hours', () => {
  const raw = '0:00 Intro\n01:05:10 Deep dive\n1:20:00 Q&A';
  assert.equal(
    normalizeChapters(raw, 'plain'),
    '0:00:00 Intro\n1:05:10 Deep dive\n1:20:00 Q&A',
  );
  assert.equal(
    normalizeChapters(raw, 'dash'),
    '00:00:00 - Intro\n01:05:10 - Deep dive\n01:20:00 - Q&A',
  );
  assert.equal(
    normalizeChapters(raw, 'pipe'),
    '0:00:00 | Intro\n1:05:10 | Deep dive\n1:20:00 | Q&A',
  );
  assert.equal(
    normalizeChapters(raw, 'bracket'),
    '[00:00:00] Intro\n[01:05:10] Deep dive\n[01:20:00] Q&A',
  );
});

test('auto-fix: shiftChapters respects preserveZero and clamps to 0', () => {
  const raw = '0:00 Intro\n0:20 Step 1\n1:00 Step 2';
  assert.equal(
    shiftChapters(raw, 15, true, 'plain'),
    '0:00 Intro\n0:35 Step 1\n1:15 Step 2',
  );
  assert.equal(
    shiftChapters(raw, 15, false, 'plain'),
    '0:15 Intro\n0:35 Step 1\n1:15 Step 2',
  );
  assert.equal(
    shiftChapters(raw, -30, true, 'plain'),
    '0:00 Intro\n0:00 Step 1\n0:30 Step 2',
  );
});

test('generateCleanOutput respects includeProse flag', () => {
  const chaptersOnly = generateCleanOutput(DEFAULT_DESCRIPTION, 'dash', false);
  assert.equal(
    chaptersOnly,
    [
      '00:00 - Intro & lighting kit',
      '01:15 - Key light placement',
      '04:05 - Fill light and bounce',
      '07:20 - Hair light separation',
      '10:00 - Final look comparison',
    ].join('\n'),
  );
  const full = generateCleanOutput(DEFAULT_DESCRIPTION, 'plain', true);
  assert.ok(full.includes('Learn how to set up studio lighting'));
  assert.ok(full.includes('Gear links and diagrams'));
});

test('buildChaptersCsv quotes commas and guards formula prefixes', () => {
  const text = '0:00 Intro, welcome\n0:30 =cmd|test\n1:00 Finale';
  const res = validateDescription(text, '2:00');
  if (!res.ok) assert.fail(res.error.code);

  const csv = buildChaptersCsv(res.value, {
    index: '#',
    timestamp: 'Timestamp',
    seconds: 'Seconds',
    title: 'Title',
    duration: 'Duration (s)',
    status: 'Status',
    statusValid: 'Valid',
    statusWarning: 'Warning',
    statusError: 'Error',
  });
  const rows = csv.split('\n');
  assert.equal(rows.length, 4);
  assert.equal(rows[1], '1,0:00,0,"Intro, welcome",30,Valid');
  assert.equal(rows[2], "2,0:30,30,'=cmd|test,30,Valid");
  assert.equal(rows[3], '3,1:00,60,Finale,60,Valid');
});

test('input validation rejects invalid duration and oversized input', () => {
  const badDur = parseDurationInput('12:75');
  assert.equal(badDur.ok, false);
  if (!badDur.ok) assert.equal(badDur.error.code, 'invalidDurationFormat');

  const outOfRange = parseDurationInput('100:00:00');
  assert.equal(outOfRange.ok, false);
  if (!outOfRange.ok) assert.equal(outOfRange.error.code, 'durationOutOfRange');

  const tooLong = validateDescription('a'.repeat(MAX_INPUT_LENGTH + 1));
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) assert.equal(tooLong.error.code, 'inputTooLarge');
});

test('formatTimestamp and formatDuration format hours and minutes correctly', () => {
  assert.equal(formatTimestamp(0, false, false), '0:00');
  assert.equal(formatTimestamp(75, false, true), '01:15');
  assert.equal(formatTimestamp(3665, false, false), '1:01:05');
  assert.equal(formatDuration(7), '0:07');
  assert.equal(formatDuration(750), '12:30');
});

test('a colon followed by more digits is a malformed timestamp, not a title', () => {
  const res = validateDescription(
    '0:00 Intro\n1:02:3 Demo\n2:00:345 Outro\n3:00: Wrap up\n4:00:Credits',
  );
  if (!res.ok) assert.fail(res.error.code);

  assert.deepEqual(
    res.value.chapters.map((c) => [c.seconds, c.title]),
    [
      [0, 'Intro'],
      [180, 'Wrap up'],
      [240, 'Credits'],
    ],
  );
  const invalid = res.value.diagnostics.filter((d) => d.code === 'invalidTimestampValue');
  assert.deepEqual(
    invalid.map((d) => [d.line, d.timestamp]),
    [
      [2, '1:02:3'],
      [3, '2:00:345'],
    ],
  );
  assert.equal(res.value.isValid, false);
});

test('keeps a leading dot that belongs to the chapter title', () => {
  const text = '0:00 Intro\n1:00 .NET setup\n2:00 - .env file';
  const res = validateDescription(text);
  if (!res.ok) assert.fail(res.error.code);
  assert.deepEqual(
    res.value.chapters.map((c) => c.title),
    ['Intro', '.NET setup', '.env file'],
  );
  assert.equal(normalizeChapters(text, 'plain'), '0:00 Intro\n1:00 .NET setup\n2:00 .env file');

  // a dot after another separator is removed too, with or without a space before it
  const mixed = validateDescription('0:00 -. Intro\n1:00 - . Setup');
  if (!mixed.ok) assert.fail(mixed.error.code);
  assert.deepEqual(
    mixed.value.chapters.map((c) => c.title),
    ['Intro', 'Setup'],
  );

  // a dot used as a separator is still removed
  const dotted = validateDescription('0:00. Intro\n1:00 . Setup\n2:00.Outro');
  if (!dotted.ok) assert.fail(dotted.error.code);
  assert.deepEqual(
    dotted.value.chapters.map((c) => c.title),
    ['Intro', 'Setup', 'Outro'],
  );
});

test('a chapter followed only by a timestamp past the video end runs to the end', () => {
  const durations = (last: string) => {
    const res = validateDescription(`0:00 A\n0:30 B\n${last} C\n5:00 D`, '2:00');
    if (!res.ok) assert.fail(res.error.code);
    return res.value;
  };

  const valid = durations('1:00');
  assert.equal(valid.isValid, true);
  assert.deepEqual(
    valid.chapters.map((c) => c.durationSeconds),
    [30, 30, 60, null],
  );

  const boundary = durations('1:50');
  assert.equal(boundary.chapters[2].durationSeconds, 10);
  assert.equal(boundary.isValid, true);

  const short = durations('1:51');
  assert.equal(short.chapters[2].durationSeconds, 9);
  assert.deepEqual(short.chapters[2].errorCodes, ['lastChapterTooShort']);
  assert.equal(short.isValid, false);

  const atEnd = durations('2:00');
  assert.equal(atEnd.chapters[2].durationSeconds, 0);
  assert.equal(atEnd.isValid, false);
});

test('title length counts characters, not UTF-16 code units', () => {
  const titleDiag = (title: string) => {
    const res = validateDescription(`0:00 ${title}\n0:30 B\n1:00 C`);
    if (!res.ok) assert.fail(res.error.code);
    return res.value.diagnostics.find((d) => d.code === 'titleTooLong');
  };

  assert.equal(titleDiag('🎬'.repeat(51)), undefined);
  assert.equal(titleDiag('🎬'.repeat(100)), undefined);
  assert.equal(titleDiag('🎬'.repeat(101))?.titleLength, 101);
});
