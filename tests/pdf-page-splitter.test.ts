import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildDefaultRangeExpression,
  buildSplitFilename,
  buildSplitPlan,
  buildStoredZip,
  buildZipArchiveName,
  crc32,
  deduplicateFilenames,
  formatCompactRanges,
  formatPlanSummaryText,
  isLargePdfFile,
  LARGE_PDF_BYTES,
  MAX_OUTPUT_FILES,
  parseRangeGroups,
  sanitizeFilenameStem,
} from '../src/apps/pdf-page-splitter/splitter.ts';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function parseStoredZipEntries(zip: Uint8Array): Array<{
  name: string;
  data: Uint8Array;
  crc32: number;
  method: number;
  flags: number;
}> {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

  // Locate EOCD at the end (no comment -> exact offset length - 22)
  const eocdOffset = zip.byteLength - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50, 'Missing EOCD signature');
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralDirSize = view.getUint32(eocdOffset + 12, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  assert.equal(centralDirOffset + centralDirSize, eocdOffset, 'Central directory size mismatch');

  const entries: Array<{
    name: string;
    data: Uint8Array;
    crc32: number;
    method: number;
    flags: number;
  }> = [];

  let cdCursor = centralDirOffset;
  for (let i = 0; i < totalEntries; i += 1) {
    assert.equal(view.getUint32(cdCursor, true), 0x02014b50, 'Missing CD header signature');
    const flags = view.getUint16(cdCursor + 8, true);
    const method = view.getUint16(cdCursor + 10, true);
    const cdCrc = view.getUint32(cdCursor + 16, true);
    const compSize = view.getUint32(cdCursor + 20, true);
    const uncompSize = view.getUint32(cdCursor + 24, true);
    const nameLen = view.getUint16(cdCursor + 28, true);
    const extraLen = view.getUint16(cdCursor + 30, true);
    const commentLen = view.getUint16(cdCursor + 32, true);
    const localOffset = view.getUint32(cdCursor + 42, true);
    const cdName = decoder.decode(zip.subarray(cdCursor + 46, cdCursor + 46 + nameLen));
    cdCursor += 46 + nameLen + extraLen + commentLen;

    assert.equal(compSize, uncompSize, 'Stored zip sizes must match');
    assert.equal(view.getUint32(localOffset, true), 0x04034b50, 'Missing LFH signature');
    const lfhNameLen = view.getUint16(localOffset + 26, true);
    const lfhExtraLen = view.getUint16(localOffset + 28, true);
    const lfhName = decoder.decode(zip.subarray(localOffset + 30, localOffset + 30 + lfhNameLen));
    assert.equal(lfhName, cdName, 'LFH and CD filenames must match');
    const dataStart = localOffset + 30 + lfhNameLen + lfhExtraLen;
    const data = zip.subarray(dataStart, dataStart + uncompSize);
    assert.equal(crc32(data), cdCrc, 'Entry CRC-32 mismatch');

    entries.push({ name: cdName, data, crc32: cdCrc, method, flags });
  }

  return entries;
}

describe('pdf-page-splitter: worked example', () => {
  it('matches exact documented example for quarterly-report.pdf (10 pages)', () => {
    const plan = buildSplitPlan({
      mode: 'ranges',
      totalPages: 10,
      rangesInput: '1-3, 4-7, 8-end',
      baseName: 'quarterly-report.pdf',
      filenamePattern: 'partRange',
    });

    assert.equal(plan.ok, true);
    if (!plan.ok) return;

    assert.equal(plan.groups.length, 3);
    assert.equal(plan.groups[0].filename, 'quarterly-report-part-01-p1-3.pdf');
    assert.deepEqual(plan.groups[0].pages, [1, 2, 3]);
    assert.equal(plan.groups[0].pageCount, 3);

    assert.equal(plan.groups[1].filename, 'quarterly-report-part-02-p4-7.pdf');
    assert.deepEqual(plan.groups[1].pages, [4, 5, 6, 7]);
    assert.equal(plan.groups[1].pageCount, 4);

    assert.equal(plan.groups[2].filename, 'quarterly-report-part-03-p8-10.pdf');
    assert.deepEqual(plan.groups[2].pages, [8, 9, 10]);
    assert.equal(plan.groups[2].pageCount, 3);

    assert.equal(plan.stats.totalSourcePages, 10);
    assert.equal(plan.stats.totalOutputFiles, 3);
    assert.equal(plan.stats.totalOutputPages, 10);
    assert.equal(plan.stats.uniqueSourcePagesUsed, 10);
    assert.equal(plan.stats.duplicatedPages, 0);
    assert.equal(plan.stats.omittedPages, 0);
    assert.equal(plan.stats.coverageFraction, 1);
    assert.equal(plan.stats.minPagesPerFile, 3);
    assert.equal(plan.stats.maxPagesPerFile, 4);

    assert.equal(
      buildZipArchiveName('quarterly-report.pdf', plan.groups.length),
      'quarterly-report-split-3-files.zip',
    );
  });
});

describe('pdf-page-splitter: range parsing', () => {
  it('supports semicolon groups combining multiple comma-separated ranges', () => {
    const parsed = parseRangeGroups('1-2, 5; 3-4, 6', 6);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.deepEqual(parsed.rawGroups, [
      [1, 2, 5],
      [3, 4, 6],
    ]);
  });

  it('supports keywords, open ranges, reversed ranges, and unicode dashes', () => {
    const parsed = parseRangeGroups('first, 5–3, -2, 7—, odd, even', 8);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.deepEqual(parsed.rawGroups, [
      [1],
      [5, 4, 3],
      [1, 2],
      [7, 8],
      [1, 3, 5, 7],
      [2, 4, 6, 8],
    ]);
  });

  it('tracks omitted and duplicated pages accurately in plan stats', () => {
    const plan = buildSplitPlan({
      mode: 'ranges',
      totalPages: 6,
      rangesInput: '1-2, 2-3',
      baseName: 'dup.pdf',
    });
    assert.equal(plan.ok, true);
    if (!plan.ok) return;

    assert.equal(plan.stats.uniqueSourcePagesUsed, 3);
    assert.equal(plan.stats.omittedPages, 3); // pages 4, 5, 6
    assert.equal(plan.stats.duplicatedPages, 1); // page 2 appears twice
    assert.equal(plan.stats.coverageFraction, 0.5);
    assert.deepEqual(plan.pageAssignments[2], [0, 1]);
    assert.deepEqual(plan.pageAssignments[4], []);
  });

  it('rejects empty, invalid syntax, and out-of-range inputs', () => {
    const empty = parseRangeGroups('   ', 5);
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error.code, 'emptyInput');

    const syntax = parseRangeGroups('1-2, abc', 5);
    assert.equal(syntax.ok, false);
    if (!syntax.ok) assert.equal(syntax.error.code, 'invalidSyntax');

    const trailingComma = parseRangeGroups('1-2, ', 5);
    assert.equal(trailingComma.ok, false);
    if (!trailingComma.ok) assert.equal(trailingComma.error.code, 'invalidSyntax');

    const tooHigh = parseRangeGroups('1-7', 5);
    assert.equal(tooHigh.ok, false);
    if (!tooHigh.ok) {
      assert.equal(tooHigh.error.code, 'outOfRange');
      assert.equal(tooHigh.error.page, 7);
    }

    const zeroPage = parseRangeGroups('0', 5);
    assert.equal(zeroPage.ok, false);
    if (!zeroPage.ok) assert.equal(zeroPage.error.code, 'outOfRange');
  });
});

describe('pdf-page-splitter: split modes', () => {
  it('splits every N pages cleanly with remainder in the final file', () => {
    const plan = buildSplitPlan({
      mode: 'everyN',
      totalPages: 7,
      everyN: 3,
      baseName: 'slides.pdf',
      filenamePattern: 'part',
    });
    assert.equal(plan.ok, true);
    if (!plan.ok) return;

    assert.deepEqual(
      plan.groups.map((g) => g.pages),
      [[1, 2, 3], [4, 5, 6], [7]],
    );
    assert.deepEqual(
      plan.groups.map((g) => g.filename),
      ['slides-part-01.pdf', 'slides-part-02.pdf', 'slides-part-03.pdf'],
    );
    assert.equal(plan.stats.minPagesPerFile, 1);
    assert.equal(plan.stats.maxPagesPerFile, 3);
  });

  it('handles everyN larger than totalPages by returning 1 full file', () => {
    const plan = buildSplitPlan({ mode: 'everyN', totalPages: 4, everyN: 20 });
    assert.equal(plan.ok, true);
    if (!plan.ok) return;
    assert.equal(plan.groups.length, 1);
    assert.deepEqual(plan.groups[0].pages, [1, 2, 3, 4]);
  });

  it('bursts into single pages and enforces max output file bound', () => {
    const plan = buildSplitPlan({
      mode: 'burst',
      totalPages: 4,
      baseName: 'invoices.pdf',
      filenamePattern: 'page',
    });
    assert.equal(plan.ok, true);
    if (!plan.ok) return;
    assert.deepEqual(
      plan.groups.map((g) => g.filename),
      [
        'invoices-page-01.pdf',
        'invoices-page-02.pdf',
        'invoices-page-03.pdf',
        'invoices-page-04.pdf',
      ],
    );

    const tooMany = buildSplitPlan({ mode: 'burst', totalPages: MAX_OUTPUT_FILES + 1 });
    assert.equal(tooMany.ok, false);
    if (!tooMany.ok) assert.equal(tooMany.error.code, 'tooManyOutputs');
  });

  it('splits in half by default or at custom page break', () => {
    const oddHalf = buildSplitPlan({ mode: 'half', totalPages: 9, baseName: 'book.pdf' });
    assert.equal(oddHalf.ok, true);
    if (!oddHalf.ok) return;
    assert.deepEqual(oddHalf.groups[0].pages, [1, 2, 3, 4, 5]);
    assert.deepEqual(oddHalf.groups[1].pages, [6, 7, 8, 9]);

    const customBreak = buildSplitPlan({
      mode: 'half',
      totalPages: 8,
      splitAfterPage: 2,
      baseName: 'book.pdf',
    });
    assert.equal(customBreak.ok, true);
    if (!customBreak.ok) return;
    assert.deepEqual(customBreak.groups[0].pages, [1, 2]);
    assert.deepEqual(customBreak.groups[1].pages, [3, 4, 5, 6, 7, 8]);

    const singlePage = buildSplitPlan({ mode: 'half', totalPages: 1 });
    assert.equal(singlePage.ok, false);
    if (!singlePage.ok) assert.equal(singlePage.error.code, 'invalidBreak');
  });

  it('rejects invalid step, invalid break, and zero total pages', () => {
    const badStep = buildSplitPlan({ mode: 'everyN', totalPages: 5, everyN: 0 });
    assert.equal(badStep.ok, false);
    if (!badStep.ok) assert.equal(badStep.error.code, 'invalidStep');

    const badBreak = buildSplitPlan({ mode: 'half', totalPages: 5, splitAfterPage: 5 });
    assert.equal(badBreak.ok, false);
    if (!badBreak.ok) assert.equal(badBreak.error.code, 'invalidBreak');

    const zeroPages = buildSplitPlan({ mode: 'burst', totalPages: 0 });
    assert.equal(zeroPages.ok, false);
    if (!zeroPages.ok) assert.equal(zeroPages.error.code, 'noPages');
  });
});

describe('pdf-page-splitter: formatting and filenames', () => {
  it('formats compact ranges faithfully including reversed runs', () => {
    assert.equal(formatCompactRanges([]), '');
    assert.equal(formatCompactRanges([1, 2, 3, 5, 7, 8]), '1-3, 5, 7, 8');
    assert.equal(formatCompactRanges([5, 4, 3, 1]), '5-3, 1');
    assert.equal(formatCompactRanges([1, 3, 2]), '1, 3, 2');
  });

  it('sanitizes filename stems and deduplicates collisions', () => {
    assert.equal(sanitizeFilenameStem('  My: Report/2026?.PDF  '), 'My-Report-2026');
    assert.equal(sanitizeFilenameStem('...'), 'document');
    assert.deepEqual(deduplicateFilenames(['a.pdf', 'A.pdf', 'a.pdf', 'a-2.pdf']), [
      'a.pdf',
      'A-2.pdf',
      'a-3.pdf',
      'a-2-2.pdf',
    ]);
  });

  it('generates expected filenames for all patterns', () => {
    assert.equal(
      buildSplitFilename('doc', 'partRange', 1, 3, [1, 2, 3], '1-3'),
      'doc-part-01-p1-3.pdf',
    );
    assert.equal(buildSplitFilename('doc', 'range', 2, 3, [4, 5], '4, 5'), 'doc-p4_5.pdf');
    assert.equal(buildSplitFilename('doc', 'part', 3, 12, [10], '10'), 'doc-part-03.pdf');
    assert.equal(buildSplitFilename('doc', 'page', 1, 10, [1], '1'), 'doc-page-01.pdf');
    assert.equal(buildSplitFilename('doc', 'page', 1, 2, [2, 3, 4], '2-4'), 'doc-p2-4.pdf');
  });

  it('builds default range expressions, summary text, and large file threshold', () => {
    assert.equal(buildDefaultRangeExpression(1), '1');
    assert.equal(buildDefaultRangeExpression(2), '1, 2');
    assert.equal(buildDefaultRangeExpression(8), '1-3, 4-6, 7-end');
    assert.equal(isLargePdfFile(LARGE_PDF_BYTES), false);
    assert.equal(isLargePdfFile(LARGE_PDF_BYTES + 1), true);

    const plan = buildSplitPlan({ mode: 'half', totalPages: 4, baseName: 'x.pdf' });
    assert.equal(plan.ok, true);
    if (!plan.ok) return;
    assert.equal(
      formatPlanSummaryText(plan.groups),
      'x-part-01-p1_2.pdf (1, 2 | 2p)\nx-part-02-p3_4.pdf (3, 4 | 2p)',
    );
  });
});

describe('pdf-page-splitter: CRC-32 and stored ZIP bundler', () => {
  it('computes exact IEEE 802.3 CRC-32 check vectors', () => {
    assert.equal(crc32(new Uint8Array(0)), 0x00000000);
    assert.equal(crc32(encoder.encode('123456789')), 0xcbf43926);
  });

  it('builds a valid method-0 stored ZIP archive with UTF-8 names and deduplication', () => {
    const fileA = encoder.encode('%PDF-1.7\npart-one');
    const fileB = encoder.encode('%PDF-1.7\npart-two-longer-payload');
    const fileC = new Uint8Array(0);

    const zip = buildStoredZip([
      { name: 'báo-cáo-01.pdf', data: fileA },
      { name: 'báo-cáo-01.pdf', data: fileB },
      { name: 'empty.pdf', data: fileC },
    ]);

    const parsed = parseStoredZipEntries(zip);
    assert.equal(parsed.length, 3);

    assert.equal(parsed[0].name, 'báo-cáo-01.pdf');
    assert.equal(parsed[0].method, 0);
    assert.equal(parsed[0].flags & 0x0800, 0x0800);
    assert.deepEqual(parsed[0].data, fileA);

    assert.equal(parsed[1].name, 'báo-cáo-01-2.pdf');
    assert.deepEqual(parsed[1].data, fileB);

    assert.equal(parsed[2].name, 'empty.pdf');
    assert.equal(parsed[2].data.byteLength, 0);
    assert.equal(parsed[2].crc32, 0);
  });
});
