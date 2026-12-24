import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_INPUT_LENGTH,
  carryOverInput,
  decodeNato,
  encodeNato,
  getNatoEntry,
} from '../src/apps/nato-phonetic-speller/nato.ts';

describe('nato-phonetic-speller accented and typographic input', () => {
  it('spells accented letters, composed or decomposed, as the base letter', () => {
    assert.equal(encodeNato('José').output, 'Juliett Oscar Sierra Echo');
    const decomposed = encodeNato('Jose\u0301');
    assert.equal(decomposed.output, 'Juliett Oscar Sierra Echo');
    assert.equal(decomposed.charCount, 4);
    assert.equal(getNatoEntry('ñ')?.word, 'November');
  });

  it('reads curly quotes and long dashes as their ASCII forms', () => {
    assert.equal(encodeNato('\u2019\u201C\u2013\u2014').output, 'Apostrophe Quote Dash Dash');
  });

  it('keeps other characters unrecognized and lists each one once', () => {
    const result = encodeNato('ø≠ø ß');
    assert.equal(result.unknownCount, 4);
    assert.deepEqual(result.unknownChars, ['ø', '≠', 'ß']);
    assert.deepEqual(encodeNato('ABC').unknownChars, []);
    assert.deepEqual(encodeNato('').unknownChars, []);
    assert.deepEqual(encodeNato('ø', { skipPunctuation: true }).unknownChars, []);
  });

  it('applies the length limit to the typed input', () => {
    assert.equal(encodeNato('é'.repeat(MAX_INPUT_LENGTH)).charCount, MAX_INPUT_LENGTH);
    assert.throws(() => encodeNato('e\u0301'.repeat(MAX_INPUT_LENGTH)), /INPUT_TOO_LONG/);
  });
});

describe('nato-phonetic-speller decoding punctuated lists', () => {
  it('ignores commas, semicolons and full stops after a word', () => {
    const result = decodeNato('Alfa, Bravo; X-ray, Lima-Two.');
    assert.equal(result.text, 'ABXL2');
    assert.deepEqual(result.unknownTokens, []);
  });

  it('still reports unknown words and lone marks', () => {
    assert.deepEqual(decodeNato('Banana, , Alfa').unknownTokens, ['Banana', ',']);
    assert.equal(decodeNato('Dot Comma').text, '.,');
  });
});

describe('nato-phonetic-speller pasted dashes', () => {
  it('reads typographic hyphens between words like ASCII hyphens', () => {
    for (const dash of ['\u2010', '\u2011', '\u2012', '\u2013', '\u2014', '\u2212']) {
      const result = decodeNato(`Alfa${dash}Bravo X${dash}ray`);
      assert.equal(result.text, 'ABX');
      assert.deepEqual(result.unknownTokens, []);
    }
  });

  it('leaves a lone dash as typed', () => {
    assert.deepEqual(decodeNato('Alfa \u2014 Bravo').unknownTokens, ['\u2014']);
  });
});

describe('nato-phonetic-speller switching modes', () => {
  it('converts the text in both directions', () => {
    assert.equal(carryOverInput('AB 4', 'decode', true), 'Alfa Bravo / Fower');
    assert.equal(carryOverInput('Alfa Bravo / Fower', 'encode'), 'AB 4');
  });

  it('keeps typed text unless every word converts', () => {
    assert.equal(carryOverInput('Gate at 5', 'encode'), 'Gate at 5');
    assert.equal(carryOverInput('Meet at Hotel Lima', 'encode'), 'Meet at Hotel Lima');
  });

  it('keeps typed text when the decoder recognizes none of it', () => {
    assert.equal(carryOverInput('Gate B12 now', 'encode'), 'Gate B12 now');
  });

  it('keeps typed text when the converted text would exceed the limit', () => {
    const long = 'W'.repeat(1000);
    assert.equal(carryOverInput(long, 'decode'), long);
    const tooLong = 'A'.repeat(MAX_INPUT_LENGTH + 1);
    assert.equal(carryOverInput(tooLong, 'decode'), tooLong);
    assert.equal(carryOverInput(tooLong, 'encode'), tooLong);
  });
});
