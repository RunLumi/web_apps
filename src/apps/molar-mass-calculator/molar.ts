import type { CsvLayout } from '../../lib/i18n/format.ts';

export type ElementInfo = {
  number: number;
  symbol: string;
  name: string;
  mass: number;
};

/**
 * Standard atomic weights (g/mol) for all 118 IUPAC elements.
 * Uses abridged conventional CIAAW standard atomic weights where ranges apply,
 * and mass numbers of the longest-lived isotope for radioactive elements.
 */
export const ELEMENTS: readonly ElementInfo[] = [
  { number: 1, symbol: 'H', name: 'Hydrogen', mass: 1.008 },
  { number: 2, symbol: 'He', name: 'Helium', mass: 4.0026 },
  { number: 3, symbol: 'Li', name: 'Lithium', mass: 6.94 },
  { number: 4, symbol: 'Be', name: 'Beryllium', mass: 9.0122 },
  { number: 5, symbol: 'B', name: 'Boron', mass: 10.81 },
  { number: 6, symbol: 'C', name: 'Carbon', mass: 12.011 },
  { number: 7, symbol: 'N', name: 'Nitrogen', mass: 14.007 },
  { number: 8, symbol: 'O', name: 'Oxygen', mass: 15.999 },
  { number: 9, symbol: 'F', name: 'Fluorine', mass: 18.998 },
  { number: 10, symbol: 'Ne', name: 'Neon', mass: 20.180 },
  { number: 11, symbol: 'Na', name: 'Sodium', mass: 22.990 },
  { number: 12, symbol: 'Mg', name: 'Magnesium', mass: 24.305 },
  { number: 13, symbol: 'Al', name: 'Aluminium', mass: 26.982 },
  { number: 14, symbol: 'Si', name: 'Silicon', mass: 28.085 },
  { number: 15, symbol: 'P', name: 'Phosphorus', mass: 30.974 },
  { number: 16, symbol: 'S', name: 'Sulfur', mass: 32.06 },
  { number: 17, symbol: 'Cl', name: 'Chlorine', mass: 35.45 },
  { number: 18, symbol: 'Ar', name: 'Argon', mass: 39.948 },
  { number: 19, symbol: 'K', name: 'Potassium', mass: 39.098 },
  { number: 20, symbol: 'Ca', name: 'Calcium', mass: 40.078 },
  { number: 21, symbol: 'Sc', name: 'Scandium', mass: 44.956 },
  { number: 22, symbol: 'Ti', name: 'Titanium', mass: 47.867 },
  { number: 23, symbol: 'V', name: 'Vanadium', mass: 50.942 },
  { number: 24, symbol: 'Cr', name: 'Chromium', mass: 51.996 },
  { number: 25, symbol: 'Mn', name: 'Manganese', mass: 54.938 },
  { number: 26, symbol: 'Fe', name: 'Iron', mass: 55.845 },
  { number: 27, symbol: 'Co', name: 'Cobalt', mass: 58.933 },
  { number: 28, symbol: 'Ni', name: 'Nickel', mass: 58.693 },
  { number: 29, symbol: 'Cu', name: 'Copper', mass: 63.546 },
  { number: 30, symbol: 'Zn', name: 'Zinc', mass: 65.38 },
  { number: 31, symbol: 'Ga', name: 'Gallium', mass: 69.723 },
  { number: 32, symbol: 'Ge', name: 'Germanium', mass: 72.630 },
  { number: 33, symbol: 'As', name: 'Arsenic', mass: 74.922 },
  { number: 34, symbol: 'Se', name: 'Selenium', mass: 78.971 },
  { number: 35, symbol: 'Br', name: 'Bromine', mass: 79.904 },
  { number: 36, symbol: 'Kr', name: 'Krypton', mass: 83.798 },
  { number: 37, symbol: 'Rb', name: 'Rubidium', mass: 85.468 },
  { number: 38, symbol: 'Sr', name: 'Strontium', mass: 87.62 },
  { number: 39, symbol: 'Y', name: 'Yttrium', mass: 88.906 },
  { number: 40, symbol: 'Zr', name: 'Zirconium', mass: 91.224 },
  { number: 41, symbol: 'Nb', name: 'Niobium', mass: 92.906 },
  { number: 42, symbol: 'Mo', name: 'Molybdenum', mass: 95.95 },
  { number: 43, symbol: 'Tc', name: 'Technetium', mass: 98 },
  { number: 44, symbol: 'Ru', name: 'Ruthenium', mass: 101.07 },
  { number: 45, symbol: 'Rh', name: 'Rhodium', mass: 102.91 },
  { number: 46, symbol: 'Pd', name: 'Palladium', mass: 106.42 },
  { number: 47, symbol: 'Ag', name: 'Silver', mass: 107.87 },
  { number: 48, symbol: 'Cd', name: 'Cadmium', mass: 112.41 },
  { number: 49, symbol: 'In', name: 'Indium', mass: 114.82 },
  { number: 50, symbol: 'Sn', name: 'Tin', mass: 118.71 },
  { number: 51, symbol: 'Sb', name: 'Antimony', mass: 121.76 },
  { number: 52, symbol: 'Te', name: 'Tellurium', mass: 127.60 },
  { number: 53, symbol: 'I', name: 'Iodine', mass: 126.90 },
  { number: 54, symbol: 'Xe', name: 'Xenon', mass: 131.29 },
  { number: 55, symbol: 'Cs', name: 'Caesium', mass: 132.91 },
  { number: 56, symbol: 'Ba', name: 'Barium', mass: 137.33 },
  { number: 57, symbol: 'La', name: 'Lanthanum', mass: 138.91 },
  { number: 58, symbol: 'Ce', name: 'Cerium', mass: 140.12 },
  { number: 59, symbol: 'Pr', name: 'Praseodymium', mass: 140.91 },
  { number: 60, symbol: 'Nd', name: 'Neodymium', mass: 144.24 },
  { number: 61, symbol: 'Pm', name: 'Promethium', mass: 145 },
  { number: 62, symbol: 'Sm', name: 'Samarium', mass: 150.36 },
  { number: 63, symbol: 'Eu', name: 'Europium', mass: 151.96 },
  { number: 64, symbol: 'Gd', name: 'Gadolinium', mass: 157.25 },
  { number: 65, symbol: 'Tb', name: 'Terbium', mass: 158.93 },
  { number: 66, symbol: 'Dy', name: 'Dysprosium', mass: 162.50 },
  { number: 67, symbol: 'Ho', name: 'Holmium', mass: 164.93 },
  { number: 68, symbol: 'Er', name: 'Erbium', mass: 167.26 },
  { number: 69, symbol: 'Tm', name: 'Thulium', mass: 168.93 },
  { number: 70, symbol: 'Yb', name: 'Ytterbium', mass: 173.05 },
  { number: 71, symbol: 'Lu', name: 'Lutetium', mass: 174.97 },
  { number: 72, symbol: 'Hf', name: 'Hafnium', mass: 178.49 },
  { number: 73, symbol: 'Ta', name: 'Tantalum', mass: 180.95 },
  { number: 74, symbol: 'W', name: 'Tungsten', mass: 183.84 },
  { number: 75, symbol: 'Re', name: 'Rhenium', mass: 186.21 },
  { number: 76, symbol: 'Os', name: 'Osmium', mass: 190.23 },
  { number: 77, symbol: 'Ir', name: 'Iridium', mass: 192.22 },
  { number: 78, symbol: 'Pt', name: 'Platinum', mass: 195.08 },
  { number: 79, symbol: 'Au', name: 'Gold', mass: 196.967 },
  { number: 80, symbol: 'Hg', name: 'Mercury', mass: 200.59 },
  { number: 81, symbol: 'Tl', name: 'Thallium', mass: 204.38 },
  { number: 82, symbol: 'Pb', name: 'Lead', mass: 207.2 },
  { number: 83, symbol: 'Bi', name: 'Bismuth', mass: 208.98 },
  { number: 84, symbol: 'Po', name: 'Polonium', mass: 209 },
  { number: 85, symbol: 'At', name: 'Astatine', mass: 210 },
  { number: 86, symbol: 'Rn', name: 'Radon', mass: 222 },
  { number: 87, symbol: 'Fr', name: 'Francium', mass: 223 },
  { number: 88, symbol: 'Ra', name: 'Radium', mass: 226 },
  { number: 89, symbol: 'Ac', name: 'Actinium', mass: 227 },
  { number: 90, symbol: 'Th', name: 'Thorium', mass: 232.04 },
  { number: 91, symbol: 'Pa', name: 'Protactinium', mass: 231.04 },
  { number: 92, symbol: 'U', name: 'Uranium', mass: 238.03 },
  { number: 93, symbol: 'Np', name: 'Neptunium', mass: 237 },
  { number: 94, symbol: 'Pu', name: 'Plutonium', mass: 244 },
  { number: 95, symbol: 'Am', name: 'Americium', mass: 243 },
  { number: 96, symbol: 'Cm', name: 'Curium', mass: 247 },
  { number: 97, symbol: 'Bk', name: 'Berkelium', mass: 247 },
  { number: 98, symbol: 'Cf', name: 'Californium', mass: 251 },
  { number: 99, symbol: 'Es', name: 'Einsteinium', mass: 252 },
  { number: 100, symbol: 'Fm', name: 'Fermium', mass: 257 },
  { number: 101, symbol: 'Md', name: 'Mendelevium', mass: 258 },
  { number: 102, symbol: 'No', name: 'Nobelium', mass: 259 },
  { number: 103, symbol: 'Lr', name: 'Lawrencium', mass: 266 },
  { number: 104, symbol: 'Rf', name: 'Rutherfordium', mass: 267 },
  { number: 105, symbol: 'Db', name: 'Dubnium', mass: 268 },
  { number: 106, symbol: 'Sg', name: 'Seaborgium', mass: 269 },
  { number: 107, symbol: 'Bh', name: 'Bohrium', mass: 270 },
  { number: 108, symbol: 'Hs', name: 'Hassium', mass: 277 },
  { number: 109, symbol: 'Mt', name: 'Meitnerium', mass: 278 },
  { number: 110, symbol: 'Ds', name: 'Darmstadtium', mass: 281 },
  { number: 111, symbol: 'Rg', name: 'Roentgenium', mass: 282 },
  { number: 112, symbol: 'Cn', name: 'Copernicium', mass: 285 },
  { number: 113, symbol: 'Nh', name: 'Nihonium', mass: 286 },
  { number: 114, symbol: 'Fl', name: 'Flerovium', mass: 289 },
  { number: 115, symbol: 'Mc', name: 'Moscovium', mass: 290 },
  { number: 116, symbol: 'Lv', name: 'Livermorium', mass: 293 },
  { number: 117, symbol: 'Ts', name: 'Tennessine', mass: 294 },
  { number: 118, symbol: 'Og', name: 'Oganesson', mass: 294 },
];

export const ELEMENT_MAP: ReadonlyMap<string, ElementInfo> = new Map(
  ELEMENTS.map((el) => [el.symbol, el]),
);

export const DEFAULT_FORMULA = 'H2O';
export const DEFAULT_GRAMS = 18.015;
export const MAX_FORMULA_LENGTH = 500;
export const MAX_NESTING_DEPTH = 32;
export const MAX_MULTIPLIER = 10000;
export const MAX_TOTAL_ATOMS = 1_000_000;

export type PresetId =
  | 'water'
  | 'glucose'
  | 'nacl'
  | 'calciumHydroxide'
  | 'copperSulfate'
  | 'sulfuricAcid'
  | 'caffeine';

export const FORMULA_PRESETS: readonly { id: PresetId; formula: string }[] = [
  { id: 'water', formula: 'H2O' },
  { id: 'glucose', formula: 'C6H12O6' },
  { id: 'nacl', formula: 'NaCl' },
  { id: 'calciumHydroxide', formula: 'Ca(OH)2' },
  { id: 'copperSulfate', formula: 'CuSO4·5H2O' },
  { id: 'sulfuricAcid', formula: 'H2SO4' },
  { id: 'caffeine', formula: 'C8H10N4O2' },
];

export type ElementBreakdown = {
  symbol: string;
  name: string;
  atomicNumber: number;
  count: number;
  atomicMass: number;
  subtotal: number;
  percent: number;
};

export type MolarErrorCode =
  | 'empty'
  | 'tooLong'
  | 'emptySegment'
  | 'unknownElement'
  | 'unmatchedParen'
  | 'mismatchedParen'
  | 'emptyGroup'
  | 'zeroMultiplier'
  | 'invalidNumber'
  | 'invalidCharacter'
  | 'maxDepth'
  | 'overflow';

export type MolarSuccess = {
  ok: true;
  normalizedFormula: string;
  molarMass: number;
  totalAtoms: number;
  empiricalFormula: string;
  elements: ElementBreakdown[];
};

export type MolarError = {
  ok: false;
  code: MolarErrorCode;
  detail?: string;
  error: string;
};

export type MolarResult = MolarSuccess | MolarError;

const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
};

const OPEN_TO_CLOSE: Record<string, string> = {
  '(': ')',
  '[': ']',
  '{': '}',
};

const CLOSE_CHARS = new Set([')', ']', '}']);

function normalizeFormulaInput(raw: string): string {
  return (
    raw
      .trim()
      // CJK input methods type full-width letters, digits and brackets.
      .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
      .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (ch) => SUBSCRIPT_MAP[ch] ?? ch)
      .replace(/\s+/g, '')
  );
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function fail(code: MolarErrorCode, error: string, detail?: string): MolarError {
  return detail !== undefined ? { ok: false, code, detail, error } : { ok: false, code, error };
}

function addCount(
  target: Map<string, number>,
  symbol: string,
  delta: number,
  order: string[],
): MolarError | null {
  if (!Number.isSafeInteger(delta) || delta <= 0) {
    return fail('overflow', `Atom count overflow for ${symbol}.`, symbol);
  }
  const prev = target.get(symbol);
  if (prev === undefined) {
    target.set(symbol, delta);
    order.push(symbol);
    return null;
  }
  const next = prev + delta;
  if (!Number.isSafeInteger(next) || next > MAX_TOTAL_ATOMS) {
    return fail('overflow', `Atom count exceeds safe limit (${MAX_TOTAL_ATOMS}).`, symbol);
  }
  target.set(symbol, next);
  return null;
}

function parsePositiveInteger(
  src: string,
  start: number,
): { ok: true; value: number; next: number } | { ok: false; err: MolarError } {
  let i = start;
  while (i < src.length && src[i] >= '0' && src[i] <= '9') {
    i++;
  }
  if (i === start) {
    return { ok: true, value: 1, next: start };
  }
  const raw = src.slice(start, i);
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) {
    return {
      ok: false,
      err: fail('invalidNumber', `Multiplier "${raw}" is too large.`, raw),
    };
  }
  if (value === 0) {
    return {
      ok: false,
      err: fail('zeroMultiplier', 'Multipliers must be at least 1 (got 0).', raw),
    };
  }
  if (value > MAX_MULTIPLIER) {
    return {
      ok: false,
      err: fail('invalidNumber', `Multiplier "${raw}" exceeds maximum (${MAX_MULTIPLIER}).`, raw),
    };
  }
  return { ok: true, value, next: i };
}

function parseSegment(
  segment: string,
): { ok: true; counts: Map<string, number>; order: string[] } | { ok: false; err: MolarError } {
  let pos = 0;

  function parseGroup(
    expectedClose: string | null,
    depth: number,
  ): { ok: true; counts: Map<string, number>; order: string[] } | { ok: false; err: MolarError } {
    if (depth > MAX_NESTING_DEPTH) {
      return {
        ok: false,
        err: fail('maxDepth', `Parentheses nesting exceeds maximum depth (${MAX_NESTING_DEPTH}).`),
      };
    }

    const counts = new Map<string, number>();
    const order: string[] = [];

    while (pos < segment.length) {
      const ch = segment[pos];

      if (CLOSE_CHARS.has(ch)) {
        if (expectedClose === null) {
          return {
            ok: false,
            err: fail('unmatchedParen', `Unmatched closing bracket "${ch}".`, ch),
          };
        }
        if (ch !== expectedClose) {
          return {
            ok: false,
            err: fail(
              'mismatchedParen',
              `Mismatched bracket: expected "${expectedClose}" but found "${ch}".`,
              `${expectedClose}:${ch}`,
            ),
          };
        }
        if (counts.size === 0) {
          return {
            ok: false,
            err: fail('emptyGroup', 'Empty brackets are not allowed.'),
          };
        }
        pos++;
        return { ok: true, counts, order };
      }

      if (ch in OPEN_TO_CLOSE) {
        const closeChar = OPEN_TO_CLOSE[ch];
        pos++;
        const sub = parseGroup(closeChar, depth + 1);
        if (!sub.ok) return sub;

        const mult = parsePositiveInteger(segment, pos);
        if (!mult.ok) return mult;
        pos = mult.next;

        for (const sym of sub.order) {
          const amount = (sub.counts.get(sym) ?? 0) * mult.value;
          const addErr = addCount(counts, sym, amount, order);
          if (addErr) return { ok: false, err: addErr };
        }
        continue;
      }

      if (ch >= 'A' && ch <= 'Z') {
        const start = pos;
        pos++;
        while (pos < segment.length && segment[pos] >= 'a' && segment[pos] <= 'z') {
          pos++;
        }
        const symbol = segment.slice(start, pos);
        if (!ELEMENT_MAP.has(symbol)) {
          return {
            ok: false,
            err: fail('unknownElement', `Unknown element symbol "${symbol}".`, symbol),
          };
        }

        const mult = parsePositiveInteger(segment, pos);
        if (!mult.ok) return mult;
        pos = mult.next;

        const addErr = addCount(counts, symbol, mult.value, order);
        if (addErr) return { ok: false, err: addErr };
        continue;
      }

      return {
        ok: false,
        err: fail('invalidCharacter', `Unexpected character "${ch}" in formula.`, ch),
      };
    }

    if (expectedClose !== null) {
      return {
        ok: false,
        err: fail('unmatchedParen', `Unclosed bracket: expected "${expectedClose}".`, expectedClose),
      };
    }

    return { ok: true, counts, order };
  }

  // Optional leading coefficient multiplier for the hydrate segment (e.g. 5H2O, 2Ca(OH)2)
  let leadingCoeff = 1;
  if (segment.length > 0 && segment[0] >= '0' && segment[0] <= '9') {
    const mult = parsePositiveInteger(segment, 0);
    if (!mult.ok) return mult;
    leadingCoeff = mult.value;
    pos = mult.next;
    if (pos >= segment.length) {
      return {
        ok: false,
        err: fail('emptySegment', 'Missing formula after coefficient multiplier.'),
      };
    }
  }

  const parsed = parseGroup(null, 0);
  if (!parsed.ok) return parsed;

  if (parsed.counts.size === 0) {
    return { ok: false, err: fail('emptySegment', 'Empty formula segment.') };
  }

  if (leadingCoeff === 1) {
    return parsed;
  }

  const scaled = new Map<string, number>();
  const order: string[] = [];
  for (const sym of parsed.order) {
    const amount = (parsed.counts.get(sym) ?? 0) * leadingCoeff;
    const addErr = addCount(scaled, sym, amount, order);
    if (addErr) return { ok: false, err: addErr };
  }
  return { ok: true, counts: scaled, order };
}

/**
 * Formats an element-count map using standard Hill system order:
 * if carbon is present: C, then H, then remaining elements alphabetically;
 * otherwise: all elements alphabetically.
 */
function formatHillFormula(counts: Map<string, number>): string {
  const symbols = Array.from(counts.keys());
  const hasCarbon = counts.has('C');

  symbols.sort((a, b) => {
    if (hasCarbon) {
      if (a === 'C') return -1;
      if (b === 'C') return 1;
      if (a === 'H') return -1;
      if (b === 'H') return 1;
    }
    return a.localeCompare(b);
  });

  return symbols
    .map((sym) => {
      const n = counts.get(sym) ?? 0;
      return n === 1 ? sym : `${sym}${n}`;
    })
    .join('');
}

export function calculateMolarMass(rawFormula: string): MolarResult {
  const normalized = normalizeFormulaInput(rawFormula);
  if (!normalized) {
    return fail('empty', 'Please enter a chemical formula.');
  }
  if (normalized.length > MAX_FORMULA_LENGTH) {
    return fail(
      'tooLong',
      `Formula exceeds maximum length of ${MAX_FORMULA_LENGTH} characters.`,
      String(MAX_FORMULA_LENGTH),
    );
  }

  const segments = normalized.split(/[·•∙・･.*]/);
  const totalCounts = new Map<string, number>();
  const order: string[] = [];

  for (const seg of segments) {
    if (!seg) {
      return fail('emptySegment', 'Empty segment around hydrate dot separator.');
    }
    const parsed = parseSegment(seg);
    if (!parsed.ok) {
      return parsed.err;
    }
    for (const sym of parsed.order) {
      const addErr = addCount(totalCounts, sym, parsed.counts.get(sym) ?? 0, order);
      if (addErr) return addErr;
    }
  }

  let totalAtoms = 0;
  let divisor = 0;
  for (const sym of order) {
    const count = totalCounts.get(sym) ?? 0;
    totalAtoms += count;
    if (totalAtoms > MAX_TOTAL_ATOMS) {
      return fail('overflow', `Total atom count exceeds safe limit (${MAX_TOTAL_ATOMS}).`);
    }
    divisor = divisor === 0 ? count : gcd(divisor, count);
  }

  const reduced = new Map<string, number>();
  for (const sym of order) {
    reduced.set(sym, (totalCounts.get(sym) ?? 0) / divisor);
  }
  const empiricalFormula = formatHillFormula(reduced);

  let rawMass = 0;
  const preliminary = order.map((sym) => {
    const info = ELEMENT_MAP.get(sym)!;
    const count = totalCounts.get(sym) ?? 0;
    const subtotal = roundMass(info.mass * count);
    rawMass += info.mass * count;
    return { info, count, subtotal };
  });

  const molarMass = roundMass(rawMass);

  const elements: ElementBreakdown[] = preliminary.map(({ info, count, subtotal }) => ({
    symbol: info.symbol,
    name: info.name,
    atomicNumber: info.number,
    count,
    atomicMass: info.mass,
    subtotal,
    percent: molarMass > 0 ? roundPercent(((info.mass * count) / rawMass) * 100) : 0,
  }));

  return {
    ok: true,
    normalizedFormula: segments.join('·'),
    molarMass,
    totalAtoms,
    empiricalFormula,
    elements,
  };
}

function roundMass(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function roundPercent(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

export function gramsToMoles(grams: number, molarMass: number): number | null {
  if (!Number.isFinite(grams) || !Number.isFinite(molarMass) || grams < 0 || molarMass <= 0) {
    return null;
  }
  return grams / molarMass;
}

export function molesToGrams(moles: number, molarMass: number): number | null {
  if (!Number.isFinite(moles) || !Number.isFinite(molarMass) || moles < 0 || molarMass <= 0) {
    return null;
  }
  return moles * molarMass;
}

/**
 * Text for a gram or mole input. Small amounts keep six significant digits, so a tiny positive
 * value never shows as 0.
 */
export function formatConverterValue(value: number): string {
  if (!Number.isFinite(value)) return '';
  if (Math.abs(value) >= 1) return String(Math.round(value * 1_000_000) / 1_000_000);
  return String(Number(value.toPrecision(6)));
}

export type CsvHeaders = {
  symbol: string;
  element: string;
  count: string;
  atomicMass: string;
  subtotal: string;
  massPercent: string;
};

function escapeCsvCell(value: string, delimiter: CsvLayout['delimiter']): string {
  if (value.includes(delimiter) || /["\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildBreakdownCsv(
  result: MolarSuccess,
  headers: CsvHeaders,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const cell = (value: string) => escapeCsvCell(value, layout.delimiter);
  const num = (value: number, digits: number) => value.toFixed(digits).replace('.', layout.decimal);
  const lines = [
    [
      headers.symbol,
      headers.element,
      headers.count,
      headers.atomicMass,
      headers.subtotal,
      headers.massPercent,
    ]
      .map(cell)
      .join(layout.delimiter),
  ];

  for (const el of result.elements) {
    lines.push(
      [
        el.symbol,
        el.name,
        String(el.count),
        num(el.atomicMass, 4),
        num(el.subtotal, 4),
        num(el.percent, 2),
      ]
        .map(cell)
        .join(layout.delimiter),
    );
  }

  return lines.join('\n');
}
