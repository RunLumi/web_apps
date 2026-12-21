import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import {
  MAX_COLS,
  MAX_IMPORT_CHARS,
  MAX_ROWS,
  addColumn,
  addRow,
  clearEmptyRows,
  createEmptyTable,
  cycleAlignment,
  detectFormat,
  displayWidth,
  escapeMarkdownPipes,
  exportTable,
  formatBoxTable,
  formatCompactMarkdown,
  formatDelimited,
  formatHtmlTable,
  formatJson,
  formatPrettyMarkdown,
  getExportExtension,
  getExportMimeType,
  getTableStats,
  importTable,
  moveColumn,
  moveRow,
  padCell,
  parseDelimited,
  parseJsonTable,
  parseMarkdownTable,
  removeColumn,
  removeRow,
  sanitizeMarkdownCell,
  setAlignment,
  setCell,
  sortByColumn,
  transposeTable,
  unescapeMarkdownPipes,
  type TableData,
} from '../src/apps/markdown-table-generator/mdTable.ts';

describe('displayWidth & padCell', () => {
  it('computes widths for ASCII, CJK, fullwidth, emoji, and combining marks', () => {
    assert.equal(displayWidth(''), 0);
    assert.equal(displayWidth('hello'), 5);
    assert.equal(displayWidth('你好'), 4);
    assert.equal(displayWidth('こんにちは'), 10);
    assert.equal(displayWidth('안녕하세요'), 10);
    assert.equal(displayWidth('ＡＢ'), 4);
    assert.equal(displayWidth('✅'), 2);
    assert.equal(displayWidth('🚀'), 2);
    // Vietnamese combining marks (NFD) should have 0 extra width.
    assert.equal(displayWidth('Tiếng Việt'.normalize('NFD')), displayWidth('Tiếng Việt'.normalize('NFC')));
    assert.equal(displayWidth('e\u0301'), 1);
    // Regional indicator flag pair counts as 2.
    assert.equal(displayWidth('🇻🇳'), 2);
    // ZWJ emoji cluster counts as 2.
    assert.equal(displayWidth('👨‍👩‍👧‍👦'), 2);
  });

  it('pads left, center, and right accounting for CJK double width', () => {
    assert.equal(padCell('你好', 6, 'left'), '你好  ');
    assert.equal(padCell('你好', 6, 'right'), '  你好');
    assert.equal(padCell('你好', 6, 'center'), ' 你好 ');
    assert.equal(padCell('25', 5, 'center'), ' 25  ');
    assert.equal(padCell('wide text', 3, 'left'), 'wide text');
  });
});

describe('worked example verification', () => {
  it('matches the exact documented CSV → Pretty GFM example output and stats', () => {
    const csv = 'Plan,Users,Price\nStarter,5,$9\nPro,25,$29';
    const imported = importTable(csv, 'auto');
    assert.equal(imported.ok, true);
    if (!imported.ok) return;
    assert.equal(imported.detected, 'csv');

    const aligned: TableData = {
      ...imported.table,
      alignments: ['left', 'center', 'right'],
    };

    const output = formatPrettyMarkdown(aligned);
    const expected = [
      '| Plan    | Users | Price |',
      '| :------ | :---: | ----: |',
      '| Starter |   5   |    $9 |',
      '| Pro     |  25   |   $29 |',
    ].join('\n');

    assert.equal(output, expected);
    const stats = getTableStats(aligned, output);
    assert.equal(stats.rows, 3);
    assert.equal(stats.cols, 3);
    assert.equal(stats.cells, 9);
    assert.equal(stats.chars, 111);
  });
});

describe('pipe escaping & newline conversion', () => {
  it('escapes unescaped pipes without double-escaping existing \\|', () => {
    assert.equal(escapeMarkdownPipes('a | b'), 'a \\| b');
    assert.equal(escapeMarkdownPipes('a \\| b'), 'a \\| b');
    assert.equal(escapeMarkdownPipes('a \\\\| b'), 'a \\\\\\| b');
    assert.equal(unescapeMarkdownPipes('a \\| b'), 'a | b');
  });

  it('sanitizes newlines to <br> or spaces based on options', () => {
    assert.equal(sanitizeMarkdownCell('  line 1\r\nline 2 | ok  '), 'line 1<br>line 2 \\| ok');
    assert.equal(
      sanitizeMarkdownCell('line 1\nline 2 | ok', { escapePipes: false, convertNewlines: false }),
      'line 1 line 2 | ok',
    );
  });
});

describe('format auto-detection & importers', () => {
  it('detects markdown, tsv, csv, and json accurately', () => {
    assert.equal(detectFormat('[{"a":1}]'), 'json');
    assert.equal(detectFormat('| A | B |\n| :--- | ---: |\n| 1 | 2 |'), 'markdown');
    assert.equal(detectFormat('A | B\n1 | 2'), 'markdown');
    assert.equal(detectFormat('A\tB\n1\t2'), 'tsv');
    assert.equal(detectFormat('A,B\n1,2'), 'csv');
  });

  it('imports Excel/Google Sheets TSV', () => {
    const res = parseDelimited('Name\tScore\nAlice\t95\nBob\t88\n', '\t');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.detected, 'tsv');
    assert.deepEqual(res.table.rows, [
      ['Name', 'Score'],
      ['Alice', '95'],
      ['Bob', '88'],
    ]);
  });

  it('imports RFC 4180 CSV with quoted commas, escaped quotes, and embedded newlines', () => {
    const raw = 'Item,Note,Price\n"Apple, Red","He said ""fresh""","Line 1\nLine 2"\n';
    const res = parseDelimited(raw, ',');
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.deepEqual(res.table.rows, [
      ['Item', 'Note', 'Price'],
      ['Apple, Red', 'He said "fresh"', 'Line 1\nLine 2'],
    ]);
  });

  it('imports messy unaligned Markdown preserving alignments, pipes, and <br>', () => {
    const raw = 'A|B|C\n:--|:-:|--:\nfoo \\| bar | x<br>y | 42';
    const res = parseMarkdownTable(raw);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.deepEqual(res.table.alignments, ['left', 'center', 'right']);
    assert.equal(res.table.hasHeader, true);
    assert.deepEqual(res.table.rows, [
      ['A', 'B', 'C'],
      ['foo | bar', 'x\ny', '42'],
    ]);
  });

  it('imports JSON array of objects with union of keys and handles 2D arrays / single objects', () => {
    const resObj = parseJsonTable('[{"name":"Ada","role":"Eng"},{"name":"Grace","team":"Core"}]');
    assert.equal(resObj.ok, true);
    if (!resObj.ok) return;
    assert.deepEqual(resObj.table.rows, [
      ['name', 'role', 'team'],
      ['Ada', 'Eng', ''],
      ['Grace', '', 'Core'],
    ]);

    const res2d = parseJsonTable('[["H1","H2"],[1,true]]');
    assert.equal(res2d.ok, true);
    if (!res2d.ok) return;
    assert.deepEqual(res2d.table.rows, [
      ['H1', 'H2'],
      ['1', 'true'],
    ]);

    const resSingle = parseJsonTable('{"k":"v"}');
    assert.equal(resSingle.ok, true);
    if (!resSingle.ok) return;
    assert.deepEqual(resSingle.table.rows, [
      ['k'],
      ['v'],
    ]);
  });

  it('returns explicit error codes on invalid or oversized inputs', () => {
    assert.deepEqual(importTable('   '), { ok: false, error: 'empty' });
    assert.deepEqual(importTable('a'.repeat(MAX_IMPORT_CHARS + 1)), { ok: false, error: 'tooLarge' });
    assert.deepEqual(importTable('{bad json', 'json'), { ok: false, error: 'invalidJson' });
    assert.deepEqual(importTable('42', 'json'), { ok: false, error: 'invalidJson' });
    assert.deepEqual(importTable('|:--|:-:|', 'markdown'), { ok: false, error: 'invalidTable' });

    const tooManyRows = Array.from({ length: MAX_ROWS + 1 }, (_, i) => `r${i}`).join('\n');
    assert.deepEqual(importTable(tooManyRows, 'csv'), { ok: false, error: 'tooManyRows' });

    const tooManyCols = Array.from({ length: MAX_COLS + 1 }, (_, i) => `c${i}`).join(',');
    assert.deepEqual(importTable(tooManyCols, 'csv'), { ok: false, error: 'tooManyCols' });
  });
});

describe('grid CRUD, sort, transpose, and clearEmptyRows', () => {
  it('performs immutable row/column CRUD and alignment cycling', () => {
    let t = createEmptyTable(2, 2, true);
    t = setCell(t, 0, 0, 'A');
    t = setCell(t, 0, 1, 'B');
    t = setCell(t, 1, 0, '1');
    t = setCell(t, 1, 1, '2');
    t = setAlignment(t, 1, cycleAlignment(cycleAlignment('left')));
    assert.equal(t.alignments[1], 'right');

    t = addRow(t, 1);
    t = setCell(t, 1, 0, 'X');
    assert.equal(t.rows.length, 3);
    t = moveRow(t, 1, 2);
    assert.equal(t.rows[2][0], 'X');
    t = removeRow(t, 2);
    assert.equal(t.rows.length, 2);

    t = addColumn(t, 1);
    assert.equal(t.alignments.length, 3);
    t = setCell(t, 0, 1, 'MID');
    t = moveColumn(t, 1, 2);
    assert.equal(t.rows[0][2], 'MID');
    t = removeColumn(t, 2);
    assert.equal(t.alignments.length, 2);
  });

  it('transposes rows and columns cleanly', () => {
    const t: TableData = {
      rows: [
        ['H1', 'H2', 'H3'],
        ['a', 'b', 'c'],
      ],
      alignments: ['left', 'center', 'right'],
      hasHeader: true,
    };
    const tr = transposeTable(t);
    assert.deepEqual(tr.rows, [
      ['H1', 'a'],
      ['H2', 'b'],
      ['H3', 'c'],
    ]);
    assert.equal(tr.alignments.length, 2);
  });

  it('sorts text and numeric columns while keeping header fixed', () => {
    const t: TableData = {
      rows: [
        ['Item', 'Cost'],
        ['Beta', '$1,200'],
        ['Alpha', '$85'],
        ['Gamma', '$300'],
      ],
      alignments: ['left', 'right'],
      hasHeader: true,
    };
    const ascNum = sortByColumn(t, 1, 'asc', 'auto');
    assert.deepEqual(ascNum.rows.map((r) => r[0]), ['Item', 'Alpha', 'Gamma', 'Beta']);

    const descNum = sortByColumn(t, 1, 'desc', 'numeric');
    assert.deepEqual(descNum.rows.map((r) => r[0]), ['Item', 'Beta', 'Gamma', 'Alpha']);

    const ascText = sortByColumn(t, 0, 'asc', 'text');
    assert.deepEqual(ascText.rows.map((r) => r[0]), ['Item', 'Alpha', 'Beta', 'Gamma']);
  });

  it('removes empty body rows without deleting the header row', () => {
    const t: TableData = {
      rows: [
        ['', ''],
        ['data', '1'],
        ['   ', ''],
        ['more', '2'],
      ],
      alignments: ['left', 'left'],
      hasHeader: true,
    };
    const cleaned = clearEmptyRows(t);
    assert.equal(cleaned.rows.length, 3);
    assert.deepEqual(cleaned.rows[0], ['', '']);
    assert.deepEqual(cleaned.rows[1], ['data', '1']);
    assert.deepEqual(cleaned.rows[2], ['more', '2']);
  });
});

describe('all 6+ export formats', () => {
  const sample: TableData = {
    rows: [
      ['Lang', 'Note', 'Score'],
      ['日本語', 'a | b\nc', '98'],
      ['EN', '<script>x</script>', '100'],
    ],
    alignments: ['left', 'center', 'right'],
    hasHeader: true,
  };

  it('exports Pretty GFM Markdown with CJK width-aware alignment', () => {
    const pretty = formatPrettyMarkdown(sample);
    const lines = pretty.split('\n');
    assert.equal(lines.length, 4);
    assert.equal(displayWidth(lines[0]), displayWidth(lines[1]));
    assert.equal(displayWidth(lines[1]), displayWidth(lines[2]));
    assert.equal(displayWidth(lines[2]), displayWidth(lines[3]));
    assert.ok(lines[2].includes('a \\| b<br>c'));
  });

  it('exports Compact Markdown and handles headerless tables', () => {
    const compact = formatCompactMarkdown(sample);
    assert.equal(compact.split('\n')[1], '|:--|:-:|--:|');
    assert.ok(compact.startsWith('|Lang|Note|Score|'));

    const headerless = formatCompactMarkdown({ ...sample, hasHeader: false });
    assert.ok(headerless.startsWith('||||\n'));
  });

  it('exports Unicode and ASCII box tables with stacked multiline cells and equal visual widths', () => {
    const uni = formatBoxTable(sample, { boxStyle: 'unicode' });
    const uniLines = uni.split('\n');
    assert.ok(uniLines[0].startsWith('┌'));
    assert.ok(uniLines[uniLines.length - 1].endsWith('┘'));
    const expectedWidth = displayWidth(uniLines[0]);
    for (const line of uniLines) {
      assert.equal(displayWidth(line), expectedWidth);
    }

    const ascii = formatBoxTable(sample, { boxStyle: 'ascii' });
    assert.ok(ascii.startsWith('+'));
    assert.ok(ascii.endsWith('+'));
  });

  it('exports XSS-safe semantic HTML tables', () => {
    const html = formatHtmlTable(sample);
    assert.ok(html.includes('<thead>'));
    assert.ok(html.includes('<tbody>'));
    assert.ok(html.includes('<th style="text-align: center">Note</th>'));
    assert.ok(html.includes('<td style="text-align: right">98</td>'));
    assert.ok(html.includes('&lt;script&gt;x&lt;/script&gt;'));
    assert.ok(!html.includes('<script>'));
    assert.ok(html.includes('a | b<br>c'));
  });

  it('exports RFC 4180 CSV and TSV', () => {
    const csv = formatDelimited(sample, ',');
    assert.ok(csv.includes('"a | b\nc"'));
    const tsv = formatDelimited(sample, '\t');
    assert.ok(tsv.startsWith('Lang\tNote\tScore\n'));
  });

  it('exports JSON array of objects (deduping headers) and 2D array when headerless', () => {
    const json = formatJson(sample);
    const parsed = JSON.parse(json) as Array<Record<string, string>>;
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].Lang, '日本語');
    assert.equal(parsed[1].Score, '100');

    const dup: TableData = {
      rows: [
        ['Name', 'Name', ''],
        ['a', 'b', 'c'],
      ],
      alignments: ['left', 'left', 'left'],
      hasHeader: true,
    };
    const dupParsed = JSON.parse(formatJson(dup)) as Array<Record<string, string>>;
    assert.deepEqual(dupParsed, [{ Name: 'a', Name_2: 'b', column_3: 'c' }]);

    const matrix = JSON.parse(exportTable({ ...sample, hasHeader: false }, 'json')) as string[][];
    assert.equal(matrix.length, 3);
  });

  it('returns proper file extensions and MIME types', () => {
    assert.equal(getExportExtension('pretty'), 'md');
    assert.equal(getExportExtension('compact'), 'md');
    assert.equal(getExportExtension('box'), 'txt');
    assert.equal(getExportExtension('html'), 'html');
    assert.equal(getExportExtension('csv'), 'csv');
    assert.equal(getExportExtension('tsv'), 'tsv');
    assert.equal(getExportExtension('json'), 'json');
    assert.equal(getExportMimeType('html'), 'text/html');
    assert.equal(getExportMimeType('json'), 'application/json');
  });
});

describe('locales parity & hygiene', () => {
  it('en.json and vi.json share identical non-empty ui keys and valid presets', () => {
    const en = JSON.parse(
      fs.readFileSync(new URL('../src/apps/markdown-table-generator/locales/en.json', import.meta.url), 'utf8'),
    ) as { steps: string[]; faqs: { q: string; a: string }[]; ui: Record<string, string> };
    const vi = JSON.parse(
      fs.readFileSync(new URL('../src/apps/markdown-table-generator/locales/vi.json', import.meta.url), 'utf8'),
    ) as { steps: string[]; faqs: { q: string; a: string }[]; ui: Record<string, string> };

    assert.equal(en.steps.length, 3);
    assert.equal(vi.steps.length, 3);
    assert.equal(en.faqs.length, 3);
    assert.equal(vi.faqs.length, 3);

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);

    for (const key of enKeys) {
      assert.ok(en.ui[key].trim().length > 0, `Empty en.ui.${key}`);
      assert.ok(vi.ui[key].trim().length > 0, `Empty vi.ui.${key}`);
    }

    for (const presetKey of ['presetFeaturesData', 'presetApiData', 'presetBudgetData', 'presetCjkData']) {
      assert.equal(parseMarkdownTable(en.ui[presetKey]).ok, true, `Invalid en ${presetKey}`);
      assert.equal(parseMarkdownTable(vi.ui[presetKey]).ok, true, `Invalid vi ${presetKey}`);
    }
  });
});
