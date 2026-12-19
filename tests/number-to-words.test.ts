import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_INTEGER,
  integerToWords,
  spellNumber,
} from '../src/apps/number-to-words/words.ts';

describe('number-to-words: worked example & defaults', () => {
  it('spells 1234.56 in default check mode (USD, sentence case)', () => {
    const res = spellNumber('1234.56');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.text, 'One thousand two hundred thirty-four and 56/100 dollars');
    assert.equal(res.numericFormatted, '$1,234.56');
    assert.equal(res.cents, '56');
    assert.equal(res.warnings.length, 0);
  });

  it('strips commas, spaces, and leading currency symbols', () => {
    const res = spellNumber('  $1,234.56  ', { mode: 'check', currency: 'USD' });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.text, 'One thousand two hundred thirty-four and 56/100 dollars');

    const eur = spellNumber('€ 1 234.56', { mode: 'check', currency: 'EUR' });
    assert.equal(eur.ok, true);
    if (!eur.ok) return;
    assert.equal(eur.text, 'One thousand two hundred thirty-four and 56/100 euros');
    assert.equal(eur.numericFormatted, '€1,234.56');

    const gbp = spellNumber('£1,234.56', { mode: 'check', currency: 'GBP' });
    assert.equal(gbp.ok, true);
    if (!gbp.ok) return;
    assert.equal(gbp.text, 'One thousand two hundred thirty-four and 56/100 pounds');
    assert.equal(gbp.numericFormatted, '£1,234.56');
  });
});

describe('number-to-words: zero, teens, and hyphens', () => {
  it('handles zero correctly across modes', () => {
    const cardinal = spellNumber('0', { mode: 'cardinal', casing: 'lower' });
    assert.equal(cardinal.ok, true);
    if (cardinal.ok) assert.equal(cardinal.text, 'zero');

    const check = spellNumber('0.00', { mode: 'check' });
    assert.equal(check.ok, true);
    if (check.ok) assert.equal(check.text, 'Zero and 00/100 dollars');

    const currency = spellNumber('0', { mode: 'currency', casing: 'lower' });
    assert.equal(currency.ok, true);
    if (currency.ok) assert.equal(currency.text, 'zero dollars');

    const ordinal = spellNumber('0', { mode: 'ordinal', casing: 'lower' });
    assert.equal(ordinal.ok, true);
    if (ordinal.ok) {
      assert.equal(ordinal.text, 'zeroth');
      assert.equal(ordinal.ordinalShort, '0th');
    }
  });

  it('spells teens accurately', () => {
    assert.equal(integerToWords(11n), 'eleven');
    assert.equal(integerToWords(12n), 'twelve');
    assert.equal(integerToWords(13n), 'thirteen');
    assert.equal(integerToWords(15n), 'fifteen');
    assert.equal(integerToWords(18n), 'eighteen');
    assert.equal(integerToWords(19n), 'nineteen');
  });

  it('hyphenates compound numbers (twenty-one, ninety-nine)', () => {
    assert.equal(integerToWords(21n), 'twenty-one');
    assert.equal(integerToWords(42n), 'forty-two');
    assert.equal(integerToWords(99n), 'ninety-nine');
    assert.equal(integerToWords(1234n), 'one thousand two hundred thirty-four');
  });

  it('spells decimal digits individually in cardinal mode', () => {
    const res = spellNumber('1.50', { mode: 'cardinal', casing: 'lower' });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.text, 'one point five zero');
  });
});

describe('number-to-words: singular & plural currency units', () => {
  it('handles 1 dollar and 1 cent', () => {
    const res = spellNumber('1.01', { mode: 'currency', currency: 'USD', casing: 'lower' });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.text, 'one dollar and one cent');
  });

  it('handles singular GBP penny vs plural pence', () => {
    const one = spellNumber('1.01', { mode: 'currency', currency: 'GBP', casing: 'lower' });
    assert.equal(one.ok, true);
    if (one.ok) assert.equal(one.text, 'one pound and one penny');

    const many = spellNumber('2.50', { mode: 'currency', currency: 'GBP', casing: 'lower' });
    assert.equal(many.ok, true);
    if (many.ok) assert.equal(many.text, 'two pounds and fifty pence');
  });

  it('handles singular dollar in check mode for exactly 1.00', () => {
    const one = spellNumber('1.00', { mode: 'check', currency: 'USD' });
    assert.equal(one.ok, true);
    if (one.ok) assert.equal(one.text, 'One and 00/100 dollar');

    const onePlus = spellNumber('1.56', { mode: 'check', currency: 'USD' });
    assert.equal(onePlus.ok, true);
    if (onePlus.ok) assert.equal(onePlus.text, 'One and 56/100 dollars');
  });

  it('supports optional "only" suffix and trailing guard stars', () => {
    const res = spellNumber('1234.56', {
      mode: 'check',
      currency: 'USD',
      addOnly: true,
      addGuard: true,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(
      res.text,
      'One thousand two hundred thirty-four and 56/100 dollars only *****',
    );
  });
});

describe('number-to-words: British "and" phrasing', () => {
  it('inserts "and" before tens/units in hundreds and after larger scales', () => {
    assert.equal(
      integerToWords(1234n, true),
      'one thousand two hundred and thirty-four',
    );
    assert.equal(integerToWords(1001n, true), 'one thousand and one');
    assert.equal(integerToWords(1000n, true), 'one thousand');

    const check = spellNumber('1234.56', { mode: 'check', useAnd: true });
    assert.equal(check.ok, true);
    if (check.ok) {
      assert.equal(
        check.text,
        'One thousand two hundred and thirty-four and 56/100 dollars',
      );
    }
  });
});

describe('number-to-words: negative numbers', () => {
  it('handles negative cardinal and check amounts', () => {
    const card = spellNumber('-42', { mode: 'cardinal', casing: 'lower' });
    assert.equal(card.ok, true);
    if (card.ok) {
      assert.equal(card.text, 'minus forty-two');
      assert.equal(card.isNegative, true);
    }

    const check = spellNumber('-$1,234.56', { mode: 'check', currency: 'USD' });
    assert.equal(check.ok, true);
    if (check.ok) {
      assert.equal(
        check.text,
        'Minus one thousand two hundred thirty-four and 56/100 dollars',
      );
      assert.equal(check.numericFormatted, '-$1,234.56');
      assert.ok(check.warnings.includes('negative_check'));
    }

    const negZero = spellNumber('-0', { mode: 'cardinal', casing: 'lower' });
    assert.equal(negZero.ok, true);
    if (negZero.ok) {
      assert.equal(negZero.text, 'zero');
      assert.equal(negZero.isNegative, false);
    }

    const negZeroDec = spellNumber('-0.00', { mode: 'cardinal', casing: 'lower' });
    assert.equal(negZeroDec.ok, true);
    if (negZeroDec.ok) {
      assert.equal(negZeroDec.text, 'zero point zero zero');
      assert.equal(negZeroDec.isNegative, false);
    }
  });
});

describe('number-to-words: BigInt large numbers', () => {
  it('spells trillion accurately', () => {
    const res = spellNumber('1000000000000', { mode: 'cardinal', casing: 'lower' });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.text, 'one trillion');
  });

  it('preserves exact digits up to 10^39 - 1 (999 undecillion) without floating-point loss', () => {
    const oneUndec = spellNumber((10n ** 36n).toString(), { mode: 'cardinal', casing: 'lower' });
    assert.equal(oneUndec.ok, true);
    if (oneUndec.ok) assert.equal(oneUndec.text, 'one undecillion');

    const exact = MAX_INTEGER.toString();
    const res = spellNumber(exact, { mode: 'cardinal', casing: 'lower' });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.ok(res.text.startsWith('nine hundred ninety-nine undecillion'));
    assert.ok(res.text.endsWith('nine hundred ninety-nine'));
  });
});

describe('number-to-words: ordinals', () => {
  it('spells 1st, 2nd, 3rd, 12th, 21st, 100th, and 1234th', () => {
    const cases: Array<[string, string, string]> = [
      ['1', 'first', '1st'],
      ['2', 'second', '2nd'],
      ['3', 'third', '3rd'],
      ['12', 'twelfth', '12th'],
      ['21', 'twenty-first', '21st'],
      ['100', 'one hundredth', '100th'],
      ['1234', 'one thousand two hundred thirty-fourth', '1,234th'],
    ];

    for (const [input, expectedWord, expectedShort] of cases) {
      const res = spellNumber(input, { mode: 'ordinal', casing: 'lower' });
      assert.equal(res.ok, true, `Failed for ${input}`);
      if (!res.ok) continue;
      assert.equal(res.text, expectedWord, `Word mismatch for ${input}`);
      assert.equal(res.ordinalShort, expectedShort, `Short mismatch for ${input}`);
    }
  });

  it('warns when decimals are present in ordinal mode', () => {
    const res = spellNumber('21.75', { mode: 'ordinal', casing: 'lower' });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.text, 'twenty-first');
    assert.ok(res.warnings.includes('decimals_ignored'));
  });
});

describe('number-to-words: casing modes & decimal rounding', () => {
  it('supports sentence, title, lower, and upper casing', () => {
    const sentence = spellNumber('1234.56', { casing: 'sentence' });
    const title = spellNumber('1234.56', { casing: 'title' });
    const lower = spellNumber('1234.56', { casing: 'lower' });
    const upper = spellNumber('1234.56', { casing: 'upper' });

    assert.equal(sentence.ok && sentence.text, 'One thousand two hundred thirty-four and 56/100 dollars');
    assert.equal(title.ok && title.text, 'One Thousand Two Hundred Thirty-Four and 56/100 Dollars');
    assert.equal(lower.ok && lower.text, 'one thousand two hundred thirty-four and 56/100 dollars');
    assert.equal(upper.ok && upper.text, 'ONE THOUSAND TWO HUNDRED THIRTY-FOUR AND 56/100 DOLLARS');
  });

  it('rounds half-up or truncates decimals beyond 2 places', () => {
    const rounded = spellNumber('1.999', { mode: 'check', roundDecimals: true });
    assert.equal(rounded.ok, true);
    if (rounded.ok) {
      assert.equal(rounded.text, 'Two and 00/100 dollars');
      assert.ok(rounded.warnings.includes('rounded'));
    }

    const truncated = spellNumber('1.999', { mode: 'check', roundDecimals: false });
    assert.equal(truncated.ok, true);
    if (truncated.ok) {
      assert.equal(truncated.text, 'One and 99/100 dollars');
      assert.ok(truncated.warnings.includes('truncated'));
    }
  });
});

describe('number-to-words: invalid & over-limit inputs', () => {
  it('rejects empty and invalid inputs cleanly', () => {
    assert.deepEqual(spellNumber(''), { ok: false, error: 'empty' });
    assert.deepEqual(spellNumber('   '), { ok: false, error: 'empty' });
    assert.deepEqual(spellNumber('abc'), { ok: false, error: 'invalid' });
    assert.deepEqual(spellNumber('12.3.4'), { ok: false, error: 'invalid' });
    assert.deepEqual(spellNumber('--5'), { ok: false, error: 'invalid' });
    assert.deepEqual(spellNumber('-'), { ok: false, error: 'invalid' });
    assert.deepEqual(spellNumber('.'), { ok: false, error: 'invalid' });
    assert.deepEqual(spellNumber('$$100'), { ok: false, error: 'invalid' });
  });

  it('rejects numbers exceeding 10^39 - 1 directly and after rounding carry', () => {
    const over = (MAX_INTEGER + 1n).toString();
    assert.deepEqual(spellNumber(over), { ok: false, error: 'too_large' });

    const carryOver = `${MAX_INTEGER.toString()}.999`;
    assert.deepEqual(spellNumber(carryOver, { mode: 'check', roundDecimals: true }), {
      ok: false,
      error: 'too_large',
    });
  });
});
