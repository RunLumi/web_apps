import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  DEFAULT_DEMO_FILENAME,
  computeFontSizePt,
  detectNonWinAnsiChars,
  hexToRgb01,
  normalizedToPdfRect,
  type PageSize,
  type StampItem,
} from './signPlacement';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'invalidImage' | 'unsupportedChars' | 'failed';

export class PdfProcessingError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
}

export type PdfPageInspection = {
  pageCount: number;
  pages: PageSize[];
  title?: string;
  author?: string;
  hasSignatures: boolean;
};

export type RasterizedTextAsset = {
  pngBytes: Uint8Array;
  width: number;
  height: number;
};

export type SignAssets = {
  signatureBytes?: Uint8Array;
  signatureMime?: 'image/png' | 'image/jpeg';
  initialsBytes?: Uint8Array;
  initialsMime?: 'image/png' | 'image/jpeg';
  textRasterizer?: (text: string, color: string, fontSizePt: number) => Promise<RasterizedTextAsset | null>;
};

export type ApplyStampsResult = {
  bytes: Uint8Array;
  beforeBytes: number;
  afterBytes: number;
  appliedCount: number;
  skippedCount: number;
  pageCount: number;
};

function classifyPdfError(err: unknown): PdfProcessingError {
  if (err instanceof PdfProcessingError) return err;

  const text =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();

  if (text.includes('encrypt') || text.includes('password')) {
    return new PdfProcessingError('encrypted', 'PDF is encrypted or password-protected.');
  }

  if (text.includes('winansi') || text.includes('cannot encode')) {
    return new PdfProcessingError(
      'unsupportedChars',
      'Standard PDF fonts cannot encode one or more characters in a text stamp.',
    );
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

  return new PdfProcessingError('failed', 'PDF signing failed.');
}

function detectExistingSignatures(doc: unknown, PDFSignatureCtor: unknown): boolean {
  try {
    if (
      !doc ||
      typeof doc !== 'object' ||
      !('getForm' in doc) ||
      typeof doc.getForm !== 'function'
    ) {
      return false;
    }
    const form = doc.getForm();
    if (
      !form ||
      typeof form !== 'object' ||
      !('getFields' in form) ||
      typeof form.getFields !== 'function'
    ) {
      return false;
    }
    const fields = form.getFields();
    if (!Array.isArray(fields)) return false;
    return fields.some(
      (field) => typeof PDFSignatureCtor === 'function' && field instanceof PDFSignatureCtor,
    );
  } catch {
    return false;
  }
}

/**
 * Lazily loads pdf-lib and reads page count, page dimensions, basic metadata,
 * and whether existing cryptographic/AcroForm signature fields are present.
 */
export async function inspectPdfPages(bytes: Uint8Array): Promise<PdfPageInspection> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument, PDFSignature } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const pdfPages = doc.getPages();
    const pages: PageSize[] = pdfPages.map((page) => {
      const size = page.getSize();
      return {
        widthPt: size.width,
        heightPt: size.height,
      };
    });

    const title = doc.getTitle()?.trim() || undefined;
    const author = doc.getAuthor()?.trim() || undefined;
    const hasSignatures = detectExistingSignatures(doc, PDFSignature);

    return {
      pageCount: pages.length,
      pages,
      title,
      author,
      hasSignatures,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Generates a crisp, printable 1-page A4 agreement PDF locally so visitors
 * can test filling, placing signatures/initials/date/checkmark, and downloading immediately.
 * Every box coordinate matches DEMO_AGREEMENT_GUIDES in signPlacement.ts exactly.
 */
export async function generateDemoAgreementPdf(): Promise<{
  bytes: Uint8Array;
  filename: string;
  pages: PageSize[];
}> {
  try {
    const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

    const doc = await PDFDocument.create();
    doc.setTitle('Mutual Confidentiality & Service Agreement');
    doc.setAuthor('Lumi Web Apps');
    doc.setSubject('Sample 1-page agreement ready for local visual signing and stamping');
    doc.setKeywords(['lumi', 'pdf', 'sign', 'agreement', 'demo']);
    doc.setCreator('Lumi PDF Fill & Sign');

    const page = doc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT]);
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const margin = 44;
    const contentW = A4_WIDTH_PT - margin * 2;
    const innerX = margin + 18;
    const innerW = contentW - 36;

    const accent = rgb(0.06, 0.34, 0.64);
    const ink = rgb(0.09, 0.13, 0.2);
    const slate = rgb(0.38, 0.45, 0.55);
    const borderSoft = rgb(0.76, 0.82, 0.88);
    const boxBg = rgb(0.97, 0.985, 1);

    // Subtle outer dashed frame
    page.drawRectangle({
      x: margin,
      y: margin,
      width: contentW,
      height: A4_HEIGHT_PT - margin * 2,
      borderColor: borderSoft,
      borderWidth: 1.1,
      borderDashArray: [6, 4],
      borderLineCap: LineCapStyle.Butt,
    });

    // Top accent strip
    page.drawRectangle({
      x: margin,
      y: A4_HEIGHT_PT - margin - 8,
      width: contentW,
      height: 8,
      color: accent,
    });

    // Header badge
    page.drawRectangle({
      x: innerX,
      y: 758,
      width: 126,
      height: 18,
      color: accent,
    });
    page.drawText('SAMPLE AGREEMENT', {
      x: innerX + 12,
      y: 764,
      size: 8.2,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    page.drawText('Ref: LUMI-2026-SA-014', {
      x: A4_WIDTH_PT - margin - 18 - 118,
      y: 764,
      size: 8.5,
      font: fontRegular,
      color: slate,
    });

    // Title
    page.drawText('Mutual Service & NDA Agreement', {
      x: innerX,
      y: 726,
      size: 21,
      font: fontBold,
      color: ink,
    });
    page.drawText('One-page printable agreement created locally for browser-based signing.', {
      x: innerX,
      y: 709,
      size: 9.8,
      font: fontRegular,
      color: slate,
    });

    // Divider 1
    page.drawLine({
      start: { x: innerX, y: 696 },
      end: { x: innerX + innerW, y: 696 },
      thickness: 1,
      color: accent,
      opacity: 0.45,
      dashArray: [5, 3],
      lineCap: LineCapStyle.Butt,
    });

    // Summary metadata strip
    page.drawRectangle({
      x: innerX,
      y: 634,
      width: innerW,
      height: 46,
      color: boxBg,
      borderColor: borderSoft,
      borderWidth: 0.8,
    });
    page.drawText('DISCLOSING PARTY', {
      x: innerX + 12,
      y: 664,
      size: 7.5,
      font: fontBold,
      color: slate,
    });
    page.drawText('Northwind Studio LLC', {
      x: innerX + 12,
      y: 647,
      size: 10.5,
      font: fontBold,
      color: ink,
    });
    page.drawText('ENGAGEMENT SCOPE', {
      x: innerX + 206,
      y: 664,
      size: 7.5,
      font: fontBold,
      color: slate,
    });
    page.drawText('Web Product Advisory & Design', {
      x: innerX + 206,
      y: 647,
      size: 10.5,
      font: fontRegular,
      color: ink,
    });
    page.drawText('EFFECTIVE TERM', {
      x: innerX + 392,
      y: 664,
      size: 7.5,
      font: fontBold,
      color: slate,
    });
    page.drawText('12 Months', {
      x: innerX + 392,
      y: 647,
      size: 10.5,
      font: fontRegular,
      color: ink,
    });

    // Clauses
    const clauses: { heading: string; body: string }[] = [
      {
        heading: '1. Purpose & Scope',
        body: 'The parties intend to collaborate on product discovery, interface design, and technical review deliverables described in written statements of work.',
      },
      {
        heading: '2. Confidentiality Obligations',
        body: 'Each party agrees to protect non-public business, financial, and technical materials using reasonable care and to use them solely for the engagement.',
      },
      {
        heading: '3. Deliverables & Ownership',
        body: 'Upon full settlement of agreed milestones, custom design deliverables transfer to the client while pre-existing tools and libraries remain with their owners.',
      },
      {
        heading: '4. Term & Electronic Execution',
        body: 'This agreement remains active for twelve (12) months unless terminated with 14 days written notice. Counterparts and visual electronic signatures are accepted.',
      },
    ];

    let cursorY = 602;
    for (const clause of clauses) {
      page.drawText(clause.heading, {
        x: innerX,
        y: cursorY,
        size: 10.5,
        font: fontBold,
        color: ink,
      });
      cursorY -= 16;

      // Simple word wrap within innerW
      const words = clause.body.split(' ');
      let line = '';
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (fontRegular.widthOfTextAtSize(candidate, 9.5) > innerW) {
          page.drawText(line, {
            x: innerX,
            y: cursorY,
            size: 9.5,
            font: fontRegular,
            color: slate,
          });
          cursorY -= 13.5;
          line = word;
        } else {
          line = candidate;
        }
      }
      if (line) {
        page.drawText(line, {
          x: innerX,
          y: cursorY,
          size: 9.5,
          font: fontRegular,
          color: slate,
        });
        cursorY -= 13.5;
      }
      cursorY -= 14;
    }

    // Divider before signature section
    page.drawLine({
      start: { x: innerX, y: 368 },
      end: { x: innerX + innerW, y: 368 },
      thickness: 0.9,
      color: borderSoft,
      dashArray: [4, 3],
      lineCap: LineCapStyle.Butt,
    });

    page.drawText('EXECUTION & ACCEPTANCE', {
      x: innerX,
      y: 348,
      size: 9,
      font: fontBold,
      color: accent,
    });

    // Checkbox target (center 71, 318 -> x: 62, y: 309, 18x18)
    page.drawRectangle({
      x: 62,
      y: 309,
      width: 18,
      height: 18,
      color: boxBg,
      borderColor: accent,
      borderWidth: 1.1,
    });
    page.drawText('I have read and agree to the terms of this agreement.', {
      x: 90,
      y: 314,
      size: 9.8,
      font: fontRegular,
      color: ink,
    });

    // Printed Name target (x: 62, y: 232, w: 286, h: 34)
    page.drawText('PRINTED FULL NAME', {
      x: 62,
      y: 274,
      size: 8,
      font: fontBold,
      color: slate,
    });
    page.drawRectangle({
      x: 62,
      y: 232,
      width: 286,
      height: 34,
      color: boxBg,
      borderColor: borderSoft,
      borderWidth: 1,
    });

    // Date target (x: 372, y: 232, w: 161, h: 34)
    page.drawText('DATE SIGNED', {
      x: 372,
      y: 274,
      size: 8,
      font: fontBold,
      color: slate,
    });
    page.drawRectangle({
      x: 372,
      y: 232,
      width: 161,
      height: 34,
      color: boxBg,
      borderColor: borderSoft,
      borderWidth: 1,
    });

    // Signature target (x: 62, y: 130, w: 286, h: 68)
    page.drawText('SIGNATURE', {
      x: 62,
      y: 206,
      size: 8,
      font: fontBold,
      color: slate,
    });
    page.drawRectangle({
      x: 62,
      y: 130,
      width: 286,
      height: 68,
      color: boxBg,
      borderColor: accent,
      borderWidth: 1.1,
      borderDashArray: [5, 3],
      borderLineCap: LineCapStyle.Butt,
    });
    page.drawLine({
      start: { x: 76, y: 146 },
      end: { x: 334, y: 146 },
      thickness: 0.7,
      color: borderSoft,
    });

    // Initials target (x: 372, y: 130, w: 161, h: 68)
    page.drawText('INITIALS', {
      x: 372,
      y: 206,
      size: 8,
      font: fontBold,
      color: slate,
    });
    page.drawRectangle({
      x: 372,
      y: 130,
      width: 161,
      height: 68,
      color: boxBg,
      borderColor: accent,
      borderWidth: 1.1,
      borderDashArray: [5, 3],
      borderLineCap: LineCapStyle.Butt,
    });
    page.drawLine({
      start: { x: 386, y: 146 },
      end: { x: 519, y: 146 },
      thickness: 0.7,
      color: borderSoft,
    });

    // Legal honesty footer inside PDF
    page.drawRectangle({
      x: innerX,
      y: 66,
      width: innerW,
      height: 38,
      color: rgb(0.955, 0.965, 0.98),
      borderColor: borderSoft,
      borderWidth: 0.7,
    });
    page.drawText('Notice: Generated locally with Lumi Fill & Sign. Visual signatures embed graphic ink', {
      x: innerX + 12,
      y: 88,
      size: 8,
      font: fontRegular,
      color: slate,
    });
    page.drawText('without a cryptographic X.509/PKI certificate or third-party timestamp authority.', {
      x: innerX + 12,
      y: 76,
      size: 8,
      font: fontRegular,
      color: slate,
    });

    const saved = await doc.save({ useObjectStreams: true });
    return {
      bytes: new Uint8Array(saved),
      filename: DEFAULT_DEMO_FILENAME,
      pages: [{ widthPt: A4_WIDTH_PT, heightPt: A4_HEIGHT_PT }],
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Lazily loads pdf-lib, embeds signature/initials artwork, draws text, date, and checkmark
 * annotations onto their target pages using exact bottom-left PDF coordinates, and saves locally.
 */
export async function applyStampsToPdf(
  bytes: Uint8Array,
  stamps: readonly StampItem[],
  assets: SignAssets,
): Promise<ApplyStampsResult> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const pages = doc.getPages();
    const fontHelvetica = await doc.embedFont(StandardFonts.Helvetica);

    const embedAssetImage = async (
      imageBytes: Uint8Array,
      mime: 'image/png' | 'image/jpeg' | undefined,
    ) => {
      if (mime === 'image/jpeg') {
        return doc.embedJpg(imageBytes);
      }
      return doc.embedPng(imageBytes);
    };

    const embeddedSignature = assets.signatureBytes
      ? await embedAssetImage(assets.signatureBytes, assets.signatureMime).catch(() => {
          throw new PdfProcessingError('invalidImage', 'Could not embed signature image.');
        })
      : undefined;

    const embeddedInitials = assets.initialsBytes
      ? await embedAssetImage(assets.initialsBytes, assets.initialsMime).catch(() => {
          throw new PdfProcessingError('invalidImage', 'Could not embed initials image.');
        })
      : undefined;

    let appliedCount = 0;
    let skippedCount = 0;

    for (const stamp of stamps) {
      if (stamp.pageIndex < 0 || stamp.pageIndex >= pages.length) {
        skippedCount += 1;
        continue;
      }

      const page = pages[stamp.pageIndex];
      const size = page.getSize();
      const pageSize: PageSize = { widthPt: size.width, heightPt: size.height };
      const rect = normalizedToPdfRect(stamp, pageSize);
      const c = hexToRgb01(stamp.color);
      const color = rgb(c.r, c.g, c.b);

      if (stamp.kind === 'signature') {
        if (!embeddedSignature) {
          skippedCount += 1;
          continue;
        }
        page.drawImage(embeddedSignature, {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        });
        appliedCount += 1;
        continue;
      }

      if (stamp.kind === 'initials') {
        const chosen = embeddedInitials ?? embeddedSignature;
        if (!chosen) {
          skippedCount += 1;
          continue;
        }
        page.drawImage(chosen, {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        });
        appliedCount += 1;
        continue;
      }

      if (stamp.kind === 'check') {
        const padX = rect.width * 0.16;
        const padY = rect.height * 0.2;
        const stroke = Math.max(1.8, Math.min(rect.width, rect.height) * 0.14);
        const startX = rect.x + padX;
        const startY = rect.y + rect.height * 0.48;
        const midX = rect.x + rect.width * 0.42;
        const midY = rect.y + padY;
        const endX = rect.x + rect.width - padX;
        const endY = rect.y + rect.height - padY;

        page.drawLine({
          start: { x: startX, y: startY },
          end: { x: midX, y: midY },
          thickness: stroke,
          color,
          lineCap: LineCapStyle.Butt,
        });
        page.drawLine({
          start: { x: midX - stroke * 0.18, y: midY - stroke * 0.08 },
          end: { x: endX, y: endY },
          thickness: stroke,
          color,
          lineCap: LineCapStyle.Butt,
        });
        appliedCount += 1;
        continue;
      }

      // Text or Date stamp
      const value = (stamp.text ?? '').trim();
      if (!value) {
        skippedCount += 1;
        continue;
      }

      const fontSize = computeFontSizePt(stamp);

      if (detectNonWinAnsiChars(value)) {
        if (!assets.textRasterizer) {
          throw new PdfProcessingError(
            'unsupportedChars',
            'Text contains characters outside standard WinAnsi encoding.',
          );
        }
        const raster = await assets.textRasterizer(value, stamp.color, fontSize);
        if (!raster) {
          skippedCount += 1;
          continue;
        }
        const textImg = await doc.embedPng(raster.pngBytes);
        const ratio = raster.height > 0 ? raster.width / raster.height : 4;
        const drawH = Math.min(pageSize.heightPt, fontSize * 1.45);
        const drawW = Math.min(pageSize.widthPt - rect.x, drawH * ratio);
        const centerX = rect.x + rect.width / 2;
        const centerY = rect.y + rect.height / 2;
        const drawX = Math.max(0, Math.min(pageSize.widthPt - drawW, centerX - drawW / 2));
        const drawY = Math.max(0, Math.min(pageSize.heightPt - drawH, centerY - drawH / 2));
        page.drawImage(textImg, {
          x: drawX,
          y: drawY,
          width: drawW,
          height: drawH,
        });
        appliedCount += 1;
        continue;
      }

      const textWidth = fontHelvetica.widthOfTextAtSize(value, fontSize);
      const centerX = rect.x + rect.width / 2;
      const centerY = rect.y + rect.height / 2;
      const textX = Math.max(2, Math.min(pageSize.widthPt - textWidth - 2, centerX - textWidth / 2));
      const textY = Math.max(2, Math.min(pageSize.heightPt - fontSize, centerY - fontSize * 0.34));

      page.drawText(value, {
        x: textX,
        y: textY,
        size: fontSize,
        font: fontHelvetica,
        color,
      });
      appliedCount += 1;
    }

    const saved = await doc.save({ useObjectStreams: true });
    return {
      bytes: new Uint8Array(saved),
      beforeBytes: bytes.byteLength,
      afterBytes: saved.byteLength,
      appliedCount,
      skippedCount,
      pageCount: pages.length,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}
