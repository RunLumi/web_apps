import assert from 'node:assert/strict';
import test from 'node:test';
import { csvLayoutFor } from '../src/lib/i18n/format.ts';
import {
  MAX_INPUT_BYTES,
  PRESETS,
  SAMPLE_SRT,
  analyzeSubtitles,
  countDisplayedChars,
  escapeCsvField,
  parseSubtitles,
  stripSubtitleTags,
} from '../src/apps/subtitle-cps-checker/cps.ts';

test('counts a combining accent or an emoji modifier as part of one displayed character', () => {
  assert.equal(countDisplayedChars('cafe\u0301'), 4); // "café" typed as e + combining acute accent
  assert.equal(countDisplayedChars('👍🏽'), 1); // thumbs-up with a skin-tone modifier
  assert.equal(countDisplayedChars('ab 1'), 4);
  assert.equal(countDisplayedChars(''), 0);
  const cue = '1\n00:00:00,000 --> 00:00:02,000\ncafe\u0301 👍🏽\n';
  const res = analyzeSubtitles(cue, PRESETS.netflix);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.cues[0].charCount, 6); // "café" (4) + space (1) + thumbs-up (1)
});

test('default sample SRT matches worked example under Netflix preset', () => {
  const res = analyzeSubtitles(SAMPLE_SRT, PRESETS.netflix);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.format, 'srt');
  assert.equal(res.summary.totalCues, 5);
  assert.equal(res.summary.passingCues, 3);
  assert.equal(res.summary.failingCues, 2);
  assert.equal(res.summary.complianceScore, 60);
  assert.equal(res.summary.longestLine, 68);
  assert.equal(Number(res.summary.maxCps.toFixed(1)), 23.3);
  assert.equal(Number(res.summary.avgCps.toFixed(1)), 15.3);

  // Cue 2 strips <i> and </i> so it is exactly 42 chars (only too_fast, not line_too_long)
  const cue2 = res.cues[1];
  assert.equal(cue2.charCount, 42);
  assert.equal(cue2.longestLine, 42);
  assert.deepEqual(
    cue2.issues.map((i) => i.code),
    ['too_fast'],
  );

  // Cue 4 is 68 chars in 4.5s (15.1 CPS, only line_too_long)
  const cue4 = res.cues[3];
  assert.equal(cue4.charCount, 68);
  assert.deepEqual(
    cue4.issues.map((i) => i.code),
    ['line_too_long'],
  );
});

test('BBC and YouTube presets apply distinct thresholds to the same SRT', () => {
  const bbc = analyzeSubtitles(SAMPLE_SRT, PRESETS.bbc);
  if (!bbc.ok) assert.fail(bbc.error);

  // Under BBC (37 chars/line), cue 2 (42 chars) triggers BOTH too_fast and line_too_long
  const bbcCue2Issues = bbc.cues[1].issues.map((i) => i.code);
  assert.ok(bbcCue2Issues.includes('too_fast'));
  assert.ok(bbcCue2Issues.includes('line_too_long'));
  assert.equal(bbc.summary.failingCues, 2);

  // 18.5 CPS cue passes YouTube (20 CPS) and fails Netflix & BBC (17 CPS)
  const borderlineSrt = `1\n00:00:00,000 --> 00:00:02,000\nThis line has thirty-seven chars now!`;
  assert.equal(stripSubtitleTags('This line has thirty-seven chars now!').length, 37);

  const yt = analyzeSubtitles(borderlineSrt, PRESETS.youtube);
  if (!yt.ok) assert.fail(yt.error);
  assert.equal(yt.cues[0].cps, 18.5);
  assert.equal(yt.cues[0].ok, true);

  const nf = analyzeSubtitles(borderlineSrt, PRESETS.netflix);
  if (!nf.ok) assert.fail(nf.error);
  assert.deepEqual(
    nf.cues[0].issues.map((i) => i.code),
    ['too_fast'],
  );

  const bbcBorderline = analyzeSubtitles(borderlineSrt, PRESETS.bbc);
  if (!bbcBorderline.ok) assert.fail(bbcBorderline.error);
  assert.deepEqual(
    bbcBorderline.cues[0].issues.map((i) => i.code),
    ['too_fast'],
  );
});

test('parses WebVTT with BOM, CRLF, NOTE/STYLE blocks, short timestamps, and cue settings', () => {
  const vtt = [
    '\uFEFFWEBVTT - Sample Track',
    '',
    'NOTE This comment block should be ignored',
    '',
    'STYLE',
    '::cue { color: yellow; }',
    '',
    '00:01.000 --> 00:03.000 align:start position:10%',
    '<v Speaker>Hello <b>world</b> &amp; friends!</v>',
    '',
    'cue-two',
    '00:00:03.500 --> 00:00:05.500',
    'Second line here.',
  ].join('\r\n');

  const res = analyzeSubtitles(vtt, PRESETS.netflix);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.format, 'vtt');
  assert.equal(res.warnings.length, 0);
  assert.equal(res.cues.length, 2);
  assert.equal(res.cues[0].startMs, 1000);
  assert.equal(res.cues[0].endMs, 3000);
  assert.equal(res.cues[0].cleanLines[0], 'Hello world & friends!');
  assert.equal(res.cues[0].charCount, 22);
  assert.equal(res.cues[0].cps, 11);
  assert.equal(res.cues[0].gapNextMs, 500);
});

test('strips HTML tags, font tags, and ASS override tags before counting displayed chars', () => {
  const srt = [
    '1',
    '00:00:00,000 --> 00:00:02,000',
    '{\\an8}<font color="#ffd166"><i>Go!</i></font>',
  ].join('\n');

  const res = analyzeSubtitles(srt, PRESETS.netflix);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.cues[0].cleanLines[0], 'Go!');
  assert.equal(res.cues[0].charCount, 3);
  assert.equal(res.cues[0].cps, 1.5);
});

test('flags line_too_long, too_many_lines, too_short, too_long, gap_too_small, and overlap', () => {
  const srt = [
    // Cue 1: 11 chars / 0.5s = 22 CPS (too_fast) + too_short (500ms < 833ms) + too_many_lines (3 > 2) + gap_too_small (50ms < 83ms)
    '1',
    '00:00:01,000 --> 00:00:01,500',
    'One',
    'Two',
    'Three',
    '',
    // Cue 2: too_long (8000ms > 7000ms) + overlap with cue 3 (-200ms) + line_too_long (45 chars > 42)
    '2',
    '00:00:01,550 --> 00:00:09,550',
    'This single subtitle line is forty-five char.',
    '',
    // Cue 3: starts before cue 2 ends
    '3',
    '00:00:09,350 --> 00:00:11,350',
    'Overlapping cue.',
  ].join('\n');

  const res = analyzeSubtitles(srt, PRESETS.netflix);
  if (!res.ok) assert.fail(res.error);

  assert.deepEqual(
    res.cues[0].issues.map((i) => i.code).sort(),
    ['gap_too_small', 'too_fast', 'too_many_lines', 'too_short'],
  );
  assert.deepEqual(
    res.cues[1].issues.map((i) => i.code).sort(),
    ['line_too_long', 'overlap', 'too_long'],
  );
  assert.equal(res.cues[1].gapNextMs, -200);
  assert.equal(res.cues[2].ok, true);
  assert.equal(res.summary.issueCounts.overlap, 1);
  assert.equal(res.summary.issueCounts.gap_too_small, 1);
  assert.equal(res.summary.issueCounts.line_too_long, 1);
  assert.equal(res.summary.issueCounts.too_many_lines, 1);
  assert.equal(res.summary.issueCounts.too_short, 1);
  assert.equal(res.summary.issueCounts.too_long, 1);
  assert.equal(res.summary.issueCounts.too_fast, 1);
});

test('handles Unicode code points and HTML entities accurately', () => {
  const srt = ['1', '00:00:00,000 --> 00:00:01,000', 'A 😀 B &amp; C'].join('\n');
  const res = analyzeSubtitles(srt, PRESETS.netflix);
  if (!res.ok) assert.fail(res.error);

  // "A 😀 B & C" -> 9 Unicode code points (not 10 UTF-16 code units, not 13 with &amp;)
  assert.equal(res.cues[0].cleanLines[0], 'A 😀 B & C');
  assert.equal(res.cues[0].charCount, 9);
});

test('records warnings for malformed blocks while preserving valid cues', () => {
  const srt = [
    '1',
    'not a timestamp',
    '',
    '2',
    '00:00:05,000 --> 00:00:03,000',
    'Reversed range.',
    '',
    '3',
    '00:00:06,000 --> 00:00:08,000',
    'Valid line.',
  ].join('\n');

  const parsed = parseSubtitles(srt);
  assert.equal(parsed.cues.length, 1);
  assert.equal(parsed.warnings.length, 2);
  assert.deepEqual(
    parsed.warnings.map((w) => w.code),
    ['missing_timing', 'invalid_range'],
  );
});

test('exports RFC-4180 compliant CSV with CRLF and quoted special characters', () => {
  assert.equal(escapeCsvField('Hello, "world"'), '"Hello, ""world"""');

  const srt = [
    '1',
    '00:00:00,000 --> 00:00:02,000',
    'He said, "Hello!"',
  ].join('\n');

  const res = analyzeSubtitles(srt, PRESETS.netflix);
  if (!res.ok) assert.fail(res.error);

  const lines = res.csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('Cue,Start,End,Duration (ms),Lines,Chars,Longest Line,CPS,Gap Next (ms),Status,Issues,Text'));
  assert.ok(lines[1].endsWith('"He said, ""Hello!"""'));
});

test('returns clear errors for empty, oversized, malformed, and invalid-threshold inputs', () => {
  const emptyRes = analyzeSubtitles('   \n  ', PRESETS.netflix);
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.error, 'empty_input');

  const huge = 'a'.repeat(MAX_INPUT_BYTES + 1);
  const largeRes = analyzeSubtitles(huge, PRESETS.netflix);
  assert.equal(largeRes.ok, false);
  if (!largeRes.ok) assert.equal(largeRes.error, 'input_too_large');

  const noCuesRes = analyzeSubtitles('just plain text without timestamps', PRESETS.netflix);
  assert.equal(noCuesRes.ok, false);
  if (!noCuesRes.ok) assert.equal(noCuesRes.error, 'no_valid_cues');

  const badOrder = analyzeSubtitles(SAMPLE_SRT, {
    ...PRESETS.netflix,
    minDurationMs: 5000,
    maxDurationMs: 2000,
  });
  assert.equal(badOrder.ok, false);
  if (!badOrder.ok) assert.equal(badOrder.error, 'invalid_duration_order');

  const badCps = analyzeSubtitles(SAMPLE_SRT, {
    ...PRESETS.netflix,
    maxCps: 0,
  });
  assert.equal(badCps.ok, false);
  if (!badCps.ok) assert.equal(badCps.error, 'invalid_max_cps');
});

test('counts a literal "<" as text while still stripping markup and WebVTT timestamps', () => {
  assert.equal(stripSubtitleTags('I <3 you ->'), 'I <3 you ->');
  assert.equal(stripSubtitleTags('2 < 5 > 1'), '2 < 5 > 1');
  assert.equal(stripSubtitleTags('<c.loud>Hi</c> <00:00:01.500><i>there</i>'), 'Hi there');
});

test('CSV uses semicolons and decimal commas for locales such as German', () => {
  const srt = ['1', '00:00:00,000 --> 00:00:02,000', 'Yes; no, maybe'].join('\n');
  const res = analyzeSubtitles(srt, PRESETS.netflix, csvLayoutFor('de'));
  if (!res.ok) assert.fail(res.error);
  const [header, row] = res.csv.split('\r\n');
  assert.ok(header.startsWith('Cue;Start;End;Duration (ms);'));
  assert.equal(row, '1;00:00:00,000;00:00:02,000;2000;1;14;14;7,0;;PASS;;"Yes; no, maybe"');

  const english = analyzeSubtitles(srt, PRESETS.netflix, csvLayoutFor('en'));
  if (!english.ok) assert.fail(english.error);
  assert.ok(english.csv.includes(',7.0,'));
});

test('a blank line that holds only spaces or tabs still separates two cues', () => {
  const srt = '1\n00:00:01,000 --> 00:00:03,000\nHello\n \t\n2\n00:00:04,000 --> 00:00:06,000\nBye\n';
  const { cues, warnings } = parseSubtitles(srt);
  assert.deepEqual(
    cues.map((cue) => cue.cleanLines),
    [['Hello'], ['Bye']],
  );
  assert.deepEqual(warnings, []);
  // A space-only line inside one cue is not followed by a timing line, so the cue stays whole.
  const one = parseSubtitles('1\n00:00:01,000 --> 00:00:03,000\nTop\n \nBottom\n');
  assert.deepEqual(one.cues[0].cleanLines, ['Top', 'Bottom']);
  assert.deepEqual(one.warnings, []);
});

test('gap and overlap follow start times, not the order of cues in the file', () => {
  const srt = '1\n00:00:10,000 --> 00:00:12,000\nLater\n\n2\n00:00:01,000 --> 00:00:03,000\nEarlier\n';
  const res = analyzeSubtitles(srt, PRESETS.netflix);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.summary.issueCounts.overlap, 0);
  assert.equal(res.cues[1].gapNextMs, 7000); // earlier cue to the later one
  assert.equal(res.cues[0].gapNextMs, null); // last on the timeline
  assert.deepEqual(
    res.cues.map((cue) => cue.index),
    [1, 2],
  ); // table keeps file order

  const overlapping = srt.replace('00:00:03,000', '00:00:11,000');
  const bad = analyzeSubtitles(overlapping, PRESETS.netflix);
  if (!bad.ok) assert.fail(bad.error);
  assert.equal(bad.cues[1].gapNextMs, -1000);
  assert.deepEqual(
    bad.cues[1].issues.map((i) => i.code),
    ['too_long', 'overlap'],
  );
});

test('invisible WebVTT direction marks &lrm; and &rlm; are not counted', () => {
  assert.equal(stripSubtitleTags('&lrm;Hi&rlm;'), 'Hi');
  assert.equal(stripSubtitleTags('&amp;lrm;'), '&lrm;'); // an escaped ampersand stays literal text
  const res = analyzeSubtitles('WEBVTT\n\n00:01.000 --> 00:02.000\n&rlm;\n', PRESETS.netflix);
  assert.equal(res.ok, false); // only a direction mark: no visible text
});

test('a long run of blank lines with no cue after it is split in linear time', () => {
  // The old single regex backtracked quadratically here (about 4 s for 20,000 lines).
  const blankLines = '  \n'.repeat(60000);
  const started = performance.now();
  const { cues } = parseSubtitles(`Intro\n${blankLines}no cue here\n`);
  const elapsed = performance.now() - started;
  assert.equal(cues.length, 0);
  assert.ok(elapsed < 1500, `parsed in ${Math.round(elapsed)} ms`);
});
