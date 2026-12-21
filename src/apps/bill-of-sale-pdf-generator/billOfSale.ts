export type TemplateId = 'vehicle' | 'property' | 'boat' | 'equipment' | 'bicycle';
export type PaymentMethodId =
  | 'cash'
  | 'cashiers_check'
  | 'wire'
  | 'bank_transfer'
  | 'money_order'
  | 'gift'
  | 'trade_cash';
export type WarrantyTypeId = 'as_is' | 'limited';
export type OdometerUnitId = 'mi' | 'km';
export type OdometerStatusId = 'actual' | 'exceeds' | 'not_actual';
export type PaperSizeId = 'letter' | 'a4';
export type CurrencyCode = 'USD' | 'CAD' | 'AUD' | 'EUR' | 'GBP' | 'VND';
export type SignatureModeId = 'blank' | 'drawn';
export type ConditionId = 'new' | 'like_new' | 'good' | 'fair' | 'for_parts';

export const TEMPLATE_IDS: readonly TemplateId[] = [
  'vehicle',
  'property',
  'boat',
  'equipment',
  'bicycle',
];

export const PAYMENT_METHOD_IDS: readonly PaymentMethodId[] = [
  'cash',
  'cashiers_check',
  'wire',
  'bank_transfer',
  'money_order',
  'gift',
  'trade_cash',
];

export const CURRENCY_CODES: readonly CurrencyCode[] = ['USD', 'CAD', 'AUD', 'EUR', 'GBP', 'VND'];
export const CONDITION_IDS: readonly ConditionId[] = ['new', 'like_new', 'good', 'fair', 'for_parts'];
export const ODOMETER_STATUS_IDS: readonly OdometerStatusId[] = ['actual', 'exceeds', 'not_actual'];
export const PAPER_SIZE_IDS: readonly PaperSizeId[] = ['letter', 'a4'];

export const MAX_PRICE_AMOUNT = 999_999_999.99;
export const MIN_WARRANTY_DAYS = 1;
export const MAX_WARRANTY_DAYS = 3650;
export const MAX_NAME_LENGTH = 120;
export const MAX_ADDRESS_LENGTH = 180;
export const MAX_FIELD_LENGTH = 120;
export const MAX_TERMS_LENGTH = 1600;

export interface PartyInfo {
  name: string;
  address: string;
  cityStateZip: string;
  phone: string;
  email: string;
}

export interface VehicleDetails {
  year: string;
  make: string;
  model: string;
  bodyStyle: string;
  color: string;
  vin: string;
  odometer: string;
  odometerUnit: OdometerUnitId;
  odometerStatus: OdometerStatusId;
  plateOrTitle: string;
}

export interface PropertyDetails {
  itemName: string;
  brand: string;
  model: string;
  serialNumber: string;
  condition: ConditionId;
  accessories: string;
}

export interface BoatDetails {
  year: string;
  makeModel: string;
  lengthFt: string;
  hullId: string;
  motorSerial: string;
  registrationNumber: string;
  trailerIncluded: boolean;
  trailerInfo: string;
}

export interface EquipmentDetails {
  year: string;
  makeModel: string;
  assetId: string;
  serialNumber: string;
  meterHours: string;
  condition: ConditionId;
  attachments: string;
}

export interface BicycleDetails {
  itemType: string;
  brandModel: string;
  specs: string;
  serialNumber: string;
  condition: ConditionId;
  accessories: string;
}

export interface BillOfSaleForm {
  template: TemplateId;
  paperSize: PaperSizeId;
  documentRef: string;
  transferDate: string;
  transferLocation: string;
  seller: PartyInfo;
  buyer: PartyInfo;
  currency: CurrencyCode;
  salePrice: string;
  salesTax: string;
  depositPaid: string;
  paymentMethod: PaymentMethodId;
  tradeDescription: string;
  warrantyType: WarrantyTypeId;
  warrantyDays: number;
  warrantyTerms: string;
  odometerDisclosure: boolean;
  lienFreeStatement: boolean;
  includeNotary: boolean;
  includeWitnesses: boolean;
  duplicateCopies: boolean;
  additionalTerms: string;
  signatureMode: SignatureModeId;
  vehicle: VehicleDetails;
  property: PropertyDetails;
  boat: BoatDetails;
  equipment: EquipmentDetails;
  bicycle: BicycleDetails;
}

export interface PricingBreakdown {
  price: number;
  tax: number;
  deposit: number;
  subtotalWithTax: number;
  balanceDue: number;
  valid: boolean;
}

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  code:
    | 'seller_name_required'
    | 'buyer_name_required'
    | 'price_invalid'
    | 'price_out_of_range'
    | 'tax_invalid'
    | 'deposit_invalid'
    | 'date_invalid'
    | 'warranty_days_invalid'
    | 'vin_length_warning'
    | 'vehicle_desc_recommended'
    | 'property_desc_recommended'
    | 'boat_desc_recommended'
    | 'equipment_desc_recommended'
    | 'bicycle_desc_recommended';
}

export interface PaperSpec {
  id: PaperSizeId;
  widthPt: number;
  heightPt: number;
  widthMm: number;
  heightMm: number;
}

export const PAPER_SPECS: Readonly<Record<PaperSizeId, PaperSpec>> = {
  letter: { id: 'letter', widthPt: 612, heightPt: 792, widthMm: 215.9, heightMm: 279.4 },
  a4: { id: 'a4', widthPt: 595.28, heightPt: 841.89, widthMm: 210, heightMm: 297 },
};

export interface SummaryLabels {
  docTitle: string;
  templateLabel: string;
  refLabel: string;
  dateLabel: string;
  locationLabel: string;
  sellerHeading: string;
  buyerHeading: string;
  itemHeading: string;
  paymentHeading: string;
  priceLabel: string;
  amountWordsLabel: string;
  taxLabel: string;
  depositLabel: string;
  balanceDueLabel: string;
  methodLabel: string;
  tradeLabel: string;
  termsHeading: string;
  asIsText: string;
  limitedWarrantyText: string;
  lienFreeText: string;
  odometerDisclosureText: string;
  additionalTermsLabel: string;
  witnessNote: string;
  notaryNote: string;
  disclaimerText: string;
  notProvided: string;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function parseMoneyInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/[$,\s]/g, '');
  if (!cleaned) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return roundCurrency(num);
}

export function computePricing(form: BillOfSaleForm): PricingBreakdown {
  const rawPrice = form.paymentMethod === 'gift' ? 0 : parseMoneyInput(form.salePrice);
  const rawTax = parseMoneyInput(form.salesTax);
  const rawDeposit = parseMoneyInput(form.depositPaid);

  const valid =
    rawPrice !== null &&
    rawPrice <= MAX_PRICE_AMOUNT &&
    rawTax !== null &&
    rawTax <= MAX_PRICE_AMOUNT &&
    rawDeposit !== null &&
    rawDeposit <= MAX_PRICE_AMOUNT;

  const price = rawPrice ?? 0;
  const tax = rawTax ?? 0;
  const deposit = rawDeposit ?? 0;
  const subtotalWithTax = roundCurrency(price + tax);
  const balanceDue = roundCurrency(Math.max(0, subtotalWithTax - deposit));

  return { price, tax, deposit, subtotalWithTax, balanceDue, valid };
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const symbols: Record<CurrencyCode, string> = {
    USD: '$',
    CAD: 'CA$',
    AUD: 'A$',
    EUR: 'EUR ',
    GBP: 'GBP ',
    VND: 'VND ',
  };
  const fractionDigits = currency === 'VND' ? 0 : 2;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return `${symbols[currency]}${formatted}`;
}

export function formatMoneyDisplay(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const symbols: Record<CurrencyCode, string> = {
    USD: '$',
    CAD: 'CA$',
    AUD: 'A$',
    EUR: '\u20AC',
    GBP: '\u00A3',
    VND: '\u20AB',
  };
  const fractionDigits = currency === 'VND' ? 0 : 2;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return currency === 'VND' ? `${formatted} ${symbols.VND}` : `${symbols[currency]}${formatted}`;
}

const ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];

const TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
];

function convertBelowThousand(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const remainder = n % 100;

  if (hundreds > 0) {
    parts.push(`${ONES[hundreds]} hundred`);
  }
  if (remainder >= 20) {
    const tens = Math.floor(remainder / 10);
    const ones = remainder % 10;
    parts.push(ones > 0 ? `${TENS[tens]}-${ONES[ones]}` : TENS[tens]);
  } else if (remainder > 0) {
    parts.push(ONES[remainder]);
  }

  return parts.join(' ');
}

function integerToEnglishWords(n: number): string {
  if (n === 0) return 'zero';
  const scales = ['', 'thousand', 'million', 'billion'];
  const groups: string[] = [];
  let remaining = Math.floor(n);
  let scaleIndex = 0;

  while (remaining > 0 && scaleIndex < scales.length) {
    const chunk = remaining % 1000;
    if (chunk > 0) {
      const words = convertBelowThousand(chunk);
      const scale = scales[scaleIndex];
      groups.unshift(scale ? `${words} ${scale}` : words);
    }
    remaining = Math.floor(remaining / 1000);
    scaleIndex += 1;
  }

  return groups.join(' ');
}

const CURRENCY_UNITS: Record<CurrencyCode, { singular: string; plural: string; hasCents: boolean }> = {
  USD: { singular: 'dollar', plural: 'dollars', hasCents: true },
  CAD: { singular: 'Canadian dollar', plural: 'Canadian dollars', hasCents: true },
  AUD: { singular: 'Australian dollar', plural: 'Australian dollars', hasCents: true },
  EUR: { singular: 'euro', plural: 'euros', hasCents: true },
  GBP: { singular: 'pound sterling', plural: 'pounds sterling', hasCents: true },
  VND: { singular: 'Vietnamese dong', plural: 'Vietnamese dong', hasCents: false },
};

/**
 * Converts a non-negative monetary value to formal English legal wording.
 * Example: amountToWords(12450, 'USD') -> "Twelve thousand four hundred fifty dollars and 00/100"
 */
export function amountToWords(amount: number, currency: CurrencyCode = 'USD'): string {
  if (!Number.isFinite(amount) || amount < 0) return '';
  const unit = CURRENCY_UNITS[currency];
  const clamped = Math.min(amount, MAX_PRICE_AMOUNT);

  if (!unit.hasCents) {
    const whole = Math.round(clamped);
    const rawWords = integerToEnglishWords(whole);
    const capitalized = rawWords.charAt(0).toUpperCase() + rawWords.slice(1);
    const unitLabel = whole === 1 ? unit.singular : unit.plural;
    return `${capitalized} ${unitLabel}`;
  }

  const totalCents = Math.round((clamped + Number.EPSILON) * 100);
  const whole = Math.floor(totalCents / 100);
  const cents = totalCents % 100;
  const rawWords = integerToEnglishWords(whole);
  const capitalized = rawWords.charAt(0).toUpperCase() + rawWords.slice(1);
  const unitLabel = whole === 1 ? unit.singular : unit.plural;
  const centsStr = String(cents).padStart(2, '0');

  return `${capitalized} ${unitLabel} and ${centsStr}/100`;
}

function transliterateForWinAnsi(input: string): string {
  return input
    .replace(/\u0111/g, 'd')
    .replace(/\u0110/g, 'D')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u21D2/g, '=>')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00F7/g, '/')
    .replace(/\u00B7/g, '.')
    .replace(/\u20AC/g, 'EUR ')
    .replace(/\u20AB/g, 'VND')
    .replace(/\u00A3/g, 'GBP ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

export function sanitizeWinAnsi(input: string): string {
  if (!input) return '';
  const mapped = transliterateForWinAnsi(input);
  let out = '';
  for (let i = 0; i < mapped.length; i += 1) {
    const code = mapped.charCodeAt(i);
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
      out += mapped[i];
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function sanitizeWinAnsiMultiline(input: string): string {
  if (!input) return '';
  const normalized = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return normalized
    .split('\n')
    .map((line) => {
      const mapped = transliterateForWinAnsi(line);
      let out = '';
      for (let i = 0; i < mapped.length; i += 1) {
        const code = mapped.charCodeAt(i);
        if (code === 0x09) {
          out += '  ';
        } else if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
          out += mapped[i];
        }
      }
      return out.replace(/ {2,}/g, ' ').trimEnd();
    })
    .join('\n');
}

export function sanitizeOutputFilename(template: TemplateId, ref: string): string {
  const cleanRef = sanitizeWinAnsi(ref)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const parts = ['bill-of-sale', template];
  if (cleanRef) parts.push(cleanRef);
  return `${parts.join('-')}.pdf`;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

export function validateBillOfSale(form: BillOfSaleForm): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!form.seller.name.trim()) {
    issues.push({ field: 'seller.name', severity: 'error', code: 'seller_name_required' });
  }
  if (!form.buyer.name.trim()) {
    issues.push({ field: 'buyer.name', severity: 'error', code: 'buyer_name_required' });
  }

  if (form.paymentMethod !== 'gift') {
    const price = parseMoneyInput(form.salePrice);
    if (price === null) {
      issues.push({ field: 'salePrice', severity: 'error', code: 'price_invalid' });
    } else if (price > MAX_PRICE_AMOUNT) {
      issues.push({ field: 'salePrice', severity: 'error', code: 'price_out_of_range' });
    }
  }

  const tax = parseMoneyInput(form.salesTax);
  if (tax === null || tax > MAX_PRICE_AMOUNT) {
    issues.push({ field: 'salesTax', severity: 'error', code: 'tax_invalid' });
  }

  const deposit = parseMoneyInput(form.depositPaid);
  if (deposit === null || deposit > MAX_PRICE_AMOUNT) {
    issues.push({ field: 'depositPaid', severity: 'error', code: 'deposit_invalid' });
  }

  if (!isValidIsoDate(form.transferDate.trim())) {
    issues.push({ field: 'transferDate', severity: 'error', code: 'date_invalid' });
  }

  if (
    form.warrantyType === 'limited' &&
    (!Number.isFinite(form.warrantyDays) ||
      form.warrantyDays < MIN_WARRANTY_DAYS ||
      form.warrantyDays > MAX_WARRANTY_DAYS)
  ) {
    issues.push({ field: 'warrantyDays', severity: 'error', code: 'warranty_days_invalid' });
  }

  if (form.template === 'vehicle') {
    const vin = form.vehicle.vin.trim();
    if (vin && vin.length !== 17) {
      issues.push({ field: 'vehicle.vin', severity: 'warning', code: 'vin_length_warning' });
    }
    if (!form.vehicle.make.trim() && !form.vehicle.model.trim() && !vin) {
      issues.push({
        field: 'vehicle.make',
        severity: 'warning',
        code: 'vehicle_desc_recommended',
      });
    }
  } else if (form.template === 'property') {
    if (!form.property.itemName.trim()) {
      issues.push({
        field: 'property.itemName',
        severity: 'warning',
        code: 'property_desc_recommended',
      });
    }
  } else if (form.template === 'boat') {
    if (!form.boat.makeModel.trim() && !form.boat.hullId.trim()) {
      issues.push({
        field: 'boat.makeModel',
        severity: 'warning',
        code: 'boat_desc_recommended',
      });
    }
  } else if (form.template === 'equipment') {
    if (!form.equipment.makeModel.trim() && !form.equipment.serialNumber.trim()) {
      issues.push({
        field: 'equipment.makeModel',
        severity: 'warning',
        code: 'equipment_desc_recommended',
      });
    }
  } else if (form.template === 'bicycle') {
    if (!form.bicycle.brandModel.trim() && !form.bicycle.serialNumber.trim()) {
      issues.push({
        field: 'bicycle.brandModel',
        severity: 'warning',
        code: 'bicycle_desc_recommended',
      });
    }
  }

  return issues;
}

export function createEmptyParty(): PartyInfo {
  return { name: '', address: '', cityStateZip: '', phone: '', email: '' };
}

export function createDefaultForm(template: TemplateId = 'vehicle'): BillOfSaleForm {
  return {
    template,
    paperSize: 'letter',
    documentRef: '',
    transferDate: '2026-10-15',
    transferLocation: '',
    seller: createEmptyParty(),
    buyer: createEmptyParty(),
    currency: 'USD',
    salePrice: '',
    salesTax: '',
    depositPaid: '',
    paymentMethod: 'cashiers_check',
    tradeDescription: '',
    warrantyType: 'as_is',
    warrantyDays: 30,
    warrantyTerms: '',
    odometerDisclosure: template === 'vehicle',
    lienFreeStatement: true,
    includeNotary: false,
    includeWitnesses: false,
    duplicateCopies: false,
    additionalTerms: '',
    signatureMode: 'blank',
    vehicle: {
      year: '',
      make: '',
      model: '',
      bodyStyle: '',
      color: '',
      vin: '',
      odometer: '',
      odometerUnit: 'mi',
      odometerStatus: 'actual',
      plateOrTitle: '',
    },
    property: {
      itemName: '',
      brand: '',
      model: '',
      serialNumber: '',
      condition: 'good',
      accessories: '',
    },
    boat: {
      year: '',
      makeModel: '',
      lengthFt: '',
      hullId: '',
      motorSerial: '',
      registrationNumber: '',
      trailerIncluded: false,
      trailerInfo: '',
    },
    equipment: {
      year: '',
      makeModel: '',
      assetId: '',
      serialNumber: '',
      meterHours: '',
      condition: 'good',
      attachments: '',
    },
    bicycle: {
      itemType: '',
      brandModel: '',
      specs: '',
      serialNumber: '',
      condition: 'like_new',
      accessories: '',
    },
  };
}

export function createSampleForm(template: TemplateId): BillOfSaleForm {
  const base = createDefaultForm(template);
  base.transferDate = '2026-10-15';
  base.transferLocation = 'Austin, Travis County, TX';
  base.seller = {
    name: 'Alex Morgan',
    address: '1420 Congress Ave, Apt 4B',
    cityStateZip: 'Austin, TX 78701',
    phone: '(512) 555-0148',
    email: 'alex.morgan@example.com',
  };
  base.buyer = {
    name: 'Jordan Rivera',
    address: '890 Lamar Blvd',
    cityStateZip: 'Austin, TX 78704',
    phone: '(512) 555-0192',
    email: 'jordan.rivera@example.com',
  };
  base.lienFreeStatement = true;
  base.warrantyType = 'as_is';

  switch (template) {
    case 'vehicle':
      base.documentRef = 'BOS-2026-041';
      base.salePrice = '12450.00';
      base.depositPaid = '500.00';
      base.paymentMethod = 'cashiers_check';
      base.odometerDisclosure = true;
      base.includeWitnesses = true;
      base.vehicle = {
        year: '2020',
        make: 'Honda',
        model: 'Civic EX',
        bodyStyle: '4-Door Sedan',
        color: 'Sonic Gray Pearl',
        vin: '19XFC1F35LE001234',
        odometer: '48250',
        odometerUnit: 'mi',
        odometerStatus: 'actual',
        plateOrTitle: 'Title #TX-20481920',
      };
      base.additionalTerms = 'Two key fobs, owner manual, and maintenance records delivered at closing.';
      break;
    case 'property':
      base.documentRef = 'PROP-2026-019';
      base.salePrice = '1850.00';
      base.paymentMethod = 'bank_transfer';
      base.property = {
        itemName: 'Solid Walnut Standing Desk',
        brand: 'Uplift Desk',
        model: 'V2 Commercial (60 x 30 in)',
        serialNumber: 'UD-V2-94821',
        condition: 'like_new',
        accessories: 'Cable tray, dual monitor arm, anti-fatigue mat',
      };
      base.additionalTerms = 'Buyer inspected the item in person prior to pickup.';
      break;
    case 'boat':
      base.documentRef = 'BOAT-2026-007';
      base.salePrice = '18900.00';
      base.depositPaid = '1500.00';
      base.paymentMethod = 'wire';
      base.includeNotary = true;
      base.boat = {
        year: '2018',
        makeModel: 'Boston Whaler 150 Montauk',
        lengthFt: '15.4',
        hullId: 'BWCE1234K718',
        motorSerial: 'Mercury 60HP / 1C552910',
        registrationNumber: 'TX-4920-AB',
        trailerIncluded: true,
        trailerInfo: '2018 Karavan Single-Axle Trailer, VIN 5KTBS1818JF002910',
      };
      base.additionalTerms = 'Includes safety kit, bimini top, and spare propeller.';
      break;
    case 'equipment':
      base.documentRef = 'EQP-2026-102';
      base.salePrice = '7400.00';
      base.salesTax = '610.50';
      base.paymentMethod = 'cashiers_check';
      base.warrantyType = 'limited';
      base.warrantyDays = 30;
      base.warrantyTerms = 'Covers engine block and hydraulic pump defects under normal use only.';
      base.equipment = {
        year: '2021',
        makeModel: 'Honda EU7000iS Inverter Generator',
        assetId: 'GEN-07',
        serialNumber: 'EEJC-1048210',
        meterHours: '312 hrs',
        condition: 'good',
        attachments: 'Wheel kit, 50A transfer cord, weather cover',
      };
      base.additionalTerms = 'Equipment tested under load prior to delivery.';
      break;
    case 'bicycle':
      base.documentRef = 'BIKE-2026-055';
      base.salePrice = '2200.00';
      base.paymentMethod = 'cash';
      base.bicycle = {
        itemType: 'Carbon Road Bicycle',
        brandModel: 'Specialized Tarmac SL7 Comp',
        specs: '56 cm frame, Shimano 105 Di2 12-speed, Satin Black',
        serialNumber: 'WSBC004921847S',
        condition: 'like_new',
        accessories: 'Di2 USB charging cable, two carbon bottle cages, Garmin mount',
      };
      base.additionalTerms = 'Original purchase receipt provided to buyer for frame registration.';
      break;
  }

  return base;
}

export interface ItemFieldRow {
  key: string;
  value: string;
}

export function buildItemFieldRows(
  form: BillOfSaleForm,
  labels: {
    year: string;
    make: string;
    model: string;
    bodyStyle: string;
    color: string;
    vin: string;
    odometer: string;
    odometerStatus: string;
    plateOrTitle: string;
    itemName: string;
    brand: string;
    serialNumber: string;
    condition: string;
    accessories: string;
    makeModel: string;
    lengthFt: string;
    hullId: string;
    motorSerial: string;
    registrationNumber: string;
    trailerInfo: string;
    assetId: string;
    meterHours: string;
    attachments: string;
    itemType: string;
    specs: string;
    yes: string;
    no: string;
    conditionMap: Record<ConditionId, string>;
    odometerStatusMap: Record<OdometerStatusId, string>;
    notProvided: string;
  },
): ItemFieldRow[] {
  const val = (s: string) => s.trim() || labels.notProvided;

  switch (form.template) {
    case 'vehicle': {
      const v = form.vehicle;
      const odoDisplay = v.odometer.trim()
        ? `${v.odometer.trim()} ${v.odometerUnit}`
        : labels.notProvided;
      return [
        { key: labels.year, value: val(v.year) },
        { key: labels.make, value: val(v.make) },
        { key: labels.model, value: val(v.model) },
        { key: labels.bodyStyle, value: val(v.bodyStyle) },
        { key: labels.color, value: val(v.color) },
        { key: labels.vin, value: val(v.vin.toUpperCase()) },
        { key: labels.odometer, value: odoDisplay },
        { key: labels.odometerStatus, value: labels.odometerStatusMap[v.odometerStatus] },
        ...(v.plateOrTitle.trim() ? [{ key: labels.plateOrTitle, value: v.plateOrTitle.trim() }] : []),
      ];
    }
    case 'property': {
      const p = form.property;
      return [
        { key: labels.itemName, value: val(p.itemName) },
        { key: labels.brand, value: val(p.brand) },
        { key: labels.model, value: val(p.model) },
        { key: labels.serialNumber, value: val(p.serialNumber) },
        { key: labels.condition, value: labels.conditionMap[p.condition] },
        { key: labels.accessories, value: val(p.accessories) },
      ];
    }
    case 'boat': {
      const b = form.boat;
      return [
        { key: labels.year, value: val(b.year) },
        { key: labels.makeModel, value: val(b.makeModel) },
        { key: labels.lengthFt, value: b.lengthFt.trim() ? `${b.lengthFt.trim()} ft` : labels.notProvided },
        { key: labels.hullId, value: val(b.hullId.toUpperCase()) },
        { key: labels.motorSerial, value: val(b.motorSerial) },
        { key: labels.registrationNumber, value: val(b.registrationNumber) },
        {
          key: labels.trailerInfo,
          value: b.trailerIncluded
            ? `${labels.yes}${b.trailerInfo.trim() ? ` - ${b.trailerInfo.trim()}` : ''}`
            : labels.no,
        },
      ];
    }
    case 'equipment': {
      const e = form.equipment;
      return [
        { key: labels.year, value: val(e.year) },
        { key: labels.makeModel, value: val(e.makeModel) },
        { key: labels.assetId, value: val(e.assetId) },
        { key: labels.serialNumber, value: val(e.serialNumber) },
        { key: labels.meterHours, value: val(e.meterHours) },
        { key: labels.condition, value: labels.conditionMap[e.condition] },
        { key: labels.attachments, value: val(e.attachments) },
      ];
    }
    case 'bicycle': {
      const c = form.bicycle;
      return [
        { key: labels.itemType, value: val(c.itemType) },
        { key: labels.brand, value: val(c.brandModel) },
        { key: labels.specs, value: val(c.specs) },
        { key: labels.serialNumber, value: val(c.serialNumber) },
        { key: labels.condition, value: labels.conditionMap[c.condition] },
        { key: labels.accessories, value: val(c.accessories) },
      ];
    }
  }
}

export function buildPlainTextSummary(
  form: BillOfSaleForm,
  itemRows: ItemFieldRow[],
  templateLabel: string,
  paymentMethodLabel: string,
  labels: SummaryLabels,
): string {
  const pricing = computePricing(form);
  const words = amountToWords(pricing.price, form.currency);
  const lines: string[] = [];

  lines.push(labels.docTitle.toUpperCase());
  lines.push('='.repeat(Math.min(56, Math.max(24, labels.docTitle.length))));
  lines.push(`${labels.templateLabel}: ${templateLabel}`);
  if (form.documentRef.trim()) lines.push(`${labels.refLabel}: ${form.documentRef.trim()}`);
  lines.push(`${labels.dateLabel}: ${form.transferDate.trim() || labels.notProvided}`);
  if (form.transferLocation.trim()) lines.push(`${labels.locationLabel}: ${form.transferLocation.trim()}`);
  lines.push('');

  const formatParty = (p: PartyInfo) => {
    const out: string[] = [p.name.trim() || labels.notProvided];
    if (p.address.trim()) out.push(p.address.trim());
    if (p.cityStateZip.trim()) out.push(p.cityStateZip.trim());
    const contact = [p.phone.trim(), p.email.trim()].filter(Boolean).join(' | ');
    if (contact) out.push(contact);
    return out;
  };

  lines.push(labels.sellerHeading.toUpperCase());
  lines.push(...formatParty(form.seller));
  lines.push('');

  lines.push(labels.buyerHeading.toUpperCase());
  lines.push(...formatParty(form.buyer));
  lines.push('');

  lines.push(labels.itemHeading.toUpperCase());
  for (const row of itemRows) {
    lines.push(`- ${row.key}: ${row.value}`);
  }
  lines.push('');

  lines.push(labels.paymentHeading.toUpperCase());
  lines.push(`${labels.priceLabel}: ${formatMoneyDisplay(pricing.price, form.currency)}`);
  lines.push(`${labels.amountWordsLabel}: ${words}`);
  lines.push(`${labels.methodLabel}: ${paymentMethodLabel}`);
  if (form.paymentMethod === 'trade_cash' && form.tradeDescription.trim()) {
    lines.push(`${labels.tradeLabel}: ${form.tradeDescription.trim()}`);
  }
  if (pricing.tax > 0) {
    lines.push(`${labels.taxLabel}: ${formatMoneyDisplay(pricing.tax, form.currency)}`);
  }
  if (pricing.deposit > 0) {
    lines.push(`${labels.depositLabel}: ${formatMoneyDisplay(pricing.deposit, form.currency)}`);
    lines.push(`${labels.balanceDueLabel}: ${formatMoneyDisplay(pricing.balanceDue, form.currency)}`);
  }
  lines.push('');

  lines.push(labels.termsHeading.toUpperCase());
  if (form.lienFreeStatement) {
    lines.push(`- ${labels.lienFreeText}`);
  }
  if (form.warrantyType === 'as_is') {
    lines.push(`- ${labels.asIsText}`);
  } else {
    const warrantyBody = labels.limitedWarrantyText.replace('{days}', String(form.warrantyDays));
    lines.push(`- ${warrantyBody}${form.warrantyTerms.trim() ? ` ${form.warrantyTerms.trim()}` : ''}`);
  }
  if (form.template === 'vehicle' && form.odometerDisclosure) {
    lines.push(`- ${labels.odometerDisclosureText}`);
  }
  if (form.additionalTerms.trim()) {
    lines.push(`${labels.additionalTermsLabel}: ${form.additionalTerms.trim()}`);
  }
  if (form.includeWitnesses) {
    lines.push(`- ${labels.witnessNote}`);
  }
  if (form.includeNotary) {
    lines.push(`- ${labels.notaryNote}`);
  }
  lines.push('');
  lines.push(labels.disclaimerText);

  return lines.join('\n');
}
