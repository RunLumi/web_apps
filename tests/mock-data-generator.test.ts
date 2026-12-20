import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_TABLE_NAME,
  FIELD_TYPE_IDS,
  MAX_FIELDS,
  MAX_ROWS,
  MAX_SEED,
  PRESET_IDS,
  PREVIEW_ROW_LIMIT,
  generateMockData,
  getPresetFields,
  getPresetTableName,
  mulberry32,
  parseSeedInput,
  type CellValue,
  type FieldConfig,
} from '../src/apps/mock-data-generator/mock.ts';

test('worked example matches exact deterministic JSON output and stats', () => {
  const res = generateMockData({
    fields: [
      { id: '1', name: 'id', type: 'id', nullPercent: 0 },
      { id: '2', name: 'full_name', type: 'fullName', nullPercent: 0 },
      { id: '3', name: 'email', type: 'email', nullPercent: 0 },
      { id: '4', name: 'role', type: 'enum', nullPercent: 0, choices: 'admin,editor,viewer' },
    ],
    rows: 2,
    seed: 42,
    format: 'json',
    jsonIndent: 0,
    tableName: 'users',
  });

  if (!res.ok) assert.fail(res.error);

  assert.equal(
    res.jsonText,
    '[{"id":1,"full_name":"Samuel Haddad","email":"samuel.haddad86@example.net","role":"admin"},{"id":2,"full_name":"Yuki Okafor","email":"yuki.okafor66@example.net","role":"editor"}]',
  );
  assert.equal(
    res.csvText,
    'id,full_name,email,role\n1,Samuel Haddad,samuel.haddad86@example.net,admin\n2,Yuki Okafor,yuki.okafor66@example.net,editor',
  );
  assert.equal(
    res.sqlText,
    `INSERT INTO "users" ("id", "full_name", "email", "role") VALUES (1, 'Samuel Haddad', 'samuel.haddad86@example.net', 'admin');\nINSERT INTO "users" ("id", "full_name", "email", "role") VALUES (2, 'Yuki Okafor', 'yuki.okafor66@example.net', 'editor');`,
  );
  assert.deepEqual(res.stats, {
    rows: 2,
    fields: 4,
    outputBytes: 178,
    nullCells: 0,
    totalCells: 8,
    seed: 42,
  });
});

test('mulberry32 is deterministic and bounded in [0, 1)', () => {
  const a = mulberry32(123456);
  const b = mulberry32(123456);
  const seqA = Array.from({ length: 12 }, () => a());
  const seqB = Array.from({ length: 12 }, () => b());

  assert.deepEqual(seqA, seqB);
  for (const n of seqA) {
    assert.ok(n >= 0 && n < 1, `Expected ${n} in [0, 1)`);
  }
});

test('same seed reproduces identical records; different seeds differ', () => {
  const fields = getPresetFields('users');
  const r1 = generateMockData({
    fields,
    rows: 5,
    seed: 777,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  const r2 = generateMockData({
    fields,
    rows: 5,
    seed: 777,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  const r3 = generateMockData({
    fields,
    rows: 5,
    seed: 778,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });

  if (!r1.ok) assert.fail(r1.error);
  if (!r2.ok) assert.fail(r2.error);
  if (!r3.ok) assert.fail(r3.error);

  assert.equal(r1.jsonText, r2.jsonText);
  assert.notEqual(r1.jsonText, r3.jsonText);
});

test('all 24 field types satisfy safe synthetic format guarantees', () => {
  assert.equal(FIELD_TYPE_IDS.length, 24);
  const fields: FieldConfig[] = FIELD_TYPE_IDS.map((type, idx) => ({
    id: `f_${idx}`,
    name: `col_${type}`,
    type,
    nullPercent: 0,
    min: type === 'integer' ? 10 : type === 'float' ? -5 : type === 'currency' ? 1 : undefined,
    max: type === 'integer' ? 20 : type === 'float' ? 5 : type === 'currency' ? 99 : undefined,
    decimals: type === 'float' ? 3 : undefined,
    choices: type === 'enum' ? 'one,two,three' : undefined,
  }));

  const res = generateMockData({
    fields,
    rows: 40,
    seed: 101,
    format: 'json',
    jsonIndent: 0,
    tableName: DEFAULT_TABLE_NAME,
  });

  if (!res.ok) assert.fail(res.error);

  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
  const emailRe = /^[a-z]+\.[a-z]+\d{2}@example\.(com|org|net)$/u;
  const domainRe = /^[a-z]+\.example\.(com|org|net)$/u;
  const urlRe = /^https:\/\/[a-z]+\.example\.(com|org|net)\/[a-z]+\/\d{3}$/u;
  const phoneRe = /^\+1-555-01\d{2}$/u;
  const ipv4Re = /^(192\.0\.2|198\.51\.100|203\.0\.113)\.([1-9]|[1-9]\d|1\d{2}|2[0-4]\d|25[0-4])$/u;
  const dateRe = /^\d{4}-\d{2}-\d{2}$/u;
  const tsRe = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;
  const postalRe = /^\d{5}$/u;

  for (let i = 0; i < res.records.length; i++) {
    const rec: Record<string, CellValue> = res.records[i]!;
    assert.equal(rec.col_id, i + 1);
    assert.match(String(rec.col_uuid), uuidRe);
    assert.ok(String(rec.col_fullName).includes(' '));
    assert.equal(rec.col_fullName, `${String(rec.col_firstName)} ${String(rec.col_lastName)}`);
    assert.match(String(rec.col_email), emailRe);
    assert.ok(String(rec.col_email).startsWith(`${String(rec.col_username)}@`));
    assert.match(String(rec.col_phone), phoneRe);
    assert.match(String(rec.col_domain), domainRe);
    assert.match(String(rec.col_url), urlRe);
    assert.match(String(rec.col_ipv4), ipv4Re);
    assert.match(String(rec.col_postalCode), postalRe);
    assert.match(String(rec.col_date), dateRe);
    assert.match(String(rec.col_timestamp), tsRe);
    assert.equal(typeof rec.col_boolean, 'boolean');
    assert.ok(['one', 'two', 'three'].includes(String(rec.col_enum)));

    const intVal = Number(rec.col_integer);
    assert.ok(Number.isInteger(intVal) && intVal >= 10 && intVal <= 20);

    const floatVal = Number(rec.col_float);
    assert.ok(floatVal >= -5 && floatVal <= 5);

    const currencyVal = Number(rec.col_currency);
    assert.ok(currencyVal >= 1 && currencyVal <= 99);
  }
});

test('null probability exports null in JSON, empty in CSV/TSV, and NULL in SQL', () => {
  const res = generateMockData({
    fields: [
      { id: '1', name: 'id', type: 'id', nullPercent: 0 },
      { id: '2', name: 'note', type: 'sentence', nullPercent: 50 },
    ],
    rows: 100,
    seed: 9,
    format: 'sql',
    jsonIndent: 2,
    tableName: 'notes',
  });

  if (!res.ok) assert.fail(res.error);

  assert.ok(res.stats.nullCells > 20 && res.stats.nullCells < 80, `Unexpected null count ${res.stats.nullCells}`);
  assert.ok(res.jsonText.includes(': null'));
  assert.ok(res.sqlText.includes('NULL);'));
  const csvLines = res.csvText.split('\n');
  assert.ok(csvLines.some((line) => line.endsWith(',')));
  const tsvLines = res.tsvText.split('\n');
  assert.ok(tsvLines.some((line) => line.endsWith('\t')));
});

test('RFC 4180 CSV, TSV, and SQL escaping handle commas, quotes, and apostrophes', () => {
  const res = generateMockData({
    fields: [
      { id: '1', name: 'label', type: 'enum', nullPercent: 0, choices: 'alpha,beta' },
      {
        id: '2',
        name: 'quoted',
        type: 'enum',
        nullPercent: 0,
        choices: 'O\'Brien "VIP"',
      },
      { id: '3', name: 'price', type: 'currency', nullPercent: 0, min: 12.5, max: 12.5 },
      { id: '4', name: 'active', type: 'boolean', nullPercent: 0 },
    ],
    rows: 1,
    seed: 5,
    format: 'csv',
    jsonIndent: 2,
    tableName: 'edge_cases',
  });

  if (!res.ok) assert.fail(res.error);

  assert.ok(res.csvText.includes('"O\'Brien ""VIP"""'));
  assert.ok(res.csvText.includes('12.50'));
  assert.ok(res.tsvText.includes('"O\'Brien ""VIP"""'));
  assert.ok(res.sqlText.includes(`'O''Brien "VIP"'`));
  assert.ok(res.sqlText.includes('12.50'));
  assert.ok(res.sqlText.includes('TRUE') || res.sqlText.includes('FALSE'));
});

test('all 5 presets generate valid data and cap table preview at 25 rows', () => {
  for (const preset of PRESET_IDS) {
    const res = generateMockData({
      fields: getPresetFields(preset),
      rows: 40,
      seed: 123,
      format: 'table',
      jsonIndent: 2,
      tableName: getPresetTableName(preset),
    });

    if (!res.ok) assert.fail(`${preset}: ${res.error}`);
    assert.equal(res.records.length, 40);
    assert.equal(res.previewRows.length, PREVIEW_ROW_LIMIT);
    assert.equal(res.activeText, res.jsonText);
  }
});

test('boundary cases succeed: rows=1, rows=500, seed=0, seed=MAX_SEED, fields=30', () => {
  const maxFields: FieldConfig[] = Array.from({ length: MAX_FIELDS }, (_, i) => ({
    id: `m_${i}`,
    name: `f_${i}`,
    type: 'integer',
    nullPercent: 0,
    min: 7,
    max: 7,
  }));

  const res = generateMockData({
    fields: maxFields,
    rows: MAX_ROWS,
    seed: MAX_SEED,
    format: 'csv',
    jsonIndent: 0,
    tableName: 'max_test',
  });

  if (!res.ok) assert.fail(res.error);
  assert.equal(res.stats.rows, MAX_ROWS);
  assert.equal(res.stats.fields, MAX_FIELDS);
  assert.equal(res.stats.seed, MAX_SEED);
  assert.equal(res.records[0]?.f_0, 7);

  const minRes = generateMockData({
    fields: [{ id: 'a', name: 'x', type: 'id', nullPercent: 0 }],
    rows: 1,
    seed: 0,
    format: 'tsv',
    jsonIndent: 0,
    tableName: 't',
  });

  if (!minRes.ok) assert.fail(minRes.error);
  assert.equal(minRes.tsvText, 'x\n1');
});

test('validation rejects invalid inputs with exact error codes', () => {
  const baseField: FieldConfig = { id: '1', name: 'id', type: 'id', nullPercent: 0 };

  const noFields = generateMockData({
    fields: [] as FieldConfig[],
    rows: 5,
    seed: 1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(noFields.ok, false);
  if (!noFields.ok) assert.equal(noFields.error, 'no-fields');

  const tooMany = generateMockData({
    fields: Array.from({ length: MAX_FIELDS + 1 }, (_, i) => ({
      id: `f_${i}`,
      name: `c_${i}`,
      type: 'id',
      nullPercent: 0,
    })),
    rows: 5,
    seed: 1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.error, 'too-many-fields');

  const emptyName = generateMockData({
    fields: [{ id: '1', name: '   ', type: 'id', nullPercent: 0 }],
    rows: 5,
    seed: 1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(emptyName.ok, false);
  if (!emptyName.ok) assert.equal(emptyName.error, 'empty-field-name');

  const duplicateName = generateMockData({
    fields: [
      { id: '1', name: 'email', type: 'email', nullPercent: 0 },
      { id: '2', name: 'email', type: 'sentence', nullPercent: 0 },
    ],
    rows: 5,
    seed: 1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(duplicateName.ok, false);
  if (!duplicateName.ok) assert.equal(duplicateName.error, 'duplicate-field-name');

  const badRows = generateMockData({
    fields: [baseField],
    rows: 501,
    seed: 1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(badRows.ok, false);
  if (!badRows.ok) assert.equal(badRows.error, 'invalid-rows');

  const badSeed = generateMockData({
    fields: [baseField],
    rows: 5,
    seed: -1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(badSeed.ok, false);
  if (!badSeed.ok) assert.equal(badSeed.error, 'invalid-seed');

  const badNull = generateMockData({
    fields: [{ id: '1', name: 'x', type: 'id', nullPercent: 60 }],
    rows: 5,
    seed: 1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(badNull.ok, false);
  if (!badNull.ok) assert.equal(badNull.error, 'invalid-null-percent');

  const badRange = generateMockData({
    fields: [{ id: '1', name: 'qty', type: 'integer', nullPercent: 0, min: 10, max: 5 }],
    rows: 5,
    seed: 1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(badRange.ok, false);
  if (!badRange.ok) assert.equal(badRange.error, 'invalid-range');

  const badFloatIntRange = generateMockData({
    fields: [{ id: '1', name: 'qty', type: 'integer', nullPercent: 0, min: 1.5, max: 5 }],
    rows: 5,
    seed: 1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(badFloatIntRange.ok, false);
  if (!badFloatIntRange.ok) assert.equal(badFloatIntRange.error, 'invalid-range');

  const badDecimals = generateMockData({
    fields: [{ id: '1', name: 'ratio', type: 'float', nullPercent: 0, min: 0, max: 1, decimals: 8 }],
    rows: 5,
    seed: 1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(badDecimals.ok, false);
  if (!badDecimals.ok) assert.equal(badDecimals.error, 'invalid-decimals');

  const emptyEnum = generateMockData({
    fields: [{ id: '1', name: 'status', type: 'enum', nullPercent: 0, choices: ' , , ' }],
    rows: 5,
    seed: 1,
    format: 'json',
    jsonIndent: 2,
    tableName: 'users',
  });
  assert.equal(emptyEnum.ok, false);
  if (!emptyEnum.ok) assert.equal(emptyEnum.error, 'empty-enum');

  const badTable = generateMockData({
    fields: [baseField],
    rows: 5,
    seed: 1,
    format: 'sql',
    jsonIndent: 2,
    tableName: '123-bad; DROP TABLE users;',
  });
  assert.equal(badTable.ok, false);
  if (!badTable.ok) assert.equal(badTable.error, 'invalid-table-name');
});

test('parseSeedInput accepts unsigned 32-bit integers and rejects invalid strings', () => {
  assert.deepEqual(parseSeedInput('0'), { ok: true, seed: 0 });
  assert.deepEqual(parseSeedInput(' 42 '), { ok: true, seed: 42 });
  assert.deepEqual(parseSeedInput(String(MAX_SEED)), { ok: true, seed: MAX_SEED });
  assert.equal(parseSeedInput(String(MAX_SEED + 1)).ok, false);
  assert.equal(parseSeedInput('-5').ok, false);
  assert.equal(parseSeedInput('3.14').ok, false);
  assert.equal(parseSeedInput('abc').ok, false);
  assert.equal(parseSeedInput('').ok, false);
});
