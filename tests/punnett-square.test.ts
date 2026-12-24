import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  computeCross,
  describeCellPhenotype,
  formatCrossSummary,
  formatRatioAnnouncement,
  gcd,
  gcdArray,
  resolvePhenotypeNames,
  simplifyRatio,
} from '../src/apps/punnett-square/punnett.ts';

test('gcd and ratio reduction work accurately', () => {
  assert.equal(gcd(4, 4), 4);
  assert.equal(gcd(9, 3), 3);
  assert.equal(gcd(12, 8), 4);
  assert.equal(gcd(0, 5), 5);
  assert.equal(gcdArray([4, 4, 4, 4]), 4);
  assert.equal(gcdArray([9, 3, 3, 1]), 1);
  assert.equal(gcdArray([2, 2]), 2);

  assert.deepEqual(simplifyRatio([4, 4, 4, 4]), {
    simplified: [1, 1, 1, 1],
    ratio: '1:1:1:1',
    divisor: 4,
  });
  assert.deepEqual(simplifyRatio([2, 2]), {
    simplified: [1, 1],
    ratio: '1:1',
    divisor: 2,
  });
  assert.deepEqual(simplifyRatio([1, 2, 1]), {
    simplified: [1, 2, 1],
    ratio: '1:2:1',
    divisor: 1,
  });
  assert.deepEqual(simplifyRatio([9, 3, 3, 1]), {
    simplified: [9, 3, 3, 1],
    ratio: '9:3:3:1',
    divisor: 1,
  });
});

test('monohybrid Aa × Aa matches exact worked example', () => {
  const result = computeCross('Aa', 'Aa', 'monohybrid', 'complete');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.totalCells, 4);
  assert.deepEqual(result.parent1Gametes, ['A', 'a']);
  assert.deepEqual(result.parent2Gametes, ['A', 'a']);
  assert.deepEqual(
    result.grid.map((row) => row.map((cell) => cell.genotype)),
    [
      ['AA', 'Aa'],
      ['Aa', 'aa'],
    ],
  );
  assert.equal(result.genotypeRatio, '1:2:1');
  assert.deepEqual(
    result.genotypes.map((g) => [g.genotype, g.count, g.fraction]),
    [
      ['AA', 1, 0.25],
      ['Aa', 2, 0.5],
      ['aa', 1, 0.25],
    ],
  );
  assert.equal(result.phenotypeRatio, '3:1');
  assert.deepEqual(
    result.phenotypes.map((p) => [p.key, p.code, p.count, p.fraction]),
    [
      ['dominant', 'A_', 3, 0.75],
      ['recessive', 'aa', 1, 0.25],
    ],
  );
});

test('monohybrid incomplete dominance yields 1:2:1 phenotype ratio', () => {
  const result = computeCross('Aa', 'Aa', 'monohybrid', 'incomplete');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.dominance, 'incomplete');
  assert.equal(result.genotypeRatio, '1:2:1');
  assert.equal(result.phenotypeRatio, '1:2:1');
  assert.deepEqual(
    result.phenotypes.map((p) => [p.key, p.code, p.count, p.fraction]),
    [
      ['dominant', 'AA', 1, 0.25],
      ['intermediate', 'Aa', 2, 0.5],
      ['recessive', 'aa', 1, 0.25],
    ],
  );
});

test('monohybrid canonicalizes recessive-first input aA to Aa', () => {
  const result = computeCross('aA', ' aA ', 'monohybrid', 'complete');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.parent1.canonical, 'Aa');
  assert.equal(result.parent2.canonical, 'Aa');
  assert.equal(result.genotypeRatio, '1:2:1');
  assert.equal(result.phenotypeRatio, '3:1');
});

test('monohybrid AA × aa and Aa × aa crosses', () => {
  const f1 = computeCross('AA', 'aa', 'monohybrid', 'complete');
  assert.equal(f1.ok, true);
  if (f1.ok) {
    assert.equal(f1.genotypeRatio, '1');
    assert.equal(f1.phenotypeRatio, '1');
    assert.deepEqual(f1.genotypes.map((g) => g.genotype), ['Aa']);
    assert.equal(f1.genotypes[0].fraction, 1);
  }

  const testCross = computeCross('Aa', 'aa', 'monohybrid', 'complete');
  assert.equal(testCross.ok, true);
  if (testCross.ok) {
    assert.equal(testCross.genotypeRatio, '1:1');
    assert.equal(testCross.phenotypeRatio, '1:1');
    assert.deepEqual(
      testCross.genotypes.map((g) => [g.genotype, g.count]),
      [
        ['Aa', 2],
        ['aa', 2],
      ],
    );
  }
});

test('dihybrid AaBb × AaBb produces classic 9:3:3:1 ratio', () => {
  const result = computeCross('AaBb', 'AaBb', 'dihybrid');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.totalCells, 16);
  assert.deepEqual(result.parent1Gametes, ['AB', 'Ab', 'aB', 'ab']);
  assert.deepEqual(result.parent2Gametes, ['AB', 'Ab', 'aB', 'ab']);
  assert.equal(result.genotypes.length, 9);
  assert.equal(result.genotypeRatio, '1:2:1:2:4:2:1:2:1');
  assert.equal(result.phenotypeRatio, '9:3:3:1');
  assert.deepEqual(
    result.phenotypes.map((p) => [p.key, p.code, p.count, p.fraction]),
    [
      ['dom_dom', 'A_B_', 9, 9 / 16],
      ['dom_rec', 'A_bb', 3, 3 / 16],
      ['rec_dom', 'aaB_', 3, 3 / 16],
      ['rec_rec', 'aabb', 1, 1 / 16],
    ],
  );
});

test('dihybrid AaBb × aabb test cross produces 1:1:1:1 ratio', () => {
  const result = computeCross('AaBb', 'aabb', 'dihybrid');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.totalCells, 16);
  assert.equal(result.genotypeRatio, '1:1:1:1');
  assert.equal(result.phenotypeRatio, '1:1:1:1');
  assert.deepEqual(
    result.phenotypes.map((p) => [p.key, p.count, p.fraction]),
    [
      ['dom_dom', 4, 0.25],
      ['dom_rec', 4, 0.25],
      ['rec_dom', 4, 0.25],
      ['rec_rec', 4, 0.25],
    ],
  );
});

test('dihybrid aligns reversed gene order and canonicalizes pairs', () => {
  const result = computeCross('aAbB', 'bBaA', 'dihybrid');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.parent1.canonical, 'AaBb');
  assert.equal(result.parent2.canonical, 'AaBb');
  assert.equal(result.phenotypeRatio, '9:3:3:1');
  assert.equal(result.dominance, 'complete');
});

test('dihybrid ignores incomplete dominance toggle cleanly', () => {
  const result = computeCross('AaBb', 'AaBb', 'dihybrid', 'incomplete');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.dominance, 'complete');
  assert.equal(result.phenotypeRatio, '9:3:3:1');
});

test('invalid inputs return structured error codes', () => {
  assert.deepEqual(computeCross('', 'Aa', 'monohybrid'), {
    ok: false,
    code: 'empty_input',
    field: 'parent1',
  });
  assert.deepEqual(computeCross('Aa', '   ', 'monohybrid'), {
    ok: false,
    code: 'empty_input',
    field: 'parent2',
  });
  assert.deepEqual(computeCross('A', 'Aa', 'monohybrid'), {
    ok: false,
    code: 'invalid_format',
    field: 'parent1',
  });
  assert.deepEqual(computeCross('Ab', 'Aa', 'monohybrid'), {
    ok: false,
    code: 'invalid_format',
    field: 'parent1',
  });
  assert.deepEqual(computeCross('A1', 'Aa', 'monohybrid'), {
    ok: false,
    code: 'invalid_format',
    field: 'parent1',
  });
  assert.deepEqual(computeCross('Aa', 'Bb', 'monohybrid'), {
    ok: false,
    code: 'letter_mismatch',
    field: 'both',
  });
  assert.deepEqual(computeCross('AaAa', 'AaBb', 'dihybrid'), {
    ok: false,
    code: 'duplicate_gene',
    field: 'parent1',
  });
  assert.deepEqual(computeCross('AaBb', 'AaCc', 'dihybrid'), {
    ok: false,
    code: 'letter_mismatch',
    field: 'both',
  });
  assert.deepEqual(computeCross('Aa', 'AaBb', 'dihybrid'), {
    ok: false,
    code: 'invalid_format',
    field: 'parent1',
  });
});

test('formatCrossSummary produces structured copy text', () => {
  const result = computeCross('Aa', 'Aa', 'monohybrid', 'complete');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const summary = formatCrossSummary(result, {
    title: 'Punnett Square Summary',
    crossLabel: 'Cross',
    dominanceLabel: 'Dominance model',
    dominanceNames: { complete: 'Complete dominance', incomplete: 'Incomplete dominance' },
    genotypeRatioLabel: 'Genotype ratio',
    phenotypeRatioLabel: 'Phenotype ratio',
    genotypesHeading: 'Genotype breakdown',
    phenotypesHeading: 'Phenotype breakdown',
    phenotypeNames: {
      dominant: 'Purple',
      intermediate: 'Lavender',
      recessive: 'White',
      dom_dom: 'Purple + Round',
      dom_rec: 'Purple + Wrinkled',
      rec_dom: 'White + Round',
      rec_rec: 'White + Wrinkled',
    },
    formatPercent: (f) => `${Math.round(f * 100)}%`,
  });

  assert.match(summary, /Cross: Aa × Aa/);
  assert.match(summary, /Genotype ratio: 1:2:1/);
  assert.match(summary, /- AA: 1\/4 \(25%\)/);
  assert.match(summary, /- Aa: 2\/4 \(50%\)/);
  assert.match(summary, /- aa: 1\/4 \(25%\)/);
  assert.match(summary, /Phenotype ratio: 3:1/);
  assert.match(summary, /- Purple \(A_\): 3\/4 \(75%\)/);
  assert.match(summary, /- White \(aa\): 1\/4 \(25%\)/);
});

test('full-width letters from CJK input methods parse like ASCII', () => {
  const result = computeCross('Ａａ', '　ａＡ　', 'monohybrid');
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.parent2.canonical, 'Aa');
  const di = computeCross('ＡａＢｂ', 'AaBb', 'dihybrid');
  assert.equal(di.ok && di.phenotypeRatio, '9:3:3:1');
  // Failure path: full-width digits are still not alleles.
  assert.equal(computeCross('Ａ１', 'Aa', 'monohybrid').ok, false);
});

test('screen readers get a short ratio announcement and named tables', () => {
  const labels = { genotypeRatioLabel: 'Genotype ratio', phenotypeRatioLabel: 'Phenotype ratio' };
  assert.equal(
    formatRatioAnnouncement(computeCross('Aa', 'Aa', 'monohybrid'), labels),
    'Phenotype ratio: 3:1; Genotype ratio: 1:2:1',
  );
  // Boundary: a single genotype gives a ratio of 1.
  assert.equal(
    formatRatioAnnouncement(computeCross('AA', 'aa', 'monohybrid'), labels),
    'Phenotype ratio: 1; Genotype ratio: 1',
  );
  assert.equal(formatRatioAnnouncement(computeCross('', 'Aa', 'monohybrid'), labels), '');

  const app = readFileSync(new URL('../src/apps/punnett-square/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /role="status"/);
  assert.doesNotMatch(app, /aria-live=/);
  assert.match(app, /aria-describedby=/);
  for (const key of ['punnettHeading', 'genotypesHeading', 'phenotypesHeading']) {
    assert.ok(app.includes('aria-label={ui.' + key + '}'), key);
  }
});

test('every locale keeps titles within 60 and descriptions within 155 characters', () => {
  const dir = new URL('../src/apps/punnett-square/locales/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { title, description } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(title && [...title].length <= 60, file + ' title is too long');
    assert.ok(description && [...description].length <= 155, file + ' description is too long');
  }
});

test('each grid cell names its phenotype in text, not by colour alone', () => {
  const names = {
    dominant: 'Purple',
    intermediate: 'Lavender',
    recessive: 'White',
    dom_dom: 'Purple + Round',
    dom_rec: 'Purple + Wrinkled',
    rec_dom: 'White + Round',
    rec_rec: 'White + Wrinkled',
  };
  const texts = (outcome: ReturnType<typeof computeCross>) =>
    outcome.ok ? outcome.grid.flat().map((cell) => describeCellPhenotype(cell, names)) : [];

  assert.deepEqual(texts(computeCross('Aa', 'Aa', 'monohybrid')), [
    ' (Purple)',
    ' (Purple)',
    ' (Purple)',
    ' (White)',
  ]);
  // Boundary: a 100% class names every cell the same.
  assert.deepEqual(texts(computeCross('AA', 'aa', 'monohybrid')), Array(4).fill(' (Purple)'));
  // Failure path: invalid input has no grid to describe.
  assert.deepEqual(texts(computeCross('A1', 'Aa', 'monohybrid')), []);

  const app = readFileSync(new URL('../src/apps/punnett-square/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /describeCellPhenotype\(cell, phenotypeNames\)/);
  assert.match(app, /aria-describedby=\{gametesId\}/);
});

test('genotype inputs do not let mobile keyboards change letter case', () => {
  const app = readFileSync(new URL('../src/apps/punnett-square/App.tsx', import.meta.url), 'utf8');
  assert.equal(app.match(/autoCapitalize="none"/g)?.length, 2);
  assert.equal(app.match(/autoCorrect="off"/g)?.length, 2);
  // Why it matters: an auto-capitalised first letter turns aa into Aa, a different cross.
  const typed = computeCross('aa', 'aa', 'monohybrid');
  const capitalised = computeCross('Aa', 'aa', 'monohybrid');
  assert.equal(typed.ok && typed.phenotypeRatio, '1');
  assert.equal(capitalised.ok && capitalised.phenotypeRatio, '1:1');
  // Boundary and failure path: all capitals is a 100% class, and a lone letter is rejected.
  const upper = computeCross('AA', 'AA', 'monohybrid');
  assert.equal(upper.ok && upper.genotypes[0].fraction, 1);
  assert.equal(computeCross('a', 'aa', 'monohybrid').ok, false);
});

test('blank trait labels fall back per gene so dihybrid classes stay distinct', () => {
  const fallbacks = {
    dom1: 'Gene 1 dominant',
    rec1: 'Gene 1 recessive',
    intermediate: 'Intermediate',
    dom2: 'Gene 2 dominant',
    rec2: 'Gene 2 recessive',
  };
  const blank = { dom1: '', rec1: '', intermediate: '', dom2: '', rec2: '' };
  const names = resolvePhenotypeNames(blank, fallbacks);
  assert.equal(names.dom_rec, 'Gene 1 dominant + Gene 2 recessive');
  assert.equal(names.rec_dom, 'Gene 1 recessive + Gene 2 dominant');
  // Boundary: typed labels are trimmed and mix with fallbacks.
  const mixed = resolvePhenotypeNames({ ...blank, dom1: ' Purple ', rec2: 'Wrinkled' }, fallbacks);
  assert.equal(mixed.dom_dom, 'Purple + Gene 2 dominant');
  assert.equal(mixed.dom_rec, 'Purple + Wrinkled');
  // Failure path: whitespace only counts as blank.
  assert.equal(resolvePhenotypeNames({ ...blank, dom1: '   ' }, fallbacks).dominant, 'Gene 1 dominant');

  const app = readFileSync(new URL('../src/apps/punnett-square/App.tsx', import.meta.url), 'utf8');
  // Wiring: each fallback is the dihybrid gene label in dihybrid mode, so every key is checked.
  assert.match(app, /dom1: mode === 'dihybrid' \? ui\.traitPlaceholderDom1 : ui\.phenoDominant/);
  assert.match(app, /rec1: mode === 'dihybrid' \? ui\.traitPlaceholderRec1 : ui\.phenoRecessive/);
  assert.match(app, /dom2: ui\.traitPlaceholderDom2/);
  assert.match(app, /rec2: ui\.traitPlaceholderRec2/);
});

test('the copied summary names the dominance model of a monohybrid cross only', () => {
  const summary = (mode: 'monohybrid' | 'dihybrid', p: string, dominance: 'complete' | 'incomplete') => {
    const result = computeCross(p, p, mode, dominance);
    assert.ok(result.ok);
    return formatCrossSummary(result, {
      title: 'T',
      crossLabel: 'Cross',
      dominanceLabel: 'Dominance model',
      dominanceNames: { complete: 'Complete dominance', incomplete: 'Incomplete dominance' },
      genotypeRatioLabel: 'G',
      phenotypeRatioLabel: 'P',
      genotypesHeading: 'GH',
      phenotypesHeading: 'PH',
      phenotypeNames: resolvePhenotypeNames(
        { dom1: '', rec1: '', intermediate: '', dom2: '', rec2: '' },
        { dom1: 'D', rec1: 'R', intermediate: 'I', dom2: 'D2', rec2: 'R2' },
      ),
      formatPercent: (f) => String(f),
    });
  };
  assert.match(summary('monohybrid', 'Aa', 'complete'), /^Dominance model: Complete dominance$/m);
  assert.match(summary('monohybrid', 'Aa', 'incomplete'), /^Dominance model: Incomplete dominance$/m);
  // Boundary and failure path: a dihybrid copy never claims a model the toggle cannot apply.
  assert.doesNotMatch(summary('dihybrid', 'AaBb', 'incomplete'), /Dominance model/);
});
