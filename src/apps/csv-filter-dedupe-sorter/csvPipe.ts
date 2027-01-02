export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_ROWS = 100_000;
export const MAX_COLUMNS = 300;
export const MAX_REGEX_LENGTH = 200;
export const MAX_FILTER_RULES = 12;
export const LARGE_TEXTAREA_THRESHOLD = 250_000;

export type DelimiterChoice = 'auto' | ',' | ';' | '\t' | '|';
export type DetectedDelimiter = ',' | ';' | '\t' | '|';
export type ColumnType = 'number' | 'date' | 'text';
export type FilterOperator =
  | 'contains'
  | 'notContains'
  | 'equals'
  | 'notEquals'
  | 'startsWith'
  | 'endsWith'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'isEmpty'
  | 'notEmpty'
  | 'regex';
export type FilterCombinator = 'AND' | 'OR';
export type DedupeKeep = 'first' | 'last';
export type SortType = 'auto' | 'text' | 'number' | 'date';
export type SortDir = 'asc' | 'desc';
export type ExportFormat = 'csv' | 'tsv' | 'json';

export type ParseErrorCode =
  | 'empty'
  | 'limit-bytes'
  | 'limit-rows'
  | 'limit-columns'
  | 'unclosed-quote'
  | 'no-columns';

export interface ParseOptions {
  delimiter: DelimiterChoice;
  hasHeader: boolean;
  trimCells: boolean;
  skipEmptyRows: boolean;
}

export interface ParsedTable {
  delimiter: DetectedDelimiter;
  headers: string[];
  rows: string[][];
  rawRowCount: number;
  raggedRows: number;
}

export interface ColumnConfig {
  sourceIndex: number;
  sourceName: string;
  outputName: string;
  visible: boolean;
}

export interface FilterRule {
  id: string;
  columnIndex: number;
  operator: FilterOperator;
  value: string;
  caseSensitive: boolean;
}

export interface DedupeConfig {
  enabled: boolean;
  keyColumns: number[];
  allColumns: boolean;
  keep: DedupeKeep;
  caseInsensitive: boolean;
}

export interface SortKey {
  columnIndex: number;
  type: SortType;
  dir: SortDir;
}

export interface PipelineOptions {
  columns: readonly ColumnConfig[];
  filterCombinator: FilterCombinator;
  filters: readonly FilterRule[];
  dedupe: DedupeConfig;
  primarySort: SortKey | null;
  secondarySort: SortKey | null;
}

export interface ColumnProfile {
  sourceIndex: number;
  name: string;
  totalCount: number;
  nonEmptyCount: number;
  blankCount: number;
  distinctCount: number;
  uniqueRatio: number;
  detectedType: ColumnType;
  minValue: string;
  maxValue: string;
}

export interface PipelineResult {
  outputHeaders: string[];
  outputRows: string[][];
  rawRows: number;
  afterFilterRows: number;
  afterDedupeRows: number;
  exportedRows: number;
  droppedByFilter: number;
  droppedByDedupe: number;
  invalidRegexRuleIds: string[];
  profiles: ColumnProfile[];
}

export interface ExportResult {
  content: string;
  mimeType: string;
  extension: string;
}

export type PresetId = 'crm' | 'ecommerce' | 'serverLog';

export const PRESET_DATA: Record<PresetId, string> = {
  crm: [
    'id,full_name,email,company,deal_value,stage,last_contact',
    '101,Nguyen Minh Anh,minh.anh@nordic.vn,"Nordic Studio, Ltd.",12500,Qualified,2026-10-14',
    '102,Daniel Park,daniel.park@orbit.io,Orbit Labs,4200,Lead,2026-09-28',
    '103,Nguyen Minh Anh,MINH.ANH@nordic.vn,"Nordic Studio, Ltd.",18900,Proposal,2026-11-02',
    '104,Sofia Alvarez,sofia@solaris.es,Solaris Health,26400,Won,2026-10-30',
    '105,Liam O\'Connor,,Harbor Freight,8500,Lead,2026-08-19',
    '106,Hannah Kim,hannah.kim@zengrid.co,ZenGrid AI,31000,Negotiation,2026-11-05',
    '107,Daniel Park,daniel.park@orbit.io,Orbit Labs,7900,Qualified,2026-10-11',
    '108,Tran Quoc Bao,bao.tran@mekong.vn,Mekong Cloud,15200,Won,2026-09-14',
    '109,Maya Patel,maya@veloce.uk,Veloce Pay,,Lead,2026-10-03',
    '110,Lucas Meyer,lucas.meyer@alpen.de,Alpen Tech,22000,Proposal,2026-10-25',
    '111,Sofia Alvarez,sofia@solaris.es,Solaris Health,29500,Won,2026-11-08',
    '112,Claire Dubois,claire@lumiere.fr,Lumiere Design,6400,Churned,2026-07-22',
  ].join('\n'),
  ecommerce: [
    'order_id;customer;product;region;qty;total_usd;coupon;order_date',
    'ORD-5001;Elena Novak;"Desk Lamp, Matte Black";EU;2;139.80;SAVE10;2026-11-01',
    'ORD-5002;Kenji Sato;Mechanical Keyboard 75%;APAC;1;189.00;;2026-11-01',
    'ORD-5003;Ava Brooks;USB-C Dock 12-in-1;NA;3;297.00;BULK15;2026-11-02',
    'ORD-5002;Kenji Sato;Mechanical Keyboard 75%;APAC;1;189.00;RETRY;2026-11-02',
    'ORD-5004;Omar Hassan;Ergonomic Chair Pro;EMEA;1;549.00;;2026-11-03',
    'ORD-5005;Linh Pham;"Monitor Arm, Dual";APAC;2;178.50;VIP20;2026-11-03',
    'ORD-5006;Noah Miller;Noise-Canceling Headset;NA;4;796.00;TEAM25;2026-11-04',
    'ORD-5007;Chloe Martin;Standing Desk Mat;EU;5;245.00;;2026-11-04',
    'ORD-5005;Linh Pham;"Monitor Arm, Dual";APAC;2;178.50;VIP20;2026-11-05',
    'ORD-5008;Mateo Silva;Webcam 4K HDR;LATAM;2;258.00;WELCOME;2026-11-05',
    'ORD-5009;Grace Lee;Laptop Stand Aluminum;APAC;3;117.00;;2026-11-06',
    'ORD-5010;Ryan Foster;Thunderbolt Cable 2m;NA;6;179.40;FREESHIP;2026-11-06',
  ].join('\n'),
  serverLog: [
    'req_id|timestamp|method|endpoint|status|latency_ms|client_ip|note',
    'req-901|2026-11-09T08:12:04Z|GET|/api/v2/users|200|42|10.14.2.11|cache_hit',
    'req-902|2026-11-09T08:12:09Z|POST|/api/v2/orders|201|185|10.14.2.44|',
    'req-903|2026-11-09T08:12:15Z|GET|/api/v2/reports/export|500|1420|10.14.5.8|timeout',
    'req-904|2026-11-09T08:12:18Z|GET|/api/v2/health|200|6|127.0.0.1|',
    'req-903|2026-11-09T08:12:20Z|GET|/api/v2/reports/export|500|1388|10.14.5.8|retry_failed',
    'req-905|2026-11-09T08:12:24Z|DELETE|/api/v2/sessions|204|31|10.14.2.19|',
    'req-906|2026-11-09T08:12:29Z|GET|/api/v2/search?q=csv|200|94|10.14.8.32|cache_miss',
    'req-907|2026-11-09T08:12:33Z|GET|/legacy/docs|301|12|10.14.3.71|redirect',
    'req-908|2026-11-09T08:12:41Z|POST|/api/v2/webhooks|404|28|10.14.9.10|missing_hook',
    'req-909|2026-11-09T08:12:48Z|PATCH|/api/v2/users/42|200|77|10.14.2.11|',
    'req-910|2026-11-09T08:12:55Z|GET|/api/v2/reports/export|502|2105|10.14.5.8|upstream_err',
    'req-911|2026-11-09T08:13:02Z|GET|/api/v2/metrics|200|19|10.14.1.5|',
  ].join('\n'),
};

const CANDIDATE_DELIMITERS: readonly DetectedDelimiter[] = [',', '\t', ';', '|'];
const ISO_DATE_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?(Z|[+-]\d{2}:\d{2})?)?$/;
const CLEAN_NUMBER_RE = /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/;
const SIMPLE_NUMERIC_LITERAL_RE = /^[+-]?\d+(?:\.\d+)?$/;
const FORMULA_PREFIX_RE = /^(?:[\s\u0000-\u001f\u007f-\u009f\uFEFF]*[=+\-@＝＋－＠]|[\t\r\n])/u;
const COMPOSITE_KEY_SEP = '\u001f';

export function detectDelimiter(text: string): DetectedDelimiter {
  const sample = text.startsWith('\uFEFF') ? text.slice(1) : text;
  const counts: Record<DetectedDelimiter, number[]> = {
    ',': [],
    '\t': [],
    ';': [],
    '|': [],
  };

  let inQuotes = false;
  let lineCount = 0;
  let hasContent = false;
  const lineTotals: Record<DetectedDelimiter, number> = { ',': 0, '\t': 0, ';': 0, '|': 0 };

  for (let i = 0; i < sample.length && lineCount < 30; i++) {
    const ch = sample[i];
    if (ch === '"') {
      if (inQuotes && sample[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      hasContent = true;
      continue;
    }

    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && sample[i + 1] === '\n') i++;
      if (hasContent) {
        for (const d of CANDIDATE_DELIMITERS) {
          counts[d].push(lineTotals[d]);
          lineTotals[d] = 0;
        }
        lineCount++;
        hasContent = false;
      }
      continue;
    }

    if (!inQuotes) {
      if (ch === ',' || ch === '\t' || ch === ';' || ch === '|') {
        lineTotals[ch]++;
      }
    }
    if (ch !== ' ' && ch !== '\t') hasContent = true;
  }

  if (hasContent && lineCount < 30) {
    for (const d of CANDIDATE_DELIMITERS) {
      counts[d].push(lineTotals[d]);
    }
  }

  let bestDelim: DetectedDelimiter = ',';
  let bestScore = -1;

  for (const d of CANDIDATE_DELIMITERS) {
    const arr = counts[d];
    if (arr.length === 0) continue;
    const nonZeroLines = arr.filter((c) => c > 0);
    if (nonZeroLines.length === 0) continue;

    // Mode frequency for consistency reward
    const freq = new Map<number, number>();
    let modeCount = 0;
    let modeVal = 0;
    for (const c of nonZeroLines) {
      const next = (freq.get(c) ?? 0) + 1;
      freq.set(c, next);
      if (next > modeCount || (next === modeCount && c > modeVal)) {
        modeCount = next;
        modeVal = c;
      }
    }

    const total = nonZeroLines.reduce((sum, n) => sum + n, 0);
    const consistency = modeCount / arr.length;
    const score = modeVal * 10 * consistency + (nonZeroLines.length / arr.length) * 5 + Math.min(total, 50) * 0.01;
    if (score > bestScore) {
      bestScore = score;
      bestDelim = d;
    }
  }

  return bestDelim;
}

function estimateByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i++;
    } else bytes += 3;
  }
  return bytes;
}

function deduplicateHeaders(rawHeaders: readonly string[]): string[] {
  const used = new Set<string>();
  const out: string[] = [];
  for (let c = 0; c < rawHeaders.length; c++) {
    const trimmed = rawHeaders[c].trim();
    const base = trimmed.length > 0 ? trimmed : `col_${c + 1}`;
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${base}_${suffix}`;
      suffix++;
    }
    used.add(candidate);
    out.push(candidate);
  }
  return out;
}

export function parseCsv(
  source: string,
  options: ParseOptions,
): { ok: true; table: ParsedTable } | { ok: false; error: ParseErrorCode } {
  if (!source || source.trim().length === 0) {
    return { ok: false, error: 'empty' };
  }

  // Fast lower-bound check before exact UTF-8 byte count
  if (source.length > MAX_FILE_BYTES) {
    return { ok: false, error: 'limit-bytes' };
  }
  if (source.length * 3 > MAX_FILE_BYTES && estimateByteLength(source) > MAX_FILE_BYTES) {
    return { ok: false, error: 'limit-bytes' };
  }

  const input = source.startsWith('\uFEFF') ? source.slice(1) : source;
  const delim: DetectedDelimiter =
    options.delimiter === 'auto' ? detectDelimiter(input) : options.delimiter;

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldStartedQuoted = false;
  let maxCols = 0;

  const pushField = () => {
    const val = options.trimCells ? field.trim() : field;
    row.push(val);
    field = '';
    fieldStartedQuoted = false;
  };

  const pushRow = (): ParseErrorCode | null => {
    const isRowEmpty = row.length === 1 && row[0].length === 0;
    if (options.skipEmptyRows && isRowEmpty) {
      row = [];
      return null;
    }
    if (row.length > MAX_COLUMNS) {
      return 'limit-columns';
    }
    if (row.length > maxCols) maxCols = row.length;
    rows.push(row);
    row = [];
    if (rows.length > MAX_ROWS + (options.hasHeader ? 1 : 0)) {
      return 'limit-rows';
    }
    return null;
  };

  const len = input.length;
  for (let i = 0; i < len; i++) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else if (ch === '\r') {
        field += '\n';
        if (input[i + 1] === '\n') i++;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
      fieldStartedQuoted = true;
      continue;
    }

    if (ch === delim) {
      pushField();
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      pushField();
      const err = pushRow();
      if (err) return { ok: false, error: err };
      continue;
    }

    field += ch;
  }

  if (inQuotes) {
    return { ok: false, error: 'unclosed-quote' };
  }

  if (field.length > 0 || row.length > 0 || fieldStartedQuoted) {
    pushField();
    const err = pushRow();
    if (err) return { ok: false, error: err };
  }

  if (rows.length === 0 || maxCols === 0) {
    return { ok: false, error: 'no-columns' };
  }

  let headers: string[];
  let dataRows: string[][];

  if (options.hasHeader) {
    const first = rows[0];
    const padded = Array.from({ length: maxCols }, (_, i) => first[i] ?? '');
    headers = deduplicateHeaders(padded);
    dataRows = rows.slice(1);
  } else {
    headers = Array.from({ length: maxCols }, (_, i) => `col_${i + 1}`);
    dataRows = rows;
  }

  let raggedRows = 0;
  for (let r = 0; r < dataRows.length; r++) {
    const current = dataRows[r];
    if (current.length !== maxCols) {
      raggedRows++;
      const normalized = new Array<string>(maxCols);
      for (let c = 0; c < maxCols; c++) {
        normalized[c] = current[c] ?? '';
      }
      dataRows[r] = normalized;
    }
  }

  return {
    ok: true,
    table: {
      delimiter: delim,
      headers,
      rows: dataRows,
      rawRowCount: dataRows.length,
      raggedRows,
    },
  };
}

export function buildInitialColumns(headers: readonly string[]): ColumnConfig[] {
  return headers.map((name, index) => ({
    sourceIndex: index,
    sourceName: name,
    outputName: name,
    visible: true,
  }));
}

export function parseNumericValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !CLEAN_NUMBER_RE.test(trimmed)) return null;
  const num = Number(trimmed.replaceAll(',', ''));
  return Number.isFinite(num) ? num : null;
}

export function parseIsoDateValue(raw: string): number | null {
  const trimmed = raw.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return null;
  }

  const normalized = match[4]
    ? `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6] ?? '00'}${match[7] ? '.' + match[7].padEnd(3, '0').slice(0, 3) : ''}${match[8] ?? 'Z'}`
    : `${match[1]}-${match[2]}-${match[3]}T00:00:00Z`;

  const ts = Date.parse(normalized);
  return Number.isFinite(ts) ? ts : null;
}

export function detectColumnType(values: readonly string[]): ColumnType {
  let nonEmpty = 0;
  let numCount = 0;
  let dateCount = 0;

  for (let i = 0; i < values.length; i++) {
    const trimmed = values[i].trim();
    if (!trimmed) continue;
    nonEmpty++;
    if (parseNumericValue(trimmed) !== null) {
      numCount++;
    } else if (parseIsoDateValue(trimmed) !== null) {
      dateCount++;
    }
  }

  if (nonEmpty === 0) return 'text';
  if (numCount / nonEmpty >= 0.8) return 'number';
  if (dateCount / nonEmpty >= 0.8) return 'date';
  return 'text';
}

export function profileColumns(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): ColumnProfile[] {
  const totalCount = rows.length;
  return headers.map((name, colIdx) => {
    let nonEmptyCount = 0;
    const distinct = new Set<string>();
    let numCount = 0;
    let dateCount = 0;

    let minNum = Infinity;
    let maxNum = -Infinity;
    let minNumRaw = '';
    let maxNumRaw = '';

    let minDate = Infinity;
    let maxDate = -Infinity;
    let minDateRaw = '';
    let maxDateRaw = '';

    let minText = '';
    let maxText = '';
    let hasText = false;

    for (let r = 0; r < totalCount; r++) {
      const raw = rows[r][colIdx] ?? '';
      const trimmed = raw.trim();
      if (!trimmed) continue;

      nonEmptyCount++;
      distinct.add(trimmed);

      const n = parseNumericValue(trimmed);
      if (n !== null) {
        numCount++;
        if (n < minNum) {
          minNum = n;
          minNumRaw = trimmed;
        }
        if (n > maxNum) {
          maxNum = n;
          maxNumRaw = trimmed;
        }
      } else {
        const d = parseIsoDateValue(trimmed);
        if (d !== null) {
          dateCount++;
          if (d < minDate) {
            minDate = d;
            minDateRaw = trimmed;
          }
          if (d > maxDate) {
            maxDate = d;
            maxDateRaw = trimmed;
          }
        }
      }

      if (!hasText) {
        minText = trimmed;
        maxText = trimmed;
        hasText = true;
      } else {
        if (trimmed.localeCompare(minText) < 0) minText = trimmed;
        if (trimmed.localeCompare(maxText) > 0) maxText = trimmed;
      }
    }

    let detectedType: ColumnType = 'text';
    let minValue = hasText ? minText : '';
    let maxValue = hasText ? maxText : '';

    if (nonEmptyCount > 0 && numCount / nonEmptyCount >= 0.8) {
      detectedType = 'number';
      minValue = minNumRaw;
      maxValue = maxNumRaw;
    } else if (nonEmptyCount > 0 && dateCount / nonEmptyCount >= 0.8) {
      detectedType = 'date';
      minValue = minDateRaw;
      maxValue = maxDateRaw;
    }

    return {
      sourceIndex: colIdx,
      name,
      totalCount,
      nonEmptyCount,
      blankCount: totalCount - nonEmptyCount,
      distinctCount: distinct.size,
      uniqueRatio: nonEmptyCount > 0 ? distinct.size / nonEmptyCount : 0,
      detectedType,
      minValue,
      maxValue,
    };
  });
}

export function validateRegexPattern(pattern: string, caseSensitive: boolean): RegExp | null {
  if (!pattern || pattern.length > MAX_REGEX_LENGTH) return null;
  try {
    return new RegExp(pattern, caseSensitive ? '' : 'i');
  } catch {
    return null;
  }
}

interface CompiledRule {
  rule: FilterRule;
  regex: RegExp | null;
  targetNum: number | null;
  targetFolded: string;
}

function compileRules(
  filters: readonly FilterRule[],
  columnCount: number,
): { compiled: CompiledRule[]; invalidRegexRuleIds: string[] } {
  const compiled: CompiledRule[] = [];
  const invalidRegexRuleIds: string[] = [];

  for (const rule of filters) {
    if (rule.columnIndex < 0 || rule.columnIndex >= columnCount) continue;
    if (rule.operator === 'regex') {
      if (!rule.value) continue;
      const re = validateRegexPattern(rule.value, rule.caseSensitive);
      if (!re) {
        invalidRegexRuleIds.push(rule.id);
        continue;
      }
      compiled.push({
        rule,
        regex: re,
        targetNum: null,
        targetFolded: rule.value,
      });
      continue;
    }

    const isNumericOp =
      rule.operator === 'gt' ||
      rule.operator === 'gte' ||
      rule.operator === 'lt' ||
      rule.operator === 'lte';

    compiled.push({
      rule,
      regex: null,
      targetNum: isNumericOp ? parseNumericValue(rule.value) : null,
      targetFolded: rule.caseSensitive ? rule.value : rule.value.toLowerCase(),
    });
  }

  return { compiled, invalidRegexRuleIds };
}

function matchesCompiledRule(row: readonly string[], item: CompiledRule): boolean {
  const { rule, regex, targetNum, targetFolded } = item;
  const raw = row[rule.columnIndex] ?? '';
  const trimmed = raw.trim();

  switch (rule.operator) {
    case 'isEmpty':
      return trimmed.length === 0;
    case 'notEmpty':
      return trimmed.length > 0;
    case 'contains': {
      const hay = rule.caseSensitive ? raw : raw.toLowerCase();
      return hay.includes(targetFolded);
    }
    case 'notContains': {
      const hay = rule.caseSensitive ? raw : raw.toLowerCase();
      return !hay.includes(targetFolded);
    }
    case 'equals': {
      const hay = rule.caseSensitive ? trimmed : trimmed.toLowerCase();
      const target = rule.caseSensitive ? rule.value.trim() : rule.value.trim().toLowerCase();
      return hay === target;
    }
    case 'notEquals': {
      const hay = rule.caseSensitive ? trimmed : trimmed.toLowerCase();
      const target = rule.caseSensitive ? rule.value.trim() : rule.value.trim().toLowerCase();
      return hay !== target;
    }
    case 'startsWith': {
      const hay = rule.caseSensitive ? raw : raw.toLowerCase();
      return hay.startsWith(targetFolded);
    }
    case 'endsWith': {
      const hay = rule.caseSensitive ? raw : raw.toLowerCase();
      return hay.endsWith(targetFolded);
    }
    case 'gt': {
      if (targetNum === null) return false;
      const n = parseNumericValue(trimmed);
      return n !== null && n > targetNum;
    }
    case 'gte': {
      if (targetNum === null) return false;
      const n = parseNumericValue(trimmed);
      return n !== null && n >= targetNum;
    }
    case 'lt': {
      if (targetNum === null) return false;
      const n = parseNumericValue(trimmed);
      return n !== null && n < targetNum;
    }
    case 'lte': {
      if (targetNum === null) return false;
      const n = parseNumericValue(trimmed);
      return n !== null && n <= targetNum;
    }
    case 'regex':
      return regex !== null && regex.test(raw);
  }
}

function buildCompositeKey(
  row: readonly string[],
  keyColumns: readonly number[],
  caseInsensitive: boolean,
): string {
  let key = '';
  for (let i = 0; i < keyColumns.length; i++) {
    const raw = row[keyColumns[i]] ?? '';
    const part = caseInsensitive ? raw.trim().toLowerCase() : raw.trim();
    key += `${part.length}:${part}${COMPOSITE_KEY_SEP}`;
  }
  return key;
}

function compareCells(
  rawA: string,
  rawB: string,
  effectiveType: ColumnType,
  dir: SortDir,
): number {
  const aTrim = rawA.trim();
  const bTrim = rawB.trim();
  const aEmpty = aTrim.length === 0;
  const bEmpty = bTrim.length === 0;

  // Keep empty cells at the bottom regardless of asc/desc direction
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  const sign = dir === 'asc' ? 1 : -1;

  if (effectiveType === 'number') {
    const aNum = parseNumericValue(aTrim);
    const bNum = parseNumericValue(bTrim);
    if (aNum !== null && bNum !== null) {
      return aNum === bNum ? 0 : (aNum < bNum ? -1 : 1) * sign;
    }
    if (aNum !== null) return -1;
    if (bNum !== null) return 1;
  } else if (effectiveType === 'date') {
    const aDate = parseIsoDateValue(aTrim);
    const bDate = parseIsoDateValue(bTrim);
    if (aDate !== null && bDate !== null) {
      return aDate === bDate ? 0 : (aDate < bDate ? -1 : 1) * sign;
    }
    if (aDate !== null) return -1;
    if (bDate !== null) return 1;
  }

  return aTrim.localeCompare(bTrim, undefined, { numeric: false, sensitivity: 'base' }) * sign;
}

export function runPipeline(table: ParsedTable, options: PipelineOptions): PipelineResult {
  const rawRows = table.rows.length;
  const colCount = table.headers.length;
  const profiles = profileColumns(table.headers, table.rows);

  // 1. Filter using row indices
  const { compiled, invalidRegexRuleIds } = compileRules(options.filters, colCount);
  const filteredIndices: number[] = [];

  if (compiled.length === 0) {
    for (let i = 0; i < rawRows; i++) filteredIndices.push(i);
  } else if (options.filterCombinator === 'AND') {
    for (let i = 0; i < rawRows; i++) {
      const row = table.rows[i];
      let keep = true;
      for (let j = 0; j < compiled.length; j++) {
        if (!matchesCompiledRule(row, compiled[j])) {
          keep = false;
          break;
        }
      }
      if (keep) filteredIndices.push(i);
    }
  } else {
    for (let i = 0; i < rawRows; i++) {
      const row = table.rows[i];
      let keep = false;
      for (let j = 0; j < compiled.length; j++) {
        if (matchesCompiledRule(row, compiled[j])) {
          keep = true;
          break;
        }
      }
      if (keep) filteredIndices.push(i);
    }
  }

  const afterFilterRows = filteredIndices.length;

  // 2. Deduplicate
  let dedupedIndices: number[];
  const activeKeyColumns = options.dedupe.allColumns
    ? Array.from({ length: colCount }, (_, i) => i)
    : options.dedupe.keyColumns.filter((idx) => idx >= 0 && idx < colCount);

  if (options.dedupe.enabled && activeKeyColumns.length > 0) {
    const seen = new Set<string>();
    if (options.dedupe.keep === 'first') {
      dedupedIndices = [];
      for (let i = 0; i < filteredIndices.length; i++) {
        const rowIdx = filteredIndices[i];
        const key = buildCompositeKey(
          table.rows[rowIdx],
          activeKeyColumns,
          options.dedupe.caseInsensitive,
        );
        if (!seen.has(key)) {
          seen.add(key);
          dedupedIndices.push(rowIdx);
        }
      }
    } else {
      const keptReversed: number[] = [];
      for (let i = filteredIndices.length - 1; i >= 0; i--) {
        const rowIdx = filteredIndices[i];
        const key = buildCompositeKey(
          table.rows[rowIdx],
          activeKeyColumns,
          options.dedupe.caseInsensitive,
        );
        if (!seen.has(key)) {
          seen.add(key);
          keptReversed.push(rowIdx);
        }
      }
      keptReversed.reverse();
      dedupedIndices = keptReversed;
    }
  } else {
    dedupedIndices = filteredIndices.slice();
  }

  const afterDedupeRows = dedupedIndices.length;

  // 3. Multi-key smart sort
  const sortKeys: { columnIndex: number; effectiveType: ColumnType; dir: SortDir }[] = [];
  const pushSort = (sk: SortKey | null) => {
    if (!sk || sk.columnIndex < 0 || sk.columnIndex >= colCount) return;
    const effectiveType: ColumnType =
      sk.type === 'auto' ? (profiles[sk.columnIndex]?.detectedType ?? 'text') : sk.type;
    sortKeys.push({ columnIndex: sk.columnIndex, effectiveType, dir: sk.dir });
  };
  pushSort(options.primarySort);
  pushSort(options.secondarySort);

  if (sortKeys.length > 0) {
    dedupedIndices.sort((idxA, idxB) => {
      const rowA = table.rows[idxA];
      const rowB = table.rows[idxB];
      for (let k = 0; k < sortKeys.length; k++) {
        const sk = sortKeys[k];
        const cmp = compareCells(
          rowA[sk.columnIndex] ?? '',
          rowB[sk.columnIndex] ?? '',
          sk.effectiveType,
          sk.dir,
        );
        if (cmp !== 0) return cmp;
      }
      return idxA - idxB;
    });
  }

  // 4. Column projection (visibility, order, rename)
  const visibleColumns = options.columns.filter(
    (c) => c.visible && c.sourceIndex >= 0 && c.sourceIndex < colCount,
  );
  const outputHeaders = visibleColumns.map((c) => {
    const trimmed = c.outputName.trim();
    return trimmed.length > 0 ? trimmed : c.sourceName;
  });
  const projIndices = visibleColumns.map((c) => c.sourceIndex);

  const outputRows: string[][] =
    visibleColumns.length === 0
      ? []
      : dedupedIndices.map((rowIdx) => {
          const srcRow = table.rows[rowIdx];
          return projIndices.map((cIdx) => srcRow[cIdx] ?? '');
        });

  return {
    outputHeaders,
    outputRows,
    rawRows,
    afterFilterRows,
    afterDedupeRows,
    exportedRows: outputRows.length,
    droppedByFilter: rawRows - afterFilterRows,
    droppedByDedupe: afterFilterRows - afterDedupeRows,
    invalidRegexRuleIds,
    profiles,
  };
}

export function neutralizeFormulaCell(cell: string): string {
  if (!cell) return cell;
  if (SIMPLE_NUMERIC_LITERAL_RE.test(cell)) return cell;
  if (FORMULA_PREFIX_RE.test(cell)) {
    return `'${cell}`;
  }
  return cell;
}

export function formatDelimitedCell(
  cell: string,
  delimiter: DetectedDelimiter,
  formulaSafe: boolean,
): string {
  const safe = formulaSafe ? neutralizeFormulaCell(cell) : cell;
  if (
    safe.includes(delimiter) ||
    safe.includes('"') ||
    safe.includes('\n') ||
    safe.includes('\r')
  ) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function exportTable(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
  format: ExportFormat,
  options: { formulaSafe: boolean; csvDelimiter?: DetectedDelimiter } = { formulaSafe: true },
): ExportResult {
  if (format === 'json') {
    const uniqueKeys = deduplicateHeaders(headers);
    const items = rows.map((row) => {
      const obj: Record<string, string> = {};
      for (let c = 0; c < uniqueKeys.length; c++) {
        obj[uniqueKeys[c]] = row[c] ?? '';
      }
      return obj;
    });
    return {
      content: JSON.stringify(items, null, 2),
      mimeType: 'application/json',
      extension: 'json',
    };
  }

  const delimiter: DetectedDelimiter =
    format === 'tsv' ? '\t' : (options.csvDelimiter ?? ',');
  const lines: string[] = [];
  if (headers.length > 0) {
    lines.push(headers.map((h) => formatDelimitedCell(h, delimiter, options.formulaSafe)).join(delimiter));
  }
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    lines.push(row.map((cell) => formatDelimitedCell(cell, delimiter, options.formulaSafe)).join(delimiter));
  }

  return {
    content: lines.join('\n'),
    mimeType: format === 'tsv' ? 'text/tab-separated-values' : 'text/csv',
    extension: format,
  };
}

export function getDelimiterNameKey(delim: DetectedDelimiter): string {
  switch (delim) {
    case ',':
      return 'delimComma';
    case ';':
      return 'delimSemicolon';
    case '\t':
      return 'delimTab';
    case '|':
      return 'delimPipe';
  }
}
