import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_COLUMNS,
  MAX_REGEX_LENGTH,
  PRESET_DATA,
  buildInitialColumns,
  detectColumnType,
  detectDelimiter,
  exportTable,
  neutralizeFormulaCell,
  parseCsv,
  parseIsoDateValue,
  parseNumericValue,
  profileColumns,
  runPipeline,
  validateRegexPattern,
} from '../src/apps/csv-filter-dedupe-sorter/csvPipe.ts';

describe('detectDelimiter', () => {
  it('detects comma, semicolon, tab, and pipe delimiters', () => {
    assert.equal(detectDelimiter('a,b,c\n1,2,3\n4,5,6'), ',');
    assert.equal(detectDelimiter('a;b;c\n1;2;3\n4;5;6'), ';');
    assert.equal(detectDelimiter('a\tb\tc\n1\t2\t3\n4\t5\t6'), '\t');
    assert.equal(detectDelimiter('a|b|c\n1|2|3\n4|5|6'), '|');
  });

  it('ignores delimiters inside quoted fields', () => {
    const csv = 'id;note;amount\n1;"hello, world, foo, bar";10\n2;"a,b,c";20';
    assert.equal(detectDelimiter(csv), ';');
  });
});

describe('parseCsv (RFC 4180)', () => {
  it('parses quoted commas, doubled quotes, embedded newlines, CRLF, and UTF-8 BOM', () => {
    const raw =
      '\uFEFFid,name,bio\r\n' +
      '1,"Smith, ""Alice""","line1\r\nline2"\r\n' +
      '2,"Bob, Jr.","single line"\r\n';
    const res = parseCsv(raw, {
      delimiter: 'auto',
      hasHeader: true,
      trimCells: true,
      skipEmptyRows: true,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.table.delimiter, ',');
    assert.deepEqual(res.table.headers, ['id', 'name', 'bio']);
    assert.equal(res.table.rows.length, 2);
    assert.deepEqual(res.table.rows[0], ['1', 'Smith, "Alice"', 'line1\nline2']);
    assert.deepEqual(res.table.rows[1], ['2', 'Bob, Jr.', 'single line']);
  });

  it('pads ragged rows and counts them', () => {
    const raw = 'a,b,c\n1,2\n3,4,5\n6';
    const res = parseCsv(raw, {
      delimiter: ',',
      hasHeader: true,
      trimCells: true,
      skipEmptyRows: true,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.table.raggedRows, 2);
    assert.deepEqual(res.table.rows[0], ['1', '2', '']);
    assert.deepEqual(res.table.rows[2], ['6', '', '']);
  });

  it('generates column headers when hasHeader is false and deduplicates duplicate headers', () => {
    const noHead = parseCsv('1,2\n3,4', {
      delimiter: ',',
      hasHeader: false,
      trimCells: true,
      skipEmptyRows: true,
    });
    assert.equal(noHead.ok, true);
    if (!noHead.ok) return;
    assert.deepEqual(noHead.table.headers, ['col_1', 'col_2']);
    assert.equal(noHead.table.rows.length, 2);

    const dupHead = parseCsv('x,x,\n1,2,3', {
      delimiter: ',',
      hasHeader: true,
      trimCells: true,
      skipEmptyRows: true,
    });
    assert.equal(dupHead.ok, true);
    if (!dupHead.ok) return;
    assert.deepEqual(dupHead.table.headers, ['x', 'x_2', 'col_3']);
  });

  it('returns clear errors on empty input, unclosed quote, and too many columns', () => {
    assert.deepEqual(
      parseCsv('   \n  ', { delimiter: 'auto', hasHeader: true, trimCells: true, skipEmptyRows: true }),
      { ok: false, error: 'empty' },
    );
    assert.deepEqual(
      parseCsv('a,b\n1,"oops', { delimiter: 'auto', hasHeader: true, trimCells: true, skipEmptyRows: true }),
      { ok: false, error: 'unclosed-quote' },
    );
    const wideHeader = Array.from({ length: MAX_COLUMNS + 1 }, (_, i) => `c${i}`).join(',');
    assert.deepEqual(
      parseCsv(wideHeader, { delimiter: ',', hasHeader: true, trimCells: true, skipEmptyRows: true }),
      { ok: false, error: 'limit-columns' },
    );
  });
});

describe('presets & worked example verification', () => {
  it('auto-detects distinct delimiters for all 3 presets', () => {
    const crm = parseCsv(PRESET_DATA.crm, { delimiter: 'auto', hasHeader: true, trimCells: true, skipEmptyRows: true });
    const ecom = parseCsv(PRESET_DATA.ecommerce, { delimiter: 'auto', hasHeader: true, trimCells: true, skipEmptyRows: true });
    const logs = parseCsv(PRESET_DATA.serverLog, { delimiter: 'auto', hasHeader: true, trimCells: true, skipEmptyRows: true });
    assert.equal(crm.ok && crm.table.delimiter, ',');
    assert.equal(ecom.ok && ecom.table.delimiter, ';');
    assert.equal(logs.ok && logs.table.delimiter, '|');
    assert.equal(crm.ok && crm.table.rows.length, 12);
    assert.equal(ecom.ok && ecom.table.rows.length, 12);
    assert.equal(logs.ok && logs.table.rows.length, 12);
  });

  it('matches the exact documented worked example on CRM Contacts', () => {
    const parsed = parseCsv(PRESET_DATA.crm, {
      delimiter: 'auto',
      hasHeader: true,
      trimCells: true,
      skipEmptyRows: true,
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const emailIdx = parsed.table.headers.indexOf('email');
    const dealIdx = parsed.table.headers.indexOf('deal_value');
    const idIdx = parsed.table.headers.indexOf('id');

    const result = runPipeline(parsed.table, {
      columns: buildInitialColumns(parsed.table.headers),
      filterCombinator: 'AND',
      filters: [
        { id: 'r1', columnIndex: emailIdx, operator: 'notEmpty', value: '', caseSensitive: false },
        { id: 'r2', columnIndex: dealIdx, operator: 'gte', value: '10000', caseSensitive: false },
      ],
      dedupe: {
        enabled: true,
        allColumns: false,
        keyColumns: [emailIdx],
        keep: 'last',
        caseInsensitive: true,
      },
      primarySort: { columnIndex: dealIdx, type: 'number', dir: 'desc' },
      secondarySort: null,
    });

    assert.equal(result.rawRows, 12);
    assert.equal(result.afterFilterRows, 7);
    assert.equal(result.afterDedupeRows, 5);
    assert.equal(result.droppedByFilter, 5);
    assert.equal(result.droppedByDedupe, 2);
    assert.deepEqual(
      result.outputRows.map((r) => [r[idIdx], r[dealIdx]]),
      [
        ['106', '31000'],
        ['111', '29500'],
        ['110', '22000'],
        ['103', '18900'],
        ['108', '15200'],
      ],
    );
  });
});

describe('filter engine', () => {
  const table = (() => {
    const p = parseCsv(
      'id,name,score,tag\n1,Alpha,10,pro\n2,beta,25,\n3,Gamma,50,PRO\n4,delta,notanumber,free\n5,alphabet,5,free',
      { delimiter: ',', hasHeader: true, trimCells: true, skipEmptyRows: true },
    );
    assert.equal(p.ok, true);
    if (!p.ok) throw new Error('fixture failed');
    return p.table;
  })();

  it('supports string, empty, numeric, and regex operators with AND / OR combinators', () => {
    const cols = buildInitialColumns(table.headers);

    const containsRes = runPipeline(table, {
      columns: cols,
      filterCombinator: 'AND',
      filters: [{ id: 'f1', columnIndex: 1, operator: 'contains', value: 'alpha', caseSensitive: false }],
      dedupe: { enabled: false, allColumns: false, keyColumns: [], keep: 'first', caseInsensitive: true },
      primarySort: null,
      secondarySort: null,
    });
    assert.deepEqual(containsRes.outputRows.map((r) => r[0]), ['1', '5']);

    const caseSens = runPipeline(table, {
      columns: cols,
      filterCombinator: 'AND',
      filters: [{ id: 'f1', columnIndex: 1, operator: 'startsWith', value: 'Alpha', caseSensitive: true }],
      dedupe: { enabled: false, allColumns: false, keyColumns: [], keep: 'first', caseInsensitive: true },
      primarySort: null,
      secondarySort: null,
    });
    assert.deepEqual(caseSens.outputRows.map((r) => r[0]), ['1']);

    const numericGt = runPipeline(table, {
      columns: cols,
      filterCombinator: 'AND',
      filters: [{ id: 'f1', columnIndex: 2, operator: 'gt', value: '20', caseSensitive: false }],
      dedupe: { enabled: false, allColumns: false, keyColumns: [], keep: 'first', caseInsensitive: true },
      primarySort: null,
      secondarySort: null,
    });
    assert.deepEqual(numericGt.outputRows.map((r) => r[0]), ['2', '3']);

    const orCombo = runPipeline(table, {
      columns: cols,
      filterCombinator: 'OR',
      filters: [
        { id: 'f1', columnIndex: 3, operator: 'isEmpty', value: '', caseSensitive: false },
        { id: 'f2', columnIndex: 2, operator: 'lte', value: '5', caseSensitive: false },
      ],
      dedupe: { enabled: false, allColumns: false, keyColumns: [], keep: 'first', caseInsensitive: true },
      primarySort: null,
      secondarySort: null,
    });
    assert.deepEqual(orCombo.outputRows.map((r) => r[0]), ['2', '5']);

    const regexRes = runPipeline(table, {
      columns: cols,
      filterCombinator: 'AND',
      filters: [{ id: 'f1', columnIndex: 1, operator: 'regex', value: '^(b|g)', caseSensitive: false }],
      dedupe: { enabled: false, allColumns: false, keyColumns: [], keep: 'first', caseInsensitive: true },
      primarySort: null,
      secondarySort: null,
    });
    assert.deepEqual(regexRes.outputRows.map((r) => r[0]), ['2', '3']);
  });

  it('catches invalid and oversized regex safely without throwing', () => {
    assert.equal(validateRegexPattern('[unclosed', false), null);
    assert.equal(validateRegexPattern('a'.repeat(MAX_REGEX_LENGTH + 1), false), null);

    const res = runPipeline(table, {
      columns: buildInitialColumns(table.headers),
      filterCombinator: 'AND',
      filters: [
        { id: 'bad-1', columnIndex: 1, operator: 'regex', value: '(unclosed', caseSensitive: false },
        { id: 'bad-2', columnIndex: 1, operator: 'regex', value: 'x'.repeat(MAX_REGEX_LENGTH + 5), caseSensitive: false },
      ],
      dedupe: { enabled: false, allColumns: false, keyColumns: [], keep: 'first', caseInsensitive: true },
      primarySort: null,
      secondarySort: null,
    });
    assert.deepEqual(res.invalidRegexRuleIds, ['bad-1', 'bad-2']);
    assert.equal(res.outputRows.length, 5);
  });
});

describe('composite deduplication, sorting, column manager & profiler', () => {
  it('deduplicates composite keys without delimiter collision and respects keep first/last', () => {
    const p = parseCsv(
      'k1,k2,val\na|b,c,1\na,b|c,2\nA|B,c,3',
      { delimiter: ',', hasHeader: true, trimCells: true, skipEmptyRows: true },
    );
    assert.equal(p.ok, true);
    if (!p.ok) return;

    const keepFirst = runPipeline(p.table, {
      columns: buildInitialColumns(p.table.headers),
      filterCombinator: 'AND',
      filters: [],
      dedupe: { enabled: true, allColumns: false, keyColumns: [0, 1], keep: 'first', caseInsensitive: true },
      primarySort: null,
      secondarySort: null,
    });
    assert.deepEqual(keepFirst.outputRows.map((r) => r[2]), ['1', '2']);
    assert.equal(keepFirst.droppedByDedupe, 1);

    const keepLast = runPipeline(p.table, {
      columns: buildInitialColumns(p.table.headers),
      filterCombinator: 'AND',
      filters: [],
      dedupe: { enabled: true, allColumns: false, keyColumns: [0, 1], keep: 'last', caseInsensitive: true },
      primarySort: null,
      secondarySort: null,
    });
    assert.deepEqual(keepLast.outputRows.map((r) => r[2]), ['2', '3']);
  });

  it('sorts multi-key with numeric, date, blanks-last, and reorders/renames/hides columns', () => {
    const p = parseCsv(
      'grp,score,dt\nb,10,2026-01-05\na,100,2026-03-01\na,20,2026-02-01\nb,,2026-01-01\na,20,2026-01-10',
      { delimiter: ',', hasHeader: true, trimCells: true, skipEmptyRows: true },
    );
    assert.equal(p.ok, true);
    if (!p.ok) return;

    const baseCols = buildInitialColumns(p.table.headers);
    const customCols = [
      { ...baseCols[2], outputName: 'date' },
      { ...baseCols[0], visible: false },
      { ...baseCols[1], outputName: 'points' },
    ];

    const res = runPipeline(p.table, {
      columns: customCols,
      filterCombinator: 'AND',
      filters: [],
      dedupe: { enabled: false, allColumns: false, keyColumns: [], keep: 'first', caseInsensitive: true },
      primarySort: { columnIndex: 1, type: 'number', dir: 'asc' },
      secondarySort: { columnIndex: 2, type: 'date', dir: 'desc' },
    });

    assert.deepEqual(res.outputHeaders, ['date', 'points']);
    assert.deepEqual(res.outputRows, [
      ['2026-01-05', '10'],
      ['2026-02-01', '20'],
      ['2026-01-10', '20'],
      ['2026-03-01', '100'],
      ['2026-01-01', ''],
    ]);
  });

  it('profiles column types, distinct counts, unique ratio, blanks, and min/max accurately', () => {
    assert.equal(parseNumericValue('1,234.50'), 1234.5);
    assert.equal(parseNumericValue('abc'), null);
    assert.equal(parseIsoDateValue('2026-02-30'), null);
    assert.notEqual(parseIsoDateValue('2026-02-28'), null);
    assert.equal(detectColumnType(['10', '20', '30', '']), 'number');
    assert.equal(detectColumnType(['2026-01-01', '2026-02-02']), 'date');

    const profiles = profileColumns(
      ['price', 'day', 'note'],
      [
        ['100', '2026-11-05', 'b'],
        ['25', '2026-01-01', 'a'],
        ['100', '', 'b'],
        ['', '2026-06-15', ''],
      ],
    );

    assert.equal(profiles[0].detectedType, 'number');
    assert.equal(profiles[0].distinctCount, 2);
    assert.equal(profiles[0].blankCount, 1);
    assert.equal(profiles[0].minValue, '25');
    assert.equal(profiles[0].maxValue, '100');
    assert.equal(Math.round(profiles[0].uniqueRatio * 100), 67);

    assert.equal(profiles[1].detectedType, 'date');
    assert.equal(profiles[1].minValue, '2026-01-01');
    assert.equal(profiles[1].maxValue, '2026-11-05');
  });
});

describe('formula neutralization & exporters', () => {
  it('neutralizes risky formula prefixes while preserving plain numeric literals', () => {
    assert.equal(neutralizeFormulaCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(neutralizeFormulaCell('+cmd|\' /C calc\'!A0'), "'+cmd|' /C calc'!A0");
    assert.equal(neutralizeFormulaCell('-1+1'), "'-1+1");
    assert.equal(neutralizeFormulaCell('@SUM(1)'), "'@SUM(1)");
    assert.equal(neutralizeFormulaCell('-15.50'), '-15.50');
    assert.equal(neutralizeFormulaCell('+42'), '+42');
    assert.equal(neutralizeFormulaCell('normal text'), 'normal text');
  });

  it('neutralizes triggers after whitespace, control chars, BOM, newline, and full-width chars', () => {
    const payloads = [
      '   =SUM(A1:A2)',
      '\u0000=1+1',
      '\u000b=1+1',
      '\u007f=1+1',
      '\u0085=1+1',
      '\u009f+1+1',
      '\uFEFF=1+1',
      '\u00A0@SUM(1)',
      '＝SUM(A1:A2)',
      '＋cmd',
      '－1+1',
      '＠SUM(1)',
      '\uFEFF＝1+1',
      '\t-15.50',
      '\r-15.50',
      '\n-15.50',
      '\uFEFF-15.50',
      ' -15.50',
      '\nfoo',
    ];
    for (const payload of payloads) {
      assert.equal(neutralizeFormulaCell(payload), `'${payload}`, `failed for ${JSON.stringify(payload)}`);
    }
    const csv = exportTable(['hdr'], [['\uFEFF=1+1', '＝2+2', '\nbar']], 'csv', { formulaSafe: true });
    assert.equal(csv.content, 'hdr\n\'\uFEFF=1+1,\'＝2+2,"\'\nbar"');
    const unsafe = exportTable(['hdr'], [['\uFEFF=1+1']], 'csv', { formulaSafe: false });
    assert.equal(unsafe.content, 'hdr\n\uFEFF=1+1');
  });

  it('exports CSV, TSV, and JSON safely', () => {
    const headers = ['name', 'formula', 'val'];
    const rows = [
      ['Alice, A.', '=1+1', '-42.5'],
      ['Bob "B"', 'ok', '10'],
    ];

    const csv = exportTable(headers, rows, 'csv', { formulaSafe: true });
    assert.equal(csv.extension, 'csv');
    assert.equal(
      csv.content,
      'name,formula,val\n"Alice, A.",\'=1+1,-42.5\n"Bob ""B""",ok,10',
    );

    const tsv = exportTable(headers, rows, 'tsv', { formulaSafe: true });
    assert.equal(tsv.extension, 'tsv');
    assert.equal(tsv.content.split('\n')[1], 'Alice, A.\t\'=1+1\t-42.5');

    const json = exportTable(['dup', 'dup'], [['1', '2']], 'json', { formulaSafe: true });
    assert.deepEqual(JSON.parse(json.content), [{ dup: '1', dup_2: '2' }]);
  });
});
