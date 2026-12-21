import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canonicalLocale,
  leadingLocalizedNumber,
  numberSeparators,
  parseLocalizedNumber,
} from '../src/lib/i18n/numbers.ts';

describe('numberSeparators', () => {
  it('uses a dot for grouping and a comma for decimals in Italian and Dutch', () => {
    assert.deepEqual(numberSeparators('it'), { group: '.', decimal: ',' });
    assert.deepEqual(numberSeparators('nl'), { group: '.', decimal: ',' });
  });

  it('uses English separators for English, unknown, and invalid tags', () => {
    assert.deepEqual(numberSeparators('en'), { group: ',', decimal: '.' });
    assert.deepEqual(numberSeparators(undefined), { group: ',', decimal: '.' });
    assert.deepEqual(numberSeparators('not a locale!'), { group: ',', decimal: '.' });
  });

  it('canonicalizes tags and falls back to en for invalid ones', () => {
    assert.equal(canonicalLocale('pt-br'), 'pt-BR');
    assert.equal(canonicalLocale(''), 'en');
    assert.equal(canonicalLocale('not a locale!'), 'en');
  });
});

describe('parseLocalizedNumber', () => {
  it('reads decimal commas and dot grouping in Italian and Dutch', () => {
    assert.equal(parseLocalizedNumber('1,5', 'it'), 1.5);
    assert.equal(parseLocalizedNumber('0,25', 'nl'), 0.25);
    assert.equal(parseLocalizedNumber('1.250,5', 'it'), 1250.5);
    assert.equal(parseLocalizedNumber('12.345.678', 'nl'), 12345678);
  });

  it('reads an Italian "1,000" as one point zero, because the comma is the decimal mark there', () => {
    assert.equal(parseLocalizedNumber('1,000', 'it'), 1);
    assert.equal(parseLocalizedNumber('1,000', 'en'), 1000);
  });

  it('reads English comma grouping and dot decimals', () => {
    assert.equal(parseLocalizedNumber('1,250.5', 'en'), 1250.5);
    assert.equal(parseLocalizedNumber('0.25', 'en'), 0.25);
    assert.equal(parseLocalizedNumber('1,000', 'en'), 1000);
  });

  it('rejects a decimal comma in English instead of guessing', () => {
    assert.equal(parseLocalizedNumber('1,5', 'en'), null);
    assert.equal(parseLocalizedNumber('1,25', 'en'), null);
  });

  it('still reads a plain dot decimal in Italian when it is not a valid thousands group', () => {
    assert.equal(parseLocalizedNumber('1.5', 'it'), 1.5);
    assert.equal(parseLocalizedNumber('0.333333', 'it'), 0.333333);
    assert.equal(parseLocalizedNumber('1.250', 'it'), 1250);
  });

  it('accepts signs, a leading decimal comma, exponents and surrounding spaces', () => {
    assert.equal(parseLocalizedNumber('  -2,5 ', 'it'), -2.5);
    assert.equal(parseLocalizedNumber('+3', 'en'), 3);
    assert.equal(parseLocalizedNumber(',5', 'it'), 0.5);
    assert.equal(parseLocalizedNumber('1e3', 'en'), 1000);
  });

  it('treats a space or narrow no-break space as the French thousands separator', () => {
    assert.equal(parseLocalizedNumber('1 250,5', 'fr'), 1250.5);
    assert.equal(parseLocalizedNumber('1\u202F250,5', 'fr'), 1250.5);
  });

  it('returns null for empty, partial, ambiguous, overflowing or non-numeric text', () => {
    const invalid = [
      '',
      '   ',
      '-',
      '+',
      ',',
      '.',
      'abc',
      '12abc',
      '1,2,3',
      '1 000',
      'Infinity',
      '1e400',
    ];
    for (const text of invalid) {
      assert.equal(parseLocalizedNumber(text, 'en'), null, `en: ${JSON.stringify(text)}`);
    }
    assert.equal(parseLocalizedNumber('1 000', 'it'), null);
  });

  it('reads English separators when no locale is given', () => {
    assert.equal(parseLocalizedNumber('1,250.5'), 1250.5);
    assert.equal(parseLocalizedNumber('2,5', undefined), null);
  });
});

describe('leadingLocalizedNumber', () => {
  it('reads the number at the start of a line with the locale separators', () => {
    assert.equal(leadingLocalizedNumber('1,5 kg', 'it'), 1.5);
    assert.equal(leadingLocalizedNumber('1.250,5 kg', 'it'), 1250.5);
    assert.equal(leadingLocalizedNumber('1,000 users', 'en'), 1000);
    assert.equal(leadingLocalizedNumber('-3,25 °C', 'nl'), -3.25);
    assert.equal(leadingLocalizedNumber('  42 apples', 'en'), 42);
  });

  it('reads a dot decimal at the start of an Italian line when the dot is not a valid group', () => {
    assert.equal(leadingLocalizedNumber('1.5 kg', 'it'), 1.5);
  });

  it('returns null for lines that do not start with a number', () => {
    assert.equal(leadingLocalizedNumber('apple 3', 'en'), null);
    assert.equal(leadingLocalizedNumber('- item', 'en'), null);
    assert.equal(leadingLocalizedNumber('', 'en'), null);
  });
});
