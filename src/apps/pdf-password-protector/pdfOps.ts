import {
  encryptPdfBytes,
  verifyPdfPassword,
  type EncryptPdfResult,
  type PdfPermissions,
  type VerifyPasswordResult,
} from './encryptPdf';

export const SAMPLE_PDF_FILENAME = 'confidential-services-agreement-sample.pdf';

export type PdfOpsErrorCode = 'already_encrypted' | 'corrupt' | 'failed';

export class PdfOpsError extends Error {
  readonly code: PdfOpsErrorCode;

  constructor(code: PdfOpsErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfOpsError';
    this.code = code;
  }
}

export interface PdfBasicInfo {
  pageCount: number;
  fileSize: number;
  title: string;
}

export interface EncryptAndVerifyResult {
  encrypted: EncryptPdfResult;
  userCheck: VerifyPasswordResult;
  ownerCheck: VerifyPasswordResult | null;
  wrongCheck: VerifyPasswordResult;
  selfVerified: boolean;
}

function classifyError(err: unknown): PdfOpsError {
  if (err instanceof PdfOpsError) return err;
  const text =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();
  if (text.includes('encrypt') || text.includes('password')) {
    return new PdfOpsError('already_encrypted', 'PDF is already password-protected or encrypted.');
  }
  if (
    text.includes('invalid') ||
    text.includes('header') ||
    text.includes('parse') ||
    text.includes('corrupt') ||
    text.includes('xref') ||
    text.includes('no pdf')
  ) {
    return new PdfOpsError('corrupt', 'PDF file appears invalid or corrupted.');
  }
  return new PdfOpsError('failed', 'Failed to process PDF.');
}

function randomBytes16(): Uint8Array {
  const out = new Uint8Array(16);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(out);
    return out;
  }
  for (let i = 0; i < 16; i++) {
    out[i] = Math.floor(Math.random() * 256);
  }
  return out;
}

export async function inspectPdfBytes(bytes: Uint8Array): Promise<PdfBasicInfo> {
  try {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(new Uint8Array(bytes));
    return {
      pageCount: doc.getPageCount(),
      fileSize: bytes.byteLength,
      title: doc.getTitle() ?? '',
    };
  } catch (err) {
    throw classifyError(err);
  }
}

/**
 * Re-saves any valid PDF with `{ useObjectStreams: false }` so it has a classic xref table
 * and individual uncompressed indirect objects, encrypts it with ISO 32000-1 V=2 R=3 RC4-128,
 * and immediately runs a mathematical self-verification check against user, owner, and wrong passwords.
 */
export async function encryptPdfDocument(
  sourceBytes: Uint8Array,
  userPassword: string,
  ownerPassword: string,
  permissions: PdfPermissions,
): Promise<EncryptAndVerifyResult> {
  try {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(new Uint8Array(sourceBytes));
    const classicBytes = await doc.save({ useObjectStreams: false });

    const fileId = randomBytes16();
    const uPadding = randomBytes16();
    const trimmedOwner = ownerPassword.length > 0 ? ownerPassword : undefined;

    const encrypted = encryptPdfBytes(classicBytes, {
      userPassword,
      ownerPassword: trimmedOwner,
      permissions,
      fileId,
      uPadding,
    });

    const userCheck = verifyPdfPassword(encrypted.bytes, userPassword);
    const ownerCheck =
      trimmedOwner && trimmedOwner !== userPassword
        ? verifyPdfPassword(encrypted.bytes, trimmedOwner)
        : null;
    const wrongCandidate = `__lumi_wrong_check_${userPassword.length}__${userPassword === 'WRONG' ? 'X' : 'Y'}`;
    const wrongCheck = verifyPdfPassword(encrypted.bytes, wrongCandidate);

    const selfVerified =
      userCheck.valid &&
      userCheck.role === 'user' &&
      (!ownerCheck || (ownerCheck.valid && ownerCheck.role === 'owner')) &&
      !wrongCheck.valid;

    return {
      encrypted,
      userCheck,
      ownerCheck,
      wrongCheck,
      selfVerified,
    };
  } catch (err) {
    throw classifyError(err);
  }
}

/**
 * Generates a clean 2-page Confidential Services Agreement & Invoice PDF locally
 * with lazy pdf-lib so users can immediately test encryption and password verification.
 */
export async function generateSamplePdfBytes(): Promise<Uint8Array> {
  try {
    const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    doc.setTitle('Confidential Services Agreement - Sample');
    doc.setAuthor('Northwind Advisory Studio');
    doc.setSubject('Master Services Agreement and Milestone Invoice');
    doc.setKeywords(['confidential', 'contract', 'invoice', 'sample']);

    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const navy = rgb(0.09, 0.16, 0.28);
    const slate = rgb(0.35, 0.41, 0.5);
    const border = rgb(0.82, 0.86, 0.91);
    const surface = rgb(0.96, 0.97, 0.99);
    const accent = rgb(0.14, 0.39, 0.92);

    // PAGE 1: Confidential Services Agreement
    const page1 = doc.addPage([612, 792]);
    const margin = 52;
    const contentW = 612 - margin * 2;

    page1.drawRectangle({ x: 0, y: 706, width: 612, height: 86, color: navy });
    page1.drawText('CONFIDENTIAL SERVICES AGREEMENT', {
      x: margin,
      y: 748,
      size: 19,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page1.drawText('Document Ref: MSA-2026-0418  |  Classification: Restricted Client Copy', {
      x: margin,
      y: 724,
      size: 10,
      font: fontRegular,
      color: rgb(0.79, 0.85, 0.94),
    });

    page1.drawRectangle({
      x: margin,
      y: 622,
      width: contentW,
      height: 62,
      color: surface,
      borderColor: border,
      borderWidth: 1,
    });
    page1.drawText('Effective Date:', { x: margin + 14, y: 660, size: 9, font: fontBold, color: slate });
    page1.drawText('December 1, 2026', { x: margin + 14, y: 642, size: 11, font: fontRegular, color: navy });

    page1.drawText('Provider:', { x: margin + 175, y: 660, size: 9, font: fontBold, color: slate });
    page1.drawText('Northwind Advisory LLC', { x: margin + 175, y: 642, size: 11, font: fontRegular, color: navy });

    page1.drawText('Client:', { x: margin + 350, y: 660, size: 9, font: fontBold, color: slate });
    page1.drawText('Meridian Logistics Corp.', { x: margin + 350, y: 642, size: 11, font: fontRegular, color: navy });

    const clauses: { heading: string; body: string }[] = [
      {
        heading: '1. Scope of Work',
        body: 'Provider agrees to deliver security architecture review, database migration planning, and executive readiness documentation across three bi-weekly milestones outlined in Schedule A.',
      },
      {
        heading: '2. Confidentiality & Access Controls',
        body: 'Both parties shall protect non-public technical diagrams, pricing schedules, and customer records using strong access controls. Unencrypted copies must not be shared on public channels.',
      },
      {
        heading: '3. Compensation & Payment Terms',
        body: 'Total fixed fee for Phase I is USD 14,800.00, payable within fifteen (15) calendar days of milestone acceptance. Late balances accrue interest at 1.0% per month where permitted by law.',
      },
      {
        heading: '4. Intellectual Property',
        body: 'Upon receipt of full payment, deliverables prepared specifically for Client become the exclusive property of Client, excluding Provider pre-existing templates and internal diagnostic scripts.',
      },
      {
        heading: '5. Term & Termination',
        body: 'Either party may terminate this Agreement with fourteen (14) days written notice. Completed milestones and approved expenses delivered prior to termination remain payable.',
      },
    ];

    let y = 586;
    for (const clause of clauses) {
      page1.drawText(clause.heading, { x: margin, y, size: 12, font: fontBold, color: navy });
      y -= 17;
      const lines = wrapText(clause.body, 82);
      for (const line of lines) {
        page1.drawText(line, { x: margin, y, size: 10, font: fontRegular, color: slate });
        y -= 14;
      }
      y -= 12;
    }

    page1.drawLine({
      start: { x: margin, y: 170 },
      end: { x: margin + contentW, y: 170 },
      thickness: 1,
      color: border,
      lineCap: LineCapStyle.Butt,
      dashArray: [4, 4],
    });

    page1.drawText('Authorized Signature (Provider)', { x: margin, y: 146, size: 9, font: fontBold, color: slate });
    page1.drawLine({
      start: { x: margin, y: 104 },
      end: { x: margin + 210, y: 104 },
      thickness: 1,
      color: navy,
      lineCap: LineCapStyle.Butt,
    });
    page1.drawText('Date: _____________________', { x: margin, y: 86, size: 9, font: fontRegular, color: slate });

    page1.drawText('Authorized Signature (Client)', { x: margin + 280, y: 146, size: 9, font: fontBold, color: slate });
    page1.drawLine({
      start: { x: margin + 280, y: 104 },
      end: { x: margin + 490, y: 104 },
      thickness: 1,
      color: navy,
      lineCap: LineCapStyle.Butt,
    });
    page1.drawText('Date: _____________________', { x: margin + 280, y: 86, size: 9, font: fontRegular, color: slate });

    page1.drawText('Page 1 of 2  |  Sample PDF generated locally in your browser', {
      x: margin,
      y: 34,
      size: 8.5,
      font: fontRegular,
      color: slate,
    });

    // PAGE 2: Milestone Invoice Summary
    const page2 = doc.addPage([612, 792]);
    page2.drawRectangle({ x: 0, y: 722, width: 612, height: 70, color: accent });
    page2.drawText('SCHEDULE A  -  MILESTONE INVOICE SUMMARY', {
      x: margin,
      y: 750,
      size: 16,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    page2.drawText('Invoice #: INV-2026-0418-01', { x: margin, y: 682, size: 11, font: fontBold, color: navy });
    page2.drawText('Due Date: December 16, 2026', { x: margin + 320, y: 682, size: 11, font: fontRegular, color: slate });

    // Table header
    let ty = 640;
    page2.drawRectangle({ x: margin, y: ty - 6, width: contentW, height: 26, color: surface, borderColor: border, borderWidth: 1 });
    page2.drawText('Milestone Description', { x: margin + 12, y: ty + 3, size: 10, font: fontBold, color: navy });
    page2.drawText('Hours', { x: margin + 320, y: ty + 3, size: 10, font: fontBold, color: navy });
    page2.drawText('Rate', { x: margin + 375, y: ty + 3, size: 10, font: fontBold, color: navy });
    page2.drawText('Amount (USD)', { x: margin + 430, y: ty + 3, size: 10, font: fontBold, color: navy });

    const rows: [string, string, string, string][] = [
      ['1. Security Threat Model & Architecture Audit', '24', '$185.00', '$4,440.00'],
      ['2. Encrypted Storage & Key Rotation Plan', '32', '$185.00', '$5,920.00'],
      ['3. Executive Briefing & Compliance Checklist', '24', '$185.00', '$4,440.00'],
    ];

    ty -= 32;
    for (const [desc, hours, rate, amount] of rows) {
      page2.drawText(desc, { x: margin + 12, y: ty, size: 10, font: fontRegular, color: navy });
      page2.drawText(hours, { x: margin + 324, y: ty, size: 10, font: fontRegular, color: slate });
      page2.drawText(rate, { x: margin + 372, y: ty, size: 10, font: fontRegular, color: slate });
      page2.drawText(amount, { x: margin + 436, y: ty, size: 10, font: fontBold, color: navy });
      page2.drawLine({
        start: { x: margin, y: ty - 12 },
        end: { x: margin + contentW, y: ty - 12 },
        thickness: 0.7,
        color: border,
        lineCap: LineCapStyle.Butt,
      });
      ty -= 34;
    }

    page2.drawRectangle({
      x: margin + 290,
      y: ty - 28,
      width: contentW - 290,
      height: 36,
      color: surface,
      borderColor: accent,
      borderWidth: 1.2,
    });
    page2.drawText('TOTAL DUE:', { x: margin + 306, y: ty - 14, size: 11, font: fontBold, color: navy });
    page2.drawText('$14,800.00', { x: margin + 426, y: ty - 14, size: 12, font: fontBold, color: accent });

    page2.drawRectangle({
      x: margin,
      y: 360,
      width: contentW,
      height: 76,
      color: surface,
      borderColor: border,
      borderWidth: 1,
      borderDashArray: [4, 3],
    });
    page2.drawText('Remittance Note (Sensitive Demo Data)', { x: margin + 14, y: 414, size: 10, font: fontBold, color: navy });
    page2.drawText('Account Name: Northwind Advisory LLC  |  Routing: 000000000  |  Acct: DEMO-00418-882', {
      x: margin + 14,
      y: 394,
      size: 9.5,
      font: fontRegular,
      color: slate,
    });
    page2.drawText('Encrypt this sample PDF with a password, then check the /Encrypt dictionary & verifier.', {
      x: margin + 14,
      y: 374,
      size: 9.5,
      font: fontRegular,
      color: slate,
    });

    page2.drawText('Page 2 of 2  |  Sample PDF generated locally in your browser', {
      x: margin,
      y: 34,
      size: 8.5,
      font: fontRegular,
      color: slate,
    });

    return await doc.save({ useObjectStreams: false });
  } catch (err) {
    throw classifyError(err);
  }
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}
