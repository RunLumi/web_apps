import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BRAILLE_ALPHABET,
  MAX_TEXT_LENGTH,
  brailleToText,
  dotsToUnicode,
  textToBraille,
  unicodeToDots,
} from '../src/apps/braille-translator/braille.ts';

describe('braille-translator', () => {
  it('computes exact Unicode Braille codepoints from dot bitmasks', () => {
    assert.equal(dotsToUnicode([]), '\u2800');
    assert.equal(dotsToUnicode([1]), '⠁');
    assert.equal(dotsToUnicode([1, 2]), '⠃');
    assert.equal(dotsToUnicode([1, 4]), '⠉');
    assert.equal(dotsToUnicode([6]), '⠠');
    assert.equal(dotsToUnicode([3, 4, 5, 6]), '⠼');
    assert.equal(dotsToUnicode([1, 2, 3, 4, 5, 6]), '⠿');
    // Duplicate dots should be deduplicated by bitwise OR
    assert.equal(dotsToUnicode([1, 1, 2]), '⠃');
    // Invalid dot numbers should throw
    assert.throws(() => dotsToUnicode([0]), { message: 'dot' });
    assert.throws(() => dotsToUnicode([9]), { message: 'dot' });
    assert.throws(() => dotsToUnicode([1.5]), { message: 'dot' });
  });

  it('decodes Unicode Braille patterns back to dot arrays', () => {
    assert.deepEqual(unicodeToDots('⠁'), [1]);
    assert.deepEqual(unicodeToDots('⠓'), [1, 2, 5]);
    assert.deepEqual(unicodeToDots('⠠'), [6]);
    assert.deepEqual(unicodeToDots('⠼'), [3, 4, 5, 6]);
    assert.deepEqual(unicodeToDots('⠵'), [1, 3, 5, 6]);
    assert.deepEqual(unicodeToDots('\u2800'), []);
    assert.deepEqual(unicodeToDots('A'), []);
  });

  it('exposes the complete 26-letter Grade 1 Braille alphabet with exact dots and glyphs', () => {
    assert.equal(BRAILLE_ALPHABET.length, 26);
    assert.equal(BRAILLE_ALPHABET.map((e) => e.letter).join(''), 'abcdefghijklmnopqrstuvwxyz');
    const byLetter = new Map(BRAILLE_ALPHABET.map((e) => [e.letter, e]));

    assert.deepEqual(byLetter.get('a'), { letter: 'a', braille: '⠁', dots: [1] });
    assert.deepEqual(byLetter.get('b'), { letter: 'b', braille: '⠃', dots: [1, 2] });
    assert.deepEqual(byLetter.get('c'), { letter: 'c', braille: '⠉', dots: [1, 4] });
    assert.deepEqual(byLetter.get('j'), { letter: 'j', braille: '⠚', dots: [2, 4, 5] });
    assert.deepEqual(byLetter.get('w'), { letter: 'w', braille: '⠺', dots: [2, 4, 5, 6] });
    assert.deepEqual(byLetter.get('z'), { letter: 'z', braille: '⠵', dots: [1, 3, 5, 6] });

    for (const entry of BRAILLE_ALPHABET) {
      assert.equal(dotsToUnicode(entry.dots), entry.braille);
      assert.deepEqual(unicodeToDots(entry.braille), entry.dots);
    }
  });

  it('matches the worked example "Hello 2026" in both directions', () => {
    const encoded = textToBraille('Hello 2026', { markCapitals: true });
    assert.equal(encoded.braille, '⠠⠓⠑⠇⠇⠕ ⠼⠃⠚⠃⠋');
    assert.equal(encoded.cellCount, 11);
    assert.equal(encoded.cells.length, 12); // 11 dot cells + 1 space
    assert.equal(encoded.cells[0].label, 'capital');
    assert.deepEqual(encoded.cells[0].dots, [6]);
    assert.equal(encoded.cells[1].char, 'H');
    assert.deepEqual(encoded.cells[1].dots, [1, 2, 5]);
    assert.equal(encoded.cells[6].label, 'space');
    assert.equal(encoded.cells[7].label, 'number');
    assert.deepEqual(encoded.cells[7].dots, [3, 4, 5, 6]);
    assert.equal(encoded.cells[8].char, '2');

    const decoded = brailleToText(encoded.braille);
    assert.equal(decoded, 'Hello 2026');
  });

  it('respects markCapitals option', () => {
    const withCaps = textToBraille('AbC', { markCapitals: true });
    assert.equal(withCaps.braille, '⠠⠁⠃⠠⠉');
    assert.equal(withCaps.cellCount, 5);
    assert.equal(brailleToText(withCaps.braille), 'AbC');

    const withoutCaps = textToBraille('AbC', { markCapitals: false });
    assert.equal(withoutCaps.braille, '⠁⠃⠉');
    assert.equal(withoutCaps.cellCount, 3);
    assert.equal(brailleToText(withoutCaps.braille), 'abc');
  });

  it('handles number runs for all digits 0-9 and ends number mode on non-digits', () => {
    const allDigits = textToBraille('1234567890');
    assert.equal(allDigits.braille, '⠼⠁⠃⠉⠙⠑⠋⠛⠓⠊⠚');
    assert.equal(allDigits.cellCount, 11);
    assert.equal(brailleToText(allDigits.braille), '1234567890');

    const mixed = textToBraille('12a34 56B78');
    assert.equal(mixed.braille, '⠼⠁⠃⠰⠁⠼⠉⠙ ⠼⠑⠋⠠⠃⠼⠛⠓');
    assert.equal(brailleToText(mixed.braille), '12a34 56B78');

    const withNonDigitLetter = textToBraille('12k34');
    assert.equal(withNonDigitLetter.braille, '⠼⠁⠃⠅⠼⠉⠙');
    assert.equal(brailleToText(withNonDigitLetter.braille), '12k34');
  });

  it('translates and round-trips all supported punctuation marks', () => {
    const sample = "Hi, it's (ok): yes; no - wait! really?";
    const encoded = textToBraille(sample);
    assert.equal(brailleToText(encoded.braille), sample);

    const period = textToBraille('end.');
    assert.equal(period.braille, '⠑⠝⠙⠲');
    assert.equal(brailleToText(period.braille), 'end.');

    const parens = textToBraille('(a)');
    assert.equal(parens.braille, '⠐⠣⠁⠐⠜');
    assert.equal(brailleToText(parens.braille), '(a)');
  });

  it('handles empty input, whitespace, U+2800 spaces, and unsupported characters cleanly', () => {
    assert.deepEqual(textToBraille(''), { braille: '', cells: [], cellCount: 0 });
    assert.equal(brailleToText(''), '');

    assert.equal(brailleToText('⠓⠊\u2800⠃'), 'hi b');

    const multiline = 'Hi\n2026\tOK';
    const encoded = textToBraille(multiline);
    assert.equal(brailleToText(encoded.braille), multiline);

    const withUnsupported = textToBraille('a★b');
    assert.equal(withUnsupported.braille, '⠁★⠃');
    assert.equal(withUnsupported.cellCount, 2);
    assert.equal(brailleToText(withUnsupported.braille), 'a★b');
  });

  it('enforces MAX_TEXT_LENGTH bounds in both directions', () => {
    const atLimit = 'a'.repeat(MAX_TEXT_LENGTH);
    const ok = textToBraille(atLimit);
    assert.equal(ok.cellCount, MAX_TEXT_LENGTH);
    assert.equal(brailleToText(ok.braille).length, MAX_TEXT_LENGTH);

    const overLimit = 'a'.repeat(MAX_TEXT_LENGTH + 1);
    assert.throws(() => textToBraille(overLimit), { message: 'limit' });
    assert.throws(() => brailleToText('⠁'.repeat(MAX_TEXT_LENGTH + 1)), { message: 'limit' });
  });
});
