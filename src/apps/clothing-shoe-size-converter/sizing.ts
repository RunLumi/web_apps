export const CM_PER_INCH = 2.54;

export type ApparelCategoryId =
  | 'mens-shoes'
  | 'womens-shoes'
  | 'kids-shoes'
  | 'mens-tops'
  | 'womens-tops'
  | 'jeans-waist'
  | 'mens-suits'
  | 'hats-gloves';

export type AccessoryKind = 'hats' | 'gloves';

export type SizeSystemId =
  | 'us'
  | 'uk'
  | 'eu'
  | 'jp'
  | 'it'
  | 'fr'
  | 'alpha'
  | 'usUk'
  | 'cm'
  | 'in';

export type SizeRow = {
  id: string;
  cm: number;
  inches: number;
  values: Partial<Record<SizeSystemId, string>>;
};

export type CategorySpec = {
  id: ApparelCategoryId;
  systems: readonly SizeSystemId[];
  defaultSystem: SizeSystemId;
  defaultRowIndex: number;
  minCm: number;
  maxCm: number;
  stepCm: number;
  minIn: number;
  maxIn: number;
  stepIn: number;
  hasRuler: boolean;
  measureKind: 'foot' | 'chest' | 'bust' | 'waist' | 'head' | 'palm';
  rows: readonly SizeRow[];
};

export const APPAREL_CATEGORIES: readonly ApparelCategoryId[] = [
  'mens-shoes',
  'womens-shoes',
  'kids-shoes',
  'mens-tops',
  'womens-tops',
  'jeans-waist',
  'mens-suits',
  'hats-gloves',
];

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function cmToIn(cm: number): number {
  return cm / CM_PER_INCH;
}

export function inToCm(inches: number): number {
  return inches * CM_PER_INCH;
}

function fmtCm(cm: number): string {
  return cm.toFixed(1);
}

function fmtIn(inches: number, digits = 2): string {
  return inches.toFixed(digits);
}

function shoeRow(
  id: string,
  us: string,
  uk: string,
  eu: string,
  jp: string | null,
  cm: number,
): SizeRow {
  const inches = roundTo(cmToIn(cm), 2);
  const values: Partial<Record<SizeSystemId, string>> = {
    us,
    uk,
    eu,
    cm: fmtCm(cm),
    in: fmtIn(inches, 2),
  };
  if (jp !== null) {
    values.jp = jp;
  }
  return { id, cm, inches, values };
}

export const MENS_SHOES_ROWS: readonly SizeRow[] = [
  shoeRow('ms-6', '6', '5.5', '38.5', '24.0', 24.0),
  shoeRow('ms-6.5', '6.5', '6', '39', '24.5', 24.5),
  shoeRow('ms-7', '7', '6.5', '40', '25.0', 25.0),
  shoeRow('ms-7.5', '7.5', '7', '40.5', '25.5', 25.5),
  shoeRow('ms-8', '8', '7.5', '41', '26.0', 26.0),
  shoeRow('ms-8.5', '8.5', '8', '42', '26.5', 26.5),
  shoeRow('ms-9', '9', '8.5', '42.5', '27.0', 27.0),
  shoeRow('ms-9.5', '9.5', '9', '43', '27.5', 27.5),
  shoeRow('ms-10', '10', '9.5', '44', '28.0', 28.0),
  shoeRow('ms-10.5', '10.5', '10', '44.5', '28.5', 28.5),
  shoeRow('ms-11', '11', '10.5', '45', '29.0', 29.0),
  shoeRow('ms-11.5', '11.5', '11', '45.5', '29.5', 29.5),
  shoeRow('ms-12', '12', '11.5', '46', '30.0', 30.0),
  shoeRow('ms-13', '13', '12.5', '47.5', '31.0', 31.0),
  shoeRow('ms-14', '14', '13.5', '48.5', '32.0', 32.0),
];

export const WOMENS_SHOES_ROWS: readonly SizeRow[] = [
  shoeRow('ws-5', '5', '3', '35.5', '22.0', 22.0),
  shoeRow('ws-5.5', '5.5', '3.5', '36', '22.5', 22.5),
  shoeRow('ws-6', '6', '4', '36.5', '23.0', 23.0),
  shoeRow('ws-6.5', '6.5', '4.5', '37.5', '23.5', 23.5),
  shoeRow('ws-7', '7', '5', '38', '24.0', 24.0),
  shoeRow('ws-7.5', '7.5', '5.5', '38.5', '24.5', 24.5),
  shoeRow('ws-8', '8', '6', '39', '25.0', 25.0),
  shoeRow('ws-8.5', '8.5', '6.5', '40', '25.5', 25.5),
  shoeRow('ws-9', '9', '7', '40.5', '26.0', 26.0),
  shoeRow('ws-9.5', '9.5', '7.5', '41', '26.5', 26.5),
  shoeRow('ws-10', '10', '8', '42', '27.0', 27.0),
  shoeRow('ws-10.5', '10.5', '8.5', '42.5', '27.5', 27.5),
  shoeRow('ws-11', '11', '9', '43', '28.0', 28.0),
  shoeRow('ws-12', '12', '10', '44.5', '29.0', 29.0),
];

export const KIDS_SHOES_ROWS: readonly SizeRow[] = [
  shoeRow('ks-5c', '5C', '4', '20', null, 12.0),
  shoeRow('ks-6c', '6C', '5', '22', null, 13.0),
  shoeRow('ks-7c', '7C', '6', '23.5', null, 14.0),
  shoeRow('ks-8c', '8C', '7', '25', null, 15.0),
  shoeRow('ks-9c', '9C', '8', '26', null, 15.5),
  shoeRow('ks-10c', '10C', '9', '27', null, 16.5),
  shoeRow('ks-11c', '11C', '10', '28', null, 17.5),
  shoeRow('ks-12c', '12C', '11', '29.5', null, 18.5),
  shoeRow('ks-13c', '13C', '12', '31', null, 19.5),
  shoeRow('ks-1y', '1Y', '13', '32', null, 20.0),
  shoeRow('ks-2y', '2Y', '1', '33.5', null, 21.0),
  shoeRow('ks-3y', '3Y', '2', '35', null, 22.0),
  shoeRow('ks-4y', '4Y', '3', '36', null, 22.5),
  shoeRow('ks-5y', '5Y', '4', '37.5', null, 23.5),
  shoeRow('ks-6y', '6Y', '5', '38.5', null, 24.0),
];

function mensTopRow(
  alpha: string,
  chestIn: number,
  eu: string,
  jp: string,
): SizeRow {
  const cm = roundTo(inToCm(chestIn), 1);
  return {
    id: `mt-${alpha.toLowerCase()}`,
    cm,
    inches: chestIn,
    values: {
      alpha,
      usUk: String(chestIn),
      eu,
      jp,
      cm: fmtCm(cm),
      in: fmtIn(chestIn, 1),
    },
  };
}

export const MENS_TOPS_ROWS: readonly SizeRow[] = [
  mensTopRow('XS', 34, '44', 'S'),
  mensTopRow('S', 36, '46', 'M'),
  mensTopRow('M', 38, '48', 'L'),
  mensTopRow('L', 40, '50', 'XL'),
  mensTopRow('XL', 42, '52', '2XL'),
  mensTopRow('2XL', 44, '54', '3XL'),
  mensTopRow('3XL', 46, '56', '4XL'),
];

function womensTopRow(
  alpha: string,
  us: string,
  uk: string,
  eu: string,
  it: string,
  fr: string,
  jp: string,
  bustCm: number,
): SizeRow {
  const inches = roundTo(cmToIn(bustCm), 1);
  return {
    id: `wt-${alpha.toLowerCase()}`,
    cm: bustCm,
    inches,
    values: {
      alpha,
      us,
      uk,
      eu,
      it,
      fr,
      jp,
      cm: fmtCm(bustCm),
      in: fmtIn(inches, 1),
    },
  };
}

export const WOMENS_TOPS_ROWS: readonly SizeRow[] = [
  womensTopRow('XXS', '0', '4', '32', '36', '34', '5', 79.0),
  womensTopRow('XS', '2', '6', '34', '38', '36', '7', 82.0),
  womensTopRow('S', '4', '8', '36', '40', '38', '9', 86.0),
  womensTopRow('M', '6', '10', '38', '42', '40', '11', 90.0),
  womensTopRow('L', '8', '12', '40', '44', '42', '13', 94.0),
  womensTopRow('XL', '10', '14', '42', '46', '44', '15', 98.0),
  womensTopRow('XXL', '12', '16', '44', '48', '46', '17', 103.0),
];

function jeansRow(waistIn: number, eu: string, alpha: string): SizeRow {
  const cm = roundTo(inToCm(waistIn), 1);
  return {
    id: `jw-${waistIn}`,
    cm,
    inches: waistIn,
    values: {
      in: fmtIn(waistIn, 0),
      cm: fmtCm(cm),
      us: String(waistIn),
      eu,
      alpha,
    },
  };
}

export const JEANS_WAIST_ROWS: readonly SizeRow[] = [
  jeansRow(28, '44', 'XS'),
  jeansRow(29, '45', 'S'),
  jeansRow(30, '46', 'S'),
  jeansRow(31, '47', 'M'),
  jeansRow(32, '48', 'M'),
  jeansRow(33, '49', 'L'),
  jeansRow(34, '50', 'L'),
  jeansRow(36, '52', 'XL'),
  jeansRow(38, '54', '2XL'),
  jeansRow(40, '56', '3XL'),
  jeansRow(42, '58', '4XL'),
];

function suitRow(chestIn: number, jp: string): SizeRow {
  const eu = String(chestIn + 10);
  const cm = roundTo(inToCm(chestIn), 1);
  return {
    id: `msuit-${chestIn}`,
    cm,
    inches: chestIn,
    values: {
      usUk: String(chestIn),
      eu,
      it: eu,
      fr: eu,
      jp,
      in: fmtIn(chestIn, 0),
      cm: fmtCm(cm),
    },
  };
}

export const MENS_SUITS_ROWS: readonly SizeRow[] = [
  suitRow(34, 'XS'),
  suitRow(36, 'S'),
  suitRow(38, 'M'),
  suitRow(40, 'L'),
  suitRow(42, 'XL'),
  suitRow(44, '2XL'),
  suitRow(46, '3XL'),
  suitRow(48, '4XL'),
  suitRow(50, '5XL'),
];

function hatRow(
  alpha: string,
  us: string,
  uk: string,
  eu: number,
): SizeRow {
  const inches = roundTo(cmToIn(eu), 2);
  return {
    id: `hat-${eu}`,
    cm: eu,
    inches,
    values: {
      alpha,
      us,
      uk,
      eu: String(eu),
      cm: fmtCm(eu),
      in: fmtIn(inches, 2),
    },
  };
}

export const HATS_ROWS: readonly SizeRow[] = [
  hatRow('XS', '6 5/8', '6 1/2', 53),
  hatRow('XS', '6 3/4', '6 5/8', 54),
  hatRow('S', '6 7/8', '6 3/4', 55),
  hatRow('S', '7', '6 7/8', 56),
  hatRow('M', '7 1/8', '7', 57),
  hatRow('M', '7 1/4', '7 1/8', 58),
  hatRow('L', '7 3/8', '7 1/4', 59),
  hatRow('L', '7 1/2', '7 3/8', 60),
  hatRow('XL', '7 5/8', '7 1/2', 61),
  hatRow('XL', '7 3/4', '7 5/8', 62),
  hatRow('XXL', '7 7/8', '7 3/4', 63),
];

function gloveRow(alpha: string, sizeNum: number): SizeRow {
  const cm = roundTo(inToCm(sizeNum), 1);
  const label = Number.isInteger(sizeNum) ? String(sizeNum) : sizeNum.toFixed(1);
  return {
    id: `glove-${label}`,
    cm,
    inches: sizeNum,
    values: {
      alpha,
      us: label,
      uk: label,
      eu: label,
      cm: fmtCm(cm),
      in: fmtIn(sizeNum, 1),
    },
  };
}

export const GLOVES_ROWS: readonly SizeRow[] = [
  gloveRow('XS', 6.5),
  gloveRow('S', 7),
  gloveRow('S', 7.5),
  gloveRow('M', 8),
  gloveRow('M', 8.5),
  gloveRow('L', 9),
  gloveRow('L', 9.5),
  gloveRow('XL', 10),
  gloveRow('XL', 10.5),
  gloveRow('XXL', 11),
];

export function getCategorySpec(
  category: ApparelCategoryId,
  accessoryKind: AccessoryKind = 'hats',
): CategorySpec {
  switch (category) {
    case 'mens-shoes':
      return {
        id: category,
        systems: ['us', 'uk', 'eu', 'jp', 'cm', 'in'],
        defaultSystem: 'us',
        defaultRowIndex: 6, // US 9 / 27.0 cm
        minCm: 24.0,
        maxCm: 32.0,
        stepCm: 0.5,
        minIn: 9.45,
        maxIn: 12.6,
        stepIn: 0.1,
        hasRuler: true,
        measureKind: 'foot',
        rows: MENS_SHOES_ROWS,
      };
    case 'womens-shoes':
      return {
        id: category,
        systems: ['us', 'uk', 'eu', 'jp', 'cm', 'in'],
        defaultSystem: 'us',
        defaultRowIndex: 4, // US 7 / 24.0 cm
        minCm: 22.0,
        maxCm: 29.0,
        stepCm: 0.5,
        minIn: 8.66,
        maxIn: 11.42,
        stepIn: 0.1,
        hasRuler: true,
        measureKind: 'foot',
        rows: WOMENS_SHOES_ROWS,
      };
    case 'kids-shoes':
      return {
        id: category,
        systems: ['us', 'uk', 'eu', 'cm', 'in'],
        defaultSystem: 'us',
        defaultRowIndex: 5, // US 10C / 16.5 cm
        minCm: 12.0,
        maxCm: 24.0,
        stepCm: 0.5,
        minIn: 4.72,
        maxIn: 9.45,
        stepIn: 0.1,
        hasRuler: true,
        measureKind: 'foot',
        rows: KIDS_SHOES_ROWS,
      };
    case 'mens-tops':
      return {
        id: category,
        systems: ['alpha', 'usUk', 'eu', 'jp', 'cm', 'in'],
        defaultSystem: 'alpha',
        defaultRowIndex: 2, // M / 38 in
        minCm: 86.4,
        maxCm: 116.8,
        stepCm: 0.5,
        minIn: 34.0,
        maxIn: 46.0,
        stepIn: 0.5,
        hasRuler: false,
        measureKind: 'chest',
        rows: MENS_TOPS_ROWS,
      };
    case 'womens-tops':
      return {
        id: category,
        systems: ['alpha', 'us', 'uk', 'eu', 'it', 'fr', 'jp', 'cm', 'in'],
        defaultSystem: 'alpha',
        defaultRowIndex: 3, // M / US 6 / EU 38
        minCm: 79.0,
        maxCm: 103.0,
        stepCm: 0.5,
        minIn: 31.1,
        maxIn: 40.6,
        stepIn: 0.5,
        hasRuler: false,
        measureKind: 'bust',
        rows: WOMENS_TOPS_ROWS,
      };
    case 'jeans-waist':
      return {
        id: category,
        systems: ['in', 'cm', 'us', 'eu', 'alpha'],
        defaultSystem: 'in',
        defaultRowIndex: 4, // 32 in / EU 48
        minCm: 71.1,
        maxCm: 106.7,
        stepCm: 0.5,
        minIn: 28.0,
        maxIn: 42.0,
        stepIn: 1.0,
        hasRuler: false,
        measureKind: 'waist',
        rows: JEANS_WAIST_ROWS,
      };
    case 'mens-suits':
      return {
        id: category,
        systems: ['usUk', 'eu', 'it', 'fr', 'jp', 'in', 'cm'],
        defaultSystem: 'usUk',
        defaultRowIndex: 3, // US/UK 40 / EU 50
        minCm: 86.4,
        maxCm: 127.0,
        stepCm: 0.5,
        minIn: 34.0,
        maxIn: 50.0,
        stepIn: 1.0,
        hasRuler: false,
        measureKind: 'chest',
        rows: MENS_SUITS_ROWS,
      };
    case 'hats-gloves':
      if (accessoryKind === 'gloves') {
        return {
          id: category,
          systems: ['alpha', 'us', 'uk', 'eu', 'cm', 'in'],
          defaultSystem: 'alpha',
          defaultRowIndex: 4, // M / 8.5 / 21.6 cm
          minCm: 16.5,
          maxCm: 27.9,
          stepCm: 0.2,
          minIn: 6.5,
          maxIn: 11.0,
          stepIn: 0.5,
          hasRuler: true,
          measureKind: 'palm',
          rows: GLOVES_ROWS,
        };
      }
      return {
        id: category,
        systems: ['alpha', 'us', 'uk', 'eu', 'cm', 'in'],
        defaultSystem: 'eu',
        defaultRowIndex: 4, // M / EU 57 / 57.0 cm
        minCm: 53.0,
        maxCm: 63.0,
        stepCm: 0.5,
        minIn: 20.87,
        maxIn: 24.8,
        stepIn: 0.1,
        hasRuler: true,
        measureKind: 'head',
        rows: HATS_ROWS,
      };
  }
}

export function findClosestByCm(
  rows: readonly SizeRow[],
  cm: number,
  toleranceCm = 0.8,
): SizeRow | null {
  if (!Number.isFinite(cm) || rows.length === 0) return null;
  const cmValues: number[] = rows.map((r) => r.cm);
  const minVal = cmValues.reduce((acc, v) => Math.min(acc, v), cmValues[0]);
  const maxVal = cmValues.reduce((acc, v) => Math.max(acc, v), cmValues[0]);
  if (cm < minVal - toleranceCm || cm > maxVal + toleranceCm) {
    return null;
  }
  let best = rows[0];
  let bestDiff = Math.abs(rows[0].cm - cm);
  for (let i = 1; i < rows.length; i += 1) {
    const diff = Math.abs(rows[i].cm - cm);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = rows[i];
    }
  }
  return best;
}

export function findClosestByIn(
  rows: readonly SizeRow[],
  inches: number,
  toleranceIn = 0.35,
): SizeRow | null {
  if (!Number.isFinite(inches) || rows.length === 0) return null;
  return findClosestByCm(rows, inToCm(inches), inToCm(toleranceIn));
}

export function findBySystemValue(
  rows: readonly SizeRow[],
  system: SizeSystemId,
  value: string,
): SizeRow | null {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;
  for (const row of rows) {
    const cell = row.values[system];
    if (cell !== undefined && cell.toLowerCase() === normalized) {
      return row;
    }
  }
  return null;
}

export function getUniqueSystemOptions(
  rows: readonly SizeRow[],
  system: SizeSystemId,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of rows) {
    const val = row.values[system];
    if (val !== undefined && !seen.has(val)) {
      seen.add(val);
      out.push(val);
    }
  }
  return out;
}

export function getAthleticHalfSizeUp(
  category: ApparelCategoryId,
  row: SizeRow,
): SizeRow | null {
  if (category !== 'mens-shoes' && category !== 'womens-shoes') {
    return null;
  }
  const rows = category === 'mens-shoes' ? MENS_SHOES_ROWS : WOMENS_SHOES_ROWS;
  const idx = rows.findIndex((r) => r.id === row.id);
  if (idx === -1 || idx + 1 >= rows.length) {
    return null;
  }
  const next = rows[idx + 1];
  const currUs = Number(row.values.us);
  const nextUs = Number(next.values.us);
  if (Number.isFinite(currUs) && Number.isFinite(nextUs) && nextUs - currUs <= 0.6) {
    return next;
  }
  return null;
}

export function formatMondopointMm(cm: number): number {
  return Math.round(cm * 10);
}

export function buildSizeCardSummary(
  title: string,
  items: readonly { label: string; value: string }[],
  footerNote?: string,
): string {
  const lines: string[] = [title];
  for (const item of items) {
    lines.push(`${item.label}: ${item.value}`);
  }
  if (footerNote) {
    lines.push(footerNote);
  }
  return lines.join('\n');
}
