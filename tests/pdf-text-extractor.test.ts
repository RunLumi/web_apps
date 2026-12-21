import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateSync } from 'node:zlib';
import {
  buildExtractionFromRawPages,
  cleanExtractedText,
  countWords,
  decodePdfHexString,
  decodePdfLiteralString,
  DEFAULT_CLEANUP_OPTIONS,
  DEFAULT_DEMO_FILENAME,
  escapeCsvCell,
  extractPdfBytes,
  extractTextFromContentStream,
  formatCsvOutput,
  formatJsonOutput,
  formatMarkdownOutput,
  formatPlainTextOutput,
  neutralizeCsvFormula,
  parsePageRange,
  parseToUnicodeCMap,
  PdfParseError,
  SAMPLE_GUIDE_RAW_TEXTS,
  sanitizeBaseFilename,
  type CleanupOptions,
} from '../src/apps/pdf-text-extractor/textExtract.ts';

function buildMinimalPdf(
  pageStreams: string[],
  options?: {
    compress?: boolean;
    extraObjects?: { objNum: number; body: string; stream?: Buffer | string; dict?: string }[];
    encrypt?: boolean;
    cidFont?: boolean;
    pageResources?: string;
    reverseOrderKids?: boolean;
  },
): Uint8Array {
  const compress = options?.compress ?? false;
  const parts: string[] = ['%PDF-1.4\n'];
  const appendObj = (objNum: number, body: string, streamData?: Buffer | string, dict?: string) => {
    parts.push(`${objNum} 0 obj\n`);
    if (streamData !== undefined) {
      const buf = typeof streamData === 'string' ? Buffer.from(streamData, 'latin1') : streamData;
      const filterPart = dict ? dict : `<< /Length ${buf.length} >>`;
      parts.push(`${filterPart}\nstream\n`);
      parts.push(buf.toString('latin1'));
      parts.push('\nendstream\n');
    } else {
      parts.push(`${body}\n`);
    }
    parts.push('endobj\n');
  };

  // Obj 1: Catalog, Obj 2: Pages
  appendObj(1, '<< /Type /Catalog /Pages 2 0 R >>');

  const pageObjIds: number[] = [];
  let nextObjId = 3;
  const pageEntries: { pageId: number; contentId: number; streamBuf: Buffer; dict: string }[] = [];

  for (const streamText of pageStreams) {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    pageObjIds.push(pageId);
    const rawBuf = Buffer.from(streamText, 'latin1');
    const streamBuf = compress ? deflateSync(rawBuf) : rawBuf;
    const dict = compress
      ? `<< /Length ${streamBuf.length} /Filter /FlateDecode >>`
      : `<< /Length ${streamBuf.length} >>`;
    pageEntries.push({ pageId, contentId, streamBuf, dict });
  }

  const orderedKids = options?.reverseOrderKids ? [...pageObjIds].reverse() : pageObjIds;
  appendObj(2, `<< /Type /Pages /Count ${pageObjIds.length} /Kids [${orderedKids.map((id) => `${id} 0 R`).join(' ')}] >>`);

  for (const entry of pageEntries) {
    const resPart = options?.pageResources ? ` /Resources ${options.pageResources}` : '';
    const cidPart = options?.cidFont ? ' /Font << /F1 << /Subtype /Type0 /Encoding /Identity-H >> >>' : '';
    appendObj(
      entry.pageId,
      `<< /Type /Page /Parent 2 0 R /Contents ${entry.contentId} 0 R${resPart}${cidPart} >>`,
    );
    appendObj(entry.contentId, '', entry.streamBuf, entry.dict);
  }

  if (options?.extraObjects) {
    for (const extra of options.extraObjects) {
      appendObj(extra.objNum, extra.body, extra.stream, extra.dict);
    }
  }

  const encryptPart = options?.encrypt ? ' /Encrypt << /Filter /Standard >>' : '';
  parts.push(`trailer\n<< /Root 1 0 R${encryptPart} >>\n%%EOF\n`);
  return new Uint8Array(Buffer.from(parts.join(''), 'latin1'));
}

test('sample 4-page field guide produces exact deterministic metrics with default cleanup', () => {
  const result = buildExtractionFromRawPages(
    DEFAULT_DEMO_FILENAME,
    SAMPLE_GUIDE_RAW_TEXTS,
    DEFAULT_CLEANUP_OPTIONS,
  );
  assert.equal(result.pageCount, 4);
  assert.deepEqual(result.advisories, []);

  // Verify de-hyphenation joined split words across line breaks
  assert.match(result.pages[0].text, /remote servers\./);
  assert.match(result.pages[1].text, /document or information/);
  assert.match(result.pages[1].text, /frequently split/);
  assert.match(result.pages[1].text, /collapse stray blank lines cleanly\./);
  assert.match(result.pages[2].text, /automatically so copied PDF cells/);
  assert.match(result.pages[3].text, /network request/);

  // Verify bullet lists survived line unwrapping on page 2
  assert.match(result.pages[1].text, /\n- Preserve bullet lists during paragraph reflow\n- Trim trailing whitespace on every line$/);

  const wordCounts = result.pages.map((p) => p.words);
  const charCounts = result.pages.map((p) => p.chars);
  const totalWords = wordCounts.reduce((a, b) => a + b, 0);
  const totalChars = charCounts.reduce((a, b) => a + b, 0);

  assert.equal(wordCounts.length, 4);
  assert.ok(totalWords > 100);
  assert.ok(totalChars > totalWords);

  // Snapshot check on exact worked numbers for documentation consistency
  assert.deepEqual(wordCounts, [50, 56, 47, 46]);
  assert.deepEqual(charCounts, [344, 411, 330, 324]);
  assert.equal(totalWords, 199);
  assert.equal(totalChars, 1409);
  assert.equal(result.pages[0].lines, 5);
  assert.equal(result.pages[1].lines, 8);
  assert.equal(result.pages[2].lines, 5);
  assert.equal(result.pages[3].lines, 5);

  const rawOff = buildExtractionFromRawPages(DEFAULT_DEMO_FILENAME, SAMPLE_GUIDE_RAW_TEXTS, {
    includePageSeparators: true,
    dehyphenate: false,
    unwrapLines: false,
    collapseBlankLines: false,
    trimTrailingWhitespace: false,
  });
  assert.deepEqual(
    rawOff.pages.map((p) => p.lines),
    [9, 12, 8, 8],
  );
  assert.equal(
    rawOff.pages.reduce((a, p) => a + p.lines, 0),
    37,
  );

  const filtered = result.pages.filter((p) => parsePageRange('1-2, 4', result.pageCount).pages.includes(p.page));
  assert.equal(
    filtered.reduce((a, p) => a + p.words, 0),
    152,
  );
  assert.equal(
    filtered.reduce((a, p) => a + p.chars, 0),
    1079,
  );
  assert.equal(
    filtered.reduce((a, p) => a + p.lines, 0),
    18,
  );
  assert.equal(formatPlainTextOutput(filtered, { includePageSeparators: true }).length, 1128);
});

test('cleanExtractedText handles dehyphenate, unwrapLines, collapseBlankLines, and trimTrailingWhitespace', () => {
  const raw = 'Intro line   \n\nFirst part of a docu-\nment   \nand more text.\n\n\n\n- item one  \n- item two  ';
  const allOn = cleanExtractedText(raw, DEFAULT_CLEANUP_OPTIONS);
  assert.equal(
    allOn,
    'Intro line\n\nFirst part of a document and more text.\n\n- item one\n- item two',
  );

  const allOff: CleanupOptions = {
    includePageSeparators: false,
    dehyphenate: false,
    unwrapLines: false,
    collapseBlankLines: false,
    trimTrailingWhitespace: false,
  };
  const preserved = cleanExtractedText(raw, allOff);
  assert.ok(preserved.includes('docu-\nment'));
  assert.ok(preserved.includes('\n\n\n\n'));
  assert.ok(preserved.includes('Intro line   '));
});

test('cleanExtractedText preserves real hyphenation when followed by uppercase', () => {
  const input = 'Check the UTF-\n8 or Cross-\nPlatform notes.';
  const cleaned = cleanExtractedText(input, {
    includePageSeparators: false,
    dehyphenate: true,
    unwrapLines: false,
    collapseBlankLines: true,
    trimTrailingWhitespace: true,
  });
  assert.equal(cleaned, 'Check the UTF-\n8 or Cross-\nPlatform notes.');
});

test('parsePageRange handles empty, singles, ranges, deduplication, and invalid/out-of-bounds tokens', () => {
  assert.deepEqual(parsePageRange('', 4), {
    pages: [1, 2, 3, 4],
    invalidTokens: [],
    outOfRangeTokens: [],
    error: 'none',
  });
  assert.deepEqual(parsePageRange('4, 1-2, 2', 4), {
    pages: [1, 2, 4],
    invalidTokens: [],
    outOfRangeTokens: [],
    error: 'none',
  });
  assert.deepEqual(parsePageRange('1-3; 4', 4), {
    pages: [1, 2, 3, 4],
    invalidTokens: [],
    outOfRangeTokens: [],
    error: 'none',
  });

  const outOfBounds = parsePageRange('1, 5, 2-9', 4);
  assert.equal(outOfBounds.error, 'invalid');
  assert.deepEqual(outOfBounds.outOfRangeTokens, ['5', '2-9']);
  assert.deepEqual(outOfBounds.pages, [1]);

  const reversed = parsePageRange('4-2, abc', 4);
  assert.equal(reversed.error, 'invalid');
  assert.deepEqual(reversed.invalidTokens, ['4-2', 'abc']);

  const zeroPages = parsePageRange('', 0);
  assert.equal(zeroPages.error, 'empty');
});

test('output formatters emit valid Plain Text, Markdown, JSON, and formula-safe RFC 4180 CSV', () => {
  const pages = [
    { page: 1, rawText: '', text: '=SUM(A1:A2), "quoted"\nline two', words: 4, chars: 30, lines: 2, isLikelyEmpty: false },
    { page: 2, rawText: '', text: 'Second page body', words: 3, chars: 16, lines: 1, isLikelyEmpty: false },
  ];

  const txtWithSep = formatPlainTextOutput(pages, { includePageSeparators: true });
  assert.ok(txtWithSep.startsWith('--- Page 1 ---\n'));
  assert.ok(txtWithSep.includes('\n\n--- Page 2 ---\nSecond page body'));

  const txtNoSep = formatPlainTextOutput(pages, { includePageSeparators: false });
  assert.ok(!txtNoSep.includes('--- Page 1 ---'));

  const md = formatMarkdownOutput(pages, 'Page {page}');
  assert.ok(md.startsWith('## Page 1\n\n'));
  assert.ok(md.includes('\n\n## Page 2\n\nSecond page body'));

  const json = formatJsonOutput(pages);
  const parsed = JSON.parse(json) as { pageCount: number; pages: { page: number; text: string; words: number; chars: number }[] };
  assert.equal(parsed.pageCount, 2);
  assert.deepEqual(Object.keys(parsed.pages[0]), ['page', 'text', 'words', 'chars']);
  assert.equal(parsed.pages[1].words, 3);

  const csv = formatCsvOutput(pages, {
    page: 'Page',
    words: 'Words',
    chars: 'Chars',
    lines: 'Lines',
    text: 'Text',
  });
  const rows = csv.split('\r\n');
  assert.equal(rows[0], 'Page,Words,Chars,Lines,Text');
  // Formula neutralized with leading single quote and RFC 4180 quoted
  assert.ok(rows[1].startsWith('1,4,30,2,"\'=SUM(A1:A2), ""quoted""\nline two"'));
  assert.equal(rows[2], '2,3,16,1,Second page body');
});

test('neutralizeCsvFormula and escapeCsvCell handle dangerous prefixes', () => {
  assert.equal(neutralizeCsvFormula('=cmd|test'), "'=cmd|test");
  assert.equal(neutralizeCsvFormula('+1+2'), "'+1+2");
  assert.equal(neutralizeCsvFormula('-5'), "'-5");
  assert.equal(neutralizeCsvFormula('@SUM'), "'@SUM");
  assert.equal(neutralizeCsvFormula('  =1+1'), "'  =1+1");
  assert.equal(neutralizeCsvFormula('Safe text'), 'Safe text');
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell(42), '42');
});

test('extractPdfBytes parses FlateDecode streams, respects /Kids reading order, and applies per-font ToUnicode CMaps', async () => {
  const { inflateSync } = await import('node:zlib');
  const cmap1 = [
    'beginbfchar',
    '<0001> <0048>',
    '<0002> <0069>',
    'endbfchar',
  ].join('\n');
  const cmap2 = [
    'beginbfchar',
    '<0001> <004F>',
    '<0002> <004B>',
    'endbfchar',
  ].join('\n');

  const pdfBytes = buildMinimalPdf(
    [
      'BT /F1 12 Tf 72 720 Td <00010002> Tj /F2 12 Tf 20 0 Td <00010002> Tj ET',
      'BT /F1 12 Tf 72 720 Td [(Alpha) -250 (Beta)] TJ 0 -16 Td (Gamma) Tj ET',
    ],
    {
      compress: true,
      reverseOrderKids: true,
      pageResources: '<< /Font << /F1 10 0 R /F2 11 0 R >> >>',
      extraObjects: [
        { objNum: 10, body: '<< /Type /Font /Subtype /Type0 /Encoding /Identity-H /ToUnicode 12 0 R >>' },
        { objNum: 11, body: '<< /Type /Font /Subtype /Type0 /Encoding /Identity-H /ToUnicode 13 0 R >>' },
        { objNum: 12, body: '', stream: cmap1 },
        { objNum: 13, body: '', stream: cmap2 },
      ],
    },
  );

  const result = await extractPdfBytes(pdfBytes, 'multi-font.pdf', {
    inflate: async (data) => new Uint8Array(inflateSync(Buffer.from(data))),
  });

  assert.equal(result.pageCount, 2);
  assert.equal(result.hasCompressedStreams, true);
  assert.equal(result.hasCidFonts, true);
  assert.ok(result.advisories.includes('cidOrComplexFont'));
  // Kids were reversed so page 1 in reading order is the Alpha Beta Gamma stream
  assert.equal(result.pages[0].text, 'Alpha Beta Gamma');
  assert.equal(result.pages[1].text, 'Hi OK');
});

test('extractPdfBytes detects scanned/image-only PDFs with 0 text', async () => {
  const pdfBytes = buildMinimalPdf(['q 100 0 0 100 0 0 cm /Im1 Do Q']);
  const result = await extractPdfBytes(pdfBytes, 'scan.pdf');
  assert.equal(result.pageCount, 1);
  assert.equal(result.pages[0].words, 0);
  assert.equal(result.pages[0].isLikelyEmpty, true);
  assert.ok(result.advisories.includes('scannedOrEmpty'));
});

test('extractPdfBytes rejects empty, non-PDF, encrypted, and corrupt files', async () => {
  await assert.rejects(
    () => extractPdfBytes(new Uint8Array(), 'empty.pdf'),
    (err: unknown) => err instanceof PdfParseError && err.code === 'empty',
  );
  await assert.rejects(
    () => extractPdfBytes(new Uint8Array(Buffer.from('Hello world')), 'fake.pdf'),
    (err: unknown) => err instanceof PdfParseError && err.code === 'notPdf',
  );
  await assert.rejects(
    () => extractPdfBytes(buildMinimalPdf(['BT (Secret) Tj ET'], { encrypt: true }), 'enc.pdf'),
    (err: unknown) => err instanceof PdfParseError && err.code === 'encrypted',
  );
  await assert.rejects(
    () => extractPdfBytes(new Uint8Array(Buffer.from('%PDF-1.4\n1 0 obj << >> endobj\n%%EOF')), 'bad.pdf'),
    (err: unknown) => err instanceof PdfParseError && err.code === 'corrupt',
  );
});

test('low-level PDF string and CMap decoders handle escapes, octal, hex, and bfrange', () => {
  const lit = decodePdfLiteralString('(Hello \\(World\\)\\n\\101)', 0);
  assert.equal(lit.value, 'Hello (World)\nA');

  const hex = decodePdfHexString('<FEFF004C0075006D0069>', 0);
  assert.equal(hex.value, 'Lumi');

  const cmap = parseToUnicodeCMap(
    'beginbfrange\n<0010> <0012> <0041>\n<0020> <0021> [<0058> <0059>]\nendbfrange',
  );
  assert.equal(cmap.get('0010'), 'A');
  assert.equal(cmap.get('0012'), 'C');
  assert.equal(cmap.get('0021'), 'Y');

  const stream = extractTextFromContentStream('BT /F1 12 Tf 72 720 Td (Line 1) Tj 0 -14 Td (Line 2) Tj 0 -32 Td (Para 2) Tj ET');
  assert.equal(stream, 'Line 1\nLine 2\n\nPara 2');

  assert.equal(sanitizeBaseFilename('My Report: Q4/2026.pdf'), 'My-Report-Q4-2026');
  assert.equal(sanitizeBaseFilename('.pdf'), 'document');
});
