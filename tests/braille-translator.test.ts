import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it, test } from 'node:test';
import {
  BRAILLE_ALPHABET,
  MAX_TEXT_LENGTH,
  brailleInputCells,
  brailleToText,
  dotsToUnicode,
  inputForMode,
  outputFileName,
  textToBraille,
  unicodeToDots,
  unsupportedCount,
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

  it('keeps numeric mode through a full stop or comma, but not other characters', () => {
    assert.equal(textToBraille('3.5').braille, '⠼⠉⠲⠑');
    assert.equal(textToBraille('1,000').braille, '⠼⠁⠂⠚⠚⠚');
    assert.equal(brailleToText('⠼⠉⠲⠑'), '3.5');
    assert.equal(brailleToText('⠼⠁⠂⠚⠚⠚'), '1,000');

    // Letters a–j after the point still need the letter sign; a space or hyphen ends the run.
    assert.equal(textToBraille('5.a').braille, '⠼⠑⠲⠰⠁');
    assert.equal(brailleToText('⠼⠑⠲⠰⠁'), '5.a');
    assert.equal(textToBraille('1, 2-3').braille, '⠼⠁⠂ ⠼⠃⠤⠼⠉');
    assert.equal(textToBraille('a.5').braille, '⠁⠲⠼⠑');
    assert.equal(brailleToText('⠼⠁⠤⠁'), '1-a');
  });

  it('reads a typographic apostrophe between letters as an apostrophe', () => {
    assert.equal(textToBraille('it’s').braille, '⠊⠞⠄⠎');
    assert.equal(brailleToText(textToBraille('it’s').braille), "it's");

    // At a word edge it may be a closing quote, which this tool does not map.
    const quoted = textToBraille('a’ ’b');
    assert.equal(quoted.braille, '⠁’ ’⠃');
    assert.equal(quoted.cells.filter((cell) => cell.unmapped).length, 2);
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

  it('marks characters without a braille cell as unmapped, but not spaces or line breaks', () => {
    const encoded = textToBraille('a★ b\né');
    assert.equal(encoded.braille, '⠁★ ⠃\né');
    assert.deepEqual(
      encoded.cells.map((cell) => cell.unmapped === true),
      [false, true, false, false, false, true],
    );
  });

  it('builds legend cells for Braille input and marks unmapped Latin characters', () => {
    const cells = brailleInputCells('⠁a\u2800\n');
    assert.deepEqual(
      cells.map((cell) => cell.label),
      ['⠁', 'a', 'space', 'newline'],
    );
    assert.deepEqual(
      cells.map((cell) => cell.unmapped === true),
      [false, true, false, false],
    );
    assert.deepEqual(cells[0].dots, [1]);
  });

  it('converts input for the other mode and keeps input that is over the limit', () => {
    assert.equal(inputForMode('Hi', 'braille-to-text', true), '⠠⠓⠊');
    assert.equal(inputForMode('⠠⠓⠊', 'text-to-braille', true), 'Hi');

    const textAtLimit = 'a'.repeat(MAX_TEXT_LENGTH);
    assert.equal(inputForMode(textAtLimit, 'braille-to-text', false), '⠁'.repeat(MAX_TEXT_LENGTH));
    const brailleAtLimit = '⠁'.repeat(MAX_TEXT_LENGTH);
    assert.equal(inputForMode(brailleAtLimit, 'text-to-braille', true), 'a'.repeat(MAX_TEXT_LENGTH));

    const textOverLimit = 'a'.repeat(MAX_TEXT_LENGTH + 1);
    assert.equal(inputForMode(textOverLimit, 'braille-to-text', true), textOverLimit);
    const brailleOverLimit = '⠁'.repeat(MAX_TEXT_LENGTH + 1);
    assert.equal(inputForMode(brailleOverLimit, 'text-to-braille', true), brailleOverLimit);
  });

  it('counts characters that could not be converted in either direction', () => {
    const encode = (text: string) => {
      const result = textToBraille(text);
      return unsupportedCount('text-to-braille', result.cells, result.braille);
    };
    const decode = (braille: string) =>
      unsupportedCount('braille-to-text', brailleInputCells(braille), brailleToText(braille));

    // Capitals, numbers, punctuation and whitespace are all supported.
    assert.equal(encode('Hi 3.5, (ok)!\n'), 0);
    assert.equal(encode(''), 0);
    assert.equal(encode('é@5'), 2);
    assert.equal(decode('⠠⠓⠊ ⠼⠉⠲⠑⠐⠣⠐⠜\u2800'), 0);
    // A contraction cell, an 8-dot cell and a print letter are copied unchanged.
    assert.equal(brailleToText('⠯⡀a'), '⠯⡀a');
    assert.equal(decode('⠯⡀a'), 3);
    // A lone first half of a parenthesis has no meaning of its own.
    assert.equal(decode('⠐'), 1);
  });

  it('keeps a legend cell selected when it is clicked after hover or focus', () => {
    const app = readFileSync(new URL('../src/apps/braille-translator/App.tsx', import.meta.url), 'utf8');
    assert.match(app, /onFocus=\{\(\) => setSelectedIndex\(idx\)\}/);
    assert.match(app, /onClick=\{\(\) => setSelectedIndex\(idx\)\}/);
    assert.doesNotMatch(app, /isSelected \? null : idx/);
  });

  it('names the download after its content', () => {
    assert.equal(outputFileName('text-to-braille'), 'braille.txt');
    assert.equal(outputFileName('braille-to-text'), 'text.txt');
  });
});

test('every locale keeps titles within 60 and descriptions within 155 characters', () => {
  const dir = new URL('../src/apps/braille-translator/locales/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { title, description } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(
      title.length > 0 && title.length <= 60,
      file + ' title has ' + title.length + ' characters',
    );
    assert.ok(
      description.length > 0 && description.length <= 155,
      file + ' description has ' + description.length + ' characters',
    );
  }
});
