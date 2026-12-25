import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import {
  DEFAULT_SECONDARY_COLOR,
  MAX_INPUT_BYTES,
  MergeError,
  SAMPLE_PRIMARY_SRT,
  SAMPLE_SECONDARY_SRT,
  applyOffset,
  decodeSubtitleBytes,
  formatTimestamp,
  mergeSubtitles,
  parseSrt,
} from '../src/apps/dual-subtitle-merger/merge.ts';

test('parseSrt strips UTF-8 BOM, handles CRLF, multi-line cues, dot/comma ms, and normalizes indices', () => {
  const input =
    '\uFEFF99\r\n' +
    '00:00:05.500 --> 00:00:08.000\r\n' +
    'Second chronologically\r\n' +
    'line two\r\n' +
    '\r\n' +
    '00:00:01,25 --> 00:00:03,100\r\n' +
    'First without index\r\n';

  const result = parseSrt(input);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.cues.length, 2);

  assert.deepEqual(result.cues[0], {
    index: 1,
    startMs: 1250,
    endMs: 3100,
    text: 'First without index',
  });
  assert.deepEqual(result.cues[1], {
    index: 2,
    startMs: 5500,
    endMs: 8000,
    text: 'Second chronologically\nline two',
  });
});

test('parseSrt gracefully skips WebVTT headers and NOTE blocks', () => {
  const vtt = [
    'WEBVTT',
    '',
    'NOTE This is a comment block',
    '',
    '00:01.000 --> 00:03.500 align:start',
    'Hello WebVTT',
  ].join('\n');

  const result = parseSrt(vtt);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.cues.length, 1);
  assert.equal(result.cues[0].startMs, 1000);
  assert.equal(result.cues[0].endMs, 3500);
  assert.equal(result.cues[0].text, 'Hello WebVTT');
});

test('parseSrt skips WebVTT STYLE and REGION blocks without dropping or inventing cues', () => {
  const vtt = [
    'WEBVTT',
    '',
    'STYLE',
    '::cue { color: yellow; }',
    '',
    'REGION',
    'id:top',
    '',
    'STYLE',
    '00:01.000 --> 00:02.000',
    'Cue whose identifier is STYLE',
  ].join('\n');

  const result = parseSrt(vtt);
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(
    result.cues.map((c) => c.text),
    ['Cue whose identifier is STYLE'],
  );

  // Without the WEBVTT header these are not valid blocks, so they are still reported.
  const srt = parseSrt('STYLE\n::cue { color: yellow; }');
  assert.deepEqual(
    srt.warnings.map((w) => w.code),
    ['missing_timing'],
  );
});

test('minimum overlap is validated only for overlap matching', () => {
  const primary = '1\n00:00:01,000 --> 00:00:02,000\nHi';

  for (const minOverlapMs of [-1, 60_001, Number.NaN]) {
    const union = mergeSubtitles(primary, '', { strategy: 'timeline', minOverlapMs });
    assert.equal(union.cues.length, 1);
    assert.throws(
      () => mergeSubtitles(primary, '', { strategy: 'overlap', minOverlapMs }),
      (err: unknown) => err instanceof MergeError && err.code === 'invalid_overlap',
    );
  }
  assert.equal(mergeSubtitles(primary, '', { minOverlapMs: 60_000 }).cues.length, 1);
});

test('parseSrt emits structured warnings for malformed blocks', () => {
  const messy = [
    'Just some orphan text',
    '',
    '2',
    '00:00:10,000 --> 00:00:99,000',
    'Bad seconds',
    '',
    '3',
    '00:00:05,000 --> 00:00:04,000',
    'Backwards range',
    '',
    '4',
    '00:00:06,000 --> 00:00:08,000',
    '   ',
    '',
    '5',
    '00:00:12,000 --> 00:00:14,000',
    'Valid cue',
  ].join('\n');

  const result = parseSrt(messy);
  assert.equal(result.cues.length, 1);
  assert.equal(result.cues[0].text, 'Valid cue');
  assert.deepEqual(
    result.warnings.map((w) => w.code),
    ['missing_timing', 'malformed_timestamp', 'invalid_range', 'empty_cue'],
  );
});

test('worked example matches documentation exactly', () => {
  const primary = [
    '1',
    '00:00:01,000 --> 00:00:03,500',
    'Hello everyone.',
    '',
    '2',
    '00:00:04,000 --> 00:00:06,000',
    "Let's begin.",
  ].join('\n');

  const secondary = [
    '1',
    '00:00:01,200 --> 00:00:03,700',
    'Xin chào mọi người.',
    '',
    '2',
    '00:00:08,000 --> 00:00:10,000',
    '[Music]',
  ].join('\n');

  const result = mergeSubtitles(primary, secondary, {
    strategy: 'overlap',
    minOverlapMs: 150,
    keepUnmatched: true,
    trackOrder: 'primary-top',
    secondaryColorEnabled: true,
    secondaryColor: DEFAULT_SECONDARY_COLOR,
  });

  assert.equal(result.stats.primaryCount, 2);
  assert.equal(result.stats.secondaryCount, 2);
  assert.equal(result.stats.mergedCount, 3);
  assert.equal(result.stats.pairedCount, 1);
  assert.equal(result.stats.unmatchedPrimaryCount, 1);
  assert.equal(result.stats.unmatchedSecondaryCount, 1);

  assert.equal(result.cues[0].startMs, 1000);
  assert.equal(result.cues[0].endMs, 3500);
  assert.equal(
    result.cues[0].mergedText,
    'Hello everyone.\n<font color="#ffd166">Xin chào mọi người.</font>',
  );
  assert.equal(result.cues[1].mergedText, "Let's begin.");
  assert.equal(result.cues[2].startMs, 8000);
  assert.equal(result.cues[2].endMs, 10000);
  assert.equal(result.cues[2].mergedText, '<font color="#ffd166">[Music]</font>');
});

test('overlap matching assigns drifted secondary cue only to its largest overlapping primary cue', () => {
  const result = mergeSubtitles(SAMPLE_PRIMARY_SRT, SAMPLE_SECONDARY_SRT, {
    strategy: 'overlap',
    minOverlapMs: 100,
    keepUnmatched: true,
  });

  assert.equal(result.stats.primaryCount, 4);
  assert.equal(result.stats.secondaryCount, 4);
  assert.equal(result.stats.mergedCount, 4);
  assert.equal(result.stats.pairedCount, 4);
  assert.equal(result.stats.unmatchedSecondaryCount, 0);

  // Cue 2 in secondary overlaps primary 2 by 2500ms and primary 3 by 150ms — must NOT duplicate on cue 3.
  assert.match(result.cues[1].secondaryText, /Vui lòng giữ sẵn vé/);
  assert.doesNotMatch(result.cues[2].secondaryText, /Vui lòng giữ sẵn vé/);
  assert.match(result.cues[2].secondaryText, /Toa ăn sẽ đóng cửa/);
});

test('overlap matching respects keepUnmatched=false and joins multiple short secondary cues', () => {
  const primary = [
    '1',
    '00:00:01,000 --> 00:00:05,000',
    'Wait for me here.',
  ].join('\n');

  const secondary = [
    '1',
    '00:00:01,100 --> 00:00:02,500',
    'Đợi tôi',
    '',
    '2',
    '00:00:02,600 --> 00:00:04,900',
    'ở đây nhé.',
    '',
    '3',
    '00:00:10,000 --> 00:00:12,000',
    'Standalone cue',
  ].join('\n');

  const dropped = mergeSubtitles(primary, secondary, {
    strategy: 'overlap',
    minOverlapMs: 150,
    keepUnmatched: false,
  });
  assert.equal(dropped.stats.mergedCount, 1);
  assert.equal(dropped.stats.unmatchedSecondaryCount, 1);
  assert.equal(dropped.cues[0].secondaryText, 'Đợi tôi\nở đây nhé.');

  const kept = mergeSubtitles(primary, secondary, {
    strategy: 'overlap',
    minOverlapMs: 150,
    keepUnmatched: true,
  });
  assert.equal(kept.stats.mergedCount, 2);
  assert.equal(kept.cues[1].primaryText, '');
  assert.equal(kept.cues[1].secondaryText, 'Standalone cue');
});

test('overlap matching enforces minOverlapMs threshold strictly', () => {
  const primary = '1\n00:00:01,000 --> 00:00:03,000\nAlpha';
  const secondary = '1\n00:00:02,800 --> 00:00:05,000\nBeta'; // 200ms overlap

  const strict = mergeSubtitles(primary, secondary, {
    strategy: 'overlap',
    minOverlapMs: 300,
    keepUnmatched: true,
  });
  assert.equal(strict.stats.pairedCount, 0);
  assert.equal(strict.stats.mergedCount, 2);

  const loose = mergeSubtitles(primary, secondary, {
    strategy: 'overlap',
    minOverlapMs: 200,
    keepUnmatched: true,
  });
  assert.equal(loose.stats.pairedCount, 1);
  assert.equal(loose.stats.mergedCount, 1);
});

test('timeline union splits exact overlapping intervals and respects keepUnmatched', () => {
  const primary = '1\n00:00:01,000 --> 00:00:04,000\nPrimary';
  const secondary = '1\n00:00:02,000 --> 00:00:05,000\nSecondary';

  const union = mergeSubtitles(primary, secondary, {
    strategy: 'timeline',
    keepUnmatched: true,
  });

  assert.equal(union.cues.length, 3);
  assert.deepEqual(
    union.cues.map((c) => [c.startMs, c.endMs, c.source]),
    [
      [1000, 2000, 'primary'],
      [2000, 4000, 'both'],
      [4000, 5000, 'secondary'],
    ],
  );

  const primaryOnly = mergeSubtitles(primary, secondary, {
    strategy: 'timeline',
    keepUnmatched: false,
  });
  assert.equal(primaryOnly.cues.length, 2);
});

test('secondaryOffsetMs shifts secondary cues forward and backward with safe clamping at zero', () => {
  const cues = [
    { index: 1, startMs: 500, endMs: 2000, text: 'Early' },
    { index: 2, startMs: 3000, endMs: 5000, text: 'Late' },
  ];

  const negative = applyOffset(cues, -2500);
  assert.equal(negative.length, 1);
  assert.equal(negative[0].startMs, 500);
  assert.equal(negative[0].endMs, 2500);

  const partialClamp = applyOffset(cues, -1000);
  assert.equal(partialClamp.length, 2);
  assert.equal(partialClamp[0].startMs, 0);
  assert.equal(partialClamp[0].endMs, 1000);

  const shiftedMerge = mergeSubtitles(
    '1\n00:00:02,000 --> 00:00:04,000\nHello',
    '1\n00:00:01,000 --> 00:00:03,000\nXin chào',
    { secondaryOffsetMs: 1000, strategy: 'overlap' },
  );
  assert.equal(shiftedMerge.stats.pairedCount, 1);
});

test('track order, italic, color tags, separator, and SRT/VTT formatting work together', () => {
  const primary = '1\n00:00:01,000 --> 00:00:03,000\nLine A';
  const secondary = '1\n00:00:01,000 --> 00:00:03,000\nLine B';

  const srt = mergeSubtitles(primary, secondary, {
    trackOrder: 'secondary-top',
    secondaryItalic: true,
    secondaryColorEnabled: true,
    secondaryColor: '#00FFAA',
    separator: 'blank-line',
    format: 'srt',
  });
  assert.equal(
    srt.output,
    '1\n00:00:01,000 --> 00:00:03,000\n<font color="#00ffaa"><i>Line B</i></font>\n\nLine A\n',
  );

  const vtt = mergeSubtitles(primary, secondary, {
    trackOrder: 'primary-top',
    format: 'vtt',
  });
  assert.equal(
    vtt.output,
    'WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\nLine A\nLine B\n',
  );
  assert.equal(formatTimestamp(3_661_045, 'srt'), '01:01:01,045');
  assert.equal(formatTimestamp(3_661_045, 'vtt'), '01:01:01.045');
});

test('handles empty inputs and enforces size/color/offset/overlap guards', () => {
  const empty = mergeSubtitles('', '   ');
  assert.equal(empty.output, '');
  assert.equal(empty.cues.length, 0);
  assert.equal(empty.stats.mergedCount, 0);

  const oversized = 'a'.repeat(MAX_INPUT_BYTES + 1);
  assert.throws(
    () => parseSrt(oversized, MAX_INPUT_BYTES, 'primary'),
    (err: unknown) =>
      err instanceof MergeError && err.code === 'input_too_large' && err.side === 'primary',
  );

  assert.throws(
    () =>
      mergeSubtitles('1\n00:00:01,000 --> 00:00:02,000\nHi', '', {
        secondaryColorEnabled: true,
        secondaryColor: 'red',
      }),
    (err: unknown) => err instanceof MergeError && err.code === 'invalid_color',
  );

  assert.throws(
    () => mergeSubtitles('', '', { secondaryOffsetMs: 9_999_999 }),
    (err: unknown) => err instanceof MergeError && err.code === 'invalid_offset',
  );

  assert.throws(
    () => mergeSubtitles('', '', { minOverlapMs: -1 }),
    (err: unknown) => err instanceof MergeError && err.code === 'invalid_overlap',
  );
});

test('decodeSubtitleBytes reads UTF-8 without the BOM and rejects Latin-1 instead of replacing letters', () => {
  assert.equal(decodeSubtitleBytes(new TextEncoder().encode('Déjà vu')), 'Déjà vu');
  const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('Hi')]);
  assert.equal(decodeSubtitleBytes(withBom), 'Hi');
  // "Déjà vu" in Windows-1252: é = 0xE9 and à = 0xE0 are not valid UTF-8 here.
  const latin1 = new Uint8Array([0x44, 0xe9, 0x6a, 0xe0, 0x20, 0x76, 0x75]);
  assert.throws(() => decodeSubtitleBytes(latin1), TypeError);
});

test('every locale pack keeps title at 60 and description at 155 characters or fewer', () => {
  const dir = new URL('../src/apps/dual-subtitle-merger/locales/', import.meta.url);
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const pack = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(pack.title.length <= 60, `${file} title is ${pack.title.length} characters`);
    assert.ok(
      pack.description.length <= 155,
      `${file} description is ${pack.description.length} characters`,
    );
  }
});

test('parseSrt separates cues when the blank line between them is missing', () => {
  const result = parseSrt(
    '1\n00:00:01,000 --> 00:00:02,000\nHi\n2\n00:00:03,000 --> 00:00:04,000\nBye\n00:00:05,000 --> 00:00:06,000\nAgain',
  );
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(
    result.cues.map((cue) => [cue.startMs, cue.text]),
    [
      [1000, 'Hi'],
      [3000, 'Bye'],
      [5000, 'Again'],
    ],
  );
});

test('parseSrt keeps a first cue that follows the WEBVTT header without a blank line', () => {
  const result = parseSrt('WEBVTT\n00:01.000 --> 00:02.000\nHi');
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(
    result.cues.map((cue) => cue.text),
    ['Hi'],
  );
});

test('parseSrt still reports broken blocks and leaves NOTE comments and number dialogue alone', () => {
  const orphan = parseSrt('orphan\nmore\n00:00:01,000 --> 00:00:02,000\nHi');
  assert.deepEqual(
    orphan.warnings.map((w) => w.code),
    ['missing_timing'],
  );
  assert.equal(orphan.cues[0].text, 'Hi');

  const note = parseSrt(
    'WEBVTT\n\nNOTE old timing\nwas\n00:01.000 --> 00:02.000\n\n00:03.000 --> 00:04.000\n1984',
  );
  assert.deepEqual(note.warnings, []);
  assert.deepEqual(
    note.cues.map((cue) => cue.text),
    ['1984'],
  );
});

test('WebVTT-only tags and character references are converted for SRT export', () => {
  const vtt =
    'WEBVTT\n\n00:01.000 --> 00:02.000\n<v Ann><c.yellow>Tom &amp; <i.loud>Jerry</i></c> <00:01.500>&lt;3</v>\n\n00:03.000 --> 00:04.000\n<c>&nbsp;</c>';
  const srt = mergeSubtitles(vtt, '', { format: 'srt' });
  assert.equal(srt.output, '1\n00:00:01,000 --> 00:00:02,000\nTom & <i>Jerry</i> <3\n');

  // WebVTT export keeps the markup, and SRT input is never rewritten.
  assert.match(mergeSubtitles(vtt, '', { format: 'vtt' }).output, /<v Ann><c\.yellow>Tom &amp;/);
  const plain = mergeSubtitles('', '1\n00:00:01,000 --> 00:00:02,000\nA &amp; <c>B</c>');
  assert.equal(plain.cues[0].mergedText, 'A &amp; <c>B</c>');
});

test('timeline union handles long tracks quickly and keeps overlap counts', () => {
  const track = (offset: number) =>
    Array.from({ length: 20_000 }, (_, i) => {
      const start = i * 3000 + offset;
      return `${i + 1}\n${formatTimestamp(start, 'srt')} --> ${formatTimestamp(start + 2500, 'srt')}\nline ${i}`;
    }).join('\n\n');
  const started = performance.now();
  const result = mergeSubtitles(track(0), track(200), { strategy: 'timeline' });
  assert.ok(performance.now() - started < 2500, 'timeline union is too slow');
  assert.equal(result.stats.mergedCount, 60_000);
  assert.equal(result.stats.pairedCount, 20_000);
  assert.equal(result.stats.unmatchedPrimaryCount, 0);
  assert.equal(result.stats.unmatchedSecondaryCount, 0);
});
