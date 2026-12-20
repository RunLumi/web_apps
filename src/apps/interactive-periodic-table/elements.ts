export type ElementCategory =
  | 'alkali-metal'
  | 'alkaline-earth'
  | 'transition-metal'
  | 'post-transition'
  | 'metalloid'
  | 'reactive-nonmetal'
  | 'halogen'
  | 'noble-gas'
  | 'lanthanide'
  | 'actinide';

export type ElementBlock = 's' | 'p' | 'd' | 'f';

export type MatterPhase = 'solid' | 'liquid' | 'gas' | 'unknown';

export type HeatmapMode = 'category' | 'electronegativity' | 'mass' | 'phase';

export type SubshellEntry = {
  n: number;
  l: 's' | 'p' | 'd' | 'f';
  electrons: number;
};

export type PeriodicElement = {
  z: number;
  symbol: string;
  name: string;
  mass: number;
  category: ElementCategory;
  period: number;
  group: number | null;
  block: ElementBlock;
  shells: readonly number[];
  electronegativity: number | null;
  meltingPointK: number | null;
  boilingPointK: number | null;
  phaseAt298K: MatterPhase;
  configPlain: string;
  configUnicode: string;
  configShortPlain: string;
  configShortUnicode: string;
  subshells: readonly SubshellEntry[];
  isAufbauException: boolean;
  gridRow: number;
  gridCol: number;
};

type RawElementTuple = readonly [
  z: number,
  symbol: string,
  name: string,
  mass: number,
  category: ElementCategory,
  period: number,
  group: number | null,
  block: ElementBlock,
  electronegativity: number | null,
  meltingPointK: number | null,
  boilingPointK: number | null,
];

export const MIN_TEMP_K = 0;
export const MAX_TEMP_K = 6000;
export const ROOM_TEMP_K = 298;
export const DEFAULT_ELEMENT_Z = 26;

export const SHELL_LETTERS: readonly string[] = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];

export const ELEMENT_CATEGORIES: readonly ElementCategory[] = [
  'alkali-metal',
  'alkaline-earth',
  'transition-metal',
  'post-transition',
  'metalloid',
  'reactive-nonmetal',
  'halogen',
  'noble-gas',
  'lanthanide',
  'actinide',
];

export const HEATMAP_MODES: readonly HeatmapMode[] = [
  'category',
  'electronegativity',
  'mass',
  'phase',
];

export const TEMP_PRESETS_K: readonly number[] = [0, 298, 373, 1811, 5778];

const SUBSHELL_CAPACITY: Record<'s' | 'p' | 'd' | 'f', number> = {
  s: 2,
  p: 6,
  d: 10,
  f: 14,
};

const AUFBAU_ORDER: readonly { n: number; l: 's' | 'p' | 'd' | 'f' }[] = [
  { n: 1, l: 's' },
  { n: 2, l: 's' },
  { n: 2, l: 'p' },
  { n: 3, l: 's' },
  { n: 3, l: 'p' },
  { n: 4, l: 's' },
  { n: 3, l: 'd' },
  { n: 4, l: 'p' },
  { n: 5, l: 's' },
  { n: 4, l: 'd' },
  { n: 5, l: 'p' },
  { n: 6, l: 's' },
  { n: 4, l: 'f' },
  { n: 5, l: 'd' },
  { n: 6, l: 'p' },
  { n: 7, l: 's' },
  { n: 5, l: 'f' },
  { n: 6, l: 'd' },
  { n: 7, l: 'p' },
];

const NOBLE_CORES: readonly { z: number; symbol: string }[] = [
  { z: 86, symbol: 'Rn' },
  { z: 54, symbol: 'Xe' },
  { z: 36, symbol: 'Kr' },
  { z: 18, symbol: 'Ar' },
  { z: 10, symbol: 'Ne' },
  { z: 2, symbol: 'He' },
];

const SUBSHELL_ORDER_RANK: Record<'s' | 'p' | 'd' | 'f', number> = {
  s: 0,
  p: 1,
  d: 2,
  f: 3,
};

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};

/**
 * Ground-state electron configuration overrides for known Aufbau exceptions
 * (NIST Atomic Spectra Database conventions). Each entry specifies the valence
 * subshells beyond the preceding noble-gas core.
 */
const AUFBAU_EXCEPTIONS: Readonly<Record<number, { coreZ: number; valence: readonly SubshellEntry[] }>> = {
  24: { coreZ: 18, valence: [{ n: 3, l: 'd', electrons: 5 }, { n: 4, l: 's', electrons: 1 }] }, // Cr
  29: { coreZ: 18, valence: [{ n: 3, l: 'd', electrons: 10 }, { n: 4, l: 's', electrons: 1 }] }, // Cu
  41: { coreZ: 36, valence: [{ n: 4, l: 'd', electrons: 4 }, { n: 5, l: 's', electrons: 1 }] }, // Nb
  42: { coreZ: 36, valence: [{ n: 4, l: 'd', electrons: 5 }, { n: 5, l: 's', electrons: 1 }] }, // Mo
  44: { coreZ: 36, valence: [{ n: 4, l: 'd', electrons: 7 }, { n: 5, l: 's', electrons: 1 }] }, // Ru
  45: { coreZ: 36, valence: [{ n: 4, l: 'd', electrons: 8 }, { n: 5, l: 's', electrons: 1 }] }, // Rh
  46: { coreZ: 36, valence: [{ n: 4, l: 'd', electrons: 10 }] }, // Pd
  47: { coreZ: 36, valence: [{ n: 4, l: 'd', electrons: 10 }, { n: 5, l: 's', electrons: 1 }] }, // Ag
  57: { coreZ: 54, valence: [{ n: 5, l: 'd', electrons: 1 }, { n: 6, l: 's', electrons: 2 }] }, // La
  58: { coreZ: 54, valence: [{ n: 4, l: 'f', electrons: 1 }, { n: 5, l: 'd', electrons: 1 }, { n: 6, l: 's', electrons: 2 }] }, // Ce
  64: { coreZ: 54, valence: [{ n: 4, l: 'f', electrons: 7 }, { n: 5, l: 'd', electrons: 1 }, { n: 6, l: 's', electrons: 2 }] }, // Gd
  78: { coreZ: 54, valence: [{ n: 4, l: 'f', electrons: 14 }, { n: 5, l: 'd', electrons: 9 }, { n: 6, l: 's', electrons: 1 }] }, // Pt
  79: { coreZ: 54, valence: [{ n: 4, l: 'f', electrons: 14 }, { n: 5, l: 'd', electrons: 10 }, { n: 6, l: 's', electrons: 1 }] }, // Au
  89: { coreZ: 86, valence: [{ n: 6, l: 'd', electrons: 1 }, { n: 7, l: 's', electrons: 2 }] }, // Ac
  90: { coreZ: 86, valence: [{ n: 6, l: 'd', electrons: 2 }, { n: 7, l: 's', electrons: 2 }] }, // Th
  91: { coreZ: 86, valence: [{ n: 5, l: 'f', electrons: 2 }, { n: 6, l: 'd', electrons: 1 }, { n: 7, l: 's', electrons: 2 }] }, // Pa
  92: { coreZ: 86, valence: [{ n: 5, l: 'f', electrons: 3 }, { n: 6, l: 'd', electrons: 1 }, { n: 7, l: 's', electrons: 2 }] }, // U
  93: { coreZ: 86, valence: [{ n: 5, l: 'f', electrons: 4 }, { n: 6, l: 'd', electrons: 1 }, { n: 7, l: 's', electrons: 2 }] }, // Np
  96: { coreZ: 86, valence: [{ n: 5, l: 'f', electrons: 7 }, { n: 6, l: 'd', electrons: 1 }, { n: 7, l: 's', electrons: 2 }] }, // Cm
  103: { coreZ: 86, valence: [{ n: 5, l: 'f', electrons: 14 }, { n: 7, l: 's', electrons: 2 }, { n: 7, l: 'p', electrons: 1 }] }, // Lr
};

function toSuperscript(value: number): string {
  return String(value)
    .split('')
    .map((ch) => SUPERSCRIPT_DIGITS[ch] ?? ch)
    .join('');
}

function fillAufbauSubshells(atomicNumber: number): SubshellEntry[] {
  let remaining = atomicNumber;
  const filled: SubshellEntry[] = [];
  for (const orbital of AUFBAU_ORDER) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, SUBSHELL_CAPACITY[orbital.l]);
    filled.push({ n: orbital.n, l: orbital.l, electrons: take });
    remaining -= take;
  }
  return filled;
}

function sortByPrincipalShell(entries: readonly SubshellEntry[]): SubshellEntry[] {
  return [...entries].sort((a, b) => a.n - b.n || SUBSHELL_ORDER_RANK[a.l] - SUBSHELL_ORDER_RANK[b.l]);
}

function computeShellCounts(entries: readonly SubshellEntry[]): number[] {
  const maxN = entries.reduce((acc, item) => Math.max(acc, item.n), 0);
  const shells = new Array<number>(maxN).fill(0);
  for (const entry of entries) {
    shells[entry.n - 1] += entry.electrons;
  }
  return shells;
}

function formatSubshells(entries: readonly SubshellEntry[], unicode: boolean): string {
  return entries
    .map((entry) =>
      unicode ? `${entry.n}${entry.l}${toSuperscript(entry.electrons)}` : `${entry.n}${entry.l}${entry.electrons}`,
    )
    .join(' ');
}

export type ElectronConfiguration = {
  subshells: SubshellEntry[];
  shells: number[];
  configPlain: string;
  configUnicode: string;
  configShortPlain: string;
  configShortUnicode: string;
  isAufbauException: boolean;
};

export function buildElectronConfiguration(atomicNumber: number): ElectronConfiguration {
  if (!Number.isInteger(atomicNumber) || atomicNumber < 1 || atomicNumber > 118) {
    throw new RangeError(`Atomic number must be an integer between 1 and 118 (got ${atomicNumber}).`);
  }

  const exception = AUFBAU_EXCEPTIONS[atomicNumber];
  const fullSubshells = exception
    ? sortByPrincipalShell([...fillAufbauSubshells(exception.coreZ), ...exception.valence])
    : sortByPrincipalShell(fillAufbauSubshells(atomicNumber));

  const core = NOBLE_CORES.find((candidate) => candidate.z < atomicNumber);
  let shortPlain: string;
  let shortUnicode: string;

  if (!core) {
    shortPlain = formatSubshells(fullSubshells, false);
    shortUnicode = formatSubshells(fullSubshells, true);
  } else {
    const coreSubshells = new Set(
      fillAufbauSubshells(core.z).map((item) => `${item.n}${item.l}:${item.electrons}`),
    );
    const valence = fullSubshells.filter((item) => !coreSubshells.has(`${item.n}${item.l}:${item.electrons}`));
    const corePrefix = `[${core.symbol}]`;
    shortPlain = valence.length > 0 ? `${corePrefix} ${formatSubshells(valence, false)}` : corePrefix;
    shortUnicode = valence.length > 0 ? `${corePrefix} ${formatSubshells(valence, true)}` : corePrefix;
  }

  return {
    subshells: fullSubshells,
    shells: computeShellCounts(fullSubshells),
    configPlain: formatSubshells(fullSubshells, false),
    configUnicode: formatSubshells(fullSubshells, true),
    configShortPlain: shortPlain,
    configShortUnicode: shortUnicode,
    isAufbauException: Boolean(exception),
  };
}

/**
 * Evaluates the physical phase of an element at a given temperature in Kelvin (at ~1 atm).
 * Handles Helium (liquid down to 0 K at 1 atm) and sublimating elements (where bp < mp).
 */
export function getPhaseAtTemperature(
  element: Pick<PeriodicElement, 'meltingPointK' | 'boilingPointK'>,
  kelvin: number,
): MatterPhase {
  if (!Number.isFinite(kelvin) || kelvin < 0) return 'unknown';
  const mp = element.meltingPointK;
  const bp = element.boilingPointK;

  if (mp === null && bp === null) return 'unknown';
  if (mp === null && bp !== null) {
    return kelvin < bp ? 'liquid' : 'gas';
  }
  if (mp !== null && bp === null) {
    return kelvin < mp ? 'solid' : 'liquid';
  }
  if (mp !== null && bp !== null) {
    if (bp < mp) {
      // Sublimation at 1 atm (e.g. arsenic).
      return kelvin < bp ? 'solid' : 'gas';
    }
    if (kelvin < mp) return 'solid';
    if (kelvin < bp) return 'liquid';
    return 'gas';
  }
  return 'unknown';
}

export function kelvinToCelsius(kelvin: number): number {
  return kelvin - 273.15;
}

export function kelvinToFahrenheit(kelvin: number): number {
  return (kelvin - 273.15) * (9 / 5) + 32;
}

export function clampTemperatureK(kelvin: number): number {
  if (!Number.isFinite(kelvin)) return ROOM_TEMP_K;
  return Math.max(MIN_TEMP_K, Math.min(MAX_TEMP_K, Math.round(kelvin)));
}

/**
 * Complete IUPAC dataset for all 118 elements (Z = 1..118).
 * Masses: CIAAW abridged standard atomic weights (longest-lived isotope mass for radioactive elements).
 * Electronegativity: Pauling scale (null when unmeasured or not conventionally assigned).
 * Temperatures: Melting / boiling points in Kelvin at standard pressure (1 atm).
 */
const RAW_ELEMENTS: readonly RawElementTuple[] = [
  // Period 1
  [1, 'H', 'Hydrogen', 1.008, 'reactive-nonmetal', 1, 1, 's', 2.20, 14.01, 20.28],
  [2, 'He', 'Helium', 4.0026, 'noble-gas', 1, 18, 's', null, null, 4.22],
  // Period 2
  [3, 'Li', 'Lithium', 6.94, 'alkali-metal', 2, 1, 's', 0.98, 453.65, 1603],
  [4, 'Be', 'Beryllium', 9.0122, 'alkaline-earth', 2, 2, 's', 1.57, 1560, 2742],
  [5, 'B', 'Boron', 10.81, 'metalloid', 2, 13, 'p', 2.04, 2349, 4200],
  [6, 'C', 'Carbon', 12.011, 'reactive-nonmetal', 2, 14, 'p', 2.55, 3823, 4098],
  [7, 'N', 'Nitrogen', 14.007, 'reactive-nonmetal', 2, 15, 'p', 3.04, 63.15, 77.36],
  [8, 'O', 'Oxygen', 15.999, 'reactive-nonmetal', 2, 16, 'p', 3.44, 54.36, 90.20],
  [9, 'F', 'Fluorine', 18.998, 'halogen', 2, 17, 'p', 3.98, 53.48, 85.03],
  [10, 'Ne', 'Neon', 20.180, 'noble-gas', 2, 18, 'p', null, 24.56, 27.10],
  // Period 3
  [11, 'Na', 'Sodium', 22.990, 'alkali-metal', 3, 1, 's', 0.93, 370.94, 1156],
  [12, 'Mg', 'Magnesium', 24.305, 'alkaline-earth', 3, 2, 's', 1.31, 923, 1363],
  [13, 'Al', 'Aluminium', 26.982, 'post-transition', 3, 13, 'p', 1.61, 933.47, 2743],
  [14, 'Si', 'Silicon', 28.085, 'metalloid', 3, 14, 'p', 1.90, 1687, 3538],
  [15, 'P', 'Phosphorus', 30.974, 'reactive-nonmetal', 3, 15, 'p', 2.19, 317.3, 553.7],
  [16, 'S', 'Sulfur', 32.06, 'reactive-nonmetal', 3, 16, 'p', 2.58, 388.36, 717.8],
  [17, 'Cl', 'Chlorine', 35.45, 'halogen', 3, 17, 'p', 3.16, 171.6, 239.11],
  [18, 'Ar', 'Argon', 39.948, 'noble-gas', 3, 18, 'p', null, 83.81, 87.30],
  // Period 4
  [19, 'K', 'Potassium', 39.098, 'alkali-metal', 4, 1, 's', 0.82, 336.7, 1032],
  [20, 'Ca', 'Calcium', 40.078, 'alkaline-earth', 4, 2, 's', 1.00, 1115, 1757],
  [21, 'Sc', 'Scandium', 44.956, 'transition-metal', 4, 3, 'd', 1.36, 1814, 3109],
  [22, 'Ti', 'Titanium', 47.867, 'transition-metal', 4, 4, 'd', 1.54, 1941, 3560],
  [23, 'V', 'Vanadium', 50.942, 'transition-metal', 4, 5, 'd', 1.63, 2183, 3680],
  [24, 'Cr', 'Chromium', 51.996, 'transition-metal', 4, 6, 'd', 1.66, 2180, 2944],
  [25, 'Mn', 'Manganese', 54.938, 'transition-metal', 4, 7, 'd', 1.55, 1519, 2334],
  [26, 'Fe', 'Iron', 55.845, 'transition-metal', 4, 8, 'd', 1.83, 1811, 3134],
  [27, 'Co', 'Cobalt', 58.933, 'transition-metal', 4, 9, 'd', 1.88, 1768, 3200],
  [28, 'Ni', 'Nickel', 58.693, 'transition-metal', 4, 10, 'd', 1.91, 1728, 3186],
  [29, 'Cu', 'Copper', 63.546, 'transition-metal', 4, 11, 'd', 1.90, 1357.77, 2835],
  [30, 'Zn', 'Zinc', 65.38, 'transition-metal', 4, 12, 'd', 1.65, 692.68, 1180],
  [31, 'Ga', 'Gallium', 69.723, 'post-transition', 4, 13, 'p', 1.81, 302.91, 2673],
  [32, 'Ge', 'Germanium', 72.630, 'metalloid', 4, 14, 'p', 2.01, 1211.4, 3106],
  [33, 'As', 'Arsenic', 74.922, 'metalloid', 4, 15, 'p', 2.18, 1090, 887],
  [34, 'Se', 'Selenium', 78.971, 'reactive-nonmetal', 4, 16, 'p', 2.55, 494, 958],
  [35, 'Br', 'Bromine', 79.904, 'halogen', 4, 17, 'p', 2.96, 265.8, 332.0],
  [36, 'Kr', 'Krypton', 83.798, 'noble-gas', 4, 18, 'p', 3.00, 115.78, 119.93],
  // Period 5
  [37, 'Rb', 'Rubidium', 85.468, 'alkali-metal', 5, 1, 's', 0.82, 312.45, 961],
  [38, 'Sr', 'Strontium', 87.62, 'alkaline-earth', 5, 2, 's', 0.95, 1050, 1655],
  [39, 'Y', 'Yttrium', 88.906, 'transition-metal', 5, 3, 'd', 1.22, 1799, 3609],
  [40, 'Zr', 'Zirconium', 91.224, 'transition-metal', 5, 4, 'd', 1.33, 2128, 4682],
  [41, 'Nb', 'Niobium', 92.906, 'transition-metal', 5, 5, 'd', 1.60, 2750, 5017],
  [42, 'Mo', 'Molybdenum', 95.95, 'transition-metal', 5, 6, 'd', 2.16, 2896, 4912],
  [43, 'Tc', 'Technetium', 98, 'transition-metal', 5, 7, 'd', 1.90, 2430, 4538],
  [44, 'Ru', 'Ruthenium', 101.07, 'transition-metal', 5, 8, 'd', 2.20, 2607, 4423],
  [45, 'Rh', 'Rhodium', 102.91, 'transition-metal', 5, 9, 'd', 2.28, 2237, 3968],
  [46, 'Pd', 'Palladium', 106.42, 'transition-metal', 5, 10, 'd', 2.20, 1828.05, 3236],
  [47, 'Ag', 'Silver', 107.87, 'transition-metal', 5, 11, 'd', 1.93, 1234.93, 2435],
  [48, 'Cd', 'Cadmium', 112.41, 'transition-metal', 5, 12, 'd', 1.69, 594.22, 1040],
  [49, 'In', 'Indium', 114.82, 'post-transition', 5, 13, 'p', 1.78, 429.75, 2345],
  [50, 'Sn', 'Tin', 118.71, 'post-transition', 5, 14, 'p', 1.96, 505.08, 2875],
  [51, 'Sb', 'Antimony', 121.76, 'metalloid', 5, 15, 'p', 2.05, 903.78, 1860],
  [52, 'Te', 'Tellurium', 127.60, 'metalloid', 5, 16, 'p', 2.10, 722.66, 1261],
  [53, 'I', 'Iodine', 126.90, 'halogen', 5, 17, 'p', 2.66, 386.85, 457.4],
  [54, 'Xe', 'Xenon', 131.29, 'noble-gas', 5, 18, 'p', 2.60, 161.4, 165.05],
  // Period 6
  [55, 'Cs', 'Caesium', 132.91, 'alkali-metal', 6, 1, 's', 0.79, 301.59, 944],
  [56, 'Ba', 'Barium', 137.33, 'alkaline-earth', 6, 2, 's', 0.89, 1000, 2170],
  // Lanthanides (57-71)
  [57, 'La', 'Lanthanum', 138.91, 'lanthanide', 6, null, 'f', 1.10, 1193, 3737],
  [58, 'Ce', 'Cerium', 140.12, 'lanthanide', 6, null, 'f', 1.12, 1068, 3716],
  [59, 'Pr', 'Praseodymium', 140.91, 'lanthanide', 6, null, 'f', 1.13, 1208, 3793],
  [60, 'Nd', 'Neodymium', 144.24, 'lanthanide', 6, null, 'f', 1.14, 1297, 3347],
  [61, 'Pm', 'Promethium', 145, 'lanthanide', 6, null, 'f', 1.13, 1315, 3273],
  [62, 'Sm', 'Samarium', 150.36, 'lanthanide', 6, null, 'f', 1.17, 1345, 2067],
  [63, 'Eu', 'Europium', 151.96, 'lanthanide', 6, null, 'f', 1.20, 1099, 1802],
  [64, 'Gd', 'Gadolinium', 157.25, 'lanthanide', 6, null, 'f', 1.20, 1585, 3546],
  [65, 'Tb', 'Terbium', 158.93, 'lanthanide', 6, null, 'f', 1.20, 1629, 3503],
  [66, 'Dy', 'Dysprosium', 162.50, 'lanthanide', 6, null, 'f', 1.22, 1680, 2840],
  [67, 'Ho', 'Holmium', 164.93, 'lanthanide', 6, null, 'f', 1.23, 1734, 2993],
  [68, 'Er', 'Erbium', 167.26, 'lanthanide', 6, null, 'f', 1.24, 1802, 3141],
  [69, 'Tm', 'Thulium', 168.93, 'lanthanide', 6, null, 'f', 1.25, 1818, 2223],
  [70, 'Yb', 'Ytterbium', 173.05, 'lanthanide', 6, null, 'f', 1.10, 1097, 1469],
  [71, 'Lu', 'Lutetium', 174.97, 'lanthanide', 6, null, 'd', 1.27, 1925, 3675],
  // Period 6 (cont.)
  [72, 'Hf', 'Hafnium', 178.49, 'transition-metal', 6, 4, 'd', 1.30, 2506, 4876],
  [73, 'Ta', 'Tantalum', 180.95, 'transition-metal', 6, 5, 'd', 1.50, 3290, 5731],
  [74, 'W', 'Tungsten', 183.84, 'transition-metal', 6, 6, 'd', 2.36, 3695, 5828],
  [75, 'Re', 'Rhenium', 186.21, 'transition-metal', 6, 7, 'd', 1.90, 3459, 5869],
  [76, 'Os', 'Osmium', 190.23, 'transition-metal', 6, 8, 'd', 2.20, 3306, 5285],
  [77, 'Ir', 'Iridium', 192.22, 'transition-metal', 6, 9, 'd', 2.20, 2719, 4701],
  [78, 'Pt', 'Platinum', 195.08, 'transition-metal', 6, 10, 'd', 2.28, 2041.4, 4098],
  [79, 'Au', 'Gold', 196.967, 'transition-metal', 6, 11, 'd', 2.54, 1337.33, 3129],
  [80, 'Hg', 'Mercury', 200.59, 'transition-metal', 6, 12, 'd', 2.00, 234.32, 629.88],
  [81, 'Tl', 'Thallium', 204.38, 'post-transition', 6, 13, 'p', 1.62, 577, 1746],
  [82, 'Pb', 'Lead', 207.2, 'post-transition', 6, 14, 'p', 2.33, 600.61, 2022],
  [83, 'Bi', 'Bismuth', 208.98, 'post-transition', 6, 15, 'p', 2.02, 544.7, 1837],
  [84, 'Po', 'Polonium', 209, 'post-transition', 6, 16, 'p', 2.00, 527, 1235],
  [85, 'At', 'Astatine', 210, 'halogen', 6, 17, 'p', 2.20, 575, 610],
  [86, 'Rn', 'Radon', 222, 'noble-gas', 6, 18, 'p', 2.20, 202, 211.5],
  // Period 7
  [87, 'Fr', 'Francium', 223, 'alkali-metal', 7, 1, 's', 0.70, 300, 950],
  [88, 'Ra', 'Radium', 226, 'alkaline-earth', 7, 2, 's', 0.90, 973, 2010],
  // Actinides (89-103)
  [89, 'Ac', 'Actinium', 227, 'actinide', 7, null, 'f', 1.10, 1323, 3471],
  [90, 'Th', 'Thorium', 232.04, 'actinide', 7, null, 'f', 1.30, 2115, 5061],
  [91, 'Pa', 'Protactinium', 231.04, 'actinide', 7, null, 'f', 1.50, 1841, 4300],
  [92, 'U', 'Uranium', 238.03, 'actinide', 7, null, 'f', 1.38, 1405.3, 4404],
  [93, 'Np', 'Neptunium', 237, 'actinide', 7, null, 'f', 1.36, 917, 4273],
  [94, 'Pu', 'Plutonium', 244, 'actinide', 7, null, 'f', 1.28, 912.5, 3501],
  [95, 'Am', 'Americium', 243, 'actinide', 7, null, 'f', 1.30, 1449, 2880],
  [96, 'Cm', 'Curium', 247, 'actinide', 7, null, 'f', 1.30, 1613, 3383],
  [97, 'Bk', 'Berkelium', 247, 'actinide', 7, null, 'f', 1.30, 1259, 2900],
  [98, 'Cf', 'Californium', 251, 'actinide', 7, null, 'f', 1.30, 1173, 1743],
  [99, 'Es', 'Einsteinium', 252, 'actinide', 7, null, 'f', 1.30, 1133, 1269],
  [100, 'Fm', 'Fermium', 257, 'actinide', 7, null, 'f', 1.30, 1800, null],
  [101, 'Md', 'Mendelevium', 258, 'actinide', 7, null, 'f', 1.30, 1100, null],
  [102, 'No', 'Nobelium', 259, 'actinide', 7, null, 'f', 1.30, 1100, null],
  [103, 'Lr', 'Lawrencium', 266, 'actinide', 7, null, 'd', 1.30, 1900, null],
  // Period 7 (cont.)
  [104, 'Rf', 'Rutherfordium', 267, 'transition-metal', 7, 4, 'd', null, null, null],
  [105, 'Db', 'Dubnium', 268, 'transition-metal', 7, 5, 'd', null, null, null],
  [106, 'Sg', 'Seaborgium', 269, 'transition-metal', 7, 6, 'd', null, null, null],
  [107, 'Bh', 'Bohrium', 270, 'transition-metal', 7, 7, 'd', null, null, null],
  [108, 'Hs', 'Hassium', 277, 'transition-metal', 7, 8, 'd', null, null, null],
  [109, 'Mt', 'Meitnerium', 278, 'transition-metal', 7, 9, 'd', null, null, null],
  [110, 'Ds', 'Darmstadtium', 281, 'transition-metal', 7, 10, 'd', null, null, null],
  [111, 'Rg', 'Roentgenium', 282, 'transition-metal', 7, 11, 'd', null, null, null],
  [112, 'Cn', 'Copernicium', 285, 'transition-metal', 7, 12, 'd', null, null, null],
  [113, 'Nh', 'Nihonium', 286, 'post-transition', 7, 13, 'p', null, null, null],
  [114, 'Fl', 'Flerovium', 289, 'post-transition', 7, 14, 'p', null, null, null],
  [115, 'Mc', 'Moscovium', 290, 'post-transition', 7, 15, 'p', null, null, null],
  [116, 'Lv', 'Livermorium', 293, 'post-transition', 7, 16, 'p', null, null, null],
  [117, 'Ts', 'Tennessine', 294, 'halogen', 7, 17, 'p', null, null, null],
  [118, 'Og', 'Oganesson', 294, 'noble-gas', 7, 18, 'p', null, null, null],
];

function computeGridPosition(z: number, period: number, group: number | null): { gridRow: number; gridCol: number } {
  if (z >= 57 && z <= 71) {
    return { gridRow: 9, gridCol: z - 57 + 4 };
  }
  if (z >= 89 && z <= 103) {
    return { gridRow: 10, gridCol: z - 89 + 4 };
  }
  return { gridRow: period, gridCol: group ?? 3 };
}

export const PERIODIC_ELEMENTS: readonly PeriodicElement[] = RAW_ELEMENTS.map(
  ([z, symbol, name, mass, category, period, group, block, electronegativity, meltingPointK, boilingPointK]) => {
    const config = buildElectronConfiguration(z);
    const { gridRow, gridCol } = computeGridPosition(z, period, group);
    return {
      z,
      symbol,
      name,
      mass,
      category,
      period,
      group,
      block,
      shells: config.shells,
      electronegativity,
      meltingPointK,
      boilingPointK,
      phaseAt298K: getPhaseAtTemperature({ meltingPointK, boilingPointK }, ROOM_TEMP_K),
      configPlain: config.configPlain,
      configUnicode: config.configUnicode,
      configShortPlain: config.configShortPlain,
      configShortUnicode: config.configShortUnicode,
      subshells: config.subshells,
      isAufbauException: config.isAufbauException,
      gridRow,
      gridCol,
    };
  },
);

export const ELEMENT_BY_Z: ReadonlyMap<number, PeriodicElement> = new Map(
  PERIODIC_ELEMENTS.map((el) => [el.z, el]),
);

export const ELEMENT_BY_SYMBOL: ReadonlyMap<string, PeriodicElement> = new Map(
  PERIODIC_ELEMENTS.map((el) => [el.symbol.toLowerCase(), el]),
);

export function getElementByZ(z: number): PeriodicElement | undefined {
  return ELEMENT_BY_Z.get(z);
}

export function getMolarMass(symbolOrZ: string | number): number | null {
  if (typeof symbolOrZ === 'number') {
    return ELEMENT_BY_Z.get(symbolOrZ)?.mass ?? null;
  }
  const normalized = symbolOrZ.trim().toLowerCase();
  if (!normalized) return null;
  return ELEMENT_BY_SYMBOL.get(normalized)?.mass ?? null;
}

export function formatShellDistribution(shells: readonly number[]): string {
  return shells.join(' · ');
}

export function getValenceElectrons(element: PeriodicElement): number {
  return element.shells[element.shells.length - 1] ?? 0;
}

export function searchElements(
  elements: readonly PeriodicElement[],
  query: string,
): Set<number> {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return new Set(elements.map((el) => el.z));
  }
  const matched = new Set<number>();
  for (const el of elements) {
    if (
      String(el.z) === trimmed ||
      String(el.z).startsWith(trimmed) ||
      el.symbol.toLowerCase() === trimmed ||
      el.symbol.toLowerCase().includes(trimmed) ||
      el.name.toLowerCase().includes(trimmed)
    ) {
      matched.add(el.z);
    }
  }
  return matched;
}

export type PhaseCounts = {
  solid: number;
  liquid: number;
  gas: number;
  unknown: number;
};

export function getPhaseCounts(
  elements: readonly PeriodicElement[],
  kelvin: number,
): PhaseCounts {
  const counts: PhaseCounts = { solid: 0, liquid: 0, gas: 0, unknown: 0 };
  for (const el of elements) {
    counts[getPhaseAtTemperature(el, kelvin)] += 1;
  }
  return counts;
}

export const CATEGORY_COLORS: Readonly<Record<ElementCategory, { bg: string; border: string; text: string }>> = {
  'alkali-metal': { bg: '#fee2e2', border: '#ef4444', text: '#7f1d1d' },
  'alkaline-earth': { bg: '#ffedd5', border: '#f97316', text: '#7c2d12' },
  'transition-metal': { bg: '#dbeafe', border: '#3b82f6', text: '#1e3a8a' },
  'post-transition': { bg: '#e0e7ff', border: '#6366f1', text: '#312e81' },
  'metalloid': { bg: '#ccfbf1', border: '#14b8a6', text: '#134e4a' },
  'reactive-nonmetal': { bg: '#dcfce7', border: '#22c55e', text: '#14532d' },
  'halogen': { bg: '#fef9c3', border: '#eab308', text: '#713f12' },
  'noble-gas': { bg: '#f3e8ff', border: '#a855f7', text: '#581c87' },
  'lanthanide': { bg: '#fce7f3', border: '#ec4899', text: '#831843' },
  'actinide': { bg: '#ffe4e6', border: '#f43f5e', text: '#881337' },
};

export const PHASE_COLORS: Readonly<Record<MatterPhase, { bg: string; border: string; text: string }>> = {
  solid: { bg: '#e2e8f0', border: '#475569', text: '#0f172a' },
  liquid: { bg: '#bae6fd', border: '#0284c7', text: '#0c4a6e' },
  gas: { bg: '#fecaca', border: '#dc2626', text: '#7f1d1d' },
  unknown: { bg: '#f1f5f9', border: '#94a3b8', text: '#475569' },
};

export const MIN_ELECTRONEGATIVITY = 0.7;
export const MAX_ELECTRONEGATIVITY = 3.98;
export const MIN_MASS = 1.008;
export const MAX_MASS = 294;

export function getHeatmapColors(
  element: PeriodicElement,
  mode: HeatmapMode,
  kelvin: number,
): { bg: string; border: string; text: string } {
  if (mode === 'category') {
    return CATEGORY_COLORS[element.category];
  }
  if (mode === 'phase') {
    return PHASE_COLORS[getPhaseAtTemperature(element, kelvin)];
  }
  if (mode === 'electronegativity') {
    if (element.electronegativity === null) {
      return { bg: '#f1f5f9', border: '#94a3b8', text: '#475569' };
    }
    const t = Math.max(
      0,
      Math.min(1, (element.electronegativity - MIN_ELECTRONEGATIVITY) / (MAX_ELECTRONEGATIVITY - MIN_ELECTRONEGATIVITY)),
    );
    const hue = Math.round(215 - t * 200);
    const light = Math.round(92 - t * 26);
    const borderLight = Math.round(62 - t * 18);
    return {
      bg: `hsl(${hue}, 82%, ${light}%)`,
      border: `hsl(${hue}, 78%, ${borderLight}%)`,
      text: t > 0.62 ? '#ffffff' : '#0f172a',
    };
  }
  // mode === 'mass'
  const t = Math.max(0, Math.min(1, Math.log10(element.mass / MIN_MASS) / Math.log10(MAX_MASS / MIN_MASS)));
  const hue = Math.round(165 - t * 145);
  const light = Math.round(92 - t * 28);
  const borderLight = Math.round(58 - t * 18);
  return {
    bg: `hsl(${hue}, 72%, ${light}%)`,
    border: `hsl(${hue}, 72%, ${borderLight}%)`,
    text: t > 0.65 ? '#ffffff' : '#0f172a',
  };
}
