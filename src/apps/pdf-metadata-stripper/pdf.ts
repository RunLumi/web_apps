import {
  normalizeFieldValue,
  normalizeKeywords,
  sanitizeWinAnsi,
  scanXmpBytes,
  STANDARD_INFO_KEYS,
  type MetadataMode,
  type PdfMetadataFields,
  type PdfMetadataSnapshot,
  type StripOptions,
} from './metadata';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'failed';

export class PdfProcessingError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
}

export const SAMPLE_PDF_FILENAME: string = 'q4-board-briefing-sample.pdf';

function classifyPdfError(err: unknown): PdfProcessingError {
  if (err instanceof PdfProcessingError) return err;

  const text =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();

  if (text.includes('encrypt') || text.includes('password')) {
    return new PdfProcessingError('encrypted', 'PDF is encrypted or password-protected.');
  }

  if (
    text.includes('invalid') ||
    text.includes('header') ||
    text.includes('parse') ||
    text.includes('corrupt') ||
    text.includes('no pdf') ||
    text.includes('xref')
  ) {
    return new PdfProcessingError('corrupt', 'PDF file appears corrupt or unreadable.');
  }

  return new PdfProcessingError('failed', 'PDF processing failed.');
}

function formatDateIso(date: Date | undefined): string {
  if (!date || !(date instanceof Date) || Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function extractRawName(nameObj: { asString: () => string }): string {
  return nameObj.asString().replace(/^\//, '');
}

function safeCallString(fn: () => string | undefined): string {
  try {
    return normalizeFieldValue(fn());
  } catch {
    return '';
  }
}

function safeCallDate(fn: () => Date | undefined): string {
  try {
    return formatDateIso(fn());
  } catch {
    return '';
  }
}

/**
 * Lazily generates a realistic 1-page sample PDF containing populated Info Dictionary
 * fields and an embedded XMP metadata stream so users can inspect and strip immediately.
 */
export async function generateSamplePdfWithMetadata(): Promise<Uint8Array> {
  try {
    const { PDFDocument, PDFName, PDFRawStream, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create({ updateMetadata: false });
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const page = doc.addPage([612, 792]);
    const margin = 56;
    const contentWidth = 612 - margin * 2;

    page.drawRectangle({
      x: 0,
      y: 722,
      width: 612,
      height: 70,
      color: rgb(0.11, 0.19, 0.31),
    });

    page.drawText(sanitizeWinAnsi('Q4 Board Briefing - Confidential Draft'), {
      x: margin,
      y: 750,
      size: 20,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    page.drawText(sanitizeWinAnsi('Generated locally as a sample PDF with embedded metadata'), {
      x: margin,
      y: 682,
      size: 11,
      font: fontRegular,
      color: rgb(0.35, 0.4, 0.48),
    });

    page.drawLine({
      start: { x: margin, y: 666 },
      end: { x: margin + contentWidth, y: 666 },
      thickness: 1,
      color: rgb(0.82, 0.85, 0.9),
    });

    const bodyLines: readonly string[] = [
      'This sample document intentionally includes common hidden PDF metadata fields',
      'so you can test the Privacy Risk Audit, XMP scanner, and metadata stripper',
      'without uploading any personal file.',
      '',
      'Included Info Dictionary & XMP fields:',
      '- Title: Q4 Board Briefing - Confidential Draft',
      '- Author: Jordan Rivera (jordan.rivera@example.com)',
      '- Subject: Annual revenue review and hiring plan',
      '- Keywords: finance, q4, board, confidential',
      '- Creator: Microsoft Word 16.0.17231 (/Users/jordan/Documents/Q4-Draft.docx)',
      '- Producer: macOS Version 14.5 Quartz PDFContext',
      '- CreationDate: 2025-11-14T09:32:18Z',
      '- ModDate: 2025-12-03T16:47:05Z',
      '- Embedded catalog XMP metadata stream (dc:creator, xmp:CreatorTool, pdf:Producer)',
      '',
      'Remember: removing hidden metadata does not redact visible text printed here.',
    ];

    let y = 636;
    for (const line of bodyLines) {
      if (line === '') {
        y -= 10;
        continue;
      }
      const isHeading = line.startsWith('Included Info') || line.startsWith('Remember:');
      page.drawText(sanitizeWinAnsi(line), {
        x: margin,
        y,
        size: isHeading ? 11.5 : 10.5,
        font: isHeading ? fontBold : fontRegular,
        color: isHeading ? rgb(0.11, 0.19, 0.31) : rgb(0.2, 0.24, 0.3),
      });
      y -= 19;
    }

    const title = 'Q4 Board Briefing - Confidential Draft';
    const author = 'Jordan Rivera (jordan.rivera@example.com)';
    const subject = 'Annual revenue review and hiring plan';
    const keywords = ['finance', 'q4', 'board', 'confidential'];
    const creator = 'Microsoft Word 16.0.17231 (/Users/jordan/Documents/Q4-Draft.docx)';
    const producer = 'macOS Version 14.5 Quartz PDFContext';
    const createdAt = new Date('2025-11-14T09:32:18Z');
    const modifiedAt = new Date('2025-12-03T16:47:05Z');

    doc.setTitle(title);
    doc.setAuthor(author);
    doc.setSubject(subject);
    doc.setKeywords(keywords);
    doc.setCreator(creator);
    doc.setProducer(producer);
    doc.setCreationDate(createdAt);
    doc.setModificationDate(modifiedAt);

    const xmpXml = [
      '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>',
      '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
      '  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
      '    <rdf:Description rdf:about=""',
      '      xmlns:dc="http://purl.org/dc/elements/1.1/"',
      '      xmlns:xmp="http://ns.adobe.com/xap/1.0/"',
      '      xmlns:pdf="http://ns.adobe.com/pdf/1.3/"',
      '      xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/">',
      '      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">Q4 Board Briefing - Confidential Draft</rdf:li></rdf:Alt></dc:title>',
      '      <dc:creator><rdf:Seq><rdf:li>Jordan Rivera (jordan.rivera@example.com)</rdf:li></rdf:Seq></dc:creator>',
      '      <dc:description><rdf:Alt><rdf:li xml:lang="x-default">Annual revenue review and hiring plan</rdf:li></rdf:Alt></dc:description>',
      '      <dc:subject><rdf:Bag><rdf:li>finance</rdf:li><rdf:li>q4</rdf:li><rdf:li>board</rdf:li></rdf:Bag></dc:subject>',
      '      <xmp:CreatorTool>Microsoft Word 16.0.17231</xmp:CreatorTool>',
      '      <xmp:CreateDate>2025-11-14T09:32:18Z</xmp:CreateDate>',
      '      <xmp:ModifyDate>2025-12-03T16:47:05Z</xmp:ModifyDate>',
      '      <pdf:Producer>macOS Version 14.5 Quartz PDFContext</pdf:Producer>',
      '      <pdf:Keywords>finance, q4, board, confidential</pdf:Keywords>',
      '      <xmpMM:DocumentID>uuid:sample-doc-2025-q4-briefing</xmpMM:DocumentID>',
      '    </rdf:Description>',
      '  </rdf:RDF>',
      '</x:xmpmeta>',
      '<?xpacket end="w"?>',
    ].join('\n');

    const xmpBytes = new TextEncoder().encode(xmpXml);
    const xmpDict = doc.context.obj({
      Type: 'Metadata',
      Subtype: 'XML',
      Length: xmpBytes.byteLength,
    });
    const xmpStream = PDFRawStream.of(xmpDict, xmpBytes);
    const xmpRef = doc.context.register(xmpStream);
    doc.catalog.set(PDFName.of('Metadata'), xmpRef);

    return await doc.save();
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib and reads all Info Dictionary metadata, custom Info keys,
 * catalog XMP stream presence, and raw byte XMP scan findings.
 */
export async function readPdfMetadata(bytes: Uint8Array): Promise<PdfMetadataSnapshot> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDict, PDFDocument, PDFName } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const pageCount = doc.getPageCount();

    const rawKeywords = (() => {
      try {
        return normalizeFieldValue(doc.getKeywords());
      } catch {
        return '';
      }
    })();

    const fields: PdfMetadataFields = {
      title: safeCallString(() => doc.getTitle()),
      author: safeCallString(() => doc.getAuthor()),
      subject: safeCallString(() => doc.getSubject()),
      keywords: normalizeKeywords(rawKeywords).join(', '),
      creator: safeCallString(() => doc.getCreator()),
      producer: safeCallString(() => doc.getProducer()),
      creationDate: safeCallDate(() => doc.getCreationDate()),
      modificationDate: safeCallDate(() => doc.getModificationDate()),
    };

    const customKeys: string[] = [];
    const infoRef = doc.context.trailerInfo.Info;
    const infoObj = infoRef ? doc.context.lookup(infoRef) : undefined;
    if (infoObj instanceof PDFDict) {
      for (const [key] of infoObj.entries()) {
        const keyName = extractRawName(key);
        if (!STANDARD_INFO_KEYS.has(keyName)) {
          customKeys.push(keyName);
        }
      }
    }

    const hasCatalogXmp = doc.catalog.has(PDFName.of('Metadata'));
    const xmpScan = scanXmpBytes(bytes);

    return {
      fields,
      customKeys,
      hasCatalogXmp,
      xmpScan,
      fileSize: bytes.byteLength,
      pageCount,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib and either strips all selected metadata or updates
 * editable Info Dictionary fields, saving cleanly without injecting pdf-lib Producer/ModDate.
 */
export async function applyPdfMetadataChanges(
  bytes: Uint8Array,
  mode: MetadataMode,
  edited: PdfMetadataFields,
  stripOptions: StripOptions,
): Promise<Uint8Array> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDict, PDFDocument, PDFName, PDFRef } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });

    const infoRef = doc.context.trailerInfo.Info;
    const infoObj = infoRef ? doc.context.lookup(infoRef) : undefined;
    const infoDict = infoObj instanceof PDFDict ? infoObj : undefined;

    if (mode === 'strip') {
      if (stripOptions.removeTimestamps && stripOptions.removeCustomInfo) {
        if (infoRef instanceof PDFRef) {
          doc.context.delete(infoRef);
        }
        delete doc.context.trailerInfo.Info;
      } else if (infoDict) {
        const standardEditable: readonly string[] = [
          'Title',
          'Author',
          'Subject',
          'Keywords',
          'Creator',
          'Producer',
          'Trapped',
        ];
        for (const key of standardEditable) {
          infoDict.delete(PDFName.of(key));
        }
        if (stripOptions.removeTimestamps) {
          infoDict.delete(PDFName.of('CreationDate'));
          infoDict.delete(PDFName.of('ModDate'));
        }
        if (stripOptions.removeCustomInfo) {
          for (const [key] of Array.from(infoDict.entries())) {
            const keyName = extractRawName(key);
            if (!STANDARD_INFO_KEYS.has(keyName)) {
              infoDict.delete(key);
            }
          }
        }
        if (infoDict.entries().length === 0) {
          if (infoRef instanceof PDFRef) {
            doc.context.delete(infoRef);
          }
          delete doc.context.trailerInfo.Info;
        }
      }
    } else {
      const setOrDeleteString = (
        value: string,
        pdfKey: string,
        setter: (val: string) => void,
      ): void => {
        const trimmed = normalizeFieldValue(value);
        if (trimmed) {
          setter(trimmed);
        } else if (infoDict) {
          infoDict.delete(PDFName.of(pdfKey));
        }
      };

      setOrDeleteString(edited.title, 'Title', (val) => doc.setTitle(val));
      setOrDeleteString(edited.author, 'Author', (val) => doc.setAuthor(val));
      setOrDeleteString(edited.subject, 'Subject', (val) => doc.setSubject(val));
      setOrDeleteString(edited.creator, 'Creator', (val) => doc.setCreator(val));
      setOrDeleteString(edited.producer, 'Producer', (val) => doc.setProducer(val));

      const normalizedKw = normalizeKeywords(edited.keywords);
      if (normalizedKw.length > 0) {
        doc.setKeywords(normalizedKw);
      } else if (infoDict) {
        infoDict.delete(PDFName.of('Keywords'));
      }

      if (stripOptions.removeTimestamps && infoDict) {
        infoDict.delete(PDFName.of('CreationDate'));
        infoDict.delete(PDFName.of('ModDate'));
      }

      if (stripOptions.removeCustomInfo && infoDict) {
        for (const [key] of Array.from(infoDict.entries())) {
          const keyName = extractRawName(key);
          if (!STANDARD_INFO_KEYS.has(keyName)) {
            infoDict.delete(key);
          }
        }
      }

      const refreshedInfoRef = doc.context.trailerInfo.Info;
      const refreshedInfoObj = refreshedInfoRef ? doc.context.lookup(refreshedInfoRef) : undefined;
      if (refreshedInfoObj instanceof PDFDict && refreshedInfoObj.entries().length === 0) {
        if (refreshedInfoRef instanceof PDFRef) {
          doc.context.delete(refreshedInfoRef);
        }
        delete doc.context.trailerInfo.Info;
      }
    }

    if (stripOptions.removeXmp) {
      const metadataRef = doc.catalog.get(PDFName.of('Metadata'));
      doc.catalog.delete(PDFName.of('Metadata'));
      if (metadataRef instanceof PDFRef) {
        doc.context.delete(metadataRef);
      }
    }

    return await doc.save();
  } catch (err) {
    throw classifyPdfError(err);
  }
}
