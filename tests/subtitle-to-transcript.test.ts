import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_OPTIONS,
  MAX_INPUT_BYTES,
  SAMPLE_SRT,
  buildTranscript,
  detectFormat,
  formatMarkerTimestamp,
  parseSubtitles,
  type ParseWarning,
  type TranscriptOptions,
} from '../src/apps/subtitle-to-transcript/transcript.ts';

function makeOptions(overrides: Partial<TranscriptOptions> = {}): TranscriptOptions {
  return { ...DEFAULT_OPTIONS, ...overrides };
}

describe('subtitle-to-transcript core logic', () => {
  it('cleans the built-in SAMPLE_SRT with default options (worked example)', () => {
    const res = buildTranscript(SAMPLE_SRT, DEFAULT_OPTIONS);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.format, 'srt');
    assert.equal(res.summary.detectedFormat, 'srt');
    assert.equal(res.summary.cuesParsed, 7);
    assert.equal(res.summary.cuesKept, 4);
    assert.equal(res.summary.cuesRemoved, 3);
    assert.equal(res.summary.duplicateLinesRemoved, 3);
    assert.equal(res.summary.paragraphCount, 2);
    assert.equal(res.summary.wordCount, 27);
    assert.equal(res.summary.readingTimeSeconds, 8);
    assert.equal(res.summary.readingTimeMinutes, 1);

    assert.equal(
      res.output,
      [
        'HOST: Welcome back to the audio lab. Today we are testing clean captions.',
        'GUEST: Removing timestamps makes every episode easier to read and search. Thanks for listening!',
      ].join('\n\n'),
    );
  });

  it('supports timestamps, markdown output, line output, and stripping speakers on SAMPLE_SRT', () => {
    const withTs = buildTranscript(SAMPLE_SRT, makeOptions({ includeTimestamps: true }));
    if (!withTs.ok) assert.fail(withTs.error);
    assert.equal(
      withTs.output,
      [
        '[00:01] HOST: Welcome back to the audio lab. Today we are testing clean captions.',
        '[00:11] GUEST: Removing timestamps makes every episode easier to read and search. Thanks for listening!',
      ].join('\n\n'),
    );

    const md = buildTranscript(
      SAMPLE_SRT,
      makeOptions({ outputMode: 'markdown', includeTimestamps: true }),
    );
    if (!md.ok) assert.fail(md.error);
    assert.equal(
      md.output,
      [
        '**[00:01]** **HOST:** Welcome back to the audio lab. Today we are testing clean captions.',
        '**[00:11]** **GUEST:** Removing timestamps makes every episode easier to read and search. Thanks for listening!',
      ].join('\n\n'),
    );

    const lines = buildTranscript(SAMPLE_SRT, makeOptions({ outputMode: 'lines' }));
    if (!lines.ok) assert.fail(lines.error);
    assert.equal(
      lines.output,
      [
        'HOST: Welcome back to the audio lab.',
        'Today we are testing clean captions.',
        'GUEST: Removing timestamps makes every episode',
        'easier to read and search.',
        'Thanks for listening!',
      ].join('\n'),
    );

    const noSpeakers = buildTranscript(SAMPLE_SRT, makeOptions({ keepSpeakers: false }));
    if (!noSpeakers.ok) assert.fail(noSpeakers.error);
    assert.equal(noSpeakers.summary.wordCount, 25);
    assert.equal(
      noSpeakers.output,
      [
        'Welcome back to the audio lab. Today we are testing clean captions.',
        'Removing timestamps makes every episode easier to read and search. Thanks for listening!',
      ].join('\n\n'),
    );
  });

  it('parses WebVTT including STYLE, NOTE, REGION headers, voice tags, and cue settings', () => {
    const vtt = `WEBVTT - Demo track

NOTE This is a comment block
that spans two lines.

STYLE
::cue { color: white; }

REGION
id:top
width:40%

00:00:01.000 --> 00:00:03.500 align:start position:10%
<v Alice>Welcome <c.yellow>aboard</c> everyone.</v>

00:00:03.600 --> 00:00:06.000
<v Alice>Welcome aboard everyone.</v>
<00:00:04.200><c>Let us</c> <00:00:04.800><c>begin.</c>`;

    assert.equal(detectFormat(vtt), 'vtt');
    const res = buildTranscript(vtt, DEFAULT_OPTIONS);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.format, 'vtt');
    assert.equal(res.summary.cuesParsed, 2);
    assert.equal(res.output, 'Alice: Welcome aboard everyone. Let us begin.');
    assert.deepEqual(res.warnings, [] as ParseWarning[]);
  });

  it('parses YouTube SBV subtitles with auto-format detection', () => {
    const sbv = `0:00:00.500,0:00:02.200
Hello world!

0:00:02.500,0:00:05.000
[music]
This is a YouTube SBV file.`;

    assert.equal(detectFormat(sbv), 'sbv');
    const res = buildTranscript(sbv, DEFAULT_OPTIONS);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.format, 'sbv');
    assert.equal(res.summary.cuesParsed, 2);
    assert.equal(res.output, 'Hello world! This is a YouTube SBV file.');
  });

  it('parses ASS/SSA [Events] Dialogue lines with custom Format order, commas, overrides, and speakers', () => {
    const ass = `[Script Info]
Title: Episode 1
ScriptType: v4.00+

[V4+ Styles]
Format: Name, Fontname, Fontsize
Style: Default,Arial,20

[Events]
Format: Layer, Start, End, Name, Text
Dialogue: 0,0:00:01.00,0:00:03.50,Elena,{\\an8\\i1}Hello, world!{\\i0}\\NSecond line here.
Dialogue: 0,0:00:04.00,0:00:06.00,,{\\pos(100,200)}[laughter]
Dialogue: 0,0:00:06.20,0:00:08.50,Sam,Wait, hold on!`;

    assert.equal(detectFormat(ass), 'ass');
    const res = buildTranscript(ass, DEFAULT_OPTIONS);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.format, 'ass');
    assert.equal(res.summary.cuesParsed, 3);
    assert.equal(res.summary.cuesKept, 2);
    assert.equal(
      res.output,
      'Elena: Hello, world! Second line here.\n\nSam: Wait, hold on!',
    );
  });

  it('deduplicates cumulative and word-overlapping YouTube auto-captions', () => {
    const srt = `1
00:00:00,000 --> 00:00:02,000
we are building a fast

2
00:00:01,900 --> 00:00:04,000
building a fast browser tool

3
00:00:04,000 --> 00:00:06,000
building a fast browser tool for everyone`;

    const res = buildTranscript(srt, DEFAULT_OPTIONS);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.output, 'we are building a fast browser tool for everyone');
    assert.ok(res.summary.duplicateLinesRemoved >= 2);
  });

  it('respects keeping tags, keeping sound cues, disabling dedupe, and sentence-end breaks', () => {
    const raw = `1
00:00:00,000 --> 00:00:02,000
<i>First sentence.</i>

2
00:00:02,100 --> 00:00:04,000
[music] Second sentence.`;

    const keepAll = buildTranscript(
      raw,
      makeOptions({ stripTags: false, removeSoundCues: false, deduplicateRolling: false }),
    );
    if (!keepAll.ok) assert.fail(keepAll.error);
    assert.equal(keepAll.output, '<i>First sentence.</i> [music] Second sentence.');

    const sentenceSplit = buildTranscript(raw, makeOptions({ breakOnSentenceEnd: true }));
    if (!sentenceSplit.ok) assert.fail(sentenceSplit.error);
    assert.equal(sentenceSplit.output, 'First sentence.\n\nSecond sentence.');
  });

  it('handles UTF-8 Vietnamese text, BOM, CRLF, and long hour timestamps cleanly', () => {
    const vn = `\uFEFF1\r\n01:02:03,000 --> 01:02:06,000\r\nNGƯỜI DẪN: Xin chào các bạn!\r\n\r\n2\r\n01:02:06,500 --> 01:02:09,000\r\nHôm nay trời rất đẹp.\r\n`;
    const res = buildTranscript(vn, makeOptions({ includeTimestamps: true }));
    if (!res.ok) assert.fail(res.error);
    assert.equal(formatMarkerTimestamp(3723000), '01:02:03');
    assert.equal(res.output, '[01:02:03] NGƯỜI DẪN: Xin chào các bạn! Hôm nay trời rất đẹp.');
    assert.equal(res.summary.wordCount, 11);
  });

  it('collects warnings for malformed SRT blocks while keeping valid cues', () => {
    const mixed = `bad block without timing

1
00:00:xx,000 --> 00:00:02,000
Malformed

2
00:00:05,000 --> 00:00:03,000
Reversed range

3
00:00:01,000 --> 00:00:02,500
   

4
00:00:03,000 --> 00:00:05,000
Valid line.`;

    const parsed = parseSubtitles(mixed);
    assert.equal(parsed.cues.length, 1);
    assert.deepEqual(
      parsed.warnings.map((w) => w.code),
      ['missing_timing', 'malformed_timestamp', 'invalid_range', 'empty_cue'],
    );
  });

  it('returns clear error codes for empty input, oversized input, invalid pause, and no valid cues', () => {
    const emptyRes = buildTranscript('   \n\t  ', DEFAULT_OPTIONS);
    assert.equal(emptyRes.ok, false);
    if (!emptyRes.ok) assert.equal(emptyRes.error, 'empty_input');

    const noCuesRes = buildTranscript('just some plain text without timestamps', DEFAULT_OPTIONS);
    assert.equal(noCuesRes.ok, false);
    if (!noCuesRes.ok) assert.equal(noCuesRes.error, 'no_valid_cues');

    const badPauseLow = buildTranscript(SAMPLE_SRT, makeOptions({ pauseThresholdSec: -1 }));
    assert.equal(badPauseLow.ok, false);
    if (!badPauseLow.ok) assert.equal(badPauseLow.error, 'invalid_pause_threshold');

    const badPauseHigh = buildTranscript(SAMPLE_SRT, makeOptions({ pauseThresholdSec: 100 }));
    assert.equal(badPauseHigh.ok, false);
    if (!badPauseHigh.ok) assert.equal(badPauseHigh.error, 'invalid_pause_threshold');

    const badPauseNan = buildTranscript(SAMPLE_SRT, makeOptions({ pauseThresholdSec: Number.NaN }));
    assert.equal(badPauseNan.ok, false);
    if (!badPauseNan.ok) assert.equal(badPauseNan.error, 'invalid_pause_threshold');

    const oversized = 'a'.repeat(MAX_INPUT_BYTES + 1);
    const bigRes = buildTranscript(oversized, DEFAULT_OPTIONS);
    assert.equal(bigRes.ok, false);
    if (!bigRes.ok) assert.equal(bigRes.error, 'input_too_large');
  });

  it('keeps cues that become empty when removeSoundCues is false', () => {
    const soundOnly = `1
00:00:00,000 --> 00:00:02,000
[Music]`;

    const removed = buildTranscript(soundOnly, makeOptions({ removeSoundCues: true }));
    if (!removed.ok) assert.fail(removed.error);
    assert.equal(removed.output, '');
    assert.equal(removed.summary.cuesKept, 0);
    assert.equal(removed.summary.wordCount, 0);
    assert.equal(removed.summary.readingTimeSeconds, 0);
    assert.equal(removed.summary.readingTimeMinutes, 0);

    const kept = buildTranscript(soundOnly, makeOptions({ removeSoundCues: false }));
    if (!kept.ok) assert.fail(kept.error);
    assert.equal(kept.output, '[Music]');
    assert.equal(kept.summary.cuesKept, 1);
    assert.equal(kept.summary.wordCount, 1);
  });
});
