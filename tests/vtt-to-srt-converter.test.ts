import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_INPUT_BYTES,
  SAMPLE_SRT,
  SAMPLE_VTT,
  UTF8_BOM,
  convertSubtitles,
  detectFormat,
  formatTimestamp,
  parseTimestamp,
} from '../src/apps/vtt-to-srt-converter/convert.ts';

test('formatTimestamp formats HH:MM:SS with comma or dot separator', () => {
  assert.equal(formatTimestamp(0, ','), '00:00:00,000');
  assert.equal(formatTimestamp(3_723_456, ','), '01:02:03,456');
  assert.equal(formatTimestamp(3_723_456, '.'), '01:02:03.456');
  assert.equal(formatTimestamp(-500, ','), '00:00:00,000');
});

test('parseTimestamp handles full, short MM:SS, comma, dot, and rejects invalid values', () => {
  assert.deepEqual(parseTimestamp('00:01:02.345'), { ms: 62_345, isShort: false, separator: '.' });
  assert.deepEqual(parseTimestamp('00:01:02,345'), { ms: 62_345, isShort: false, separator: ',' });
  assert.deepEqual(parseTimestamp('01:02.500'), { ms: 62_500, isShort: true, separator: '.' });
  assert.equal(parseTimestamp('00:61:00.000'), null);
  assert.equal(parseTimestamp('00:00:60.000'), null);
  assert.equal(parseTimestamp('00:00:01.5'), null);
  assert.equal(parseTimestamp('invalid'), null);
});

test('detectFormat identifies WebVTT and SRT accurately', () => {
  assert.equal(detectFormat(SAMPLE_VTT), 'vtt');
  assert.equal(detectFormat(UTF8_BOM + SAMPLE_VTT), 'vtt');
  assert.equal(detectFormat(SAMPLE_SRT), 'srt');
  assert.equal(detectFormat('00:01.000 --> 00:03.000\nHello'), 'vtt');
});

test('converts default SAMPLE_VTT to exact expected SRT worked example', () => {
  const res = convertSubtitles(SAMPLE_VTT);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.stats.sourceFormat, 'vtt');
  assert.equal(res.stats.targetFormat, 'srt');
  assert.equal(res.fileExtension, 'srt');
  assert.equal(res.stats.cuesIn, 4);
  assert.equal(res.stats.cuesOut, 3);
  assert.equal(res.stats.styleBlocksStripped, 1);
  assert.equal(res.stats.noteBlocksStripped, 2);
  assert.equal(res.stats.regionBlocksStripped, 1);
  assert.equal(res.stats.headerBlocksStripped, 4);
  assert.equal(res.stats.cueSettingsStripped, 3);
  assert.equal(res.stats.inlineTagsStripped, 6);
  assert.equal(res.stats.karaokeTagsStripped, 1);
  assert.equal(res.stats.voiceTagsHandled, 4);
  assert.equal(res.stats.shortTimestampsNormalized, 8);
  assert.equal(res.stats.duplicateCuesMerged, 1);
  assert.equal(res.stats.totalCleaned, 18);
  assert.equal(res.stats.totalDurationMs, 12_000);

  assert.equal(
    res.outputNoBom,
    [
      '1',
      '00:00:00,500 --> 00:00:04,000',
      'Host: Welcome back to Signal Lab.',
      '',
      '2',
      '00:00:04,500 --> 00:00:08,000',
      'Guest: Today we test clean subtitle conversion.',
      '',
      '3',
      '00:00:08,200 --> 00:00:12,000',
      'Host: Every timestamp shifts smoothly and keeps audio synced.',
    ].join('\n'),
  );
  assert.equal(res.output, res.outputNoBom);
});

test('converts SAMPLE_SRT to WebVTT cleanly', () => {
  const res = convertSubtitles(SAMPLE_SRT);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.stats.sourceFormat, 'srt');
  assert.equal(res.stats.targetFormat, 'vtt');
  assert.equal(res.fileExtension, 'vtt');
  assert.ok(res.outputNoBom.startsWith('WEBVTT\n\n'));
  assert.equal(res.stats.cuesOut, 3);
  assert.equal(res.cues[0].startFormatted, '00:00:00.500');
  assert.equal(res.cues[0].endFormatted, '00:00:03.400');
  assert.equal(res.cues[0].text, 'Welcome back to Signal Lab.');
  assert.equal(res.stats.inlineTagsStripped, 2);
});

test('supports voice tag modes: prefix, keep, and strip', () => {
  const input = 'WEBVTT\n\n00:00:01.000 --> 00:00:04.000\n<v.loud Alice>Hello <i>world</i></v>';

  const prefixed = convertSubtitles(input, { voiceTagMode: 'prefix', stripInlineTags: true });
  if (!prefixed.ok) assert.fail(prefixed.error);
  assert.equal(prefixed.cues[0].text, 'Alice: Hello world');

  const kept = convertSubtitles(input, { voiceTagMode: 'keep', stripInlineTags: true });
  if (!kept.ok) assert.fail(kept.error);
  assert.equal(kept.cues[0].text, '<v.loud Alice>Hello world</v>');

  const stripped = convertSubtitles(input, { voiceTagMode: 'strip', stripInlineTags: true });
  if (!stripped.ok) assert.fail(stripped.error);
  assert.equal(stripped.cues[0].text, 'Hello world');
});

test('does not double-prefix speaker label if text already starts with speaker name', () => {
  const input = 'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\n<v Alice>Alice: Ready to roll.</v>';
  const res = convertSubtitles(input, { voiceTagMode: 'prefix' });
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.cues[0].text, 'Alice: Ready to roll.');
});

test('preserves cue settings when converting to VTT with stripCueSettings=false', () => {
  const input = 'WEBVTT\n\n00:00:01.000 --> 00:00:03.000 align:start line:85%\nHello';
  const res = convertSubtitles(input, { direction: 'vtt-to-srt', stripCueSettings: false });
  if (!res.ok) assert.fail(res.error);
  // SRT always strips cue settings for strict SRT compatibility
  assert.equal(res.stats.cueSettingsStripped, 1);

  const srtInput = '1\n00:00:01,000 --> 00:00:03,000 align:start line:85%\nHello';
  const vttRes = convertSubtitles(srtInput, { direction: 'srt-to-vtt', stripCueSettings: false });
  if (!vttRes.ok) assert.fail(vttRes.error);
  assert.equal(vttRes.stats.cueSettingsStripped, 0);
  assert.ok(vttRes.outputNoBom.includes('00:00:01.000 --> 00:00:03.000 align:start line:85%'));
});

test('applies positive and negative shiftMs with zero clamping and skips negative-end cues', () => {
  const input = [
    'WEBVTT',
    '',
    '00:00:00.500 --> 00:00:01.500',
    'Early cue',
    '',
    '00:00:02.000 --> 00:00:05.000',
    'Main cue',
  ].join('\n');

  const plus = convertSubtitles(input, { shiftMs: 500 });
  if (!plus.ok) assert.fail(plus.error);
  assert.equal(plus.cues[0].startMs, 1000);
  assert.equal(plus.cues[0].endMs, 2000);
  assert.equal(plus.cues[1].startMs, 2500);

  const minus = convertSubtitles(input, { shiftMs: -1000 });
  if (!minus.ok) assert.fail(minus.error);
  assert.equal(minus.stats.clampedToZero, 1);
  assert.equal(minus.cues[0].startMs, 0);
  assert.equal(minus.cues[0].endMs, 500);
  assert.equal(minus.cues[1].startMs, 1000);

  const heavyMinus = convertSubtitles(input, { shiftMs: -2000 });
  if (!heavyMinus.ok) assert.fail(heavyMinus.error);
  assert.equal(heavyMinus.cues.length, 1);
  assert.equal(heavyMinus.stats.skippedBlocks, 1);
  assert.equal(heavyMinus.cues[0].text, 'Main cue');
});

test('adds UTF-8 BOM only when includeBom is true and strips input BOM cleanly', () => {
  const resBom = convertSubtitles(UTF8_BOM + SAMPLE_SRT, { includeBom: true });
  if (!resBom.ok) assert.fail(resBom.error);
  assert.ok(resBom.output.startsWith(UTF8_BOM));
  assert.ok(!resBom.outputNoBom.startsWith(UTF8_BOM));
  assert.equal(resBom.output.slice(1), resBom.outputNoBom);
});

test('handles empty cues, duplicate merging toggle, and re-index toggle', () => {
  const input = [
    '5',
    '00:00:01,000 --> 00:00:02,000',
    '<i></i>',
    '',
    '10',
    '00:00:02,000 --> 00:00:04,000',
    'Repeat line',
    '',
    '12',
    '00:00:04,000 --> 00:00:06,000',
    'Repeat line',
  ].join('\n');

  const merged = convertSubtitles(input, {
    direction: 'vtt-to-srt',
    mergeDuplicates: true,
    reIndex: true,
  });
  if (!merged.ok) assert.fail(merged.error);
  assert.equal(merged.stats.emptyCuesDropped, 1);
  assert.equal(merged.stats.duplicateCuesMerged, 1);
  assert.equal(merged.cues.length, 1);
  assert.equal(merged.cues[0].endMs, 6000);
  assert.ok(merged.outputNoBom.startsWith('1\n'));

  const unmerged = convertSubtitles(input, {
    direction: 'vtt-to-srt',
    mergeDuplicates: false,
    reIndex: false,
  });
  if (!unmerged.ok) assert.fail(unmerged.error);
  assert.equal(unmerged.cues.length, 2);
  assert.ok(unmerged.outputNoBom.startsWith('10\n'));
  assert.ok(unmerged.outputNoBom.includes('\n\n12\n'));
});

test('caps previewCues at 25 while exporting all cues', () => {
  const blocks: string[] = [];
  for (let i = 0; i < 30; i += 1) {
    const start = formatTimestamp(i * 2000, '.');
    const end = formatTimestamp(i * 2000 + 1500, '.');
    blocks.push(`${start} --> ${end}\nLine ${i + 1}`);
  }
  const input = 'WEBVTT\n\n' + blocks.join('\n\n');
  const res = convertSubtitles(input);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.cues.length, 30);
  assert.equal(res.previewCues.length, 25);
});

test('returns typed error codes for empty, oversized, invalid shift, and invalid input', () => {
  const emptyRes = convertSubtitles('   \n\t  ');
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.error, 'empty_input');

  const bigRes = convertSubtitles('a'.repeat(MAX_INPUT_BYTES + 1));
  assert.equal(bigRes.ok, false);
  if (!bigRes.ok) assert.equal(bigRes.error, 'input_too_large');

  const badShift = convertSubtitles(SAMPLE_VTT, { shiftMs: Number.NaN });
  assert.equal(badShift.ok, false);
  if (!badShift.ok) assert.equal(badShift.error, 'invalid_shift');

  const outOfRangeShift = convertSubtitles(SAMPLE_VTT, { shiftMs: 90_000_000 });
  assert.equal(outOfRangeShift.ok, false);
  if (!outOfRangeShift.ok) assert.equal(outOfRangeShift.error, 'invalid_shift');

  const invalidContent = convertSubtitles('WEBVTT\n\nNOTE only a comment\n\nNot a timing line');
  assert.equal(invalidContent.ok, false);
  if (!invalidContent.ok) assert.equal(invalidContent.error, 'no_valid_cues');
});

test('decodes HTML entities when stripping inline tags', () => {
  const input = 'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nRock &amp; Roll &lt;Live&gt; &nbsp;&quot;2026&quot;';
  const res = convertSubtitles(input, { stripInlineTags: true });
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.cues[0].text, 'Rock & Roll <Live> "2026"');
});

test('keeps diagnostic line numbers accurate across CRLF files and interleaved NOTE blocks', () => {
  const input = 'WEBVTT\r\n\r\nSTYLE\r\n::cue { color: white; }\r\n\r\n00:00.000 --> 00:02.000\r\nOne\r\n\r\nNOTE mid-file note\r\n\r\n00:02.000 --> 00:04.000\r\nTwo';
  const res = convertSubtitles(input);
  if (!res.ok) assert.fail(res.error);
  const styleDiag = res.diagnostics.find((d) => d.kind === 'style_block_stripped');
  const noteDiag = res.diagnostics.find((d) => d.kind === 'note_block_stripped');
  assert.equal(styleDiag?.line, 3);
  assert.equal(noteDiag?.line, 9);
});
