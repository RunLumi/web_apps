import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPlainTextSummary,
  computeDocumentStats,
  DEFAULT_EXPORT_OPTIONS,
  extractDocumentTitle,
  extractToc,
  getPresetDocument,
  hasNonWinAnsi,
  inlineToPlainText,
  isSafeHref,
  MAX_MARKDOWN_CHARS,
  parseInline,
  parseMarkdown,
  PRESET_IDS,
  sanitizePdfFilename,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  slugifyHeading,
  THEME_CONFIGS,
  THEME_IDS,
  validateExportOptions,
} from '../src/apps/markdown-styled-pdf-exporter/markdownPdf.ts';

test('parses ATX headings H1 through H6 and deduplicates TOC slugs', () => {
  const md = [
    '# Title One ##',
    '## Overview',
    '### Details',
    '## Overview',
    '#### Fourth',
    '##### Fifth',
    '###### Sixth',
  ].join('\n');

  const ast = parseMarkdown(md);
  assert.equal(ast.length, 7);
  for (let i = 0; i < 6; i += 1) {
    const node = ast[i];
    assert.equal(node.type, 'heading');
  }
  assert.equal(ast[0].type === 'heading' ? ast[0].text : '', 'Title One');
  assert.equal(ast[0].type === 'heading' ? ast[0].level : 0, 1);
  assert.equal(ast[6].type === 'heading' ? ast[6].level : 0, 6);

  const toc = extractToc(ast, 3);
  assert.deepEqual(
    toc.map((entry) => entry.id),
    ['title-one', 'overview', 'details', 'overview-2'],
  );
  assert.equal(extractDocumentTitle(ast, 'Fallback'), 'Title One');
});

test('parses inline formatting, code spans, links, and rejects unsafe URL schemes', () => {
  const nodes = parseInline(
    'Hello **bold**, *italic*, ***both***, ~~old~~, `code_val`, [Docs](https://example.com/a), and [Bad](javascript:alert(1)).',
  );
  assert.equal(
    nodes.some((n) => n.type === 'strong'),
    true,
  );
  assert.equal(
    nodes.some((n) => n.type === 'em'),
    true,
  );
  assert.equal(
    nodes.some((n) => n.type === 'strike'),
    true,
  );
  assert.equal(
    nodes.some((n) => n.type === 'code' && n.value === 'code_val'),
    true,
  );
  assert.equal(
    nodes.some((n) => n.type === 'link' && n.href === 'https://example.com/a'),
    true,
  );
  // Unsafe javascript: URL must be downgraded to plain text without link node
  assert.equal(
    nodes.some((n) => n.type === 'link' && n.href.toLowerCase().startsWith('javascript:')),
    false,
  );
  assert.equal(isSafeHref('https://runlumi.app'), true);
  assert.equal(isSafeHref('http://localhost:3000'), true);
  assert.equal(isSafeHref('mailto:team@example.com'), true);
  assert.equal(isSafeHref('#section-1'), true);
  assert.equal(isSafeHref('javascript:alert(1)'), false);
  assert.equal(isSafeHref('data:text/html,<script>'), false);

  assert.equal(
    inlineToPlainText(parseInline('A **bold** `x` [link](https://example.com)')),
    'A bold x link',
  );
});

test('parses fenced code blocks with language tag and preserves blank lines', () => {
  const md = [
    '```ts',
    'const x = 1;',
    '',
    'export const y = x + 2;',
    '```',
  ].join('\n');

  const ast = parseMarkdown(md);
  assert.equal(ast.length, 1);
  assert.equal(ast[0].type, 'code');
  if (ast[0].type === 'code') {
    assert.equal(ast[0].lang, 'ts');
    assert.equal(ast[0].value, 'const x = 1;\n\nexport const y = x + 2;');
  }
});

test('parses GFM tables with alignments and escaped pipes', () => {
  const md = [
    '| Name | Mode | Value |',
    '| :--- | :---: | ---: |',
    '| A \\| B | Fast | 42 |',
    '| C | Slow | 99 |',
  ].join('\n');

  const ast = parseMarkdown(md);
  assert.equal(ast.length, 1);
  assert.equal(ast[0].type, 'table');
  if (ast[0].type === 'table') {
    assert.deepEqual(ast[0].alignments, ['left', 'center', 'right']);
    assert.equal(ast[0].headers.length, 3);
    assert.equal(ast[0].rows.length, 2);
    assert.equal(inlineToPlainText(ast[0].rows[0][0]), 'A | B');
    assert.equal(inlineToPlainText(ast[0].rows[1][2]), '99');
  }
});

test('parses nested lists, ordered lists, task lists, blockquotes, and horizontal rules', () => {
  const md = [
    '> Quoted **line**',
    '> Second quoted line',
    '',
    '- Parent item',
    '  - Child bullet',
    '  - Another child',
    '',
    '1. First',
    '2. Second',
    '',
    '- [x] Done task',
    '- [ ] Open task',
    '',
    '---',
  ].join('\n');

  const ast = parseMarkdown(md);
  assert.equal(ast[0].type, 'blockquote');
  assert.equal(ast[1].type, 'list');
  if (ast[1].type === 'list') {
    assert.equal(ast[1].ordered, false);
    assert.equal(ast[1].items[0].subLists.length, 1);
  }
  assert.equal(ast[2].type, 'list');
  if (ast[2].type === 'list') {
    assert.equal(ast[2].ordered, true);
    assert.equal(ast[2].start, 1);
    assert.equal(ast[2].items.length, 2);
  }
  assert.equal(ast[3].type, 'list');
  if (ast[3].type === 'list') {
    assert.equal(ast[3].items[0].checked, true);
    assert.equal(ast[3].items[1].checked, false);
  }
  assert.equal(ast[4].type, 'hr');
});

test('sanitizes WinAnsi text, Vietnamese diacritics, and PDF filenames', () => {
  assert.equal(hasNonWinAnsi('Hello world'), false);
  assert.equal(hasNonWinAnsi('Báo cáo tổng kết — năm 2026'), true);
  assert.equal(sanitizeWinAnsi('Café résumé'), 'Café résumé');
  assert.equal(
    sanitizeWinAnsi('Báo cáo “kỹ thuật” — đạt chuẩn ✓'),
    'Bao cao "ky thuat" - dat chuan v',
  );
  assert.equal(sanitizeWinAnsiMultiline('Line 1\r\n  indented\tline'), 'Line 1\n  indented  line');
  assert.equal(sanitizePdfFilename('Báo cáo Q4 / Final.pdf'), 'Bao-cao-Q4-Final.pdf');
  assert.equal(sanitizePdfFilename('   '), 'document.pdf');
  assert.equal(slugifyHeading('Đánh giá Hiệu năng v2!'), 'danh-gia-hieu-nang-v2');
});

test('validates export bounds and rejects empty/oversized/out-of-range inputs', () => {
  assert.equal(validateExportOptions('# Hello', DEFAULT_EXPORT_OPTIONS).valid, true);

  const empty = validateExportOptions('   \n  ', DEFAULT_EXPORT_OPTIONS);
  assert.equal(empty.valid, false);
  assert.equal(empty.errors[0].code, 'empty_markdown');

  const huge = validateExportOptions('a'.repeat(MAX_MARKDOWN_CHARS + 1), DEFAULT_EXPORT_OPTIONS);
  assert.equal(huge.valid, false);
  assert.equal(huge.errors[0].code, 'too_long');

  const badFont = validateExportOptions('# Ok', { ...DEFAULT_EXPORT_OPTIONS, fontSizePt: 20 });
  assert.equal(badFont.valid, false);
  assert.equal(badFont.errors[0].code, 'font_range');

  const badLine = validateExportOptions('# Ok', { ...DEFAULT_EXPORT_OPTIONS, lineHeight: 0.9 });
  assert.equal(badLine.valid, false);
  assert.equal(badLine.errors[0].code, 'line_height_range');
});

test('all 5 themes and 4 presets are complete and compute accurate stats', () => {
  assert.equal(THEME_IDS.length, 5);
  for (const id of THEME_IDS) {
    assert.ok(THEME_CONFIGS[id].accentHex.startsWith('#'));
    assert.ok(THEME_CONFIGS[id].inkRgb.r >= 0 && THEME_CONFIGS[id].inkRgb.r <= 1);
  }

  assert.equal(PRESET_IDS.length, 4);
  for (const id of PRESET_IDS) {
    const preset = getPresetDocument(id);
    const ast = parseMarkdown(preset.markdown);
    const stats = computeDocumentStats(preset.markdown, ast, {
      ...DEFAULT_EXPORT_OPTIONS,
      theme: preset.defaultTheme,
      filename: preset.defaultFilename,
      headerTitle: preset.defaultHeaderTitle,
    });
    assert.ok(stats.words >= 100, `preset ${id} expected >= 100 words`);
    assert.ok(stats.headings >= 3, `preset ${id} expected >= 3 headings`);
    assert.ok(stats.tables >= 1, `preset ${id} expected >= 1 table`);
    assert.ok(stats.estimatedPages >= 1, `preset ${id} expected >= 1 page`);
  }

  // Worked example verification on default Technical RFC preset
  const rfc = getPresetDocument('technical_rfc');
  const rfcAst = parseMarkdown(rfc.markdown);
  const rfcStats = computeDocumentStats(rfc.markdown, rfcAst, DEFAULT_EXPORT_OPTIONS);
  assert.equal(rfcStats.headings, 6);
  assert.equal(rfcStats.tables, 1);
  assert.equal(rfcStats.codeBlocks, 1);
  assert.equal(rfcStats.blockquotes, 1);
  assert.equal(rfcStats.taskTotal, 4);
  assert.equal(rfcStats.taskDone, 2);

  const summary = buildPlainTextSummary(rfcAst, rfcStats, DEFAULT_EXPORT_OPTIONS, {
    docTitleFallback: 'Untitled',
    wordsLabel: 'Words',
    readTimeLabel: 'Read time',
    pagesLabel: 'Est. pages',
    headingsLabel: 'Headings',
    tocLabel: 'Table of contents',
  });
  assert.ok(summary.includes('RFC-042: Local-First Sync Engine'));
  assert.ok(summary.includes('rfc-042-sync-engine.pdf'));
});
