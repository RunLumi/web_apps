export type FieldTypeId =
  | 'id'
  | 'uuid'
  | 'fullName'
  | 'firstName'
  | 'lastName'
  | 'username'
  | 'email'
  | 'phone'
  | 'company'
  | 'jobTitle'
  | 'domain'
  | 'url'
  | 'ipv4'
  | 'city'
  | 'country'
  | 'postalCode'
  | 'integer'
  | 'float'
  | 'currency'
  | 'boolean'
  | 'enum'
  | 'date'
  | 'timestamp'
  | 'sentence';

export type PresetId = 'users' | 'orders' | 'invoices' | 'products' | 'iot';

export type OutputFormatId = 'json' | 'csv' | 'tsv' | 'sql' | 'table';

export type JsonIndent = 0 | 2;

export type FieldConfig = {
  id: string;
  name: string;
  type: FieldTypeId;
  nullPercent: number;
  min?: number;
  max?: number;
  decimals?: number;
  choices?: string;
};

export type CellValue = string | number | boolean | null;

export type GeneratorOptions = {
  fields: readonly FieldConfig[];
  rows: number;
  seed: number;
  format: OutputFormatId;
  jsonIndent: JsonIndent;
  tableName: string;
};

export type GeneratorError =
  | 'no-fields'
  | 'too-many-fields'
  | 'empty-field-name'
  | 'duplicate-field-name'
  | 'invalid-rows'
  | 'invalid-seed'
  | 'invalid-null-percent'
  | 'invalid-range'
  | 'invalid-decimals'
  | 'empty-enum'
  | 'invalid-table-name';

export type GeneratorStats = {
  rows: number;
  fields: number;
  outputBytes: number;
  nullCells: number;
  totalCells: number;
  seed: number;
};

export type GeneratorSuccess = {
  ok: true;
  headers: string[];
  records: Record<string, CellValue>[];
  formattedRows: string[][];
  previewRows: string[][];
  jsonText: string;
  csvText: string;
  tsvText: string;
  sqlText: string;
  activeText: string;
  stats: GeneratorStats;
};

export type GeneratorFailure = {
  ok: false;
  error: GeneratorError;
  fieldName?: string;
  fieldIndex?: number;
};

export type GeneratorResult = GeneratorSuccess | GeneratorFailure;

export const MIN_ROWS = 1;
export const MAX_ROWS = 500;
export const DEFAULT_ROWS = 10;

export const MIN_FIELDS = 1;
export const MAX_FIELDS = 30;

export const MIN_NULL_PERCENT = 0;
export const MAX_NULL_PERCENT = 50;

export const MIN_DECIMALS = 0;
export const MAX_DECIMALS = 6;

export const MAX_SEED = 4294967295;
export const DEFAULT_SEED = 42;
export const DEFAULT_TABLE_NAME = 'mock_records';
export const PREVIEW_ROW_LIMIT = 25;

export const FIELD_TYPE_IDS: readonly FieldTypeId[] = [
  'id',
  'uuid',
  'fullName',
  'firstName',
  'lastName',
  'username',
  'email',
  'phone',
  'company',
  'jobTitle',
  'domain',
  'url',
  'ipv4',
  'city',
  'country',
  'postalCode',
  'integer',
  'float',
  'currency',
  'boolean',
  'enum',
  'date',
  'timestamp',
  'sentence',
];

export const PRESET_IDS: readonly PresetId[] = ['users', 'orders', 'invoices', 'products', 'iot'];

export const OUTPUT_FORMAT_IDS: readonly OutputFormatId[] = ['json', 'csv', 'tsv', 'sql', 'table'];

const FIRST_NAMES: readonly string[] = [
  'Elena', 'Marcus', 'Priya', 'Lucas', 'Hana', 'David', 'Sofia', 'Noah',
  'Amara', 'Liam', 'Chloe', 'Mateo', 'Mei', 'Ethan', 'Nadia', 'Oliver',
  'Yuki', 'Daniel', 'Layla', 'Samuel', 'Clara', 'Arjun', 'Maya', 'Leo',
  'Ingrid', 'Felix', 'Zara', 'Victor', 'Tessa', 'Owen', 'Lina', 'Julian',
];

const LAST_NAMES: readonly string[] = [
  'Ross', 'Bennett', 'Patel', 'Nguyen', 'Sato', 'Kowalski', 'Morales', 'Kim',
  'Okafor', 'Fischer', 'Dubois', 'Silva', 'Chen', 'Wright', 'Haddad', 'Larsen',
  'Tanaka', 'Brooks', 'Hassan', 'Hayes', 'Novak', 'Sharma', 'Rivera', 'Park',
  'Berg', 'Weber', 'Ali', 'Costa', 'Reed', 'Foster', 'Cho', 'Vargas',
];

const SAFE_DOMAINS: readonly string[] = ['example.com', 'example.org', 'example.net'];

const SUBDOMAIN_WORDS: readonly string[] = [
  'portal', 'api', 'docs', 'app', 'cloud', 'status', 'shop', 'billing',
  'hub', 'data', 'track', 'core', 'media', 'edge', 'sync', 'store',
];

const URL_PATHS: readonly string[] = [
  'items', 'orders', 'invoices', 'docs', 'profile', 'reports', 'catalog',
  'events', 'assets', 'status', 'support', 'settings',
];

const RFC5737_PREFIXES: readonly string[] = ['192.0.2', '198.51.100', '203.0.113'];

const COMPANIES: readonly string[] = [
  'Northwind Labs', 'Cedarbrook Systems', 'Bluepeak Analytics', 'Harborline Cloud',
  'Redwood Robotics', 'Silverleaf Commerce', 'Clearwater Logistics', 'Brightpath Health',
  'Oakridge FinTech', 'Summitwave Media', 'Pinecrest Software', 'Ironwood Energy',
  'Mapleworks Studio', 'Greenfield Data', 'Crossway Networks', 'Horizon Grid',
];

const JOB_TITLES: readonly string[] = [
  'Software Engineer', 'Product Manager', 'QA Analyst', 'Data Scientist',
  'UX Designer', 'DevOps Engineer', 'Solutions Architect', 'Support Lead',
  'Operations Manager', 'Frontend Developer', 'Backend Engineer', 'Security Engineer',
  'Technical Writer', 'Finance Analyst', 'Marketing Specialist', 'Account Executive',
];

const LOCATIONS: readonly { city: string; country: string }[] = [
  { city: 'Seattle', country: 'United States' },
  { city: 'Toronto', country: 'Canada' },
  { city: 'London', country: 'United Kingdom' },
  { city: 'Dublin', country: 'Ireland' },
  { city: 'Berlin', country: 'Germany' },
  { city: 'Amsterdam', country: 'Netherlands' },
  { city: 'Paris', country: 'France' },
  { city: 'Madrid', country: 'Spain' },
  { city: 'Singapore', country: 'Singapore' },
  { city: 'Tokyo', country: 'Japan' },
  { city: 'Ho Chi Minh City', country: 'Vietnam' },
  { city: 'Sydney', country: 'Australia' },
  { city: 'Zurich', country: 'Switzerland' },
  { city: 'Stockholm', country: 'Sweden' },
  { city: 'Austin', country: 'United States' },
  { city: 'Osaka', country: 'Japan' },
];

const SENTENCES: readonly string[] = [
  'Scheduled maintenance completed without downtime.',
  'Sample record generated for automated integration testing.',
  'Customer requested an updated invoice copy via portal.',
  'Sensor heartbeat verified inside nominal threshold.',
  'Order queued for standard ground fulfillment.',
  'Webhook retry succeeded on second delivery attempt.',
  'Account verified with sandbox credentials.',
  'Quarterly export archived for audit review.',
  'Inventory sync matched warehouse count.',
  'Feature flag enabled for internal staging cohort.',
  'Billing cycle rolled over cleanly at midnight UTC.',
  'Response latency remained steady across test nodes.',
];

// Deterministic UTC epoch window: 2023-01-01T00:00:00.000Z to 2026-12-31T23:59:59.000Z
const EPOCH_START_MS = Date.UTC(2023, 0, 1, 0, 0, 0);
const EPOCH_SPAN_DAYS = 1461; // 2023 (365) + 2024 (366) + 2025 (365) + 2026 (365)
const MS_PER_DAY = 86_400_000;

export const TABLE_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/u;

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed(): number {
  const bytes = new Uint32Array(1);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
    return bytes[0]!;
  }
  return Math.floor(Math.random() * MAX_SEED);
}

export function parseSeedInput(raw: string): { ok: true; seed: number } | { ok: false } {
  const trimmed = raw.trim();
  if (!/^\d+$/u.test(trimmed)) return { ok: false };
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > MAX_SEED) {
    return { ok: false };
  }
  return { ok: true, seed: parsed };
}

export function getPresetFields(preset: PresetId): FieldConfig[] {
  switch (preset) {
    case 'users':
      return [
        { id: 'u1', name: 'id', type: 'id', nullPercent: 0 },
        { id: 'u2', name: 'uuid', type: 'uuid', nullPercent: 0 },
        { id: 'u3', name: 'full_name', type: 'fullName', nullPercent: 0 },
        { id: 'u4', name: 'email', type: 'email', nullPercent: 0 },
        { id: 'u5', name: 'phone', type: 'phone', nullPercent: 10 },
        { id: 'u6', name: 'company', type: 'company', nullPercent: 0 },
        { id: 'u7', name: 'job_title', type: 'jobTitle', nullPercent: 0 },
        { id: 'u8', name: 'city', type: 'city', nullPercent: 0 },
        { id: 'u9', name: 'country', type: 'country', nullPercent: 0 },
        { id: 'u10', name: 'is_active', type: 'boolean', nullPercent: 0 },
        { id: 'u11', name: 'created_at', type: 'timestamp', nullPercent: 0 },
      ];
    case 'orders':
      return [
        { id: 'o1', name: 'order_id', type: 'id', nullPercent: 0 },
        { id: 'o2', name: 'customer_name', type: 'fullName', nullPercent: 0 },
        { id: 'o3', name: 'customer_email', type: 'email', nullPercent: 0 },
        {
          id: 'o4',
          name: 'status',
          type: 'enum',
          nullPercent: 0,
          choices: 'pending,paid,shipped,delivered,refunded',
        },
        { id: 'o5', name: 'item_count', type: 'integer', nullPercent: 0, min: 1, max: 12 },
        { id: 'o6', name: 'total_amount', type: 'currency', nullPercent: 0, min: 15, max: 500 },
        { id: 'o7', name: 'shipping_city', type: 'city', nullPercent: 0 },
        { id: 'o8', name: 'country', type: 'country', nullPercent: 0 },
        { id: 'o9', name: 'order_date', type: 'date', nullPercent: 0 },
        { id: 'o10', name: 'notes', type: 'sentence', nullPercent: 30 },
      ];
    case 'invoices':
      return [
        { id: 'i1', name: 'invoice_id', type: 'id', nullPercent: 0 },
        { id: 'i2', name: 'account_name', type: 'company', nullPercent: 0 },
        { id: 'i3', name: 'billing_email', type: 'email', nullPercent: 0 },
        {
          id: 'i4',
          name: 'plan',
          type: 'enum',
          nullPercent: 0,
          choices: 'starter,growth,business,enterprise',
        },
        { id: 'i5', name: 'seats', type: 'integer', nullPercent: 0, min: 1, max: 100 },
        { id: 'i6', name: 'amount_due', type: 'currency', nullPercent: 0, min: 19, max: 2499 },
        { id: 'i7', name: 'paid', type: 'boolean', nullPercent: 0 },
        { id: 'i8', name: 'issued_date', type: 'date', nullPercent: 0 },
        { id: 'i9', name: 'invoice_url', type: 'url', nullPercent: 0 },
      ];
    case 'products':
      return [
        { id: 'p1', name: 'id', type: 'id', nullPercent: 0 },
        { id: 'p2', name: 'sku_uuid', type: 'uuid', nullPercent: 0 },
        {
          id: 'p3',
          name: 'category',
          type: 'enum',
          nullPercent: 0,
          choices: 'electronics,apparel,home,books,fitness,office',
        },
        { id: 'p4', name: 'price', type: 'currency', nullPercent: 0, min: 5, max: 999 },
        { id: 'p5', name: 'rating', type: 'float', nullPercent: 10, min: 1, max: 5, decimals: 1 },
        { id: 'p6', name: 'in_stock', type: 'boolean', nullPercent: 0 },
        { id: 'p7', name: 'stock_qty', type: 'integer', nullPercent: 0, min: 0, max: 250 },
        { id: 'p8', name: 'supplier', type: 'company', nullPercent: 0 },
        { id: 'p9', name: 'product_url', type: 'url', nullPercent: 0 },
        { id: 'p10', name: 'description', type: 'sentence', nullPercent: 15 },
      ];
    case 'iot':
      return [
        { id: 't1', name: 'event_id', type: 'id', nullPercent: 0 },
        { id: 't2', name: 'device_id', type: 'uuid', nullPercent: 0 },
        {
          id: 't3',
          name: 'sensor_type',
          type: 'enum',
          nullPercent: 0,
          choices: 'temperature,humidity,pressure,voltage,co2',
        },
        { id: 't4', name: 'reading', type: 'float', nullPercent: 0, min: -10, max: 120, decimals: 2 },
        { id: 't5', name: 'battery_pct', type: 'integer', nullPercent: 0, min: 5, max: 100 },
        { id: 't6', name: 'device_ip', type: 'ipv4', nullPercent: 0 },
        { id: 't7', name: 'city', type: 'city', nullPercent: 0 },
        { id: 't8', name: 'online', type: 'boolean', nullPercent: 0 },
        { id: 't9', name: 'recorded_at', type: 'timestamp', nullPercent: 0 },
        { id: 't10', name: 'alert_note', type: 'sentence', nullPercent: 40 },
      ];
    default:
      return getPresetFields('users');
  }
}

export function defaultFieldDefaults(type: FieldTypeId): Partial<FieldConfig> {
  switch (type) {
    case 'integer':
      return { min: 1, max: 1000 };
    case 'float':
      return { min: 0, max: 100, decimals: 2 };
    case 'currency':
      return { min: 10, max: 500 };
    case 'enum':
      return { choices: 'alpha,beta,gamma' };
    default:
      return {};
  }
}

export function getPresetTableName(preset: PresetId): string {
  switch (preset) {
    case 'users':
      return 'users';
    case 'orders':
      return 'orders';
    case 'invoices':
      return 'saas_invoices';
    case 'products':
      return 'products';
    case 'iot':
      return 'iot_sensor_logs';
    default:
      return DEFAULT_TABLE_NAME;
  }
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  const index = Math.floor(rng() * items.length);
  return items[index]!;
}

function randomInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function toHex(value: number, width: number): string {
  return (value >>> 0).toString(16).padStart(width, '0');
}

function generateUuidV4(rng: () => number): string {
  const b0 = Math.floor(rng() * 0x100000000);
  const b1 = Math.floor(rng() * 0x10000);
  const b2 = (Math.floor(rng() * 0x1000) | 0x4000) & 0x4fff;
  const b3 = (Math.floor(rng() * 0x4000) | 0x8000) & 0xbfff;
  const b4 = Math.floor(rng() * 0x10000);
  const b5 = Math.floor(rng() * 0x100000000);
  return `${toHex(b0, 8)}-${toHex(b1, 4)}-${toHex(b2, 4)}-${toHex(b3, 4)}-${toHex(b4, 4)}${toHex(b5, 8)}`;
}

function parseEnumChoices(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function formatCellForDisplay(value: CellValue, field: FieldConfig): string {
  if (value === null) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (field.type === 'currency') return value.toFixed(2);
    if (field.type === 'float') return value.toFixed(field.decimals ?? 2);
    return String(value);
  }
  return value;
}

function escapeCsvCell(value: string): string {
  if (
    value.includes(',') ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r')
  ) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

function escapeTsvCell(value: string): string {
  if (
    value.includes('\t') ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r')
  ) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

function quoteSqlIdentifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

function formatSqlValue(value: CellValue, field: FieldConfig): string {
  if (value === null) return 'NULL';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'number') {
    if (field.type === 'currency') return value.toFixed(2);
    if (field.type === 'float') return value.toFixed(field.decimals ?? 2);
    return String(value);
  }
  return `'${value.replaceAll("'", "''")}'`;
}

function formatJson(records: readonly Record<string, CellValue>[], indent: JsonIndent): string {
  return indent === 0 ? JSON.stringify(records) : JSON.stringify(records, null, indent);
}

function formatCsv(headers: readonly string[], formattedRows: readonly string[][]): string {
  const lines: string[] = [headers.map(escapeCsvCell).join(',')];
  for (const row of formattedRows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}

function formatTsv(headers: readonly string[], formattedRows: readonly string[][]): string {
  const lines: string[] = [headers.map(escapeTsvCell).join('\t')];
  for (const row of formattedRows) {
    lines.push(row.map(escapeTsvCell).join('\t'));
  }
  return lines.join('\n');
}

function formatSql(
  tableName: string,
  headers: readonly string[],
  fields: readonly FieldConfig[],
  records: readonly Record<string, CellValue>[],
): string {
  const quotedTable = quoteSqlIdentifier(tableName);
  const quotedCols = headers.map(quoteSqlIdentifier).join(', ');
  const lines: string[] = [];
  for (const record of records) {
    const vals = fields.map((field, idx) => {
      const col = headers[idx]!;
      return formatSqlValue(record[col] ?? null, field);
    });
    lines.push(`INSERT INTO ${quotedTable} (${quotedCols}) VALUES (${vals.join(', ')});`);
  }
  return lines.join('\n');
}

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

type RowIdentity = {
  first: string;
  last: string;
  username: string;
  domain: string;
};

type RowLocation = {
  city: string;
  country: string;
};

function generateFieldValue(
  field: FieldConfig,
  rowIndex: number,
  rng: () => number,
  enumChoices: readonly string[],
  getIdentity: () => RowIdentity,
  getLocation: () => RowLocation,
): CellValue {
  switch (field.type) {
    case 'id':
      return rowIndex + 1;
    case 'uuid':
      return generateUuidV4(rng);
    case 'firstName':
      return getIdentity().first;
    case 'lastName':
      return getIdentity().last;
    case 'fullName': {
      const identity = getIdentity();
      return `${identity.first} ${identity.last}`;
    }
    case 'username':
      return getIdentity().username;
    case 'email': {
      const identity = getIdentity();
      return `${identity.username}@${identity.domain}`;
    }
    case 'phone': {
      const lastTwo = String(randomInt(rng, 0, 99)).padStart(2, '0');
      return `+1-555-01${lastTwo}`;
    }
    case 'company':
      return pick(rng, COMPANIES);
    case 'jobTitle':
      return pick(rng, JOB_TITLES);
    case 'domain':
      return `${pick(rng, SUBDOMAIN_WORDS)}.${pick(rng, SAFE_DOMAINS)}`;
    case 'url': {
      const sub = pick(rng, SUBDOMAIN_WORDS);
      const base = pick(rng, SAFE_DOMAINS);
      const path = pick(rng, URL_PATHS);
      const num = randomInt(rng, 100, 999);
      return `https://${sub}.${base}/${path}/${num}`;
    }
    case 'ipv4': {
      const prefix = pick(rng, RFC5737_PREFIXES);
      const host = randomInt(rng, 1, 254);
      return `${prefix}.${host}`;
    }
    case 'city':
      return getLocation().city;
    case 'country':
      return getLocation().country;
    case 'postalCode': {
      const digits = randomInt(rng, 10000, 99999);
      return String(digits);
    }
    case 'integer': {
      const min = Math.round(field.min ?? 1);
      const max = Math.round(field.max ?? 1000);
      return randomInt(rng, min, max);
    }
    case 'float': {
      const min = field.min ?? 0;
      const max = field.max ?? 100;
      const decimals = field.decimals ?? 2;
      const value = min + rng() * (max - min);
      return Number(value.toFixed(decimals));
    }
    case 'currency': {
      const min = field.min ?? 10;
      const max = field.max ?? 500;
      const value = min + rng() * (max - min);
      return Number(value.toFixed(2));
    }
    case 'boolean':
      return rng() >= 0.5;
    case 'enum':
      return pick(rng, enumChoices);
    case 'date': {
      const dayOffset = Math.floor(rng() * EPOCH_SPAN_DAYS);
      const d = new Date(EPOCH_START_MS + dayOffset * MS_PER_DAY);
      return d.toISOString().slice(0, 10);
    }
    case 'timestamp': {
      const dayOffset = Math.floor(rng() * EPOCH_SPAN_DAYS);
      const secondOffset = Math.floor(rng() * 86_400);
      const d = new Date(EPOCH_START_MS + dayOffset * MS_PER_DAY + secondOffset * 1000);
      return d.toISOString();
    }
    case 'sentence':
      return pick(rng, SENTENCES);
    default:
      return '';
  }
}

export function generateMockData(options: GeneratorOptions): GeneratorResult {
  if (!Number.isInteger(options.rows) || options.rows < MIN_ROWS || options.rows > MAX_ROWS) {
    return { ok: false, error: 'invalid-rows' };
  }
  if (!Number.isSafeInteger(options.seed) || options.seed < 0 || options.seed > MAX_SEED) {
    return { ok: false, error: 'invalid-seed' };
  }
  if (options.fields.length < MIN_FIELDS) {
    return { ok: false, error: 'no-fields' };
  }
  if (options.fields.length > MAX_FIELDS) {
    return { ok: false, error: 'too-many-fields' };
  }

  const trimmedTable = options.tableName.trim();
  if (!TABLE_NAME_PATTERN.test(trimmedTable)) {
    return { ok: false, error: 'invalid-table-name' };
  }

  const headers: string[] = [];
  const seenNames = new Set<string>();
  const enumCache: string[][] = [];

  for (let i = 0; i < options.fields.length; i++) {
    const field = options.fields[i]!;
    const name = field.name.trim();
    if (!name) {
      return { ok: false, error: 'empty-field-name', fieldIndex: i };
    }
    if (seenNames.has(name)) {
      return { ok: false, error: 'duplicate-field-name', fieldName: name, fieldIndex: i };
    }
    seenNames.add(name);
    headers.push(name);

    if (
      !Number.isFinite(field.nullPercent) ||
      field.nullPercent < MIN_NULL_PERCENT ||
      field.nullPercent > MAX_NULL_PERCENT
    ) {
      return { ok: false, error: 'invalid-null-percent', fieldName: name, fieldIndex: i };
    }

    if (field.type === 'integer' || field.type === 'float' || field.type === 'currency') {
      const min = field.min ?? (field.type === 'integer' ? 1 : field.type === 'currency' ? 10 : 0);
      const max = field.max ?? (field.type === 'integer' ? 1000 : field.type === 'currency' ? 500 : 100);
      if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) {
        return { ok: false, error: 'invalid-range', fieldName: name, fieldIndex: i };
      }
      if (field.type === 'integer' && (!Number.isSafeInteger(min) || !Number.isSafeInteger(max))) {
        return { ok: false, error: 'invalid-range', fieldName: name, fieldIndex: i };
      }
      if (field.type === 'float') {
        const decimals = field.decimals ?? 2;
        if (!Number.isInteger(decimals) || decimals < MIN_DECIMALS || decimals > MAX_DECIMALS) {
          return { ok: false, error: 'invalid-decimals', fieldName: name, fieldIndex: i };
        }
      }
    }

    if (field.type === 'enum') {
      const parsed = parseEnumChoices(field.choices);
      if (parsed.length === 0) {
        return { ok: false, error: 'empty-enum', fieldName: name, fieldIndex: i };
      }
      enumCache.push(parsed);
    } else {
      enumCache.push([]);
    }
  }

  const rng = mulberry32(options.seed);
  const records: Record<string, CellValue>[] = [];
  const formattedRows: string[][] = [];
  let nullCells = 0;

  for (let r = 0; r < options.rows; r++) {
    let cachedIdentity: RowIdentity | null = null;
    let cachedLocation: RowLocation | null = null;

    const getIdentity = (): RowIdentity => {
      if (!cachedIdentity) {
        const first = pick(rng, FIRST_NAMES);
        const last = pick(rng, LAST_NAMES);
        const suffix = randomInt(rng, 10, 99);
        const domain = pick(rng, SAFE_DOMAINS);
        cachedIdentity = {
          first,
          last,
          username: `${first.toLowerCase()}.${last.toLowerCase()}${suffix}`,
          domain,
        };
      }
      return cachedIdentity;
    };

    const getLocation = (): RowLocation => {
      if (!cachedLocation) {
        cachedLocation = pick(rng, LOCATIONS);
      }
      return cachedLocation;
    };

    const record: Record<string, CellValue> = {};
    const displayRow: string[] = [];

    for (let c = 0; c < options.fields.length; c++) {
      const field = options.fields[c]!;
      const colName = headers[c]!;
      const isNull = field.nullPercent > 0 && rng() * 100 < field.nullPercent;
      const value: CellValue = isNull
        ? null
        : generateFieldValue(field, r, rng, enumCache[c]!, getIdentity, getLocation);
      if (value === null) nullCells++;
      record[colName] = value;
      displayRow.push(formatCellForDisplay(value, field));
    }

    records.push(record);
    formattedRows.push(displayRow);
  }

  const jsonText = formatJson(records, options.jsonIndent);
  const csvText = formatCsv(headers, formattedRows);
  const tsvText = formatTsv(headers, formattedRows);
  const sqlText = formatSql(trimmedTable, headers, options.fields, records);

  let activeText = jsonText;
  switch (options.format) {
    case 'json':
      activeText = jsonText;
      break;
    case 'csv':
      activeText = csvText;
      break;
    case 'tsv':
      activeText = tsvText;
      break;
    case 'sql':
      activeText = sqlText;
      break;
    case 'table':
      activeText = jsonText;
      break;
    default:
      activeText = jsonText;
      break;
  }

  const outputBytes = utf8ByteLength(activeText);
  const totalCells = options.rows * options.fields.length;

  return {
    ok: true,
    headers,
    records,
    formattedRows,
    previewRows: formattedRows.slice(0, PREVIEW_ROW_LIMIT),
    jsonText,
    csvText,
    tsvText,
    sqlText,
    activeText,
    stats: {
      rows: options.rows,
      fields: options.fields.length,
      outputBytes,
      nullCells,
      totalCells,
      seed: options.seed,
    },
  };
}
