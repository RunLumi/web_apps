export type FractionFormat = 'ascii' | 'unicode' | 'decimal';

export type UnitKey =
  'cup' | 'tbsp' | 'tsp' | 'g' | 'kg' | 'oz' | 'lb' | 'ml' | 'l' | 'pinch' | 'clove' | 'none';

export type IngredientDensity = {
  id: string;
  gramsPerCup: number;
};

export type ParsedLine =
  | {
      kind: 'blank';
      raw: string;
    }
  | {
      kind: 'header';
      raw: string;
    }
  | {
      kind: 'text';
      raw: string;
    }
  | {
      kind: 'ingredient';
      raw: string;
      prefix: string;
      qtyMin: number;
      qtyMax: number;
      isRange: boolean;
      rawQty: string;
      unit: UnitKey;
      rawUnit: string;
      ingredient: string;
      density: IngredientDensity | null;
    };

export type ApproxGrams = {
  min: number;
  max: number;
  isRange: boolean;
};

export type ScaledLine =
  | {
      kind: 'blank' | 'header' | 'text';
      raw: string;
      scaledLineText: string;
    }
  | {
      kind: 'ingredient';
      raw: string;
      prefix: string;
      rawQty: string;
      rawUnit: string;
      originalQtyText: string;
      scaledMin: number;
      scaledMax: number;
      isRange: boolean;
      scaledQtyText: string;
      unit: UnitKey;
      scaledUnitText: string;
      ingredient: string;
      approxGrams: ApproxGrams | null;
      approxGramsText: string;
      densityId: string | null;
      scaledLineText: string;
    };

export type ScaleResult = {
  factor: number;
  lines: ScaledLine[];
  outputText: string;
  ingredientCount: number;
};

export const MIN_SERVINGS = 0.1;
export const MAX_SERVINGS = 1000;
export const MAX_LINES = 200;
export const MAX_INPUT_LENGTH = 20000;

export const DEFAULT_ORIGINAL_SERVINGS = 4;
export const DEFAULT_TARGET_SERVINGS = 6;
export const MULTIPLIER_PRESETS = [0.5, 1, 1.5, 2, 3] as const;

export const DEFAULT_RECIPE = [
  '1 1/2 cups all-purpose flour',
  '2 tbsp sugar',
  '1/2 tsp salt',
  '1 1/4 cups milk',
  '3 tbsp melted butter',
  '1 large egg',
].join('\n');

const UNICODE_FRACTIONS: Readonly<Record<string, number>> = {
  '½': 1 / 2,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 1 / 4,
  '¾': 3 / 4,
  '⅛': 1 / 8,
  '⅜': 3 / 8,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
};

const UNICODE_FRACTION_CLASS = '½⅓⅔¼¾⅛⅜⅝⅞';

type KitchenFraction = {
  value: number;
  ascii: string;
  unicode: string;
};

const KITCHEN_FRACTIONS: readonly KitchenFraction[] = [
  { value: 0, ascii: '', unicode: '' },
  { value: 1 / 8, ascii: '1/8', unicode: '⅛' },
  { value: 1 / 4, ascii: '1/4', unicode: '¼' },
  { value: 1 / 3, ascii: '1/3', unicode: '⅓' },
  { value: 3 / 8, ascii: '3/8', unicode: '⅜' },
  { value: 1 / 2, ascii: '1/2', unicode: '½' },
  { value: 5 / 8, ascii: '5/8', unicode: '⅝' },
  { value: 2 / 3, ascii: '2/3', unicode: '⅔' },
  { value: 3 / 4, ascii: '3/4', unicode: '¾' },
  { value: 7 / 8, ascii: '7/8', unicode: '⅞' },
  { value: 1, ascii: '', unicode: '' },
];

type DensityRule = IngredientDensity & {
  match: (normalized: string) => boolean;
};

/**
 * Standard approximate US cup weights in grams (1 US cup = 16 tbsp = 48 tsp).
 * Brown sugar is checked before generic sugar; compound nut/cocoa butters are excluded.
 */
const DENSITY_RULES: readonly DensityRule[] = [
  {
    id: 'brown-sugar',
    gramsPerCup: 213,
    match: (s) => /\bbrown sugar\b/.test(s) || s.includes('đường nâu'),
  },
  {
    id: 'olive-oil',
    gramsPerCup: 216,
    match: (s) =>
      /\bolive oil\b/.test(s) ||
      s.includes('dầu ô liu') ||
      s.includes('dầu olive') ||
      s.includes('dầu ôliu'),
  },
  {
    id: 'cocoa',
    gramsPerCup: 85,
    match: (s) =>
      (!/\bcocoa butter\b/.test(s) && /\bcocoa\b/.test(s)) ||
      s.includes('bột cacao') ||
      s.includes('bột ca cao'),
  },
  {
    id: 'flour',
    gramsPerCup: 120,
    match: (s) =>
      /\bflour\b/.test(s) || s.includes('bột mì') || s.includes('bột mỳ') || s.includes('bột đa dụng'),
  },
  {
    id: 'sugar',
    gramsPerCup: 200,
    match: (s) =>
      /\bsugar\b/.test(s) ||
      (s.includes('đường') && !s.includes('đường nâu') && !s.includes('đường phố')),
  },
  {
    id: 'butter',
    gramsPerCup: 227,
    match: (s) =>
      (/\bbutter\b/.test(s) &&
        !/\b(?:peanut|almond|cashew|cocoa|shea|apple|pumpkin|nut)\s+butter\b/.test(s)) ||
      /\bbơ\b/.test(s),
  },
  {
    id: 'milk',
    gramsPerCup: 240,
    match: (s) =>
      (/\bmilk\b/.test(s) && !/\b(?:powdered|dry|condensed|coconut)\s+milk\b/.test(s)) ||
      s.includes('sữa tươi') ||
      /\bsữa\b/.test(s),
  },
  {
    id: 'water',
    gramsPerCup: 240,
    match: (s) => /\bwater\b/.test(s) || /\bnước\b/.test(s),
  },
  {
    id: 'honey',
    gramsPerCup: 340,
    match: (s) => /\bhoney\b/.test(s) || s.includes('mật ong'),
  },
  {
    id: 'oats',
    gramsPerCup: 90,
    match: (s) => /\boats?\b/.test(s) || s.includes('yến mạch'),
  },
  {
    id: 'rice',
    gramsPerCup: 185,
    match: (s) =>
      (/\brice\b/.test(s) && !/\brice\s+(?:vinegar|wine|syrup)\b/.test(s)) || /\bgạo\b/.test(s),
  },
];

export const INGREDIENT_DENSITIES: readonly IngredientDensity[] = DENSITY_RULES.map(
  ({ id, gramsPerCup }) => ({ id, gramsPerCup }),
);

const UNIT_PATTERNS: readonly { unit: UnitKey; regex: RegExp }[] = [
  { unit: 'cup', regex: /^(cups?|c\.)(?=\s|$|[,;)])/i },
  { unit: 'tbsp', regex: /^(tablespoons?|tbsp\.?|tbs\.?)(?=\s|$|[,;)])/i },
  { unit: 'tsp', regex: /^(teaspoons?|tsp\.?)(?=\s|$|[,;)])/i },
  { unit: 'kg', regex: /^(kilograms?|kilos?|kg\.?)(?=\s|$|[,;)])/i },
  { unit: 'g', regex: /^(grams?|g\.?)(?=\s|$|[,;)])/i },
  { unit: 'oz', regex: /^(ounces?|oz\.?)(?=\s|$|[,;)])/i },
  { unit: 'lb', regex: /^(pounds?|lbs?\.?)(?=\s|$|[,;)])/i },
  { unit: 'ml', regex: /^(milliliters?|millilitres?|ml\.?)(?=\s|$|[,;)])/i },
  { unit: 'l', regex: /^(liters?|litres?|l\.?)(?=\s|$|[,;)])/i },
  { unit: 'pinch', regex: /^(pinch(?:es)?)(?=\s|$|[,;)])/i },
  { unit: 'clove', regex: /^(cloves?)(?=\s|$|[,;)])/i },
];

const SINGLE_QTY_SOURCE =
  `(?:\\d+\\s+[\\d]+/[\\d]+` +
  // Hyphenated mixed number ("1-1/2"), only with a proper kitchen fraction after the hyphen.
  `|\\d+-(?:1/2|[12]/3|[13]/4|[1357]/8)(?!\\d)` +
  `|\\d+[\\s-]*[${UNICODE_FRACTION_CLASS}]` +
  `|\\d+\\s*/\\s*\\d+` +
  `|[${UNICODE_FRACTION_CLASS}]` +
  `|[1-9]\\d{0,2}(?:,\\d{3})+(?:\\.\\d+)?` +
  `|\\d+(?:[.,]\\d+)?)`;

const RANGE_QTY_REGEX = new RegExp(
  `^(${SINGLE_QTY_SOURCE})(?:\\s*(?:[-–—]|to)\\s*(${SINGLE_QTY_SOURCE}))?(?=\\s|$|[a-zA-Z])`,
  'i',
);

const ATTACHED_UNIT_REGEX = /^(cups?|tbsp|tsp|kg|g|oz|lbs?|ml|l)(?=\s|$|[,;)])/i;

export function lookupIngredientDensity(ingredientText: string): IngredientDensity | null {
  const normalized = ingredientText.toLowerCase().trim();
  if (!normalized) return null;
  for (const rule of DENSITY_RULES) {
    if (rule.match(normalized)) {
      return { id: rule.id, gramsPerCup: rule.gramsPerCup };
    }
  }
  return null;
}

export function volumeToGrams(quantity: number, unit: UnitKey, gramsPerCup: number): number | null {
  if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(gramsPerCup)) {
    return null;
  }
  let cups: number;
  if (unit === 'cup') {
    cups = quantity;
  } else if (unit === 'tbsp') {
    cups = quantity / 16;
  } else if (unit === 'tsp') {
    cups = quantity / 48;
  } else {
    return null;
  }
  return cups * gramsPerCup;
}

function parseSingleQuantity(raw: string): number | null {
  const cleaned = raw.trim().replace(/\u2044/g, '/');
  if (!cleaned) return null;

  if (cleaned in UNICODE_FRACTIONS) {
    return UNICODE_FRACTIONS[cleaned];
  }

  // Mixed number with Unicode fraction, e.g. "1½" or "1 ½"
  const unicodeMixed = cleaned.match(new RegExp(`^(\\d+)\\s*[\\s-]?\\s*([${UNICODE_FRACTION_CLASS}])$`));
  if (unicodeMixed) {
    const whole = Number(unicodeMixed[1]);
    const frac = UNICODE_FRACTIONS[unicodeMixed[2]];
    if (Number.isFinite(whole) && frac !== undefined) {
      return whole + frac;
    }
  }

  // Mixed ASCII fraction, e.g. "1 1/2" or "1-1/2"
  const asciiMixed = cleaned.match(/^(\d+)(?:\s+|-)(\d+)\s*\/\s*(\d+)$/);
  if (asciiMixed) {
    const whole = Number(asciiMixed[1]);
    const num = Number(asciiMixed[2]);
    const den = Number(asciiMixed[3]);
    if (den !== 0 && Number.isFinite(whole) && Number.isFinite(num) && Number.isFinite(den)) {
      return whole + num / den;
    }
    return null;
  }

  // Simple ASCII fraction, e.g. "3/4"
  const simpleFrac = cleaned.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (simpleFrac) {
    const num = Number(simpleFrac[1]);
    const den = Number(simpleFrac[2]);
    if (den !== 0 && Number.isFinite(num) && Number.isFinite(den)) {
      return num / den;
    }
    return null;
  }

  // Thousands-separated number, e.g. "1,000" or "1,000.5"
  if (/^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/.test(cleaned)) {
    const value = Number(cleaned.replaceAll(',', ''));
    return Number.isFinite(value) ? value : null;
  }

  // Decimal (supporting comma decimal like "1,5")
  const normalizedDecimal = cleaned.replace(',', '.');
  const num = Number(normalizedDecimal);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function isValidServings(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_SERVINGS && value <= MAX_SERVINGS;
}

export function isHeaderLine(trimmed: string): boolean {
  if (!trimmed) return false;
  if (trimmed.startsWith('#')) return true;
  if (trimmed.endsWith(':') && trimmed.length > 1) return true;
  return false;
}

export function parseIngredientLine(rawLine: string): ParsedLine {
  const trimmed = rawLine.trim();
  if (!trimmed) {
    return { kind: 'blank', raw: rawLine };
  }

  if (isHeaderLine(trimmed)) {
    return { kind: 'header', raw: rawLine };
  }

  // Separate optional bullet marker ("- ", "* ", "• ")
  const bulletMatch = rawLine.match(/^(\s*[-*•]\s+)/);
  const prefix = bulletMatch ? bulletMatch[1] : '';
  const body = rawLine
    .slice(prefix.length)
    .trim()
    .replace(/\u2044/g, '/');

  const qtyMatch = body.match(RANGE_QTY_REGEX);
  if (!qtyMatch) {
    return { kind: 'text', raw: rawLine };
  }

  const rawFirst = qtyMatch[1];
  const rawSecond = qtyMatch[2];
  const afterQtyRaw = body.slice(qtyMatch[0].length);

  // If no whitespace separates quantity and letters, only accept known units (e.g. "200g flour").
  if (afterQtyRaw.length > 0 && !/^\s/.test(afterQtyRaw)) {
    if (!ATTACHED_UNIT_REGEX.test(afterQtyRaw)) {
      return { kind: 'text', raw: rawLine };
    }
  }

  const qtyMin = parseSingleQuantity(rawFirst);
  if (qtyMin === null || qtyMin <= 0) {
    return { kind: 'text', raw: rawLine };
  }

  let qtyMax = qtyMin;
  let isRange = false;
  if (rawSecond) {
    const parsedSecond = parseSingleQuantity(rawSecond);
    if (parsedSecond === null || parsedSecond <= 0) {
      return { kind: 'text', raw: rawLine };
    }
    qtyMax = parsedSecond;
    isRange = parsedSecond !== qtyMin;
    if (qtyMax < qtyMin) {
      const swap = qtyMin;
      return buildParsedIngredient(
        rawLine,
        prefix,
        qtyMatch[0].trim(),
        qtyMax,
        swap,
        true,
        afterQtyRaw.trim(),
      );
    }
  }

  return buildParsedIngredient(
    rawLine,
    prefix,
    qtyMatch[0].trim(),
    qtyMin,
    qtyMax,
    isRange,
    afterQtyRaw.trim(),
  );
}

function buildParsedIngredient(
  raw: string,
  prefix: string,
  rawQty: string,
  qtyMin: number,
  qtyMax: number,
  isRange: boolean,
  rest: string,
): ParsedLine {
  let unit: UnitKey = 'none';
  let rawUnit = '';
  let ingredient = rest;

  for (const entry of UNIT_PATTERNS) {
    const m = rest.match(entry.regex);
    if (m) {
      unit = entry.unit;
      rawUnit = m[1];
      ingredient = rest
        .slice(m[0].length)
        .replace(/^[,\s]+/, '')
        .trim();
      break;
    }
  }

  const density =
    unit === 'cup' || unit === 'tbsp' || unit === 'tsp' ? lookupIngredientDensity(ingredient) : null;

  return {
    kind: 'ingredient',
    raw,
    prefix,
    qtyMin,
    qtyMax,
    isRange,
    rawQty,
    unit,
    rawUnit,
    ingredient,
    density,
  };
}

export function formatDecimal(value: number, maxDigits = 2): string {
  if (!Number.isFinite(value)) return '';
  if (value === 0) return '0';
  const rounded = Number(value.toFixed(maxDigits));
  if (rounded === 0) {
    return Number(value.toPrecision(2)).toString();
  }
  return rounded.toString();
}

export function formatQuantity(value: number, format: FractionFormat): string {
  if (!Number.isFinite(value) || value < 0) return '';
  if (value === 0) return '0';

  if (format === 'decimal') {
    return formatDecimal(value, 2);
  }

  // Avoid rounding very tiny positive quantities to 0 or wildly upward to 1/8.
  if (value < 0.0625) {
    return formatDecimal(value, 3);
  }

  let whole = Math.floor(value);
  const remainder = value - whole;

  let best = KITCHEN_FRACTIONS[0];
  let bestDiff = Math.abs(remainder - best.value);
  for (let i = 1; i < KITCHEN_FRACTIONS.length; i++) {
    const candidate = KITCHEN_FRACTIONS[i];
    const diff = Math.abs(remainder - candidate.value);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = candidate;
    }
  }

  if (best.value === 1) {
    whole += 1;
    return String(whole);
  }

  if (best.value === 0) {
    return whole > 0 ? String(whole) : formatDecimal(value, 2);
  }

  const fracText = format === 'unicode' ? best.unicode : best.ascii;
  if (whole === 0) {
    return fracText;
  }
  return format === 'unicode' ? `${whole}${fracText}` : `${whole} ${fracText}`;
}

export function formatQuantityRange(
  min: number,
  max: number,
  isRange: boolean,
  format: FractionFormat,
): string {
  const first = formatQuantity(min, format);
  if (!isRange) return first;
  const second = formatQuantity(max, format);
  if (first === second) return first;
  return `${first}-${second}`;
}

export function formatUnit(unit: UnitKey, rawUnit: string, maxQty: number): string {
  if (unit === 'none') return '';
  if (unit === 'cup') return maxQty > 1 + 1e-6 ? 'cups' : 'cup';
  if (unit === 'clove') return maxQty > 1 + 1e-6 ? 'cloves' : 'clove';
  if (unit === 'pinch') return maxQty > 1 + 1e-6 ? 'pinches' : 'pinch';
  const written = rawUnit.replace(/\.$/, '').toLowerCase();
  // Spelled-out units agree with the scaled amount; abbreviations stay as typed.
  const word = written.match(
    /^(tablespoon|teaspoon|kilogram|kilo|gram|ounce|pound|milliliter|millilitre|liter|litre)s?$/,
  );
  if (!word) return written;
  return maxQty > 1 + 1e-6 ? `${word[1]}s` : word[1];
}

export function formatApproxGrams(grams: ApproxGrams | null): string {
  if (!grams) return '';
  const minRounded = Math.round(grams.min);
  const maxRounded = Math.round(grams.max);
  if (!grams.isRange || minRounded === maxRounded) {
    return `~${minRounded} g`;
  }
  return `~${minRounded}-${maxRounded} g`;
}

export function parseRecipe(text: string): ParsedLine[] {
  const bounded = text.slice(0, MAX_INPUT_LENGTH);
  const rawLines = bounded.replace(/\r\n?/g, '\n').split('\n').slice(0, MAX_LINES);
  return rawLines.map(parseIngredientLine);
}

export function scaleRecipe(
  text: string,
  originalServings: number,
  targetServings: number,
  options: {
    format?: FractionFormat;
    showApproxGrams?: boolean;
  } = {},
): ScaleResult | null {
  if (!isValidServings(originalServings) || !isValidServings(targetServings)) {
    return null;
  }

  const format: FractionFormat = options.format ?? 'ascii';
  const showApproxGrams = options.showApproxGrams ?? true;
  const factor = targetServings / originalServings;
  const parsed = parseRecipe(text);
  let ingredientCount = 0;

  const lines: ScaledLine[] = parsed.map((line) => {
    if (line.kind !== 'ingredient') {
      return {
        kind: line.kind,
        raw: line.raw,
        scaledLineText: line.raw,
      };
    }

    ingredientCount += 1;
    const scaledMin = line.qtyMin * factor;
    const scaledMax = line.qtyMax * factor;
    const scaledQtyText = formatQuantityRange(scaledMin, scaledMax, line.isRange, format);
    // Pick singular or plural from the amount as displayed (1.05 cups is shown as "1 cup").
    const shownMax = parseSingleQuantity(formatQuantity(scaledMax, format)) ?? scaledMax;
    const scaledUnitText = formatUnit(line.unit, line.rawUnit, shownMax);
    const originalQtyText = line.rawUnit ? `${line.rawQty} ${line.rawUnit}` : line.rawQty;

    let approxGrams: ApproxGrams | null = null;
    if (line.density) {
      const gMin = volumeToGrams(scaledMin, line.unit, line.density.gramsPerCup);
      const gMax = volumeToGrams(scaledMax, line.unit, line.density.gramsPerCup);
      if (gMin !== null && gMax !== null) {
        approxGrams = { min: gMin, max: gMax, isRange: line.isRange };
      }
    }

    const approxGramsText = formatApproxGrams(approxGrams);
    const parts = [scaledQtyText];
    if (scaledUnitText) parts.push(scaledUnitText);
    if (line.ingredient) parts.push(line.ingredient);
    let scaledLineText = line.prefix + parts.join(' ');
    if (showApproxGrams && approxGramsText) {
      scaledLineText += ` (${approxGramsText})`;
    }

    return {
      kind: 'ingredient',
      raw: line.raw,
      prefix: line.prefix,
      rawQty: line.rawQty,
      rawUnit: line.rawUnit,
      originalQtyText,
      scaledMin,
      scaledMax,
      isRange: line.isRange,
      scaledQtyText,
      unit: line.unit,
      scaledUnitText,
      ingredient: line.ingredient,
      approxGrams,
      approxGramsText,
      densityId: line.density ? line.density.id : null,
      scaledLineText,
    };
  });

  const outputText = lines.map((line) => line.scaledLineText).join('\n');

  return {
    factor,
    lines,
    outputText,
    ingredientCount,
  };
}
