import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { locales } from '../src/lib/i18n/locales.ts';
import {
  canonicalLocale,
  leadingLocalizedNumber,
  numberSeparators,
  parseLocalizedNumber,
} from '../src/lib/i18n/numbers.ts';

// Locales grouped by how they use "." (checked by the tests below, so a wrong entry fails).
// A space group with a comma decimal: "." is neither mark, so "1.000" is one thousand here.
const SPACE_GROUP_LOCALES = [
  'fr',
  'pt-PT',
  'uk',
  'lv',
  'et',
  'ru',
  'pl',
  'sv',
  'cs',
  'hu',
  'bg',
  'nb',
  'fi',
  'sk',
  'lt',
  'be',
  'kk',
  'uz',
  'ka',
  'hy',
  'sq',
  'af',
];
// A dot group with a comma decimal: "1.000" was already one thousand.
const DOT_GROUP_LOCALES = ['de', 'es-ES', 'it', 'nl', 'pt-BR', 'ro', 'hr', 'el', 'vi'];
// A dot decimal: "1.000" is one, and a comma groups thousands.
const DOT_DECIMAL_LOCALES = ['en', 'es-419', 'ja', 'ko', 'zh-Hans', 'zh-Hant', 'he', 'th', 'ar', 'hi'];
// Arabic-script separators (decimal mark U+066B): a typed "." is neither mark, so it groups.
const ARABIC_SCRIPT_LOCALES = ['fa', 'ps'];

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

describe('a dot where neither mark is a dot (space group, comma decimal)', () => {
  for (const locale of SPACE_GROUP_LOCALES) {
    it(`${locale}: valid dot groups read as thousands`, () => {
      assert.equal(numberSeparators(locale).decimal, ',');
      assert.equal(parseLocalizedNumber('1.000', locale), 1000);
      assert.equal(parseLocalizedNumber('1.000.000', locale), 1000000);
      assert.equal(parseLocalizedNumber('-1.000', locale), -1000);
      assert.equal(parseLocalizedNumber(' 12.345 ', locale), 12345);
      assert.equal(parseLocalizedNumber('1.250,5', locale), 1250.5);
      assert.equal(parseLocalizedNumber('1.000,50', locale), 1000.5);
      assert.equal(parseLocalizedNumber('1 000', locale), 1000);
    });

    it(`${locale}: boundaries keep a dot as a decimal when it does not form a group`, () => {
      assert.equal(parseLocalizedNumber('1.5', locale), 1.5);
      assert.equal(parseLocalizedNumber('1.50', locale), 1.5);
      assert.equal(parseLocalizedNumber('1.0000', locale), 1);
      assert.equal(parseLocalizedNumber('0.250', locale), 0.25);
      assert.equal(parseLocalizedNumber('0.000', locale), 0);
      assert.equal(parseLocalizedNumber('999.999', locale), 999999);
      assert.equal(parseLocalizedNumber('100.000', locale), 100000);
      // A four-digit first group is not a group, so the dot is a decimal point.
      assert.equal(parseLocalizedNumber('1000.000', locale), 1000);
    });

    it(`${locale}: malformed dot groups and mixed group marks are rejected`, () => {
      const invalid = [
        '1.000.5',
        '1.00.000',
        '1..000',
        '1.000.',
        '.000.000',
        '1.2.3',
        '1 000.000',
        '1.000 000',
        '1,000.000',
      ];
      for (const text of invalid) {
        assert.equal(parseLocalizedNumber(text, locale), null, `${locale}: ${text}`);
      }
    });
  }
});

describe('a dot that is the group mark (comma decimal)', () => {
  for (const locale of DOT_GROUP_LOCALES) {
    it(`${locale}: dot groups read as thousands and a dot is never the decimal mark`, () => {
      assert.equal(numberSeparators(locale).group, '.');
      assert.equal(parseLocalizedNumber('1.000', locale), 1000);
      assert.equal(parseLocalizedNumber('1.000.000', locale), 1000000);
      assert.equal(parseLocalizedNumber('1.250,5', locale), 1250.5);
      assert.equal(parseLocalizedNumber('1,5', locale), 1.5);
    });

    it(`${locale}: a leading zero is not a group, so "0.250" is a decimal`, () => {
      assert.equal(parseLocalizedNumber('0.250', locale), 0.25);
      assert.equal(parseLocalizedNumber('0,250', locale), 0.25);
      assert.equal(parseLocalizedNumber('1.5', locale), 1.5);
      assert.equal(parseLocalizedNumber('999.999', locale), 999999);
    });

    it(`${locale}: malformed dot groups are rejected`, () => {
      for (const text of ['1.00.000', '1..000', '1.000.5', '1 000.000']) {
        assert.equal(parseLocalizedNumber(text, locale), null, `${locale}: ${text}`);
      }
    });
  }
});

describe('a dot that is the decimal mark (comma group)', () => {
  for (const locale of DOT_DECIMAL_LOCALES) {
    it(`${locale}: "1.000" stays one and a comma groups thousands`, () => {
      assert.equal(numberSeparators(locale).decimal, '.');
      assert.equal(parseLocalizedNumber('1.000', locale), 1);
      assert.equal(parseLocalizedNumber('1,000', locale), 1000);
      assert.equal(parseLocalizedNumber('1,250.5', locale), 1250.5);
      assert.equal(parseLocalizedNumber('0.250', locale), 0.25);
    });

    it(`${locale}: a leading zero is never a comma group`, () => {
      assert.equal(parseLocalizedNumber('0,500', locale), null);
      assert.equal(parseLocalizedNumber('10,000', locale), 10000);
    });
  }
});

describe('Arabic-script separators (Persian and Pashto)', () => {
  for (const locale of ARABIC_SCRIPT_LOCALES) {
    it(`${locale}: ASCII "1.000" reads as one thousand and "1.5" as one and a half`, () => {
      assert.notEqual(numberSeparators(locale).decimal, '.');
      assert.equal(parseLocalizedNumber('1.000', locale), 1000);
      assert.equal(parseLocalizedNumber('1.000.000', locale), 1000000);
      assert.equal(parseLocalizedNumber('1.5', locale), 1.5);
      assert.equal(parseLocalizedNumber('0.250', locale), 0.25);
      assert.equal(parseLocalizedNumber('1.00', locale), 1);
    });
  }
});

describe('every supported locale', () => {
  it('reads "1.000" as one when the dot is the decimal mark, and as one thousand otherwise', () => {
    for (const { code } of locales) {
      const expected = numberSeparators(code).decimal === '.' ? 1 : 1000;
      assert.equal(parseLocalizedNumber('1.000', code), expected, code);
    }
  });

  it('reads "1.000.000" as one million wherever the dot is not the decimal mark', () => {
    for (const { code } of locales) {
      const expected = numberSeparators(code).decimal === '.' ? null : 1000000;
      assert.equal(parseLocalizedNumber('1.000.000', code), expected, code);
    }
  });

  it('reads "0.250" as 0.25 and "1.5" as 1.5 everywhere', () => {
    for (const { code } of locales) {
      assert.equal(parseLocalizedNumber('0.250', code), 0.25, code);
      assert.equal(parseLocalizedNumber('1.5', code), 1.5, code);
    }
  });

  it('rejects a space mixed with a dot group everywhere', () => {
    for (const { code } of locales) {
      assert.equal(parseLocalizedNumber('1 000.000', code), null, code);
    }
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

  it('reads a dot group at the start of a line where the dot is not a decimal mark', () => {
    assert.equal(leadingLocalizedNumber('1.000 pommes', 'fr'), 1000);
    assert.equal(leadingLocalizedNumber('1.000.000 €', 'pt-PT'), 1000000);
    assert.equal(leadingLocalizedNumber('1.5 kg', 'fr'), 1.5);
    assert.equal(leadingLocalizedNumber('0.250 kg', 'de'), 0.25);
  });

  it('does not read a longer decimal as a group followed by stray digits', () => {
    assert.equal(leadingLocalizedNumber('1.5000 kg', 'de'), 1.5);
    assert.equal(leadingLocalizedNumber('1.5000 kg', 'fr'), 1.5);
    assert.equal(leadingLocalizedNumber('1,0000 kg', 'en'), 1);
  });

  it('returns null for lines that do not start with a number', () => {
    assert.equal(leadingLocalizedNumber('apple 3', 'en'), null);
    assert.equal(leadingLocalizedNumber('- item', 'en'), null);
    assert.equal(leadingLocalizedNumber('', 'en'), null);
  });
});
