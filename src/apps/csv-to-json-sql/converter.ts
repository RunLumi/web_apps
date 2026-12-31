export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_ROWS = 50_000;
export const MAX_COLUMNS = 500;
export const MAX_CELLS = 500_000;
export const MAX_BATCH_SIZE = 1_000;
export const PREVIEW_ROW_LIMIT = 20;

export type DelimiterOption = 'auto' | ',' | ';' | '\t' | '|' | 'custom';
export type OutputFormat = 'json-objects' | 'json-arrays' | 'json-keyed' | 'sql';
export type JsonIndent = 0 | 2 | 4;
export type SqlDialect = 'postgresql' | 'mysql' | 'sqlite' | 'sqlserver';
export type InferredType = 'null' | 'integer' | 'float' | 'boolean' | 'string';
export type CellValue = string | number | boolean | null;

export type ConvertErrorCode =
  | 'empty'
  | 'limit-bytes'
  | 'limit-rows'
  | 'limit-columns'
  | 'limit-cells'
  | 'unclosed-quote'
  | 'invalid-delimiter'
  | 'no-columns'
  | 'missing-key-column'
  | 'invalid-batch-size'
  | 'invalid-table-name';

export type ParseOptions = {
  delimiter: DelimiterOption;
  customDelimiter?: string;
  hasHeader: boolean;
  trimCells: boolean;
  skipEmptyLines: boolean;
};

export type ConvertOptions = ParseOptions & {
  inferTypes: boolean;
  preserveLeadingZeros: boolean;
  outputFormat: OutputFormat;
  jsonIndent: JsonIndent;
  keyColumn: string;
  sqlDialect: SqlDialect;
  tableName: string;
  batchSize: number;
  includeCreateTable: boolean;
};

export type ColumnSchema = {
  name: string;
  sqlName: string;
  type: InferredType;
  nullable: boolean;
  sqlType: string;
};

export type ConvertStats = {
  rows: number;
  columns: number;
  outputLines: number;
  outputBytes: number;
  detectedDelimiter: string;
};

export type ConvertWarnings = {
  duplicateKeys: number;
  sanitizedColumns: boolean;
  raggedRows: number;
};

export type ConvertSuccess = {
  ok: true;
  output: string;
  extension: 'json' | 'sql';
  mimeType: string;
  headers: string[];
  previewRows: string[][];
  typedRows: CellValue[][];
  schema: ColumnSchema[];
  stats: ConvertStats;
  warnings: ConvertWarnings;
};

export type ConvertFailure = {
  ok: false;
  error: ConvertErrorCode;
};

export type ConvertResult = ConvertSuccess | ConvertFailure;

export type ParseSuccess = {
  ok: true;
  rows: string[][];
  delimiter: string;
};

export type ParseResult = ParseSuccess | ConvertFailure;

const CANDIDATE_DELIMITERS: readonly string[] = [',', ';', '\t', '|'];
const encoder = new TextEncoder();

const INT_STRICT_RE = /^[+-]?(?:0|[1-9]\d*)$/;
const INT_LOOSE_RE = /^[+-]?\d+$/;
const FLOAT_RE = /^[+-]?(?:\d+\.\d+|\d+[eE][+-]?\d+|\d+\.\d+[eE][+-]?\d+)$/;
const FLOAT_LEADING_ZERO_RE = /^[+-]?0\d+[.eE]/;
const INT32_MIN = -2_147_483_648;
const INT32_MAX = 2_147_483_647;
const ASCII_ONLY_RE = /^[\x00-\x7f]*$/;

export const SAMPLE_CSV = [
  'id,full_name,email,zip_code,age,balance,active,notes',
  '1,"Nguyen, Minh Anh",minhanh@example.com,01234,29,1450.75,true,"Prefers ""morning"" delivery"',
  '2,Tran Quoc Bao,bao@example.com,00501,34,0,false,',
  '3,"Le Thu Ha",ha@example.com,70000,41,8920.5,true,"Line 1',
  'Line 2 with note"',
  '4,Pham Gia Huy,huy@example.com,02138,23,320.25,true,null',
].join('\n');

function stripBom(input: string): string {
  return input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
}

/**
 * Splits up to `maxLines` logical CSV lines (respecting quoted fields) for delimiter detection.
 */
function sampleCsvLines(source: string, maxLines: number): string[] {
  const lines: string[] = [];
  let inQuotes = false;
  let lineStart = 0;

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '"') {
      if (inQuotes && source[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      const line = source.slice(lineStart, i);
      if (line.trim().length > 0) {
        lines.push(line);
        if (lines.length >= maxLines) return lines;
      }
      if (ch === '\r' && source[i + 1] === '\n') i++;
      lineStart = i + 1;
    }
  }

  if (lineStart < source.length) {
    const tail = source.slice(lineStart);
    if (tail.trim().length > 0) lines.push(tail);
  }
  return lines;
}

function countDelimiterOutsideQuotes(line: string, delimiter: string): number {
  let inQuotes = false;
  let count = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes && ch === delimiter) {
      count++;
    }
  }
  return count;
}

export function detectDelimiter(rawInput: string): string {
  const source = stripBom(rawInput);
  const lines = sampleCsvLines(source, 10);
  if (lines.length === 0) return ',';

  let bestDelimiter = ',';
  let bestScore = -1;

  for (const delim of CANDIDATE_DELIMITERS) {
    const counts = lines.map((line) => countDelimiterOutsideQuotes(line, delim));
    const nonZero = counts.filter((c) => c > 0);
    if (nonZero.length === 0) continue;

    const mean = counts.reduce((sum, c) => sum + c, 0) / counts.length;
    const variance = counts.reduce((sum, c) => sum + (c - mean) * (c - mean), 0) / counts.length;
    const consistency = nonZero.length / counts.length;
    const score = consistency * 100 + mean - Math.sqrt(variance) * 10;

    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
    }
  }

  return bestDelimiter;
}

function resolveDelimiter(
  source: string,
  option: DelimiterOption,
  customDelimiter?: string,
): { ok: true; delimiter: string } | ConvertFailure {
  if (option === 'auto') {
    return { ok: true, delimiter: detectDelimiter(source) };
  }
  if (option === 'custom') {
    const custom = customDelimiter ?? '';
    if (
      custom.length !== 1 ||
      custom === '"' ||
      custom === '\n' ||
      custom === '\r'
    ) {
      return { ok: false, error: 'invalid-delimiter' };
    }
    return { ok: true, delimiter: custom };
  }
  return { ok: true, delimiter: option };
}

/**
 * RFC 4180 CSV parser supporting quoted fields, escaped quotes (""),
 * embedded newlines, CRLF/LF/CR endings, custom delimiters, trimming, and empty-line skipping.
 */
export function parseCsv(rawInput: string, options: ParseOptions): ParseResult {
  const source = stripBom(rawInput);
  if (source.length === 0 || (options.skipEmptyLines && source.trim().length === 0)) {
    return { ok: false, error: 'empty' };
  }

  const byteLength = encoder.encode(source).length;
  if (byteLength > MAX_INPUT_BYTES) {
    return { ok: false, error: 'limit-bytes' };
  }

  const delimResult = resolveDelimiter(source, options.delimiter, options.customDelimiter);
  if (!delimResult.ok) return delimResult;
  const delimiter = delimResult.delimiter;

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldStarted = false;
  let afterClosingQuote = false;
  let totalCells = 0;

  const pushField = () => {
    const value = options.trimCells ? field.trim() : field;
    currentRow.push(value);
    totalCells++;
    field = '';
    fieldStarted = false;
    afterClosingQuote = false;
  };

  const pushRow = (): ConvertErrorCode | null => {
    const isEmpty =
      currentRow.length === 1 && currentRow[0] === '' && !options.hasHeader
        ? true
        : currentRow.every((cell) => cell.length === 0);

    if (!options.skipEmptyLines || !isEmpty) {
      if (currentRow.length > MAX_COLUMNS) {
        return 'limit-columns';
      }
      rows.push(currentRow);
      if (rows.length > MAX_ROWS) {
        return 'limit-rows';
      }
    }
    if (totalCells > MAX_CELLS) {
      return 'limit-cells';
    }
    currentRow = [];
    return null;
  };

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];

    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
          afterClosingQuote = true;
        }
      } else if (ch === '\r') {
        field += '\n';
        if (source[i + 1] === '\n') i++;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (!fieldStarted) {
        inQuotes = true;
        fieldStarted = true;
        field = '';
      } else if (options.trimCells && field.trim().length === 0) {
        inQuotes = true;
        field = '';
      } else {
        field += '"';
      }
      continue;
    }

    if (ch === delimiter) {
      pushField();
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      pushField();
      const err = pushRow();
      if (err) return { ok: false, error: err };
      if (ch === '\r' && source[i + 1] === '\n') i++;
      continue;
    }

    if (afterClosingQuote) {
      if (options.trimCells && (ch === ' ' || ch === '\t')) {
        continue;
      }
      field += ch;
      continue;
    }

    field += ch;
    if (!fieldStarted) {
      fieldStarted = true;
    }
  }

  if (inQuotes) {
    return { ok: false, error: 'unclosed-quote' };
  }

  // Push final field/row if there is remaining content or row was started with a delimiter
  if (fieldStarted || field.length > 0 || currentRow.length > 0) {
    pushField();
    const err = pushRow();
    if (err) return { ok: false, error: err };
  }

  if (rows.length === 0) {
    return { ok: false, error: 'empty' };
  }

  return { ok: true, rows, delimiter };
}

/**
 * Longest identifier each database accepts, and how it measures one character.
 * PostgreSQL silently cuts at 63 bytes; MySQL and SQL Server reject longer names.
 * SQL Server counts UTF-16 units. SQLite has no limit.
 */
const IDENTIFIER_LIMITS: Record<SqlDialect, { max: number; size: (char: string) => number }> = {
  postgresql: { max: 63, size: (char) => encoder.encode(char).length },
  mysql: { max: 64, size: () => 1 },
  sqlite: { max: Infinity, size: () => 1 },
  sqlserver: { max: 128, size: (char) => char.length },
};

/** Cuts a name to the dialect's limit, between characters, leaving `reserved` for a suffix. */
function limitIdentifier(name: string, dialect: SqlDialect, reserved = 0): string {
  const { max, size } = IDENTIFIER_LIMITS[dialect];
  let used = reserved;
  let end = 0;
  for (const char of name) {
    used += size(char);
    if (used > max) break;
    end += char.length;
  }
  return name.slice(0, end);
}

function makeUniqueName(
  base: string,
  used: Set<string>,
  fold: (name: string) => string = (name) => name,
  limit: (name: string, reserved: number) => string = (name) => name,
): string {
  let unique = limit(base, 0);
  for (let suffix = 2; used.has(fold(unique)); suffix++) {
    const tail = `_${suffix}`;
    unique = `${limit(base, tail.length)}${tail}`;
  }
  used.add(fold(unique));
  return unique;
}

export function sanitizeIdentifier(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^\p{L}\p{N}_]+/gu, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (cleaned.length === 0) return fallback;
  if (/^\d/.test(cleaned)) return `t_${cleaned}`;
  return cleaned;
}

function sanitizeColumnIdentifier(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^\p{L}\p{N}_]+/gu, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (cleaned.length === 0) return fallback;
  if (/^\d/.test(cleaned)) return `col_${cleaned}`;
  return cleaned;
}

/** Significant digits and power of ten of a decimal literal, ignoring sign and padding zeros. */
function decimalKey(text: string): string {
  const [mantissa, exponent = '0'] = text.replace(/^[+-]/, '').toLowerCase().split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const digits = (whole + fraction).replace(/^0+/, '');
  // A loop, not /0+$/: that regex is quadratic on a long run of zeros inside a number.
  let end = digits.length;
  while (end > 0 && digits[end - 1] === '0') end--;
  const significant = digits.slice(0, end);
  if (significant === '') return '0';
  const power = Number(exponent) - fraction.length + digits.length - significant.length;
  return `${significant}e${power}`;
}

function inferCellValue(
  raw: string,
  inferTypes: boolean,
  preserveLeadingZeros: boolean,
): CellValue {
  if (!inferTypes) return raw;

  const trimmed = raw.trim();
  if (trimmed === '' || trimmed.toLowerCase() === 'null') {
    return null;
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'true') return true;
  if (lower === 'false') return false;

  const intRe = preserveLeadingZeros ? INT_STRICT_RE : INT_LOOSE_RE;
  if (intRe.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isSafeInteger(num)) {
      return Object.is(num, -0) ? 0 : num;
    }
    return raw;
  }

  if (FLOAT_RE.test(trimmed)) {
    if (preserveLeadingZeros && FLOAT_LEADING_ZERO_RE.test(trimmed)) {
      return raw;
    }
    const num = Number(trimmed);
    // Keep the text when a double cannot hold the written value (extra digits, underflow).
    // The 17-digit form is accepted too: exporters write 0.1 as 0.10000000000000001.
    const key = decimalKey(trimmed);
    if (
      Number.isFinite(num) &&
      (key === decimalKey(String(num)) || key === decimalKey(num.toPrecision(17)))
    ) {
      return Object.is(num, -0) ? 0 : num;
    }
  }

  return raw;
}

function valueTypeOf(value: CellValue): InferredType {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') {
    return Number.isInteger(value) ? 'integer' : 'float';
  }
  return 'string';
}

function mergeTypes(a: InferredType, b: InferredType): InferredType {
  if (a === 'null') return b;
  if (b === 'null') return a;
  if (a === b) return a;
  if ((a === 'integer' && b === 'float') || (a === 'float' && b === 'integer')) {
    return 'float';
  }
  return 'string';
}

function mapSqlType(
  dialect: SqlDialect,
  type: InferredType,
  maxStringLength: number,
  fitsInt32: boolean,
): string {
  switch (dialect) {
    case 'postgresql':
      if (type === 'integer') return fitsInt32 ? 'INTEGER' : 'BIGINT';
      if (type === 'float') return 'DOUBLE PRECISION';
      if (type === 'boolean') return 'BOOLEAN';
      return 'TEXT';
    case 'mysql':
      if (type === 'integer') return fitsInt32 ? 'INT' : 'BIGINT';
      if (type === 'float') return 'DOUBLE';
      if (type === 'boolean') return 'BOOLEAN';
      return maxStringLength > 255 ? 'TEXT' : 'VARCHAR(255)';
    case 'sqlite':
      if (type === 'integer') return 'INTEGER';
      if (type === 'float') return 'REAL';
      if (type === 'boolean') return 'INTEGER';
      return 'TEXT';
    case 'sqlserver':
      if (type === 'integer') return fitsInt32 ? 'INT' : 'BIGINT';
      if (type === 'float') return 'FLOAT';
      if (type === 'boolean') return 'BIT';
      return maxStringLength > 255 ? 'NVARCHAR(MAX)' : 'NVARCHAR(255)';
    default:
      return 'TEXT';
  }
}

export function quoteIdentifier(ident: string, dialect: SqlDialect): string {
  switch (dialect) {
    case 'mysql':
      return `\`${ident.replaceAll('`', '``')}\``;
    case 'sqlserver':
      return `[${ident.replaceAll(']', ']]')}]`;
    case 'postgresql':
    case 'sqlite':
    default:
      return `"${ident.replaceAll('"', '""')}"`;
  }
}

export function formatSqlLiteral(value: CellValue, dialect: SqlDialect): string {
  if (value === null) return 'NULL';

  if (typeof value === 'boolean') {
    if (dialect === 'sqlite' || dialect === 'sqlserver') {
      return value ? '1' : '0';
    }
    return value ? 'TRUE' : 'FALSE';
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }

  if (dialect === 'mysql') {
    const escaped = value
      .replaceAll('\\', '\\\\')
      .replaceAll("'", "\\'")
      .replaceAll('\r', '\\r')
      .replaceAll('\n', '\\n')
      .replaceAll('\0', '\\0');
    return `'${escaped}'`;
  }

  const escaped = value.replaceAll("'", "''");
  if (dialect === 'sqlserver' && !ASCII_ONLY_RE.test(value)) {
    return `N'${escaped}'`;
  }
  return `'${escaped}'`;
}

function buildSqlOutput(
  schema: ColumnSchema[],
  typedRows: CellValue[][],
  tableName: string,
  dialect: SqlDialect,
  batchSize: number,
  includeCreateTable: boolean,
): string {
  const quotedTable = quoteIdentifier(tableName, dialect);
  const quotedCols = schema.map((col) => quoteIdentifier(col.sqlName, dialect));
  const blocks: string[] = [];

  if (includeCreateTable) {
    const colDefs = schema.map((col) => {
      const nullClause = col.nullable ? '' : ' NOT NULL';
      return `  ${quoteIdentifier(col.sqlName, dialect)} ${col.sqlType}${nullClause}`;
    });
    blocks.push(`CREATE TABLE ${quotedTable} (\n${colDefs.join(',\n')}\n);`);
  }

  if (typedRows.length > 0) {
    const colList = quotedCols.join(', ');
    if (batchSize === 1) {
      const stmts = typedRows.map((row) => {
        const values = row.map((v) => formatSqlLiteral(v, dialect)).join(', ');
        return `INSERT INTO ${quotedTable} (${colList}) VALUES (${values});`;
      });
      blocks.push(stmts.join('\n'));
    } else {
      const batches: string[] = [];
      for (let i = 0; i < typedRows.length; i += batchSize) {
        const slice = typedRows.slice(i, i + batchSize);
        const valueLines = slice.map(
          (row) => `  (${row.map((v) => formatSqlLiteral(v, dialect)).join(', ')})`,
        );
        batches.push(`INSERT INTO ${quotedTable} (${colList}) VALUES\n${valueLines.join(',\n')};`);
      }
      blocks.push(batches.join('\n\n'));
    }
  }

  return blocks.join('\n\n');
}

function buildJsonObjects(
  headers: string[],
  typedRows: CellValue[][],
  indent: JsonIndent,
): string {
  const objects = typedRows.map((row) => {
    const obj: Record<string, CellValue> = Object.create(null);
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c];
    }
    return obj;
  });
  return JSON.stringify(objects, null, indent === 0 ? undefined : indent);
}

function buildJsonArrays(
  headers: string[],
  typedRows: CellValue[][],
  hasHeader: boolean,
  indent: JsonIndent,
): string {
  const matrix: CellValue[][] = hasHeader ? [headers, ...typedRows] : typedRows;
  return JSON.stringify(matrix, null, indent === 0 ? undefined : indent);
}

function buildJsonKeyed(
  headers: string[],
  typedRows: CellValue[][],
  keyColumn: string,
  indent: JsonIndent,
): { ok: true; output: string; duplicateKeys: number } | ConvertFailure {
  const resolvedKey = keyColumn || headers[0];
  const keyIndex = headers.indexOf(resolvedKey);
  if (keyIndex === -1) {
    return { ok: false, error: 'missing-key-column' };
  }

  const keyed: Record<string, Record<string, CellValue>> = Object.create(null);
  let duplicateKeys = 0;

  for (const row of typedRows) {
    const rawKey = row[keyIndex];
    const key = rawKey === null ? '' : String(rawKey);
    if (Object.prototype.hasOwnProperty.call(keyed, key)) {
      duplicateKeys++;
    }
    const obj: Record<string, CellValue> = Object.create(null);
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c];
    }
    keyed[key] = obj;
  }

  return {
    ok: true,
    output: JSON.stringify(keyed, null, indent === 0 ? undefined : indent),
    duplicateKeys,
  };
}

export function convertCsv(rawInput: string, options: ConvertOptions): ConvertResult {
  const parsed = parseCsv(rawInput, options);
  if (!parsed.ok) return parsed;

  const { rows, delimiter } = parsed;
  let colCount = 0;
  for (const row of rows) {
    if (row.length > colCount) colCount = row.length;
  }
  if (colCount === 0) {
    return { ok: false, error: 'no-columns' };
  }
  if (colCount > MAX_COLUMNS) {
    return { ok: false, error: 'limit-columns' };
  }

  const rawHeaderRow = options.hasHeader ? rows[0] : [];
  const dataRows = options.hasHeader ? rows.slice(1) : rows;
  const usedHeaders = new Set<string>();
  const headers: string[] = [];

  for (let c = 0; c < colCount; c++) {
    const candidate = options.hasHeader ? (rawHeaderRow[c] ?? '').trim() : '';
    const base = candidate.length > 0 ? candidate : `col_${c + 1}`;
    headers.push(makeUniqueName(base, usedHeaders));
  }

  let raggedRows = 0;
  const normalizedRawRows: string[][] = dataRows.map((row) => {
    if (row.length !== colCount) raggedRows++;
    const padded = new Array<string>(colCount);
    for (let c = 0; c < colCount; c++) {
      padded[c] = c < row.length ? row[c] : '';
    }
    return padded;
  });

  if (options.hasHeader && rawHeaderRow.length !== colCount) {
    raggedRows++;
  }

  const typedRows: CellValue[][] = normalizedRawRows.map((row) =>
    row.map((cell) => inferCellValue(cell, options.inferTypes, options.preserveLeadingZeros)),
  );

  // Build column schema with inferred SQL types
  const usedSqlNames = new Set<string>();
  // MySQL, SQLite and SQL Server (default collation) treat "ID" and "id" as one column.
  const foldSqlName =
    options.sqlDialect === 'postgresql' ? undefined : (name: string) => name.toLowerCase();
  let sanitizedColumns = false;
  const schema: ColumnSchema[] = headers.map((name, colIdx) => {
    let colType: InferredType = 'null';
    let nullable = false;
    let maxStringLength = 0;
    let fitsInt32 = true;

    for (let r = 0; r < typedRows.length; r++) {
      const value = typedRows[r][colIdx];
      if (value === null) {
        nullable = true;
      } else {
        colType = mergeTypes(colType, valueTypeOf(value));
        if (typeof value === 'string') {
          if (value.length > maxStringLength) maxStringLength = value.length;
        } else if (typeof value === 'number' && Number.isInteger(value)) {
          if (value < INT32_MIN || value > INT32_MAX) fitsInt32 = false;
        }
      }
    }

    const effectiveType: InferredType = colType === 'null' ? 'string' : colType;
    // A mixed column is written as its source text, so size it from that text.
    if (effectiveType === 'string') {
      for (let r = 0; r < typedRows.length; r++) {
        if (typedRows[r][colIdx] === null) continue;
        maxStringLength = Math.max(maxStringLength, normalizedRawRows[r][colIdx].length);
      }
    }
    const cleaned = sanitizeColumnIdentifier(name, `col_${colIdx + 1}`);
    const sqlName = makeUniqueName(cleaned, usedSqlNames, foldSqlName, (text, reserved) =>
      limitIdentifier(text, options.sqlDialect, reserved),
    );
    if (sqlName !== name) sanitizedColumns = true;

    return {
      name,
      sqlName,
      type: effectiveType,
      nullable: typedRows.length === 0 ? true : nullable,
      sqlType: mapSqlType(options.sqlDialect, effectiveType, maxStringLength, fitsInt32),
    };
  });

  let output = '';
  let extension: 'json' | 'sql' = 'json';
  let mimeType = 'application/json';
  let duplicateKeys = 0;

  if (options.outputFormat === 'json-objects') {
    output = buildJsonObjects(headers, typedRows, options.jsonIndent);
  } else if (options.outputFormat === 'json-arrays') {
    output = buildJsonArrays(headers, typedRows, options.hasHeader, options.jsonIndent);
  } else if (options.outputFormat === 'json-keyed') {
    const keyed = buildJsonKeyed(headers, typedRows, options.keyColumn, options.jsonIndent);
    if (!keyed.ok) return keyed;
    output = keyed.output;
    duplicateKeys = keyed.duplicateKeys;
  } else {
    if (!Number.isInteger(options.batchSize) || options.batchSize < 1 || options.batchSize > MAX_BATCH_SIZE) {
      return { ok: false, error: 'invalid-batch-size' };
    }
    const rawTable = options.tableName.trim();
    const safeTable = sanitizeIdentifier(rawTable, '');
    if (rawTable.length === 0 || safeTable.length === 0) {
      return { ok: false, error: 'invalid-table-name' };
    }
    // In a text column, write the source text: the inferred value would turn 1.10 into 1.1.
    const sqlRows = typedRows.map((row, r) =>
      row.map((value, c) =>
        value !== null && schema[c].type === 'string' ? normalizedRawRows[r][c] : value,
      ),
    );
    output = buildSqlOutput(
      schema,
      sqlRows,
      limitIdentifier(safeTable, options.sqlDialect),
      options.sqlDialect,
      options.batchSize,
      options.includeCreateTable,
    );
    extension = 'sql';
    mimeType = 'application/sql';
  }

  return {
    ok: true,
    output,
    extension,
    mimeType,
    headers,
    previewRows: normalizedRawRows.slice(0, PREVIEW_ROW_LIMIT),
    typedRows,
    schema,
    stats: {
      rows: normalizedRawRows.length,
      columns: colCount,
      outputLines: output.length > 0 ? output.split('\n').length : 0,
      outputBytes: encoder.encode(output).length,
      detectedDelimiter: delimiter,
    },
    warnings: {
      duplicateKeys,
      sanitizedColumns,
      raggedRows,
    },
  };
}
