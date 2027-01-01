export const DOC_MODES = ['slip', 'label', 'both'] as const;
export type DocMode = (typeof DOC_MODES)[number];

export const PAPER_SIZES = ['letter', 'a4'] as const;
export type PaperSizeId = (typeof PAPER_SIZES)[number];

export const CARRIER_PRESETS = ['USPS', 'UPS', 'FedEx', 'DHL', 'localCourier', 'custom'] as const;
export type CarrierPreset = (typeof CARRIER_PRESETS)[number];

export const WEIGHT_UNITS = ['kg', 'lb'] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export const KG_TO_LB = 2.2046226218;

export const PAPER_DIMENSIONS_PT: Readonly<Record<PaperSizeId, { width: number; height: number }>> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
};

// Standard thermal shipping label: 4 in × 6 in at 72 pt/in
export const LABEL_4X6_DIMENSIONS_PT: Readonly<{ width: number; height: number }> = {
  width: 288,
  height: 432,
};

export const MIN_ITEMS = 1;
export const MAX_ITEMS = 50;
export const MAX_QTY = 1_000_000;
export const MAX_UNIT_WEIGHT = 100_000;
export const MAX_FIELD_LENGTH = 200;
export const MAX_NOTES_LENGTH = 600;

export interface AddressInfo {
  name: string;
  company: string;
  street: string;
  cityStatePostal: string;
  country: string;
  phone: string;
}

export interface PackingItemInput {
  id: string;
  sku: string;
  description: string;
  qtyOrdered: number;
  qtyShipped: number;
  unitWeight: number;
}

export interface PackingInput {
  mode: DocMode;
  paperSize: PaperSizeId;
  orderNumber: string;
  shipDate: string;
  trackingNumber: string;
  carrier: CarrierPreset;
  customCarrier: string;
  packageNumber: string;
  weightUnit: WeightUnit;
  shipFrom: AddressInfo;
  shipTo: AddressInfo;
  items: PackingItemInput[];
  notes: string;
}

export interface ComputedPackingItem {
  id: string;
  sku: string;
  description: string;
  qtyOrdered: number;
  qtyShipped: number;
  qtyBackordered: number;
  unitWeight: number;
  lineWeight: number;
}

export interface PackingTotals {
  items: ComputedPackingItem[];
  lineItemCount: number;
  totalOrdered: number;
  totalShipped: number;
  totalBackordered: number;
  totalWeight: number;
  totalWeightKg: number;
  totalWeightLb: number;
  displayCarrier: string;
  hasBackorder: boolean;
  hasNonWinAnsiText: boolean;
  pageDimensionsPt: {
    slip: { width: number; height: number };
    label: { width: number; height: number };
  };
}

export type PackingErrorCode =
  | 'invalidMode'
  | 'invalidPaperSize'
  | 'invalidCarrier'
  | 'invalidWeightUnit'
  | 'customCarrierRequired'
  | 'invalidItemsCount'
  | 'invalidQtyOrdered'
  | 'invalidQtyShipped'
  | 'shippedExceedsOrdered'
  | 'invalidUnitWeight'
  | 'fieldTooLong'
  | 'notesTooLong';

export interface PackingError {
  code: PackingErrorCode;
  row?: number;
  min?: number;
  max?: number;
}

export type PackingResult =
  | { ok: true; value: PackingTotals }
  | { ok: false; error: PackingError };

export interface PackingSummaryLabels {
  heading: string;
  orderNo: string;
  shipDate: string;
  carrier: string;
  carrierName: string;
  trackingNo: string;
  packageNo: string;
  shipFrom: string;
  shipTo: string;
  items: string;
  sku: string;
  ordered: string;
  shipped: string;
  backordered: string;
  weight: string;
  totalShipped: string;
  totalBackordered: string;
  totalWeight: string;
  notes: string;
  defaultItem: string;
}

export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function convertWeight(value: number, from: WeightUnit, to: WeightUnit): number {
  if (!Number.isFinite(value)) return 0;
  if (from === to) return roundTo(value, 2);
  if (from === 'kg' && to === 'lb') return roundTo(value * KG_TO_LB, 2);
  return roundTo(value / KG_TO_LB, 2);
}

export function formatWeight(value: number, unit: WeightUnit): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(2)} ${unit}`;
}

// A quantity is digits only, so "1.000" or "1,000" is an error and never read as 1.
export function parseQuantityInput(raw: string): number {
  const text = raw.trim();
  return /^-?\d+$/.test(text) ? Number(text) : Number.NaN;
}

// A unit weight takes a decimal point or comma; blank means no weight. "1,250" is refused because
// it can mean 1.25 or 1250.
export function parseWeightInput(raw: string): number {
  const text = raw.trim();
  if (text === '') return 0;
  if (/^-?[1-9]\d{0,2},\d{3}$/.test(text)) return Number.NaN;
  return /^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(text) ? Number(text.replace(',', '.')) : Number.NaN;
}

export function formatAddressLines(addr: AddressInfo): string[] {
  const lines = [
    addr.name.trim(),
    addr.company.trim(),
    addr.street.trim(),
    addr.cityStatePostal.trim(),
    addr.country.trim(),
    addr.phone.trim(),
  ].filter((line) => line.length > 0);
  return lines;
}

// Windows-1252 characters mapped outside Latin-1 (0x80..0x9F)
const WIN_ANSI_EXTRA_CODES = new Set<number>([
  0x20ac, // €
  0x201a, // ‚
  0x0192, // ƒ
  0x201e, // „
  0x2026, // …
  0x2020, // †
  0x2021, // ‡
  0x02c6, // ˆ
  0x2030, // ‰
  0x0160, // Š
  0x2039, // ‹
  0x0152, // Œ
  0x017d, // Ž
  0x2018, // ‘
  0x2019, // ’
  0x201c, // “
  0x201d, // ”
  0x2022, // •
  0x2013, // –
  0x2014, // —
  0x02dc, // ˜
  0x2122, // ™
  0x0161, // š
  0x203a, // ›
  0x0153, // œ
  0x017e, // ž
  0x0178, // Ÿ
]);

export function isWinAnsiChar(ch: string): boolean {
  const code = ch.codePointAt(0);
  if (code === undefined) return true;
  if (code === 0x09 || code === 0x0a || code === 0x0d) return true;
  if (code >= 0x20 && code <= 0x7e) return true;
  if (code >= 0xa0 && code <= 0xff) return true;
  return WIN_ANSI_EXTRA_CODES.has(code);
}

const SYMBOL_REPLACEMENTS: Readonly<Record<string, string>> = {
  '₫': 'VND',
  'đ': 'd',
  'Đ': 'D',
  'ł': 'l',
  'Ł': 'L',
  '→': '->',
  '←': '<-',
  '≤': '<=',
  '≥': '>=',
  '≠': '!=',
  '−': '-',
  '‐': '-',
  '‑': '-',
  ' ': ' ',
};

export function hasNonWinAnsi(text: string): boolean {
  for (const ch of text) {
    if (!isWinAnsiChar(ch)) return true;
  }
  return false;
}

export function sanitizeForWinAnsi(text: string): string {
  let out = '';
  for (const ch of text) {
    if (isWinAnsiChar(ch)) {
      out += ch;
      continue;
    }
    const mapped = SYMBOL_REPLACEMENTS[ch];
    if (mapped !== undefined) {
      out += mapped;
      continue;
    }
    const stripped = ch.normalize('NFD').replace(/\p{M}/gu, '');
    let asciiPart = '';
    for (const part of stripped) {
      if (isWinAnsiChar(part)) {
        asciiPart += part;
      }
    }
    out += asciiPart || '?';
  }
  return out;
}

function isTooLong(value: string, max: number): boolean {
  return value.length > max;
}

export function computePacking(input: PackingInput): PackingResult {
  if (!DOC_MODES.includes(input.mode)) {
    return { ok: false, error: { code: 'invalidMode' } };
  }
  if (!PAPER_SIZES.includes(input.paperSize)) {
    return { ok: false, error: { code: 'invalidPaperSize' } };
  }
  if (!CARRIER_PRESETS.includes(input.carrier)) {
    return { ok: false, error: { code: 'invalidCarrier' } };
  }
  if (!WEIGHT_UNITS.includes(input.weightUnit)) {
    return { ok: false, error: { code: 'invalidWeightUnit' } };
  }

  const trimmedCustomCarrier = input.customCarrier.trim();
  if (input.carrier === 'custom' && trimmedCustomCarrier.length === 0) {
    return { ok: false, error: { code: 'customCarrierRequired' } };
  }

  const shortFields = [
    input.orderNumber,
    input.shipDate,
    input.trackingNumber,
    input.customCarrier,
    input.packageNumber,
    input.shipFrom.name,
    input.shipFrom.company,
    input.shipFrom.street,
    input.shipFrom.cityStatePostal,
    input.shipFrom.country,
    input.shipFrom.phone,
    input.shipTo.name,
    input.shipTo.company,
    input.shipTo.street,
    input.shipTo.cityStatePostal,
    input.shipTo.country,
    input.shipTo.phone,
  ];
  if (shortFields.some((f) => isTooLong(f, MAX_FIELD_LENGTH))) {
    return { ok: false, error: { code: 'fieldTooLong', max: MAX_FIELD_LENGTH } };
  }
  if (isTooLong(input.notes, MAX_NOTES_LENGTH)) {
    return { ok: false, error: { code: 'notesTooLong', max: MAX_NOTES_LENGTH } };
  }

  if (input.items.length < MIN_ITEMS || input.items.length > MAX_ITEMS) {
    return {
      ok: false,
      error: { code: 'invalidItemsCount', min: MIN_ITEMS, max: MAX_ITEMS },
    };
  }

  const computedItems: ComputedPackingItem[] = [];
  let totalOrdered = 0;
  let totalShipped = 0;
  let totalBackordered = 0;
  let rawTotalWeight = 0;

  for (let i = 0; i < input.items.length; i += 1) {
    const item = input.items[i];
    const row = i + 1;

    if (isTooLong(item.sku, MAX_FIELD_LENGTH) || isTooLong(item.description, MAX_FIELD_LENGTH)) {
      return { ok: false, error: { code: 'fieldTooLong', row, max: MAX_FIELD_LENGTH } };
    }
    if (
      !Number.isFinite(item.qtyOrdered) ||
      !Number.isInteger(item.qtyOrdered) ||
      item.qtyOrdered < 0 ||
      item.qtyOrdered > MAX_QTY
    ) {
      return { ok: false, error: { code: 'invalidQtyOrdered', row, min: 0, max: MAX_QTY } };
    }
    if (
      !Number.isFinite(item.qtyShipped) ||
      !Number.isInteger(item.qtyShipped) ||
      item.qtyShipped < 0 ||
      item.qtyShipped > MAX_QTY
    ) {
      return { ok: false, error: { code: 'invalidQtyShipped', row, min: 0, max: MAX_QTY } };
    }
    if (item.qtyShipped > item.qtyOrdered) {
      return { ok: false, error: { code: 'shippedExceedsOrdered', row } };
    }
    if (
      !Number.isFinite(item.unitWeight) ||
      item.unitWeight < 0 ||
      item.unitWeight > MAX_UNIT_WEIGHT
    ) {
      return {
        ok: false,
        error: { code: 'invalidUnitWeight', row, min: 0, max: MAX_UNIT_WEIGHT },
      };
    }

    const qtyBackordered = item.qtyOrdered - item.qtyShipped;
    // Same precision as the total, so a one-line slip never shows two different weights.
    const lineWeight = roundTo(item.qtyShipped * item.unitWeight, 2);

    computedItems.push({
      id: item.id,
      sku: item.sku,
      description: item.description,
      qtyOrdered: item.qtyOrdered,
      qtyShipped: item.qtyShipped,
      qtyBackordered,
      unitWeight: item.unitWeight,
      lineWeight,
    });

    totalOrdered += item.qtyOrdered;
    totalShipped += item.qtyShipped;
    totalBackordered += qtyBackordered;
    rawTotalWeight += item.qtyShipped * item.unitWeight;
  }

  const totalWeight = roundTo(rawTotalWeight, 2);
  const totalWeightKg =
    input.weightUnit === 'kg' ? totalWeight : convertWeight(rawTotalWeight, 'lb', 'kg');
  const totalWeightLb =
    input.weightUnit === 'lb' ? totalWeight : convertWeight(rawTotalWeight, 'kg', 'lb');

  const displayCarrier =
    input.carrier === 'custom' ? trimmedCustomCarrier : input.carrier;

  const textBlob = [
    input.orderNumber,
    input.shipDate,
    input.trackingNumber,
    input.customCarrier,
    input.packageNumber,
    input.shipFrom.name,
    input.shipFrom.company,
    input.shipFrom.street,
    input.shipFrom.cityStatePostal,
    input.shipFrom.country,
    input.shipFrom.phone,
    input.shipTo.name,
    input.shipTo.company,
    input.shipTo.street,
    input.shipTo.cityStatePostal,
    input.shipTo.country,
    input.shipTo.phone,
    input.notes,
    ...input.items.flatMap((it) => [it.sku, it.description]),
  ].join(' ');

  return {
    ok: true,
    value: {
      items: computedItems,
      lineItemCount: computedItems.length,
      totalOrdered,
      totalShipped,
      totalBackordered,
      totalWeight,
      totalWeightKg,
      totalWeightLb,
      displayCarrier,
      hasBackorder: totalBackordered > 0,
      hasNonWinAnsiText: hasNonWinAnsi(textBlob),
      pageDimensionsPt: {
        slip: { ...PAPER_DIMENSIONS_PT[input.paperSize] },
        label: { ...LABEL_4X6_DIMENSIONS_PT },
      },
    },
  };
}

export function buildPackingFilename(mode: DocMode, orderNumber: string): string {
  const cleaned = orderNumber
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const prefix =
    mode === 'label'
      ? 'shipping-label'
      : mode === 'both'
        ? 'packing-and-label'
        : 'packing-slip';
  return cleaned ? `${prefix}-${cleaned}.pdf` : `${prefix}.pdf`;
}

export function buildPackingTextSummary(
  input: PackingInput,
  totals: PackingTotals,
  labels: PackingSummaryLabels,
): string {
  const lines: string[] = [
    labels.heading.toUpperCase(),
    `${labels.orderNo}: ${input.orderNumber.trim() || '-'}`,
    `${labels.shipDate}: ${input.shipDate.trim() || '-'}`,
    `${labels.carrier}: ${labels.carrierName}`,
  ];

  if (input.trackingNumber.trim()) {
    lines.push(`${labels.trackingNo}: ${input.trackingNumber.trim()}`);
  }
  if (input.packageNumber.trim()) {
    lines.push(`${labels.packageNo}: ${input.packageNumber.trim()}`);
  }

  const fromLines = formatAddressLines(input.shipFrom);
  if (fromLines.length > 0) {
    lines.push('', `${labels.shipFrom}:`, ...fromLines);
  }

  const toLines = formatAddressLines(input.shipTo);
  if (toLines.length > 0) {
    lines.push('', `${labels.shipTo}:`, ...toLines);
  }

  lines.push('', `${labels.items}:`);
  for (const item of totals.items) {
    const skuText = item.sku.trim() ? `[${item.sku.trim()}] ` : '';
    const desc = item.description.trim() || labels.defaultItem;
    const wt = formatWeight(item.lineWeight, input.weightUnit);
    lines.push(
      `- ${skuText}${desc} | ${labels.ordered}: ${item.qtyOrdered}, ${labels.shipped}: ${item.qtyShipped}, ${labels.backordered}: ${item.qtyBackordered}, ${labels.weight}: ${wt}`,
    );
  }

  lines.push(
    '',
    `${labels.totalShipped}: ${totals.totalShipped}`,
    `${labels.totalBackordered}: ${totals.totalBackordered}`,
    `${labels.totalWeight}: ${formatWeight(totals.totalWeightKg, 'kg')} (${formatWeight(totals.totalWeightLb, 'lb')})`,
  );

  if (input.notes.trim()) {
    lines.push('', `${labels.notes}: ${input.notes.trim()}`);
  }

  return lines.join('\n');
}

export function createDefaultPacking(todayIso = '2026-12-20', packageNumber = '1 of 1'): PackingInput {
  return {
    mode: 'both',
    paperSize: 'letter',
    orderNumber: 'ORD-0001',
    shipDate: todayIso,
    trackingNumber: '',
    carrier: 'USPS',
    customCarrier: '',
    packageNumber,
    weightUnit: 'kg',
    shipFrom: {
      name: '',
      company: '',
      street: '',
      cityStatePostal: '',
      country: '',
      phone: '',
    },
    shipTo: {
      name: '',
      company: '',
      street: '',
      cityStatePostal: '',
      country: '',
      phone: '',
    },
    items: [
      {
        id: 'item-1',
        sku: '',
        description: '',
        qtyOrdered: 1,
        qtyShipped: 1,
        unitWeight: 0,
      },
    ],
    notes: '',
  };
}

export function createSamplePacking(packageNumber = '1 of 1'): PackingInput {
  return {
    mode: 'both',
    paperSize: 'letter',
    orderNumber: 'ORD-2026-4812',
    shipDate: '2026-12-20',
    trackingNumber: '1Z999AA10123456784',
    carrier: 'UPS',
    customCarrier: '',
    packageNumber,
    weightUnit: 'kg',
    shipFrom: {
      name: 'Maya Lin',
      company: 'Northwind Supply Co.',
      street: '740 Harbor Blvd, Suite 200',
      cityStatePostal: 'Portland, OR 97209',
      country: 'United States',
      phone: '+1 (503) 555-0142',
    },
    shipTo: {
      name: 'Jordan Rivera',
      company: 'Cedar Creek Coffee',
      street: '215 Market St',
      cityStatePostal: 'Seattle, WA 98101',
      country: 'United States',
      phone: '+1 (206) 555-0189',
    },
    items: [
      {
        id: 'sample-1',
        sku: 'MUG-01',
        description: 'Ceramic pour-over mug (12 oz)',
        qtyOrdered: 4,
        qtyShipped: 4,
        unitWeight: 0.35,
      },
      {
        id: 'sample-2',
        sku: 'FLT-20',
        description: 'Unbleached paper filters (100-pack)',
        qtyOrdered: 5,
        qtyShipped: 3,
        unitWeight: 0.2,
      },
      {
        id: 'sample-3',
        sku: 'GRN-05',
        description: 'Bamboo coffee scoop',
        qtyOrdered: 2,
        qtyShipped: 2,
        unitWeight: 0.05,
      },
    ],
    notes: 'Backordered filters will ship separately at no extra charge. Returns accepted within 30 days.',
  };
}
