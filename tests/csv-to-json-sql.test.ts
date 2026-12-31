import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_INPUT_BYTES,
  PREVIEW_ROW_LIMIT,
  SAMPLE_CSV,
  convertCsv,
  detectDelimiter,
  formatSqlLiteral,
  parseCsv,
  quoteIdentifier,
  sanitizeIdentifier,
  type ConvertOptions,
} from '../src/apps/csv-to-json-sql/converter.ts';

function baseOptions(overrides: Partial<ConvertOptions> = {}): ConvertOptions {
  return {
    delimiter: 'auto',
    hasHeader: true,
    trimCells: true,
    skipEmptyLines: true,
    inferTypes: true,
    preserveLeadingZeros: true,
    outputFormat: 'json-objects',
    jsonIndent: 2,
    keyColumn: '',
    sqlDialect: 'postgresql',
    tableName: 'users',
    batchSize: 1,
    includeCreateTable: false,
    ...overrides,
  };
}

describe('csv-to-json-sql worked example', () => {
  const csv = 'id,name,zip,active\n1,"O\'Brien",01234,true';

  it('produces the exact documented JSON output', () => {
    const res = convertCsv(csv, baseOptions({ outputFormat: 'json-objects', jsonIndent: 0 }));
    if (!res.ok) assert.fail(res.error);
    assert.equal(
      res.output,
      '[{"id":1,"name":"O\'Brien","zip":"01234","active":true}]',
    );
    assert.equal(res.extension, 'json');
    assert.equal(res.stats.rows, 1);
    assert.equal(res.stats.columns, 4);
    assert.equal(res.stats.detectedDelimiter, ',');
  });

  it('produces the exact documented PostgreSQL INSERT output', () => {
    const res = convertCsv(
      csv,
      baseOptions({
        outputFormat: 'sql',
        sqlDialect: 'postgresql',
        tableName: 'users',
        batchSize: 1,
        includeCreateTable: false,
      }),
    );
    if (!res.ok) assert.fail(res.error);
    assert.equal(
      res.output,
      'INSERT INTO "users" ("id", "name", "zip", "active") VALUES (1, \'O\'\'Brien\', \'01234\', TRUE);',
    );
    assert.equal(res.extension, 'sql');
  });
});

describe('RFC 4180 CSV parser', () => {
  it('handles quoted fields, escaped quotes, embedded newlines, CRLF, and UTF-8 BOM', () => {
    const input = '\uFEFFid,note\r\n1,"hello, ""world"""\r\n2,"line 1\r\nline 2"\r\n';
    const res = parseCsv(input, {
      delimiter: 'auto',
      hasHeader: true,
      trimCells: true,
      skipEmptyLines: true,
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.delimiter, ',');
    assert.deepEqual(res.rows, [
      ['id', 'note'],
      ['1', 'hello, "world"'],
      ['2', 'line 1\nline 2'],
    ]);
  });

  it('auto-detects comma, semicolon, tab, and pipe delimiters outside quotes', () => {
    assert.equal(detectDelimiter('a,b,c\n1,"x;y;z",3'), ',');
    assert.equal(detectDelimiter('a;b;c\n1;"x,y,z";3'), ';');
    assert.equal(detectDelimiter('a\tb\tc\n1\t"x,y"\t3'), '\t');
    assert.equal(detectDelimiter('a|b|c\n1|"x,y"|3'), '|');
  });

  it('supports custom single-character delimiters and rejects invalid ones', () => {
    const ok = parseCsv('a:b\n1:2', {
      delimiter: 'custom',
      customDelimiter: ':',
      hasHeader: true,
      trimCells: true,
      skipEmptyLines: true,
    });
    if (!ok.ok) assert.fail(ok.error);
    assert.deepEqual(ok.rows, [
      ['a', 'b'],
      ['1', '2'],
    ]);

    for (const bad of ['', '::', '"', '\n', '\r']) {
      const fail = parseCsv('a:b\n1:2', {
        delimiter: 'custom',
        customDelimiter: bad,
        hasHeader: true,
        trimCells: true,
        skipEmptyLines: true,
      });
      assert.equal(fail.ok, false);
      if (!fail.ok) assert.equal(fail.error, 'invalid-delimiter');
    }
  });

  it('respects header toggle, trimming, empty-line skipping, and ragged rows', () => {
    const input = '  a , b  \n\n 1 , 2 , 3 \n 4 \n';
    const res = convertCsv(
      input,
      baseOptions({ hasHeader: true, trimCells: true, skipEmptyLines: true, inferTypes: false }),
    );
    if (!res.ok) assert.fail(res.error);
    assert.deepEqual(res.headers, ['a', 'b', 'col_3']);
    assert.equal(res.stats.rows, 2);
    assert.equal(res.warnings.raggedRows, 2);
    assert.deepEqual(res.typedRows, [
      ['1', '2', '3'],
      ['4', '', ''],
    ]);

    const noHeader = convertCsv(
      'x,y\n1,2',
      baseOptions({ hasHeader: false, inferTypes: false }),
    );
    if (!noHeader.ok) assert.fail(noHeader.error);
    assert.deepEqual(noHeader.headers, ['col_1', 'col_2']);
    assert.equal(noHeader.stats.rows, 2);

    const keepUntrimmed = convertCsv(
      'a,b\n  hi ,  there  ',
      baseOptions({ trimCells: false, inferTypes: false }),
    );
    if (!keepUntrimmed.ok) assert.fail(keepUntrimmed.error);
    assert.deepEqual(keepUntrimmed.typedRows, [['  hi ', '  there  ']]);
  });

  it('deduplicates repeated and empty header names', () => {
    const res = convertCsv('id,,id,id\n1,2,3,4', baseOptions());
    if (!res.ok) assert.fail(res.error);
    assert.deepEqual(res.headers, ['id', 'col_2', 'id_2', 'id_3']);
  });
});

describe('type inference and leading-zero preservation', () => {
  it('infers null, int, float, boolean, and keeps leading-zero and huge IDs as strings', () => {
    const input = [
      'empty,nil,zero,neg,zip,pi,sci,bool_t,bool_f,big_id',
      ',NULL,0,-42,01234,3.14,1.5e2,TRUE,False,9007199254740993',
    ].join('\n');

    const preserved = convertCsv(input, baseOptions({ inferTypes: true, preserveLeadingZeros: true }));
    if (!preserved.ok) assert.fail(preserved.error);
    assert.deepEqual(preserved.typedRows[0], [
      null,
      null,
      0,
      -42,
      '01234',
      3.14,
      150,
      true,
      false,
      '9007199254740993',
    ]);

    const convertedZeros = convertCsv(
      input,
      baseOptions({ inferTypes: true, preserveLeadingZeros: false }),
    );
    if (!convertedZeros.ok) assert.fail(convertedZeros.error);
    assert.equal(convertedZeros.typedRows[0][4], 1234);

    const rawStrings = convertCsv(input, baseOptions({ inferTypes: false }));
    if (!rawStrings.ok) assert.fail(rawStrings.error);
    assert.equal(rawStrings.typedRows[0][0], '');
    assert.equal(rawStrings.typedRows[0][2], '0');
    assert.equal(rawStrings.typedRows[0][7], 'TRUE');
  });
});

describe('JSON output formats', () => {
  it('formats 2D array matrix with and without header row', () => {
    const csv = 'k,v\na,1\nb,2';
    const withHeader = convertCsv(
      csv,
      baseOptions({ outputFormat: 'json-arrays', jsonIndent: 0, hasHeader: true }),
    );
    if (!withHeader.ok) assert.fail(withHeader.error);
    assert.equal(withHeader.output, '[["k","v"],["a",1],["b",2]]');

    const withoutHeader = convertCsv(
      csv,
      baseOptions({ outputFormat: 'json-arrays', jsonIndent: 0, hasHeader: false }),
    );
    if (!withoutHeader.ok) assert.fail(withoutHeader.error);
    assert.equal(withoutHeader.output, '[["k","v"],["a",1],["b",2]]');
  });

  it('builds keyed JSON object, reports duplicate keys, and guards missing key column', () => {
    const csv = 'code,name\nVN,Vietnam\nJP,Japan\nVN,Viet Nam';
    const keyed = convertCsv(
      csv,
      baseOptions({ outputFormat: 'json-keyed', keyColumn: 'code', jsonIndent: 0 }),
    );
    if (!keyed.ok) assert.fail(keyed.error);
    assert.equal(keyed.warnings.duplicateKeys, 1);
    assert.deepEqual(JSON.parse(keyed.output), {
      VN: { code: 'VN', name: 'Viet Nam' },
      JP: { code: 'JP', name: 'Japan' },
    });

    const missing = convertCsv(
      csv,
      baseOptions({ outputFormat: 'json-keyed', keyColumn: 'nonexistent' }),
    );
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.error, 'missing-key-column');
  });

  it('handles __proto__ keys safely without prototype pollution', () => {
    const res = convertCsv(
      'key,val\n__proto__,1',
      baseOptions({ outputFormat: 'json-keyed', keyColumn: 'key', jsonIndent: 0 }),
    );
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.output, '{"__proto__":{"key":"__proto__","val":1}}');
  });

  it('supports 2-space, 4-space, and minified JSON indentation', () => {
    const csv = 'a\n1';
    const pretty2 = convertCsv(csv, baseOptions({ jsonIndent: 2 }));
    const pretty4 = convertCsv(csv, baseOptions({ jsonIndent: 4 }));
    const min = convertCsv(csv, baseOptions({ jsonIndent: 0 }));
    if (!pretty2.ok) assert.fail(pretty2.error);
    if (!pretty4.ok) assert.fail(pretty4.error);
    if (!min.ok) assert.fail(min.error);

    assert.equal(pretty2.output, '[\n  {\n    "a": 1\n  }\n]');
    assert.equal(pretty4.output, '[\n    {\n        "a": 1\n    }\n]');
    assert.equal(min.output, '[{"a":1}]');
  });
});

describe('SQL generation across dialects', () => {
  it('quotes identifiers and formats literals properly per dialect', () => {
    assert.equal(quoteIdentifier('user_data', 'postgresql'), '"user_data"');
    assert.equal(quoteIdentifier('user_data', 'mysql'), '`user_data`');
    assert.equal(quoteIdentifier('user_data', 'sqlite'), '"user_data"');
    assert.equal(quoteIdentifier('user_data', 'sqlserver'), '[user_data]');

    assert.equal(formatSqlLiteral(true, 'postgresql'), 'TRUE');
    assert.equal(formatSqlLiteral(false, 'mysql'), 'FALSE');
    assert.equal(formatSqlLiteral(true, 'sqlite'), '1');
    assert.equal(formatSqlLiteral(false, 'sqlserver'), '0');

    assert.equal(formatSqlLiteral("it's\\ok", 'postgresql'), "'it''s\\ok'");
    assert.equal(formatSqlLiteral("it's\\ok\n2", 'mysql'), "'it\\'s\\\\ok\\n2'");
    assert.equal(formatSqlLiteral("it's", 'sqlite'), "'it''s'");
    assert.equal(formatSqlLiteral('Huế', 'sqlserver'), "N'Huế'");
  });

  it('generates batched multi-row INSERTs and CREATE TABLE DDL with inferred types', () => {
    const csv = 'id,price,active,note\n1,9.5,true,ok\n2,10,false,\n3,11.25,true,hi';
    const res = convertCsv(
      csv,
      baseOptions({
        outputFormat: 'sql',
        sqlDialect: 'mysql',
        tableName: 'items',
        batchSize: 2,
        includeCreateTable: true,
      }),
    );
    if (!res.ok) assert.fail(res.error);
    assert.equal(
      res.output,
      [
        'CREATE TABLE `items` (',
        '  `id` INT NOT NULL,',
        '  `price` DOUBLE NOT NULL,',
        '  `active` BOOLEAN NOT NULL,',
        '  `note` VARCHAR(255)',
        ');',
        '',
        'INSERT INTO `items` (`id`, `price`, `active`, `note`) VALUES',
        "  (1, 9.5, TRUE, 'ok'),",
        '  (2, 10, FALSE, NULL);',
        '',
        'INSERT INTO `items` (`id`, `price`, `active`, `note`) VALUES',
        "  (3, 11.25, TRUE, 'hi');",
      ].join('\n'),
    );
  });

  it('sanitizes unsafe table and column identifiers', () => {
    assert.equal(sanitizeIdentifier('users; DROP TABLE x; --', 'tbl'), 'users_DROP_TABLE_x');
    assert.equal(sanitizeIdentifier('123data', 'tbl'), 't_123data');
    assert.equal(sanitizeIdentifier('!!!', ''), '');

    const res = convertCsv(
      'user-id,user id,first name\n1,2,An',
      baseOptions({
        outputFormat: 'sql',
        sqlDialect: 'sqlserver',
        tableName: 'my-users!',
        includeCreateTable: true,
      }),
    );
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.warnings.sanitizedColumns, true);
    assert.ok(res.output.includes('CREATE TABLE [my_users] ('));
    assert.ok(res.output.includes('[user_id] INT NOT NULL'));
    assert.ok(res.output.includes('[user_id_2] INT NOT NULL'));
    assert.ok(res.output.includes('[first_name] NVARCHAR(255) NOT NULL'));
  });
});

describe('bounds, sample data, and error paths', () => {
  it('parses the built-in SAMPLE_CSV cleanly with embedded quotes and newlines', () => {
    const res = convertCsv(SAMPLE_CSV, baseOptions({ outputFormat: 'json-objects' }));
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.stats.rows, 4);
    assert.equal(res.stats.columns, 8);
    assert.equal(res.typedRows[0][3], '01234');
    assert.equal(res.typedRows[2][7], 'Line 1\nLine 2 with note');
    assert.equal(res.typedRows[3][7], null);
  });

  it('caps previewRows at 20 while stats count all rows', () => {
    const lines = ['id'];
    for (let i = 1; i <= 35; i++) lines.push(String(i));
    const res = convertCsv(lines.join('\n'), baseOptions());
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.stats.rows, 35);
    assert.equal(res.previewRows.length, PREVIEW_ROW_LIMIT);
    assert.equal(res.stats.outputBytes, new TextEncoder().encode(res.output).length);
  });

  it('reports clear error codes for invalid inputs', () => {
    const empty = convertCsv('   \n  ', baseOptions());
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty');

    const unclosed = convertCsv('a,b\n1,"hello', baseOptions());
    assert.equal(unclosed.ok, false);
    if (!unclosed.ok) assert.equal(unclosed.error, 'unclosed-quote');

    const badBatch = convertCsv('a\n1', baseOptions({ outputFormat: 'sql', batchSize: 0 }));
    assert.equal(badBatch.ok, false);
    if (!badBatch.ok) assert.equal(badBatch.error, 'invalid-batch-size');

    const badTable = convertCsv('a\n1', baseOptions({ outputFormat: 'sql', tableName: ';;;' }));
    assert.equal(badTable.ok, false);
    if (!badTable.ok) assert.equal(badTable.error, 'invalid-table-name');

    const tooBig = convertCsv('a'.repeat(MAX_INPUT_BYTES + 1), baseOptions());
    assert.equal(tooBig.ok, false);
    if (!tooBig.ok) assert.equal(tooBig.error, 'limit-bytes');

    const tooManyCols = convertCsv(
      Array.from({ length: 501 }, (_, i) => `c${i}`).join(','),
      baseOptions(),
    );
    assert.equal(tooManyCols.ok, false);
    if (!tooManyCols.ok) assert.equal(tooManyCols.error, 'limit-columns');
  });
});

describe('SQL column names that differ only by case', () => {
  const columns = (csv: string, sqlDialect: ConvertOptions['sqlDialect']) => {
    const res = convertCsv(csv, baseOptions({ outputFormat: 'sql', sqlDialect }));
    if (!res.ok) assert.fail(res.error);
    return { names: res.schema.map((col) => col.sqlName), warned: res.warnings.sanitizedColumns };
  };

  it('suffixes case collisions for case-insensitive dialects', () => {
    for (const dialect of ['mysql', 'sqlite', 'sqlserver'] as const) {
      assert.deepEqual(columns('ID,id\n1,2', dialect), { names: ['ID', 'id_2'], warned: true });
    }
  });

  it('skips a suffix that collides only by case', () => {
    assert.deepEqual(columns('a,A,A_2\n1,2,3', 'mysql').names, ['a', 'A_2', 'A_2_2']);
  });

  it('leaves quoted PostgreSQL names, which are case-sensitive, unchanged', () => {
    assert.deepEqual(columns('ID,id\n1,2', 'postgresql'), { names: ['ID', 'id'], warned: false });
  });
});

describe('decimals that a JavaScript number cannot hold', () => {
  const infer = (cell: string, preserveLeadingZeros = true) => {
    const res = convertCsv(`v\n${cell}`, baseOptions({ preserveLeadingZeros }));
    if (!res.ok) assert.fail(res.error);
    return res.typedRows[0][0];
  };

  it('still converts decimals that survive the conversion', () => {
    assert.equal(infer('1.50'), 1.5);
    assert.equal(infer('-0.0'), 0);
    assert.equal(infer('+2.5E-3'), 0.0025);
    assert.equal(infer('1.7976931348623157e308'), 1.7976931348623157e308);
  });

  it('converts 17-digit round-trip exports, but not an 18th digit', () => {
    assert.equal(infer('0.10000000000000001'), 0.1);
    assert.equal(infer('0.100000000000000012'), '0.100000000000000012');
  });

  it('handles a long run of zeros without stalling', { timeout: 5000 }, () => {
    const cell = `0.1${'0'.repeat(200_000)}1`;
    const start = performance.now();
    assert.equal(infer(cell), cell);
    assert.ok(performance.now() - start < 2000);
  });

  it('keeps extra precision and underflow as text', () => {
    assert.equal(infer('3.14159265358979323846'), '3.14159265358979323846');
    assert.equal(infer('9007199254740993.5'), '9007199254740993.5');
    assert.equal(infer('1e-400'), '1e-400');
    assert.equal(infer('1e400'), '1e400');
  });

  it('keeps a leading-zero exponent code as text unless preservation is off', () => {
    assert.equal(infer('007e2'), '007e2');
    assert.equal(infer('007e2', false), 700);
  });
});

describe('SQL values in mixed-type text columns', () => {
  it('writes the source text, not the inferred value', () => {
    const csv = 'version,flag,zip\n1.10,TRUE,01234\n2.0.1,maybe,70000\n,,';
    for (const sqlDialect of ['postgresql', 'mysql', 'sqlite', 'sqlserver'] as const) {
      const res = convertCsv(
        csv,
        baseOptions({ outputFormat: 'sql', sqlDialect, skipEmptyLines: false }),
      );
      if (!res.ok) assert.fail(res.error);
      assert.ok(res.output.includes("VALUES ('1.10', 'TRUE', '01234');"), res.output);
      assert.ok(res.output.includes("VALUES ('2.0.1', 'maybe', '70000');"), res.output);
      assert.ok(res.output.includes('VALUES (NULL, NULL, NULL);'), res.output);
    }
  });

  it('keeps typed literals in numeric columns and typed values in JSON', () => {
    const sql = convertCsv('price\n1.10\n2', baseOptions({ outputFormat: 'sql' }));
    if (!sql.ok) assert.fail(sql.error);
    assert.ok(sql.output.includes('VALUES (1.1);'), sql.output);

    const json = convertCsv('version\n1.10\n2.0.1', baseOptions({ jsonIndent: 0 }));
    if (!json.ok) assert.fail(json.error);
    assert.equal(json.output, '[{"version":1.1},{"version":"2.0.1"}]');
  });

  it('sizes a text column from the source text it writes', () => {
    const longInteger = '1'.padStart(300, '0');
    const res = convertCsv(
      `code\n${longInteger}\nabc`,
      baseOptions({
        outputFormat: 'sql',
        sqlDialect: 'mysql',
        preserveLeadingZeros: false,
        includeCreateTable: true,
      }),
    );
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.schema[0].sqlType, 'TEXT');
  });
});

describe('SQL identifier length limits', () => {
  const dialects = ['postgresql', 'mysql', 'sqlite', 'sqlserver'] as const;
  const utf8 = (text: string) => new TextEncoder().encode(text).length;
  const run = (csv: string, sqlDialect: ConvertOptions['sqlDialect'], tableName = 'users') => {
    const res = convertCsv(
      csv,
      baseOptions({ outputFormat: 'sql', sqlDialect, tableName, includeCreateTable: true }),
    );
    if (!res.ok) assert.fail(res.error);
    return { ...res, names: res.schema.map((col) => col.sqlName) };
  };

  it('keeps PostgreSQL names distinct within 63 bytes', () => {
    const shared = 'a'.repeat(65);
    const res = run(`${shared}bbbbb,${shared}ccccc\n1,2`, 'postgresql');
    assert.deepEqual(res.names, ['a'.repeat(63), `${'a'.repeat(61)}_2`]);
    assert.equal(res.warnings.sanitizedColumns, true);
  });

  it('cuts MySQL names to 64 characters and leaves 64-character names', () => {
    const long = run(`${'m'.repeat(70)}\n1`, 'mysql');
    assert.deepEqual(long.names, ['m'.repeat(64)]);
    assert.equal(long.warnings.sanitizedColumns, true);
    const exact = run(`${'m'.repeat(64)}\n1`, 'mysql');
    assert.deepEqual(exact.names, ['m'.repeat(64)]);
    assert.equal(exact.warnings.sanitizedColumns, false);
  });

  it('keeps MySQL suffixes within the limit and case-insensitive', () => {
    const res = run(`${'M'.repeat(70)},${'m'.repeat(70)}\n1,2`, 'mysql');
    assert.deepEqual(res.names, ['M'.repeat(64), `${'m'.repeat(62)}_2`]);
  });

  it('cuts multibyte PostgreSQL names between characters', () => {
    const res = run(`${'列'.repeat(40)}\n1`, 'postgresql');
    assert.deepEqual(res.names, ['列'.repeat(21)]);
    assert.ok(utf8(res.names[0]) <= 63);
    const astral = run(`${'𠮷'.repeat(20)}\n1`, 'postgresql');
    assert.deepEqual(astral.names, ['𠮷'.repeat(15)]);
  });

  it('cuts SQL Server names to 128 characters without splitting a surrogate pair', () => {
    assert.deepEqual(run(`${'s'.repeat(130)}\n1`, 'sqlserver').names, ['s'.repeat(128)]);
    assert.deepEqual(run(`s${'𠮷'.repeat(70)}\n1`, 'sqlserver').names, [`s${'𠮷'.repeat(63)}`]);
  });

  it('does not limit SQLite names', () => {
    const name = 'q'.repeat(300);
    assert.deepEqual(run(`${name}\n1`, 'sqlite', name).names, [name]);
    assert.ok(run('a\n1', 'sqlite', name).output.includes(`CREATE TABLE "${name}" (`));
  });

  it('applies the same limit to the table name', () => {
    const table = 't'.repeat(200);
    const output = (dialect: ConvertOptions['sqlDialect']) => run('a\n1', dialect, table).output;
    assert.ok(output('postgresql').includes(`INSERT INTO "${'t'.repeat(63)}" (`));
    assert.ok(output('mysql').includes(`CREATE TABLE \`${'t'.repeat(64)}\` (`));
    assert.ok(output('sqlserver').includes(`CREATE TABLE [${'t'.repeat(128)}] (`));
  });

  it('leaves JSON keys at full length', () => {
    const name = 'j'.repeat(200);
    const res = convertCsv(`${name}\n1`, baseOptions({ jsonIndent: 0 }));
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.output, `[{"${name}":1}]`);
  });

  it('leaves short names unchanged in every dialect', () => {
    for (const dialect of dialects) {
      const res = run('id,full_name\n1,An', dialect);
      assert.deepEqual(res.names, ['id', 'full_name']);
      assert.equal(res.warnings.sanitizedColumns, false);
    }
  });
});
