import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDemoArrowStreamBytes,
  buildDemoBundle,
  buildDemoParquetBytes,
  detectColumnarFormat,
  exportToCsv,
  exportToJson,
  exportToJsonSchema,
  exportToMarkdownSchema,
  exportToSqlDdl,
  formatCompactBytes,
  formatRatio,
  generateExportOutput,
  inspectColumnarBytes,
  inspectParquetBytes,
  profileColumn,
} from '../src/apps/parquet-arrow-viewer/columnarInspector.ts';

test('detectColumnarFormat recognizes PAR1, ARROW1, Arrow IPC stream, and rejects unknown bytes', () => {
  const pq = buildDemoParquetBytes({
    numRows: 10,
    createdBy: 'test-writer',
    schema: [{ name: 'id', physicalType: 'INT64', repetitionType: 'REQUIRED' }],
    rowGroups: [
      {
        numRows: 10,
        columns: [
          {
            name: 'id',
            physicalType: 'INT64',
            codec: 'SNAPPY',
            numValues: 10,
            uncompressedBytes: 80,
            compressedBytes: 40,
          },
        ],
      },
    ],
  });
  assert.equal(detectColumnarFormat(pq), 'parquet');

  const arrowStream = buildDemoArrowStreamBytes(
    [{ name: 'score', nullable: true, typeId: 3 }],
    [128, 256],
  );
  assert.equal(detectColumnarFormat(arrowStream), 'arrow-stream');

  const arrowFileHeader = new Uint8Array(24);
  arrowFileHeader.set([0x41, 0x52, 0x52, 0x4f, 0x57, 0x31], 0);
  arrowFileHeader.set([0x41, 0x52, 0x52, 0x4f, 0x57, 0x31], arrowFileHeader.length - 6);
  assert.equal(detectColumnarFormat(arrowFileHeader), 'arrow-file');

  assert.equal(detectColumnarFormat(new Uint8Array([1, 2, 3, 4])), null);
  assert.equal(detectColumnarFormat(new Uint8Array([])), null);
});

test('Parquet Thrift Compact Protocol round-trip matches worked example numbers exactly', () => {
  const bundle = buildDemoBundle('ecommerce');
  const res = inspectColumnarBytes(bundle.parquetBytes, bundle.fileName);
  assert.equal(res.ok, true);
  assert.equal(res.metadata.format, 'parquet');
  if (!res.ok || res.metadata.format !== 'parquet') return;

  assert.equal(res.metadata.version, 2);
  assert.equal(res.metadata.numRows, 240000);
  assert.equal(res.metadata.createdBy, 'parquet-cpp-arrow version 17.0.0');
  assert.equal(res.metadata.leafColumns.length, 9);
  assert.equal(res.metadata.rowGroups.length, 2);
  assert.equal(res.metadata.keyValueMetadata.length, 4);

  // Verify Row Group 0 & Row Group 1 exact totals
  assert.equal(res.metadata.rowGroups[0].totalByteSize, 8_160_000);
  assert.equal(res.metadata.rowGroups[0].totalCompressedSize, 2_534_000);
  assert.equal(res.metadata.rowGroups[1].totalByteSize, 8_160_000);
  assert.equal(res.metadata.rowGroups[1].totalCompressedSize, 2_502_000);

  // Verify aggregate totals & ratios cited in EN/VI worked examples
  assert.equal(res.metadata.totalUncompressedBytes, 16_320_000);
  assert.equal(res.metadata.totalCompressedBytes, 5_036_000);
  assert.equal(formatCompactBytes(res.metadata.totalUncompressedBytes), '16.32 MB');
  assert.equal(formatCompactBytes(res.metadata.totalCompressedBytes), '5.04 MB');
  assert.equal(formatRatio(res.metadata.overallCompressionRatio), '3.24x');
  assert.equal(Math.round(res.metadata.overallSavingsFraction * 100), 69);

  // Verify schema repetition & converted type decoding
  const categoryNode = res.metadata.leafColumns.find((c) => c.name === 'category');
  assert.ok(categoryNode);
  assert.equal(categoryNode.repetition, 'OPTIONAL');
  assert.equal(categoryNode.nullable, true);
  assert.equal(categoryNode.logicalType, 'UTF8');
  assert.deepEqual(categoryNode.codecs, ['ZSTD']);

  const unitsNode = res.metadata.leafColumns.find((c) => c.name === 'units');
  assert.ok(unitsNode);
  assert.equal(unitsNode.physicalType, 'INT32');
  assert.equal(unitsNode.repetition, 'REQUIRED');
  assert.deepEqual(unitsNode.codecs, ['UNCOMPRESSED']);

  // Verify deterministic 120 sample rows
  assert.equal(bundle.dataset.rows.length, 120);
  assert.equal(bundle.dataset.columns.length, 9);
});

test('all three built-in demo bundles decode cleanly and deterministically', () => {
  for (const id of ['ecommerce', 'webvitals', 'saas'] as const) {
    const a = buildDemoBundle(id);
    const b = buildDemoBundle(id);
    assert.equal(a.dataset.rows.length, 120);
    assert.deepEqual(a.dataset.rows[0], b.dataset.rows[0]);
    assert.equal(a.metadata.format, 'parquet');
    assert.ok(a.metadata.numRows > 0);
    assert.ok(a.metadata.rowGroups.length >= 1);
    assert.ok(a.metadata.columnSummaries.length === a.dataset.columns.length);
  }
});

test('Parquet decoder handles nested schema groups and key-value metadata', () => {
  const bytes = buildDemoParquetBytes({
    version: 2,
    numRows: 500,
    createdBy: 'custom-encoder 1.0',
    rootName: 'root_msg',
    keyValueMetadata: [{ key: 'owner', value: 'analytics' }],
    schema: [
      { name: 'user_id', physicalType: 'INT64', repetitionType: 'REQUIRED' },
      {
        name: 'amount',
        physicalType: 'FIXED_LEN_BYTE_ARRAY',
        repetitionType: 'OPTIONAL',
        convertedType: 'DECIMAL',
        precision: 12,
        scale: 2,
      },
      { name: 'event_date', physicalType: 'INT32', repetitionType: 'REQUIRED', convertedType: 'DATE' },
    ],
    rowGroups: [
      {
        numRows: 500,
        columns: [
          { name: 'user_id', physicalType: 'INT64', codec: 'LZ4', numValues: 500, uncompressedBytes: 4000, compressedBytes: 1800 },
          { name: 'amount', physicalType: 'FIXED_LEN_BYTE_ARRAY', codec: 'BROTLI', numValues: 500, uncompressedBytes: 8000, compressedBytes: 2200 },
          { name: 'event_date', physicalType: 'INT32', codec: 'ZSTD', numValues: 500, uncompressedBytes: 2000, compressedBytes: 600 },
        ],
      },
    ],
  });

  const res = inspectParquetBytes(bytes, 'nested.parquet');
  assert.equal(res.ok, true);
  if (!res.ok || res.metadata.format !== 'parquet') return;

  assert.equal(res.metadata.schemaTree[0].name, 'root_msg');
  assert.equal(res.metadata.schemaTree[0].isGroup, true);
  assert.equal(res.metadata.schemaTree[0].children.length, 3);
  const amount = res.metadata.leafColumns.find((c) => c.name === 'amount');
  assert.equal(amount?.logicalType, 'DECIMAL(12,2)');
  assert.deepEqual(amount?.codecs, ['BROTLI']);
  assert.deepEqual(res.metadata.keyValueMetadata, [{ key: 'owner', value: 'analytics' }]);
});

test('Apache Arrow IPC stream inspector decodes Schema fields, record batches, and EOS marker', () => {
  const bytes = buildDemoArrowStreamBytes(
    [
      { name: 'user_id', nullable: false, typeId: 2 },
      { name: 'email', nullable: true, typeId: 5 },
      { name: 'active', nullable: false, typeId: 6 },
    ],
    [64, 128, 192],
  );
  const res = inspectColumnarBytes(bytes, 'stream.ipc');
  assert.equal(res.ok, true);
  if (!res.ok || res.metadata.format !== 'arrow-stream') return;

  assert.equal(res.metadata.version, 'V5');
  assert.equal(res.metadata.endianness, 'LITTLE');
  assert.equal(res.metadata.fields.length, 3);
  assert.equal(res.metadata.fields[0].name, 'user_id');
  assert.equal(res.metadata.fields[0].nullable, false);
  assert.equal(res.metadata.fields[0].type, 'Int');
  assert.equal(res.metadata.fields[1].name, 'email');
  assert.equal(res.metadata.fields[1].nullable, true);
  assert.equal(res.metadata.fields[1].type, 'Utf8');
  assert.equal(res.metadata.recordBatchCount, 3);
  assert.equal(res.metadata.totalBodyBytes, 64 + 128 + 192);
  assert.equal(res.metadata.eosTerminated, true);
});

test('profileColumn calculates exact numeric, string, null, and histogram stats', () => {
  const rows = [
    { x: 10, label: 'alpha' },
    { x: 20, label: 'beta' },
    { x: 30, label: 'alpha' },
    { x: 40, label: null },
    { x: null, label: 'gamma!' },
  ];
  const numProf = profileColumn(rows, 'x', 4);
  assert.equal(numProf.totalCount, 5);
  assert.equal(numProf.nullCount, 1);
  assert.equal(numProf.nullFraction, 0.2);
  assert.equal(numProf.distinctCount, 4);
  assert.equal(numProf.inferredType, 'number');
  assert.ok(numProf.numericStats);
  assert.equal(numProf.numericStats.min, 10);
  assert.equal(numProf.numericStats.max, 40);
  assert.equal(numProf.numericStats.mean, 25);
  assert.equal(numProf.numericStats.median, 25);
  assert.equal(numProf.numericStats.sum, 100);
  const binTotal = numProf.numericStats.histogram.reduce((a, b) => a + b.count, 0);
  assert.equal(binTotal, 4);

  const strProf = profileColumn(rows, 'label', 4);
  assert.equal(strProf.inferredType, 'string');
  assert.equal(strProf.nullCount, 1);
  assert.equal(strProf.distinctCount, 3);
  assert.ok(strProf.stringStats);
  assert.equal(strProf.stringStats.minLength, 4);
  assert.equal(strProf.stringStats.maxLength, 6);
  assert.equal(strProf.topValues[0].value, 'alpha');
  assert.equal(strProf.topValues[0].count, 2);
});

test('exporters generate formula-safe CSV, JSON, JSON Schema, SQL DDL, and Markdown', () => {
  const cols = ['name', 'formula', 'score'];
  const rows = [
    { name: 'Alice, Jr.', formula: '=SUM(A1:A2)', score: 95 },
    { name: 'He said "hi"', formula: '+1234', score: null },
  ];

  const csv = exportToCsv(cols, rows);
  assert.ok(csv.includes('"Alice, Jr."'));
  assert.ok(csv.includes("'=SUM(A1:A2)"));
  assert.ok(csv.includes("'+1234"));
  assert.ok(csv.includes('"He said ""hi"""'));

  const json = JSON.parse(exportToJson(cols, rows)) as Array<Record<string, unknown>>;
  assert.equal(json.length, 2);
  assert.equal(json[1].score, null);

  const bundle = buildDemoBundle('saas');
  const schemaJson = JSON.parse(
    exportToJsonSchema(bundle.metadata, bundle.dataset, 'saas_mrr_events'),
  ) as { $schema: string; properties: Record<string, unknown>; required: string[] };
  assert.equal(schemaJson.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.ok(schemaJson.properties.mrr_delta_usd);
  assert.ok(!schemaJson.required.includes('churn_risk'));
  assert.ok(schemaJson.required.includes('account_id'));

  const ddl = exportToSqlDdl(bundle.metadata, bundle.dataset, 'saas-mrr!');
  assert.ok(ddl.startsWith('CREATE TABLE "saas_mrr" ('));
  assert.ok(ddl.includes('"mrr_delta_usd" BIGINT NOT NULL'));
  assert.ok(ddl.includes('"churn_risk" DOUBLE'));

  const md = exportToMarkdownSchema(bundle.metadata, bundle.dataset);
  assert.ok(md.includes('| Column | Physical Type |'));
  assert.ok(md.includes('| account_id |'));

  const generated = generateExportOutput('sql-ddl', bundle.metadata, bundle.dataset, 'my_tbl');
  assert.equal(generated.extension, 'sql');
  assert.equal(generated.mimeType, 'application/sql');
});

test('error paths reject empty, unrecognized, truncated, and corrupted binaries', () => {
  assert.deepEqual(inspectColumnarBytes(new Uint8Array([])), { ok: false, error: 'empty' });
  assert.equal(inspectColumnarBytes(new Uint8Array([1, 2, 3, 4, 5])).ok, false);

  // Invalid PAR1 footer length > file length
  const badLen = new Uint8Array(16);
  badLen.set([0x50, 0x41, 0x52, 0x31], 0);
  badLen.set([0x50, 0x41, 0x52, 0x31], 12);
  new DataView(badLen.buffer).setUint32(8, 9999, true);
  const badLenRes = inspectParquetBytes(badLen, 'bad.parquet');
  assert.equal(badLenRes.ok, false);
  if (!badLenRes.ok) assert.equal(badLenRes.error, 'truncated-footer');

  // Zero footer length
  const zeroLen = new Uint8Array(12);
  zeroLen.set([0x50, 0x41, 0x52, 0x31], 0);
  zeroLen.set([0x50, 0x41, 0x52, 0x31], 8);
  const zeroRes = inspectParquetBytes(zeroLen, 'zero.parquet');
  assert.equal(zeroRes.ok, false);
  if (!zeroRes.ok) assert.equal(zeroRes.error, 'invalid-footer-length');

  // Corrupted Thrift payload inside PAR1 frame
  const badThrift = new Uint8Array(16);
  badThrift.set([0x50, 0x41, 0x52, 0x31], 0);
  badThrift.set([0x0f, 0x0f, 0x0f, 0x0f], 4);
  new DataView(badThrift.buffer).setUint32(8, 4, true);
  badThrift.set([0x50, 0x41, 0x52, 0x31], 12);
  const thriftRes = inspectParquetBytes(badThrift, 'corrupt.parquet');
  assert.equal(thriftRes.ok, false);
  if (!thriftRes.ok) assert.equal(thriftRes.error, 'invalid-thrift');

  // Truncated Arrow IPC stream message
  const truncArrow = new Uint8Array(12);
  const av = new DataView(truncArrow.buffer);
  av.setUint32(0, 0xffffffff, true);
  av.setUint32(4, 512, true);
  const arrowRes = inspectColumnarBytes(truncArrow, 'trunc.ipc');
  assert.equal(arrowRes.ok, false);
  if (!arrowRes.ok) assert.equal(arrowRes.error, 'invalid-arrow');
});
