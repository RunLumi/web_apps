import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  appendTranscriptSegment,
  applyAutoCapitalization,
  BOUNDS,
  buildExportOutput,
  computeTranscriptStats,
  countParagraphs,
  countSentences,
  countWords,
  DICTATION_LANGUAGES,
  exportMarkdown,
  exportPlainText,
  exportSrt,
  exportTimestampedNotes,
  formatClock,
  formatSrtTimestamp,
  getDictationLanguage,
  getExportMeta,
  processSpokenText,
  SAMPLE_SIMULATIONS,
  VOICE_COMMANDS,
} from '../src/apps/speech-to-text-dictation-pad/dictation.ts';

test('supports all 16 unique dictation languages', () => {
  const expected = [
    'en-US',
    'en-GB',
    'vi-VN',
    'es-ES',
    'es-MX',
    'fr-FR',
    'de-DE',
    'ja-JP',
    'ko-KR',
    'zh-CN',
    'zh-TW',
    'pt-BR',
    'it-IT',
    'nl-NL',
    'th-TH',
    'id-ID',
  ];
  const codes = DICTATION_LANGUAGES.map((l) => l.code);
  assert.equal(codes.length, 16);
  assert.deepEqual(new Set(codes), new Set(expected));
  assert.equal(getDictationLanguage('ja-JP').noWordSpaces, true);
  assert.equal(getDictationLanguage('vi-VN').commandLang, 'vi');
  assert.equal(getDictationLanguage('unknown').code, 'en-US');
});

test('verifies the exact worked example from locales/en.json and vi.json', () => {
  const raw =
    'meeting summary colon launch checklist is ready period new line first comma finalize translations question mark';
  const res = appendTranscriptSegment(
    '',
    [],
    raw,
    { timestampMs: 0, confidence: 0.96, segmentId: 'seg-1-0' },
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'both' },
  );

  assert.equal(res.ok, true);
  assert.equal(res.commandsApplied, 5);
  assert.equal(
    res.text,
    'Meeting summary: launch checklist is ready.\nFirst, finalize translations?',
  );

  const stats = computeTranscriptStats(res.text, res.segments, 0, 140);
  assert.equal(stats.words, 9);
  assert.equal(stats.characters, 73);
  assert.equal(stats.sentences, 2);
  assert.equal(stats.estimatedDurationSeconds, 4);
  assert.equal(formatClock(stats.estimatedDurationSeconds * 1000), '00:04');
  assert.equal(stats.avgConfidence, 0.96);

  const srt = exportSrt(res.segments);
  assert.ok(
    srt.startsWith('1\n00:00:00,000 --> 00:00:03,857\n'),
    `Unexpected SRT header:\n${srt}`,
  );
});

test('converts English spoken punctuation commands with clean spacing', () => {
  const res = processSpokenText(
    'maya said comma open quote ship it calmly close quote exclamation mark new paragraph next step colon share notes semicolon wait ellipsis',
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'en' },
  );
  assert.equal(
    res.text,
    'Maya said, "ship it calmly"!\n\nNext step: share notes; wait...',
  );
  assert.equal(res.commandsApplied, 8);
});

test('converts Vietnamese spoken punctuation commands accurately', () => {
  const res = processSpokenText(
    'ghi chú cuộc họp dấu hai chấm hoàn thiện bản dịch trước thứ sáu dấu chấm xuống dòng bạn đã kiểm tra chưa dấu chấm hỏi',
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'vi' },
  );
  assert.equal(
    res.text,
    'Ghi chú cuộc họp: hoàn thiện bản dịch trước thứ sáu.\nBạn đã kiểm tra chưa?',
  );
  assert.equal(res.commandsApplied, 4);
});

test('distinguishes multi-word Vietnamese punctuation commands longest-first', () => {
  const res = processSpokenText(
    'hôm nay dấu chấm hỏi tuyệt vời dấu chấm than một dấu chấm phẩy hai dấu chấm',
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'vi' },
  );
  assert.equal(res.text, 'Hôm nay? Tuyệt vời! Một; hai.');
  assert.equal(res.commandsApplied, 4);
});

test('converts quotes, parens, and em dash commands', () => {
  const res = processSpokenText(
    'the release open paren version two close paren em dash fast and calm period',
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'en' },
  );
  assert.equal(res.text, 'The release (version two) — fast and calm.');
  assert.equal(res.commandsApplied, 4);
});

test('respects word boundaries and decimals', () => {
  const res = processSpokenText(
    'we periodically review the command structure with colonel sanders at version 3.14 period',
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'both' },
  );
  assert.equal(
    res.text,
    'We periodically review the command structure with colonel sanders at version 3.14.',
  );
  assert.equal(res.commandsApplied, 1);
});

test('respects commandMode filtering and toggles', () => {
  const viOnlyOnEn = processSpokenText('hello comma world period', {
    smartPunctuation: true,
    autoCapitalize: false,
    commandMode: 'vi',
  });
  assert.equal(viOnlyOnEn.text, 'hello comma world period');
  assert.equal(viOnlyOnEn.commandsApplied, 0);

  const enOnlyOnVi = processSpokenText('xin chào dấu phẩy bạn khỏe không', {
    smartPunctuation: true,
    autoCapitalize: false,
    commandMode: 'en',
  });
  assert.equal(enOnlyOnVi.text, 'xin chào dấu phẩy bạn khỏe không');
  assert.equal(enOnlyOnVi.commandsApplied, 0);

  const disabled = processSpokenText('hello comma   world period', {
    smartPunctuation: false,
    autoCapitalize: false,
    commandMode: 'both',
  });
  assert.equal(disabled.text, 'hello comma world period');
  assert.equal(disabled.commandsApplied, 0);
});

test('auto-capitalizes Unicode letters including Vietnamese diacritics', () => {
  const out = applyAutoCapitalization('đây là câu đầu. ăn cơm chưa? ở đây mát quá!\nđúng vậy.', true);
  assert.equal(out, 'Đây là câu đầu. Ăn cơm chưa? Ở đây mát quá!\nĐúng vậy.');
  assert.equal(applyAutoCapitalization('continuation phrase', false), 'continuation phrase');
});

test('merges consecutive dictation segments smoothly including punctuation and CJK', () => {
  const first = appendTranscriptSegment(
    '',
    [],
    'hello world',
    { timestampMs: 0, confidence: 0.9 },
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'both' },
  );
  const second = appendTranscriptSegment(
    first.text,
    first.segments,
    'period how are you question mark',
    { timestampMs: 2500, confidence: 0.8 },
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'both' },
  );
  assert.equal(second.text, 'Hello world. How are you?');
  assert.equal(second.segments.length, 2);

  // CJK no-word-spaces joining
  const ja1 = appendTranscriptSegment(
    '',
    [],
    'こんにちは',
    { timestampMs: 0 },
    { smartPunctuation: true, autoCapitalize: false, commandMode: 'both', noWordSpaces: true },
  );
  const ja2 = appendTranscriptSegment(
    ja1.text,
    ja1.segments,
    '世界',
    { timestampMs: 1500 },
    { smartPunctuation: true, autoCapitalize: false, commandMode: 'both', noWordSpaces: true },
  );
  assert.equal(ja2.text, 'こんにちは世界');
  assert.equal(countWords(ja2.text), 7);
});

test('enforces strict input bounds and returns typed error codes', () => {
  const empty = appendTranscriptSegment(
    '',
    [],
    '   ',
    { timestampMs: 0 },
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'both' },
  );
  assert.equal(empty.ok, false);
  assert.equal(empty.errorCode, 'EMPTY_PHRASE');

  const tooLongPhrase = appendTranscriptSegment(
    '',
    [],
    'a'.repeat(BOUNDS.maxPhraseChars + 1),
    { timestampMs: 0 },
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'both' },
  );
  assert.equal(tooLongPhrase.ok, false);
  assert.equal(tooLongPhrase.errorCode, 'PHRASE_TOO_LONG');

  const fullText = 'x'.repeat(BOUNDS.maxTranscriptChars - 2);
  const tooLongTranscript = appendTranscriptSegment(
    fullText,
    [],
    'overflow phrase',
    { timestampMs: 0 },
    { smartPunctuation: false, autoCapitalize: false, commandMode: 'both' },
  );
  assert.equal(tooLongTranscript.ok, false);
  assert.equal(tooLongTranscript.errorCode, 'TRANSCRIPT_TOO_LONG');

  const maxSegs = Array.from({ length: BOUNDS.maxSegments }, (_, i) => ({
    id: `s-${i}`,
    index: i + 1,
    timestampMs: i * 1000,
    durationMs: 900,
    text: 'a',
    rawText: 'a',
    confidence: 0.9,
  }));
  const overMaxSegs = appendTranscriptSegment(
    'a',
    maxSegs,
    'one more',
    { timestampMs: 999999 },
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'both' },
  );
  assert.equal(overMaxSegs.ok, false);
  assert.equal(overMaxSegs.errorCode, 'MAX_SEGMENTS');
});

test('computes session stats, live WPM, sentences, and paragraphs accurately', () => {
  const text = 'First sentence. Second one!\n\nThird paragraph here?';
  assert.equal(countWords(text), 7);
  assert.equal(countSentences(text), 3);
  assert.equal(countParagraphs(text), 2);

  const early = computeTranscriptStats(text, [], 1000, 140);
  assert.equal(early.liveWpm, 0);

  const active = computeTranscriptStats(
    text,
    [
      { id: '1', index: 1, timestampMs: 0, durationMs: 2000, text: 'a', rawText: 'a', confidence: 0.8 },
      { id: '2', index: 2, timestampMs: 2000, durationMs: 2000, text: 'b', rawText: 'b', confidence: 1.0 },
      { id: '3', index: 3, timestampMs: 4000, durationMs: 2000, text: 'c', rawText: 'c', confidence: null },
    ],
    30_000,
    140,
  );
  assert.equal(active.recordingSeconds, 30);
  assert.equal(active.liveWpm, 14);
  assert.ok(active.avgConfidence !== null && Math.abs(active.avgConfidence - 0.9) < 1e-9);
  assert.equal(active.segmentCount, 3);
});

test('formats clocks and SRT timestamps including hour overflow and negative guards', () => {
  assert.equal(formatClock(-500), '00:00');
  assert.equal(formatClock(65_000), '01:05');
  assert.equal(formatClock(3_661_000), '01:01:01');
  assert.equal(formatSrtTimestamp(-10), '00:00:00,000');
  assert.equal(formatSrtTimestamp(3_723_456), '01:02:03,456');
});

test('exports TXT, Markdown, Timestamped Notes, and non-overlapping SRT', () => {
  const s1 = appendTranscriptSegment(
    '',
    [],
    'hello team period',
    { timestampMs: 0, durationMs: 3000, confidence: 0.95 },
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'both' },
  );
  const s2 = appendTranscriptSegment(
    s1.text,
    s1.segments,
    'ready to ship question mark',
    { timestampMs: 2000, durationMs: 2500, confidence: 0.88 },
    { smartPunctuation: true, autoCapitalize: true, commandMode: 'both' },
  );

  assert.equal(exportPlainText(s2.text), 'Hello team. Ready to ship?');

  const mdWithLog = exportMarkdown('Standup', s2.text, s2.segments, {
    languageCode: 'en-US',
    includeLog: true,
  });
  assert.ok(mdWithLog.includes('# Standup'));
  assert.ok(mdWithLog.includes('`en-US`'));
  assert.ok(mdWithLog.includes('| 00:00 | 95% | Hello team. |'));

  const mdNoLog = exportMarkdown('Standup', s2.text, s2.segments, {
    includeLog: false,
  });
  assert.ok(!mdNoLog.includes('| 00:00 |'));

  const notes = exportTimestampedNotes(s2.segments);
  assert.equal(notes, '[00:00] Hello team.\n[00:02] Ready to ship?');

  const srt = exportSrt(s2.segments);
  assert.equal(
    srt,
    '1\n00:00:00,000 --> 00:00:01,950\nHello team.\n\n2\n00:00:02,000 --> 00:00:04,500\nReady to ship?',
  );

  const fallbackSrt = buildExportOutput('srt', {
    title: 'Demo',
    text: 'First cue. Second cue!',
    segments: [],
  });
  assert.ok(fallbackSrt.includes('1\n00:00:00,000 -->'));
  assert.ok(fallbackSrt.includes('Second cue!'));

  assert.equal(getExportMeta('srt').extension, 'srt');
  assert.equal(getExportMeta('md').extension, 'md');
  assert.equal(getExportMeta('txt').extension, 'txt');
  assert.equal(getExportMeta('notes').extension, 'txt');
});

test('sample simulations and voice command reference are valid and non-empty', () => {
  assert.ok(VOICE_COMMANDS.length >= 12);
  assert.equal(SAMPLE_SIMULATIONS.length, 3);
  for (const sample of SAMPLE_SIMULATIONS) {
    const out = processSpokenText(sample.rawPhrase, {
      smartPunctuation: true,
      autoCapitalize: true,
      commandMode: 'both',
    });
    assert.ok(out.text.length > 10);
    assert.ok(out.commandsApplied >= 2);
  }
});

test('locales/en.json and locales/vi.json have exact ui key parity and clean content', () => {
  const baseDir = path.resolve(
    import.meta.dirname,
    '../src/apps/speech-to-text-dictation-pad/locales',
  );
  const en = JSON.parse(fs.readFileSync(path.join(baseDir, 'en.json'), 'utf8')) as {
    title: string;
    description: string;
    steps: string[];
    example: string;
    faqs: Array<{ q: string; a: string }>;
    ui: Record<string, string>;
  };
  const vi = JSON.parse(fs.readFileSync(path.join(baseDir, 'vi.json'), 'utf8')) as typeof en;

  assert.deepEqual(Object.keys(en.ui).sort(), Object.keys(vi.ui).sort());
  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.ok(en.faqs.length >= 2 && en.faqs.length <= 3);
  assert.ok(vi.faqs.length >= 2 && vi.faqs.length <= 3);
  assert.ok(en.example.includes('00:00:03,857'));
  assert.ok(vi.example.includes('00:00:03,857'));

  for (const [k, v] of Object.entries(en.ui)) {
    assert.ok(v.trim().length > 0, `Empty en.ui.${k}`);
    assert.ok(!/TODO|noindex|example\.com/i.test(v), `Forbidden token in en.ui.${k}`);
  }
  for (const [k, v] of Object.entries(vi.ui)) {
    assert.ok(v.trim().length > 0, `Empty vi.ui.${k}`);
    assert.ok(!/TODO|noindex|example\.com/i.test(v), `Forbidden token in vi.ui.${k}`);
  }
});
