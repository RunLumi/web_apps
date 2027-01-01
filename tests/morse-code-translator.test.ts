import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  CHAR_TO_MORSE,
  DEFAULT_FREQUENCY_HZ,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_TEXT,
  DEFAULT_WPM,
  ITU_MORSE_ENTRIES,
  MAX_MORSE_LENGTH,
  MAX_TEXT_LENGTH,
  MORSE_PRESETS,
  MORSE_TO_CHAR,
  buildTimingSchedule,
  computeTimingParams,
  decodeMorseToText,
  encodeTextToMorse,
  findActiveEvent,
  formatMorseWavFilename,
  generateMorseWav,
  normalizeMorseInput,
  stripVietnameseDiacritics,
  type MorseToken,
} from '../src/apps/morse-code-translator/morse.ts';

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.slice(offset, offset + length));
}

describe('morse-code-translator pure logic', () => {
  it('defines a unique, bijective ITU-R M.1677 table for A-Z, 0-9, and 18 punctuation symbols', () => {
    assert.equal(ITU_MORSE_ENTRIES.length, 54);
    assert.equal(Object.keys(CHAR_TO_MORSE).length, 54);
    assert.equal(Object.keys(MORSE_TO_CHAR).length, 54);

    for (const entry of ITU_MORSE_ENTRIES) {
      assert.equal(CHAR_TO_MORSE[entry.char], entry.code);
      assert.equal(MORSE_TO_CHAR[entry.code], entry.char);
      assert.match(entry.code, /^[.-]+$/);
    }

    assert.equal(CHAR_TO_MORSE['A'], '.-');
    assert.equal(CHAR_TO_MORSE['S'], '...');
    assert.equal(CHAR_TO_MORSE['O'], '---');
    assert.equal(CHAR_TO_MORSE['0'], '-----');
    assert.equal(CHAR_TO_MORSE['7'], '--...');
    assert.equal(CHAR_TO_MORSE['3'], '...--');
    assert.equal(CHAR_TO_MORSE['@'], '.--.-.');
    assert.equal(CHAR_TO_MORSE['$'], '...-..-');
    assert.equal(CHAR_TO_MORSE['_'], '..--.-');
    assert.equal(CHAR_TO_MORSE['"'], '.-..-.');
  });

  it('encodes default text SOS RUNLUMI and verifies exact counts and 20 WPM timing', () => {
    assert.equal(DEFAULT_TEXT, 'SOS RUNLUMI');
    const encoded = encodeTextToMorse(DEFAULT_TEXT);
    if (!encoded.ok) assert.fail(encoded.error);

    assert.equal(encoded.morse, '... --- ... / .-. ..- -. .-.. ..- -- ..');
    assert.equal(encoded.charCount, 10);
    assert.equal(encoded.wordCount, 2);
    assert.equal(encoded.ditCount, 18);
    assert.equal(encoded.dahCount, 10);
    assert.equal(encoded.symbolCount, 28);
    assert.deepEqual(encoded.unsupported, []);

    const schedRes = buildTimingSchedule(encoded.tokens, DEFAULT_WPM, DEFAULT_WPM);
    if (!schedRes.ok) assert.fail(schedRes.error);

    const { schedule } = schedRes;
    assert.equal(schedule.params.ditMs, 60);
    assert.equal(schedule.params.dahMs, 180);
    assert.equal(schedule.params.intraGapMs, 60);
    assert.equal(schedule.params.charGapMs, 180);
    assert.equal(schedule.params.wordGapMs, 420);
    assert.equal(schedule.totalDurationMs, 5820);
    assert.equal(schedule.ditCount, 18);
    assert.equal(schedule.dahCount, 10);
    assert.equal(schedule.symbolCount, 28);
  });

  it('matches worked example for SOS at 20 WPM standard and 20/10 Farnsworth', () => {
    const encoded = encodeTextToMorse('SOS');
    if (!encoded.ok) assert.fail(encoded.error);
    assert.equal(encoded.morse, '... --- ...');
    assert.equal(encoded.ditCount, 6);
    assert.equal(encoded.dahCount, 3);
    assert.equal(encoded.symbolCount, 9);

    const std = buildTimingSchedule(encoded.tokens, 20, 20);
    if (!std.ok) assert.fail(std.error);
    assert.equal(std.schedule.params.ditMs, 60);
    assert.equal(std.schedule.params.dahMs, 180);
    assert.equal(std.schedule.totalDurationMs, 1620);

    const farn = buildTimingSchedule(encoded.tokens, 20, 10);
    if (!farn.ok) assert.fail(farn.error);
    assert.equal(farn.schedule.params.ditMs, 60);
    assert.equal(farn.schedule.params.dahMs, 180);
    assert.ok(Math.abs(farn.schedule.params.charGapMs - 653.6842105) < 0.001);
    assert.ok(Math.abs(farn.schedule.params.wordGapMs - 1525.2631579) < 0.001);
    assert.ok(Math.abs(farn.schedule.totalDurationMs - 2567.368421) < 0.001);
  });

  it('strips Vietnamese diacritics and transliterates đ/Đ cleanly when enabled', () => {
    assert.equal(stripVietnameseDiacritics('Xin chào Việt Nam! Đường phố'), 'Xin chao Viet Nam! Duong pho');

    const withStrip = encodeTextToMorse('Xin chào đồi', { stripDiacritics: true });
    if (!withStrip.ok) assert.fail(withStrip.error);
    assert.deepEqual(withStrip.unsupported, []);
    assert.equal(withStrip.charCount, 10);

    const withoutStrip = encodeTextToMorse('chào đồi', { stripDiacritics: false });
    if (!withoutStrip.ok) assert.fail(withoutStrip.error);
    assert.ok(withoutStrip.unsupported.includes('À'));
    assert.ok(withoutStrip.unsupported.includes('Đ'));
    assert.ok(withoutStrip.unsupported.includes('Ồ'));
  });

  it('round-trips all presets and punctuation through encode and decode', () => {
    for (const preset of MORSE_PRESETS) {
      const enc = encodeTextToMorse(preset.text);
      if (!enc.ok) assert.fail(enc.error);
      const dec = decodeMorseToText(enc.morse);
      if (!dec.ok) assert.fail(dec.error);
      assert.equal(dec.text, preset.text);
      assert.deepEqual(dec.unknownCodes, []);
    }

    const punct = "HELLO, WORLD! 2026? (A+B)=100% $5 @LUMI_1:2;3/4-5'";
    const enc = encodeTextToMorse(punct);
    if (!enc.ok) assert.fail(enc.error);
    assert.deepEqual(enc.unsupported, ['%']);

    const dec = decodeMorseToText(enc.morse);
    if (!dec.ok) assert.fail(dec.error);
    assert.equal(dec.text, "HELLO, WORLD! 2026? (A+B)=100 $5 @LUMI_1:2;3/4-5'");
  });

  it('decodes unicode dot/dash glyphs and multiple word separator styles', () => {
    assert.equal(normalizeMorseInput('··· −−− ···'), '... --- ...');

    const slashes = decodeMorseToText('··· −−− ··· / ·− ·−·−·−');
    if (!slashes.ok) assert.fail(slashes.error);
    assert.equal(slashes.text, 'SOS A.');

    const pipes = decodeMorseToText('.... .. | --... ...--');
    if (!pipes.ok) assert.fail(pipes.error);
    assert.equal(pipes.text, 'HI 73');

    const spaces = decodeMorseToText('... --- ...   --... ...--');
    if (!spaces.ok) assert.fail(spaces.error);
    assert.equal(spaces.text, 'SOS 73');

    const unknown = decodeMorseToText('... ........ ---');
    if (!unknown.ok) assert.fail(unknown.error);
    assert.equal(unknown.text, 'S?O');
    assert.deepEqual(unknown.unknownCodes, ['........']);
  });

  it('handles empty inputs, invalid Morse characters, and input length limits', () => {
    const emptyEnc = encodeTextToMorse('   ');
    if (!emptyEnc.ok) assert.fail(emptyEnc.error);
    assert.equal(emptyEnc.morse, '');
    assert.equal(emptyEnc.charCount, 0);

    const emptyDec = decodeMorseToText('   ');
    if (!emptyDec.ok) assert.fail(emptyDec.error);
    assert.equal(emptyDec.text, '');
    assert.equal(emptyDec.charCount, 0);

    const invalidChars = decodeMorseToText('... abc ---');
    assert.equal(invalidChars.ok, false);
    if (!invalidChars.ok) assert.equal(invalidChars.error, 'invalid_morse_chars');

    const tooLongText = encodeTextToMorse('A'.repeat(MAX_TEXT_LENGTH + 1));
    assert.equal(tooLongText.ok, false);
    if (!tooLongText.ok) assert.equal(tooLongText.error, 'input_too_long');

    const tooLongMorse = decodeMorseToText('.'.repeat(MAX_MORSE_LENGTH + 1));
    assert.equal(tooLongMorse.ok, false);
    if (!tooLongMorse.ok) assert.equal(tooLongMorse.error, 'input_too_long');
  });

  it('decodes the Morse it produces for the longest accepted message', () => {
    const encoded = encodeTextToMorse('$'.repeat(MAX_TEXT_LENGTH));
    if (!encoded.ok) assert.fail(encoded.error);

    const decoded = decodeMorseToText(encoded.morse);
    if (!decoded.ok) assert.fail(decoded.error);
    assert.equal(decoded.text, '$'.repeat(MAX_TEXT_LENGTH));
  });

  it('reads an autocorrected ellipsis as three dots', () => {
    const decoded = decodeMorseToText('\u2026 --- \u2026');
    if (!decoded.ok) assert.fail(decoded.error);
    assert.equal(decoded.text, 'SOS');
  });

  it('validates WPM and Farnsworth timing bounds and supports binary-search event lookup', () => {
    assert.equal(computeTimingParams(4, 4).ok, false);
    assert.equal(computeTimingParams(41, 20).ok, false);
    assert.equal(computeTimingParams(20, 4).ok, false);
    assert.equal(computeTimingParams(20, 25).ok, false);

    // PARIS standard check: 50 units at 12 WPM => exact 5.000 s (5000 ms)
    const paris = encodeTextToMorse('PARIS');
    if (!paris.ok) assert.fail(paris.error);
    const parisSched = buildTimingSchedule(paris.tokens, 12, 12);
    if (!parisSched.ok) assert.fail(parisSched.error);
    // 43 units inside PARIS (without trailing 7-unit word gap) at 100 ms/unit = 4300 ms
    assert.equal(parisSched.schedule.totalDurationMs, 4300);

    // PARIS at 20 char WPM / 10 effective WPM + 7-unit word gap = 6000 ms exact
    const farnParams = computeTimingParams(20, 10);
    if (!farnParams.ok) assert.fail(farnParams.error);
    const farnParis = buildTimingSchedule(paris.tokens, 20, 10);
    if (!farnParis.ok) assert.fail(farnParis.error);
    const fullWordMs = farnParis.schedule.totalDurationMs + farnParams.params.wordGapMs;
    assert.ok(Math.abs(fullWordMs - 6000) < 0.001);

    // findActiveEvent checks
    const sos = encodeTextToMorse('SOS');
    if (!sos.ok) assert.fail(sos.error);
    const sosSched = buildTimingSchedule(sos.tokens, 20, 20);
    if (!sosSched.ok) assert.fail(sosSched.error);

    assert.equal(findActiveEvent(sosSched.schedule, -1), null);
    assert.equal(findActiveEvent(sosSched.schedule, sosSched.schedule.totalDurationMs), null);

    const first = findActiveEvent(sosSched.schedule, 10);
    assert.ok(first !== null);
    assert.equal(first.on, true);
    assert.equal(first.symbol, '.');
    assert.equal(first.tokenIndex, 0);
    assert.equal(first.symbolIndex, 0);

    const gap = findActiveEvent(sosSched.schedule, 75);
    assert.ok(gap !== null);
    assert.equal(gap.on, false);
    assert.equal(gap.symbol, 'intra');

    const oDah = findActiveEvent(sosSched.schedule, 500);
    assert.ok(oDah !== null);
    assert.equal(oDah.on, true);
    assert.equal(oDah.symbol, '-');
    assert.equal(oDah.tokenIndex, 1);
  });

  it('generates valid 16-bit mono PCM WAV bytes with RIFF header and smooth ramps', () => {
    const encoded = encodeTextToMorse('SOS');
    if (!encoded.ok) assert.fail(encoded.error);
    const schedRes = buildTimingSchedule(encoded.tokens, 20, 20);
    if (!schedRes.ok) assert.fail(schedRes.error);

    const wav = generateMorseWav(schedRes.schedule, DEFAULT_FREQUENCY_HZ, 0.5, DEFAULT_SAMPLE_RATE, 5);
    if (!wav.ok) assert.fail(wav.error);

    const expectedSamples = Math.round(1.62 * DEFAULT_SAMPLE_RATE);
    const expectedBytes = 44 + expectedSamples * 2;
    assert.equal(wav.sampleCount, expectedSamples);
    assert.equal(wav.byteLength, expectedBytes);
    assert.equal(wav.bytes.byteLength, expectedBytes);
    assert.equal(readAscii(wav.bytes, 0, 4), 'RIFF');
    assert.equal(readAscii(wav.bytes, 8, 4), 'WAVE');
    assert.equal(readAscii(wav.bytes, 12, 4), 'fmt ');
    assert.equal(readAscii(wav.bytes, 36, 4), 'data');

    const view = new DataView(wav.bytes.buffer, wav.bytes.byteOffset, wav.bytes.byteLength);
    assert.equal(view.getUint32(4, true), expectedBytes - 8);
    assert.equal(view.getUint16(20, true), 1); // PCM
    assert.equal(view.getUint16(22, true), 1); // mono
    assert.equal(view.getUint32(24, true), DEFAULT_SAMPLE_RATE);
    assert.equal(view.getUint16(34, true), 16); // 16-bit

    // First sample of first tone starts at 0 due to raised-cosine attack ramp
    assert.equal(view.getInt16(44, true), 0);

    // Silence during intra-character gap (around 90 ms)
    const gapSampleIndex = Math.round(0.09 * DEFAULT_SAMPLE_RATE);
    assert.equal(view.getInt16(44 + gapSampleIndex * 2, true), 0);

    // Non-zero peak inside first dit steady region (around 30 ms)
    let peak = 0;
    const midStart = Math.round(0.025 * DEFAULT_SAMPLE_RATE);
    const midEnd = Math.round(0.035 * DEFAULT_SAMPLE_RATE);
    for (let i = midStart; i < midEnd; i++) {
      const v = Math.abs(view.getInt16(44 + i * 2, true));
      if (v > peak) peak = v;
    }
    assert.ok(peak > 15500 && peak < 16500, `Unexpected peak amplitude: ${peak}`);

    assert.equal(formatMorseWavFilename(20, 600), 'morse-code-20wpm-600hz.wav');
  });

  it('rejects invalid WAV export arguments and empty schedules', () => {
    const emptyTokens: MorseToken[] = [];
    const emptySched = buildTimingSchedule(emptyTokens, 20, 20);
    if (!emptySched.ok) assert.fail(emptySched.error);
    const emptyWav = generateMorseWav(emptySched.schedule, 600, 0.5);
    assert.equal(emptyWav.ok, false);
    if (!emptyWav.ok) assert.equal(emptyWav.error, 'empty_schedule');

    const encoded = encodeTextToMorse('E');
    if (!encoded.ok) assert.fail(encoded.error);
    const sched = buildTimingSchedule(encoded.tokens, 20, 20);
    if (!sched.ok) assert.fail(sched.error);

    assert.equal(generateMorseWav(sched.schedule, 300, 0.5).ok, false);
    assert.equal(generateMorseWav(sched.schedule, 1200, 0.5).ok, false);
    assert.equal(generateMorseWav(sched.schedule, 600, -0.1).ok, false);
    assert.equal(generateMorseWav(sched.schedule, 600, 1.5).ok, false);
    assert.equal(generateMorseWav(sched.schedule, 600, 0.5, 4000).ok, false);
  });

  it('keeps unknown decoded sequences silent and untimed while keeping word gaps', () => {
    // "........" decodes to "?" and must not be sounded: only S (3 dits) and O (3 dahs) are timed.
    const inWord = decodeMorseToText('... ........ ---');
    if (!inWord.ok) assert.fail(inWord.error);
    assert.equal(inWord.text, 'S?O');
    const inWordSched = buildTimingSchedule(inWord.tokens, 20, 20);
    if (!inWordSched.ok) assert.fail(inWordSched.error);
    // S (300 ms) + one character gap (180 ms) + O (660 ms) = 1140 ms
    assert.equal(inWordSched.schedule.totalDurationMs, 1140);
    assert.equal(inWordSched.schedule.ditCount, 3);
    assert.equal(inWordSched.schedule.dahCount, 3);
    assert.ok(inWordSched.schedule.events.every((ev) => ev.tokenIndex !== 1));

    // When the unknown sequence is its own word, S and O are still separated by a word gap (420 ms).
    const acrossWords = decodeMorseToText('... / ........ / ---');
    if (!acrossWords.ok) assert.fail(acrossWords.error);
    const acrossSched = buildTimingSchedule(acrossWords.tokens, 20, 20);
    if (!acrossSched.ok) assert.fail(acrossSched.error);
    // S (300 ms) + word gap (420 ms) + O (660 ms) = 1380 ms
    assert.equal(acrossSched.schedule.totalDurationMs, 1380);
    assert.ok(acrossSched.schedule.events.every((ev) => ev.tokenIndex !== 1));
  });

  // Source-text check: node cannot render the TSX island.
  it('announces only play and stop to screen readers, not every dit and dah', () => {
    const app = new URL('../src/apps/morse-code-translator/App.tsx', import.meta.url);
    const source = readFileSync(app, 'utf8');
    const live = [...source.matchAll(/<(\w+)[^<>]*?(?:aria-live=|role="status")[^<>]*?>([^<]*)/g)];
    assert.deepEqual(
      live.map((match) => match[2].trim()),
      ['{isPlaying ? ui.statusPlaying : ui.statusIdle}'],
    );
  });
});
