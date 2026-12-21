import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLadderCsv,
  buildLadderTsv,
  buildRatioLadder,
  compareRatios,
  divideByRatio,
  gcdBigInt,
  lcmBigInt,
  parseRational,
  PRESET_ORDER,
  PRESETS,
  ratToFractionString,
  ratToNumber,
  simplifyRatio,
  solveProportion,
} from '../src/apps/ratio-proportion-solver/proportion.ts';

describe('rational & bigint helpers', () => {
  it('computes gcd and lcm accurately', () => {
    assert.equal(gcdBigInt(12n, 18n), 6n);
    assert.equal(gcdBigInt(-24n, 36n), 12n);
    assert.equal(lcmBigInt(4n, 6n), 12n);
    assert.equal(lcmBigInt(0n, 5n), 0n);
  });

  it('parses integers, decimals, scientific notation, and fractions', () => {
    const d = parseRational('1.25');
    assert.equal(d.ok, true);
    if (d.ok) assert.equal(ratToFractionString(d.value), '5/4');

    const neg = parseRational(' -0.5 ');
    assert.equal(neg.ok, true);
    if (neg.ok) assert.equal(ratToFractionString(neg.value), '-1/2');

    const sci = parseRational('1.5e-2');
    assert.equal(sci.ok, true);
    if (sci.ok) assert.equal(ratToFractionString(sci.value), '3/200');

    const frac = parseRational('3/4');
    assert.equal(frac.ok, true);
    if (frac.ok) assert.equal(ratToNumber(frac.value), 0.75);
  });

  it('rejects invalid, out-of-bounds, and too-many-decimal inputs', () => {
    assert.deepEqual(parseRational(''), { ok: false, error: 'empty' });
    assert.deepEqual(parseRational('abc'), { ok: false, error: 'invalid_number' });
    assert.deepEqual(parseRational('1/0'), { ok: false, error: 'division_by_zero' });
    assert.deepEqual(parseRational('1e15'), { ok: false, error: 'out_of_bounds' });
    assert.deepEqual(parseRational('0.12345678901'), { ok: false, error: 'too_many_decimals' });
  });
});

describe('solveProportion', () => {
  it('solves the worked 16:9 screen scaling example exactly', () => {
    const res = solveProportion({ A: '16', B: '9', C: '1920', D: '' });
    assert.equal(res.ok, true);
    if (!res.ok || res.data.kind !== 'solved') return;
    assert.equal(res.data.unknown, 'D');
    assert.equal(res.data.solvedFraction, '1080');
    assert.equal(res.data.solvedNum, 1080);
    assert.equal(res.data.isExactInt, true);
    assert.equal(res.data.crossProductNum, 17280);
    assert.equal(res.data.scaleFactorNum, 120);
    assert.equal(res.data.steps.length, 5);
  });

  it('solves for A, B, C, and D individually including fractional results', () => {
    const rA = solveProportion({ A: '', B: '9', C: '1920', D: '1080' });
    assert.equal(rA.ok && rA.data.kind === 'solved' && rA.data.solvedFraction === '16', true);

    const rB = solveProportion({ A: '16', B: '', C: '1920', D: '1080' });
    assert.equal(rB.ok && rB.data.kind === 'solved' && rB.data.solvedFraction === '9', true);

    const rC = solveProportion({ A: '16', B: '9', C: '', D: '1080' });
    assert.equal(rC.ok && rC.data.kind === 'solved' && rC.data.solvedFraction === '1920', true);

    const rFrac = solveProportion({ A: '2', B: '3', C: '5', D: '' });
    assert.equal(rFrac.ok, true);
    if (!rFrac.ok || rFrac.data.kind !== 'solved') return;
    assert.equal(rFrac.data.solvedFraction, '15/2');
    assert.equal(rFrac.data.solvedNum, 7.5);
    assert.equal(rFrac.data.isExactInt, false);
  });

  it('overrides a filled term when target mode selects it explicitly', () => {
    const res = solveProportion({ A: '16', B: '9', C: '1920', D: '999' }, 'D');
    assert.equal(res.ok && res.data.kind === 'solved' && res.data.solvedNum === 1080, true);
  });

  it('verifies true and false proportions with exact cross-product delta', () => {
    const okRes = solveProportion({ A: '16', B: '9', C: '1920', D: '1080' }, 'auto');
    assert.equal(okRes.ok, true);
    if (okRes.ok && okRes.data.kind === 'verified') {
      assert.equal(okRes.data.isEqual, true);
      assert.equal(okRes.data.adNum, 17280);
      assert.equal(okRes.data.bcNum, 17280);
      assert.equal(okRes.data.deltaNum, 0);
    }

    const badRes = solveProportion({ A: '2', B: '3', C: '5', D: '7' }, 'auto');
    assert.equal(badRes.ok, true);
    if (badRes.ok && badRes.data.kind === 'verified') {
      assert.equal(badRes.data.isEqual, false);
      assert.equal(badRes.data.adNum, 14);
      assert.equal(badRes.data.bcNum, 15);
      assert.equal(badRes.data.deltaNum, -1);
    }
  });

  it('guards against too few terms and division by zero', () => {
    const tooFew = solveProportion({ A: '16', B: '', C: '1920', D: '' });
    assert.equal(tooFew.ok, false);
    if (!tooFew.ok) assert.equal(tooFew.error, 'need_three_values');

    const divZero = solveProportion({ A: '0', B: '9', C: '10', D: '' });
    assert.equal(divZero.ok, false);
    if (!divZero.ok) {
      assert.equal(divZero.error, 'division_by_zero');
      assert.equal(divZero.field, 'A');
    }
  });
});

describe('simplifyRatio & compareRatios', () => {
  it('simplifies the worked decimal ratio 1.5 : 2.25 : 3 cleanly', () => {
    const res = simplifyRatio(['1.5', '2.25', '3']);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.data.scaleMultiplier, 4n);
    assert.equal(res.data.gcdValue, 3n);
    assert.equal(res.data.simplifiedLabel, '2 : 3 : 4');
    assert.equal(res.data.compositionAvailable, true);
    assert.equal(res.data.unitFirstLabel, '1 : 1.5 : 2');
  });

  it('simplifies fraction terms and handles negative ratios without composition', () => {
    const frac = simplifyRatio(['3/4', '1/2']);
    assert.equal(frac.ok && frac.data.simplifiedLabel === '3 : 2', true);

    const neg = simplifyRatio(['-4', '6']);
    assert.equal(neg.ok, true);
    if (!neg.ok) return;
    assert.equal(neg.data.simplifiedLabel, '-2 : 3');
    assert.equal(neg.data.compositionAvailable, false);
  });

  it('rejects all-zero or fewer than 2 terms', () => {
    assert.deepEqual(simplifyRatio(['5']), { ok: false, error: 'need_two_terms' });
    assert.deepEqual(simplifyRatio(['0', '0']), { ok: false, error: 'all_zero' });
  });

  it('compares ratios accurately with <, =, and >', () => {
    const eq = compareRatios('16', '9', '1920', '1080');
    assert.equal(eq.ok && eq.data.operator === '=', true);

    const lt = compareRatios('1', '3', '1', '2');
    assert.equal(lt.ok && lt.data.operator === '<', true);

    const gt = compareRatios('5', '3', '3', '2');
    assert.equal(gt.ok && gt.data.operator === '>', true);

    const divZero = compareRatios('1', '0', '2', '3');
    assert.equal(divZero.ok, false);
    if (!divZero.ok) assert.equal(divZero.error, 'division_by_zero');
  });
});

describe('divideByRatio', () => {
  it('splits the worked 1200 across 2 : 3 : 5 exactly', () => {
    const res = divideByRatio(
      '1200',
      [
        { label: 'A', valueRaw: '2' },
        { label: 'B', valueRaw: '3' },
        { label: 'C', valueRaw: '5' },
      ],
      2,
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.data.reconciliationApplied, false);
    assert.deepEqual(
      res.data.shares.map((s) => s.roundedShare),
      [240, 360, 600],
    );
    assert.deepEqual(
      res.data.shares.map((s) => Math.round(s.fractionOfWhole * 100)),
      [20, 30, 50],
    );
  });

  it('reconciles leftover pennies via largest-remainder (Hamilton) method', () => {
    const res = divideByRatio(
      '100',
      [
        { label: 'First', valueRaw: '1' },
        { label: 'Second', valueRaw: '1' },
        { label: 'Third', valueRaw: '1' },
      ],
      2,
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.data.reconciliationApplied, true);
    assert.equal(res.data.remainderUnits, 1);
    const sum = res.data.shares.reduce((acc, s) => acc + Math.round(s.roundedShare * 100), 0);
    assert.equal(sum, 10000);
    assert.deepEqual(
      res.data.shares.map((s) => s.roundedShare),
      [33.34, 33.33, 33.33],
    );
  });

  it('rejects invalid total, negative weights, and all-zero parts', () => {
    assert.equal(
      divideByRatio('0', [{ label: 'A', valueRaw: '1' }, { label: 'B', valueRaw: '2' }]).ok,
      false,
    );
    assert.equal(
      divideByRatio('100', [{ label: 'A', valueRaw: '-1' }, { label: 'B', valueRaw: '2' }]).ok,
      false,
    );
    assert.equal(
      divideByRatio('100', [{ label: 'A', valueRaw: '0' }, { label: 'B', valueRaw: '0' }]).ok,
      false,
    );
  });
});

describe('buildRatioLadder & exports', () => {
  it('builds ladder with sorted custom factor and exports TSV/CSV', () => {
    const res = buildRatioLadder(['16', '9'], '2.5');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const customRows = res.data.rows.filter((r) => r.isCustom);
    assert.equal(customRows.length, 1);
    assert.equal(customRows[0].factorLabel, '×2.5');
    assert.equal(customRows[0].formattedRatio, '40 : 22.5');

    const tsv = buildLadderTsv(res.data);
    assert.match(tsv, /×2\.5\t40\t22\.5/);
    const csv = buildLadderCsv(res.data);
    assert.match(csv, /Factor,Term 1,Term 2,Sum,Ratio/);
  });

  it('validates custom factor bounds', () => {
    const bad = buildRatioLadder(['1', '2'], '-3');
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.error, 'invalid_factor');
  });
});

describe('all real-world presets', () => {
  it('produce valid outputs across all 4 modes', () => {
    for (const id of PRESET_ORDER) {
      const p = PRESETS[id];
      const prop = solveProportion(
        { A: p.proportion.a, B: p.proportion.b, C: p.proportion.c, D: p.proportion.d },
        p.proportion.target,
      );
      assert.equal(prop.ok, true, `Preset ${id} proportion failed`);

      const simp = simplifyRatio(p.simplify.terms);
      assert.equal(simp.ok, true, `Preset ${id} simplify failed`);

      const cmp = compareRatios(
        p.simplify.compareA,
        p.simplify.compareB,
        p.simplify.compareC,
        p.simplify.compareD,
      );
      assert.equal(cmp.ok, true, `Preset ${id} compare failed`);

      const div = divideByRatio(
        p.divide.total,
        p.divide.partValues.map((valueRaw, i) => ({
          label: p.divide.partLabels[i] ?? String(i + 1),
          valueRaw,
        })),
        p.divide.decimals,
      );
      assert.equal(div.ok, true, `Preset ${id} divide failed`);

      const lad = buildRatioLadder(p.ladder.terms, p.ladder.customFactor);
      assert.equal(lad.ok, true, `Preset ${id} ladder failed`);
    }
  });
});
