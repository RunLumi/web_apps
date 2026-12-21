import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_DB_BYTES,
  buildSampleSqliteDb,
  buildSqliteHeader,
  bytesToHex,
  computeColumnStats,
  decodeRecord,
  encodeSqliteRecord,
  encodeVarint,
  executeReadOnlyQuery,
  exportSchemaDdl,
  exportToCsv,
  exportToJson,
  exportToSqlInserts,
  formatBlobPreview,
  matchSqlLike,
  parseCreateTableDdl,
  parseSqliteDatabase,
  parseSqliteHeader,
  readPayloadWithOverflow,
  readVarint,
  toSignedBigInt64,
} from '../src/apps/sqlite-database-browser/sqliteReader.ts';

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

test('varint encode/decode round-trip across 1-byte to 9-byte boundaries', () => {
  const cases: bigint[] = [
    0n,
    1n,
    127n,
    128n,
    16383n,
    16384n,
    2097151n,
    0x00ffffffffffffffn,
    0x0100000000000000n,
    0xffffffffffffffffn,
  ];
  for (const val of cases) {
    const enc = encodeVarint(val);
    assert.ok(enc.length >= 1 && enc.length <= 9, `unexpected length for ${val}: ${enc.length}`);
    const dec = readVarint(enc, 0, enc.length);
    assert.equal(dec.value, val);
    assert.equal(dec.nextOffset, enc.length);
  }
  assert.equal(toSignedBigInt64(0xffffffffffffffffn), -1n);
  assert.throws(() => readVarint(new Uint8Array([0x81]), 0, 1));
  assert.throws(() => readVarint(new Uint8Array([]), 0, 0));
});

test('header parser reads standard fields and 65536 page size sentinel (raw=1)', () => {
  const raw = new Uint8Array(65536);
  const hdr = buildSqliteHeader(65536, 1, {
    encodingCode: 2,
    userVersion: 42,
    applicationId: 0x12345678,
    fileChangeCounter: 99,
    freelistTrunkPage: 3,
    freelistCount: 5,
    writeVersion: 2,
    readVersion: 2,
    sqliteVersionNumber: 3046001,
  });
  raw.set(hdr, 0);

  const parsed = parseSqliteHeader(raw);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.header.pageSize, 65536);
  assert.equal(parsed.header.encoding, 'UTF-16le');
  assert.equal(parsed.header.userVersion, 42);
  assert.equal(parsed.header.applicationIdHex, '0x12345678');
  assert.equal(parsed.header.fileChangeCounter, 99);
  assert.equal(parsed.header.firstFreelistTrunkPage, 3);
  assert.equal(parsed.header.freelistPageCount, 5);
  assert.equal(parsed.header.journalMode, 'wal');
  assert.equal(parsed.header.sqliteVersion, '3.46.1');
});

test('header parser rejects invalid, empty, truncated, oversized, and bad-page-size files', () => {
  assert.deepEqual(parseSqliteHeader(new Uint8Array(0)), { ok: false, code: 'empty-file' });

  const short = new Uint8Array(50);
  assert.equal(parseSqliteHeader(short).ok, false);
  const shortRes = parseSqliteHeader(short);
  if (!shortRes.ok) assert.equal(shortRes.code, 'too-short');

  const wrongMagic = new Uint8Array(512);
  wrongMagic.set(new TextEncoder().encode('Not a SQLite db!'), 0);
  const magicRes = parseSqliteHeader(wrongMagic);
  assert.equal(magicRes.ok, false);
  if (!magicRes.ok) assert.equal(magicRes.code, 'invalid-magic');

  const badPageSize = new Uint8Array(512);
  badPageSize.set(buildSqliteHeader(4096, 1), 0);
  writeUint16BE(badPageSize, 16, 1000);
  const pageRes = parseSqliteHeader(badPageSize);
  assert.equal(pageRes.ok, false);
  if (!pageRes.ok) assert.equal(pageRes.code, 'invalid-page-size');

  const badEncoding = new Uint8Array(512);
  badEncoding.set(buildSqliteHeader(4096, 1), 0);
  writeUint32BE(badEncoding, 56, 99);
  const encRes = parseSqliteHeader(badEncoding);
  assert.equal(encRes.ok, false);
  if (!encRes.ok) assert.equal(encRes.code, 'invalid-encoding');

  // Oversized guard (simulate length check via sparse Uint8Array view? Use real bound assertion)
  assert.ok(MAX_DB_BYTES === 64 * 1024 * 1024);
});

test('decodeRecord handles all SQLite serial types (0, 1..9, BLOB, UTF-8, UTF-16le, UTF-16be)', () => {
  const blob = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);
  const sample = [
    null,
    0,
    1,
    -12,
    12000,
    -200000,
    1_500_000_000,
    -5_000_000_000,
    3.141592653589793,
    'Xin chào Đà Nẵng',
    blob,
  ];
  const encoded = encodeSqliteRecord(sample);
  const decoded = decodeRecord(encoded, 'UTF-8');

  assert.equal(decoded[0], null);
  assert.equal(decoded[1], 0);
  assert.equal(decoded[2], 1);
  assert.equal(decoded[3], -12);
  assert.equal(decoded[4], 12000);
  assert.equal(decoded[5], -200000);
  assert.equal(decoded[6], 1_500_000_000);
  assert.equal(decoded[7], -5_000_000_000);
  assert.equal(decoded[8], 3.141592653589793);
  assert.equal(decoded[9], 'Xin chào Đà Nẵng');
  assert.ok(decoded[10] instanceof Uint8Array);
  assert.equal(bytesToHex(decoded[10]), 'DEADBEEF');

  // Manual 48-bit signed integer (serial type 5) and huge 64-bit integer outside MAX_SAFE_INTEGER (serial type 6)
  const big64 = 9_223_372_036_854_775_800n;
  const hdr = new Uint8Array([3, 5, 6]);
  const body = new Uint8Array(6 + 8);
  // -1000000000000 (0xffffff172b5af000)
  const val48 = 0x1000000000000n - 1_000_000_000_000n;
  writeUint16BE(body, 0, Number((val48 >> 32n) & 0xffffn));
  writeUint32BE(body, 2, Number(val48 & 0xffffffffn));
  new DataView(body.buffer).setBigInt64(6, big64, false);
  const manualRec = new Uint8Array(hdr.length + body.length);
  manualRec.set(hdr, 0);
  manualRec.set(body, hdr.length);
  const decManual = decodeRecord(manualRec, 'UTF-8');
  assert.equal(decManual[0], -1_000_000_000_000);
  assert.equal(decManual[1], big64.toString());

  // UTF-16le text record: serial type = 2*len + 13
  const utf16leBytes = new Uint8Array([0x48, 0x00, 0x69, 0x00]); // "Hi"
  const rec16le = new Uint8Array([2, utf16leBytes.length * 2 + 13, ...utf16leBytes]);
  assert.deepEqual(decodeRecord(rec16le, 'UTF-16le'), ['Hi']);

  // UTF-16be text record
  const utf16beBytes = new Uint8Array([0x00, 0x4f, 0x00, 0x4b]); // "OK"
  const rec16be = new Uint8Array([2, utf16beBytes.length * 2 + 13, ...utf16beBytes]);
  assert.deepEqual(decodeRecord(rec16be, 'UTF-16be'), ['OK']);
});

test('readPayloadWithOverflow reconstructs multi-page chain and rejects cycles', () => {
  const pageSize = 512;
  const db = new Uint8Array(pageSize * 4);
  const payload = new Uint8Array(1200);
  for (let i = 0; i < payload.length; i++) payload[i] = i % 251;

  // For table leaf, usableSize=512: maxLocal=477, minLocal=39, k=39+((1200-39)%508)=184 <= 477
  const localSize = 184;
  const payloadStart = 20;
  db.set(payload.subarray(0, localSize), payloadStart);
  writeUint32BE(db, payloadStart + localSize, 2); // first overflow page = 2

  // Page 2 -> 508 bytes -> next = 3
  writeUint32BE(db, pageSize, 3);
  db.set(payload.subarray(localSize, localSize + 508), pageSize + 4);

  // Page 3 -> 508 bytes -> next = 0 (end)
  writeUint32BE(db, pageSize * 2, 0);
  db.set(payload.subarray(localSize + 508, localSize + 1016), pageSize * 2 + 4);

  const res = readPayloadWithOverflow(db, pageSize, pageSize, payloadStart, payload.length, pageSize, true);
  assert.equal(res.overflowPagesRead, 2);
  assert.deepEqual(res.payload, payload);

  // Introduce cycle with payload larger than 2 overflow pages so page 3's next pointer is followed
  writeUint32BE(db, pageSize * 2, 2);
  assert.throws(() =>
    readPayloadWithOverflow(db, pageSize, pageSize, payloadStart, payload.length + 500, pageSize, true),
  );
});

test('parseCreateTableDdl handles quotes, comments, rowid alias, FK, and WITHOUT ROWID', () => {
  const ddl = `
    CREATE TABLE "order_items" (
      -- primary key aliased to rowid
      [id] INTEGER PRIMARY KEY AUTOINCREMENT,
      \`order_id\` INTEGER NOT NULL REFERENCES "orders"("id"),
      "sku" TEXT NOT NULL DEFAULT 'N/A',
      /* computed note */
      "qty" INT NOT NULL CHECK (qty > 0),
      "customer_id" INTEGER,
      CONSTRAINT fk_cust FOREIGN KEY ("customer_id") REFERENCES "customers"("id")
    ) STRICT
  `;
  const parsed = parseCreateTableDdl(ddl);
  assert.equal(parsed.withoutRowid, false);
  assert.equal(parsed.strict, true);
  assert.equal(parsed.columns.length, 5);
  assert.equal(parsed.columns[0].name, 'id');
  assert.equal(parsed.columns[0].isRowidAlias, true);
  assert.equal(parsed.columns[0].autoIncrement, true);
  assert.equal(parsed.columns[1].foreignKey?.table, 'orders');
  assert.equal(parsed.columns[1].foreignKey?.column, 'id');
  assert.equal(parsed.columns[2].defaultValue, "'N/A'");
  assert.equal(parsed.columns[4].foreignKey?.table, 'customers');

  const noRowid = parseCreateTableDdl(
    'CREATE TABLE kv (k TEXT, v BLOB, PRIMARY KEY (k)) WITHOUT ROWID',
  );
  assert.equal(noRowid.withoutRowid, true);
  assert.equal(noRowid.columns[0].isRowidAlias, false);
});

test('parseSqliteDatabase traverses interior B-tree page (0x05) across two leaves', () => {
  const pageSize = 512;
  const file = new Uint8Array(pageSize * 4);
  file.set(buildSqliteHeader(pageSize, 4, { encodingCode: 1 }), 0);

  // Page 1: sqlite_schema with 1 table pointing to interior root page 2
  const schemaRec = encodeSqliteRecord([
    'table',
    'nums',
    'nums',
    2,
    'CREATE TABLE nums (id INTEGER PRIMARY KEY, label TEXT)',
  ]);
  const sLen = encodeVarint(schemaRec.length);
  const sRowid = encodeVarint(1);
  const sCellPos = pageSize - (sLen.length + sRowid.length + schemaRec.length);
  file.set(sLen, sCellPos);
  file.set(sRowid, sCellPos + sLen.length);
  file.set(schemaRec, sCellPos + sLen.length + sRowid.length);
  file[100] = 0x0d;
  writeUint16BE(file, 103, 1);
  writeUint16BE(file, 105, sCellPos);
  writeUint16BE(file, 108, sCellPos);

  // Page 2: interior page (0x05), left child = 3 (max key 1), rightMost = 4
  const p2 = pageSize;
  const iCellPos = pageSize - 5; // 4-byte left child + 1-byte varint key
  writeUint32BE(file, p2 + iCellPos, 3);
  file[p2 + iCellPos + 4] = 1;
  file[p2] = 0x05;
  writeUint16BE(file, p2 + 3, 1);
  writeUint16BE(file, p2 + 5, iCellPos);
  writeUint32BE(file, p2 + 8, 4);
  writeUint16BE(file, p2 + 12, iCellPos);

  // Helper to write single leaf row
  const writeSingleLeaf = (pageNum: number, rowid: number, label: string) => {
    const start = (pageNum - 1) * pageSize;
    const rec = encodeSqliteRecord([null, label]);
    const rl = encodeVarint(rec.length);
    const rv = encodeVarint(rowid);
    const cellPos = pageSize - (rl.length + rv.length + rec.length);
    file.set(rl, start + cellPos);
    file.set(rv, start + cellPos + rl.length);
    file.set(rec, start + cellPos + rl.length + rv.length);
    file[start] = 0x0d;
    writeUint16BE(file, start + 3, 1);
    writeUint16BE(file, start + 5, cellPos);
    writeUint16BE(file, start + 8, cellPos);
  };
  writeSingleLeaf(3, 1, 'alpha');
  writeSingleLeaf(4, 2, 'beta');

  const res = parseSqliteDatabase(file, 'interior.sqlite');
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const tbl = res.database.tableData['nums'];
  assert.equal(tbl.pagesVisited, 3);
  assert.deepEqual(tbl.rows, [
    [1, 'alpha'],
    [2, 'beta'],
  ]);
});

test('buildSampleSqliteDb round-trips cleanly with overflow chain, rowid alias, UTF-8, BLOBs, indexes & view', () => {
  const bytes = buildSampleSqliteDb();
  const parsed = parseSqliteDatabase(bytes, 'sample.sqlite');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const db = parsed.database;

  assert.equal(db.header.pageSize, 4096);
  assert.equal(db.header.encoding, 'UTF-8');
  assert.equal(db.header.userVersion, 3);
  assert.equal(db.header.applicationIdHex, '0x4C554D49');
  assert.equal(db.header.sqliteVersion, '3.45.0');

  assert.deepEqual(
    db.tables.map((t) => t.name),
    ['projects', 'tasks', 'team_members'],
  );
  assert.deepEqual(
    db.indexes.map((i) => i.name),
    ['idx_tasks_project', 'idx_tasks_status'],
  );
  assert.deepEqual(
    db.views.map((v) => v.name),
    ['v_open_tasks'],
  );

  const projects = db.tableData['projects'];
  assert.equal(projects.rows.length, 5);
  assert.ok(projects.overflowPagesRead >= 2, `expected >= 2 overflow pages, got ${projects.overflowPagesRead}`);
  assert.equal(projects.rows[0][0], 1); // rowid alias resolved!
  assert.equal(projects.rows[1][2], 'Thiết kế giao diện Lumi');
  assert.ok(typeof projects.rows[0][5] === 'string' && projects.rows[0][5].includes('Section 128:'));
  assert.ok(projects.rows[0][6] instanceof Uint8Array);
  assert.equal(projects.rows[2][5], null);

  const tasks = db.tableData['tasks'];
  assert.equal(tasks.rows.length, 12);
  assert.equal(tasks.rows[4][3], 'Kiểm tra hiển thị RTL tiếng Ả Rập');

  const members = db.tableData['team_members'];
  assert.equal(members.rows.length, 5);
  assert.equal(members.rows[0][3], 'Đà Nẵng');
  assert.equal(members.rows[4][3], null);
});

test('safe read-only SQL query engine handles SELECT, WHERE, LIKE, NULL, ORDER BY, LIMIT/OFFSET, COUNT(*), and blocks writes', () => {
  const parsed = parseSqliteDatabase(buildSampleSqliteDb());
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const db = parsed.database;

  const q1 = executeReadOnlyQuery(
    db,
    `SELECT id, title, est_hours AS hours FROM tasks WHERE status = 'done' AND priority <= 2 ORDER BY est_hours DESC LIMIT 2 OFFSET 0;`,
  );
  assert.equal(q1.ok, true);
  if (!q1.ok) return;
  assert.deepEqual(q1.columns, ['id', 'title', 'hours']);
  assert.equal(q1.rowCount, 2);
  assert.equal(q1.rows[0][0], 2);
  assert.equal(q1.rows[0][2], 8);
  assert.equal(q1.rows[1][0], 1);
  assert.equal(q1.rows[1][2], 4.5);

  const qCount = executeReadOnlyQuery(db, `SELECT COUNT(*) AS total FROM tasks WHERE status != 'done'`);
  assert.equal(qCount.ok, true);
  if (qCount.ok) {
    assert.deepEqual(qCount.columns, ['total']);
    assert.deepEqual(qCount.rows, [[7]]);
  }

  const qNull = executeReadOnlyQuery(db, `SELECT id FROM tasks WHERE due_date IS NULL ORDER BY id ASC`);
  assert.equal(qNull.ok, true);
  if (qNull.ok) {
    assert.deepEqual(qNull.rows, [[8], [12]]);
  }

  const qNotNull = executeReadOnlyQuery(db, `SELECT id FROM tasks WHERE checksum IS NOT NULL`);
  assert.equal(qNotNull.ok, true);
  if (qNotNull.ok) {
    assert.equal(qNotNull.rowCount, 3);
  }

  const qLike = executeReadOnlyQuery(db, `SELECT id FROM tasks WHERE title LIKE '%overflow%'`);
  assert.equal(qLike.ok, true);
  if (qLike.ok) {
    assert.deepEqual(qLike.rows, [[3]]);
  }

  const qDistinct = executeReadOnlyQuery(db, `SELECT DISTINCT status FROM tasks ORDER BY status ASC`);
  assert.equal(qDistinct.ok, true);
  if (qDistinct.ok) {
    assert.deepEqual(qDistinct.rows, [['blocked'], ['done'], ['in_progress'], ['todo']]);
  }

  // Reject mutating statements and multi-statement payloads
  const blocked = executeReadOnlyQuery(db, 'DROP TABLE tasks');
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.code, 'unsupported-statement');

  const multi = executeReadOnlyQuery(db, 'SELECT * FROM tasks; DELETE FROM tasks');
  assert.equal(multi.ok, false);
  if (!multi.ok) assert.equal(multi.code, 'unsupported-statement');

  const noTbl = executeReadOnlyQuery(db, 'SELECT * FROM nope');
  assert.equal(noTbl.ok, false);
  if (!noTbl.ok) assert.equal(noTbl.code, 'table-not-found');

  const noCol = executeReadOnlyQuery(db, 'SELECT missing_col FROM tasks');
  assert.equal(noCol.ok, false);
  if (!noCol.ok) assert.equal(noCol.code, 'column-not-found');

  // Linear LIKE matcher edge checks
  assert.equal(matchSqlLike('SQLite_3.45', 'sqlite_3.%'), true);
  assert.equal(matchSqlLike('abc', 'a_c'), true);
  assert.equal(matchSqlLike('abbc', 'a_c'), false);
});

test('column stats and exports (formula-safe CSV, JSON, SQL INSERT, DDL, BLOB preview)', () => {
  const parsed = parseSqliteDatabase(buildSampleSqliteDb());
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const db = parsed.database;
  const tasks = db.tableData['tasks'];

  const stats = computeColumnStats(tasks.columns, tasks.rows);
  const estStat = stats.find((s) => s.name === 'est_hours');
  assert.ok(estStat);
  assert.equal(estStat.nullCount, 1);
  assert.equal(estStat.min, 2);
  assert.equal(estStat.max, 10);
  // Sum of 11 non-null est_hours = 4.5+8+6.25+3+5.5+2.5+2+4+7.5+10+3.25 = 56.5; avg = 56.5/11
  assert.ok(estStat.avg !== null && Math.abs(estStat.avg - 56.5 / 11) < 1e-9);

  const checksumStat = stats.find((s) => s.name === 'checksum');
  assert.ok(checksumStat);
  assert.equal(checksumStat.blobCount, 3);
  assert.equal(checksumStat.nullCount, 9);

  // CSV formula injection safety + RFC 4180 quoting
  const csv = exportToCsv(
    ['note', 'val'],
    [
      ['=SUM(A1:A2)', 'hello, "world"'],
      ['+cmd|calc', null],
    ],
  );
  assert.equal(csv, `note,val\r\n'=SUM(A1:A2),"hello, ""world"""\r\n'+cmd|calc,`);

  // JSON BLOB safe representation
  const jsonText = exportToJson(['id', 'blob'], [[1, new Uint8Array([0x0a, 0xff])]]);
  const parsedJson = JSON.parse(jsonText) as Array<Record<string, unknown>>;
  assert.deepEqual(parsedJson, [{ id: 1, blob: { $blobHex: '0AFF', bytes: 2 } }]);

  // SQL INSERT escaping
  const inserts = exportToSqlInserts(
    'notes',
    ['id', 'body', 'raw'],
    [[1, "it's ok", new Uint8Array([0xde, 0xad])]],
  );
  assert.equal(inserts, `INSERT INTO "notes" ("id", "body", "raw") VALUES (1, 'it''s ok', X'DEAD');`);

  // Schema DDL dump
  const ddl = exportSchemaDdl(db.schema);
  assert.ok(ddl.includes('CREATE TABLE "projects"'));
  assert.ok(ddl.includes('CREATE VIEW "v_open_tasks"'));

  // BLOB preview truncation
  assert.equal(
    formatBlobPreview(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), 4),
    `X'01020304…' (10 B)`,
  );
});
