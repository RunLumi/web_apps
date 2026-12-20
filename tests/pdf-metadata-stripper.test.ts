import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  auditPrivacyRisks,
  buildJsonExport,
  buildMetadataDiff,
  buildTargetMetadata,
  createEmptyMetadata,
  DEFAULT_STRIP_OPTIONS,
  detectLocalPathOrSoftware,
  formatKeywordsString,
  formatSignedInteger,
  isLargePdfFile,
  LARGE_PDF_BYTES,
  MAX_EDIT_FIELD_LENGTH,
  normalizeKeywords,
  sanitizeBaseFilename,
  sanitizeJsonFilename,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  scanXmpBytes,
  validateEditedMetadata,
  type PdfMetadataFields,
} from '../src/apps/pdf-metadata-stripper/metadata.ts';

const SAMPLE_FIELDS: PdfMetadataFields = {
  title: 'Q4 Board Briefing - Confidential Draft',
  author: 'Jordan Rivera (jordan.rivera@example.com)',
  subject: 'Annual revenue review and hiring plan',
  keywords: 'finance, q4, board, confidential',
  creator: 'Microsoft Word 16.0.17231 (/Users/jordan/Documents/Q4-Draft.docx)',
  producer: 'macOS Version 14.5 Quartz PDFContext',
  creationDate: '2025-11-14T09:32:18Z',
  modificationDate: '2025-12-03T16:47:05Z',
};

describe('pdf-metadata-stripper worked example verification', () => {
  it('scores the sample PDF at 100/100 (high risk, 11 flags) and drops to 0/100 (clean) with 9 removals', () => {
    const auditBefore = auditPrivacyRisks(SAMPLE_FIELDS, true, []);
    assert.equal(auditBefore.score, 100);
    assert.equal(auditBefore.level, 'high');
    assert.equal(auditBefore.populatedFieldCount, 8);
    assert.equal(auditBefore.flags.length, 11);
    assert.equal(auditBefore.hasXmp, true);

    const rawPoints = auditBefore.flags.reduce((sum, f) => sum + f.points, 0);
    assert.equal(rawPoints, 135);

    const targetAfter = buildTargetMetadata(
      SAMPLE_FIELDS,
      'strip',
      createEmptyMetadata(),
      DEFAULT_STRIP_OPTIONS,
    );
    const auditAfter = auditPrivacyRisks(targetAfter, false, []);
    assert.equal(auditAfter.score, 0);
    assert.equal(auditAfter.level, 'clean');
    assert.equal(auditAfter.populatedFieldCount, 0);
    assert.equal(auditAfter.flags.length, 0);

    const diff = buildMetadataDiff(SAMPLE_FIELDS, targetAfter, true, false, [], [], 2500, 1400);
    assert.equal(diff.removedCount, 9);
    assert.equal(diff.modifiedCount, 0);
    assert.equal(diff.addedCount, 0);
    assert.equal(diff.totalChanged, 9);
    assert.equal(diff.sizeDeltaBytes, -1100);
    assert.equal(diff.sizeDeltaPercent, -44);

    assert.equal(
      sanitizeOutputFilename('q4-board-briefing-sample.pdf', 'strip'),
      'q4-board-briefing-sample-clean.pdf',
    );
  });
});

describe('auditPrivacyRisks', () => {
  it('returns clean (0) for completely empty metadata without XMP or custom keys', () => {
    const result = auditPrivacyRisks(createEmptyMetadata(), false, []);
    assert.equal(result.score, 0);
    assert.equal(result.level, 'clean');
    assert.equal(result.flags.length, 0);
    assert.equal(result.populatedFieldCount, 0);
    assert.equal(result.hasXmp, false);
  });

  it('classifies low, medium, and high thresholds accurately', () => {
    const low = auditPrivacyRisks(
      { ...createEmptyMetadata(), title: 'Agenda', keywords: 'meeting' },
      false,
    );
    assert.equal(low.score, 9);
    assert.equal(low.level, 'low');

    const medium = auditPrivacyRisks(
      { ...createEmptyMetadata(), author: 'Alex', title: 'Notes' },
      false,
    );
    assert.equal(medium.score, 29);
    assert.equal(medium.level, 'medium');

    const high = auditPrivacyRisks(
      { ...createEmptyMetadata(), author: 'Alex', creator: 'C:\\Users\\alex\\doc.docx' },
      true,
      ['Company'],
    );
    assert.equal(high.level, 'high');
    assert.ok(high.score >= 55);
  });

  it('flags custom Info dictionary keys separately', () => {
    const result = auditPrivacyRisks(createEmptyMetadata(), false, ['Department', 'Reviewer']);
    assert.equal(result.score, 10);
    assert.equal(result.flags.length, 1);
    assert.equal(result.flags[0].field, 'customInfo');
    assert.equal(result.flags[0].detail, 'Department, Reviewer');
  });
});

describe('detectLocalPathOrSoftware', () => {
  it('detects Windows paths, Unix home/user paths, versions, and emails', () => {
    assert.deepEqual(detectLocalPathOrSoftware('C:\\Users\\alice\\Report.docx'), {
      hasPath: true,
      hasVersion: false,
      hasEmail: false,
    });
    assert.deepEqual(detectLocalPathOrSoftware('LibreOffice 24.2.5 /home/bob/notes.odt'), {
      hasPath: true,
      hasVersion: true,
      hasEmail: false,
    });
    assert.deepEqual(detectLocalPathOrSoftware('Jane Doe <jane@company.org>'), {
      hasPath: false,
      hasVersion: false,
      hasEmail: true,
    });
    assert.deepEqual(detectLocalPathOrSoftware('Plain clean title'), {
      hasPath: false,
      hasVersion: false,
      hasEmail: false,
    });
  });
});

describe('scanXmpBytes', () => {
  it('returns empty result for empty bytes or plain PDF without XMP', () => {
    const empty = scanXmpBytes(new Uint8Array(0));
    assert.equal(empty.found, false);
    assert.equal(empty.streamCount, 0);
    assert.deepEqual(empty.tagsFound, []);

    const plainPdf = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj');
    const plain = scanXmpBytes(plainPdf);
    assert.equal(plain.found, false);
    assert.equal(plain.streamCount, 0);
  });

  it('detects XMP streams, key RDF tags, and builds a bounded readable snippet', () => {
    const xml = [
      '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>',
      '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
      '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
      '<rdf:Description>',
      '<dc:title><rdf:Alt><rdf:li>Quarterly Plan</rdf:li></rdf:Alt></dc:title>',
      '<dc:creator><rdf:Seq><rdf:li>Jordan Rivera</rdf:li></rdf:Seq></dc:creator>',
      '<dc:description><rdf:Alt><rdf:li>Internal memo</rdf:li></rdf:Alt></dc:description>',
      '<dc:subject><rdf:Bag><rdf:li>finance</rdf:li></rdf:Bag></dc:subject>',
      '<xmp:CreatorTool>Word 16.0</xmp:CreatorTool>',
      '<pdf:Producer>Quartz PDFContext</pdf:Producer>',
      '<xmp:CreateDate>2025-11-14T09:32:18Z</xmp:CreateDate>',
      '<xmpMM:DocumentID>uuid:abc-123</xmpMM:DocumentID>',
      '</rdf:Description>',
      '</rdf:RDF>',
      '</x:xmpmeta>',
      '<?xpacket end="w"?>',
    ].join('');

    const bytes = new TextEncoder().encode(`%PDF-1.7\n${xml}\n%%EOF`);
    const result = scanXmpBytes(bytes);

    assert.equal(result.found, true);
    assert.equal(result.streamCount, 1);
    assert.equal(result.hasTitle, true);
    assert.equal(result.hasAuthor, true);
    assert.equal(result.hasDescription, true);
    assert.equal(result.hasKeywords, true);
    assert.equal(result.hasCreatorTool, true);
    assert.equal(result.hasProducer, true);
    assert.equal(result.hasDates, true);
    assert.equal(result.hasDocumentId, true);
    assert.ok(result.tagsFound.includes('dc:creator'));
    assert.ok(result.tagsFound.includes('xmp:CreatorTool'));
    assert.ok(result.snippet.includes('Jordan Rivera'));
    assert.ok(result.snippet.length <= 220);
  });
});

describe('keyword normalization', () => {
  it('splits on commas, semicolons, and newlines while deduplicating case-insensitively', () => {
    assert.deepEqual(normalizeKeywords(' finance, Q4; finance\n Board , q4 , '), [
      'finance',
      'Q4',
      'Board',
    ]);
    assert.equal(formatKeywordsString(['Alpha', 'alpha', 'Beta']), 'Alpha, Beta');
    assert.equal(formatKeywordsString('one, two; TWO'), 'one, two');
    assert.equal(formatKeywordsString(undefined), '');
  });
});

describe('filename & WinAnsi sanitization', () => {
  it('sanitizes traversal paths, special chars, and empty names', () => {
    assert.equal(sanitizeBaseFilename('../../secret/My Report (2026)!.PDF'), 'My-Report-2026');
    assert.equal(sanitizeBaseFilename('   .pdf'), 'document');
    assert.equal(sanitizeOutputFilename('invoice 01.pdf', 'strip'), 'invoice-01-clean.pdf');
    assert.equal(sanitizeOutputFilename('invoice 01.pdf', 'edit'), 'invoice-01-metadata.pdf');
    assert.equal(sanitizeJsonFilename('invoice 01.pdf'), 'invoice-01-metadata-report.json');
  });

  it('transliterates Vietnamese diacritics and smart punctuation to WinAnsi-safe ASCII', () => {
    const input = 'Báo cáo quý 4 — “Độc lập” & ‘Tự do’…';
    const output = sanitizeWinAnsi(input);
    assert.equal(output, 'Bao cao quy 4 - "Doc lap" & \'Tu do\'...');
    assert.ok(/^[\x20-\x7E]+$/.test(output));
  });
});

describe('metadata editing, validation, and diffing', () => {
  it('tracks removed, modified, added, and unchanged fields accurately', () => {
    const before: PdfMetadataFields = {
      ...createEmptyMetadata(),
      title: 'Old Title',
      author: 'Old Author',
      subject: 'Keep Me',
    };
    const after: PdfMetadataFields = {
      ...createEmptyMetadata(),
      title: 'New Title',
      keywords: 'clean, public',
      subject: 'Keep Me',
    };

    const diff = buildMetadataDiff(before, after, true, false, ['InternalTag'], [], 1000, 1200);
    assert.equal(diff.removedCount, 3); // author, xmp, customInfo
    assert.equal(diff.modifiedCount, 1); // title
    assert.equal(diff.addedCount, 1); // keywords
    assert.equal(diff.unchangedCount, 5); // subject, creator, producer, creationDate, modificationDate
    assert.equal(diff.totalChanged, 5);
    assert.equal(diff.sizeDeltaBytes, 200);
    assert.equal(diff.sizeDeltaPercent, 20);
  });

  it('preserves timestamps when removeTimestamps is false in both strip and edit modes', () => {
    const stripped = buildTargetMetadata(SAMPLE_FIELDS, 'strip', createEmptyMetadata(), {
      removeXmp: true,
      removeTimestamps: false,
      removeCustomInfo: true,
    });
    assert.equal(stripped.author, '');
    assert.equal(stripped.creationDate, SAMPLE_FIELDS.creationDate);
    assert.equal(stripped.modificationDate, SAMPLE_FIELDS.modificationDate);

    const edited = buildTargetMetadata(
      SAMPLE_FIELDS,
      'edit',
      { ...createEmptyMetadata(), title: '  Public Report  ', keywords: 'open, data, open' },
      { removeXmp: false, removeTimestamps: false, removeCustomInfo: false },
    );
    assert.equal(edited.title, 'Public Report');
    assert.equal(edited.keywords, 'open, data');
    assert.equal(edited.author, '');
    assert.equal(edited.creationDate, SAMPLE_FIELDS.creationDate);
  });

  it('rejects overly long values and control characters during edit validation', () => {
    const valid = validateEditedMetadata({
      ...createEmptyMetadata(),
      title: 'Quarterly Summary',
      keywords: 'q4, finance',
    });
    if (!valid.ok) assert.fail(`Expected valid metadata, got ${valid.field}: ${valid.reason}`);
    assert.equal(valid.fields.title, 'Quarterly Summary');

    const tooLong = validateEditedMetadata({
      ...createEmptyMetadata(),
      author: 'a'.repeat(MAX_EDIT_FIELD_LENGTH + 1),
    });
    if (tooLong.ok) assert.fail('Expected tooLong error');
    assert.equal(tooLong.field, 'author');
    assert.equal(tooLong.reason, 'tooLong');

    const badChars = validateEditedMetadata({
      ...createEmptyMetadata(),
      subject: 'Bad\x00value',
    });
    if (badChars.ok) assert.fail('Expected controlChars error');
    assert.equal(badChars.field, 'subject');
    assert.equal(badChars.reason, 'controlChars');
  });
});

describe('utilities & JSON export', () => {
  it('detects large PDF threshold strictly above 50 MB', () => {
    assert.equal(isLargePdfFile(LARGE_PDF_BYTES), false);
    assert.equal(isLargePdfFile(LARGE_PDF_BYTES + 1), true);
  });

  it('formats signed integers and emits parseable JSON report', () => {
    assert.equal(formatSignedInteger(12), '+12');
    assert.equal(formatSignedInteger(0), '0');
    assert.equal(formatSignedInteger(-8), '-8');

    const after = createEmptyMetadata();
    const auditBefore = auditPrivacyRisks(SAMPLE_FIELDS, true, []);
    const auditAfter = auditPrivacyRisks(after, false, []);
    const diff = buildMetadataDiff(SAMPLE_FIELDS, after, true, false, [], [], 2500, 1400);

    const json = buildJsonExport({
      fileName: 'sample.pdf',
      exportedAt: '2026-01-01T00:00:00.000Z',
      pageCount: 1,
      fileSizeBeforeBytes: 2500,
      fileSizeAfterBytes: 1400,
      mode: 'strip',
      before: SAMPLE_FIELDS,
      after,
      customKeysBefore: [],
      customKeysAfter: [],
      xmpDetectedBefore: true,
      xmpDetectedAfter: false,
      auditBefore,
      auditAfter,
      diff,
    });

    const parsed = JSON.parse(json) as { auditBefore: { score: number }; auditAfter: { score: number }; diff: { removedCount: number } };
    assert.equal(parsed.auditBefore.score, 100);
    assert.equal(parsed.auditAfter.score, 0);
    assert.equal(parsed.diff.removedCount, 9);
  });
});
