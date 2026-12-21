/**
 * Pure TypeScript columnar file inspector for Apache Parquet and Apache Arrow IPC
 * (file & stream formats). Zero React, DOM, fetch, or storage imports.
 */

export const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MiB safety cap for client-side inspection
export const MAX_FOOTER_BYTES = 16 * 1024 * 1024; // 16 MiB cap for footer metadata decoding
const MAX_THRIFT_DEPTH = 32;
const MAX_THRIFT_ITEMS = 250_000;
const MAX_THRIFT_STRING_BYTES = 2 * 1024 * 1024;
const MAX_ARROW_MESSAGES = 50_000;

export type FileFormat = 'parquet' | 'arrow-file' | 'arrow-stream';

export type InspectErrorCode =
  | 'empty'
  | 'too-large'
  | 'unrecognized-format'
  | 'truncated-footer'
  | 'invalid-footer-length'
  | 'invalid-thrift'
  | 'invalid-arrow';

export type ParquetPhysicalType =
  | 'BOOLEAN'
  | 'INT32'
  | 'INT64'
  | 'INT96'
  | 'FLOAT'
  | 'DOUBLE'
  | 'BYTE_ARRAY'
  | 'FIXED_LEN_BYTE_ARRAY';

export type ParquetRepetitionType = 'REQUIRED' | 'OPTIONAL' | 'REPEATED';

export type ParquetCodec =
  | 'UNCOMPRESSED'
  | 'SNAPPY'
  | 'GZIP'
  | 'LZO'
  | 'BROTLI'
  | 'LZ4'
  | 'ZSTD'
  | 'LZ4_RAW'
  | 'UNKNOWN';

export interface KeyValuePair {
  key: string;
  value: string;
}

export interface ParquetSchemaElement {
  name: string;
  type: ParquetPhysicalType | null;
  typeLength: number | null;
  repetitionType: ParquetRepetitionType | null;
  numChildren: number;
  convertedType: string | null;
  scale: number | null;
  precision: number | null;
  fieldId: number | null;
}

export interface SchemaTreeNode {
  name: string;
  path: string;
  depth: number;
  physicalType: string | null;
  logicalType: string | null;
  repetition: ParquetRepetitionType | null;
  nullable: boolean;
  isGroup: boolean;
  codecs: string[];
  children: SchemaTreeNode[];
}

export interface ParquetColumnChunk {
  fileOffset: number;
  physicalType: ParquetPhysicalType | null;
  encodings: string[];
  pathInSchema: string[];
  path: string;
  codec: ParquetCodec;
  numValues: number;
  totalUncompressedSize: number;
  totalCompressedSize: number;
  compressionRatio: number;
  dataPageOffset: number;
  dictionaryPageOffset: number | null;
  keyValueMetadata: KeyValuePair[];
}

export interface ParquetRowGroup {
  ordinal: number;
  numRows: number;
  totalByteSize: number;
  totalCompressedSize: number;
  fileOffset: number | null;
  columns: ParquetColumnChunk[];
}

export interface ColumnCompressionSummary {
  path: string;
  codecs: string[];
  physicalType: string;
  uncompressedBytes: number;
  compressedBytes: number;
  compressionRatio: number;
  savingsFraction: number;
  numValues: number;
}

export interface ParquetMetadata {
  format: 'parquet';
  fileName: string;
  fileSize: number;
  footerLength: number;
  version: number;
  numRows: number;
  createdBy: string | null;
  schemaElements: ParquetSchemaElement[];
  schemaTree: SchemaTreeNode[];
  leafColumns: SchemaTreeNode[];
  rowGroups: ParquetRowGroup[];
  keyValueMetadata: KeyValuePair[];
  totalUncompressedBytes: number;
  totalCompressedBytes: number;
  overallCompressionRatio: number;
  overallSavingsFraction: number;
  columnSummaries: ColumnCompressionSummary[];
}

export interface ArrowFieldInfo {
  name: string;
  nullable: boolean;
  type: string;
  metadata: KeyValuePair[];
}

export interface ArrowBlockInfo {
  offset: number;
  metaDataLength: number;
  bodyLength: number;
}

export interface ArrowMessageSummary {
  index: number;
  headerType: 'Schema' | 'DictionaryBatch' | 'RecordBatch' | 'Tensor' | 'SparseTensor' | 'Unknown';
  version: string;
  metaDataLength: number;
  bodyLength: number;
  offset: number;
}

export interface ArrowMetadata {
  format: 'arrow-file' | 'arrow-stream';
  fileName: string;
  fileSize: number;
  version: string;
  endianness: 'LITTLE' | 'BIG';
  fields: ArrowFieldInfo[];
  schemaTree: SchemaTreeNode[];
  recordBatchCount: number;
  dictionaryBatchCount: number;
  totalMetaBytes: number;
  totalBodyBytes: number;
  blocks: ArrowBlockInfo[];
  messages: ArrowMessageSummary[];
  customMetadata: KeyValuePair[];
  eosTerminated: boolean;
  footerLength: number | null;
}

export type InspectedMetadata = ParquetMetadata | ArrowMetadata;

export type InspectResult =
  | { ok: true; metadata: InspectedMetadata }
  | { ok: false; error: InspectErrorCode; detail?: string };

export type CellValue = string | number | boolean | null;
export type TabularRow = Record<string, CellValue>;

export interface TabularDataset {
  columns: string[];
  rows: TabularRow[];
  source: 'demo' | 'duckdb';
  demoId?: DemoDatasetId;
}

export type DemoDatasetId = 'ecommerce' | 'webvitals' | 'saas';

export interface HistogramBin {
  start: number;
  end: number;
  count: number;
}

export interface ValueFrequency {
  value: string;
  count: number;
  fraction: number;
}

export type InferredColumnType = 'number' | 'boolean' | 'date' | 'string' | 'mixed' | 'null';

export interface ColumnProfile {
  name: string;
  totalCount: number;
  nullCount: number;
  nonNullCount: number;
  nullFraction: number;
  distinctCount: number;
  inferredType: InferredColumnType;
  numericStats: {
    min: number;
    max: number;
    mean: number;
    median: number;
    stdDev: number;
    sum: number;
    histogram: HistogramBin[];
  } | null;
  stringStats: {
    minLength: number;
    maxLength: number;
    avgLength: number;
  } | null;
  topValues: ValueFrequency[];
}

export type ExportFormat = 'csv' | 'json' | 'json-schema' | 'sql-ddl' | 'markdown';

// ---------------------------------------------------------------------------
// Constants & enum lookup tables (parquet.thrift + Arrow Schema.fbs)
// ---------------------------------------------------------------------------

const PARQUET_MAGIC = [0x50, 0x41, 0x52, 0x31] as const; // "PAR1"
const ARROW_MAGIC = [0x41, 0x52, 0x52, 0x4f, 0x57, 0x31] as const; // "ARROW1"

const PHYSICAL_TYPES: Record<number, ParquetPhysicalType> = {
  0: 'BOOLEAN',
  1: 'INT32',
  2: 'INT64',
  3: 'INT96',
  4: 'FLOAT',
  5: 'DOUBLE',
  6: 'BYTE_ARRAY',
  7: 'FIXED_LEN_BYTE_ARRAY',
};

const REPETITION_TYPES: Record<number, ParquetRepetitionType> = {
  0: 'REQUIRED',
  1: 'OPTIONAL',
  2: 'REPEATED',
};

const CONVERTED_TYPES: Record<number, string> = {
  0: 'UTF8',
  1: 'MAP',
  2: 'MAP_KEY_VALUE',
  3: 'LIST',
  4: 'ENUM',
  5: 'DECIMAL',
  6: 'DATE',
  7: 'TIME_MILLIS',
  8: 'TIME_MICROS',
  9: 'TIMESTAMP_MILLIS',
  10: 'TIMESTAMP_MICROS',
  11: 'UINT_8',
  12: 'UINT_16',
  13: 'UINT_32',
  14: 'UINT_64',
  15: 'INT_8',
  16: 'INT_16',
  17: 'INT_32',
  18: 'INT_64',
  19: 'JSON',
  20: 'BSON',
  21: 'INTERVAL',
};

const CODEC_TYPES: Record<number, ParquetCodec> = {
  0: 'UNCOMPRESSED',
  1: 'SNAPPY',
  2: 'GZIP',
  3: 'LZO',
  4: 'BROTLI',
  5: 'LZ4',
  6: 'ZSTD',
  7: 'LZ4_RAW',
};

const CODEC_TO_ID: Record<ParquetCodec, number> = {
  UNCOMPRESSED: 0,
  SNAPPY: 1,
  GZIP: 2,
  LZO: 3,
  BROTLI: 4,
  LZ4: 5,
  ZSTD: 6,
  LZ4_RAW: 7,
  UNKNOWN: 0,
};

const PHYSICAL_TO_ID: Record<ParquetPhysicalType, number> = {
  BOOLEAN: 0,
  INT32: 1,
  INT64: 2,
  INT96: 3,
  FLOAT: 4,
  DOUBLE: 5,
  BYTE_ARRAY: 6,
  FIXED_LEN_BYTE_ARRAY: 7,
};

const REPETITION_TO_ID: Record<ParquetRepetitionType, number> = {
  REQUIRED: 0,
  OPTIONAL: 1,
  REPEATED: 2,
};

const CONVERTED_TO_ID: Record<string, number> = Object.fromEntries(
  Object.entries(CONVERTED_TYPES).map(([id, name]) => [name, Number(id)]),
);

const ENCODING_TYPES: Record<number, string> = {
  0: 'PLAIN',
  2: 'PLAIN_DICTIONARY',
  3: 'RLE',
  4: 'BIT_PACKED',
  5: 'DELTA_BINARY_PACKED',
  6: 'DELTA_LENGTH_BYTE_ARRAY',
  7: 'DELTA_BYTE_ARRAY',
  8: 'RLE_DICTIONARY',
  9: 'BYTE_STREAM_SPLIT',
};

const ARROW_VERSIONS: Record<number, string> = {
  0: 'V1',
  1: 'V2',
  2: 'V3',
  3: 'V4',
  4: 'V5',
};

const ARROW_TYPE_NAMES: Record<number, string> = {
  0: 'NONE',
  1: 'Null',
  2: 'Int',
  3: 'FloatingPoint',
  4: 'Binary',
  5: 'Utf8',
  6: 'Bool',
  7: 'Decimal',
  8: 'Date',
  9: 'Time',
  10: 'Timestamp',
  11: 'Interval',
  12: 'List',
  13: 'Struct',
  14: 'Union',
  15: 'FixedSizeBinary',
  16: 'FixedSizeList',
  17: 'Map',
  18: 'Duration',
  19: 'LargeBinary',
  20: 'LargeUtf8',
  21: 'LargeList',
  22: 'RunEndEncoded',
  23: 'BinaryView',
  24: 'Utf8View',
};

const ARROW_HEADER_TYPES: Record<number, ArrowMessageSummary['headerType']> = {
  1: 'Schema',
  2: 'DictionaryBatch',
  3: 'RecordBatch',
  4: 'Tensor',
  5: 'SparseTensor',
};

const textDecoder = new TextDecoder('utf-8', { fatal: false });
const textEncoder = new TextEncoder();

// ---------------------------------------------------------------------------
// Magic detection
// ---------------------------------------------------------------------------

function matchBytesAt(bytes: Uint8Array, offset: number, expected: readonly number[]): boolean {
  if (offset < 0 || offset + expected.length > bytes.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (bytes[offset + i] !== expected[i]) return false;
  }
  return true;
}

export function detectColumnarFormat(bytes: Uint8Array): FileFormat | null {
  if (bytes.length >= 12 && matchBytesAt(bytes, 0, PARQUET_MAGIC) && matchBytesAt(bytes, bytes.length - 4, PARQUET_MAGIC)) {
    return 'parquet';
  }
  if (bytes.length >= 18 && matchBytesAt(bytes, 0, ARROW_MAGIC) && matchBytesAt(bytes, bytes.length - 6, ARROW_MAGIC)) {
    return 'arrow-file';
  }
  if (bytes.length >= 8) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(0, true) === 0xffffffff) {
      return 'arrow-stream';
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Apache Thrift Compact Protocol Reader
// ---------------------------------------------------------------------------

const T_STOP = 0;
const T_BOOL_TRUE = 1;
const T_BOOL_FALSE = 2;
const T_BYTE = 3;
const T_I16 = 4;
const T_I32 = 5;
const T_I64 = 6;
const T_DOUBLE = 7;
const T_BINARY = 8;
const T_LIST = 9;
const T_SET = 10;
const T_MAP = 11;
const T_STRUCT = 12;

class ThriftCompactReader {
  private readonly bytes: Uint8Array;
  private readonly view: DataView;
  private offset = 0;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  private ensure(count: number): void {
    if (count < 0 || this.offset + count > this.bytes.length) {
      throw new Error('Unexpected end of Thrift buffer');
    }
  }

  readByte(): number {
    this.ensure(1);
    return this.bytes[this.offset++];
  }

  readUVarint32(): number {
    let result = 0;
    let shift = 0;
    for (let i = 0; i < 5; i++) {
      const b = this.readByte();
      result |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) return result >>> 0;
      shift += 7;
    }
    throw new Error('Thrift varint32 overflow');
  }

  readUVarint64(): bigint {
    let result = 0n;
    let shift = 0n;
    for (let i = 0; i < 10; i++) {
      const b = BigInt(this.readByte());
      result |= (b & 0x7fn) << shift;
      if ((b & 0x80n) === 0n) return result;
      shift += 7n;
    }
    throw new Error('Thrift varint64 overflow');
  }

  readI16(): number {
    return this.readI32();
  }

  readI32(): number {
    const u = this.readUVarint32();
    return (u >>> 1) ^ -(u & 1);
  }

  readI64(): bigint {
    const u = this.readUVarint64();
    return (u >> 1n) ^ -(u & 1n);
  }

  readBinary(): Uint8Array {
    const len = this.readUVarint32();
    if (len > MAX_THRIFT_STRING_BYTES) {
      throw new Error('Thrift binary length exceeds safety limit');
    }
    this.ensure(len);
    const slice = this.bytes.subarray(this.offset, this.offset + len);
    this.offset += len;
    return slice;
  }

  readString(): string {
    return textDecoder.decode(this.readBinary());
  }

  readListHeader(): { elemType: number; size: number } {
    const header = this.readByte();
    const sizeNibble = (header >> 4) & 0x0f;
    const elemType = header & 0x0f;
    const size = sizeNibble === 15 ? this.readUVarint32() : sizeNibble;
    if (size > MAX_THRIFT_ITEMS) {
      throw new Error('Thrift list size exceeds safety limit');
    }
    return { elemType, size };
  }

  readFieldHeader(lastFieldId: number): { fieldType: number; fieldId: number } {
    const byte = this.readByte();
    if (byte === T_STOP) return { fieldType: T_STOP, fieldId: 0 };
    const fieldType = byte & 0x0f;
    const delta = (byte >> 4) & 0x0f;
    const fieldId = delta === 0 ? this.readI16() : lastFieldId + delta;
    return { fieldType, fieldId };
  }

  readStruct<T>(
    depth: number,
    onField: (fieldId: number, fieldType: number, reader: ThriftCompactReader) => void,
    build: () => T,
  ): T {
    if (depth > MAX_THRIFT_DEPTH) {
      throw new Error('Thrift nesting depth exceeds safety limit');
    }
    let lastFieldId = 0;
    while (true) {
      const { fieldType, fieldId } = this.readFieldHeader(lastFieldId);
      if (fieldType === T_STOP) break;
      lastFieldId = fieldId;
      onField(fieldId, fieldType, this);
    }
    return build();
  }

  skip(fieldType: number, depth = 0): void {
    if (depth > MAX_THRIFT_DEPTH) {
      throw new Error('Thrift skip depth exceeds safety limit');
    }
    switch (fieldType) {
      case T_BOOL_TRUE:
      case T_BOOL_FALSE:
        return;
      case T_BYTE:
        this.ensure(1);
        this.offset += 1;
        return;
      case T_I16:
      case T_I32:
        this.readUVarint32();
        return;
      case T_I64:
        this.readUVarint64();
        return;
      case T_DOUBLE:
        this.ensure(8);
        this.offset += 8;
        return;
      case T_BINARY: {
        const len = this.readUVarint32();
        this.ensure(len);
        this.offset += len;
        return;
      }
      case T_LIST:
      case T_SET: {
        const { elemType, size } = this.readListHeader();
        for (let i = 0; i < size; i++) {
          this.skip(elemType, depth + 1);
        }
        return;
      }
      case T_MAP: {
        const size = this.readUVarint32();
        if (size > MAX_THRIFT_ITEMS) {
          throw new Error('Thrift map size exceeds safety limit');
        }
        if (size === 0) return;
        const types = this.readByte();
        const keyType = (types >> 4) & 0x0f;
        const valType = types & 0x0f;
        for (let i = 0; i < size; i++) {
          this.skip(keyType, depth + 1);
          this.skip(valType, depth + 1);
        }
        return;
      }
      case T_STRUCT: {
        let lastId = 0;
        while (true) {
          const { fieldType: ft, fieldId } = this.readFieldHeader(lastId);
          if (ft === T_STOP) break;
          lastId = fieldId;
          this.skip(ft, depth + 1);
        }
        return;
      }
      default:
        throw new Error(`Unsupported Thrift wire type: ${fieldType}`);
    }
  }
}

// ---------------------------------------------------------------------------
// Apache Thrift Compact Protocol Writer (for genuine PAR1 demo binaries)
// ---------------------------------------------------------------------------

class ThriftCompactWriter {
  private readonly chunks: number[] = [];
  private lastFieldIdStack: number[] = [];
  private lastFieldId = 0;

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.chunks);
  }

  private writeByte(b: number): void {
    this.chunks.push(b & 0xff);
  }

  private writeUVarint32(val: number): void {
    let u = val >>> 0;
    while (u >= 0x80) {
      this.writeByte((u & 0x7f) | 0x80);
      u >>>= 7;
    }
    this.writeByte(u);
  }

  private writeUVarint64(val: bigint): void {
    let u = BigInt.asUintN(64, val);
    while (u >= 0x80n) {
      this.writeByte(Number((u & 0x7fn) | 0x80n));
      u >>= 7n;
    }
    this.writeByte(Number(u));
  }

  beginStruct(): void {
    this.lastFieldIdStack.push(this.lastFieldId);
    this.lastFieldId = 0;
  }

  endStruct(): void {
    this.writeByte(T_STOP);
    this.lastFieldId = this.lastFieldIdStack.pop() ?? 0;
  }

  writeFieldHeader(fieldId: number, fieldType: number): void {
    const delta = fieldId - this.lastFieldId;
    if (delta > 0 && delta <= 15) {
      this.writeByte((delta << 4) | (fieldType & 0x0f));
    } else {
      this.writeByte(fieldType & 0x0f);
      this.writeI16Raw(fieldId);
    }
    this.lastFieldId = fieldId;
  }

  private writeI16Raw(val: number): void {
    const zz = ((val << 1) ^ (val >> 31)) >>> 0;
    this.writeUVarint32(zz);
  }

  writeI32(fieldId: number, val: number): void {
    this.writeFieldHeader(fieldId, T_I32);
    this.writeI32Raw(val);
  }

  writeI32Raw(val: number): void {
    const zz = ((val << 1) ^ (val >> 31)) >>> 0;
    this.writeUVarint32(zz);
  }

  writeI64(fieldId: number, val: bigint | number): void {
    this.writeFieldHeader(fieldId, T_I64);
    const n = typeof val === 'bigint' ? val : BigInt(Math.trunc(val));
    const s = BigInt.asIntN(64, n);
    const zz = BigInt.asUintN(64, (s << 1n) ^ (s >> 63n));
    this.writeUVarint64(zz);
  }

  writeString(fieldId: number, value: string): void {
    this.writeFieldHeader(fieldId, T_BINARY);
    this.writeStringRaw(value);
  }

  writeStringRaw(value: string): void {
    const encoded = textEncoder.encode(value);
    this.writeUVarint32(encoded.length);
    for (let i = 0; i < encoded.length; i++) {
      this.chunks.push(encoded[i]);
    }
  }

  writeListHeader(fieldId: number, elemType: number, size: number): void {
    this.writeFieldHeader(fieldId, T_LIST);
    if (size < 15) {
      this.writeByte((size << 4) | (elemType & 0x0f));
    } else {
      this.writeByte(0xf0 | (elemType & 0x0f));
      this.writeUVarint32(size);
    }
  }
}

// ---------------------------------------------------------------------------
// Parquet metadata decoder
// ---------------------------------------------------------------------------

function readKeyValueStruct(reader: ThriftCompactReader, depth: number): KeyValuePair {
  const state = { key: '', value: '' };
  return reader.readStruct(
    depth,
    (fieldId, fieldType, r) => {
      if (fieldId === 1 && fieldType === T_BINARY) state.key = r.readString();
      else if (fieldId === 2 && fieldType === T_BINARY) state.value = r.readString();
      else r.skip(fieldType, depth + 1);
    },
    () => state,
  );
}

function readSchemaElementStruct(reader: ThriftCompactReader, depth: number): ParquetSchemaElement {
  const state: ParquetSchemaElement = {
    name: '',
    type: null,
    typeLength: null,
    repetitionType: null,
    numChildren: 0,
    convertedType: null,
    scale: null,
    precision: null,
    fieldId: null,
  };
  return reader.readStruct(
    depth,
    (fieldId, fieldType, r) => {
      if (fieldId === 1 && fieldType === T_I32) {
        state.type = PHYSICAL_TYPES[r.readI32()] ?? null;
      } else if (fieldId === 2 && fieldType === T_I32) {
        state.typeLength = r.readI32();
      } else if (fieldId === 3 && fieldType === T_I32) {
        state.repetitionType = REPETITION_TYPES[r.readI32()] ?? null;
      } else if (fieldId === 4 && fieldType === T_BINARY) {
        state.name = r.readString();
      } else if (fieldId === 5 && fieldType === T_I32) {
        state.numChildren = Math.max(0, r.readI32());
      } else if (fieldId === 6 && fieldType === T_I32) {
        const ct = r.readI32();
        state.convertedType = CONVERTED_TYPES[ct] ?? `UNKNOWN_${ct}`;
      } else if (fieldId === 7 && fieldType === T_I32) {
        state.scale = r.readI32();
      } else if (fieldId === 8 && fieldType === T_I32) {
        state.precision = r.readI32();
      } else if (fieldId === 9 && fieldType === T_I32) {
        state.fieldId = r.readI32();
      } else {
        r.skip(fieldType, depth + 1);
      }
    },
    () => state,
  );
}

function safeBigIntToNumber(v: bigint): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function readColumnMetaDataStruct(reader: ThriftCompactReader, depth: number): ParquetColumnChunk {
  const state: ParquetColumnChunk = {
    fileOffset: 0,
    physicalType: null,
    encodings: [],
    pathInSchema: [],
    path: '',
    codec: 'UNCOMPRESSED',
    numValues: 0,
    totalUncompressedSize: 0,
    totalCompressedSize: 0,
    compressionRatio: 1,
    dataPageOffset: 0,
    dictionaryPageOffset: null,
    keyValueMetadata: [],
  };
  return reader.readStruct(
    depth,
    (fieldId, fieldType, r) => {
      if (fieldId === 1 && fieldType === T_I32) {
        state.physicalType = PHYSICAL_TYPES[r.readI32()] ?? null;
      } else if (fieldId === 2 && fieldType === T_LIST) {
        const { elemType, size } = r.readListHeader();
        for (let i = 0; i < size; i++) {
          if (elemType === T_I32) {
            const code = r.readI32();
            state.encodings.push(ENCODING_TYPES[code] ?? `ENC_${code}`);
          } else {
            r.skip(elemType, depth + 1);
          }
        }
      } else if (fieldId === 3 && fieldType === T_LIST) {
        const { elemType, size } = r.readListHeader();
        for (let i = 0; i < size; i++) {
          if (elemType === T_BINARY) state.pathInSchema.push(r.readString());
          else r.skip(elemType, depth + 1);
        }
      } else if (fieldId === 4 && fieldType === T_I32) {
        state.codec = CODEC_TYPES[r.readI32()] ?? 'UNKNOWN';
      } else if (fieldId === 5 && fieldType === T_I64) {
        state.numValues = safeBigIntToNumber(r.readI64());
      } else if (fieldId === 6 && fieldType === T_I64) {
        state.totalUncompressedSize = Math.max(0, safeBigIntToNumber(r.readI64()));
      } else if (fieldId === 7 && fieldType === T_I64) {
        state.totalCompressedSize = Math.max(0, safeBigIntToNumber(r.readI64()));
      } else if (fieldId === 8 && fieldType === T_LIST) {
        const { elemType, size } = r.readListHeader();
        for (let i = 0; i < size; i++) {
          if (elemType === T_STRUCT) state.keyValueMetadata.push(readKeyValueStruct(r, depth + 1));
          else r.skip(elemType, depth + 1);
        }
      } else if (fieldId === 9 && fieldType === T_I64) {
        state.dataPageOffset = safeBigIntToNumber(r.readI64());
      } else if (fieldId === 11 && fieldType === T_I64) {
        state.dictionaryPageOffset = safeBigIntToNumber(r.readI64());
      } else {
        r.skip(fieldType, depth + 1);
      }
    },
    () => {
      state.path = state.pathInSchema.join('.');
      state.compressionRatio =
        state.totalCompressedSize > 0
          ? state.totalUncompressedSize / state.totalCompressedSize
          : 1;
      return state;
    },
  );
}

function readColumnChunkStruct(reader: ThriftCompactReader, depth: number): ParquetColumnChunk {
  const state: { fileOffset: number; meta: ParquetColumnChunk | null } = {
    fileOffset: 0,
    meta: null,
  };
  return reader.readStruct(
    depth,
    (fieldId, fieldType, r) => {
      if (fieldId === 2 && fieldType === T_I64) {
        state.fileOffset = safeBigIntToNumber(r.readI64());
      } else if (fieldId === 3 && fieldType === T_STRUCT) {
        state.meta = readColumnMetaDataStruct(r, depth + 1);
      } else {
        r.skip(fieldType, depth + 1);
      }
    },
    () => {
      if (state.meta) {
        state.meta.fileOffset = state.fileOffset;
        return state.meta;
      }
      return {
        fileOffset: state.fileOffset,
        physicalType: null,
        encodings: [],
        pathInSchema: [],
        path: '',
        codec: 'UNCOMPRESSED',
        numValues: 0,
        totalUncompressedSize: 0,
        totalCompressedSize: 0,
        compressionRatio: 1,
        dataPageOffset: 0,
        dictionaryPageOffset: null,
        keyValueMetadata: [],
      };
    },
  );
}

function readRowGroupStruct(reader: ThriftCompactReader, index: number, depth: number): ParquetRowGroup {
  const state: ParquetRowGroup = {
    ordinal: index,
    numRows: 0,
    totalByteSize: 0,
    totalCompressedSize: 0,
    fileOffset: null,
    columns: [],
  };
  let hasExplicitCompressed = false;
  return reader.readStruct(
    depth,
    (fieldId, fieldType, r) => {
      if (fieldId === 1 && fieldType === T_LIST) {
        const { elemType, size } = r.readListHeader();
        for (let i = 0; i < size; i++) {
          if (elemType === T_STRUCT) state.columns.push(readColumnChunkStruct(r, depth + 1));
          else r.skip(elemType, depth + 1);
        }
      } else if (fieldId === 2 && fieldType === T_I64) {
        state.totalByteSize = Math.max(0, safeBigIntToNumber(r.readI64()));
      } else if (fieldId === 3 && fieldType === T_I64) {
        state.numRows = Math.max(0, safeBigIntToNumber(r.readI64()));
      } else if (fieldId === 5 && fieldType === T_I64) {
        state.fileOffset = safeBigIntToNumber(r.readI64());
      } else if (fieldId === 6 && fieldType === T_I64) {
        state.totalCompressedSize = Math.max(0, safeBigIntToNumber(r.readI64()));
        hasExplicitCompressed = true;
      } else if (fieldId === 7 && fieldType === T_I16) {
        state.ordinal = r.readI16();
      } else {
        r.skip(fieldType, depth + 1);
      }
    },
    () => {
      if (!hasExplicitCompressed && state.columns.length > 0) {
        const colSizes: number[] = state.columns.map((c) => c.totalCompressedSize);
        state.totalCompressedSize = colSizes.reduce((a, b) => a + b, 0);
      }
      if (state.totalByteSize === 0 && state.columns.length > 0) {
        const colSizes: number[] = state.columns.map((c) => c.totalUncompressedSize);
        state.totalByteSize = colSizes.reduce((a, b) => a + b, 0);
      }
      return state;
    },
  );
}

function buildParquetSchemaTree(
  elements: ParquetSchemaElement[],
  codecsByPath: Map<string, Set<string>>,
): { tree: SchemaTreeNode[]; leaves: SchemaTreeNode[] } {
  const leaves: SchemaTreeNode[] = [];
  if (elements.length === 0) return { tree: [], leaves };

  const cursor = { index: 0 };

  const consume = (parentPath: string, depth: number, isRoot: boolean): SchemaTreeNode | null => {
    if (cursor.index >= elements.length) return null;
    const el = elements[cursor.index++];
    const fullPath = isRoot ? el.name : parentPath ? `${parentPath}.${el.name}` : el.name;
    const isGroup = el.numChildren > 0 && el.type === null;
    const codecSet = codecsByPath.get(fullPath) ?? codecsByPath.get(el.name);
    const node: SchemaTreeNode = {
      name: el.name,
      path: fullPath,
      depth,
      physicalType: el.type,
      logicalType: el.convertedType
        ? el.convertedType === 'DECIMAL' && el.precision !== null
          ? `DECIMAL(${el.precision},${el.scale ?? 0})`
          : el.convertedType
        : null,
      repetition: el.repetitionType,
      nullable: el.repetitionType !== 'REQUIRED',
      isGroup,
      codecs: codecSet ? [...codecSet].sort() : [],
      children: [],
    };
    if (isGroup) {
      for (let i = 0; i < el.numChildren; i++) {
        const child = consume(isRoot ? '' : fullPath, depth + 1, false);
        if (!child) break;
        node.children.push(child);
      }
    } else {
      leaves.push(node);
    }
    return node;
  };

  const tree: SchemaTreeNode[] = [];
  while (cursor.index < elements.length) {
    const node = consume('', 0, true);
    if (!node) break;
    tree.push(node);
  }
  return { tree, leaves };
}

export function inspectParquetBytes(bytes: Uint8Array, fileName = 'file.parquet'): InspectResult {
  if (bytes.length === 0) return { ok: false, error: 'empty' };
  if (bytes.length > MAX_FILE_BYTES) return { ok: false, error: 'too-large' };
  if (
    bytes.length < 12 ||
    !matchBytesAt(bytes, 0, PARQUET_MAGIC) ||
    !matchBytesAt(bytes, bytes.length - 4, PARQUET_MAGIC)
  ) {
    return { ok: false, error: 'unrecognized-format' };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const footerLength = view.getUint32(bytes.length - 8, true);
  if (footerLength <= 0 || footerLength > MAX_FOOTER_BYTES) {
    return { ok: false, error: 'invalid-footer-length' };
  }
  const footerStart = bytes.length - 8 - footerLength;
  if (footerStart < 4) {
    return { ok: false, error: 'truncated-footer' };
  }

  const footerSlice = bytes.subarray(footerStart, bytes.length - 8);
  const reader = new ThriftCompactReader(footerSlice);

  const metaState: {
    version: number;
    schema: ParquetSchemaElement[];
    numRows: number;
    rowGroups: ParquetRowGroup[];
    keyValueMetadata: KeyValuePair[];
    createdBy: string | null;
  } = {
    version: 0,
    schema: [],
    numRows: 0,
    rowGroups: [],
    keyValueMetadata: [],
    createdBy: null,
  };

  try {
    reader.readStruct(
      0,
      (fieldId, fieldType, r) => {
        if (fieldId === 1 && fieldType === T_I32) {
          metaState.version = r.readI32();
        } else if (fieldId === 2 && fieldType === T_LIST) {
          const { elemType, size } = r.readListHeader();
          for (let i = 0; i < size; i++) {
            if (elemType === T_STRUCT) metaState.schema.push(readSchemaElementStruct(r, 1));
            else r.skip(elemType, 1);
          }
        } else if (fieldId === 3 && fieldType === T_I64) {
          metaState.numRows = Math.max(0, safeBigIntToNumber(r.readI64()));
        } else if (fieldId === 4 && fieldType === T_LIST) {
          const { elemType, size } = r.readListHeader();
          for (let i = 0; i < size; i++) {
            if (elemType === T_STRUCT) metaState.rowGroups.push(readRowGroupStruct(r, i, 1));
            else r.skip(elemType, 1);
          }
        } else if (fieldId === 5 && fieldType === T_LIST) {
          const { elemType, size } = r.readListHeader();
          for (let i = 0; i < size; i++) {
            if (elemType === T_STRUCT) metaState.keyValueMetadata.push(readKeyValueStruct(r, 1));
            else r.skip(elemType, 1);
          }
        } else if (fieldId === 6 && fieldType === T_BINARY) {
          metaState.createdBy = r.readString();
        } else {
          r.skip(fieldType, 1);
        }
      },
      () => metaState,
    );
  } catch (err) {
    return {
      ok: false,
      error: 'invalid-thrift',
      detail: err instanceof Error ? err.message : undefined,
    };
  }

  // Aggregate compression metrics per column path
  const codecsByPath = new Map<string, Set<string>>();
  const summaryMap = new Map<
    string,
    {
      codecs: Set<string>;
      physicalType: string;
      uncompressedBytes: number;
      compressedBytes: number;
      numValues: number;
    }
  >();

  let totalUncompressedBytes = 0;
  let totalCompressedBytes = 0;

  for (const rg of metaState.rowGroups) {
    for (const col of rg.columns) {
      const key = col.path || '(column)';
      let codecSet = codecsByPath.get(key);
      if (!codecSet) {
        codecSet = new Set<string>();
        codecsByPath.set(key, codecSet);
      }
      codecSet.add(col.codec);

      let agg = summaryMap.get(key);
      if (!agg) {
        agg = {
          codecs: new Set<string>(),
          physicalType: col.physicalType ?? 'UNKNOWN',
          uncompressedBytes: 0,
          compressedBytes: 0,
          numValues: 0,
        };
        summaryMap.set(key, agg);
      }
      agg.codecs.add(col.codec);
      agg.uncompressedBytes += col.totalUncompressedSize;
      agg.compressedBytes += col.totalCompressedSize;
      agg.numValues += col.numValues;

      totalUncompressedBytes += col.totalUncompressedSize;
      totalCompressedBytes += col.totalCompressedSize;
    }
  }

  const { tree: schemaTree, leaves: leafColumns } = buildParquetSchemaTree(
    metaState.schema,
    codecsByPath,
  );

  const columnSummaries: ColumnCompressionSummary[] = [...summaryMap.entries()].map(
    ([path, agg]) => {
      const ratio = agg.compressedBytes > 0 ? agg.uncompressedBytes / agg.compressedBytes : 1;
      const savings =
        agg.uncompressedBytes > 0
          ? Math.max(-10, Math.min(1, 1 - agg.compressedBytes / agg.uncompressedBytes))
          : 0;
      return {
        path,
        codecs: [...agg.codecs].sort(),
        physicalType: agg.physicalType,
        uncompressedBytes: agg.uncompressedBytes,
        compressedBytes: agg.compressedBytes,
        compressionRatio: ratio,
        savingsFraction: savings,
        numValues: agg.numValues,
      };
    },
  );

  const overallCompressionRatio =
    totalCompressedBytes > 0 ? totalUncompressedBytes / totalCompressedBytes : 1;
  const overallSavingsFraction =
    totalUncompressedBytes > 0
      ? Math.max(-10, Math.min(1, 1 - totalCompressedBytes / totalUncompressedBytes))
      : 0;

  return {
    ok: true,
    metadata: {
      format: 'parquet',
      fileName,
      fileSize: bytes.length,
      footerLength,
      version: metaState.version,
      numRows: metaState.numRows,
      createdBy: metaState.createdBy,
      schemaElements: metaState.schema,
      schemaTree,
      leafColumns,
      rowGroups: metaState.rowGroups,
      keyValueMetadata: metaState.keyValueMetadata,
      totalUncompressedBytes,
      totalCompressedBytes,
      overallCompressionRatio,
      overallSavingsFraction,
      columnSummaries,
    },
  };
}

// ---------------------------------------------------------------------------
// Apache Arrow IPC File & Stream Inspector (FlatBuffers reader)
// ---------------------------------------------------------------------------

function fbFieldPos(view: DataView, tablePos: number, fieldIndex: number): number | null {
  if (tablePos < 0 || tablePos + 4 > view.byteLength) return null;
  const vtableRel = view.getInt32(tablePos, true);
  const vtablePos = tablePos - vtableRel;
  if (vtablePos < 0 || vtablePos + 4 > view.byteLength) return null;
  const vtableSize = view.getUint16(vtablePos, true);
  const entryOffset = 4 + fieldIndex * 2;
  if (entryOffset + 2 > vtableSize || vtablePos + entryOffset + 2 > view.byteLength) return null;
  const fieldRel = view.getUint16(vtablePos + entryOffset, true);
  if (fieldRel === 0) return null;
  const abs = tablePos + fieldRel;
  return abs < view.byteLength ? abs : null;
}

function fbReadString(bytes: Uint8Array, view: DataView, slotPos: number): string {
  if (slotPos + 4 > view.byteLength) return '';
  const strPos = slotPos + view.getUint32(slotPos, true);
  if (strPos + 4 > view.byteLength) return '';
  const len = view.getUint32(strPos, true);
  if (len > MAX_THRIFT_STRING_BYTES || strPos + 4 + len > view.byteLength) return '';
  return textDecoder.decode(bytes.subarray(strPos + 4, strPos + 4 + len));
}

function fbReadVector(view: DataView, slotPos: number): { start: number; length: number } | null {
  if (slotPos + 4 > view.byteLength) return null;
  const vecPos = slotPos + view.getUint32(slotPos, true);
  if (vecPos + 4 > view.byteLength) return null;
  const length = view.getUint32(vecPos, true);
  if (length > MAX_THRIFT_ITEMS) return null;
  return { start: vecPos + 4, length };
}

function fbReadKeyValueVector(bytes: Uint8Array, view: DataView, tablePos: number, fieldIdx: number): KeyValuePair[] {
  const slot = fbFieldPos(view, tablePos, fieldIdx);
  if (slot === null) return [];
  const vec = fbReadVector(view, slot);
  if (!vec) return [];
  const out: KeyValuePair[] = [];
  for (let i = 0; i < vec.length; i++) {
    const elemSlot = vec.start + i * 4;
    if (elemSlot + 4 > view.byteLength) break;
    const kvPos = elemSlot + view.getUint32(elemSlot, true);
    const keySlot = fbFieldPos(view, kvPos, 0);
    const valSlot = fbFieldPos(view, kvPos, 1);
    const key = keySlot !== null ? fbReadString(bytes, view, keySlot) : '';
    const value = valSlot !== null ? fbReadString(bytes, view, valSlot) : '';
    if (key || value) out.push({ key, value });
  }
  return out;
}

function fbReadSchemaTable(
  bytes: Uint8Array,
  view: DataView,
  schemaPos: number,
): { endianness: 'LITTLE' | 'BIG'; fields: ArrowFieldInfo[]; customMetadata: KeyValuePair[] } {
  const endianSlot = fbFieldPos(view, schemaPos, 0);
  const endianVal = endianSlot !== null && endianSlot + 2 <= view.byteLength ? view.getInt16(endianSlot, true) : 0;
  const endianness: 'LITTLE' | 'BIG' = endianVal === 1 ? 'BIG' : 'LITTLE';

  const fields: ArrowFieldInfo[] = [];
  const fieldsSlot = fbFieldPos(view, schemaPos, 1);
  if (fieldsSlot !== null) {
    const vec = fbReadVector(view, fieldsSlot);
    if (vec) {
      for (let i = 0; i < vec.length; i++) {
        const elemSlot = vec.start + i * 4;
        if (elemSlot + 4 > view.byteLength) break;
        const fieldPos = elemSlot + view.getUint32(elemSlot, true);
        const nameSlot = fbFieldPos(view, fieldPos, 0);
        const nullableSlot = fbFieldPos(view, fieldPos, 1);
        const typeTypeSlot = fbFieldPos(view, fieldPos, 2);

        const name = nameSlot !== null ? fbReadString(bytes, view, nameSlot) : `field_${i}`;
        const nullable =
          nullableSlot !== null && nullableSlot < view.byteLength
            ? view.getUint8(nullableSlot) !== 0
            : true;
        const typeId =
          typeTypeSlot !== null && typeTypeSlot < view.byteLength
            ? view.getUint8(typeTypeSlot)
            : 0;
        const metadata = fbReadKeyValueVector(bytes, view, fieldPos, 5);
        fields.push({
          name,
          nullable,
          type: ARROW_TYPE_NAMES[typeId] ?? `Type_${typeId}`,
          metadata,
        });
      }
    }
  }

  const customMetadata = fbReadKeyValueVector(bytes, view, schemaPos, 2);
  return { endianness, fields, customMetadata };
}

function buildArrowSchemaTree(fields: ArrowFieldInfo[]): SchemaTreeNode[] {
  return fields.map((f) => ({
    name: f.name,
    path: f.name,
    depth: 0,
    physicalType: f.type,
    logicalType: f.nullable ? 'NULLABLE' : 'NOT NULL',
    repetition: f.nullable ? 'OPTIONAL' : 'REQUIRED',
    nullable: f.nullable,
    isGroup: false,
    codecs: [],
    children: [],
  }));
}

function align8(n: number): number {
  const rem = n % 8;
  return rem === 0 ? n : n + (8 - rem);
}

function inspectArrowIpcFile(bytes: Uint8Array, fileName: string): InspectResult {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const footerLength = view.getUint32(bytes.length - 10, true);
  if (footerLength <= 0 || footerLength > MAX_FOOTER_BYTES) {
    return { ok: false, error: 'invalid-footer-length' };
  }
  const footerStart = bytes.length - 10 - footerLength;
  if (footerStart < 8) {
    return { ok: false, error: 'truncated-footer' };
  }

  const footerBytes = bytes.subarray(footerStart, bytes.length - 10);
  const fb = new DataView(footerBytes.buffer, footerBytes.byteOffset, footerBytes.byteLength);
  if (fb.byteLength < 8) return { ok: false, error: 'invalid-arrow' };

  const rootOffset = fb.getUint32(0, true);
  if (rootOffset >= fb.byteLength) return { ok: false, error: 'invalid-arrow' };

  const versionSlot = fbFieldPos(fb, rootOffset, 0);
  const versionId = versionSlot !== null && versionSlot + 2 <= fb.byteLength ? fb.getInt16(versionSlot, true) : 4;
  const version = ARROW_VERSIONS[versionId] ?? `V${versionId + 1}`;

  let endianness: 'LITTLE' | 'BIG' = 'LITTLE';
  let fields: ArrowFieldInfo[] = [];
  let customMetadata: KeyValuePair[] = [];

  const schemaSlot = fbFieldPos(fb, rootOffset, 1);
  if (schemaSlot !== null && schemaSlot + 4 <= fb.byteLength) {
    const schemaPos = schemaSlot + fb.getUint32(schemaSlot, true);
    const parsedSchema = fbReadSchemaTable(footerBytes, fb, schemaPos);
    endianness = parsedSchema.endianness;
    fields = parsedSchema.fields;
    customMetadata = parsedSchema.customMetadata;
  }

  const readBlocks = (fieldIdx: number): ArrowBlockInfo[] => {
    const slot = fbFieldPos(fb, rootOffset, fieldIdx);
    if (slot === null) return [];
    const vec = fbReadVector(fb, slot);
    if (!vec) return [];
    const blocks: ArrowBlockInfo[] = [];
    for (let i = 0; i < vec.length; i++) {
      const bPos = vec.start + i * 24;
      if (bPos + 24 > fb.byteLength) break;
      const offset = safeBigIntToNumber(fb.getBigInt64(bPos, true));
      const metaDataLength = fb.getInt32(bPos + 8, true);
      const bodyLength = safeBigIntToNumber(fb.getBigInt64(bPos + 16, true));
      blocks.push({ offset, metaDataLength, bodyLength });
    }
    return blocks;
  };

  const dictBlocks = readBlocks(2);
  const batchBlocks = readBlocks(3);
  const footerMeta = fbReadKeyValueVector(footerBytes, fb, rootOffset, 4);
  const allMeta = [...customMetadata, ...footerMeta];

  const allBlocks = [...dictBlocks, ...batchBlocks];
  const totalMetaBytes = allBlocks.reduce((acc, b) => acc + Math.max(0, b.metaDataLength), 0);
  const totalBodyBytes = allBlocks.reduce((acc, b) => acc + Math.max(0, b.bodyLength), 0);

  const messages: ArrowMessageSummary[] = [
    ...dictBlocks.map((b, i) => ({
      index: i,
      headerType: 'DictionaryBatch' as const,
      version,
      metaDataLength: b.metaDataLength,
      bodyLength: b.bodyLength,
      offset: b.offset,
    })),
    ...batchBlocks.map((b, i) => ({
      index: dictBlocks.length + i,
      headerType: 'RecordBatch' as const,
      version,
      metaDataLength: b.metaDataLength,
      bodyLength: b.bodyLength,
      offset: b.offset,
    })),
  ];

  return {
    ok: true,
    metadata: {
      format: 'arrow-file',
      fileName,
      fileSize: bytes.length,
      version,
      endianness,
      fields,
      schemaTree: buildArrowSchemaTree(fields),
      recordBatchCount: batchBlocks.length,
      dictionaryBatchCount: dictBlocks.length,
      totalMetaBytes,
      totalBodyBytes,
      blocks: allBlocks,
      messages,
      customMetadata: allMeta,
      eosTerminated: false,
      footerLength,
    },
  };
}

function inspectArrowIpcStream(bytes: Uint8Array, fileName: string): InspectResult {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;
  let version = 'V5';
  let endianness: 'LITTLE' | 'BIG' = 'LITTLE';
  let fields: ArrowFieldInfo[] = [];
  let customMetadata: KeyValuePair[] = [];
  let recordBatchCount = 0;
  let dictionaryBatchCount = 0;
  let totalMetaBytes = 0;
  let totalBodyBytes = 0;
  let eosTerminated = false;
  const messages: ArrowMessageSummary[] = [];

  for (let i = 0; i < MAX_ARROW_MESSAGES && offset + 8 <= bytes.length; i++) {
    const marker = view.getUint32(offset, true);
    if (marker !== 0xffffffff) break;
    const metaLen = view.getUint32(offset + 4, true);
    if (metaLen === 0) {
      eosTerminated = true;
      break;
    }
    const metaStart = offset + 8;
    if (metaLen > MAX_FOOTER_BYTES || metaStart + metaLen > bytes.length) {
      return { ok: false, error: 'invalid-arrow', detail: 'Truncated Arrow IPC message' };
    }
    const msgBytes = bytes.subarray(metaStart, metaStart + metaLen);
    const fb = new DataView(msgBytes.buffer, msgBytes.byteOffset, msgBytes.byteLength);
    if (fb.byteLength < 8) return { ok: false, error: 'invalid-arrow' };

    const rootOffset = fb.getUint32(0, true);
    if (rootOffset >= fb.byteLength) return { ok: false, error: 'invalid-arrow' };

    const vSlot = fbFieldPos(fb, rootOffset, 0);
    const vId = vSlot !== null && vSlot + 2 <= fb.byteLength ? fb.getInt16(vSlot, true) : 4;
    const msgVersion = ARROW_VERSIONS[vId] ?? `V${vId + 1}`;
    if (i === 0) version = msgVersion;

    const htSlot = fbFieldPos(fb, rootOffset, 1);
    const htId = htSlot !== null && htSlot < fb.byteLength ? fb.getUint8(htSlot) : 0;
    const headerType = ARROW_HEADER_TYPES[htId] ?? 'Unknown';

    const bodySlot = fbFieldPos(fb, rootOffset, 3);
    const bodyLength =
      bodySlot !== null && bodySlot + 8 <= fb.byteLength
        ? Math.max(0, safeBigIntToNumber(fb.getBigInt64(bodySlot, true)))
        : 0;

    if (headerType === 'Schema') {
      const hSlot = fbFieldPos(fb, rootOffset, 2);
      if (hSlot !== null && hSlot + 4 <= fb.byteLength) {
        const schemaPos = hSlot + fb.getUint32(hSlot, true);
        const parsedSchema = fbReadSchemaTable(msgBytes, fb, schemaPos);
        endianness = parsedSchema.endianness;
        fields = parsedSchema.fields;
        customMetadata = parsedSchema.customMetadata;
      }
    } else if (headerType === 'RecordBatch') {
      recordBatchCount++;
    } else if (headerType === 'DictionaryBatch') {
      dictionaryBatchCount++;
    }

    totalMetaBytes += metaLen;
    totalBodyBytes += bodyLength;
    messages.push({
      index: i,
      headerType,
      version: msgVersion,
      metaDataLength: metaLen,
      bodyLength,
      offset,
    });

    offset = metaStart + align8(metaLen) + align8(bodyLength);
  }

  if (messages.length === 0) {
    return { ok: false, error: 'invalid-arrow', detail: 'No Arrow IPC messages found' };
  }

  return {
    ok: true,
    metadata: {
      format: 'arrow-stream',
      fileName,
      fileSize: bytes.length,
      version,
      endianness,
      fields,
      schemaTree: buildArrowSchemaTree(fields),
      recordBatchCount,
      dictionaryBatchCount,
      totalMetaBytes,
      totalBodyBytes,
      blocks: [],
      messages,
      customMetadata,
      eosTerminated,
      footerLength: null,
    },
  };
}

export function inspectColumnarBytes(bytes: Uint8Array, fileName = 'file'): InspectResult {
  if (bytes.length === 0) return { ok: false, error: 'empty' };
  if (bytes.length > MAX_FILE_BYTES) return { ok: false, error: 'too-large' };
  const format = detectColumnarFormat(bytes);
  if (!format) return { ok: false, error: 'unrecognized-format' };
  if (format === 'parquet') return inspectParquetBytes(bytes, fileName);
  if (format === 'arrow-file') return inspectArrowIpcFile(bytes, fileName);
  return inspectArrowIpcStream(bytes, fileName);
}

// ---------------------------------------------------------------------------
// Genuine minimal PAR1 binary builder (used for demo datasets & round-trip tests)
// ---------------------------------------------------------------------------

export interface BuildParquetSpec {
  version?: number;
  numRows: number;
  createdBy: string;
  keyValueMetadata?: KeyValuePair[];
  rootName?: string;
  schema: Array<{
    name: string;
    physicalType: ParquetPhysicalType;
    repetitionType: ParquetRepetitionType;
    convertedType?: string;
    scale?: number;
    precision?: number;
  }>;
  rowGroups: Array<{
    numRows: number;
    columns: Array<{
      name: string;
      physicalType: ParquetPhysicalType;
      codec: ParquetCodec;
      encodings?: string[];
      numValues: number;
      uncompressedBytes: number;
      compressedBytes: number;
    }>;
  }>;
}

export function buildDemoParquetBytes(spec: BuildParquetSpec): Uint8Array {
  const w = new ThriftCompactWriter();
  w.beginStruct();

  // 1: version
  w.writeI32(1, spec.version ?? 2);

  // 2: schema (root group + leaf columns)
  w.writeListHeader(2, T_STRUCT, 1 + spec.schema.length);
  // Root SchemaElement
  w.beginStruct();
  w.writeString(4, spec.rootName ?? 'schema');
  w.writeI32(5, spec.schema.length);
  w.endStruct();

  for (const col of spec.schema) {
    w.beginStruct();
    w.writeI32(1, PHYSICAL_TO_ID[col.physicalType]);
    w.writeI32(3, REPETITION_TO_ID[col.repetitionType]);
    w.writeString(4, col.name);
    if (col.convertedType && CONVERTED_TO_ID[col.convertedType] !== undefined) {
      w.writeI32(6, CONVERTED_TO_ID[col.convertedType]);
    }
    if (col.scale !== undefined) w.writeI32(7, col.scale);
    if (col.precision !== undefined) w.writeI32(8, col.precision);
    w.endStruct();
  }

  // 3: num_rows
  w.writeI64(3, spec.numRows);

  // 4: row_groups
  w.writeListHeader(4, T_STRUCT, spec.rowGroups.length);
  let runningOffset = 4;
  for (let rgIdx = 0; rgIdx < spec.rowGroups.length; rgIdx++) {
    const rg = spec.rowGroups[rgIdx];
    const rgStartOffset = runningOffset;
    w.beginStruct();
    w.writeListHeader(1, T_STRUCT, rg.columns.length);

    let rgUncompressed = 0;
    let rgCompressed = 0;

    for (const col of rg.columns) {
      rgUncompressed += col.uncompressedBytes;
      rgCompressed += col.compressedBytes;

      w.beginStruct(); // ColumnChunk
      w.writeI64(2, runningOffset); // file_offset
      w.writeFieldHeader(3, T_STRUCT); // meta_data
      w.beginStruct(); // ColumnMetaData
      w.writeI32(1, PHYSICAL_TO_ID[col.physicalType]);
      const encs = col.encodings ?? ['RLE_DICTIONARY', 'PLAIN', 'RLE'];
      w.writeListHeader(2, T_I32, encs.length);
      for (const enc of encs) {
        const entry = Object.entries(ENCODING_TYPES).find(([, name]) => name === enc);
        w.writeI32Raw(entry ? Number(entry[0]) : 0);
      }
      w.writeListHeader(3, T_BINARY, 1);
      w.writeStringRaw(col.name);
      w.writeI32(4, CODEC_TO_ID[col.codec]);
      w.writeI64(5, col.numValues);
      w.writeI64(6, col.uncompressedBytes);
      w.writeI64(7, col.compressedBytes);
      w.writeI64(9, runningOffset);
      w.endStruct(); // ColumnMetaData
      w.endStruct(); // ColumnChunk

      runningOffset += col.compressedBytes;
    }

    w.writeI64(2, rgUncompressed); // total_byte_size
    w.writeI64(3, rg.numRows); // num_rows
    w.writeI64(5, rgStartOffset); // file_offset
    w.writeI64(6, rgCompressed); // total_compressed_size
    w.writeFieldHeader(7, T_I16); // ordinal
    w.writeI32Raw(rgIdx);
    w.endStruct(); // RowGroup
  }

  // 5: key_value_metadata
  if (spec.keyValueMetadata && spec.keyValueMetadata.length > 0) {
    w.writeListHeader(5, T_STRUCT, spec.keyValueMetadata.length);
    for (const kv of spec.keyValueMetadata) {
      w.beginStruct();
      w.writeString(1, kv.key);
      w.writeString(2, kv.value);
      w.endStruct();
    }
  }

  // 6: created_by
  w.writeString(6, spec.createdBy);
  w.endStruct();

  const footerBytes = w.toUint8Array();
  const out = new Uint8Array(4 + footerBytes.length + 4 + 4);
  out.set(PARQUET_MAGIC, 0);
  out.set(footerBytes, 4);
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
  view.setUint32(4 + footerBytes.length, footerBytes.length, true);
  out.set(PARQUET_MAGIC, 4 + footerBytes.length + 4);
  return out;
}

// ---------------------------------------------------------------------------
// Deterministic demo datasets (3 realistic analytics schemas)
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

export interface DemoBundle {
  id: DemoDatasetId;
  fileName: string;
  dataset: TabularDataset;
  parquetBytes: Uint8Array;
  metadata: ParquetMetadata;
}

export function buildDemoBundle(id: DemoDatasetId): DemoBundle {
  const rowCount = 120;

  if (id === 'ecommerce') {
    const rng = mulberry32(196001);
    const regions = ['NA-East', 'NA-West', 'EU-Central', 'APAC-SG', 'APAC-JP'] as const;
    const channels = ['Web', 'iOS', 'Android', 'Partner'] as const;
    const categories = ['Electronics', 'Apparel', 'Home', 'Sports', 'Books'] as const;
    const columns = [
      'order_id',
      'order_date',
      'region',
      'channel',
      'category',
      'units',
      'unit_price_usd',
      'revenue_usd',
      'returned',
    ];
    const rows: TabularRow[] = [];
    for (let i = 0; i < rowCount; i++) {
      const day = 1 + (i % 28);
      const month = 1 + Math.floor(i / 40);
      const units = 1 + Math.floor(rng() * 8);
      const price = Math.round((14 + rng() * 240) * 100) / 100;
      const revenue = Math.round(units * price * 100) / 100;
      const returned = rng() < 0.08;
      rows.push({
        order_id: `ORD-${String(10001 + i)}`,
        order_date: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        region: pick(rng, regions),
        channel: pick(rng, channels),
        category: rng() < 0.04 ? null : pick(rng, categories),
        units,
        unit_price_usd: price,
        revenue_usd: revenue,
        returned,
      });
    }

    const spec: BuildParquetSpec = {
      version: 2,
      numRows: 240000,
      createdBy: 'parquet-cpp-arrow version 17.0.0',
      rootName: 'orders_schema',
      keyValueMetadata: [
        { key: 'dataset.domain', value: 'ecommerce_orders' },
        { key: 'dataset.partition', value: 'quarter=2026-Q1' },
        { key: 'writer.engine', value: 'DuckDB 1.2' },
        { key: 'note', value: 'Demo footer with 120 sample rows in grid' },
      ],
      schema: [
        { name: 'order_id', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
        { name: 'order_date', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
        { name: 'region', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
        { name: 'channel', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
        { name: 'category', physicalType: 'BYTE_ARRAY', repetitionType: 'OPTIONAL', convertedType: 'UTF8' },
        { name: 'units', physicalType: 'INT32', repetitionType: 'REQUIRED' },
        { name: 'unit_price_usd', physicalType: 'DOUBLE', repetitionType: 'REQUIRED' },
        { name: 'revenue_usd', physicalType: 'DOUBLE', repetitionType: 'REQUIRED' },
        { name: 'returned', physicalType: 'BOOLEAN', repetitionType: 'REQUIRED' },
      ],
      rowGroups: [
        {
          numRows: 120000,
          columns: [
            { name: 'order_id', physicalType: 'BYTE_ARRAY', codec: 'ZSTD', numValues: 120000, uncompressedBytes: 1680000, compressedBytes: 642000 },
            { name: 'order_date', physicalType: 'BYTE_ARRAY', codec: 'ZSTD', numValues: 120000, uncompressedBytes: 1200000, compressedBytes: 98000 },
            { name: 'region', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 120000, uncompressedBytes: 960000, compressedBytes: 84000 },
            { name: 'channel', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 120000, uncompressedBytes: 720000, compressedBytes: 62000 },
            { name: 'category', physicalType: 'BYTE_ARRAY', codec: 'ZSTD', numValues: 120000, uncompressedBytes: 1080000, compressedBytes: 112000 },
            { name: 'units', physicalType: 'INT32', codec: 'UNCOMPRESSED', numValues: 120000, uncompressedBytes: 480000, compressedBytes: 480000 },
            { name: 'unit_price_usd', physicalType: 'DOUBLE', codec: 'ZSTD', numValues: 120000, uncompressedBytes: 960000, compressedBytes: 534000 },
            { name: 'revenue_usd', physicalType: 'DOUBLE', codec: 'GZIP', numValues: 120000, uncompressedBytes: 960000, compressedBytes: 498000 },
            { name: 'returned', physicalType: 'BOOLEAN', codec: 'SNAPPY', numValues: 120000, uncompressedBytes: 120000, compressedBytes: 24000 },
          ],
        },
        {
          numRows: 120000,
          columns: [
            { name: 'order_id', physicalType: 'BYTE_ARRAY', codec: 'ZSTD', numValues: 120000, uncompressedBytes: 1680000, compressedBytes: 635000 },
            { name: 'order_date', physicalType: 'BYTE_ARRAY', codec: 'ZSTD', numValues: 120000, uncompressedBytes: 1200000, compressedBytes: 95000 },
            { name: 'region', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 120000, uncompressedBytes: 960000, compressedBytes: 81000 },
            { name: 'channel', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 120000, uncompressedBytes: 720000, compressedBytes: 60000 },
            { name: 'category', physicalType: 'BYTE_ARRAY', codec: 'ZSTD', numValues: 120000, uncompressedBytes: 1080000, compressedBytes: 109000 },
            { name: 'units', physicalType: 'INT32', codec: 'UNCOMPRESSED', numValues: 120000, uncompressedBytes: 480000, compressedBytes: 480000 },
            { name: 'unit_price_usd', physicalType: 'DOUBLE', codec: 'ZSTD', numValues: 120000, uncompressedBytes: 960000, compressedBytes: 528000 },
            { name: 'revenue_usd', physicalType: 'DOUBLE', codec: 'GZIP', numValues: 120000, uncompressedBytes: 960000, compressedBytes: 492000 },
            { name: 'returned', physicalType: 'BOOLEAN', codec: 'SNAPPY', numValues: 120000, uncompressedBytes: 120000, compressedBytes: 22000 },
          ],
        },
      ],
    };
    const parquetBytes = buildDemoParquetBytes(spec);
    const decoded = inspectParquetBytes(parquetBytes, 'ecommerce_orders_demo.parquet');
    if (!decoded.ok || decoded.metadata.format !== 'parquet') {
      throw new Error('Failed to decode generated ecommerce demo parquet metadata');
    }
    return {
      id,
      fileName: 'ecommerce_orders_demo.parquet',
      dataset: { columns, rows, source: 'demo', demoId: id },
      parquetBytes,
      metadata: decoded.metadata,
    };
  }

  if (id === 'webvitals') {
    const rng = mulberry32(196002);
    const routes = ['/', '/pricing', '/docs/quickstart', '/checkout', '/blog/release'] as const;
    const devices = ['Desktop', 'Mobile', 'Tablet'] as const;
    const countries = ['US', 'VN', 'DE', 'JP', 'GB', 'FR', 'BR'] as const;
    const statuses = [200, 200, 200, 200, 304, 404, 500] as const;
    const columns = ['event_id', 'route', 'device', 'country', 'lcp_ms', 'inp_ms', 'cls', 'http_status'];
    const rows: TabularRow[] = [];
    for (let i = 0; i < rowCount; i++) {
      const device = pick(rng, devices);
      const isMobile = device === 'Mobile';
      const lcp = Math.round((isMobile ? 1150 : 680) + rng() * (isMobile ? 2100 : 1400));
      const inp = Math.round((isMobile ? 75 : 32) + rng() * (isMobile ? 240 : 110));
      const cls = Math.round(rng() * 0.24 * 1000) / 1000;
      rows.push({
        event_id: `WV-${String(50001 + i)}`,
        route: pick(rng, routes),
        device,
        country: rng() < 0.03 ? null : pick(rng, countries),
        lcp_ms: lcp,
        inp_ms: inp,
        cls,
        http_status: pick(rng, statuses),
      });
    }

    const spec: BuildParquetSpec = {
      version: 2,
      numRows: 480000,
      createdBy: 'pyarrow 18.1.0',
      rootName: 'web_vitals_schema',
      keyValueMetadata: [
        { key: 'dataset.domain', value: 'core_web_vitals' },
        { key: 'sampling.rate', value: '0.25' },
        { key: 'note', value: 'Demo footer with 120 sample rows in grid' },
      ],
      schema: [
        { name: 'event_id', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
        { name: 'route', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
        { name: 'device', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
        { name: 'country', physicalType: 'BYTE_ARRAY', repetitionType: 'OPTIONAL', convertedType: 'UTF8' },
        { name: 'lcp_ms', physicalType: 'INT32', repetitionType: 'REQUIRED' },
        { name: 'inp_ms', physicalType: 'INT32', repetitionType: 'REQUIRED' },
        { name: 'cls', physicalType: 'FLOAT', repetitionType: 'REQUIRED' },
        { name: 'http_status', physicalType: 'INT32', repetitionType: 'REQUIRED' },
      ],
      rowGroups: [
        {
          numRows: 240000,
          columns: [
            { name: 'event_id', physicalType: 'BYTE_ARRAY', codec: 'ZSTD', numValues: 240000, uncompressedBytes: 2400000, compressedBytes: 910000 },
            { name: 'route', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 240000, uncompressedBytes: 3120000, compressedBytes: 215000 },
            { name: 'device', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 240000, uncompressedBytes: 1440000, compressedBytes: 76000 },
            { name: 'country', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 240000, uncompressedBytes: 480000, compressedBytes: 64000 },
            { name: 'lcp_ms', physicalType: 'INT32', codec: 'ZSTD', numValues: 240000, uncompressedBytes: 960000, compressedBytes: 410000 },
            { name: 'inp_ms', physicalType: 'INT32', codec: 'ZSTD', numValues: 240000, uncompressedBytes: 960000, compressedBytes: 332000 },
            { name: 'cls', physicalType: 'FLOAT', codec: 'BROTLI', numValues: 240000, uncompressedBytes: 960000, compressedBytes: 298000 },
            { name: 'http_status', physicalType: 'INT32', codec: 'SNAPPY', numValues: 240000, uncompressedBytes: 960000, compressedBytes: 54000 },
          ],
        },
        {
          numRows: 240000,
          columns: [
            { name: 'event_id', physicalType: 'BYTE_ARRAY', codec: 'ZSTD', numValues: 240000, uncompressedBytes: 2400000, compressedBytes: 902000 },
            { name: 'route', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 240000, uncompressedBytes: 3120000, compressedBytes: 209000 },
            { name: 'device', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 240000, uncompressedBytes: 1440000, compressedBytes: 74000 },
            { name: 'country', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 240000, uncompressedBytes: 480000, compressedBytes: 62000 },
            { name: 'lcp_ms', physicalType: 'INT32', codec: 'ZSTD', numValues: 240000, uncompressedBytes: 960000, compressedBytes: 405000 },
            { name: 'inp_ms', physicalType: 'INT32', codec: 'ZSTD', numValues: 240000, uncompressedBytes: 960000, compressedBytes: 326000 },
            { name: 'cls', physicalType: 'FLOAT', codec: 'BROTLI', numValues: 240000, uncompressedBytes: 960000, compressedBytes: 292000 },
            { name: 'http_status', physicalType: 'INT32', codec: 'SNAPPY', numValues: 240000, uncompressedBytes: 960000, compressedBytes: 52000 },
          ],
        },
      ],
    };
    const parquetBytes = buildDemoParquetBytes(spec);
    const decoded = inspectParquetBytes(parquetBytes, 'web_vitals_telemetry_demo.parquet');
    if (!decoded.ok || decoded.metadata.format !== 'parquet') {
      throw new Error('Failed to decode generated webvitals demo parquet metadata');
    }
    return {
      id,
      fileName: 'web_vitals_telemetry_demo.parquet',
      dataset: { columns, rows, source: 'demo', demoId: id },
      parquetBytes,
      metadata: decoded.metadata,
    };
  }

  // saas
  const rng = mulberry32(196003);
  const plans = ['Starter', 'Growth', 'Pro', 'Enterprise'] as const;
  const eventTypes = ['new', 'expansion', 'renewal', 'contraction', 'churn'] as const;
  const months = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'] as const;
  const columns = ['account_id', 'month', 'plan', 'event_type', 'seats', 'mrr_delta_usd', 'churn_risk'];
  const rows: TabularRow[] = [];
  for (let i = 0; i < rowCount; i++) {
    const plan = pick(rng, plans);
    const eventType = pick(rng, eventTypes);
    const seats =
      plan === 'Enterprise'
        ? 40 + Math.floor(rng() * 160)
        : plan === 'Pro'
          ? 12 + Math.floor(rng() * 40)
          : 2 + Math.floor(rng() * 12);
    const perSeat = plan === 'Enterprise' ? 49 : plan === 'Pro' ? 29 : plan === 'Growth' ? 19 : 12;
    const rawDelta = seats * perSeat * (0.2 + rng() * 0.8);
    const sign = eventType === 'churn' || eventType === 'contraction' ? -1 : 1;
    rows.push({
      account_id: `ACC-${String(3001 + (i % 60))}`,
      month: pick(rng, months),
      plan,
      event_type: eventType,
      seats,
      mrr_delta_usd: Math.round(sign * rawDelta),
      churn_risk: rng() < 0.05 ? null : Math.round(rng() * 100) / 100,
    });
  }

  const spec: BuildParquetSpec = {
    version: 2,
    numRows: 96000,
    createdBy: 'DuckDB v1.2.1',
    rootName: 'saas_mrr_events_schema',
    keyValueMetadata: [
      { key: 'dataset.domain', value: 'saas_revenue_ledger' },
      { key: 'currency', value: 'USD' },
      { key: 'note', value: 'Demo footer with 120 sample rows in grid' },
    ],
    schema: [
      { name: 'account_id', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
      { name: 'month', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
      { name: 'plan', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
      { name: 'event_type', physicalType: 'BYTE_ARRAY', repetitionType: 'REQUIRED', convertedType: 'UTF8' },
      { name: 'seats', physicalType: 'INT32', repetitionType: 'REQUIRED' },
      { name: 'mrr_delta_usd', physicalType: 'INT64', repetitionType: 'REQUIRED' },
      { name: 'churn_risk', physicalType: 'DOUBLE', repetitionType: 'OPTIONAL' },
    ],
    rowGroups: [
      {
        numRows: 96000,
        columns: [
          { name: 'account_id', physicalType: 'BYTE_ARRAY', codec: 'ZSTD', numValues: 96000, uncompressedBytes: 864000, compressedBytes: 184000 },
          { name: 'month', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 96000, uncompressedBytes: 672000, compressedBytes: 52000 },
          { name: 'plan', physicalType: 'BYTE_ARRAY', codec: 'SNAPPY', numValues: 96000, uncompressedBytes: 672000, compressedBytes: 48000 },
          { name: 'event_type', physicalType: 'BYTE_ARRAY', codec: 'LZ4', numValues: 96000, uncompressedBytes: 768000, compressedBytes: 61000 },
          { name: 'seats', physicalType: 'INT32', codec: 'ZSTD', numValues: 96000, uncompressedBytes: 384000, compressedBytes: 129000 },
          { name: 'mrr_delta_usd', physicalType: 'INT64', codec: 'ZSTD', numValues: 96000, uncompressedBytes: 768000, compressedBytes: 312000 },
          { name: 'churn_risk', physicalType: 'DOUBLE', codec: 'GZIP', numValues: 96000, uncompressedBytes: 768000, compressedBytes: 404000 },
        ],
      },
    ],
  };
  const parquetBytes = buildDemoParquetBytes(spec);
  const decoded = inspectParquetBytes(parquetBytes, 'saas_mrr_events_demo.parquet');
  if (!decoded.ok || decoded.metadata.format !== 'parquet') {
    throw new Error('Failed to decode generated saas demo parquet metadata');
  }
  return {
    id: 'saas',
    fileName: 'saas_mrr_events_demo.parquet',
    dataset: { columns, rows, source: 'demo', demoId: 'saas' },
    parquetBytes,
    metadata: decoded.metadata,
  };
}

// ---------------------------------------------------------------------------
// Column Profiler
// ---------------------------------------------------------------------------

const ISO_DATE_RE = /^\d{4}-\d{2}(-\d{2})?([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z?)?$/;

export function profileColumn(rows: readonly TabularRow[], columnName: string, binCount = 8): ColumnProfile {
  const totalCount = rows.length;
  let nullCount = 0;
  const distinct = new Set<string>();
  const freq = new Map<string, number>();

  const nums: number[] = [];
  const strLens: number[] = [];
  let boolCount = 0;
  let dateCount = 0;

  for (const row of rows) {
    const val = row[columnName];
    if (val === null || val === undefined || val === '') {
      nullCount++;
      continue;
    }
    const key = String(val);
    distinct.add(key);
    freq.set(key, (freq.get(key) ?? 0) + 1);

    if (typeof val === 'number' && Number.isFinite(val)) {
      nums.push(val);
    } else if (typeof val === 'boolean') {
      boolCount++;
    } else {
      const s = String(val);
      strLens.push(s.length);
      if (ISO_DATE_RE.test(s)) dateCount++;
    }
  }

  const nonNullCount = totalCount - nullCount;
  let inferredType: InferredColumnType = 'null';
  if (nonNullCount > 0) {
    if (nums.length === nonNullCount) inferredType = 'number';
    else if (boolCount === nonNullCount) inferredType = 'boolean';
    else if (dateCount === nonNullCount) inferredType = 'date';
    else if (strLens.length === nonNullCount) inferredType = 'string';
    else inferredType = 'mixed';
  }

  let numericStats: ColumnProfile['numericStats'] = null;
  if (nums.length > 0) {
    const sorted = [...nums].sort((a, b) => a - b);
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const sum = nums.reduce((a, b) => a + b, 0);
    const mean = sum / nums.length;
    const mid = Math.floor(sorted.length / 2);
    const median =
      sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const sqDiffs: number[] = nums.map((n) => (n - mean) ** 2);
    const variance = sqDiffs.reduce((a, b) => a + b, 0) / nums.length;
    const stdDev = Math.sqrt(variance);

    const safeBins = Math.max(1, Math.min(20, binCount));
    const histogram: HistogramBin[] = [];
    if (max === min) {
      histogram.push({ start: min, end: max, count: nums.length });
    } else {
      const step = (max - min) / safeBins;
      for (let i = 0; i < safeBins; i++) {
        histogram.push({
          start: min + i * step,
          end: i === safeBins - 1 ? max : min + (i + 1) * step,
          count: 0,
        });
      }
      for (const n of nums) {
        const idx = Math.min(safeBins - 1, Math.floor((n - min) / step));
        histogram[idx].count++;
      }
    }

    numericStats = { min, max, mean, median, stdDev, sum, histogram };
  }

  let stringStats: ColumnProfile['stringStats'] = null;
  if (strLens.length > 0) {
    let minLen = strLens[0];
    let maxLen = strLens[0];
    let totalLen = 0;
    for (const l of strLens) {
      if (l < minLen) minLen = l;
      if (l > maxLen) maxLen = l;
      totalLen += l;
    }
    stringStats = {
      minLength: minLen,
      maxLength: maxLen,
      avgLength: totalLen / strLens.length,
    };
  }

  const topValues: ValueFrequency[] = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([value, count]) => ({
      value,
      count,
      fraction: nonNullCount > 0 ? count / nonNullCount : 0,
    }));

  return {
    name: columnName,
    totalCount,
    nullCount,
    nonNullCount,
    nullFraction: totalCount > 0 ? nullCount / totalCount : 0,
    distinctCount: distinct.size,
    inferredType,
    numericStats,
    stringStats,
    topValues,
  };
}

// ---------------------------------------------------------------------------
// Exporters (CSV, JSON, JSON Schema, DuckDB/SQL DDL, Markdown)
// ---------------------------------------------------------------------------

function escapeCsvCell(val: CellValue): string {
  if (val === null || val === undefined) return '';
  let s = String(val);
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function exportToCsv(columns: readonly string[], rows: readonly TabularRow[]): string {
  const header = columns.map((c) => escapeCsvCell(c)).join(',');
  const lines = rows.map((row) => columns.map((c) => escapeCsvCell(row[c] ?? null)).join(','));
  return [header, ...lines].join('\r\n');
}

export function exportToJson(columns: readonly string[], rows: readonly TabularRow[]): string {
  const normalized = rows.map((row) => {
    const obj: Record<string, CellValue> = {};
    for (const c of columns) {
      obj[c] = row[c] ?? null;
    }
    return obj;
  });
  return JSON.stringify(normalized, null, 2);
}

function mapSchemaToJsonType(metaType: string | null, inferred: InferredColumnType | null): string {
  const t = (metaType ?? '').toUpperCase();
  if (t.includes('INT') || t === 'UINT_8' || t === 'UINT_16' || t === 'UINT_32' || t === 'UINT_64') {
    return 'integer';
  }
  if (t.includes('FLOAT') || t.includes('DOUBLE') || t.includes('DECIMAL')) return 'number';
  if (t.includes('BOOL')) return 'boolean';
  if (inferred === 'number') return 'number';
  if (inferred === 'boolean') return 'boolean';
  return 'string';
}

function mapSchemaToSqlType(metaType: string | null, logicalType: string | null, inferred: InferredColumnType | null): string {
  const t = (metaType ?? '').toUpperCase();
  const lt = (logicalType ?? '').toUpperCase();
  if (lt === 'DATE') return 'DATE';
  if (lt.startsWith('TIMESTAMP')) return 'TIMESTAMP';
  if (lt.startsWith('DECIMAL')) return lt;
  if (lt === 'UTF8' || t === 'BYTE_ARRAY' || t === 'UTF8' || t === 'LARGEUTF8') return 'VARCHAR';
  if (t === 'BOOLEAN' || t === 'BOOL') return 'BOOLEAN';
  if (t === 'INT32') return 'INTEGER';
  if (t === 'INT64' || t === 'INT') return 'BIGINT';
  if (t === 'FLOAT') return 'FLOAT';
  if (t === 'DOUBLE' || t === 'FLOATINGPOINT') return 'DOUBLE';
  if (t === 'BINARY' || t === 'FIXED_LEN_BYTE_ARRAY' || t === 'LARGEBINARY') return 'BLOB';
  if (inferred === 'number') return 'DOUBLE';
  if (inferred === 'boolean') return 'BOOLEAN';
  if (inferred === 'date') return 'DATE';
  return 'VARCHAR';
}

function sanitizeSqlIdentifier(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  return cleaned || 'dataset';
}

function quoteSqlIdent(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

export function exportToJsonSchema(
  metadata: InspectedMetadata | null,
  dataset: TabularDataset | null,
  title = 'ColumnarDataset',
): string {
  const properties: Record<string, { type: string | string[]; description?: string }> = {};
  const required: string[] = [];

  const nodes = metadata
    ? metadata.schemaTree.length > 0 && metadata.format === 'parquet'
      ? metadata.leafColumns
      : metadata.schemaTree
    : [];

  if (nodes.length > 0) {
    for (const node of nodes) {
      const profile = dataset ? profileColumn(dataset.rows, node.name) : null;
      const jsonType = mapSchemaToJsonType(node.physicalType, profile?.inferredType ?? null);
      properties[node.path] = {
        type: node.nullable ? [jsonType, 'null'] : jsonType,
        ...(node.logicalType ? { description: `Logical type: ${node.logicalType}` } : {}),
      };
      if (!node.nullable) required.push(node.path);
    }
  } else if (dataset) {
    for (const col of dataset.columns) {
      const profile = profileColumn(dataset.rows, col);
      const jsonType = mapSchemaToJsonType(null, profile.inferredType);
      properties[col] = {
        type: profile.nullCount > 0 ? [jsonType, 'null'] : jsonType,
      };
      if (profile.nullCount === 0) required.push(col);
    }
  }

  return JSON.stringify(
    {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      title,
      type: 'object',
      properties,
      ...(required.length > 0 ? { required } : {}),
    },
    null,
    2,
  );
}

export function exportToSqlDdl(
  metadata: InspectedMetadata | null,
  dataset: TabularDataset | null,
  tableName = 'columnar_data',
): string {
  const safeTable = sanitizeSqlIdentifier(tableName);
  const colDefs: string[] = [];

  const nodes = metadata
    ? metadata.format === 'parquet'
      ? metadata.leafColumns
      : metadata.schemaTree
    : [];

  if (nodes.length > 0) {
    for (const node of nodes) {
      const profile = dataset ? profileColumn(dataset.rows, node.name) : null;
      const sqlType = mapSchemaToSqlType(
        node.physicalType,
        node.logicalType,
        profile?.inferredType ?? null,
      );
      const nullClause = node.nullable ? '' : ' NOT NULL';
      colDefs.push(`  ${quoteSqlIdent(node.path)} ${sqlType}${nullClause}`);
    }
  } else if (dataset) {
    for (const col of dataset.columns) {
      const profile = profileColumn(dataset.rows, col);
      const sqlType = mapSchemaToSqlType(null, null, profile.inferredType);
      const nullClause = profile.nullCount > 0 ? '' : ' NOT NULL';
      colDefs.push(`  ${quoteSqlIdent(col)} ${sqlType}${nullClause}`);
    }
  }

  if (colDefs.length === 0) {
    return `-- No schema columns available\nCREATE TABLE ${quoteSqlIdent(safeTable)} ();`;
  }
  return `CREATE TABLE ${quoteSqlIdent(safeTable)} (\n${colDefs.join(',\n')}\n);`;
}

function escapeMdCell(s: string): string {
  return s.replaceAll('|', '\\|').replaceAll('\n', ' ');
}

export function exportToMarkdownSchema(
  metadata: InspectedMetadata | null,
  dataset: TabularDataset | null,
): string {
  const lines: string[] = [
    '| Column | Physical Type | Logical Type | Nullable | Codec |',
    '| --- | --- | --- | --- | --- |',
  ];
  const nodes = metadata
    ? metadata.format === 'parquet'
      ? metadata.leafColumns
      : metadata.schemaTree
    : [];

  if (nodes.length > 0) {
    for (const node of nodes) {
      lines.push(
        `| ${escapeMdCell(node.path)} | ${escapeMdCell(node.physicalType ?? '-')} | ${escapeMdCell(node.logicalType ?? '-')} | ${node.nullable ? 'Yes' : 'No'} | ${escapeMdCell(node.codecs.join(', ') || '-')} |`,
      );
    }
  } else if (dataset) {
    for (const col of dataset.columns) {
      const p = profileColumn(dataset.rows, col);
      lines.push(
        `| ${escapeMdCell(col)} | ${escapeMdCell(p.inferredType)} | - | ${p.nullCount > 0 ? 'Yes' : 'No'} | - |`,
      );
    }
  }
  return lines.join('\n');
}

export function generateExportOutput(
  format: ExportFormat,
  metadata: InspectedMetadata | null,
  dataset: TabularDataset | null,
  tableName: string,
): { output: string; mimeType: string; extension: string } {
  switch (format) {
    case 'csv':
      return {
        output: dataset ? exportToCsv(dataset.columns, dataset.rows) : '',
        mimeType: 'text/csv',
        extension: 'csv',
      };
    case 'json':
      return {
        output: dataset ? exportToJson(dataset.columns, dataset.rows) : '[]',
        mimeType: 'application/json',
        extension: 'json',
      };
    case 'json-schema':
      return {
        output: exportToJsonSchema(metadata, dataset, sanitizeSqlIdentifier(tableName)),
        mimeType: 'application/schema+json',
        extension: 'schema.json',
      };
    case 'sql-ddl':
      return {
        output: exportToSqlDdl(metadata, dataset, tableName),
        mimeType: 'application/sql',
        extension: 'sql',
      };
    case 'markdown':
      return {
        output: exportToMarkdownSchema(metadata, dataset),
        mimeType: 'text/markdown',
        extension: 'md',
      };
  }
}

export function formatRatio(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio <= 0) return '1.00x';
  return `${ratio.toFixed(2)}x`;
}

export function formatCompactBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(2)} GB`;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(2)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${Math.round(bytes)} B`;
}

/**
 * Helper to create a minimal valid Apache Arrow IPC Stream binary (used in tests
 * and format verification).
 */
export function buildDemoArrowStreamBytes(
  fields: Array<{ name: string; nullable: boolean; typeId: number }>,
  recordBatchBodies: number[],
): Uint8Array {
  // Build minimal FlatBuffers Message with Schema header
  // Layout: [rootOffset u32][vtable][table Message][Schema table][fields vec][Field tables][strings]
  const buf: number[] = [];
  const pushU8 = (v: number) => buf.push(v & 0xff);
  const pushU16 = (v: number) => {
    buf.push(v & 0xff, (v >> 8) & 0xff);
  };
  const pushU32 = (v: number) => {
    buf.push(v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff);
  };
  const pushI32 = (v: number) => pushU32(v >>> 0);
  const pushI64 = (v: number) => {
    const lo = v >>> 0;
    const hi = Math.floor(v / 4294967296) >>> 0;
    pushU32(lo);
    pushU32(hi);
  };
  const pad4 = () => {
    while (buf.length % 4 !== 0) buf.push(0);
  };
  const writeU32At = (pos: number, val: number) => {
    buf[pos] = val & 0xff;
    buf[pos + 1] = (val >> 8) & 0xff;
    buf[pos + 2] = (val >> 16) & 0xff;
    buf[pos + 3] = (val >> 24) & 0xff;
  };
  const writeI32At = (pos: number, val: number) => writeU32At(pos, val >>> 0);

  const buildSchemaMessage = (): Uint8Array => {
    buf.length = 0;
    const rootSlot = 0;
    pushU32(0); // placeholder rootOffset

    // Message vtable (4 fields: version, header_type, header, bodyLength)
    const msgVtable = buf.length;
    pushU16(12); // vtable size
    pushU16(16); // table size
    pushU16(4); // field 0: version (int16)
    pushU16(6); // field 1: header_type (uint8)
    pushU16(8); // field 2: header (uoffset)
    pushU16(0); // field 3: bodyLength (omitted)

    const msgTable = buf.length;
    writeU32At(rootSlot, msgTable);
    pushI32(msgTable - msgVtable); // soffset to vtable
    pushU16(4); // version V5
    pushU8(1); // header_type = Schema
    pushU8(0); // pad
    const schemaSlot = buf.length;
    pushU32(0); // placeholder uoffset to Schema

    // Schema vtable (2 fields: endianness, fields)
    const schemaVtable = buf.length;
    pushU16(8);
    pushU16(12);
    pushU16(4); // endianness
    pushU16(8); // fields vector

    const schemaTable = buf.length;
    writeU32At(schemaSlot, schemaTable - schemaSlot);
    pushI32(schemaTable - schemaVtable);
    pushU16(0); // LITTLE
    pushU16(0); // pad
    const fieldsVecSlot = buf.length;
    pushU32(0); // placeholder uoffset to fields vector

    const fieldsVec = buf.length;
    writeU32At(fieldsVecSlot, fieldsVec - fieldsVecSlot);
    pushU32(fields.length);
    const fieldElemSlots: number[] = [];
    for (let i = 0; i < fields.length; i++) {
      fieldElemSlots.push(buf.length);
      pushU32(0);
    }

    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      pad4();
      const fVtable = buf.length;
      pushU16(10); // 3 fields
      pushU16(12);
      pushU16(4); // name (uoffset)
      pushU16(8); // nullable (bool)
      pushU16(9); // type_type (uint8)
      pad4();

      const fTable = buf.length;
      writeU32At(fieldElemSlots[i], fTable - fieldElemSlots[i]);
      pushI32(fTable - fVtable);
      const nameSlot = buf.length;
      pushU32(0);
      pushU8(f.nullable ? 1 : 0);
      pushU8(f.typeId & 0xff);
      pushU16(0);

      const namePos = buf.length;
      writeU32At(nameSlot, namePos - nameSlot);
      const nameBytes = textEncoder.encode(f.name);
      pushU32(nameBytes.length);
      for (const b of nameBytes) pushU8(b);
      pushU8(0);
      pad4();
    }

    while (buf.length % 8 !== 0) buf.push(0);
    return new Uint8Array(buf);
  };

  const buildBatchMessage = (bodyLen: number): Uint8Array => {
    buf.length = 0;
    const rootSlot = 0;
    pushU32(0);

    const msgVtable = buf.length;
    pushU16(12);
    pushU16(20);
    pushU16(4); // version
    pushU16(6); // header_type
    pushU16(0); // header
    pushU16(8); // bodyLength (int64)

    const msgTable = buf.length;
    writeU32At(rootSlot, msgTable);
    pushI32(msgTable - msgVtable);
    pushU16(4); // V5
    pushU8(3); // RecordBatch
    pushU8(0);
    pushI64(bodyLen);

    while (buf.length % 8 !== 0) buf.push(0);
    return new Uint8Array(buf);
  };

  const parts: Uint8Array[] = [];
  const wrapMessage = (meta: Uint8Array, bodyLen: number) => {
    const hdr = new Uint8Array(8);
    const hv = new DataView(hdr.buffer);
    hv.setUint32(0, 0xffffffff, true);
    hv.setUint32(4, meta.length, true);
    parts.push(hdr, meta);
    if (bodyLen > 0) parts.push(new Uint8Array(align8(bodyLen)));
  };

  wrapMessage(buildSchemaMessage(), 0);
  for (const bl of recordBatchBodies) {
    wrapMessage(buildBatchMessage(bl), bl);
  }
  // EOS marker
  const eos = new Uint8Array(8);
  new DataView(eos.buffer).setUint32(0, 0xffffffff, true);
  parts.push(eos);

  const totalLen = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}
