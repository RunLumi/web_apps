import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_INPUT_BYTES,
  MAX_SHIFT_MS,
  MIN_SHIFT_MS,
  SAMPLE_SRT,
  convertSrt,
  formatShortClock,
  formatTimestamp,
  getFormatMeta,
  parseTimestampMs,
  validateVttLinePos,
} from '../src/apps/srt-to-vtt-converter/subtitleConvert.ts';

test('parseTimestampMs handles comma, dot, short MM:SS, and 1-2 digit millis', () => {
  assert.equal(parseTimestampMs('00:00:05,250'), 5250);
  assert.equal(parseTimestampMs('00:00:05.250'), 5250);
  assert.equal(parseTimestampMs('01:02:03,004'), 3_723_004);
  assert.equal(parseTimestampMs('00:01,5'), 1500);
  assert.equal(parseTimestampMs('02:30.05'), 150_050);
  assert.equal(parseTimestampMs('25:61:00,000'), null);
  assert.equal(parseTimestampMs('not-a-time'), null);
});

test('formatTimestamp and formatShortClock format durations cleanly', () => {
  assert.equal(formatTimestamp(3_723_004, '.'), '01:02:03.004');
  assert.equal(formatTimestamp(3_723_004, ','), '01:02:03,004');
  assert.equal(formatTimestamp(-500, '.'), '00:00:00.000');
  assert.equal(formatShortClock(5250, false), '00:00:05');
  assert.equal(formatShortClock(5250, true), '00:00:05.250');
});

test('worked example SAMPLE_SRT matches documented QA metrics and merge behavior', () => {
  const result = convertSrt(SAMPLE_SRT);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.hadBom, false);
  assert.equal(result.metrics.inputCues, 6);
  assert.equal(result.metrics.totalCues, 6);
  assert.equal(result.metrics.totalDurationMs, 24000);
  assert.equal(result.metrics.words, 65);
  assert.equal(result.metrics.chars, 424);
  assert.equal(result.metrics.avgCps, 19.0);
  assert.equal(result.metrics.fastCueCount, 1);
  assert.equal(result.metrics.overlapCount, 1);
  assert.equal(result.metrics.malformedCount, 0);
  assert.equal(result.metrics.tagsStrippedCount, 7);

  const overlapWarn = result.warnings.find((w) => w.kind === 'overlap');
  assert.ok(overlapWarn);
  assert.equal(overlapWarn.line, 11);
  assert.equal(overlapWarn.detail, '00:00:08,800 < 00:00:09,000');

  const fastWarn = result.warnings.find((w) => w.kind === 'fast_reading');
  assert.ok(fastWarn);
  assert.equal(fastWarn.line, 11);
  assert.equal(fastWarn.detail, '45.0 CPS');
  assert.equal(result.cues[2].chars, 81);
  assert.equal(result.cues[2].durationMs, 1800);
  assert.equal(result.cues[2].cps, 45.0);

  // Merge adjacent duplicates combines cues 4 and 5
  const merged = convertSrt(SAMPLE_SRT, { mergeAdjacentDuplicates: true });
  assert.equal(merged.ok, true);
  if (!merged.ok) return;
  assert.equal(merged.metrics.totalCues, 5);
  assert.equal(merged.metrics.mergedCount, 1);
  assert.equal(merged.cues[3].startMs, 11000);
  assert.equal(merged.cues[3].endMs, 19200);
});

test('tolerant parser handles UTF-8 BOM, CRLF/CR, missing blank lines, and dot millis', () => {
  const messy =
    '\uFEFF1\r\n00:00:01.000 --> 00:00:02,500\r\nFirst line\rSecond line\n2\n00:00:03,000 --> 00:00:04.200\nNext cue without blank line\n00:00:04,500 --> 00:00:06,000\nNo index cue';
  const result = convertSrt(messy);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.hadBom, true);
  assert.equal(result.cues.length, 3);
  assert.equal(result.cues[0].text, 'First line\nSecond line');
  assert.equal(result.cues[1].text, 'Next cue without blank line');
  assert.equal(result.cues[2].text, 'No index cue');
  assert.equal(result.cues[2].startMs, 4500);
  assert.equal(result.cues[2].endMs, 6000);
});

test('parser records line-numbered warnings for malformed blocks, invalid timestamps, and reversed ranges', () => {
  const broken = [
    'Stray orphan line',
    '',
    '1',
    '00:00:01,000 --> 00:00:03,000',
    'Valid cue one',
    '',
    '2',
    '99:99:99,000 --> 00:00:05,000',
    'Bad timestamp cue',
    '',
    '3',
    '00:00:08,000 --> 00:00:06,000',
    'Reversed cue',
  ].join('\n');

  const result = convertSrt(broken);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.cues.length, 1);
  assert.equal(result.metrics.malformedCount, 3);
  assert.deepEqual(
    result.warnings.map((w) => ({ line: w.line, kind: w.kind })),
    [
      { line: 1, kind: 'malformed_block' },
      { line: 8, kind: 'invalid_timestamp' },
      { line: 12, kind: 'invalid_range' },
    ],
  );
});

test('WebVTT export supports header NOTE, optional cue IDs, alignment, and line position', () => {
  const sample = '10\n00:00:01,000 --> 00:00:03,000\nHello world';
  const result = convertSrt(sample, {
    renumber: false,
    vttIncludeCueIds: true,
    vttNoteHeader: 'Translator note --> check tone',
    vttAlign: 'start',
    vttLinePos: '85%',
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const expected = [
    'WEBVTT',
    '',
    'NOTE',
    'Translator note -> check tone',
    '',
    '10',
    '00:00:01.000 --> 00:00:03.000 align:start line:85%',
    'Hello world',
  ].join('\n');
  assert.equal(result.outputs.vtt, expected);

  const withoutIds = convertSrt(sample, { vttIncludeCueIds: false });
  assert.equal(withoutIds.ok, true);
  if (!withoutIds.ok) return;
  assert.equal(
    withoutIds.outputs.vtt,
    'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nHello world',
  );
});

test('Plain TXT and Timestamped TXT formats obey paragraph, speaker break, and bracket options', () => {
  const dialogue = [
    '1',
    '00:00:01,000 --> 00:00:03,000',
    'Alice: Good morning',
    '',
    '2',
    '00:00:03,500 --> 00:00:05,000',
    'everyone.',
    '',
    '3',
    '00:00:05,500 --> 00:00:08,250',
    'Bob: Ready to start?',
  ].join('\n');

  const withBreaks = convertSrt(dialogue, {
    plainMode: 'paragraphs',
    plainSpeakerBreaks: true,
    tsBracketStyle: 'square',
    tsShowMillis: false,
  });
  assert.equal(withBreaks.ok, true);
  if (!withBreaks.ok) return;

  assert.equal(
    withBreaks.outputs.plain,
    'Alice: Good morning everyone.\n\nBob: Ready to start?',
  );
  assert.equal(
    withBreaks.outputs.timestamped,
    '[00:00:01] Alice: Good morning\n[00:00:03] everyone.\n[00:00:05] Bob: Ready to start?',
  );

  const linesAndParen = convertSrt(dialogue, {
    plainMode: 'lines',
    tsBracketStyle: 'paren',
    tsShowMillis: true,
  });
  assert.equal(linesAndParen.ok, true);
  if (!linesAndParen.ok) return;

  assert.equal(
    linesAndParen.outputs.plain,
    'Alice: Good morning\neveryone.\nBob: Ready to start?',
  );
  assert.equal(
    linesAndParen.outputs.timestamped.split('\n')[2],
    '(00:00:05.500) Bob: Ready to start?',
  );

  const dashAndBare = convertSrt(dialogue, { tsBracketStyle: 'dash' });
  assert.equal(dashAndBare.ok, true);
  if (!dashAndBare.ok) return;
  assert.equal(dashAndBare.outputs.timestamped.split('\n')[0], '00:00:01 - Alice: Good morning');

  const bare = convertSrt(dialogue, { tsBracketStyle: 'bare' });
  assert.equal(bare.ok, true);
  if (!bare.ok) return;
  assert.equal(bare.outputs.timestamped.split('\n')[0], '00:00:01 Alice: Good morning');
});

test('CSV export uses RFC 4180 escaping and neutralizes formula injection', () => {
  const tricky = [
    '1',
    '00:00:00,000 --> 00:00:02,000',
    '=SUM(A1:A2), "quoted"',
    '',
    '2',
    '00:00:02,000 --> 00:00:04,000',
    '+dangerous formula',
  ].join('\n');

  const result = convertSrt(tricky);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const rows = result.outputs.csv.split('\n');
  assert.equal(rows[0], 'Index,Start,End,Duration_s,Chars,CPS,Text');
  assert.equal(rows[1], '1,"00:00:00,000","00:00:02,000",2.000,21,10.5,"\'=SUM(A1:A2), ""quoted"""');
  assert.equal(rows[2], '2,"00:00:02,000","00:00:04,000",2.000,18,9.0,\'+dangerous formula');
});

test('JSON export produces structured cue array with exact fields', () => {
  const sample = '1\n00:00:01,000 --> 00:00:03,000\nHello world';
  const result = convertSrt(sample);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const parsed = JSON.parse(result.outputs.json) as Record<string, unknown>[];
  assert.deepEqual(parsed, [
    {
      index: 1,
      startMs: 1000,
      endMs: 3000,
      durationMs: 2000,
      text: 'Hello world',
      cps: 5.5,
    },
  ]);
});

test('transform options handle tag preservation, multiline collapse, negative shift clamping, and empty drops', () => {
  const input = [
    '1',
    '00:00:00,500 --> 00:00:02,500',
    '{\\an8}<i>Line one</i>',
    'Line two',
    '',
    '2',
    '00:00:03,000 --> 00:00:04,000',
    '<i></i>',
  ].join('\n');

  const cleaned = convertSrt(input, {
    stripTags: true,
    collapseMultiline: true,
    dropEmpty: true,
    shiftMs: -1000,
  });
  assert.equal(cleaned.ok, true);
  if (!cleaned.ok) return;

  assert.equal(cleaned.cues.length, 1);
  assert.equal(cleaned.cues[0].text, 'Line one Line two');
  assert.equal(cleaned.cues[0].startMs, 0);
  assert.equal(cleaned.cues[0].endMs, 1500);
  assert.equal(cleaned.metrics.clampedCount, 1);
  assert.equal(cleaned.metrics.emptyDroppedCount, 1);

  const raw = convertSrt(input, {
    stripTags: false,
    collapseMultiline: false,
    dropEmpty: false,
  });
  assert.equal(raw.ok, true);
  if (!raw.ok) return;

  assert.equal(raw.cues.length, 2);
  assert.equal(raw.cues[0].text, '{\\an8}<i>Line one</i>\nLine two');
  assert.equal(raw.metrics.tagsStrippedCount, 0);
});

test('error and validation paths return accurate error codes', () => {
  assert.deepEqual(
    (() => {
      const r = convertSrt('   \n\t  ');
      return r.ok ? null : r.error;
    })(),
    'empty_input',
  );

  const oversized = 'a'.repeat(MAX_INPUT_BYTES + 1);
  const bigRes = convertSrt(oversized);
  assert.equal(bigRes.ok, false);
  if (!bigRes.ok) assert.equal(bigRes.error, 'input_too_large');

  const badShiftHi = convertSrt(SAMPLE_SRT, { shiftMs: MAX_SHIFT_MS + 1 });
  assert.equal(badShiftHi.ok, false);
  if (!badShiftHi.ok) assert.equal(badShiftHi.error, 'invalid_shift');

  const badShiftLo = convertSrt(SAMPLE_SRT, { shiftMs: MIN_SHIFT_MS - 1 });
  assert.equal(badShiftLo.ok, false);
  if (!badShiftLo.ok) assert.equal(badShiftLo.error, 'invalid_shift');

  const badShiftNan = convertSrt(SAMPLE_SRT, { shiftMs: Number.NaN });
  assert.equal(badShiftNan.ok, false);
  if (!badShiftNan.ok) assert.equal(badShiftNan.error, 'invalid_shift');

  const badLine = convertSrt(SAMPLE_SRT, { vttLinePos: '150%' });
  assert.equal(badLine.ok, false);
  if (!badLine.ok) assert.equal(badLine.error, 'invalid_vtt_line');

  assert.equal(validateVttLinePos(''), null);
  assert.equal(validateVttLinePos('85'), '85%');
  assert.equal(validateVttLinePos('85.5%'), '85.5%');
  assert.equal(validateVttLinePos('-1%'), 'invalid');
  assert.equal(validateVttLinePos('top'), 'invalid');

  const noCues = convertSrt('just random text with no timestamps');
  assert.equal(noCues.ok, false);
  if (!noCues.ok) {
    assert.equal(noCues.error, 'no_valid_cues');
    assert.equal(noCues.warnings.length, 1);
  }
});

test('getFormatMeta returns expected extensions and MIME types', () => {
  assert.deepEqual(getFormatMeta('vtt'), { ext: 'vtt', mime: 'text/vtt' });
  assert.deepEqual(getFormatMeta('plain'), { ext: 'txt', mime: 'text/plain' });
  assert.deepEqual(getFormatMeta('timestamped'), { ext: 'txt', mime: 'text/plain' });
  assert.deepEqual(getFormatMeta('csv'), { ext: 'csv', mime: 'text/csv' });
  assert.deepEqual(getFormatMeta('json'), { ext: 'json', mime: 'application/json' });
});
