import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { deflateSync, inflateSync } from 'node:zlib';
import {
  analyzePageTexts,
  analyzePdfBytes,
  buildExtractedTxt,
  buildPerPageCsv,
  buildStatsSummaryText,
  computeTextMetrics,
  computeTopKeywords,
  countParagraphs,
  countSentences,
  decodePdfHexString,
  decodePdfLiteralString,
  DEFAULT_DEMO_FILENAME,
  extractTextFromContentStream,
  parseToUnicodeCMap,
  PdfParseError,
  SAMPLE_REPORT_TEXTS,
  sanitizeBaseFilename,
  splitDuration,
} from '../src/apps/pdf-word-counter/pdfWordCount.ts';

const nodeInflate = async (compressed: Uint8Array): Promise<Uint8Array> =>
  new Uint8Array(inflateSync(compressed));

function buildSyntheticPdf(
  pages: { stream: string; compress?: boolean; extraFontDict?: string; extraStream?: { id: number; dict: string; content: string }[] }[],
  options?: { encrypt?: boolean; reverseKids?: boolean },
): Uint8Array {
  const parts: Uint8Array[] = [];
  const enc = (s: string) => new TextEncoder().encode(s);
  const concat = (chunks: Uint8Array[]) => {
    const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return out;
  };

  parts.push(enc('%PDF-1.4\n'));

  // 1 = Catalog, 2 = Pages, then pairs of (pageObj, contentObj)
  const pageObjIds: number[] = [];
  let nextId = 3;
  const bodyChunks: Uint8Array[] = [];

  for (const p of pages) {
    const pageId = nextId;
    const contentId = nextId + 1;
    nextId += 2;
    pageObjIds.push(pageId);

    const fontPart = p.extraFontDict ? ` /Resources << /Font << /F1 ${p.extraFontDict} >> >>` : '';
    bodyChunks.push(
      enc(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /Contents ${contentId} 0 R${fontPart} >>\nendobj\n`),
    );

    const rawBytes = enc(p.stream);
    const payload = p.compress ? new Uint8Array(deflateSync(rawBytes)) : rawBytes;
    const filter = p.compress ? '/Filter /FlateDecode ' : '';
    bodyChunks.push(
      concat([
        enc(`${contentId} 0 obj\n<< ${filter}/Length ${payload.byteLength} >>\nstream\n`),
        payload,
        enc('\nendstream\nendobj\n'),
      ]),
    );

    if (p.extraStream) {
      for (const extra of p.extraStream) {
        const eb = enc(extra.content);
        bodyChunks.push(
          concat([
            enc(`${extra.id} 0 obj\n<< ${extra.dict} /Length ${eb.byteLength} >>\nstream\n`),
            eb,
            enc('\nendstream\nendobj\n'),
          ]),
        );
      }
    }
  }

  const kidsOrder = options?.reverseKids ? [...pageObjIds].reverse() : pageObjIds;
  const kidsStr = kidsOrder.map((id) => `${id} 0 R`).join(' ');

  parts.push(enc('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'));
  parts.push(enc(`2 0 obj\n<< /Type /Pages /Kids [ ${kidsStr} ] /Count ${pageObjIds.length} >>\nendobj\n`));
  parts.push(...bodyChunks);

  const encryptPart = options?.encrypt ? ' /Encrypt 99 0 R' : '';
  parts.push(enc(`trailer\n<< /Root 1 0 R${encryptPart} >>\n%%EOF\n`));

  return concat(parts);
}

describe('pdf-word-counter: string & stream decoding', () => {
  it('decodes PDF literal strings with escapes, nested parens, octal, and line continuation', () => {
    const sample = '(Hello (World) \\n\\101 \\(ok\\) \\\nnext)';
    const res = decodePdfLiteralString(sample, 0);
    assert.equal(res.value, 'Hello (World) \nA (ok) next');
    assert.equal(res.nextIndex, sample.length);
  });

  it('decodes PDF hex strings including whitespace, odd nibble padding, and UTF-16BE BOM', () => {
    const ascii = decodePdfHexString('<48 65 6C 6C 6F>', 0);
    assert.equal(ascii.value, 'Hello');

    const odd = decodePdfHexString('<414>', 0);
    assert.equal(odd.value, 'A@');

    // UTF-16BE "Hi" = FE FF 00 48 00 69
    const utf16 = decodePdfHexString('<FEFF00480069>', 0);
    assert.equal(utf16.value, 'Hi');
  });

  it('extracts Tj, TJ kerning, quote operators, Td/Tm spacing, and skips dictionaries/comments', () => {
    const stream = `
      % Leading comment
      /Artifact << /Type /Pagination >> BDC
      BT
      /F1 12 Tf
      1 0 0 1 72 720 Tm
      (Hello) Tj
      [(Wor) -20 (ld) -250 (from) -220 (PDF)] TJ
      0 -18 Td
      (Second line) '
      1 0.5 (Third line) "
      0 -32 Td
      <506172616772617068> Tj
      ET
    `;
    const text = extractTextFromContentStream(stream);
    assert.match(text, /HelloWorld from PDF/);
    assert.match(text, /Second line/);
    assert.match(text, /Third line/);
    assert.match(text, /Paragraph/);
  });

  it('parses ToUnicode CMap beginbfchar and beginbfrange entries', () => {
    const cmap = `
      beginbfchar
      <0003> <0020>
      <0024> <0041>
      endbfchar
      beginbfrange
      <0025> <0027> <0042>
      <0030> <0031> [<0058> <0059>]
      endbfrange
    `;
    const map = parseToUnicodeCMap(cmap);
    assert.equal(map.get('0003'), ' ');
    assert.equal(map.get('0024'), 'A');
    assert.equal(map.get('0025'), 'B');
    assert.equal(map.get('0027'), 'D');
    assert.equal(map.get('0030'), 'X');
    assert.equal(map.get('0031'), 'Y');
  });
});

describe('pdf-word-counter: full PDF binary parsing', () => {
  it('parses uncompressed multi-page PDFs following /Pages /Kids reading order', async () => {
    const pdf = buildSyntheticPdf(
      [
        { stream: 'BT (First physical object.) Tj ET' },
        { stream: 'BT (Second physical object.) Tj ET' },
      ],
      { reverseKids: true },
    );

    const report = await analyzePdfBytes(pdf, 'order-test.pdf');
    assert.equal(report.pageCount, 2);
    assert.equal(report.pages[0].text, 'Second physical object.');
    assert.equal(report.pages[1].text, 'First physical object.');
    assert.equal(report.metrics.words, 6);
    assert.equal(report.advisories.length, 0);
  });

  it('inflates FlateDecode compressed streams via injected inflate helper', async () => {
    const pdf = buildSyntheticPdf([
      { stream: 'BT /F1 12 Tf (Compressed page one words.) Tj ET', compress: true },
      { stream: 'BT /F1 12 Tf [(Alpha) -180 (beta) -180 (gamma.)] TJ ET', compress: true },
    ]);

    const report = await analyzePdfBytes(pdf, 'flate.pdf', { inflate: nodeInflate });
    assert.equal(report.pageCount, 2);
    assert.equal(report.hasCompressedStreams, true);
    assert.equal(report.skippedStreams, 0);
    assert.equal(report.metrics.words, 7);
    assert.equal(report.pages[0].words, 4);
    assert.equal(report.pages[1].words, 3);
  });

  it('flags scanned/image-only PDFs with scannedOrEmpty advisory', async () => {
    const pdf = buildSyntheticPdf([
      { stream: 'q 500 0 0 700 40 40 cm /Im0 Do Q' },
    ]);

    const report = await analyzePdfBytes(pdf, 'scanned.pdf');
    assert.equal(report.pageCount, 1);
    assert.equal(report.metrics.words, 0);
    assert.ok(report.advisories.includes('scannedOrEmpty'));
  });

  it('detects CID/Identity-H fonts, applies ToUnicode CMap, and adds advisory', async () => {
    const cmapText = `
      /CIDInit /ProcSet findresource begin
      beginbfchar
      <0001> <0048>
      <0002> <0069>
      <0003> <0020>
      <0004> <0041>
      <0005> <0049>
      endbfchar
      end
    `;
    const pdf = buildSyntheticPdf([
      {
        stream: 'BT <00010002000300040005> Tj ET',
        extraFontDict: '<< /Type /Font /Subtype /Type0 /Encoding /Identity-H /ToUnicode 90 0 R >>',
        extraStream: [{ id: 90, dict: '', content: cmapText }],
      },
    ]);

    const report = await analyzePdfBytes(pdf, 'cid.pdf');
    assert.equal(report.hasCidFonts, true);
    assert.ok(report.advisories.includes('cidOrComplexFont'));
    assert.equal(report.pages[0].text, 'Hi AI');
    assert.equal(report.metrics.words, 2);
  });

  it('rejects empty, non-PDF, corrupt, and encrypted inputs with typed PdfParseError codes', async () => {
    await assert.rejects(
      () => analyzePdfBytes(new Uint8Array(0), 'empty.pdf'),
      (err: unknown) => err instanceof PdfParseError && err.code === 'empty',
    );

    await assert.rejects(
      () => analyzePdfBytes(new TextEncoder().encode('hello world'), 'notes.txt'),
      (err: unknown) => err instanceof PdfParseError && err.code === 'notPdf',
    );

    await assert.rejects(
      () => analyzePdfBytes(new TextEncoder().encode('%PDF-1.7\n% no pages here\n'), 'broken.pdf'),
      (err: unknown) => err instanceof PdfParseError && err.code === 'corrupt',
    );

    const encrypted = buildSyntheticPdf([{ stream: 'BT (Secret) Tj ET' }], { encrypt: true });
    await assert.rejects(
      () => analyzePdfBytes(encrypted, 'locked.pdf'),
      (err: unknown) => err instanceof PdfParseError && err.code === 'encrypted',
    );
  });
});

describe('pdf-word-counter: text analytics, worked example & exports', () => {
  it('computes sentences and paragraphs accurately across abbreviations and decimals', () => {
    assert.equal(countSentences('Dr. Smith read 3.14 pages. Did it help? Yes!'), 3);
    assert.equal(countSentences('No ending punctuation here'), 1);
    assert.equal(countSentences('   '), 0);
    assert.equal(countParagraphs('Para one.\n\nPara two.\nStill two.\n\n\nPara three.'), 3);
  });

  it('computes exact metrics, stopword-filtered keywords, and Vietnamese tokens', () => {
    const metrics = computeTextMetrics('One two three. Two three!');
    assert.equal(metrics.words, 5);
    assert.equal(metrics.uniqueWords, 3);
    assert.equal(metrics.sentences, 2);
    assert.equal(metrics.paragraphs, 1);

    const filtered = computeTopKeywords('The PDF report and the PDF summary with data', {
      filterStopwords: true,
    });
    assert.equal(filtered[0].word, 'pdf');
    assert.equal(filtered[0].count, 2);
    assert.ok(!filtered.some((k) => k.word === 'the'));

    const unfiltered = computeTopKeywords('The PDF report and the PDF summary', {
      filterStopwords: false,
    });
    assert.ok(unfiltered.some((k) => k.word === 'the' && k.count === 2));

    const viFiltered = computeTopKeywords('Tài liệu và báo cáo tài liệu của nhóm dữ liệu', {
      filterStopwords: true,
    });
    assert.equal(viFiltered[0].word, 'liệu');
    assert.equal(viFiltered[0].count, 3);
    assert.ok(!viFiltered.some((k) => k.word === 'và' || k.word === 'của'));
  });

  it('matches the exact worked example numbers for SAMPLE_REPORT_TEXTS', () => {
    const report = analyzePageTexts(DEFAULT_DEMO_FILENAME, SAMPLE_REPORT_TEXTS, {
      filterStopwords: true,
    });

    assert.equal(report.pageCount, 4);
    assert.deepEqual(
      report.pages.map((p) => p.words),
      [87, 105, 103, 90],
    );
    assert.equal(report.metrics.words, 385);
    assert.equal(report.metrics.charsWithSpaces, 2939);
    assert.equal(report.metrics.charsNoSpaces, 2539);
    assert.equal(report.metrics.uniqueWords, 292);
    assert.equal(report.metrics.sentences, 22);
    assert.equal(report.metrics.paragraphs, 16);
    assert.equal(Number(report.avgWordsPerPage.toFixed(1)), 96.3);
    assert.equal(Number(report.metrics.avgWordLength.toFixed(1)), 6.5);

    const readDur = splitDuration(report.metrics.readingMinutes);
    assert.equal(readDur.minutes, 1);
    assert.equal(readDur.seconds, 37);

    const speakDur = splitDuration(report.metrics.speakingMinutes);
    assert.equal(speakDur.minutes, 2);
    assert.equal(speakDur.seconds, 34);

    assert.deepEqual(
      report.keywords.slice(0, 5).map((k) => [k.word, k.count]),
      [
        ['document', 4],
        ['analysis', 3],
        ['character', 3],
        ['local', 3],
        ['pdf', 3],
      ],
    );
  });

  it('formats CSV, TXT, summary text, and safe base filenames', () => {
    const report = analyzePageTexts('My Report: Q4.pdf', ['Hello world.', 'Second page text.']);

    const csv = buildPerPageCsv(report, {
      page: 'Page, #',
      words: 'Words',
      charsWithSpaces: 'Chars "all"',
      charsNoSpaces: 'Chars',
      sentences: 'Sentences',
      paragraphs: 'Paragraphs',
    });
    assert.match(csv, /^"Page, #",Words,"Chars ""all""",Chars,Sentences,Paragraphs\r\n/);
    assert.match(csv, /\r\n1,2,12,11,1,1\r\n2,3,17,15,1,1$/);

    const txt = buildExtractedTxt(report, 'Page {page}');
    assert.equal(txt, '=== Page 1 ===\nHello world.\n\n=== Page 2 ===\nSecond page text.');

    const summary = buildStatsSummaryText(report, {
      title: 'Summary',
      file: 'File',
      pages: 'Pages',
      words: 'Words',
      charsWithSpaces: 'Chars (all)',
      charsNoSpaces: 'Chars (no space)',
      uniqueWords: 'Unique',
      sentences: 'Sentences',
      paragraphs: 'Paragraphs',
      avgWordsPerPage: 'Avg W/P',
      avgWordLength: 'Avg WL',
      readingTime: 'Read',
      speakingTime: 'Speak',
      readingDuration: '1 sec',
      speakingDuration: '2 sec',
    });
    assert.match(summary, /Words: 5/);
    assert.equal(sanitizeBaseFilename('My Report: Q4.pdf'), 'My-Report--Q4');
  });
});
