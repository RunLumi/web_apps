export type MoleculeType = 'dna' | 'rna';
export type DnaStrandMode = 'coding' | 'template';
export type ReadingFrameId = '+1' | '+2' | '+3' | '-1' | '-2' | '-3';
export type AminoAcidProperty = 'hydrophobic' | 'polar' | 'positive' | 'negative' | 'stop';
export type CodonVisualClass = 'start' | AminoAcidProperty;

export interface CodonMeta {
  code1: string;
  code3: string;
  nameKey: string;
  property: AminoAcidProperty;
}

export interface CodonEntry {
  index: number;
  ntStart: number;
  ntEnd: number;
  codon: string;
  code1: string;
  code3: string;
  nameKey: string;
  property: AminoAcidProperty;
  visualClass: CodonVisualClass;
  isStart: boolean;
  isStop: boolean;
  inLongestOrf: boolean;
}

export interface OrfResult {
  frame: ReadingFrameId;
  startCodonIndex: number;
  endCodonIndex: number;
  ntStart: number;
  ntEnd: number;
  lengthNt: number;
  lengthCodons: number;
  lengthAa: number;
  hasStop: boolean;
  mrna: string;
  seq1: string;
  seq3: string;
  molecularWeightDa: number;
  molecularWeightKda: number;
}

export interface FrameTranslation {
  frame: ReadingFrameId;
  strand: 'forward' | 'reverse';
  offset: 0 | 1 | 2;
  sourceMrna: string;
  codons: CodonEntry[];
  trailingBases: string;
  seq1: string;
  seq3: string;
  stopCount: number;
  startCount: number;
  completeOrfs: OrfResult[];
  longestOrf: OrfResult | null;
}

export interface BaseCounts {
  A: number;
  T: number;
  U: number;
  G: number;
  C: number;
}

export interface AminoAcidStat {
  code1: string;
  code3: string;
  nameKey: string;
  property: AminoAcidProperty;
  count: number;
  fraction: number;
}

export interface PropertySummary {
  hydrophobic: number;
  polar: number;
  positive: number;
  negative: number;
  stop: number;
}

export interface SequenceBiometrics {
  nucleotideLength: number;
  gcCount: number;
  atCount: number;
  gcFraction: number;
  baseCounts: BaseCounts;
  tmWallaceC: number;
  tmSaltAdjustedC: number | null;
}

export type ParseErrorCode = 'empty' | 'mixed_tu' | 'invalid_chars' | 'too_long';

export interface ParseSuccess {
  ok: true;
  header: string | null;
  sequence: string;
  molecule: MoleculeType;
  strippedCharsCount: number;
}

export interface ParseFailure {
  ok: false;
  code: ParseErrorCode;
  invalidChars: string[];
  length: number;
}

export type ParseResult = ParseSuccess | ParseFailure;

export interface AnalysisResult {
  header: string | null;
  inputSequence: string;
  molecule: MoleculeType;
  effectiveStrandMode: DnaStrandMode;
  codingDna: string;
  templateDna: string;
  reverseComplementDna: string;
  mrna: string;
  biometrics: SequenceBiometrics;
  frames: Record<ReadingFrameId, FrameTranslation>;
  frameList: FrameTranslation[];
  allCompleteOrfs: OrfResult[];
  longestOverallOrf: OrfResult | null;
}

export interface SequencePreset {
  id: 'insulin' | 'gfp' | 'multiframe';
  labelKey: string;
  noteKey: string;
  strandMode: DnaStrandMode;
  raw: string;
}

export const MAX_SEQUENCE_LENGTH = 10_000;
export const SALT_TM_MIN_LENGTH = 14;
export const WATER_MASS_DA = 18.01528;

export const READING_FRAME_IDS: readonly ReadingFrameId[] = [
  '+1',
  '+2',
  '+3',
  '-1',
  '-2',
  '-3',
] as const;

export const AMINO_ACID_RESIDUE_MASS_DA: Readonly<Record<string, number>> = {
  A: 71.0788,
  R: 156.1875,
  N: 114.1038,
  D: 115.0886,
  C: 103.1388,
  E: 129.1155,
  Q: 128.1307,
  G: 57.0519,
  H: 137.1411,
  I: 113.1594,
  L: 113.1594,
  K: 128.1741,
  M: 131.1926,
  F: 147.1766,
  P: 97.1167,
  S: 87.0782,
  T: 101.1051,
  W: 186.2132,
  Y: 163.176,
  V: 99.1326,
};

export const AMINO_ACID_META: Readonly<Record<string, CodonMeta>> = {
  F: { code1: 'F', code3: 'Phe', nameKey: 'aaPhe', property: 'hydrophobic' },
  L: { code1: 'L', code3: 'Leu', nameKey: 'aaLeu', property: 'hydrophobic' },
  I: { code1: 'I', code3: 'Ile', nameKey: 'aaIle', property: 'hydrophobic' },
  M: { code1: 'M', code3: 'Met', nameKey: 'aaMet', property: 'hydrophobic' },
  V: { code1: 'V', code3: 'Val', nameKey: 'aaVal', property: 'hydrophobic' },
  S: { code1: 'S', code3: 'Ser', nameKey: 'aaSer', property: 'polar' },
  P: { code1: 'P', code3: 'Pro', nameKey: 'aaPro', property: 'hydrophobic' },
  T: { code1: 'T', code3: 'Thr', nameKey: 'aaThr', property: 'polar' },
  A: { code1: 'A', code3: 'Ala', nameKey: 'aaAla', property: 'hydrophobic' },
  Y: { code1: 'Y', code3: 'Tyr', nameKey: 'aaTyr', property: 'polar' },
  H: { code1: 'H', code3: 'His', nameKey: 'aaHis', property: 'positive' },
  Q: { code1: 'Q', code3: 'Gln', nameKey: 'aaGln', property: 'polar' },
  N: { code1: 'N', code3: 'Asn', nameKey: 'aaAsn', property: 'polar' },
  K: { code1: 'K', code3: 'Lys', nameKey: 'aaLys', property: 'positive' },
  D: { code1: 'D', code3: 'Asp', nameKey: 'aaAsp', property: 'negative' },
  E: { code1: 'E', code3: 'Glu', nameKey: 'aaGlu', property: 'negative' },
  C: { code1: 'C', code3: 'Cys', nameKey: 'aaCys', property: 'polar' },
  W: { code1: 'W', code3: 'Trp', nameKey: 'aaTrp', property: 'hydrophobic' },
  R: { code1: 'R', code3: 'Arg', nameKey: 'aaArg', property: 'positive' },
  G: { code1: 'G', code3: 'Gly', nameKey: 'aaGly', property: 'hydrophobic' },
  '*': { code1: '*', code3: 'Stop', nameKey: 'aaStop', property: 'stop' },
};

const CODON_TO_AA: Readonly<Record<string, string>> = {
  UUU: 'F',
  UUC: 'F',
  UUA: 'L',
  UUG: 'L',
  UCU: 'S',
  UCC: 'S',
  UCA: 'S',
  UCG: 'S',
  UAU: 'Y',
  UAC: 'Y',
  UAA: '*',
  UAG: '*',
  UGU: 'C',
  UGC: 'C',
  UGA: '*',
  UGG: 'W',
  CUU: 'L',
  CUC: 'L',
  CUA: 'L',
  CUG: 'L',
  CCU: 'P',
  CCC: 'P',
  CCA: 'P',
  CCG: 'P',
  CAU: 'H',
  CAC: 'H',
  CAA: 'Q',
  CAG: 'Q',
  CGU: 'R',
  CGC: 'R',
  CGA: 'R',
  CGG: 'R',
  AUU: 'I',
  AUC: 'I',
  AUA: 'I',
  AUG: 'M',
  ACU: 'T',
  ACC: 'T',
  ACA: 'T',
  ACG: 'T',
  AAU: 'N',
  AAC: 'N',
  AAA: 'K',
  AAG: 'K',
  AGU: 'S',
  AGC: 'S',
  AGA: 'R',
  AGG: 'R',
  GUU: 'V',
  GUC: 'V',
  GUA: 'V',
  GUG: 'V',
  GCU: 'A',
  GCC: 'A',
  GCA: 'A',
  GCG: 'A',
  GAU: 'D',
  GAC: 'D',
  GAA: 'E',
  GAG: 'E',
  GGU: 'G',
  GGC: 'G',
  GGA: 'G',
  GGG: 'G',
};

export const CODON_TABLE: Readonly<Record<string, CodonMeta>> = Object.fromEntries(
  Object.entries(CODON_TO_AA).map(([codon, aa]) => [codon, AMINO_ACID_META[aa]]),
);

export const CODON_VISUAL_COLORS: Readonly<
  Record<CodonVisualClass, { bg: string; border: string; text: string; bar: string }>
> = {
  start: { bg: '#dcfce7', border: '#16a34a', text: '#14532d', bar: '#16a34a' },
  stop: { bg: '#fee2e2', border: '#dc2626', text: '#7f1d1d', bar: '#dc2626' },
  hydrophobic: { bg: '#fef3c7', border: '#d97706', text: '#78350f', bar: '#d97706' },
  polar: { bg: '#ccfbf1', border: '#0d9488', text: '#134e4a', bar: '#0d9488' },
  positive: { bg: '#dbeafe', border: '#2563eb', text: '#1e3a8a', bar: '#2563eb' },
  negative: { bg: '#f3e8ff', border: '#7c3aed', text: '#4c1d95', bar: '#7c3aed' },
};

export const SEQUENCE_PRESETS: readonly SequencePreset[] = [
  {
    id: 'insulin',
    labelKey: 'presetInsulin',
    noteKey: 'presetInsulinNote',
    strandMode: 'coding',
    raw: '>Human_INS_B_Chain_coding_5to3\nATG TTT GTG AAC CAA CAC CTG TGC GGC TCA CAC CTG GTG GAA GCT CTC\nTAC CTA GTG TGC GGG GAA CGA GGC TTC TTC TAC ACA CCC AAG ACC TAG',
  },
  {
    id: 'gfp',
    labelKey: 'presetGfp',
    noteKey: 'presetGfpNote',
    strandMode: 'coding',
    raw: '>GFP_Chromophore_SYG_Motif\nATG ACT ACT CTT TCT TAT GGT GTT CAA TGC TTT TCT AGA TAT TAA',
  },
  {
    id: 'multiframe',
    labelKey: 'presetMultiframe',
    noteKey: 'presetMultiframeNote',
    strandMode: 'coding',
    raw: '>Demo_UTR_Frame_Plus2_ORF\nCCAG ATG TTC GGC AAG GAG TGC TAC TGG GCC CAC GAT TAA GCGTA',
  },
];

const DNA_COMPLEMENT_MAP: Readonly<Record<string, string>> = {
  A: 'T',
  T: 'A',
  G: 'C',
  C: 'G',
};

const RNA_COMPLEMENT_MAP: Readonly<Record<string, string>> = {
  A: 'U',
  U: 'A',
  G: 'C',
  C: 'G',
};

export function reverseString(value: string): string {
  return value.split('').reverse().join('');
}

export function complementDna(dna: string): string {
  let out = '';
  for (let i = 0; i < dna.length; i += 1) {
    const ch = dna[i];
    out += DNA_COMPLEMENT_MAP[ch] ?? ch;
  }
  return out;
}

export function reverseComplementDna(dna: string): string {
  return reverseString(complementDna(dna));
}

export function reverseComplementRna(rna: string): string {
  let out = '';
  for (let i = rna.length - 1; i >= 0; i -= 1) {
    const ch = rna[i];
    out += RNA_COMPLEMENT_MAP[ch] ?? ch;
  }
  return out;
}

export function dnaToRna(codingDna: string): string {
  return codingDna.replaceAll('T', 'U');
}

export function rnaToDna(mrna: string): string {
  return mrna.replaceAll('U', 'T');
}

export function formatTriplets(seq: string, groupSize = 3): string {
  if (!seq) return '';
  const parts: string[] = [];
  for (let i = 0; i < seq.length; i += groupSize) {
    parts.push(seq.slice(i, i + groupSize));
  }
  return parts.join(' ');
}

export function parseSequenceInput(raw: string): ParseResult {
  const lines = raw.split(/\r?\n/);
  let header: string | null = null;
  const bodyLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('>') || trimmed.startsWith(';')) {
      if (header === null) {
        const cleanHeader = trimmed.slice(1).trim();
        header = cleanHeader || null;
      }
      continue;
    }
    bodyLines.push(line);
  }

  const bodyRaw = bodyLines.join('');
  const cleaned = bodyRaw.replace(/[\s\d]+/g, '').toUpperCase();
  const strippedCharsCount = Math.max(0, bodyRaw.length - cleaned.length);

  if (cleaned.length === 0) {
    return { ok: false, code: 'empty', invalidChars: [], length: 0 };
  }

  if (cleaned.length > MAX_SEQUENCE_LENGTH) {
    return {
      ok: false,
      code: 'too_long',
      invalidChars: [],
      length: cleaned.length,
    };
  }

  const invalidSet = new Set<string>();
  let hasT = false;
  let hasU = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (ch === 'A' || ch === 'G' || ch === 'C') continue;
    if (ch === 'T') {
      hasT = true;
      continue;
    }
    if (ch === 'U') {
      hasU = true;
      continue;
    }
    invalidSet.add(ch);
  }

  if (invalidSet.size > 0) {
    return {
      ok: false,
      code: 'invalid_chars',
      invalidChars: Array.from(invalidSet).slice(0, 8),
      length: cleaned.length,
    };
  }

  if (hasT && hasU) {
    return {
      ok: false,
      code: 'mixed_tu',
      invalidChars: ['T', 'U'],
      length: cleaned.length,
    };
  }

  return {
    ok: true,
    header,
    sequence: cleaned,
    molecule: hasU ? 'rna' : 'dna',
    strippedCharsCount,
  };
}

export function calculateProteinWeightDa(seq1: string): number {
  let mass = 0;
  let residueCount = 0;
  for (let i = 0; i < seq1.length; i += 1) {
    const residue = seq1[i];
    const residueMass = AMINO_ACID_RESIDUE_MASS_DA[residue];
    if (residueMass !== undefined) {
      mass += residueMass;
      residueCount += 1;
    }
  }
  if (residueCount === 0) return 0;
  return mass + WATER_MASS_DA;
}

export function calculateBiometrics(sequence: string): SequenceBiometrics {
  const counts: BaseCounts = { A: 0, T: 0, U: 0, G: 0, C: 0 };
  for (let i = 0; i < sequence.length; i += 1) {
    const ch = sequence[i];
    if (ch === 'A') counts.A += 1;
    else if (ch === 'T') counts.T += 1;
    else if (ch === 'U') counts.U += 1;
    else if (ch === 'G') counts.G += 1;
    else if (ch === 'C') counts.C += 1;
  }

  const n = sequence.length;
  const gcCount = counts.G + counts.C;
  const atCount = counts.A + counts.T + counts.U;
  const gcFraction = n > 0 ? gcCount / n : 0;

  // Wallace rule: Tm = 2*(A+T/U) + 4*(G+C)
  const tmWallaceC = 2 * atCount + 4 * gcCount;
  // Standard salt-adjusted approximation (valid for N >= 14 nt, ~50 mM Na+):
  // Tm = 64.9 + 41 * (G + C - 16.4) / N
  const tmSaltAdjustedC =
    n >= SALT_TM_MIN_LENGTH ? 64.9 + (41 * (gcCount - 16.4)) / n : null;

  return {
    nucleotideLength: n,
    gcCount,
    atCount,
    gcFraction,
    baseCounts: counts,
    tmWallaceC,
    tmSaltAdjustedC,
  };
}

function translateSingleFrame(
  frame: ReadingFrameId,
  strand: 'forward' | 'reverse',
  offset: 0 | 1 | 2,
  sourceMrna: string,
): FrameTranslation {
  const codons: CodonEntry[] = [];
  let stopCount = 0;
  let startCount = 0;
  const usableLength = Math.floor((sourceMrna.length - offset) / 3) * 3;
  const trailingBases =
    sourceMrna.length > offset ? sourceMrna.slice(offset + Math.max(0, usableLength)) : '';

  for (let i = offset; i + 3 <= sourceMrna.length; i += 3) {
    const triplet = sourceMrna.slice(i, i + 3);
    const meta = CODON_TABLE[triplet];
    const isStart = triplet === 'AUG';
    const isStop = meta.property === 'stop';
    if (isStart) startCount += 1;
    if (isStop) stopCount += 1;

    codons.push({
      index: codons.length,
      ntStart: i + 1,
      ntEnd: i + 3,
      codon: triplet,
      code1: meta.code1,
      code3: meta.code3,
      nameKey: meta.nameKey,
      property: meta.property,
      visualClass: isStart ? 'start' : meta.property,
      isStart,
      isStop,
      inLongestOrf: false,
    });
  }

  // Standard non-overlapping ORF scan from earliest AUG to first in-frame Stop codon
  const completeOrfs: OrfResult[] = [];
  let activeStartIdx: number | null = null;

  for (let idx = 0; idx < codons.length; idx += 1) {
    const entry = codons[idx];
    if (activeStartIdx === null && entry.isStart) {
      activeStartIdx = idx;
    } else if (activeStartIdx !== null && entry.isStop) {
      const slice = codons.slice(activeStartIdx, idx + 1);
      const proteinCodons = slice.slice(0, -1);
      const seq1 = proteinCodons.map((c) => c.code1).join('');
      const seq3 = proteinCodons.map((c) => c.code3).join('-');
      const mrnaSlice = slice.map((c) => c.codon).join('');
      const mwDa = calculateProteinWeightDa(seq1);
      completeOrfs.push({
        frame,
        startCodonIndex: activeStartIdx,
        endCodonIndex: idx,
        ntStart: slice[0].ntStart,
        ntEnd: slice[slice.length - 1].ntEnd,
        lengthNt: slice.length * 3,
        lengthCodons: slice.length,
        lengthAa: proteinCodons.length,
        hasStop: true,
        mrna: mrnaSlice,
        seq1,
        seq3,
        molecularWeightDa: mwDa,
        molecularWeightKda: mwDa / 1000,
      });
      activeStartIdx = null;
    }
  }

  let longestOrf: OrfResult | null = null;
  for (const orf of completeOrfs) {
    if (longestOrf === null || orf.lengthNt > longestOrf.lengthNt) {
      longestOrf = orf;
    }
  }

  if (longestOrf !== null) {
    for (let idx = longestOrf.startCodonIndex; idx <= longestOrf.endCodonIndex; idx += 1) {
      codons[idx] = { ...codons[idx], inLongestOrf: true };
    }
  }

  return {
    frame,
    strand,
    offset,
    sourceMrna,
    codons,
    trailingBases,
    seq1: codons.map((c) => c.code1).join(''),
    seq3: codons.map((c) => c.code3).join('-'),
    stopCount,
    startCount,
    completeOrfs,
    longestOrf,
  };
}

export function analyzeSequence(
  parsed: ParseSuccess,
  strandMode: DnaStrandMode,
): AnalysisResult {
  const effectiveStrandMode: DnaStrandMode =
    parsed.molecule === 'rna' ? 'coding' : strandMode;

  let codingDna = '';
  let templateDna = '';
  let revCompDna = '';
  let mrna = '';

  if (parsed.molecule === 'rna') {
    mrna = parsed.sequence;
    codingDna = rnaToDna(mrna);
    templateDna = complementDna(codingDna);
    revCompDna = reverseString(templateDna);
  } else if (effectiveStrandMode === 'coding') {
    codingDna = parsed.sequence;
    templateDna = complementDna(codingDna);
    revCompDna = reverseString(templateDna);
    mrna = dnaToRna(codingDna);
  } else {
    templateDna = parsed.sequence;
    codingDna = complementDna(templateDna);
    revCompDna = reverseString(codingDna);
    mrna = dnaToRna(codingDna);
  }

  const reverseMrna = reverseComplementRna(mrna);
  const biometrics = calculateBiometrics(codingDna);

  const frameList: FrameTranslation[] = [
    translateSingleFrame('+1', 'forward', 0, mrna),
    translateSingleFrame('+2', 'forward', 1, mrna),
    translateSingleFrame('+3', 'forward', 2, mrna),
    translateSingleFrame('-1', 'reverse', 0, reverseMrna),
    translateSingleFrame('-2', 'reverse', 1, reverseMrna),
    translateSingleFrame('-3', 'reverse', 2, reverseMrna),
  ];

  const frames: Record<ReadingFrameId, FrameTranslation> = {
    '+1': frameList[0],
    '+2': frameList[1],
    '+3': frameList[2],
    '-1': frameList[3],
    '-2': frameList[4],
    '-3': frameList[5],
  };

  const allCompleteOrfs: OrfResult[] = [];
  for (const frame of frameList) {
    for (const orf of frame.completeOrfs) {
      allCompleteOrfs.push(orf);
    }
  }
  allCompleteOrfs.sort((a, b) => b.lengthNt - a.lengthNt || a.ntStart - b.ntStart);

  const longestOverallOrf = allCompleteOrfs.length > 0 ? allCompleteOrfs[0] : null;

  return {
    header: parsed.header,
    inputSequence: parsed.sequence,
    molecule: parsed.molecule,
    effectiveStrandMode,
    codingDna,
    templateDna,
    reverseComplementDna: revCompDna,
    mrna,
    biometrics,
    frames,
    frameList,
    allCompleteOrfs,
    longestOverallOrf,
  };
}

export function computeAminoAcidComposition(codons: readonly CodonEntry[]): {
  stats: AminoAcidStat[];
  propertyCounts: PropertySummary;
  proteinLength: number;
  stopCount: number;
} {
  const counts = new Map<string, number>();
  const propertyCounts: PropertySummary = {
    hydrophobic: 0,
    polar: 0,
    positive: 0,
    negative: 0,
    stop: 0,
  };
  let proteinLength = 0;

  for (const entry of codons) {
    propertyCounts[entry.property] += 1;
    if (entry.isStop) continue;
    proteinLength += 1;
    counts.set(entry.code1, (counts.get(entry.code1) ?? 0) + 1);
  }

  const stats: AminoAcidStat[] = [];
  for (const [code1, count] of counts.entries()) {
    const meta = AMINO_ACID_META[code1];
    stats.push({
      code1,
      code3: meta.code3,
      nameKey: meta.nameKey,
      property: meta.property,
      count,
      fraction: proteinLength > 0 ? count / proteinLength : 0,
    });
  }

  stats.sort((a, b) => b.count - a.count || a.code1.localeCompare(b.code1));

  return {
    stats,
    propertyCounts,
    proteinLength,
    stopCount: propertyCounts.stop,
  };
}
