/**
 * Pure TypeScript SQLite 3 binary file format parser, safe read-only SQL explorer,
 * exporter, and spec-compliant binary sample database builder.
 *
 * Zero React, DOM, fetch, storage, or WASM dependencies.
 * Follows the official SQLite 3 database file format specification:
 * https://www.sqlite.org/fileformat2.html
 */

export const SQLITE_MAGIC = 'SQLite format 3\0';
export const MAX_DB_BYTES = 64 * 1024 * 1024; // 64 MiB safety cap
export const MAX_TABLE_ROWS = 50_000;
export const MAX_OVERFLOW_PAGES = 10_000;
export const SAMPLE_DB_NAME = 'lumi-workspace-sample.sqlite';

export type TextEncodingName = 'UTF-8' | 'UTF-16le' | 'UTF-16be';

export type SqliteValue = null | number | string | Uint8Array;

export type SqliteHeader = {
  pageSize: number;
  writeVersion: number;
  readVersion: number;
  reservedSpace: number;
  maxPayloadFraction: number;
  minPayloadFraction: number;
  leafPayloadFraction: number;
  fileChangeCounter: number;
  databaseSizePages: number;
  firstFreelistTrunkPage: number;
  freelistPageCount: number;
  schemaCookie: number;
  schemaFormat: number;
  defaultCacheSize: number;
  largestRootBtreePage: number;
  encodingCode: number;
  encoding: TextEncodingName;
  userVersion: number;
  incrementalVacuumMode: number;
  applicationId: number;
  applicationIdHex: string;
  versionValidFor: number;
  sqliteVersionNumber: number;
  sqliteVersion: string;
  fileSizeBytes: number;
  journalMode: 'rollback' | 'wal' | 'unknown';
};

export type ForeignKeyRef = {
  table: string;
  column: string;
};

export type SqliteColumn = {
  name: string;
  declaredType: string;
  notNull: boolean;
  primaryKey: boolean;
  autoIncrement: boolean;
  isRowidAlias: boolean;
  defaultValue: string | null;
  foreignKey: ForeignKeyRef | null;
};

export type SchemaObjectType = 'table' | 'view' | 'index' | 'trigger';

export type SqliteSchemaObject = {
  type: SchemaObjectType;
  name: string;
  tableName: string;
  rootPage: number;
  sql: string;
  isInternal: boolean;
  withoutRowid: boolean;
  strict: boolean;
  columns: SqliteColumn[];
};

export type SqliteTableData = {
  name: string;
  columns: SqliteColumn[];
  rows: SqliteValue[][];
  rowids: (number | string | null)[];
  truncated: boolean;
  overflowPagesRead: number;
  pagesVisited: number;
};

export type SqliteParseErrorCode =
  | 'empty-file'
  | 'file-too-large'
  | 'too-short'
  | 'invalid-magic'
  | 'invalid-page-size'
  | 'invalid-encoding'
  | 'corrupt-schema'
  | 'corrupt-page';

export type SqliteDatabase = {
  fileName: string;
  header: SqliteHeader;
  schema: SqliteSchemaObject[];
  tables: SqliteSchemaObject[];
  views: SqliteSchemaObject[];
  indexes: SqliteSchemaObject[];
  triggers: SqliteSchemaObject[];
  tableData: Record<string, SqliteTableData>;
  warnings: string[];
};

export type ParseResult =
  | { ok: true; database: SqliteDatabase }
  | { ok: false; code: SqliteParseErrorCode; detail?: string };

export type SqlQueryErrorCode =
  | 'empty'
  | 'unsupported-statement'
  | 'syntax-error'
  | 'table-not-found'
  | 'column-not-found'
  | 'limit-error';

export type SqlQueryResult =
  | {
      ok: true;
      columns: string[];
      rows: SqliteValue[][];
      rowCount: number;
      tableName: string;
      elapsedMs: number;
    }
  | {
      ok: false;
      code: SqlQueryErrorCode;
      detail?: string;
    };

export type ColumnStat = {
  name: string;
  declaredType: string;
  totalRows: number;
  nullCount: number;
  nonNullFraction: number;
  nullFraction: number;
  distinctCount: number;
  numericCount: number;
  blobCount: number;
  min: number | null;
  max: number | null;
  avg: number | null;
};

/* -------------------------------------------------------------------------- */
/* Low-level binary helpers                                                   */
/* -------------------------------------------------------------------------- */

export function readVarint(
  bytes: Uint8Array,
  offset: number,
  end: number = bytes.length,
): { value: bigint; nextOffset: number } {
  if (offset < 0 || offset >= end || offset >= bytes.length) {
    throw new Error(`Varint offset out of bounds: ${offset}`);
  }
  let value = 0n;
  for (let i = 0; i < 8; i++) {
    const pos = offset + i;
    if (pos >= end || pos >= bytes.length) {
      throw new Error(`Truncated varint at offset ${pos}`);
    }
    const byte = bytes[pos];
    value = (value << 7n) | BigInt(byte & 0x7f);
    if ((byte & 0x80) === 0) {
      return { value, nextOffset: pos + 1 };
    }
  }
  const lastPos = offset + 8;
  if (lastPos >= end || lastPos >= bytes.length) {
    throw new Error(`Truncated 9-byte varint at offset ${lastPos}`);
  }
  value = (value << 8n) | BigInt(bytes[lastPos]);
  return { value, nextOffset: lastPos + 1 };
}

export function toSignedBigInt64(unsigned: bigint): bigint {
  const masked = unsigned & 0xffffffffffffffffn;
  return masked >= 0x8000000000000000n ? masked - 0x10000000000000000n : masked;
}

export function bigIntToSafeSqliteValue(v: bigint): number | string {
  const maxSafe = BigInt(Number.MAX_SAFE_INTEGER);
  const minSafe = BigInt(Number.MIN_SAFE_INTEGER);
  if (v >= minSafe && v <= maxSafe) {
    return Number(v);
  }
  return v.toString();
}

export function encodeVarint(input: number | bigint): Uint8Array {
  const raw = typeof input === 'bigint' ? input : BigInt(Math.trunc(input));
  const u = raw & 0xffffffffffffffffn;
  if (u > 0x00ffffffffffffffn) {
    const out = new Uint8Array(9);
    out[8] = Number(u & 0xffn);
    let rem = u >> 8n;
    for (let i = 7; i >= 0; i--) {
      const byte = Number(rem & 0x7fn);
      out[i] = byte | 0x80;
      rem >>= 7n;
    }
    return out;
  }
  const reversed: number[] = [];
  let rem = u;
  reversed.push(Number(rem & 0x7fn));
  rem >>= 7n;
  while (rem > 0n) {
    reversed.push(Number(rem & 0x7fn) | 0x80);
    rem >>= 7n;
  }
  reversed.reverse();
  return new Uint8Array(reversed);
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 8) | bytes[offset + 1]) >>> 0;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readInt32BE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] << 24) |
    (bytes[offset + 1] << 16) |
    (bytes[offset + 2] << 8) |
    bytes[offset + 3]
  );
}

function writeUint16BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 8) & 0xff;
  target[offset + 1] = value & 0xff;
}

function writeUint32BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function isPowerOfTwo(n: number): boolean {
  return n > 0 && (n & (n - 1)) === 0;
}

function formatSqliteVersion(versionNumber: number): string {
  if (versionNumber <= 0) return '0.0.0';
  const major = Math.floor(versionNumber / 1_000_000);
  const minor = Math.floor((versionNumber % 1_000_000) / 1_000);
  const patch = versionNumber % 1_000;
  return `${major}.${minor}.${patch}`;
}

function formatHex32(value: number): string {
  return '0x' + (value >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

function getTextDecoder(encoding: TextEncodingName): TextDecoder {
  if (encoding === 'UTF-16le') return new TextDecoder('utf-16le');
  if (encoding === 'UTF-16be') return new TextDecoder('utf-16be');
  return new TextDecoder('utf-8');
}

/* -------------------------------------------------------------------------- */
/* Header parser                                                              */
/* -------------------------------------------------------------------------- */

export function parseSqliteHeader(
  bytes: Uint8Array,
): { ok: true; header: SqliteHeader } | { ok: false; code: SqliteParseErrorCode; detail?: string } {
  if (bytes.length === 0) {
    return { ok: false, code: 'empty-file' };
  }
  if (bytes.length > MAX_DB_BYTES) {
    return { ok: false, code: 'file-too-large', detail: `${bytes.length}` };
  }
  if (bytes.length < 100) {
    return { ok: false, code: 'too-short', detail: `${bytes.length}` };
  }

  for (let i = 0; i < SQLITE_MAGIC.length; i++) {
    if (bytes[i] !== SQLITE_MAGIC.charCodeAt(i)) {
      return { ok: false, code: 'invalid-magic' };
    }
  }

  const rawPageSize = readUint16BE(bytes, 16);
  const pageSize = rawPageSize === 1 ? 65536 : rawPageSize;
  if (pageSize < 512 || pageSize > 65536 || !isPowerOfTwo(pageSize)) {
    return { ok: false, code: 'invalid-page-size', detail: `${rawPageSize}` };
  }

  const writeVersion = bytes[18];
  const readVersion = bytes[19];
  const reservedSpace = bytes[20];
  const maxPayloadFraction = bytes[21];
  const minPayloadFraction = bytes[22];
  const leafPayloadFraction = bytes[23];
  const fileChangeCounter = readUint32BE(bytes, 24);
  const rawDbPages = readUint32BE(bytes, 28);
  const computedPages = Math.floor(bytes.length / pageSize);
  const databaseSizePages = rawDbPages > 0 ? rawDbPages : computedPages;
  const firstFreelistTrunkPage = readUint32BE(bytes, 32);
  const freelistPageCount = readUint32BE(bytes, 36);
  const schemaCookie = readUint32BE(bytes, 40);
  const schemaFormat = readUint32BE(bytes, 44);
  const defaultCacheSize = readInt32BE(bytes, 48);
  const largestRootBtreePage = readUint32BE(bytes, 52);
  const encodingCode = readUint32BE(bytes, 56);

  let encoding: TextEncodingName;
  if (encodingCode === 1 || encodingCode === 0) {
    encoding = 'UTF-8';
  } else if (encodingCode === 2) {
    encoding = 'UTF-16le';
  } else if (encodingCode === 3) {
    encoding = 'UTF-16be';
  } else {
    return { ok: false, code: 'invalid-encoding', detail: `${encodingCode}` };
  }

  const userVersion = readInt32BE(bytes, 60);
  const incrementalVacuumMode = readUint32BE(bytes, 64);
  const applicationId = readInt32BE(bytes, 68);
  const versionValidFor = readUint32BE(bytes, 92);
  const sqliteVersionNumber = readUint32BE(bytes, 96);

  const journalMode: SqliteHeader['journalMode'] =
    writeVersion === 2 && readVersion === 2
      ? 'wal'
      : writeVersion === 1 && readVersion === 1
        ? 'rollback'
        : 'unknown';

  return {
    ok: true,
    header: {
      pageSize,
      writeVersion,
      readVersion,
      reservedSpace,
      maxPayloadFraction,
      minPayloadFraction,
      leafPayloadFraction,
      fileChangeCounter,
      databaseSizePages,
      firstFreelistTrunkPage,
      freelistPageCount,
      schemaCookie,
      schemaFormat,
      defaultCacheSize,
      largestRootBtreePage,
      encodingCode,
      encoding,
      userVersion,
      incrementalVacuumMode,
      applicationId,
      applicationIdHex: formatHex32(applicationId),
      versionValidFor,
      sqliteVersionNumber,
      sqliteVersion: formatSqliteVersion(sqliteVersionNumber),
      fileSizeBytes: bytes.length,
      journalMode,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Payload & overflow chain reader                                            */
/* -------------------------------------------------------------------------- */

function computeLocalPayloadSize(
  payloadSize: number,
  usableSize: number,
  isTableLeaf: boolean,
): number {
  const maxLocal = isTableLeaf
    ? usableSize - 35
    : Math.floor(((usableSize - 12) * 64) / 255) - 23;
  if (payloadSize <= maxLocal) {
    return payloadSize;
  }
  const minLocal = Math.floor(((usableSize - 12) * 32) / 255) - 23;
  const k = minLocal + ((payloadSize - minLocal) % (usableSize - 4));
  return k <= maxLocal ? k : minLocal;
}

export function readPayloadWithOverflow(
  bytes: Uint8Array,
  pageSize: number,
  usableSize: number,
  payloadStart: number,
  payloadSize: number,
  pageEnd: number,
  isTableLeaf: boolean,
): { payload: Uint8Array; overflowPagesRead: number } {
  const maxPages = Math.floor(bytes.length / pageSize);
  const localSize = computeLocalPayloadSize(payloadSize, usableSize, isTableLeaf);

  if (localSize >= payloadSize) {
    const safeEnd = Math.min(payloadStart + payloadSize, pageEnd, bytes.length);
    return {
      payload: bytes.slice(payloadStart, safeEnd),
      overflowPagesRead: 0,
    };
  }

  const out = new Uint8Array(payloadSize);
  const actualLocal = Math.max(0, Math.min(localSize, pageEnd - payloadStart, bytes.length - payloadStart));
  out.set(bytes.subarray(payloadStart, payloadStart + actualLocal), 0);

  let written = actualLocal;
  const overflowPtrOffset = payloadStart + localSize;
  if (overflowPtrOffset + 4 > bytes.length) {
    throw new Error(`Missing overflow page pointer at offset ${overflowPtrOffset}`);
  }
  let nextPage = readUint32BE(bytes, overflowPtrOffset);
  let overflowPagesRead = 0;
  const seen = new Set<number>();
  const dataPerOverflow = Math.max(0, usableSize - 4);

  while (nextPage !== 0 && written < payloadSize) {
    if (nextPage > maxPages || seen.has(nextPage) || overflowPagesRead >= MAX_OVERFLOW_PAGES) {
      throw new Error(`Invalid or cyclic overflow page reference: ${nextPage}`);
    }
    seen.add(nextPage);
    overflowPagesRead++;

    const ovOffset = (nextPage - 1) * pageSize;
    if (ovOffset + 4 > bytes.length) {
      throw new Error(`Overflow page ${nextPage} out of file bounds`);
    }
    const followingPage = readUint32BE(bytes, ovOffset);
    const remaining = payloadSize - written;
    const chunkLen = Math.min(remaining, dataPerOverflow, bytes.length - (ovOffset + 4));
    if (chunkLen <= 0) break;

    out.set(bytes.subarray(ovOffset + 4, ovOffset + 4 + chunkLen), written);
    written += chunkLen;
    nextPage = followingPage;
  }

  return { payload: out.subarray(0, written), overflowPagesRead };
}

/* -------------------------------------------------------------------------- */
/* Record decoder                                                             */
/* -------------------------------------------------------------------------- */

export function decodeRecord(
  payload: Uint8Array,
  encoding: TextEncodingName = 'UTF-8',
): SqliteValue[] {
  if (payload.length === 0) return [];
  const headerInfo = readVarint(payload, 0, payload.length);
  const headerSize = Number(headerInfo.value);
  if (!Number.isFinite(headerSize) || headerSize < headerInfo.nextOffset || headerSize > payload.length) {
    throw new Error(`Invalid record header size: ${headerSize}`);
  }

  const serialTypes: number[] = [];
  let hdrOffset = headerInfo.nextOffset;
  while (hdrOffset < headerSize) {
    const st = readVarint(payload, hdrOffset, headerSize);
    serialTypes.push(Number(st.value));
    hdrOffset = st.nextOffset;
  }

  const decoder = getTextDecoder(encoding);
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const values: SqliteValue[] = [];
  let bodyOffset = headerSize;

  for (const st of serialTypes) {
    if (st === 0 || st === 10 || st === 11) {
      values.push(null);
    } else if (st === 1) {
      if (bodyOffset + 1 > payload.length) {
        values.push(null);
        break;
      }
      values.push(view.getInt8(bodyOffset));
      bodyOffset += 1;
    } else if (st === 2) {
      if (bodyOffset + 2 > payload.length) {
        values.push(null);
        break;
      }
      values.push(view.getInt16(bodyOffset, false));
      bodyOffset += 2;
    } else if (st === 3) {
      if (bodyOffset + 3 > payload.length) {
        values.push(null);
        break;
      }
      const raw24 =
        (payload[bodyOffset] << 16) | (payload[bodyOffset + 1] << 8) | payload[bodyOffset + 2];
      values.push(raw24 >= 0x800000 ? raw24 - 0x1000000 : raw24);
      bodyOffset += 3;
    } else if (st === 4) {
      if (bodyOffset + 4 > payload.length) {
        values.push(null);
        break;
      }
      values.push(view.getInt32(bodyOffset, false));
      bodyOffset += 4;
    } else if (st === 5) {
      if (bodyOffset + 6 > payload.length) {
        values.push(null);
        break;
      }
      const hi = BigInt(readUint16BE(payload, bodyOffset));
      const lo = BigInt(readUint32BE(payload, bodyOffset + 2));
      const raw48 = (hi << 32n) | lo;
      const signed48 = raw48 >= 0x800000000000n ? raw48 - 0x1000000000000n : raw48;
      values.push(Number(signed48));
      bodyOffset += 6;
    } else if (st === 6) {
      if (bodyOffset + 8 > payload.length) {
        values.push(null);
        break;
      }
      const signed64 = view.getBigInt64(bodyOffset, false);
      values.push(bigIntToSafeSqliteValue(signed64));
      bodyOffset += 8;
    } else if (st === 7) {
      if (bodyOffset + 8 > payload.length) {
        values.push(null);
        break;
      }
      values.push(view.getFloat64(bodyOffset, false));
      bodyOffset += 8;
    } else if (st === 8) {
      values.push(0);
    } else if (st === 9) {
      values.push(1);
    } else if (st >= 12 && st % 2 === 0) {
      const len = (st - 12) / 2;
      const end = Math.min(bodyOffset + len, payload.length);
      values.push(payload.slice(bodyOffset, end));
      bodyOffset += len;
    } else if (st >= 13 && st % 2 === 1) {
      const len = (st - 13) / 2;
      const end = Math.min(bodyOffset + len, payload.length);
      values.push(decoder.decode(payload.subarray(bodyOffset, end)));
      bodyOffset += len;
    } else {
      values.push(null);
    }
  }

  return values;
}

/* -------------------------------------------------------------------------- */
/* B-tree reader (table 0x05/0x0D & index 0x02/0x0A for WITHOUT ROWID)        */
/* -------------------------------------------------------------------------- */

type RawRow = {
  rowid: number | string | null;
  values: SqliteValue[];
};

function readBtreeRows(
  bytes: Uint8Array,
  header: SqliteHeader,
  rootPage: number,
  maxRows: number = MAX_TABLE_ROWS,
): { rows: RawRow[]; truncated: boolean; overflowPagesRead: number; pagesVisited: number } {
  const { pageSize, reservedSpace, encoding } = header;
  const usableSize = Math.max(480, pageSize - reservedSpace);
  const totalPages = Math.floor(bytes.length / pageSize);
  const visited = new Set<number>();
  const rows: RawRow[] = [];
  const state = {
    truncated: false,
    overflowPagesRead: 0,
    pagesVisited: 0,
  };

  function visit(pageNumber: number): void {
    if (state.truncated || pageNumber < 1 || pageNumber > totalPages || visited.has(pageNumber)) {
      return;
    }
    visited.add(pageNumber);
    state.pagesVisited++;

    const pageStart = (pageNumber - 1) * pageSize;
    const pageEnd = Math.min(pageStart + usableSize, bytes.length);
    const btreeOffset = pageNumber === 1 ? pageStart + 100 : pageStart;
    if (btreeOffset + 8 > bytes.length) return;

    const pageType = bytes[btreeOffset];
    const cellCount = readUint16BE(bytes, btreeOffset + 3);

    if (pageType === 0x05) {
      // Table interior B-tree page
      if (btreeOffset + 12 > bytes.length) return;
      const rightMostPointer = readUint32BE(bytes, btreeOffset + 8);
      const ptrStart = btreeOffset + 12;
      for (let i = 0; i < cellCount; i++) {
        if (state.truncated) return;
        const ptrPos = ptrStart + i * 2;
        if (ptrPos + 2 > pageEnd) break;
        const cellRel = readUint16BE(bytes, ptrPos);
        const cellAbs = pageStart + cellRel;
        if (cellAbs + 4 > pageEnd) continue;
        const leftChild = readUint32BE(bytes, cellAbs);
        visit(leftChild);
      }
      if (!state.truncated && rightMostPointer > 0) {
        visit(rightMostPointer);
      }
      return;
    }

    if (pageType === 0x0d) {
      // Table leaf B-tree page
      const ptrStart = btreeOffset + 8;
      for (let i = 0; i < cellCount; i++) {
        if (rows.length >= maxRows) {
          state.truncated = true;
          return;
        }
        const ptrPos = ptrStart + i * 2;
        if (ptrPos + 2 > pageEnd) break;
        const cellRel = readUint16BE(bytes, ptrPos);
        const cellAbs = pageStart + cellRel;
        if (cellAbs >= pageEnd) continue;

        try {
          const pSizeInfo = readVarint(bytes, cellAbs, pageEnd);
          const payloadSize = Number(pSizeInfo.value);
          const rowidInfo = readVarint(bytes, pSizeInfo.nextOffset, pageEnd);
          const rowid = bigIntToSafeSqliteValue(toSignedBigInt64(rowidInfo.value));
          const { payload, overflowPagesRead } = readPayloadWithOverflow(
            bytes,
            pageSize,
            usableSize,
            rowidInfo.nextOffset,
            payloadSize,
            pageEnd,
            true,
          );
          state.overflowPagesRead += overflowPagesRead;
          const values = decodeRecord(payload, encoding);
          rows.push({ rowid, values });
        } catch {
          // Skip malformed individual cell without crashing entire browser session
        }
      }
      return;
    }

    if (pageType === 0x02) {
      // Index interior B-tree page (used by WITHOUT ROWID tables)
      if (btreeOffset + 12 > bytes.length) return;
      const rightMostPointer = readUint32BE(bytes, btreeOffset + 8);
      const ptrStart = btreeOffset + 12;
      for (let i = 0; i < cellCount; i++) {
        if (state.truncated) return;
        const ptrPos = ptrStart + i * 2;
        if (ptrPos + 2 > pageEnd) break;
        const cellRel = readUint16BE(bytes, ptrPos);
        const cellAbs = pageStart + cellRel;
        if (cellAbs + 4 > pageEnd) continue;
        const leftChild = readUint32BE(bytes, cellAbs);
        visit(leftChild);

        if (rows.length >= maxRows) {
          state.truncated = true;
          return;
        }
        try {
          const pSizeInfo = readVarint(bytes, cellAbs + 4, pageEnd);
          const payloadSize = Number(pSizeInfo.value);
          const { payload, overflowPagesRead } = readPayloadWithOverflow(
            bytes,
            pageSize,
            usableSize,
            pSizeInfo.nextOffset,
            payloadSize,
            pageEnd,
            false,
          );
          state.overflowPagesRead += overflowPagesRead;
          const values = decodeRecord(payload, encoding);
          rows.push({ rowid: null, values });
        } catch {
          // Skip malformed cell
        }
      }
      if (!state.truncated && rightMostPointer > 0) {
        visit(rightMostPointer);
      }
      return;
    }

    if (pageType === 0x0a) {
      // Index leaf B-tree page (used by WITHOUT ROWID tables)
      const ptrStart = btreeOffset + 8;
      for (let i = 0; i < cellCount; i++) {
        if (rows.length >= maxRows) {
          state.truncated = true;
          return;
        }
        const ptrPos = ptrStart + i * 2;
        if (ptrPos + 2 > pageEnd) break;
        const cellRel = readUint16BE(bytes, ptrPos);
        const cellAbs = pageStart + cellRel;
        if (cellAbs >= pageEnd) continue;
        try {
          const pSizeInfo = readVarint(bytes, cellAbs, pageEnd);
          const payloadSize = Number(pSizeInfo.value);
          const { payload, overflowPagesRead } = readPayloadWithOverflow(
            bytes,
            pageSize,
            usableSize,
            pSizeInfo.nextOffset,
            payloadSize,
            pageEnd,
            false,
          );
          state.overflowPagesRead += overflowPagesRead;
          const values = decodeRecord(payload, encoding);
          rows.push({ rowid: null, values });
        } catch {
          // Skip malformed cell
        }
      }
    }
  }

  visit(rootPage);
  return {
    rows,
    truncated: state.truncated,
    overflowPagesRead: state.overflowPagesRead,
    pagesVisited: state.pagesVisited,
  };
}

/* -------------------------------------------------------------------------- */
/* CREATE TABLE DDL parser                                                    */
/* -------------------------------------------------------------------------- */

function stripSqlComments(sql: string): string {
  let out = '';
  let i = 0;
  let quote: string | null = null;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (quote) {
      out += ch;
      if (ch === quote) {
        if (next === quote) {
          out += next;
          i += 2;
          continue;
        }
        quote = null;
      }
      i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '[') {
      const close = sql.indexOf(']', i + 1);
      if (close !== -1) {
        out += sql.slice(i, close + 1);
        i = close + 1;
        continue;
      }
    }
    if (ch === '-' && next === '-') {
      const nl = sql.indexOf('\n', i + 2);
      i = nl === -1 ? sql.length : nl + 1;
      out += ' ';
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = sql.indexOf('*/', i + 2);
      i = end === -1 ? sql.length : end + 2;
      out += ' ';
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function unquoteIdentifier(raw: string): string {
  const s = raw.trim();
  if (s.length >= 2) {
    if (s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1).replace(/""/g, '"');
    if (s.startsWith('`') && s.endsWith('`')) return s.slice(1, -1).replace(/``/g, '`');
    if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
    if (s.startsWith('[') && s.endsWith(']')) return s.slice(1, -1);
  }
  return s;
}

function readLeadingIdentifier(s: string): { ident: string; rest: string } {
  const trimmed = s.trimStart();
  if (!trimmed) return { ident: '', rest: '' };
  const first = trimmed[0];
  if (first === '"' || first === '`' || first === "'") {
    let i = 1;
    while (i < trimmed.length) {
      if (trimmed[i] === first) {
        if (trimmed[i + 1] === first) {
          i += 2;
          continue;
        }
        return {
          ident: unquoteIdentifier(trimmed.slice(0, i + 1)),
          rest: trimmed.slice(i + 1).trimStart(),
        };
      }
      i++;
    }
    return { ident: trimmed.slice(1), rest: '' };
  }
  if (first === '[') {
    const close = trimmed.indexOf(']');
    if (close !== -1) {
      return {
        ident: trimmed.slice(1, close),
        rest: trimmed.slice(close + 1).trimStart(),
      };
    }
  }
  const match = /^([^\s,()]+)/.exec(trimmed);
  if (!match) return { ident: '', rest: trimmed };
  return {
    ident: match[1],
    rest: trimmed.slice(match[1].length).trimStart(),
  };
}

function splitTopLevelCommas(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  let quote: string | null = null;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quote) {
      if (quote === '[') {
        if (ch === ']') quote = null;
      } else if (ch === quote) {
        if (body[i + 1] === quote) {
          i++;
        } else {
          quote = null;
        }
      }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`' || ch === '[') {
      quote = ch;
    } else if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
    } else if (ch === ',' && depth === 0) {
      const piece = body.slice(start, i).trim();
      if (piece) parts.push(piece);
      start = i + 1;
    }
  }
  const tail = body.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function findMatchingParen(sql: string, openIdx: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = openIdx; i < sql.length; i++) {
    const ch = sql[i];
    if (quote) {
      if (quote === '[') {
        if (ch === ']') quote = null;
      } else if (ch === quote) {
        if (sql[i + 1] === quote) {
          i++;
        } else {
          quote = null;
        }
      }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`' || ch === '[') {
      quote = ch;
    } else if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

export function parseCreateTableDdl(sql: string): {
  columns: SqliteColumn[];
  withoutRowid: boolean;
  strict: boolean;
} {
  if (!sql) return { columns: [], withoutRowid: false, strict: false };
  const cleaned = stripSqlComments(sql);
  const openIdx = cleaned.indexOf('(');
  if (openIdx === -1) return { columns: [], withoutRowid: false, strict: false };
  const closeIdx = findMatchingParen(cleaned, openIdx);
  if (closeIdx === -1) return { columns: [], withoutRowid: false, strict: false };

  const body = cleaned.slice(openIdx + 1, closeIdx);
  const optionsTail = cleaned.slice(closeIdx + 1).toUpperCase();
  const withoutRowid = /\bWITHOUT\s+ROWID\b/.test(optionsTail);
  const strict = /\bSTRICT\b/.test(optionsTail);

  const items = splitTopLevelCommas(body);
  const columns: SqliteColumn[] = [];
  const tablePkCols = new Set<string>();
  const tableFkMap = new Map<string, ForeignKeyRef>();

  const constraintPrefixRe = /^(CONSTRAINT\s+(?:"[^"]*"|`[^`]*`|\[[^\]]*\]|\S+)\s+)?(PRIMARY\s+KEY|UNIQUE|CHECK|FOREIGN\s+KEY)\b/i;

  for (const item of items) {
    const constraintMatch = constraintPrefixRe.exec(item);
    if (constraintMatch) {
      const kind = constraintMatch[2].toUpperCase().replace(/\s+/g, ' ');
      if (kind === 'PRIMARY KEY') {
        const pkOpen = item.indexOf('(', constraintMatch[0].length);
        const pkClose = pkOpen >= 0 ? findMatchingParen(item, pkOpen) : -1;
        if (pkClose > pkOpen) {
          const pkCols = splitTopLevelCommas(item.slice(pkOpen + 1, pkClose));
          for (const colExpr of pkCols) {
            const { ident } = readLeadingIdentifier(colExpr);
            if (ident) tablePkCols.add(ident.toLowerCase());
          }
        }
      } else if (kind === 'FOREIGN KEY') {
        const fkOpen = item.indexOf('(', constraintMatch[0].length);
        const fkClose = fkOpen >= 0 ? findMatchingParen(item, fkOpen) : -1;
        if (fkClose > fkOpen) {
          const srcCols = splitTopLevelCommas(item.slice(fkOpen + 1, fkClose));
          const afterFk = item.slice(fkClose + 1);
          const refMatch = /REFERENCES\s+/i.exec(afterFk);
          if (refMatch && srcCols.length > 0) {
            const refRest = afterFk.slice(refMatch.index + refMatch[0].length);
            const { ident: refTable, rest: refColsTail } = readLeadingIdentifier(refRest);
            let refCol = '';
            if (refColsTail.startsWith('(')) {
              const rClose = findMatchingParen(refColsTail, 0);
              if (rClose > 0) {
                refCol = readLeadingIdentifier(refColsTail.slice(1, rClose)).ident;
              }
            }
            const srcCol = readLeadingIdentifier(srcCols[0]).ident;
            if (srcCol && refTable) {
              tableFkMap.set(srcCol.toLowerCase(), { table: refTable, column: refCol });
            }
          }
        }
      }
      continue;
    }

    const { ident: colName, rest } = readLeadingIdentifier(item);
    if (!colName) continue;

    // Split declared type from column constraints
    const kwRe = /\b(CONSTRAINT|PRIMARY|NOT|NULL|UNIQUE|CHECK|DEFAULT|COLLATE|REFERENCES|GENERATED|AS)\b/i;
    const kwMatch = kwRe.exec(rest);
    const declaredType = (kwMatch ? rest.slice(0, kwMatch.index) : rest).trim();
    const upperRest = rest.toUpperCase();

    const notNull = /\bNOT\s+NULL\b/.test(upperRest);
    const inlinePk = /\bPRIMARY\s+KEY\b/.test(upperRest);
    const autoIncrement = /\bAUTOINCREMENT\b/.test(upperRest);

    let defaultValue: string | null = null;
    const defMatch = /\bDEFAULT\s+/i.exec(rest);
    if (defMatch) {
      const defTail = rest.slice(defMatch.index + defMatch[0].length).trimStart();
      if (defTail.startsWith('(')) {
        const dClose = findMatchingParen(defTail, 0);
        if (dClose > 0) defaultValue = defTail.slice(0, dClose + 1);
      } else if (defTail.startsWith("'")) {
        let idx = 1;
        while (idx < defTail.length) {
          if (defTail[idx] === "'") {
            if (defTail[idx + 1] === "'") {
              idx += 2;
              continue;
            }
            defaultValue = defTail.slice(0, idx + 1);
            break;
          }
          idx++;
        }
      } else {
        const tok = /^([^\s,]+)/.exec(defTail);
        defaultValue = tok ? tok[1] : null;
      }
    }

    let foreignKey: ForeignKeyRef | null = null;
    const inlineRefMatch = /\bREFERENCES\s+/i.exec(rest);
    if (inlineRefMatch) {
      const refRest = rest.slice(inlineRefMatch.index + inlineRefMatch[0].length);
      const { ident: refTable, rest: refColsTail } = readLeadingIdentifier(refRest);
      let refCol = '';
      if (refColsTail.startsWith('(')) {
        const rClose = findMatchingParen(refColsTail, 0);
        if (rClose > 0) {
          refCol = readLeadingIdentifier(refColsTail.slice(1, rClose)).ident;
        }
      }
      if (refTable) {
        foreignKey = { table: refTable, column: refCol };
      }
    }

    columns.push({
      name: colName,
      declaredType,
      notNull,
      primaryKey: inlinePk,
      autoIncrement,
      isRowidAlias: false,
      defaultValue,
      foreignKey,
    });
  }

  for (const col of columns) {
    const key = col.name.toLowerCase();
    if (tablePkCols.has(key)) col.primaryKey = true;
    if (!col.foreignKey && tableFkMap.has(key)) col.foreignKey = tableFkMap.get(key) ?? null;
  }

  // Rowid aliasing applies when a single-column PRIMARY KEY has exact declared type INTEGER
  // and the table is not WITHOUT ROWID.
  const pkCount = columns.filter((c) => c.primaryKey).length;
  if (!withoutRowid && pkCount === 1) {
    const pkCol = columns.find((c) => c.primaryKey);
    if (pkCol && pkCol.declaredType.trim().toUpperCase() === 'INTEGER') {
      pkCol.isRowidAlias = true;
    }
  }

  return { columns, withoutRowid, strict };
}

/* -------------------------------------------------------------------------- */
/* Full database parser                                                       */
/* -------------------------------------------------------------------------- */

export function parseSqliteDatabase(bytes: Uint8Array, fileName = 'database.sqlite'): ParseResult {
  const headerRes = parseSqliteHeader(bytes);
  if (!headerRes.ok) {
    return headerRes;
  }
  const { header } = headerRes;
  const warnings: string[] = [];

  let schemaRows: RawRow[];
  try {
    const res = readBtreeRows(bytes, header, 1, 5000);
    schemaRows = res.rows;
  } catch (err) {
    return {
      ok: false,
      code: 'corrupt-schema',
      detail: err instanceof Error ? err.message : undefined,
    };
  }

  const schema: SqliteSchemaObject[] = [];
  for (const row of schemaRows) {
    const rawType = typeof row.values[0] === 'string' ? row.values[0].toLowerCase() : '';
    const name = typeof row.values[1] === 'string' ? row.values[1] : '';
    const tableName = typeof row.values[2] === 'string' ? row.values[2] : '';
    const rootPage = typeof row.values[3] === 'number' ? row.values[3] : 0;
    const sql = typeof row.values[4] === 'string' ? row.values[4] : '';

    if (!name || (rawType !== 'table' && rawType !== 'view' && rawType !== 'index' && rawType !== 'trigger')) {
      continue;
    }

    const parsed = rawType === 'table' ? parseCreateTableDdl(sql) : { columns: [], withoutRowid: false, strict: false };
    schema.push({
      type: rawType,
      name,
      tableName,
      rootPage,
      sql,
      isInternal: name.toLowerCase().startsWith('sqlite_'),
      withoutRowid: parsed.withoutRowid,
      strict: parsed.strict,
      columns: parsed.columns,
    });
  }

  const tables = schema.filter((o) => o.type === 'table');
  const views = schema.filter((o) => o.type === 'view');
  const indexes = schema.filter((o) => o.type === 'index');
  const triggers = schema.filter((o) => o.type === 'trigger');

  const tableData: Record<string, SqliteTableData> = {};
  for (const tbl of tables) {
    if (tbl.rootPage <= 0) {
      tableData[tbl.name] = {
        name: tbl.name,
        columns: tbl.columns,
        rows: [],
        rowids: [],
        truncated: false,
        overflowPagesRead: 0,
        pagesVisited: 0,
      };
      continue;
    }
    try {
      const result = readBtreeRows(bytes, header, tbl.rootPage, MAX_TABLE_ROWS);
      const maxWidth = result.rows.reduce((m, r) => Math.max(m, r.values.length), 0);
      const columns: SqliteColumn[] =
        tbl.columns.length >= maxWidth
          ? tbl.columns
          : [
              ...tbl.columns,
              ...Array.from({ length: maxWidth - tbl.columns.length }, (_, idx) => ({
                name: `col_${tbl.columns.length + idx + 1}`,
                declaredType: '',
                notNull: false,
                primaryKey: false,
                autoIncrement: false,
                isRowidAlias: false,
                defaultValue: null,
                foreignKey: null,
              })),
            ];

      const rowidAliasIdx = columns.findIndex((c) => c.isRowidAlias);
      const normalizedRows: SqliteValue[][] = [];
      const rowids: (number | string | null)[] = [];

      for (const raw of result.rows) {
        const rowValues: SqliteValue[] = Array.from({ length: columns.length }, (_, idx) =>
          idx < raw.values.length ? raw.values[idx] : null,
        );
        if (rowidAliasIdx >= 0 && rowValues[rowidAliasIdx] === null && raw.rowid !== null) {
          rowValues[rowidAliasIdx] = raw.rowid;
        }
        normalizedRows.push(rowValues);
        rowids.push(raw.rowid);
      }

      if (result.truncated) {
        warnings.push(`${tbl.name}: row limit (${MAX_TABLE_ROWS})`);
      }

      tableData[tbl.name] = {
        name: tbl.name,
        columns,
        rows: normalizedRows,
        rowids,
        truncated: result.truncated,
        overflowPagesRead: result.overflowPagesRead,
        pagesVisited: result.pagesVisited,
      };
    } catch {
      tableData[tbl.name] = {
        name: tbl.name,
        columns: tbl.columns,
        rows: [],
        rowids: [],
        truncated: false,
        overflowPagesRead: 0,
        pagesVisited: 0,
      };
      warnings.push(`${tbl.name}: unreadable page`);
    }
  }

  return {
    ok: true,
    database: {
      fileName,
      header,
      schema,
      tables,
      views,
      indexes,
      triggers,
      tableData,
      warnings,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Safe read-only SQL explorer                                                */
/* -------------------------------------------------------------------------- */

type WhereOp =
  | '='
  | '!='
  | '<>'
  | '<'
  | '<='
  | '>'
  | '>='
  | 'LIKE'
  | 'NOT LIKE'
  | 'IS NULL'
  | 'IS NOT NULL';

type WhereCondition = {
  column: string;
  op: WhereOp;
  value: SqliteValue;
};

type OrderClause = {
  column: string;
  desc: boolean;
};

type SelectItem = {
  column: string;
  alias: string | null;
  isStar: boolean;
  isCountStar: boolean;
};

type SqlToken =
  | { kind: 'word'; value: string }
  | { kind: 'string'; value: string }
  | { kind: 'blob'; value: Uint8Array }
  | { kind: 'number'; value: number }
  | { kind: 'op'; value: string }
  | { kind: 'punct'; value: string };

function tokenizeQuery(sql: string): { ok: true; tokens: SqlToken[] } | { ok: false; detail: string } {
  const tokens: SqlToken[] = [];
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '-' && sql[i + 1] === '-') {
      const nl = sql.indexOf('\n', i + 2);
      i = nl === -1 ? sql.length : nl + 1;
      continue;
    }
    if (ch === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      if (end === -1) return { ok: false, detail: 'unclosed comment' };
      i = end + 2;
      continue;
    }
    // Hex blob literal X'...'
    if ((ch === 'x' || ch === 'X') && sql[i + 1] === "'") {
      const end = sql.indexOf("'", i + 2);
      if (end === -1) return { ok: false, detail: 'unclosed blob literal' };
      const hex = sql.slice(i + 2, end).replace(/\s+/g, '');
      if (hex.length % 2 !== 0 || /[^0-9a-fA-F]/.test(hex)) {
        return { ok: false, detail: 'invalid hex blob literal' };
      }
      const bytes = new Uint8Array(hex.length / 2);
      for (let b = 0; b < bytes.length; b++) {
        bytes[b] = parseInt(hex.slice(b * 2, b * 2 + 2), 16);
      }
      tokens.push({ kind: 'blob', value: bytes });
      i = end + 1;
      continue;
    }
    // Single-quoted string literal
    if (ch === "'") {
      let s = '';
      i++;
      let closed = false;
      while (i < sql.length) {
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            s += "'";
            i += 2;
            continue;
          }
          i++;
          closed = true;
          break;
        }
        s += sql[i];
        i++;
      }
      if (!closed) return { ok: false, detail: 'unclosed string literal' };
      tokens.push({ kind: 'string', value: s });
      continue;
    }
    // Quoted identifier
    if (ch === '"' || ch === '`') {
      let ident = '';
      i++;
      let closed = false;
      while (i < sql.length) {
        if (sql[i] === ch) {
          if (sql[i + 1] === ch) {
            ident += ch;
            i += 2;
            continue;
          }
          i++;
          closed = true;
          break;
        }
        ident += sql[i];
        i++;
      }
      if (!closed) return { ok: false, detail: 'unclosed identifier' };
      tokens.push({ kind: 'word', value: ident });
      continue;
    }
    if (ch === '[') {
      const close = sql.indexOf(']', i + 1);
      if (close === -1) return { ok: false, detail: 'unclosed bracket identifier' };
      tokens.push({ kind: 'word', value: sql.slice(i + 1, close) });
      i = close + 1;
      continue;
    }
    // Two-character operators
    const two = sql.slice(i, i + 2);
    if (two === '!=' || two === '<>' || two === '<=' || two === '>=') {
      tokens.push({ kind: 'op', value: two });
      i += 2;
      continue;
    }
    if (ch === '=' || ch === '<' || ch === '>') {
      tokens.push({ kind: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '*' || ch === ',' || ch === '(' || ch === ')' || ch === ';') {
      tokens.push({ kind: 'punct', value: ch });
      i++;
      continue;
    }
    // Numbers (including negative literal right after operator/comma/paren)
    const prev = tokens.length > 0 ? tokens[tokens.length - 1] : null;
    const allowNeg =
      ch === '-' &&
      /[0-9]/.test(sql[i + 1] ?? '') &&
      (!prev || prev.kind === 'op' || (prev.kind === 'punct' && (prev.value === ',' || prev.value === '(')) || prev.kind === 'word');
    if (/[0-9]/.test(ch) || allowNeg) {
      let j = allowNeg ? i + 1 : i;
      while (j < sql.length && /[0-9.]/.test(sql[j])) j++;
      const rawNum = sql.slice(i, j);
      const parsedNum = Number(rawNum);
      if (!Number.isFinite(parsedNum)) return { ok: false, detail: `invalid number ${rawNum}` };
      tokens.push({ kind: 'number', value: parsedNum });
      i = j;
      continue;
    }
    // Bare word / identifier
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < sql.length && /[A-Za-z0-9_$]/.test(sql[j])) j++;
      tokens.push({ kind: 'word', value: sql.slice(i, j) });
      i = j;
      continue;
    }
    return { ok: false, detail: `unexpected character '${ch}'` };
  }
  return { ok: true, tokens };
}

/**
 * Safe linear-time SQL LIKE matcher (no regex backtracking risk).
 * Case-insensitive for ASCII/Unicode characters; supports `%` and `_`.
 */
export function matchSqlLike(value: string, pattern: string): boolean {
  const s = value.toLowerCase();
  const p = pattern.toLowerCase();
  let si = 0;
  let pi = 0;
  let starIdx = -1;
  let matchIdx = 0;

  while (si < s.length) {
    if (pi < p.length && (p[pi] === '_' || p[pi] === s[si])) {
      si++;
      pi++;
    } else if (pi < p.length && p[pi] === '%') {
      starIdx = pi;
      matchIdx = si;
      pi++;
    } else if (starIdx !== -1) {
      pi = starIdx + 1;
      matchIdx++;
      si = matchIdx;
    } else {
      return false;
    }
  }
  while (pi < p.length && p[pi] === '%') {
    pi++;
  }
  return pi === p.length;
}

export function compareSqliteValues(a: SqliteValue, b: SqliteValue): number {
  if (a === null && b === null) return 0;
  if (a === null) return -1;
  if (b === null) return 1;
  if (typeof a === 'number' && typeof b === 'number') {
    return a < b ? -1 : a > b ? 1 : 0;
  }
  if (a instanceof Uint8Array && b instanceof Uint8Array) {
    const minLen = Math.min(a.length, b.length);
    for (let i = 0; i < minLen; i++) {
      if (a[i] !== b[i]) return a[i] - b[i];
    }
    return a.length - b.length;
  }
  const sa = valueToComparableString(a);
  const sb = valueToComparableString(b);
  return sa.localeCompare(sb);
}

function valueToComparableString(v: SqliteValue): string {
  if (v === null) return '';
  if (v instanceof Uint8Array) return bytesToHex(v);
  return String(v);
}

function evaluateWhere(rowVal: SqliteValue, op: WhereOp, target: SqliteValue): boolean {
  if (op === 'IS NULL') return rowVal === null;
  if (op === 'IS NOT NULL') return rowVal !== null;
  if (rowVal === null) return false;

  if (op === 'LIKE' || op === 'NOT LIKE') {
    const matched = matchSqlLike(valueToComparableString(rowVal), valueToComparableString(target));
    return op === 'LIKE' ? matched : !matched;
  }

  if (target === null) return false;

  const bothNumeric = typeof rowVal === 'number' && typeof target === 'number';
  const bothBlob = rowVal instanceof Uint8Array && target instanceof Uint8Array;

  let cmp: number;
  if (bothNumeric) {
    cmp = rowVal < target ? -1 : rowVal > target ? 1 : 0;
  } else if (bothBlob) {
    cmp = compareSqliteValues(rowVal, target);
  } else {
    const aStr = String(rowVal);
    const bStr = String(target);
    cmp = aStr < bStr ? -1 : aStr > bStr ? 1 : 0;
  }

  switch (op) {
    case '=':
      return cmp === 0;
    case '!=':
    case '<>':
      return cmp !== 0;
    case '<':
      return cmp < 0;
    case '<=':
      return cmp <= 0;
    case '>':
      return cmp > 0;
    case '>=':
      return cmp >= 0;
    default:
      return false;
  }
}

export function executeReadOnlyQuery(db: SqliteDatabase, sql: string): SqlQueryResult {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const trimmed = sql.trim();
  if (!trimmed) {
    return { ok: false, code: 'empty' };
  }

  const lexed = tokenizeQuery(trimmed);
  if (!lexed.ok) {
    return { ok: false, code: 'syntax-error', detail: lexed.detail };
  }
  const tokens = lexed.tokens.filter((t, idx) => !(idx === lexed.tokens.length - 1 && t.kind === 'punct' && t.value === ';'));
  if (tokens.length === 0) {
    return { ok: false, code: 'empty' };
  }
  // Reject multi-statement queries
  if (tokens.some((t) => t.kind === 'punct' && t.value === ';')) {
    return { ok: false, code: 'unsupported-statement', detail: 'multiple statements' };
  }

  let pos = 0;
  const peek = (): SqlToken | undefined => tokens[pos];
  const next = (): SqlToken | undefined => tokens[pos++];
  const isWord = (t: SqlToken | undefined, kw: string): boolean =>
    Boolean(t && t.kind === 'word' && t.value.toUpperCase() === kw);

  const first = peek();
  if (!isWord(first, 'SELECT')) {
    return {
      ok: false,
      code: 'unsupported-statement',
      detail: first && first.kind === 'word' ? first.value.toUpperCase() : undefined,
    };
  }
  next(); // consume SELECT

  let distinct = false;
  if (isWord(peek(), 'DISTINCT')) {
    distinct = true;
    next();
  }

  // Parse SELECT list
  const selectItems: SelectItem[] = [];
  while (pos < tokens.length) {
    const tok = peek();
    if (tok && tok.kind === 'punct' && tok.value === '*') {
      next();
      selectItems.push({ column: '*', alias: null, isStar: true, isCountStar: false });
    } else if (
      isWord(tok, 'COUNT') &&
      tokens[pos + 1]?.kind === 'punct' &&
      tokens[pos + 1]?.value === '(' &&
      tokens[pos + 2]?.kind === 'punct' &&
      tokens[pos + 2]?.value === '*' &&
      tokens[pos + 3]?.kind === 'punct' &&
      tokens[pos + 3]?.value === ')'
    ) {
      pos += 4;
      let alias: string | null = null;
      if (isWord(peek(), 'AS')) {
        next();
        const aTok = next();
        if (!aTok || aTok.kind !== 'word') return { ok: false, code: 'syntax-error', detail: 'expected alias' };
        alias = aTok.value;
      }
      selectItems.push({ column: 'COUNT(*)', alias, isStar: false, isCountStar: true });
    } else if (tok && tok.kind === 'word') {
      next();
      let alias: string | null = null;
      if (isWord(peek(), 'AS')) {
        next();
        const aTok = next();
        if (!aTok || aTok.kind !== 'word') return { ok: false, code: 'syntax-error', detail: 'expected alias' };
        alias = aTok.value;
      }
      selectItems.push({ column: tok.value, alias, isStar: false, isCountStar: false });
    } else {
      return { ok: false, code: 'syntax-error', detail: 'invalid projection' };
    }

    if (peek()?.kind === 'punct' && peek()?.value === ',') {
      next();
      continue;
    }
    break;
  }

  if (selectItems.length === 0) {
    return { ok: false, code: 'syntax-error', detail: 'missing columns' };
  }

  // Expect FROM
  if (!isWord(next(), 'FROM')) {
    return { ok: false, code: 'syntax-error', detail: 'expected FROM' };
  }
  const tableTok = next();
  if (!tableTok || tableTok.kind !== 'word') {
    return { ok: false, code: 'syntax-error', detail: 'expected table name' };
  }

  // Case-insensitive table lookup
  const actualTableName = Object.keys(db.tableData).find(
    (name) => name.toLowerCase() === tableTok.value.toLowerCase(),
  );
  if (!actualTableName) {
    return { ok: false, code: 'table-not-found', detail: tableTok.value };
  }
  const table = db.tableData[actualTableName];

  const colIndexMap = new Map<string, number>();
  table.columns.forEach((c, idx) => {
    colIndexMap.set(c.name.toLowerCase(), idx);
  });

  // Optional WHERE clause
  const whereConditions: WhereCondition[] = [];
  if (isWord(peek(), 'WHERE')) {
    next();
    while (pos < tokens.length) {
      const colTok = next();
      if (!colTok || colTok.kind !== 'word') {
        return { ok: false, code: 'syntax-error', detail: 'expected column in WHERE' };
      }
      if (!colIndexMap.has(colTok.value.toLowerCase())) {
        return { ok: false, code: 'column-not-found', detail: colTok.value };
      }

      const opTok = next();
      if (!opTok) {
        return { ok: false, code: 'syntax-error', detail: 'expected operator in WHERE' };
      }

      if (isWord(opTok, 'IS')) {
        if (isWord(peek(), 'NOT')) {
          next();
          if (!isWord(next(), 'NULL')) return { ok: false, code: 'syntax-error', detail: 'expected NULL' };
          whereConditions.push({ column: colTok.value, op: 'IS NOT NULL', value: null });
        } else if (isWord(next(), 'NULL')) {
          whereConditions.push({ column: colTok.value, op: 'IS NULL', value: null });
        } else {
          return { ok: false, code: 'syntax-error', detail: 'expected NULL or NOT NULL' };
        }
      } else if (isWord(opTok, 'NOT') && isWord(peek(), 'LIKE')) {
        next();
        const valTok = next();
        if (!valTok || (valTok.kind !== 'string' && valTok.kind !== 'number')) {
          return { ok: false, code: 'syntax-error', detail: 'expected pattern after NOT LIKE' };
        }
        whereConditions.push({ column: colTok.value, op: 'NOT LIKE', value: valTok.value });
      } else if (isWord(opTok, 'LIKE')) {
        const valTok = next();
        if (!valTok || (valTok.kind !== 'string' && valTok.kind !== 'number')) {
          return { ok: false, code: 'syntax-error', detail: 'expected pattern after LIKE' };
        }
        whereConditions.push({ column: colTok.value, op: 'LIKE', value: valTok.value });
      } else if (opTok.kind === 'op' && ['=', '!=', '<>', '<', '<=', '>', '>='].includes(opTok.value)) {
        const valTok = next();
        if (!valTok) {
          return { ok: false, code: 'syntax-error', detail: 'expected value in WHERE' };
        }
        let val: SqliteValue;
        if (valTok.kind === 'string' || valTok.kind === 'number' || valTok.kind === 'blob') {
          val = valTok.value;
        } else if (isWord(valTok, 'NULL')) {
          val = null;
        } else if (isWord(valTok, 'TRUE')) {
          val = 1;
        } else if (isWord(valTok, 'FALSE')) {
          val = 0;
        } else {
          return { ok: false, code: 'syntax-error', detail: 'invalid literal in WHERE' };
        }
        whereConditions.push({ column: colTok.value, op: opTok.value as WhereOp, value: val });
      } else {
        return { ok: false, code: 'syntax-error', detail: 'unsupported WHERE operator' };
      }

      if (isWord(peek(), 'AND')) {
        next();
        continue;
      }
      break;
    }
  }

  // Optional ORDER BY clause
  const orderClauses: OrderClause[] = [];
  if (isWord(peek(), 'ORDER')) {
    next();
    if (!isWord(next(), 'BY')) {
      return { ok: false, code: 'syntax-error', detail: 'expected BY after ORDER' };
    }
    while (pos < tokens.length) {
      const colTok = next();
      if (!colTok || colTok.kind !== 'word') {
        return { ok: false, code: 'syntax-error', detail: 'expected column in ORDER BY' };
      }
      if (!colIndexMap.has(colTok.value.toLowerCase())) {
        return { ok: false, code: 'column-not-found', detail: colTok.value };
      }
      let desc = false;
      if (isWord(peek(), 'DESC')) {
        desc = true;
        next();
      } else if (isWord(peek(), 'ASC')) {
        next();
      }
      orderClauses.push({ column: colTok.value, desc });
      if (peek()?.kind === 'punct' && peek()?.value === ',') {
        next();
        continue;
      }
      break;
    }
  }

  // Optional LIMIT / OFFSET clause
  let limit: number | null = null;
  let offset = 0;
  if (isWord(peek(), 'LIMIT')) {
    next();
    const limTok = next();
    if (!limTok || limTok.kind !== 'number' || limTok.value < 0 || !Number.isInteger(limTok.value)) {
      return { ok: false, code: 'limit-error', detail: 'invalid LIMIT' };
    }
    limit = limTok.value;
    if (isWord(peek(), 'OFFSET')) {
      next();
      const offTok = next();
      if (!offTok || offTok.kind !== 'number' || offTok.value < 0 || !Number.isInteger(offTok.value)) {
        return { ok: false, code: 'limit-error', detail: 'invalid OFFSET' };
      }
      offset = offTok.value;
    }
  }

  if (pos < tokens.length) {
    return { ok: false, code: 'syntax-error', detail: 'unexpected trailing tokens' };
  }

  // Filter rows
  const filteredRows = table.rows.filter((row) =>
    whereConditions.every((cond) => {
      const colIdx = colIndexMap.get(cond.column.toLowerCase()) ?? -1;
      return evaluateWhere(colIdx >= 0 ? row[colIdx] : null, cond.op, cond.value);
    }),
  );

  // COUNT(*) fast path
  if (selectItems.length === 1 && selectItems[0].isCountStar) {
    const colLabel = selectItems[0].alias ?? 'COUNT(*)';
    const elapsedMs = Math.max(0, (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startMs);
    return {
      ok: true,
      columns: [colLabel],
      rows: [[filteredRows.length]],
      rowCount: 1,
      tableName: actualTableName,
      elapsedMs,
    };
  }

  // Sort rows
  const sortedRows =
    orderClauses.length === 0
      ? filteredRows
      : [...filteredRows].sort((a, b) => {
          for (const clause of orderClauses) {
            const idx = colIndexMap.get(clause.column.toLowerCase()) ?? -1;
            const cmp = compareSqliteValues(a[idx], b[idx]);
            if (cmp !== 0) return clause.desc ? -cmp : cmp;
          }
          return 0;
        });

  // Resolve projection columns
  const outColumns: string[] = [];
  const outIndices: number[] = [];
  for (const item of selectItems) {
    if (item.isStar) {
      table.columns.forEach((c, idx) => {
        outColumns.push(c.name);
        outIndices.push(idx);
      });
    } else if (item.isCountStar) {
      return { ok: false, code: 'syntax-error', detail: 'COUNT(*) cannot be mixed with columns' };
    } else {
      const idx = colIndexMap.get(item.column.toLowerCase());
      if (idx === undefined) {
        return { ok: false, code: 'column-not-found', detail: item.column };
      }
      outColumns.push(item.alias ?? table.columns[idx].name);
      outIndices.push(idx);
    }
  }

  let projected = sortedRows.map((row) => outIndices.map((idx) => row[idx]));

  if (distinct) {
    const seen = new Set<string>();
    const deduped: SqliteValue[][] = [];
    for (const r of projected) {
      const key = r
        .map((v) =>
          v === null
            ? 'N'
            : v instanceof Uint8Array
              ? 'B:' + bytesToHex(v)
              : `${typeof v}:${String(v)}`,
        )
        .join('\u0001');
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(r);
      }
    }
    projected = deduped;
  }

  const sliced =
    limit !== null ? projected.slice(offset, offset + limit) : offset > 0 ? projected.slice(offset) : projected;

  const elapsedMs = Math.max(0, (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startMs);
  return {
    ok: true,
    columns: outColumns,
    rows: sliced,
    rowCount: sliced.length,
    tableName: actualTableName,
    elapsedMs,
  };
}

/* -------------------------------------------------------------------------- */
/* Formatting, column stats & exports                                         */
/* -------------------------------------------------------------------------- */

export function bytesToHex(bytes: Uint8Array, upper = true): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return upper ? out.toUpperCase() : out;
}

export function formatBlobPreview(bytes: Uint8Array, maxBytes = 8): string {
  const slice = bytes.subarray(0, maxBytes);
  const hex = bytesToHex(slice);
  const ellipsis = bytes.length > maxBytes ? '…' : '';
  return `X'${hex}${ellipsis}' (${bytes.length} B)`;
}

export function formatCellText(value: SqliteValue): string {
  if (value === null) return '';
  if (value instanceof Uint8Array) return formatBlobPreview(value);
  return String(value);
}

export function computeColumnStats(columns: SqliteColumn[], rows: SqliteValue[][]): ColumnStat[] {
  const totalRows = rows.length;
  return columns.map((col, colIdx) => {
    let nullCount = 0;
    let blobCount = 0;
    const nums: number[] = [];
    const distinct = new Set<string>();

    for (const row of rows) {
      const v = row[colIdx] ?? null;
      if (v === null) {
        nullCount++;
        continue;
      }
      if (v instanceof Uint8Array) {
        blobCount++;
        distinct.add('B:' + bytesToHex(v));
        continue;
      }
      if (typeof v === 'number' && Number.isFinite(v)) {
        nums.push(v);
        distinct.add('N:' + v);
      } else {
        distinct.add('S:' + String(v));
      }
    }

    const min = nums.length > 0 ? nums.reduce((a, b) => (b < a ? b : a), nums[0]) : null;
    const max = nums.length > 0 ? nums.reduce((a, b) => (b > a ? b : a), nums[0]) : null;
    const sum = nums.reduce((acc, n) => acc + n, 0);
    const avg = nums.length > 0 ? sum / nums.length : null;
    const nullFraction = totalRows > 0 ? nullCount / totalRows : 0;

    return {
      name: col.name,
      declaredType: col.declaredType,
      totalRows,
      nullCount,
      nonNullFraction: totalRows > 0 ? (totalRows - nullCount) / totalRows : 0,
      nullFraction,
      distinctCount: distinct.size,
      numericCount: nums.length,
      blobCount,
      min,
      max,
      avg,
    };
  });
}

function neutralizeCsvFormula(text: string): string {
  if (/^[=+\-@\t\r]/.test(text)) {
    return "'" + text;
  }
  return text;
}

function escapeCsvCell(value: SqliteValue): string {
  if (value === null) return '';
  const raw = value instanceof Uint8Array ? `X'${bytesToHex(value)}'` : String(value);
  const safe = neutralizeCsvFormula(raw);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportToCsv(columns: string[], rows: SqliteValue[][]): string {
  const header = columns.map((c) => escapeCsvCell(c)).join(',');
  const lines = rows.map((row) => columns.map((_, idx) => escapeCsvCell(row[idx] ?? null)).join(','));
  return [header, ...lines].join('\r\n');
}

export function exportToJson(columns: string[], rows: SqliteValue[][]): string {
  const items = rows.map((row) => {
    const obj: Record<string, null | number | string | { $blobHex: string; bytes: number }> = {};
    columns.forEach((col, idx) => {
      const val = row[idx] ?? null;
      obj[col] =
        val instanceof Uint8Array
          ? { $blobHex: bytesToHex(val), bytes: val.length }
          : val;
    });
    return obj;
  });
  return JSON.stringify(items, null, 2);
}

function quoteSqlIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function toSqlLiteral(value: SqliteValue): string {
  if (value === null) return 'NULL';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }
  if (value instanceof Uint8Array) {
    return `X'${bytesToHex(value)}'`;
  }
  return `'${value.replace(/'/g, "''")}'`;
}

export function exportToSqlInserts(
  tableName: string,
  columns: string[],
  rows: SqliteValue[][],
): string {
  const quotedTable = quoteSqlIdent(tableName);
  const quotedCols = columns.map(quoteSqlIdent).join(', ');
  return rows
    .map((row) => {
      const vals = columns.map((_, idx) => toSqlLiteral(row[idx] ?? null)).join(', ');
      return `INSERT INTO ${quotedTable} (${quotedCols}) VALUES (${vals});`;
    })
    .join('\n');
}

export function exportSchemaDdl(objects: SqliteSchemaObject[]): string {
  return objects
    .filter((o) => o.sql.trim().length > 0)
    .map((o) => (o.sql.trim().endsWith(';') ? o.sql.trim() : `${o.sql.trim()};`))
    .join('\n\n');
}

/* -------------------------------------------------------------------------- */
/* Spec-compliant SQLite 3 binary builder (for sample DB & unit tests)        */
/* -------------------------------------------------------------------------- */

const utf8Encoder = new TextEncoder();

export function encodeSqliteRecord(values: SqliteValue[]): Uint8Array {
  const serialChunks: Uint8Array[] = [];
  const bodyChunks: Uint8Array[] = [];

  for (const val of values) {
    if (val === null) {
      serialChunks.push(encodeVarint(0));
    } else if (val instanceof Uint8Array) {
      serialChunks.push(encodeVarint(val.length * 2 + 12));
      bodyChunks.push(val);
    } else if (typeof val === 'string') {
      const encoded = utf8Encoder.encode(val);
      serialChunks.push(encodeVarint(encoded.length * 2 + 13));
      bodyChunks.push(encoded);
    } else if (Number.isInteger(val) && Number.isSafeInteger(val)) {
      if (val === 0) {
        serialChunks.push(encodeVarint(8));
      } else if (val === 1) {
        serialChunks.push(encodeVarint(9));
      } else if (val >= -128 && val <= 127) {
        serialChunks.push(encodeVarint(1));
        const b = new Uint8Array(1);
        new DataView(b.buffer).setInt8(0, val);
        bodyChunks.push(b);
      } else if (val >= -32768 && val <= 32767) {
        serialChunks.push(encodeVarint(2));
        const b = new Uint8Array(2);
        new DataView(b.buffer).setInt16(0, val, false);
        bodyChunks.push(b);
      } else if (val >= -8388608 && val <= 8388607) {
        serialChunks.push(encodeVarint(3));
        const u = val < 0 ? val + 0x1000000 : val;
        bodyChunks.push(new Uint8Array([(u >>> 16) & 0xff, (u >>> 8) & 0xff, u & 0xff]));
      } else if (val >= -2147483648 && val <= 2147483647) {
        serialChunks.push(encodeVarint(4));
        const b = new Uint8Array(4);
        new DataView(b.buffer).setInt32(0, val, false);
        bodyChunks.push(b);
      } else {
        serialChunks.push(encodeVarint(6));
        const b = new Uint8Array(8);
        new DataView(b.buffer).setBigInt64(0, BigInt(val), false);
        bodyChunks.push(b);
      }
    } else {
      serialChunks.push(encodeVarint(7));
      const b = new Uint8Array(8);
      new DataView(b.buffer).setFloat64(0, val, false);
      bodyChunks.push(b);
    }
  }

  const serialLen = serialChunks.reduce((acc, c) => acc + c.length, 0);
  // Header size includes its own varint length
  let headerSize = serialLen + 1;
  let hdrSizeVarint = encodeVarint(headerSize);
  while (hdrSizeVarint.length + serialLen !== headerSize) {
    headerSize = hdrSizeVarint.length + serialLen;
    hdrSizeVarint = encodeVarint(headerSize);
  }
  const bodyLen = bodyChunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(headerSize + bodyLen);
  let offset = 0;
  out.set(hdrSizeVarint, offset);
  offset += hdrSizeVarint.length;
  for (const sc of serialChunks) {
    out.set(sc, offset);
    offset += sc.length;
  }
  for (const bc of bodyChunks) {
    out.set(bc, offset);
    offset += bc.length;
  }
  return out;
}

function buildTableLeafPage(
  pageSize: number,
  isPageOne: boolean,
  records: { rowid: number; values: SqliteValue[] }[],
  allocateOverflowPage?: (data: Uint8Array) => number,
): Uint8Array {
  const page = new Uint8Array(pageSize);
  const headerOffset = isPageOne ? 100 : 0;
  const maxLocal = pageSize - 35;
  const minLocal = Math.floor(((pageSize - 12) * 32) / 255) - 23;

  let contentCursor = pageSize;
  const cellOffsets: number[] = [];

  for (const rec of records) {
    const payload = encodeSqliteRecord(rec.values);
    const pLenVar = encodeVarint(payload.length);
    const rowidVar = encodeVarint(rec.rowid);

    let localPayload: Uint8Array;
    let overflowPtr: Uint8Array | null = null;

    if (payload.length <= maxLocal || !allocateOverflowPage) {
      localPayload = payload;
    } else {
      const k = minLocal + ((payload.length - minLocal) % (pageSize - 4));
      const localSize = k <= maxLocal ? k : minLocal;
      localPayload = payload.subarray(0, localSize);
      const firstOverflow = allocateOverflowPage(payload.subarray(localSize));
      overflowPtr = new Uint8Array(4);
      writeUint32BE(overflowPtr, 0, firstOverflow);
    }

    const cellLen =
      pLenVar.length + rowidVar.length + localPayload.length + (overflowPtr ? 4 : 0);
    contentCursor -= cellLen;
    let cPos = contentCursor;
    page.set(pLenVar, cPos);
    cPos += pLenVar.length;
    page.set(rowidVar, cPos);
    cPos += rowidVar.length;
    page.set(localPayload, cPos);
    cPos += localPayload.length;
    if (overflowPtr) {
      page.set(overflowPtr, cPos);
    }
    cellOffsets.push(contentCursor);
  }

  page[headerOffset] = 0x0d; // Table leaf page
  writeUint16BE(page, headerOffset + 1, 0); // first freeblock
  writeUint16BE(page, headerOffset + 3, cellOffsets.length);
  writeUint16BE(page, headerOffset + 5, contentCursor === pageSize ? 0 : contentCursor);
  page[headerOffset + 7] = 0; // fragmented free bytes

  cellOffsets.forEach((off, idx) => {
    writeUint16BE(page, headerOffset + 8 + idx * 2, off);
  });

  return page;
}

function buildIndexLeafPage(pageSize: number, keys: SqliteValue[][]): Uint8Array {
  const page = new Uint8Array(pageSize);
  let contentCursor = pageSize;
  const cellOffsets: number[] = [];

  for (const keyVals of keys) {
    const payload = encodeSqliteRecord(keyVals);
    const pLenVar = encodeVarint(payload.length);
    contentCursor -= pLenVar.length + payload.length;
    page.set(pLenVar, contentCursor);
    page.set(payload, contentCursor + pLenVar.length);
    cellOffsets.push(contentCursor);
  }

  page[0] = 0x0a; // Index leaf page
  writeUint16BE(page, 1, 0);
  writeUint16BE(page, 3, cellOffsets.length);
  writeUint16BE(page, 5, contentCursor === pageSize ? 0 : contentCursor);
  page[7] = 0;
  cellOffsets.forEach((off, idx) => {
    writeUint16BE(page, 8 + idx * 2, off);
  });
  return page;
}

export function buildSqliteHeader(
  pageSize: number,
  totalPages: number,
  options?: {
    encodingCode?: 1 | 2 | 3;
    userVersion?: number;
    applicationId?: number;
    fileChangeCounter?: number;
    freelistTrunkPage?: number;
    freelistCount?: number;
    writeVersion?: number;
    readVersion?: number;
    sqliteVersionNumber?: number;
  },
): Uint8Array {
  const hdr = new Uint8Array(100);
  for (let i = 0; i < SQLITE_MAGIC.length; i++) {
    hdr[i] = SQLITE_MAGIC.charCodeAt(i);
  }
  writeUint16BE(hdr, 16, pageSize === 65536 ? 1 : pageSize);
  hdr[18] = options?.writeVersion ?? 1;
  hdr[19] = options?.readVersion ?? 1;
  hdr[20] = 0; // reserved space
  hdr[21] = 64; // max payload fraction
  hdr[22] = 32; // min payload fraction
  hdr[23] = 32; // leaf payload fraction
  writeUint32BE(hdr, 24, options?.fileChangeCounter ?? 7);
  writeUint32BE(hdr, 28, totalPages);
  writeUint32BE(hdr, 32, options?.freelistTrunkPage ?? 0);
  writeUint32BE(hdr, 36, options?.freelistCount ?? 0);
  writeUint32BE(hdr, 40, 6); // schema cookie
  writeUint32BE(hdr, 44, 4); // schema format
  writeUint32BE(hdr, 48, 0); // default cache size
  writeUint32BE(hdr, 52, 0); // largest root btree page
  writeUint32BE(hdr, 56, options?.encodingCode ?? 1); // UTF-8
  writeUint32BE(hdr, 60, options?.userVersion ?? 3);
  writeUint32BE(hdr, 64, 0); // incremental vacuum
  writeUint32BE(hdr, 68, options?.applicationId ?? 0x4c554d49); // "LUMI"
  writeUint32BE(hdr, 92, options?.fileChangeCounter ?? 7);
  writeUint32BE(hdr, 96, options?.sqliteVersionNumber ?? 3045000);
  return hdr;
}

/**
 * Generates a real, spec-compliant binary SQLite 3 database with 3 tables
 * (`projects`, `tasks`, `team_members`), 2 B-tree indexes, 1 view, rowid aliasing,
 * NULL values, BLOB signatures, Vietnamese/UTF-8 strings, and a genuine multi-page
 * overflow record in `projects.spec_note`.
 */
export function buildSampleSqliteDb(): Uint8Array {
  const pageSize = 4096;
  const overflowPages: Uint8Array[] = [];
  const basePageCount = 6; // p1=schema, p2=projects, p3=tasks, p4=team_members, p5=idx1, p6=idx2

  const allocateOverflow = (remaining: Uint8Array): number => {
    const chunkCapacity = pageSize - 4;
    const chunkCount = Math.ceil(remaining.length / chunkCapacity);
    const firstPageNum = basePageCount + overflowPages.length + 1;

    for (let i = 0; i < chunkCount; i++) {
      const ovPage = new Uint8Array(pageSize);
      const isLast = i === chunkCount - 1;
      const nextPageNum = isLast ? 0 : firstPageNum + i + 1;
      writeUint32BE(ovPage, 0, nextPageNum);
      const start = i * chunkCapacity;
      ovPage.set(remaining.subarray(start, Math.min(start + chunkCapacity, remaining.length)), 4);
      overflowPages.push(ovPage);
    }
    return firstPageNum;
  };

  const projectsSql =
    'CREATE TABLE "projects" (\n' +
    '  "id" INTEGER PRIMARY KEY AUTOINCREMENT,\n' +
    '  "code" TEXT NOT NULL,\n' +
    '  "name" TEXT NOT NULL,\n' +
    '  "budget_usd" REAL NOT NULL,\n' +
    '  "status" TEXT NOT NULL DEFAULT \'active\',\n' +
    '  "spec_note" TEXT,\n' +
    '  "signature" BLOB\n' +
    ')';

  const tasksSql =
    'CREATE TABLE "tasks" (\n' +
    '  "id" INTEGER PRIMARY KEY AUTOINCREMENT,\n' +
    '  "project_id" INTEGER NOT NULL,\n' +
    '  "assignee_id" INTEGER,\n' +
    '  "title" TEXT NOT NULL,\n' +
    '  "status" TEXT NOT NULL,\n' +
    '  "priority" INTEGER NOT NULL,\n' +
    '  "est_hours" REAL,\n' +
    '  "due_date" TEXT,\n' +
    '  "checksum" BLOB,\n' +
    '  FOREIGN KEY ("project_id") REFERENCES "projects"("id"),\n' +
    '  FOREIGN KEY ("assignee_id") REFERENCES "team_members"("id")\n' +
    ')';

  const membersSql =
    'CREATE TABLE "team_members" (\n' +
    '  "id" INTEGER PRIMARY KEY AUTOINCREMENT,\n' +
    '  "full_name" TEXT NOT NULL,\n' +
    '  "role" TEXT NOT NULL,\n' +
    '  "city" TEXT,\n' +
    '  "hourly_rate" REAL NOT NULL,\n' +
    '  "active" INTEGER NOT NULL DEFAULT 1\n' +
    ')';

  const idxProjectSql = 'CREATE INDEX "idx_tasks_project" ON "tasks" ("project_id")';
  const idxStatusSql = 'CREATE INDEX "idx_tasks_status" ON "tasks" ("status")';
  const viewOpenTasksSql =
    'CREATE VIEW "v_open_tasks" AS SELECT "id", "title", "status", "priority" FROM "tasks" WHERE "status" != \'done\'';

  const longOverflowNote =
    'Architecture brief: Zero-dependency SQLite3 B-tree reader with overflow page chain verification. ' +
    Array.from(
      { length: 128 },
      (_, i) => `Section ${i + 1}: Offline binary parsing keeps client databases strictly local.`,
    ).join(' ');

  const projectRows: { rowid: number; values: SqliteValue[] }[] = [
    {
      rowid: 1,
      values: [
        null,
        'PRJ-01',
        'Local Storage Engine',
        42500.5,
        'active',
        longOverflowNote,
        new Uint8Array([0x53, 0x51, 0x4c, 0x33, 0xde, 0xad, 0xbe, 0xef, 0x01, 0x02]),
      ],
    },
    {
      rowid: 2,
      values: [
        null,
        'PRJ-02',
        'Thiết kế giao diện Lumi',
        18000,
        'active',
        'Design system refresh with RTL and accessible contrast.',
        new Uint8Array([0x4c, 0x55, 0x4d, 0x49, 0x20, 0x26]),
      ],
    },
    {
      rowid: 3,
      values: [null, 'PRJ-03', 'API Gateway Audit', 12400.75, 'paused', null, null],
    },
    {
      rowid: 4,
      values: [null, 'PRJ-04', 'Mobile Offline Sync', 31200, 'active', 'CRDT delta sync spec.', null],
    },
    {
      rowid: 5,
      values: [null, 'PRJ-05', 'Legacy CSV Migration', 6800.25, 'completed', 'Archived Q3 2026.', null],
    },
  ];

  const taskRows: { rowid: number; values: SqliteValue[] }[] = [
    { rowid: 1, values: [null, 1, 1, 'Parse 100-byte SQLite header', 'done', 1, 4.5, '2026-10-02', new Uint8Array([0xa1, 0xb2, 0xc3, 0xd4])] },
    { rowid: 2, values: [null, 1, 2, 'Decode B-tree leaf & interior pages', 'done', 1, 8.0, '2026-10-08', new Uint8Array([0x11, 0x22, 0x33, 0x44, 0x55])] },
    { rowid: 3, values: [null, 1, 1, 'Follow overflow page chains', 'in_progress', 1, 6.25, '2026-11-15', null] },
    { rowid: 4, values: [null, 1, 3, 'Add safe SQL LIKE matcher', 'todo', 2, 3.0, '2026-11-22', null] },
    { rowid: 5, values: [null, 2, 4, 'Kiểm tra hiển thị RTL tiếng Ả Rập', 'in_progress', 2, 5.5, '2026-11-18', null] },
    { rowid: 6, values: [null, 2, 4, 'Refine mobile table scroll', 'done', 3, 2.5, '2026-10-20', null] },
    { rowid: 7, values: [null, 2, 2, 'Export formula-safe CSV', 'done', 2, 2.0, '2026-10-25', new Uint8Array([0x00, 0xff, 0x7e, 0x42])] },
    { rowid: 8, values: [null, 3, null, 'Review rate-limit headers', 'blocked', 1, 4.0, null, null] },
    { rowid: 9, values: [null, 4, 3, 'Benchmark IndexedDB snapshot size', 'in_progress', 2, 7.5, '2026-12-01', null] },
    { rowid: 10, values: [null, 4, 5, 'Write conflict resolution tests', 'todo', 1, 10.0, '2026-12-10', null] },
    { rowid: 11, values: [null, 5, 5, 'Validate archived UTF-8 exports', 'done', 3, 3.25, '2026-09-28', null] },
    { rowid: 12, values: [null, 1, 2, 'Document zero-WASM binary reader', 'todo', 3, null, null, null] },
  ];

  const memberRows: { rowid: number; values: SqliteValue[] }[] = [
    { rowid: 1, values: [null, 'Minh Nguyễn', 'Staff Engineer', 'Đà Nẵng', 95.0, 1] },
    { rowid: 2, values: [null, 'Elena Novak', 'Database Engineer', 'Prague', 110.5, 1] },
    { rowid: 3, values: [null, 'Kenji Sato', 'Backend Engineer', 'Osaka', 88.0, 1] },
    { rowid: 4, values: [null, 'Linh Trần', 'Product Designer', 'Hà Nội', 82.5, 1] },
    { rowid: 5, values: [null, 'Samir Haddad', 'QA Lead', null, 74.0, 0] },
  ];

  const schemaRecords: { rowid: number; values: SqliteValue[] }[] = [
    { rowid: 1, values: ['table', 'projects', 'projects', 2, projectsSql] },
    { rowid: 2, values: ['table', 'tasks', 'tasks', 3, tasksSql] },
    { rowid: 3, values: ['table', 'team_members', 'team_members', 4, membersSql] },
    { rowid: 4, values: ['index', 'idx_tasks_project', 'tasks', 5, idxProjectSql] },
    { rowid: 5, values: ['index', 'idx_tasks_status', 'tasks', 6, idxStatusSql] },
    { rowid: 6, values: ['view', 'v_open_tasks', 'v_open_tasks', 0, viewOpenTasksSql] },
  ];

  const page1 = buildTableLeafPage(pageSize, true, schemaRecords);
  const page2 = buildTableLeafPage(pageSize, false, projectRows, allocateOverflow);
  const page3 = buildTableLeafPage(pageSize, false, taskRows, allocateOverflow);
  const page4 = buildTableLeafPage(pageSize, false, memberRows, allocateOverflow);
  const page5 = buildIndexLeafPage(
    pageSize,
    taskRows.map((r) => [r.values[1], r.rowid]),
  );
  const page6 = buildIndexLeafPage(
    pageSize,
    taskRows.map((r) => [r.values[4], r.rowid]),
  );

  const totalPages = basePageCount + overflowPages.length;
  const header = buildSqliteHeader(pageSize, totalPages, {
    encodingCode: 1,
    userVersion: 3,
    applicationId: 0x4c554d49,
    fileChangeCounter: 7,
    sqliteVersionNumber: 3045000,
  });
  page1.set(header, 0);

  const file = new Uint8Array(totalPages * pageSize);
  file.set(page1, 0 * pageSize);
  file.set(page2, 1 * pageSize);
  file.set(page3, 2 * pageSize);
  file.set(page4, 3 * pageSize);
  file.set(page5, 4 * pageSize);
  file.set(page6, 5 * pageSize);
  overflowPages.forEach((ov, idx) => {
    file.set(ov, (basePageCount + idx) * pageSize);
  });

  return file;
}
