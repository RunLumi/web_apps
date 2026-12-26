import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildBreakdownCsv,
  calculateMolarMass,
  ELEMENT_MAP,
  ELEMENTS,
  formatConverterValue,
  FORMULA_PRESETS,
  gramsToMoles,
  MAX_FORMULA_LENGTH,
  molesToGrams,
} from '../src/apps/molar-mass-calculator/molar.ts';
import { ELEMENT_NAMES, localizeElements } from '../src/apps/molar-mass-calculator/elementNames.ts';
import { csvLayoutFor } from '../src/lib/i18n/format.ts';

function approxEqual(actual: number, expected: number, tolerance = 1e-3): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

describe('periodic table data', () => {
  it('contains all 118 unique IUPAC elements with sequential atomic numbers', () => {
    assert.equal(ELEMENTS.length, 118);
    assert.equal(ELEMENT_MAP.size, 118);

    for (let i = 0; i < ELEMENTS.length; i++) {
      const el = ELEMENTS[i];
      assert.equal(el.number, i + 1);
      assert.ok(/^[A-Z][a-z]?$/.test(el.symbol), `Invalid symbol: ${el.symbol}`);
      assert.ok(el.name.length > 0);
      assert.ok(Number.isFinite(el.mass) && el.mass > 0);
    }

    assert.equal(ELEMENT_MAP.get('H')?.mass, 1.008);
    assert.equal(ELEMENT_MAP.get('C')?.mass, 12.011);
    assert.equal(ELEMENT_MAP.get('N')?.mass, 14.007);
    assert.equal(ELEMENT_MAP.get('O')?.mass, 15.999);
    assert.equal(ELEMENT_MAP.get('Na')?.mass, 22.99);
    assert.equal(ELEMENT_MAP.get('S')?.mass, 32.06);
    assert.equal(ELEMENT_MAP.get('Cl')?.mass, 35.45);
    assert.equal(ELEMENT_MAP.get('Ca')?.mass, 40.078);
    assert.equal(ELEMENT_MAP.get('Fe')?.mass, 55.845);
    assert.equal(ELEMENT_MAP.get('Cu')?.mass, 63.546);
    assert.equal(ELEMENT_MAP.get('Au')?.mass, 196.967);
    assert.equal(ELEMENT_MAP.get('Og')?.number, 118);
  });
});

describe('calculateMolarMass valid formulas', () => {
  it('calculates water (H2O) exact breakdown and percentages', () => {
    const res = calculateMolarMass('H2O');
    if (!res.ok) assert.fail(res.error);

    approxEqual(res.molarMass, 18.015, 1e-6);
    assert.equal(res.totalAtoms, 3);
    assert.equal(res.empiricalFormula, 'H2O');
    assert.equal(res.normalizedFormula, 'H2O');
    assert.equal(res.elements.length, 2);

    const [h, o] = res.elements;
    assert.equal(h.symbol, 'H');
    assert.equal(h.count, 2);
    approxEqual(h.subtotal, 2.016, 1e-6);
    approxEqual(h.percent, 11.1907, 1e-3);

    assert.equal(o.symbol, 'O');
    assert.equal(o.count, 1);
    approxEqual(o.subtotal, 15.999, 1e-6);
    approxEqual(o.percent, 88.8093, 1e-3);
  });

  it('calculates glucose (C6H12O6) with empirical reduction to CH2O', () => {
    const res = calculateMolarMass('C6H12O6');
    if (!res.ok) assert.fail(res.error);

    approxEqual(res.molarMass, 180.156, 1e-6);
    assert.equal(res.totalAtoms, 24);
    assert.equal(res.empiricalFormula, 'CH2O');

    const bySym = new Map(res.elements.map((el) => [el.symbol, el]));
    approxEqual(bySym.get('C')!.percent, 40.002, 1e-2);
    approxEqual(bySym.get('H')!.percent, 6.714, 1e-2);
    approxEqual(bySym.get('O')!.percent, 53.284, 1e-2);
  });

  it('handles parentheses in Ca(OH)2 and Al2(SO4)3', () => {
    const ca = calculateMolarMass('Ca(OH)2');
    if (!ca.ok) assert.fail(ca.error);
    approxEqual(ca.molarMass, 74.092, 1e-6);
    assert.equal(ca.totalAtoms, 5);

    const al = calculateMolarMass('Al2(SO4)3');
    if (!al.ok) assert.fail(al.error);
    approxEqual(al.molarMass, 342.132, 1e-6);
    assert.equal(al.totalAtoms, 17);
  });

  it('handles nested brackets in Fe4[Fe(CN)6]3', () => {
    const res = calculateMolarMass('Fe4[Fe(CN)6]3');
    if (!res.ok) assert.fail(res.error);

    approxEqual(res.molarMass, 859.239, 1e-6);
    assert.equal(res.totalAtoms, 43);
    assert.equal(res.empiricalFormula, 'C18Fe7N18');

    const bySym = new Map(res.elements.map((el) => [el.symbol, el]));
    assert.equal(bySym.get('Fe')?.count, 7);
    assert.equal(bySym.get('C')?.count, 18);
    assert.equal(bySym.get('N')?.count, 18);
  });

  it('handles hydrate notation with middle dot, period, bullet, and asterisk', () => {
    for (const formula of ['CuSO4·5H2O', 'CuSO4.5H2O', 'CuSO4*5H2O', 'CuSO4 • 5H2O']) {
      const res = calculateMolarMass(formula);
      if (!res.ok) assert.fail(`${formula}: ${res.error}`);
      approxEqual(res.molarMass, 249.677, 1e-6);
      assert.equal(res.totalAtoms, 21);
      assert.equal(res.normalizedFormula, 'CuSO4·5H2O');

      const bySym = new Map(res.elements.map((el) => [el.symbol, el]));
      assert.equal(bySym.get('Cu')?.count, 1);
      assert.equal(bySym.get('S')?.count, 1);
      assert.equal(bySym.get('O')?.count, 9);
      assert.equal(bySym.get('H')?.count, 10);
    }
  });

  it('handles leading coefficients and Unicode subscripts', () => {
    const res = calculateMolarMass('2H₂O');
    if (!res.ok) assert.fail(res.error);
    approxEqual(res.molarMass, 36.03, 1e-6);
    assert.equal(res.totalAtoms, 6);
    assert.equal(res.empiricalFormula, 'H2O');

    const ca = calculateMolarMass('3Ca(OH)2');
    if (!ca.ok) assert.fail(ca.error);
    approxEqual(ca.molarMass, 222.276, 1e-6);
  });

  it('handles caffeine and all presets', () => {
    for (const preset of FORMULA_PRESETS) {
      const res = calculateMolarMass(preset.formula);
      if (!res.ok) assert.fail(`${preset.id}: ${res.error}`);
      assert.ok(res.molarMass > 0);
    }

    const caffeine = calculateMolarMass('C8H10N4O2');
    if (!caffeine.ok) assert.fail(caffeine.error);
    approxEqual(caffeine.molarMass, 194.194, 1e-6);
    assert.equal(caffeine.empiricalFormula, 'C4H5N2O');
  });

  it('supports curly braces and single element formulas', () => {
    const au = calculateMolarMass('Au');
    if (!au.ok) assert.fail(au.error);
    approxEqual(au.molarMass, 196.967, 1e-6);
    assert.equal(au.totalAtoms, 1);
    assert.equal(au.empiricalFormula, 'Au');
    approxEqual(au.elements[0].percent, 100, 1e-6);

    const curly = calculateMolarMass('K2{Fe(CN)6}');
    if (!curly.ok) assert.fail(curly.error);
    approxEqual(curly.molarMass, 290.149, 1e-6);
  });
});

describe('calculateMolarMass error handling', () => {
  it('rejects empty or whitespace-only formulas', () => {
    for (const input of ['', '   \t  ']) {
      const res = calculateMolarMass(input);
      assert.equal(res.ok, false);
      if (!res.ok) assert.equal(res.code, 'empty');
    }
  });

  it('rejects unknown elements', () => {
    const res = calculateMolarMass('Hx2O');
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.code, 'unknownElement');
      assert.equal(res.detail, 'Hx');
    }
  });

  it('rejects unmatched and mismatched brackets', () => {
    const unclosed = calculateMolarMass('Ca(OH2');
    assert.equal(unclosed.ok, false);
    if (!unclosed.ok) assert.equal(unclosed.code, 'unmatchedParen');

    const extraClose = calculateMolarMass('CaOH)2');
    assert.equal(extraClose.ok, false);
    if (!extraClose.ok) assert.equal(extraClose.code, 'unmatchedParen');

    const mismatch = calculateMolarMass('Fe4[Fe(CN)6)3');
    assert.equal(mismatch.ok, false);
    if (!mismatch.ok) assert.equal(mismatch.code, 'mismatchedParen');
  });

  it('rejects empty groups and zero multipliers', () => {
    const emptyGroup = calculateMolarMass('Ca()2');
    assert.equal(emptyGroup.ok, false);
    if (!emptyGroup.ok) assert.equal(emptyGroup.code, 'emptyGroup');

    const zeroEl = calculateMolarMass('H0O');
    assert.equal(zeroEl.ok, false);
    if (!zeroEl.ok) assert.equal(zeroEl.code, 'zeroMultiplier');

    const zeroCoeff = calculateMolarMass('0H2O');
    assert.equal(zeroCoeff.ok, false);
    if (!zeroCoeff.ok) assert.equal(zeroCoeff.code, 'zeroMultiplier');

    const zeroGroup = calculateMolarMass('Ca(OH)0');
    assert.equal(zeroGroup.ok, false);
    if (!zeroGroup.ok) assert.equal(zeroGroup.code, 'zeroMultiplier');
  });

  it('rejects empty hydrate segments, invalid characters, and overly long inputs', () => {
    for (const bad of ['.H2O', 'H2O.', 'CuSO4..5H2O', '5']) {
      const res = calculateMolarMass(bad);
      assert.equal(res.ok, false);
      if (!res.ok) assert.equal(res.code, 'emptySegment');
    }

    const badChar = calculateMolarMass('H2O+NaCl');
    assert.equal(badChar.ok, false);
    if (!badChar.ok) assert.equal(badChar.code, 'invalidCharacter');

    const tooLong = calculateMolarMass('H'.repeat(MAX_FORMULA_LENGTH + 1));
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.code, 'tooLong');

    const deep = calculateMolarMass(`${'('.repeat(40)}H${')'.repeat(40)}`);
    assert.equal(deep.ok, false);
    if (!deep.ok) assert.equal(deep.code, 'maxDepth');
  });

  it('accepts the 10,000 multiplier limit and rejects 10,001 (the range the form text states)', () => {
    const atLimit = calculateMolarMass('H10000');
    if (!atLimit.ok) assert.fail(atLimit.error);
    assert.equal(atLimit.totalAtoms, 10000);

    const overLimit = calculateMolarMass('H10001');
    assert.equal(overLimit.ok, false);
    if (!overLimit.ok) assert.equal(overLimit.code, 'invalidNumber');
  });
});

describe('grams and moles converter', () => {
  it('converts accurately in both directions', () => {
    approxEqual(gramsToMoles(18.015, 18.015)!, 1, 1e-9);
    approxEqual(gramsToMoles(90.078, 180.156)!, 0.5, 1e-9);
    approxEqual(molesToGrams(2, 18.015)!, 36.03, 1e-9);
    approxEqual(gramsToMoles(0, 18.015)!, 0, 1e-9);
    approxEqual(molesToGrams(0, 18.015)!, 0, 1e-9);
  });

  it('returns null for negative or non-finite inputs', () => {
    assert.equal(gramsToMoles(-1, 18.015), null);
    assert.equal(molesToGrams(-0.5, 18.015), null);
    assert.equal(gramsToMoles(Number.NaN, 18.015), null);
    assert.equal(gramsToMoles(10, 0), null);
    assert.equal(molesToGrams(10, Number.POSITIVE_INFINITY), null);
  });
});

describe('CSV export', () => {
  it('formats elemental breakdown as valid CSV with localized headers', () => {
    const res = calculateMolarMass('H2O');
    if (!res.ok) assert.fail(res.error);

    const csv = buildBreakdownCsv(res, {
      symbol: 'Symbol',
      element: 'Element',
      count: 'Count',
      atomicMass: 'Atomic mass, g/mol',
      subtotal: 'Subtotal',
      massPercent: 'Mass %',
    });

    const lines = csv.split('\n');
    assert.equal(lines.length, 3);
    assert.equal(lines[0], 'Symbol,Element,Count,"Atomic mass, g/mol",Subtotal,Mass %');
    assert.equal(lines[1], 'H,Hydrogen,2,1.0080,2.0160,11.19');
    assert.equal(lines[2], 'O,Oxygen,1,15.9990,15.9990,88.81');
  });

  it('uses semicolons and decimal commas for locales whose spreadsheets expect them', () => {
    const res = calculateMolarMass('H2O');
    if (!res.ok) assert.fail(res.error);

    const csv = buildBreakdownCsv(
      res,
      {
        symbol: 'Symbole',
        element: 'Élément',
        count: 'Nombre',
        atomicMass: 'Masse atomique; g/mol',
        subtotal: 'Sous-total',
        massPercent: '% massique',
      },
      csvLayoutFor('fr'),
    );

    const lines = csv.split('\n');
    assert.equal(lines[0], 'Symbole;Élément;Nombre;"Masse atomique; g/mol";Sous-total;% massique');
    assert.equal(lines[1], 'H;Hydrogen;2;1,0080;2,0160;11,19');
    assert.equal(lines[2], 'O;Oxygen;1;15,9990;15,9990;88,81');
  });
});

describe('localized element names', () => {
  it('has 118 distinct names in every list', () => {
    for (const [lang, names] of Object.entries(ELEMENT_NAMES)) {
      assert.equal(names.length, 118, lang);
      assert.equal(new Set(names).size, 118, lang);
    }
  });

  it('names rows in the page language and falls back to the symbol', () => {
    const res = calculateMolarMass('H2WOg');
    if (!res.ok) assert.fail(res.error);
    const names = (lang: Parameters<typeof localizeElements>[0]) =>
      localizeElements(lang, res.elements).map((el) => el.name);

    assert.deepEqual(names('en'), ['Hydrogen', 'Tungsten', 'Oganesson']);
    assert.deepEqual(names('vi'), ['Hydrogen', 'Tungsten', 'Oganesson']);
    assert.deepEqual(names('nl'), ['Waterstof', 'Wolfraam', 'Oganesson']);
    assert.deepEqual(names('ko'), ['수소', '텅스텐', '오가네손']);
    assert.deepEqual(names('zh-hans'), ['氢', '钨', '鿫']);
    assert.deepEqual(names('zh-hant'), ['氫', '鎢', '鿫']);
    assert.deepEqual(names('pt-pt'), ['Hidrogénio', 'Tungsténio', 'Oganésson']);
    assert.deepEqual(names('es-419'), ['Hidrógeno', 'Tungsteno', 'Oganesón']);
    assert.deepEqual(names('th'), ['H', 'W', 'Og']);
  });
});

describe('converter input text', () => {
  it('keeps tiny positive amounts visible and rounds larger ones to six decimals', () => {
    assert.equal(formatConverterValue(gramsToMoles(0.000001, 18.015)!), '5.55093e-8');
    assert.equal(formatConverterValue(10 / 18.015), '0.555093');
    assert.equal(formatConverterValue(180.1560004), '180.156');
    assert.equal(formatConverterValue(0), '0');
    assert.equal(formatConverterValue(Number.POSITIVE_INFINITY), '');
  });
});

describe('full-width input', () => {
  it('reads formulas typed with a CJK input method', () => {
    for (const formula of ['Ｃａ（ＯＨ）２', 'Ca（OH）2']) {
      const res = calculateMolarMass(formula);
      if (!res.ok) assert.fail(res.error);
      assert.equal(res.normalizedFormula, 'Ca(OH)2');
    }
    const hydrate = calculateMolarMass('CuSO4・5H2O');
    if (!hydrate.ok) assert.fail(hydrate.error);
    assert.equal(hydrate.normalizedFormula, 'CuSO4·5H2O');
  });
});
