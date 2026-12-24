export type CrossMode = 'monohybrid' | 'dihybrid';
export type DominanceMode = 'complete' | 'incomplete';

export type CrossErrorCode =
  | 'empty_input'
  | 'invalid_format'
  | 'letter_mismatch'
  | 'duplicate_gene';

export type GeneAlleles = {
  letter: string;
  alleles: [string, string];
  genotype: string;
};

export type ParsedParent = {
  raw: string;
  canonical: string;
  genes: GeneAlleles[];
};

export type PhenotypeKey =
  | 'dominant'
  | 'intermediate'
  | 'recessive'
  | 'dom_dom'
  | 'dom_rec'
  | 'rec_dom'
  | 'rec_rec';

export type GenotypeEntry = {
  genotype: string;
  count: number;
  fraction: number;
  simplifiedCount: number;
  shadeClass: number;
};

export type PhenotypeEntry = {
  key: PhenotypeKey;
  code: string;
  count: number;
  fraction: number;
  simplifiedCount: number;
  shadeClass: number;
};

export type PunnettCell = {
  row: number;
  col: number;
  rowGamete: string;
  colGamete: string;
  genotype: string;
  phenotypeKey: PhenotypeKey;
  shadeClass: number;
};

export type CrossResult = {
  ok: true;
  mode: CrossMode;
  dominance: DominanceMode;
  geneLetters: string[];
  parent1: ParsedParent;
  parent2: ParsedParent;
  parent1Gametes: string[];
  parent2Gametes: string[];
  grid: PunnettCell[][];
  totalCells: number;
  genotypes: GenotypeEntry[];
  genotypeRatio: string;
  phenotypes: PhenotypeEntry[];
  phenotypeRatio: string;
};

export type CrossError = {
  ok: false;
  code: CrossErrorCode;
  field: 'parent1' | 'parent2' | 'both';
};

export type CrossOutcome = CrossResult | CrossError;

export type SummaryLabels = {
  title: string;
  crossLabel: string;
  dominanceLabel: string;
  dominanceNames: Record<DominanceMode, string>;
  genotypeRatioLabel: string;
  phenotypeRatioLabel: string;
  genotypesHeading: string;
  phenotypesHeading: string;
  phenotypeNames: Record<PhenotypeKey, string>;
  formatPercent: (fraction: number) => string;
};

export type TraitNames = {
  dom1: string;
  rec1: string;
  intermediate: string;
  dom2: string;
  rec2: string;
};

/**
 * Display name per phenotype: the typed trait label, or the fallback when the field is blank.
 * Dihybrid fallbacks must differ per gene, or the classes read "Dominant + Dominant".
 */
export function resolvePhenotypeNames(
  typed: TraitNames,
  fallbacks: TraitNames,
): Record<PhenotypeKey, string> {
  const pick = (key: keyof TraitNames) => typed[key].trim() || fallbacks[key];
  const d1 = pick('dom1');
  const r1 = pick('rec1');
  const d2 = pick('dom2');
  const r2 = pick('rec2');
  return {
    dominant: d1,
    intermediate: pick('intermediate'),
    recessive: r1,
    dom_dom: `${d1} + ${d2}`,
    dom_rec: `${d1} + ${r2}`,
    rec_dom: `${r1} + ${d2}`,
    rec_rec: `${r1} + ${r2}`,
  };
}

const MONO_PATTERN = /^[A-Za-z]{2}$/;
const DI_PATTERN = /^[A-Za-z]{4}$/;

function isUppercase(ch: string): boolean {
  return ch >= 'A' && ch <= 'Z';
}

function canonicalizeAllelePair(a: string, b: string): [string, string] {
  if (isUppercase(a) === isUppercase(b)) return [a, b];
  return isUppercase(a) ? [a, b] : [b, a];
}

function parseGenePair(first: string, second: string): GeneAlleles | null {
  const upper = first.toUpperCase();
  if (upper !== second.toUpperCase()) return null;
  const alleles = canonicalizeAllelePair(first, second);
  return {
    letter: upper,
    alleles,
    genotype: alleles[0] + alleles[1],
  };
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function gcdArray(values: readonly number[]): number {
  const positive = values.filter((v) => v > 0);
  if (positive.length === 0) return 1;
  return positive.reduce((acc, v) => gcd(acc, v), positive[0]);
}

export function simplifyRatio(counts: readonly number[]): {
  simplified: number[];
  ratio: string;
  divisor: number;
} {
  const divisor = gcdArray(counts);
  const simplified = counts.map((c) => c / divisor);
  return {
    simplified,
    ratio: simplified.join(':'),
    divisor,
  };
}

export function parseParent(
  raw: string,
  mode: CrossMode,
): { ok: true; parent: ParsedParent } | { ok: false; code: CrossErrorCode } {
  // NFKC folds full-width letters (typed with CJK input methods) to ASCII.
  const trimmed = raw.normalize('NFKC').trim();
  if (!trimmed) {
    return { ok: false, code: 'empty_input' };
  }

  if (mode === 'monohybrid') {
    if (!MONO_PATTERN.test(trimmed)) {
      return { ok: false, code: 'invalid_format' };
    }
    const g1 = parseGenePair(trimmed[0], trimmed[1]);
    if (!g1) {
      return { ok: false, code: 'invalid_format' };
    }
    return {
      ok: true,
      parent: {
        raw: trimmed,
        canonical: g1.genotype,
        genes: [g1],
      },
    };
  }

  if (!DI_PATTERN.test(trimmed)) {
    return { ok: false, code: 'invalid_format' };
  }
  const g1 = parseGenePair(trimmed[0], trimmed[1]);
  const g2 = parseGenePair(trimmed[2], trimmed[3]);
  if (!g1 || !g2) {
    return { ok: false, code: 'invalid_format' };
  }
  if (g1.letter === g2.letter) {
    return { ok: false, code: 'duplicate_gene' };
  }

  return {
    ok: true,
    parent: {
      raw: trimmed,
      canonical: g1.genotype + g2.genotype,
      genes: [g1, g2],
    },
  };
}

function alignParentGenes(
  reference: ParsedParent,
  other: ParsedParent,
): ParsedParent | null {
  if (reference.genes.length !== other.genes.length) return null;
  if (reference.genes.length === 1) {
    return reference.genes[0].letter === other.genes[0].letter ? other : null;
  }

  const [r1, r2] = reference.genes;
  const [o1, o2] = other.genes;
  if (r1.letter === o1.letter && r2.letter === o2.letter) {
    return other;
  }
  if (r1.letter === o2.letter && r2.letter === o1.letter) {
    const genes = [o2, o1];
    return {
      raw: other.raw,
      canonical: o2.genotype + o1.genotype,
      genes,
    };
  }
  return null;
}

export function getGametes(parent: ParsedParent): string[] {
  if (parent.genes.length === 1) {
    return [parent.genes[0].alleles[0], parent.genes[0].alleles[1]];
  }
  const [g1, g2] = parent.genes;
  const gametes: string[] = [];
  for (const a of g1.alleles) {
    for (const b of g2.alleles) {
      gametes.push(a + b);
    }
  }
  return gametes;
}

function geneRank(genotypePair: string): number {
  const firstUpper = isUppercase(genotypePair[0]);
  const secondUpper = isUppercase(genotypePair[1]);
  if (firstUpper && secondUpper) return 0;
  if (firstUpper || secondUpper) return 1;
  return 2;
}

function compareGenotypes(a: string, b: string): number {
  for (let i = 0; i < a.length; i += 2) {
    const diff = geneRank(a.slice(i, i + 2)) - geneRank(b.slice(i, i + 2));
    if (diff !== 0) return diff;
  }
  return a.localeCompare(b);
}

function combineGametes(g1: string, g2: string): string {
  let result = '';
  for (let i = 0; i < g1.length; i++) {
    const [a, b] = canonicalizeAllelePair(g1[i], g2[i]);
    result += a + b;
  }
  return result;
}

function classifyMonohybrid(
  genotype: string,
  dominance: DominanceMode,
  upper: string,
): { key: PhenotypeKey; code: string; shadeClass: number } {
  const lower = upper.toLowerCase();
  const rank = geneRank(genotype);
  if (dominance === 'incomplete') {
    if (rank === 0) return { key: 'dominant', code: upper + upper, shadeClass: 0 };
    if (rank === 1) return { key: 'intermediate', code: upper + lower, shadeClass: 1 };
    return { key: 'recessive', code: lower + lower, shadeClass: 2 };
  }
  if (rank < 2) {
    return { key: 'dominant', code: upper + '_', shadeClass: 0 };
  }
  return { key: 'recessive', code: lower + lower, shadeClass: 2 };
}

function classifyDihybrid(
  genotype: string,
  upper1: string,
  upper2: string,
): { key: PhenotypeKey; code: string; shadeClass: number } {
  const lower1 = upper1.toLowerCase();
  const lower2 = upper2.toLowerCase();
  const dom1 = geneRank(genotype.slice(0, 2)) < 2;
  const dom2 = geneRank(genotype.slice(2, 4)) < 2;

  if (dom1 && dom2) {
    return { key: 'dom_dom', code: `${upper1}_${upper2}_`, shadeClass: 0 };
  }
  if (dom1 && !dom2) {
    return { key: 'dom_rec', code: `${upper1}_${lower2}${lower2}`, shadeClass: 1 };
  }
  if (!dom1 && dom2) {
    return { key: 'rec_dom', code: `${lower1}${lower1}${upper2}_`, shadeClass: 2 };
  }
  return { key: 'rec_rec', code: `${lower1}${lower1}${lower2}${lower2}`, shadeClass: 3 };
}

const PHENOTYPE_ORDER: Record<PhenotypeKey, number> = {
  dominant: 0,
  intermediate: 1,
  recessive: 2,
  dom_dom: 0,
  dom_rec: 1,
  rec_dom: 2,
  rec_rec: 3,
};

export function computeCross(
  parent1Raw: string,
  parent2Raw: string,
  mode: CrossMode,
  dominance: DominanceMode = 'complete',
): CrossOutcome {
  const p1Parsed = parseParent(parent1Raw, mode);
  if (!p1Parsed.ok) {
    return { ok: false, code: p1Parsed.code, field: 'parent1' };
  }

  const p2Parsed = parseParent(parent2Raw, mode);
  if (!p2Parsed.ok) {
    return { ok: false, code: p2Parsed.code, field: 'parent2' };
  }

  const parent1 = p1Parsed.parent;
  const alignedP2 = alignParentGenes(parent1, p2Parsed.parent);
  if (!alignedP2) {
    return { ok: false, code: 'letter_mismatch', field: 'both' };
  }

  const effectiveDominance: DominanceMode = mode === 'dihybrid' ? 'complete' : dominance;
  const geneLetters = parent1.genes.map((g) => g.letter);
  const parent1Gametes = getGametes(parent1);
  const parent2Gametes = getGametes(alignedP2);
  const totalCells = parent1Gametes.length * parent2Gametes.length;

  const genotypeCounts = new Map<string, number>();
  const phenotypeBuckets = new Map<
    PhenotypeKey,
    { key: PhenotypeKey; code: string; count: number; shadeClass: number }
  >();

  const grid: PunnettCell[][] = parent1Gametes.map((rowGamete, row) =>
    parent2Gametes.map((colGamete, col) => {
      const genotype = combineGametes(rowGamete, colGamete);
      const pheno =
        mode === 'monohybrid'
          ? classifyMonohybrid(genotype, effectiveDominance, geneLetters[0])
          : classifyDihybrid(genotype, geneLetters[0], geneLetters[1]);

      genotypeCounts.set(genotype, (genotypeCounts.get(genotype) ?? 0) + 1);
      const existing = phenotypeBuckets.get(pheno.key);
      if (existing) {
        existing.count += 1;
      } else {
        phenotypeBuckets.set(pheno.key, {
          key: pheno.key,
          code: pheno.code,
          count: 1,
          shadeClass: pheno.shadeClass,
        });
      }

      const cellShade =
        mode === 'monohybrid' ? geneRank(genotype) : pheno.shadeClass;

      return {
        row,
        col,
        rowGamete,
        colGamete,
        genotype,
        phenotypeKey: pheno.key,
        shadeClass: cellShade,
      };
    }),
  );

  const sortedGenotypes = Array.from(genotypeCounts.entries()).sort(([a], [b]) =>
    compareGenotypes(a, b),
  );
  const genoRatio = simplifyRatio(sortedGenotypes.map(([, c]) => c));
  const genotypes: GenotypeEntry[] = sortedGenotypes.map(([genotype, count], idx) => ({
    genotype,
    count,
    fraction: count / totalCells,
    simplifiedCount: genoRatio.simplified[idx],
    shadeClass:
      mode === 'monohybrid'
        ? geneRank(genotype)
        : classifyDihybrid(genotype, geneLetters[0], geneLetters[1]).shadeClass,
  }));

  const sortedPhenotypes = Array.from(phenotypeBuckets.values()).sort(
    (a, b) => PHENOTYPE_ORDER[a.key] - PHENOTYPE_ORDER[b.key],
  );
  const phenoRatio = simplifyRatio(sortedPhenotypes.map((p) => p.count));
  const phenotypes: PhenotypeEntry[] = sortedPhenotypes.map((p, idx) => ({
    key: p.key,
    code: p.code,
    count: p.count,
    fraction: p.count / totalCells,
    simplifiedCount: phenoRatio.simplified[idx],
    shadeClass: p.shadeClass,
  }));

  return {
    ok: true,
    mode,
    dominance: effectiveDominance,
    geneLetters,
    parent1,
    parent2: alignedP2,
    parent1Gametes,
    parent2Gametes,
    grid,
    totalCells,
    genotypes,
    genotypeRatio: genoRatio.ratio,
    phenotypes,
    phenotypeRatio: phenoRatio.ratio,
  };
}

/** Short result text for screen readers; empty while the input is invalid. */
export function formatRatioAnnouncement(
  outcome: CrossOutcome,
  labels: Pick<SummaryLabels, 'genotypeRatioLabel' | 'phenotypeRatioLabel'>,
): string {
  if (!outcome.ok) return '';
  return `${labels.phenotypeRatioLabel}: ${outcome.phenotypeRatio}; ${labels.genotypeRatioLabel}: ${outcome.genotypeRatio}`;
}

/** Phenotype of a grid cell as text, so it is not conveyed by cell colour alone. */
export function describeCellPhenotype(
  cell: Pick<PunnettCell, 'phenotypeKey'>,
  names: Record<PhenotypeKey, string>,
): string {
  return ` (${names[cell.phenotypeKey]})`;
}

export function formatCrossSummary(result: CrossResult, labels: SummaryLabels): string {
  const lines: string[] = [
    labels.title,
    `${labels.crossLabel}: ${result.parent1.canonical} × ${result.parent2.canonical}`,
    // Dihybrid crosses are always complete dominance, so only monohybrid copies name the model.
    ...(result.mode === 'monohybrid'
      ? [`${labels.dominanceLabel}: ${labels.dominanceNames[result.dominance]}`]
      : []),
    `${labels.genotypeRatioLabel}: ${result.genotypeRatio}`,
    labels.genotypesHeading + ':',
    ...result.genotypes.map(
      (g) => `- ${g.genotype}: ${g.count}/${result.totalCells} (${labels.formatPercent(g.fraction)})`,
    ),
    `${labels.phenotypeRatioLabel}: ${result.phenotypeRatio}`,
    labels.phenotypesHeading + ':',
    ...result.phenotypes.map(
      (p) =>
        `- ${labels.phenotypeNames[p.key]} (${p.code}): ${p.count}/${result.totalCells} (${labels.formatPercent(p.fraction)})`,
    ),
  ];
  return lines.join('\n');
}
