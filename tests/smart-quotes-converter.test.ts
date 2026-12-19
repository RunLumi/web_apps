import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_SAMPLE,
  InputTooLargeError,
  MAX_INPUT_BYTES,
  SMARTEN_SAMPLE,
  convertQuotes,
} from '../src/apps/smart-quotes-converter/quotes.ts';

describe('smart-quotes-converter', () => {
  it('matches the worked example in locales exactly', () => {
    const result = convertQuotes(DEFAULT_SAMPLE, {
      mode: 'straighten',
      convertDashes: true,
      convertEllipsis: true,
      convertSpaces: true,
    });

    assert.equal(result.output, '"Hello, world!" -- it\'s a \'test\'...');
    assert.deepEqual(result.counts, {
      doubleQuotes: 2,
      singleQuotes: 3,
      dashes: 1,
      ellipses: 1,
      spaces: 1,
      total: 8,
    });
  });

  it('straightens all supported double and single quote variants', () => {
    const input = '“a” „b‟ «c» ‘d’ ‚e‛ ‹f›';
    const result = convertQuotes(input, { mode: 'straighten' });

    assert.equal(result.output, '"a" "b" "c" \'d\' \'e\' \'f\'');
    assert.deepEqual(result.counts, {
      doubleQuotes: 6,
      singleQuotes: 6,
      dashes: 0,
      ellipses: 0,
      spaces: 0,
      total: 12,
    });
  });

  it('respects dash, ellipsis, and special space toggles when straightening', () => {
    const input = '2020–2025 — wait…\u00A0ok\u202Fnow\u2009then\u2007end';

    const allOn = convertQuotes(input, {
      mode: 'straighten',
      convertDashes: true,
      convertEllipsis: true,
      convertSpaces: true,
    });
    assert.equal(allOn.output, '2020-2025 -- wait... ok now then end');
    assert.deepEqual(allOn.counts, {
      doubleQuotes: 0,
      singleQuotes: 0,
      dashes: 2,
      ellipses: 1,
      spaces: 4,
      total: 7,
    });

    const allOff = convertQuotes(input, {
      mode: 'straighten',
      convertDashes: false,
      convertEllipsis: false,
      convertSpaces: false,
    });
    assert.equal(allOff.output, input);
    assert.equal(allOff.counts.total, 0);
  });

  it('smartens English quotes including nested quotes and opening contexts', () => {
    const input = '"Hello" ("world") ["a", \'b\'] --\'c\' "\'nested\'"';
    const result = convertQuotes(input, { mode: 'smarten', style: 'english' });

    assert.equal(result.output, '“Hello” (“world”) [“a”, ‘b’] —‘c’ “‘nested’”');
    assert.equal(result.counts.doubleQuotes, 8);
    assert.equal(result.counts.singleQuotes, 6);
    assert.equal(result.counts.dashes, 1);
    assert.equal(result.counts.total, 15);
  });

  it('handles contractions, possessives, and leading apostrophes accurately', () => {
    const input = "don't stop in the '90s — O'Brien's dogs' \"'tis 'em, 'emotional' rock 'n' roll\"";
    const result = convertQuotes(input, { mode: 'smarten', style: 'english' });

    assert.equal(
      result.output,
      'don’t stop in the ’90s — O’Brien’s dogs’ “’tis ’em, ‘emotional’ rock ’n’ roll”',
    );
  });

  it('smartens SMARTEN_SAMPLE cleanly', () => {
    const result = convertQuotes(SMARTEN_SAMPLE, { mode: 'smarten', style: 'english' });
    assert.equal(result.output, '“Hello, world!” — it’s a ‘test’ from the ’90s…');
  });

  it('smartens French guillemets with non-breaking spaces and preserves apostrophes', () => {
    const input = 'He said, "Bonjour l\'ami" and " merci " for \'oui\'.';
    const result = convertQuotes(input, { mode: 'smarten', style: 'french' });

    assert.equal(
      result.output,
      'He said, «\u00A0Bonjour l’ami\u00A0» and «\u00A0merci\u00A0» for ‹\u00A0oui\u00A0›.',
    );
    assert.equal(result.counts.doubleQuotes, 4);
    assert.equal(result.counts.singleQuotes, 3);
  });

  it('smartens German low-high quotes and preserves apostrophes', () => {
    const input = 'Er sagte: "Hallo Welt, \'wie\' geht\'s?"';
    const result = convertQuotes(input, { mode: 'smarten', style: 'german' });

    assert.equal(result.output, 'Er sagte: „Hallo Welt, ‚wie‘ geht’s?“');
    assert.equal(result.counts.doubleQuotes, 2);
    assert.equal(result.counts.singleQuotes, 3);
  });

  it('converts double/triple dashes and ASCII ellipsis in smarten mode when enabled', () => {
    const input = 'wait -- really --- yes...';
    const on = convertQuotes(input, { mode: 'smarten', convertDashes: true, convertEllipsis: true });
    assert.equal(on.output, 'wait — really — yes…');
    assert.equal(on.counts.dashes, 2);
    assert.equal(on.counts.ellipses, 1);

    const off = convertQuotes(input, { mode: 'smarten', convertDashes: false, convertEllipsis: false });
    assert.equal(off.output, input);
    assert.equal(off.counts.total, 0);
  });

  it('handles empty input in both modes', () => {
    for (const mode of ['straighten', 'smarten'] as const) {
      const result = convertQuotes('', { mode });
      assert.equal(result.output, '');
      assert.deepEqual(result.counts, {
        doubleQuotes: 0,
        singleQuotes: 0,
        dashes: 0,
        ellipses: 0,
        spaces: 0,
        total: 0,
      });
    }
  });

  it('round-trips English and German quotes losslessly', () => {
    const english = '“Hello, world!” — it’s a ‘test’…';
    const engStraight = convertQuotes(english, { mode: 'straighten' }).output;
    assert.equal(convertQuotes(engStraight, { mode: 'smarten', style: 'english' }).output, english);

    const german = '„Hallo Welt!“';
    const gerStraight = convertQuotes(german, { mode: 'straighten' }).output;
    assert.equal(gerStraight, '"Hallo Welt!"');
    assert.equal(convertQuotes(gerStraight, { mode: 'smarten', style: 'german' }).output, german);

    const french = '«\u00A0Bonjour\u00A0»';
    const frStraight = convertQuotes(french, { mode: 'straighten', convertSpaces: false }).output;
    assert.equal(frStraight, '"\u00A0Bonjour\u00A0"');
    assert.equal(convertQuotes(frStraight, { mode: 'smarten', style: 'french' }).output, french);
  });

  it('throws InputTooLargeError when exceeding 500 KB UTF-8 limit', () => {
    const asciiTooBig = 'a'.repeat(MAX_INPUT_BYTES + 1);
    assert.throws(() => convertQuotes(asciiTooBig), InputTooLargeError);

    // 200,000 curly quotes = 600,000 UTF-8 bytes (> 500 KB) even though length < 500,000
    const multibyteTooBig = '“'.repeat(200_000);
    assert.throws(() => convertQuotes(multibyteTooBig), InputTooLargeError);

    const exactlyLimit = 'a'.repeat(MAX_INPUT_BYTES);
    assert.equal(convertQuotes(exactlyLimit).counts.total, 0);
  });
});
