import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AMINO_ACID_META,
  analyzeSequence,
  calculateBiometrics,
  calculateProteinWeightDa,
  CODON_TABLE,
  complementDna,
  computeAminoAcidComposition,
  formatTriplets,
  MAX_SEQUENCE_LENGTH,
  parseSequenceInput,
  reverseComplementDna,
  reverseComplementRna,
  SEQUENCE_PRESETS,
} from '../src/apps/dna-rna-codon-translator/genetics.ts';

test('CODON_TABLE maps all 64 RNA triplets to the standard genetic code', () => {
  const bases = ['A', 'U', 'G', 'C'];
  let count = 0;
  for (const b1 of bases) {
    for (const b2 of bases) {
      for (const b3 of bases) {
        const codon = b1 + b2 + b3;
        assert.ok(CODON_TABLE[codon], `Missing codon ${codon}`);
        count += 1;
      }
    }
  }
  assert.equal(count, 64);
  assert.equal(Object.keys(CODON_TABLE).length, 64);

  // Verify start and stop codons
  assert.equal(CODON_TABLE.AUG.code1, 'M');
  assert.equal(CODON_TABLE.AUG.code3, 'Met');
  assert.equal(CODON_TABLE.UGG.code1, 'W');
  assert.equal(CODON_TABLE.UAA.code1, '*');
  assert.equal(CODON_TABLE.UAG.code1, '*');
  assert.equal(CODON_TABLE.UGA.code1, '*');
  assert.equal(CODON_TABLE.UAA.code3, 'Stop');
  assert.equal(CODON_TABLE.UAG.code3, 'Stop');
  assert.equal(CODON_TABLE.UGA.code3, 'Stop');

  // Verify exact codon degeneracy per amino acid
  const counts: Record<string, number> = {};
  for (const meta of Object.values(CODON_TABLE)) {
    counts[meta.code1] = (counts[meta.code1] ?? 0) + 1;
  }
  assert.deepEqual(counts, {
    F: 2,
    L: 6,
    I: 3,
    M: 1,
    V: 4,
    S: 6,
    P: 4,
    T: 4,
    A: 4,
    Y: 2,
    '*': 3,
    H: 2,
    Q: 2,
    N: 2,
    K: 2,
    D: 2,
    E: 2,
    C: 2,
    W: 1,
    R: 6,
    G: 4,
  });
  assert.equal(Object.keys(AMINO_ACID_META).length, 21);
});

test('parseSequenceInput strips FASTA headers, whitespace, and digits and detects DNA vs RNA', () => {
  const dna = parseSequenceInput('>gene_alpha Human test\n1 atg ttc\n2 ggc AAG 3');
  assert.equal(dna.ok, true);
  if (!dna.ok) return;
  assert.equal(dna.header, 'gene_alpha Human test');
  assert.equal(dna.sequence, 'ATGTTCGGCAAG');
  assert.equal(dna.molecule, 'dna');
  assert.ok(dna.strippedCharsCount > 0);

  const rna = parseSequenceInput(';comment header\naug uuc ggc uaa');
  assert.equal(rna.ok, true);
  if (!rna.ok) return;
  assert.equal(rna.header, 'comment header');
  assert.equal(rna.sequence, 'AUGUUCGGCUAA');
  assert.equal(rna.molecule, 'rna');
});

test('parseSequenceInput rejects empty, mixed T/U, invalid bases, and oversized input', () => {
  const empty = parseSequenceInput('>only_header\n   1234  ');
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.code, 'empty');

  const mixed = parseSequenceInput('ATGUAA');
  assert.equal(mixed.ok, false);
  if (!mixed.ok) assert.equal(mixed.code, 'mixed_tu');

  const invalid = parseSequenceInput('ATGXYZ123');
  assert.equal(invalid.ok, false);
  if (!invalid.ok) {
    assert.equal(invalid.code, 'invalid_chars');
    assert.deepEqual(invalid.invalidChars, ['X', 'Y', 'Z']);
  }

  const tooLong = parseSequenceInput('A'.repeat(MAX_SEQUENCE_LENGTH + 1));
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) {
    assert.equal(tooLong.code, 'too_long');
    assert.equal(tooLong.length, MAX_SEQUENCE_LENGTH + 1);
  }
});

test('worked example matches exact DNA/RNA strands, translation, GC%, Tm, and MW', () => {
  const parsed = parseSequenceInput('ATG TTC GGC AAG GAG TAA');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const res = analyzeSequence(parsed, 'coding');
  assert.equal(res.codingDna, 'ATGTTCGGCAAGGAGTAA');
  assert.equal(res.templateDna, 'TACAAGCCGTTCCTCATT');
  assert.equal(res.reverseComplementDna, 'TTACTCCTTGCCGAACAT');
  assert.equal(formatTriplets(res.reverseComplementDna), 'TTA CTC CTT GCC GAA CAT');
  assert.equal(res.mrna, 'AUGUUCGGCAAGGAGUAA');

  const f1 = res.frames['+1'];
  assert.equal(f1.seq3, 'Met-Phe-Gly-Lys-Glu-Stop');
  assert.equal(f1.seq1, 'MFGKE*');
  assert.equal(f1.codons[0].isStart, true);
  assert.equal(f1.codons[0].visualClass, 'start');
  assert.equal(f1.codons[5].isStop, true);
  assert.equal(f1.codons[5].visualClass, 'stop');
  assert.equal(f1.codons.every((c) => c.inLongestOrf), true);

  assert.equal(res.biometrics.nucleotideLength, 18);
  assert.equal(res.biometrics.gcCount, 8);
  assert.ok(Math.abs(res.biometrics.gcFraction * 100 - 44.4444) < 0.01);
  assert.equal(res.biometrics.tmWallaceC, 52);
  assert.ok(res.biometrics.tmSaltAdjustedC !== null);
  assert.ok(Math.abs(res.biometrics.tmSaltAdjustedC - 45.8) < 0.05);

  assert.ok(res.longestOverallOrf !== null);
  assert.equal(res.longestOverallOrf.frame, '+1');
  assert.equal(res.longestOverallOrf.ntStart, 1);
  assert.equal(res.longestOverallOrf.ntEnd, 18);
  assert.equal(res.longestOverallOrf.lengthAa, 5);
  assert.equal(res.longestOverallOrf.seq1, 'MFGKE');
  assert.ok(Math.abs(res.longestOverallOrf.molecularWeightDa - 610.73) < 0.02);
  assert.ok(Math.abs(res.longestOverallOrf.molecularWeightKda - 0.611) < 0.001);
});

test('coding vs template strand transcription produces correct mRNA and proteins', () => {
  const parsed = parseSequenceInput('TAC TTC GGG ATT');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  // Treating input as template (3'->5') yields coding 5'->3' ATG AAG CCC TAA
  const templateMode = analyzeSequence(parsed, 'template');
  assert.equal(templateMode.templateDna, 'TACTTCGGGATT');
  assert.equal(templateMode.codingDna, 'ATGAAGCCCTAA');
  assert.equal(templateMode.mrna, 'AUGAAGCCCUAA');
  assert.equal(templateMode.frames['+1'].seq3, 'Met-Lys-Pro-Stop');
  assert.equal(templateMode.frames['+1'].seq1, 'MKP*');

  // Treating the same string as coding (5'->3') yields UAC UUC GGG AUU
  const codingMode = analyzeSequence(parsed, 'coding');
  assert.equal(codingMode.mrna, 'UACUUCGGGAUU');
  assert.equal(codingMode.frames['+1'].seq3, 'Tyr-Phe-Gly-Ile');
  assert.equal(codingMode.frames['+1'].seq1, 'YFGI');

  // Direct mRNA input ignores template toggle and translates directly
  const rnaParsed = parseSequenceInput('AUG AAG CCC UAA');
  assert.equal(rnaParsed.ok, true);
  if (!rnaParsed.ok) return;
  const rnaRes = analyzeSequence(rnaParsed, 'template');
  assert.equal(rnaRes.effectiveStrandMode, 'coding');
  assert.equal(rnaRes.frames['+1'].seq1, 'MKP*');
});

test('complement, reverse complement, and short-oligo Tm bounds work accurately', () => {
  assert.equal(complementDna('ATGC'), 'TACG');
  assert.equal(reverseComplementDna('ATGC'), 'GCAT');
  assert.equal(reverseComplementDna('AACGTT'), 'AACGTT'); // palindrome
  assert.equal(reverseComplementRna('AUGC'), 'GCAU');

  const shortBio = calculateBiometrics('ATGCGT');
  assert.equal(shortBio.nucleotideLength, 6);
  assert.equal(shortBio.gcCount, 3);
  assert.equal(shortBio.gcFraction, 0.5);
  assert.equal(shortBio.tmWallaceC, 2 * 3 + 4 * 3);
  assert.equal(shortBio.tmSaltAdjustedC, null); // < 14 nt

  assert.equal(calculateProteinWeightDa('***'), 0);
  // Single Met residue + H2O = 131.1926 + 18.01528 = 149.20788 Da
  assert.ok(Math.abs(calculateProteinWeightDa('M') - 149.20788) < 0.001);
});

test('presets verify Human Insulin B-Chain, GFP chromophore, and Frame +2 ORF detection', () => {
  const insulin = SEQUENCE_PRESETS.find((p) => p.id === 'insulin')!;
  const pIns = parseSequenceInput(insulin.raw);
  assert.equal(pIns.ok, true);
  if (!pIns.ok) return;
  const aIns = analyzeSequence(pIns, insulin.strandMode);
  assert.equal(aIns.biometrics.nucleotideLength, 96);
  assert.equal(aIns.longestOverallOrf?.frame, '+1');
  assert.equal(aIns.longestOverallOrf?.seq1, 'MFVNQHLCGSHLVEALYLVCGERGFFYTPKT');

  const gfp = SEQUENCE_PRESETS.find((p) => p.id === 'gfp')!;
  const pGfp = parseSequenceInput(gfp.raw);
  assert.equal(pGfp.ok, true);
  if (!pGfp.ok) return;
  const aGfp = analyzeSequence(pGfp, gfp.strandMode);
  assert.equal(aGfp.longestOverallOrf?.seq1, 'MTTLSYGVQCFSRY');
  assert.ok(aGfp.longestOverallOrf?.seq1.includes('SYG'));

  const multi = SEQUENCE_PRESETS.find((p) => p.id === 'multiframe')!;
  const pMulti = parseSequenceInput(multi.raw);
  assert.equal(pMulti.ok, true);
  if (!pMulti.ok) return;
  const aMulti = analyzeSequence(pMulti, multi.strandMode);
  assert.equal(aMulti.longestOverallOrf?.frame, '+2');
  assert.equal(aMulti.longestOverallOrf?.ntStart, 5);
  assert.equal(aMulti.longestOverallOrf?.seq1, 'MFGKECYWAHD');

  // Reverse frame ORF detection: revComp of ATG TTC TAA is TTA GAA CAT
  const revParsed = parseSequenceInput('TTAGAACAT');
  assert.equal(revParsed.ok, true);
  if (!revParsed.ok) return;
  const revRes = analyzeSequence(revParsed, 'coding');
  assert.equal(revRes.longestOverallOrf?.frame, '-1');
  assert.equal(revRes.longestOverallOrf?.seq1, 'MF');
});

test('computeAminoAcidComposition summarizes counts, properties, and shares correctly', () => {
  const parsed = parseSequenceInput('ATG TTT TTC AAG GAA TAA');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const res = analyzeSequence(parsed, 'coding');
  const comp = computeAminoAcidComposition(res.frames['+1'].codons);

  assert.equal(comp.proteinLength, 5);
  assert.equal(comp.stopCount, 1);
  assert.equal(comp.stats[0].code1, 'F');
  assert.equal(comp.stats[0].count, 2);
  assert.equal(comp.stats[0].fraction, 0.4);
  assert.equal(comp.propertyCounts.hydrophobic, 3); // M, F, F
  assert.equal(comp.propertyCounts.positive, 1); // K
  assert.equal(comp.propertyCounts.negative, 1); // E
  assert.equal(comp.propertyCounts.polar, 0);
  assert.equal(comp.propertyCounts.stop, 1);

  const totalFraction = comp.stats.reduce((sum, item) => sum + item.fraction, 0);
  assert.ok(Math.abs(totalFraction - 1) < 1e-9);
});
