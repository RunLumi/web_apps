import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_INPUT_LENGTH,
  NATO_DIGITS,
  NATO_LETTERS,
  NATO_REFERENCE,
  decodeNato,
  encodeNato,
  getNatoEntry,
} from '../src/apps/nato-phonetic-speller/nato.ts';

describe('nato-phonetic-speller', () => {
  it('exports the full official 26-letter ICAO alphabet and 10 digits', () => {
    assert.equal(NATO_LETTERS.length, 26);
    assert.equal(NATO_DIGITS.length, 10);
    assert.equal(NATO_REFERENCE.length, 36);

    const encodedAll = encodeNato('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    assert.equal(
      encodedAll.output,
      'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu',
    );
    assert.equal(encodedAll.charCount, 26);
    assert.equal(encodedAll.wordCount, 1);
    assert.equal(encodedAll.unknownCount, 0);
  });

  it('matches the worked example LUMI-42 in standard and ICAO radio digit modes', () => {
    const standard = encodeNato('LUMI-42');
    assert.equal(standard.output, 'Lima Uniform Mike India Dash Four Two');
    assert.equal(standard.charCount, 7);
    assert.equal(standard.wordCount, 1);
    assert.equal(standard.unknownCount, 0);
    assert.equal(standard.morseOutput, '.-.. ..- -- .. -....- ....- ..---');

    const radio = encodeNato('LUMI-42', { useRadioDigits: true });
    assert.equal(radio.output, 'Lima Uniform Mike India Dash Fower Two');
  });

  it('supports standard vs ICAO radio digit pronunciations for 0–9', () => {
    const stdDigits = encodeNato('0123456789', { useRadioDigits: false });
    assert.equal(
      stdDigits.output,
      'Zero One Two Three Four Five Six Seven Eight Nine',
    );

    const radioDigits = encodeNato('0123456789', { useRadioDigits: true });
    assert.equal(
      radioDigits.output,
      'Zero One Two Tree Fower Fife Six Seven Ait Niner',
    );
  });

  it('supports uppercase, skipPunctuation, and separator options', () => {
    assert.equal(
      encodeNato('LUMI-42', { uppercase: true }).output,
      'LIMA UNIFORM MIKE INDIA DASH FOUR TWO',
    );
    assert.equal(
      encodeNato('LUMI-42', { skipPunctuation: true }).output,
      'Lima Uniform Mike India Four Two',
    );
    assert.equal(
      encodeNato('A-B', { separator: 'hyphen' }).output,
      'Alfa-Dash-Bravo',
    );
    assert.equal(
      encodeNato('SOS HELP', { separator: 'space' }).output,
      'Sierra Oscar Sierra / Hotel Echo Lima Papa',
    );
    assert.equal(
      encodeNato('SOS HELP', { separator: 'hyphen' }).output,
      'Sierra-Oscar-Sierra / Hotel-Echo-Lima-Papa',
    );
    assert.equal(
      encodeNato('SOS HELP', { separator: 'newline' }).output,
      'Sierra\nOscar\nSierra\n\nHotel\nEcho\nLima\nPapa',
    );
  });

  it('looks up Morse code and entries case-insensitively', () => {
    assert.equal(getNatoEntry('a')?.word, 'Alfa');
    assert.equal(getNatoEntry('j')?.word, 'Juliett');
    assert.equal(getNatoEntry('x')?.morse, '-..-');
    assert.equal(getNatoEntry('s')?.morse, '...');
    assert.equal(getNatoEntry('o')?.morse, '---');
    assert.equal(getNatoEntry('9')?.radioWord, 'Niner');
    assert.equal(getNatoEntry(''), undefined);

    assert.equal(encodeNato('SOS').morseOutput, '... --- ...');
  });

  it('decodes NATO words case-insensitively including common variants and word breaks', () => {
    const res1 = decodeNato('alpha juliet xray three four five eight nine');
    assert.equal(res1.text, 'AJX34589');
    assert.equal(res1.recognizedCount, 8);
    assert.deepEqual(res1.unknownTokens, []);

    const res2 = decodeNato('ALFA BRAVO CHARLIE DASH NINER ZERO AIT FIFE TREE FOWER');
    assert.equal(res2.text, 'ABC-908534');

    const res3 = decodeNato('Sierra Oscar Sierra / Hotel Echo Lima Papa');
    assert.equal(res3.text, 'SOS HELP');
    assert.equal(res3.groups.length, 2);

    const res4 = decodeNato('Sierra Oscar Sierra | Hotel Echo Lima Papa');
    assert.equal(res4.text, 'SOS HELP');

    const res5 = decodeNato('Sierra\nOscar\nSierra\n\nHotel\nEcho\nLima\nPapa');
    assert.equal(res5.text, 'SOS HELP');

    const res6 = decodeNato('Lima-X-ray-Two');
    assert.equal(res6.text, 'LX2');

    const res7 = decodeNato('Open-Paren Alfa Close-Paren');
    assert.equal(res7.text, '(A)');
  });

  it('round-trips encode → decode cleanly across letters, digits, symbols, and multiple words', () => {
    const samples = ['LUMI-42', 'SOS', 'ABC-908', 'HELLO WORLD', 'A/B@C.COM', 'TEST_1+2=3'];
    for (const sample of samples) {
      const encodedSpace = encodeNato(sample, { separator: 'space' });
      assert.equal(decodeNato(encodedSpace.output).text, sample);

      const encodedRadio = encodeNato(sample, { useRadioDigits: true, separator: 'space' });
      assert.equal(decodeNato(encodedRadio.output).text, sample);

      const encodedNewline = encodeNato(sample, { separator: 'newline' });
      assert.equal(decodeNato(encodedNewline.output).text, sample);
    }
  });

  it('handles unknown characters when encoding and unknown tokens when decoding', () => {
    const enc = encodeNato('AøB');
    assert.equal(enc.output, 'Alfa ø Bravo');
    assert.equal(enc.unknownCount, 1);
    assert.equal(enc.groups[0][1].kind, 'unknown');

    const encSkipped = encodeNato('AøB', { skipPunctuation: true });
    assert.equal(encSkipped.output, 'Alfa Bravo');
    assert.equal(encSkipped.unknownCount, 0);

    const dec = decodeNato('Alpha Banana Charlie');
    assert.equal(dec.text, 'A[Banana]C');
    assert.equal(dec.recognizedCount, 2);
    assert.deepEqual(dec.unknownTokens, ['Banana']);
  });

  it('handles empty input and enforces MAX_INPUT_LENGTH', () => {
    const emptyEnc = encodeNato('   ');
    assert.equal(emptyEnc.output, '');
    assert.equal(emptyEnc.charCount, 0);
    assert.equal(emptyEnc.wordCount, 0);

    const emptyDec = decodeNato('   ');
    assert.equal(emptyDec.text, '');
    assert.equal(emptyDec.recognizedCount, 0);
    assert.deepEqual(emptyDec.unknownTokens, []);

    const tooLong = 'A'.repeat(MAX_INPUT_LENGTH + 1);
    assert.throws(() => encodeNato(tooLong), /INPUT_TOO_LONG/);
    assert.throws(() => decodeNato(tooLong), /INPUT_TOO_LONG/);
  });
});
