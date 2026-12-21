import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_EXPRESSION_LENGTH,
  MAX_PAREN_DEPTH,
  analyzeExpression,
  buildEquivalenceTableData,
  buildSingleTableData,
  checkEquivalence,
  exportToCsv,
  exportToLatex,
  exportToMarkdown,
  formatBoolValue,
  parseExpression,
  quineMcCluskey,
} from '../src/apps/boolean-truth-table-generator/boolean.ts';

describe('boolean-truth-table-generator', () => {
  it('verifies the worked example (A ∧ B) ∨ (¬A ∧ C)', () => {
    const res = analyzeExpression('(A & B) | (!A & C)');
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.deepEqual(res.data.variables, ['A', 'B', 'C']);
    assert.equal(res.data.rowCount, 8);
    assert.equal(res.data.trueCount, 4);
    assert.equal(res.data.falseCount, 4);
    assert.equal(res.data.classification, 'contingency');
    assert.deepEqual(res.data.minterms, [1, 3, 6, 7]);
    assert.deepEqual(res.data.maxterms, [0, 2, 4, 5]);
    assert.equal(res.data.mintermNotation, 'Σm(1, 3, 6, 7)');
    assert.equal(res.data.maxtermNotation, 'ΠM(0, 2, 4, 5)');

    assert.equal(res.data.minimizedSop.primeImplicantCount, 3);
    assert.equal(res.data.minimizedSop.essentialCount, 2);
    assert.equal(res.data.minimizedSop.literalCount, 4);
    assert.equal(res.data.minimizedSop.expression, '(¬A ∧ C) ∨ (A ∧ B)');

    assert.ok(res.data.canonicalDnf.includes('¬A ∧ ¬B ∧ C'));
    assert.ok(res.data.canonicalCnf.includes('A ∨ B ∨ C'));
    assert.ok(res.data.subExpressions.length >= 3);
  });

  it('accepts all programmer and discrete-math operator notations', () => {
    const equivalents: Array<[string, string]> = [
      ['!A', '¬A'],
      ['~A', 'NOT A'],
      ['A & B', 'A && B'],
      ['A ∧ B', 'A * B'],
      ['A · B', 'A AND B'],
      ['A | B', 'A || B'],
      ['A ∨ B', 'A + B'],
      ['A OR B', 'A | B'],
      ['A ^ B', 'A ⊕ B'],
      ['A XOR B', '(A & !B) | (!A & B)'],
      ['A NAND B', '!(A & B)'],
      ['A NOR B', '!(A | B)'],
      ['A XNOR B', '!(A ^ B)'],
      ['A -> B', 'A => B'],
      ['A → B', 'A IMP B'],
      ['A <-> B', 'A <=> B'],
      ['A ↔ B', 'A IFF B'],
      ['true & T & 1', '1'],
      ['false | F | 0', '0'],
    ];

    for (const [a, b] of equivalents) {
      const eq = checkEquivalence(a, b);
      assert.equal(eq.ok, true, `Failed to parse: ${a} vs ${b}`);
      if (!eq.ok) continue;
      assert.equal(eq.data.equivalent, true, `Expected equivalence for ${a} ≡ ${b}`);
    }
  });

  it('enforces operator precedence and right-associative implication', () => {
    // A | B & C === A | (B & C), not (A | B) & C
    const eq1 = checkEquivalence('A | B & C', 'A | (B & C)');
    assert.equal(eq1.ok, true);
    if (eq1.ok) assert.equal(eq1.data.equivalent, true);

    const eq2 = checkEquivalence('A | B & C', '(A | B) & C');
    assert.equal(eq2.ok, true);
    if (eq2.ok) assert.equal(eq2.data.equivalent, false);

    // Implication is right-associative: A -> B -> C === A -> (B -> C)
    const impRight = checkEquivalence('A -> B -> C', 'A -> (B -> C)');
    assert.equal(impRight.ok, true);
    if (impRight.ok) assert.equal(impRight.data.equivalent, true);

    const impLeft = checkEquivalence('A -> B -> C', '(A -> B) -> C');
    assert.equal(impLeft.ok, true);
    if (impLeft.ok) {
      assert.equal(impLeft.data.equivalent, false);
      assert.ok(impLeft.data.counterexamples.length > 0);
    }

    // AND binds tighter than XOR, which binds tighter than OR
    const xorPrec = checkEquivalence('A + B ^ C * D', 'A | (B ^ (C & D))');
    assert.equal(xorPrec.ok, true);
    if (xorPrec.ok) assert.equal(xorPrec.data.equivalent, true);
  });

  it('classifies tautologies, contradictions, contingencies, and constants', () => {
    const taut = analyzeExpression('((A -> B) & (B -> C)) -> (A -> C)');
    assert.equal(taut.ok, true);
    if (taut.ok) {
      assert.equal(taut.data.classification, 'tautology');
      assert.equal(taut.data.trueCount, 8);
      assert.equal(taut.data.minimizedSop.expression, '1');
    }

    const contra = analyzeExpression('A & !A');
    assert.equal(contra.ok, true);
    if (contra.ok) {
      assert.equal(contra.data.classification, 'contradiction');
      assert.equal(contra.data.trueCount, 0);
      assert.equal(contra.data.minimizedSop.expression, '0');
    }

    const constTrue = analyzeExpression('1');
    assert.equal(constTrue.ok, true);
    if (constTrue.ok) {
      assert.equal(constTrue.data.variables.length, 0);
      assert.equal(constTrue.data.rowCount, 1);
      assert.equal(constTrue.data.classification, 'tautology');
      assert.equal(constTrue.data.kmap, null);
    }

    const constFalse = analyzeExpression('false');
    assert.equal(constFalse.ok, true);
    if (constFalse.ok) {
      assert.equal(constFalse.data.classification, 'contradiction');
      assert.equal(constFalse.data.canonicalDnf, '0');
      assert.equal(constFalse.data.canonicalCnf, '0');
    }
  });

  it('minimizes Boolean functions accurately with Quine-McCluskey', () => {
    // 3-variable Majority Gate: Σm(3, 5, 6, 7) -> (A ∧ C) ∨ (A ∧ B) ∨ (B ∧ C)
    const maj = analyzeExpression('(A & B) | (B & C) | (A & C)');
    assert.equal(maj.ok, true);
    if (maj.ok) {
      assert.deepEqual(maj.data.minterms, [3, 5, 6, 7]);
      assert.equal(maj.data.minimizedSop.terms.length, 3);
      assert.equal(maj.data.minimizedSop.literalCount, 6);
      const eq = checkEquivalence('(A & B) | (B & C) | (A & C)', maj.data.minimizedSop.expression);
      assert.equal(eq.ok, true);
      if (eq.ok) assert.equal(eq.data.equivalent, true);
    }

    // 4-variable corner wrap-around: Σm(0, 2, 8, 10) -> ¬B ∧ ¬D
    const wrap = quineMcCluskey(['A', 'B', 'C', 'D'], [0, 2, 8, 10]);
    assert.equal(wrap.terms.length, 1);
    assert.equal(wrap.expression, '¬B ∧ ¬D');
    assert.equal(wrap.essentialCount, 1);
    assert.equal(wrap.literalCount, 2);

    // 4-variable cyclic cover: Σm(0, 1, 5, 7, 8, 10, 14, 15) — every PI covers 2 minterms
    const cyclic = quineMcCluskey(['A', 'B', 'C', 'D'], [0, 1, 5, 7, 8, 10, 14, 15]);
    assert.equal(cyclic.terms.length, 4);
    const covered = new Set<number>();
    for (const t of cyclic.terms) {
      for (const m of t.minterms) covered.add(m);
    }
    assert.deepEqual(Array.from(covered).sort((a, b) => a - b), [0, 1, 5, 7, 8, 10, 14, 15]);

    // Full-adder carry: (A & B) | (Cin & (A ^ B))
    const carry = analyzeExpression('(A & B) | (Cin & (A ^ B))');
    assert.equal(carry.ok, true);
    if (carry.ok) {
      assert.equal(carry.data.trueCount, 4);
      assert.equal(carry.data.minimizedSop.terms.length, 3);
      assert.equal(carry.data.minimizedSop.literalCount, 6);
    }

    // 8-variable parity (128 minterms) completes cleanly (skip F since F is constant false)
    const xor8 = analyzeExpression('A ^ B ^ C ^ D ^ E ^ G ^ H ^ I');
    assert.equal(xor8.ok, true);
    if (xor8.ok) {
      assert.equal(xor8.data.variables.length, 8);
      assert.equal(xor8.data.rowCount, 256);
      assert.equal(xor8.data.trueCount, 128);
      assert.equal(xor8.data.minimizedSop.essentialCount, 128);
    }
  });

  it('builds Gray-code Karnaugh maps for 2, 3, and 4 variables only', () => {
    const k1 = analyzeExpression('!A');
    assert.equal(k1.ok, true);
    if (k1.ok) assert.equal(k1.data.kmap, null);

    const k2 = analyzeExpression('A | B');
    assert.equal(k2.ok, true);
    if (k2.ok && k2.data.kmap) {
      assert.deepEqual(k2.data.kmap.rowLabels, ['0', '1']);
      assert.deepEqual(k2.data.kmap.colLabels, ['0', '1']);
      assert.equal(k2.data.kmap.grid[0][0].value, false);
      assert.equal(k2.data.kmap.grid[1][1].value, true);
    }

    const k3 = analyzeExpression('(A & B) | (!A & C)');
    assert.equal(k3.ok, true);
    if (k3.ok && k3.data.kmap) {
      assert.equal(k3.data.kmap.rowVarLabel, 'A');
      assert.equal(k3.data.kmap.colVarLabel, 'BC');
      assert.deepEqual(k3.data.kmap.colLabels, ['00', '01', '11', '10']);
      // Gray-code order for row 0 (A=0): m0, m1, m3, m2
      assert.deepEqual(
        k3.data.kmap.grid[0].map((c) => c.minterm),
        [0, 1, 3, 2],
      );
      // Gray-code order for row 1 (A=1): m4, m5, m7, m6
      assert.deepEqual(
        k3.data.kmap.grid[1].map((c) => c.minterm),
        [4, 5, 7, 6],
      );
    }

    const k4 = analyzeExpression('A & B & C & D');
    assert.equal(k4.ok, true);
    if (k4.ok && k4.data.kmap) {
      assert.deepEqual(k4.data.kmap.rowLabels, ['00', '01', '11', '10']);
      assert.deepEqual(k4.data.kmap.colLabels, ['00', '01', '11', '10']);
      assert.equal(k4.data.kmap.grid[2][2].minterm, 15);
      assert.equal(k4.data.kmap.grid[2][2].value, true);
    }

    const k5 = analyzeExpression('A & B & C & D & E');
    assert.equal(k5.ok, true);
    if (k5.ok) assert.equal(k5.data.kmap, null);
  });

  it('checks logical equivalence, entailment, and finds exact counterexamples', () => {
    const deMorgan = checkEquivalence('!(A & B)', '!A | !B');
    assert.equal(deMorgan.ok, true);
    if (deMorgan.ok) {
      assert.equal(deMorgan.data.equivalent, true);
      assert.equal(deMorgan.data.counterexamples.length, 0);
      assert.equal(deMorgan.data.aEntailsB, true);
      assert.equal(deMorgan.data.bEntailsA, true);
    }

    const entail = checkEquivalence('A & B', 'A');
    assert.equal(entail.ok, true);
    if (entail.ok) {
      assert.equal(entail.data.equivalent, false);
      assert.equal(entail.data.aEntailsB, true);
      assert.equal(entail.data.bEntailsA, false);
      assert.equal(entail.data.counterexamples.length, 1);
      assert.equal(entail.data.counterexamples[0].index, 2); // A=1, B=0
    }
  });

  it('exports valid CSV, Markdown, and LaTeX tables', () => {
    assert.equal(formatBoolValue(true, 'tf'), 'T');
    assert.equal(formatBoolValue(false, '10'), '0');
    assert.equal(formatBoolValue(true, 'check'), '✓');
    assert.equal(formatBoolValue(false, 'check'), '✗');

    const res = analyzeExpression('A & B');
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const table = buildSingleTableData(res.data, '10', false);
    const csv = exportToCsv(table);
    assert.equal(csv.split('\n').length, 5);
    assert.ok(csv.startsWith('A,B,A ∧ B'));

    const md = exportToMarkdown(table);
    assert.ok(md.includes('| :---: | :---: | :---: |'));

    const tex = exportToLatex(table, res.data.variables.length);
    assert.ok(tex.includes('\\begin{array}{cc|c}'));
    assert.ok(tex.includes('\\land'));
    assert.ok(tex.includes('\\end{array}'));

    const eq = checkEquivalence('A', 'B');
    assert.equal(eq.ok, true);
    if (!eq.ok) return;
    const eqTable = buildEquivalenceTableData(eq.data, 'tf', {
      exprA: 'A',
      exprB: 'B',
      status: 'Match',
      match: 'Yes',
      mismatch: 'No',
    });
    assert.ok(exportToCsv(eqTable).includes('No'));
  });

  it('rejects invalid expressions and enforces strict bounds', () => {
    const cases: Array<[string, string]> = [
      ['', 'empty'],
      ['   ', 'empty'],
      ['A &', 'missingOperand'],
      ['(A & B', 'unbalancedParen'],
      ['A & B)', 'unbalancedParen'],
      ['A () B', 'unexpectedToken'],
      ['A $ B', 'unexpectedChar'],
      ['A & 2', 'unexpectedChar'],
      ['A & 10', 'unexpectedChar'],
      ['A & B & C & D & E & G & H & I & J', 'tooManyVariables'],
      ['a'.repeat(MAX_EXPRESSION_LENGTH + 1), 'tooLong'],
      ['('.repeat(MAX_PAREN_DEPTH + 2) + 'A' + ')'.repeat(MAX_PAREN_DEPTH + 2), 'maxDepth'],
    ];

    for (const [expr, expectedError] of cases) {
      const r = expectedError === 'tooManyVariables' ? analyzeExpression(expr) : parseExpression(expr);
      assert.equal(r.ok, false, `Expected failure for "${expr.slice(0, 30)}"`);
      if (!r.ok) {
        assert.equal(r.error, expectedError, `Wrong error for "${expr.slice(0, 30)}"`);
      }
    }
  });
});
