import {
  ACCENT_PALETTES,
  buildSenderContactItems,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  getActiveBullets,
  getTemplateLayoutMetrics,
  PAPER_SPECS,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  type CoverLetterForm,
} from './coverLetter';

export interface GeneratedCoverLetterPdf {
  bytes: Uint8Array;
  pageCount: number;
}

export interface CoverLetterPdfLabels {
  pageIndicator: string;
  creatorApp: string;
  subjectPrefix: string;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/png;base64,')) return null;
  const base64 = dataUrl.slice('data:image/png;base64,'.length);
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Generates an ATS-friendly vector cover letter PDF using lazy-loaded pdf-lib.
 * Module top-level stays completely free of pdf-lib imports for fast page loads.
 */
export async function generateCoverLetterPdf(
  form: CoverLetterForm,
  labels: CoverLetterPdfLabels,
  signaturePngDataUrl?: string | null,
): Promise<GeneratedCoverLetterPdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const paper = PAPER_SPECS[form.paperSize];
  const metrics = getTemplateLayoutMetrics(form.templateId);
  const accentSpec = ACCENT_PALETTES[form.accentId];

  const pageW = paper.widthPt;
  const pageH = paper.heightPt;
  const marginX = metrics.marginX;
  const marginBottom = metrics.marginBottom;
  const contentW = pageW - marginX * 2;
  const minY = marginBottom;

  const fontSize = Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, form.fontSizePt));
  const lineH = fontSize * metrics.lineHeightFactor;

  const pdfDoc = await PDFDocument.create();
  const safeSender = sanitizeWinAnsi(form.senderName);
  const safeCompany = sanitizeWinAnsi(form.companyName);
  pdfDoc.setTitle(
    safeSender && safeCompany
      ? `${safeSender} - ${safeCompany} Cover Letter`
      : safeSender || 'Cover Letter',
  );
  if (safeSender) pdfDoc.setAuthor(safeSender);
  pdfDoc.setCreator(sanitizeWinAnsi(labels.creatorApp));

  const fontRegular = await pdfDoc.embedFont(
    metrics.useSerif ? StandardFonts.TimesRoman : StandardFonts.Helvetica,
  );
  const fontBold = await pdfDoc.embedFont(
    metrics.useSerif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold,
  );
  const fontItalic = await pdfDoc.embedFont(
    metrics.useSerif ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique,
  );

  const accent = rgb(accentSpec.rgb[0], accentSpec.rgb[1], accentSpec.rgb[2]);
  const accentTint = rgb(accentSpec.tintRgb[0], accentSpec.tintRgb[1], accentSpec.tintRgb[2]);
  const inkPrimary = rgb(0.085, 0.1, 0.125);
  const inkBody = rgb(0.145, 0.165, 0.195);
  const inkMuted = rgb(0.39, 0.42, 0.47);
  const borderLight = rgb(0.81, 0.835, 0.87);
  const white = rgb(1, 1, 1);

  const sigPngBytes =
    form.signatureMode === 'drawn' && signaturePngDataUrl
      ? dataUrlToUint8Array(signaturePngDataUrl)
      : null;
  const sigImage = sigPngBytes ? await pdfDoc.embedPng(sigPngBytes) : null;

  const wrapText = (
    raw: string,
    maxWidth: number,
    size: number,
    font = fontRegular,
  ): string[] => {
    const clean = sanitizeWinAnsiMultiline(raw);
    if (!clean) return [];
    const lines: string[] = [];

    for (const para of clean.split('\n')) {
      const trimmed = para.trim();
      if (!trimmed) {
        lines.push('');
        continue;
      }
      const words = trimmed.split(/\s+/);
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
          current = candidate;
        } else {
          if (current) lines.push(current);
          if (font.widthOfTextAtSize(word, size) > maxWidth) {
            let chunk = '';
            for (const ch of word) {
              const next = chunk + ch;
              if (font.widthOfTextAtSize(next, size) > maxWidth && chunk) {
                lines.push(chunk);
                chunk = ch;
              } else {
                chunk = next;
              }
            }
            current = chunk;
          } else {
            current = word;
          }
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  };

  const allPages: ReturnType<typeof pdfDoc.addPage>[] = [];
  let page = pdfDoc.addPage([pageW, pageH]);
  allPages.push(page);
  let y = pageH - metrics.marginTop;

  const addContinuationPage = () => {
    page = pdfDoc.addPage([pageW, pageH]);
    allPages.push(page);
    y = pageH - 44;

    if (safeSender) {
      page.drawText(safeSender.toUpperCase(), {
        x: marginX,
        y: y - 8,
        size: 7.8,
        font: fontBold,
        color: inkMuted,
      });
    }
    if (safeCompany) {
      const cw = fontRegular.widthOfTextAtSize(safeCompany, 7.8);
      page.drawText(safeCompany, {
        x: pageW - marginX - cw,
        y: y - 8,
        size: 7.8,
        font: fontRegular,
        color: inkMuted,
      });
    }
    page.drawLine({
      start: { x: marginX, y: y - 14 },
      end: { x: pageW - marginX, y: y - 14 },
      thickness: 0.5,
      color: borderLight,
      lineCap: LineCapStyle.Butt,
    });
    y -= 30;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < minY) {
      addContinuationPage();
    }
  };

  const safeHeadline = sanitizeWinAnsi(form.senderHeadline);
  const contactItems = buildSenderContactItems(form)
    .map((item) => sanitizeWinAnsi(item))
    .filter(Boolean);
  const contactLine = contactItems.join('   |   ');

  // --- TEMPLATE HEADER ---
  if (form.templateId === 'modern_sans') {
    const nameSize = 22;
    page.drawText(safeSender || ' ', {
      x: marginX,
      y: y - nameSize + 3,
      size: nameSize,
      font: fontBold,
      color: inkPrimary,
    });
    y -= nameSize + 4;

    if (safeHeadline) {
      page.drawText(safeHeadline, {
        x: marginX,
        y: y - 9,
        size: 10.5,
        font: fontRegular,
        color: accent,
      });
      y -= 16;
    }

    if (contactLine) {
      const cLines = wrapText(contactLine, contentW, 8.2, fontRegular);
      for (const ln of cLines.slice(0, 2)) {
        page.drawText(ln, {
          x: marginX,
          y: y - 7.5,
          size: 8.2,
          font: fontRegular,
          color: inkMuted,
        });
        y -= 11;
      }
    }

    y -= 5;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageW - marginX, y },
      thickness: 1.5,
      color: accent,
      lineCap: LineCapStyle.Butt,
    });
    y -= 24;
  } else if (form.templateId === 'classic_serif') {
    const nameUpper = (safeSender || ' ').toUpperCase();
    const nameSize = 20;
    const nw = fontBold.widthOfTextAtSize(nameUpper, nameSize);
    page.drawText(nameUpper, {
      x: (pageW - nw) / 2,
      y: y - nameSize + 3,
      size: nameSize,
      font: fontBold,
      color: inkPrimary,
    });
    y -= nameSize + 5;

    if (safeHeadline) {
      const hw = fontItalic.widthOfTextAtSize(safeHeadline, 10.5);
      page.drawText(safeHeadline, {
        x: (pageW - hw) / 2,
        y: y - 9,
        size: 10.5,
        font: fontItalic,
        color: accent,
      });
      y -= 15;
    }

    if (contactLine) {
      const cw = fontRegular.widthOfTextAtSize(contactLine, 8.1);
      if (cw <= contentW) {
        page.drawText(contactLine, {
          x: (pageW - cw) / 2,
          y: y - 7,
          size: 8.1,
          font: fontRegular,
          color: inkMuted,
        });
        y -= 12;
      } else {
        const cLines = wrapText(contactLine, contentW, 8.1, fontRegular);
        for (const ln of cLines.slice(0, 2)) {
          const lw = fontRegular.widthOfTextAtSize(ln, 8.1);
          page.drawText(ln, {
            x: (pageW - lw) / 2,
            y: y - 7,
            size: 8.1,
            font: fontRegular,
            color: inkMuted,
          });
          y -= 11;
        }
      }
    }

    y -= 4;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageW - marginX, y },
      thickness: 1.35,
      color: accent,
      lineCap: LineCapStyle.Butt,
    });
    page.drawLine({
      start: { x: marginX, y: y - 3.2 },
      end: { x: pageW - marginX, y: y - 3.2 },
      thickness: 0.45,
      color: accent,
      lineCap: LineCapStyle.Butt,
    });
    y -= 26;
  } else if (form.templateId === 'executive_split') {
    const bandH = 88;
    page.drawRectangle({
      x: 0,
      y: pageH - bandH,
      width: pageW,
      height: bandH,
      color: accent,
    });

    const leftMaxW = contentW * 0.58;
    const rightColX = marginX + leftMaxW + 16;
    const rightMaxW = pageW - marginX - rightColX;

    const nameSize = 21;
    const nameLines = wrapText(safeSender || ' ', leftMaxW, nameSize, fontBold);
    page.drawText(nameLines[0] ?? ' ', {
      x: marginX,
      y: pageH - 42,
      size: nameSize,
      font: fontBold,
      color: white,
    });

    if (safeHeadline) {
      const hLines = wrapText(safeHeadline, leftMaxW, 10, fontRegular);
      page.drawText(hLines[0] ?? '', {
        x: marginX,
        y: pageH - 60,
        size: 10,
        font: fontRegular,
        color: rgb(0.9, 0.93, 0.96),
      });
    }

    // Contact stack on right
    let cy = pageH - 25;
    for (const item of contactItems.slice(0, 4)) {
      const clipped = wrapText(item, rightMaxW, 8.0, fontRegular)[0] ?? '';
      const iw = fontRegular.widthOfTextAtSize(clipped, 8.0);
      page.drawText(clipped, {
        x: pageW - marginX - iw,
        y: cy,
        size: 8.0,
        font: fontRegular,
        color: rgb(0.92, 0.94, 0.97),
      });
      cy -= 12.5;
    }

    // Subtle secondary tint strip under header
    page.drawRectangle({
      x: 0,
      y: pageH - bandH - 6,
      width: pageW,
      height: 6,
      color: accentTint,
    });

    y = pageH - bandH - 30;
  } else {
    // Startup Direct Brief
    const barTop = y;
    const barH = safeHeadline ? 44 : 30;
    page.drawRectangle({
      x: marginX,
      y: barTop - barH,
      width: 4,
      height: barH,
      color: accent,
    });

    page.drawText(safeSender || ' ', {
      x: marginX + 13,
      y: barTop - 19,
      size: 20,
      font: fontBold,
      color: inkPrimary,
    });
    if (safeHeadline) {
      page.drawText(safeHeadline.toUpperCase(), {
        x: marginX + 13,
        y: barTop - 35,
        size: 8.4,
        font: fontBold,
        color: accent,
      });
    }
    y = barTop - barH - 9;

    if (contactLine) {
      page.drawText(wrapText(contactLine, contentW, 8.0, fontRegular)[0] ?? '', {
        x: marginX,
        y: y - 7,
        size: 8.0,
        font: fontRegular,
        color: inkMuted,
      });
      y -= 14;
    }

    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageW - marginX, y },
      thickness: 0.75,
      color: borderLight,
      lineCap: LineCapStyle.Butt,
    });
    y -= 20;
  }

  // --- DATE & RECIPIENT BLOCK ---
  const metaSize = Math.max(8.8, fontSize - 0.8);
  const metaLineH = metaSize * 1.32;

  const safeDate = sanitizeWinAnsi(form.letterDate);
  if (safeDate) {
    page.drawText(safeDate, {
      x: marginX,
      y: y - metaSize,
      size: metaSize,
      font: fontRegular,
      color: inkMuted,
    });
    y -= metaLineH + 6;
  }

  const recName = sanitizeWinAnsi(form.recipientName);
  const recTitle = sanitizeWinAnsi(form.recipientTitle);
  const recCompany = sanitizeWinAnsi(form.companyName);
  const recAddress = sanitizeWinAnsi(form.companyAddress);

  if (recName) {
    page.drawText(recName, {
      x: marginX,
      y: y - metaSize,
      size: metaSize,
      font: fontBold,
      color: inkPrimary,
    });
    y -= metaLineH;
  }
  if (recTitle) {
    page.drawText(recTitle, {
      x: marginX,
      y: y - metaSize,
      size: metaSize,
      font: fontRegular,
      color: inkBody,
    });
    y -= metaLineH;
  }
  if (recCompany) {
    page.drawText(recCompany, {
      x: marginX,
      y: y - metaSize,
      size: metaSize,
      font: recName ? fontRegular : fontBold,
      color: inkPrimary,
    });
    y -= metaLineH;
  }
  if (recAddress) {
    const addrLines = wrapText(recAddress, contentW * 0.75, metaSize, fontRegular);
    for (const ln of addrLines) {
      page.drawText(ln, {
        x: marginX,
        y: y - metaSize,
        size: metaSize,
        font: fontRegular,
        color: inkMuted,
      });
      y -= metaLineH;
    }
  }
  y -= 14;

  // --- OPTIONAL SUBJECT LINE ---
  if (form.showSubjectLine && form.subjectLine.trim()) {
    const prefix = sanitizeWinAnsi(labels.subjectPrefix);
    const subjectFull = prefix
      ? `${prefix} ${sanitizeWinAnsi(form.subjectLine)}`
      : sanitizeWinAnsi(form.subjectLine);
    const sLines = wrapText(
      subjectFull,
      form.templateId === 'startup_brief' ? contentW - 14 : contentW,
      fontSize - 0.2,
      fontBold,
    );

    if (form.templateId === 'startup_brief') {
      const boxH = sLines.length * lineH + 8;
      ensureSpace(boxH + 8);
      page.drawRectangle({
        x: marginX,
        y: y - boxH + 4,
        width: contentW,
        height: boxH,
        color: accentTint,
      });
      page.drawRectangle({
        x: marginX,
        y: y - boxH + 4,
        width: 2.5,
        height: boxH,
        color: accent,
      });
      let sy = y - fontSize + 1;
      for (const ln of sLines) {
        page.drawText(ln, {
          x: marginX + 10,
          y: sy,
          size: fontSize - 0.2,
          font: fontBold,
          color: inkPrimary,
        });
        sy -= lineH;
      }
      y -= boxH + 10;
    } else {
      for (const ln of sLines) {
        ensureSpace(lineH);
        page.drawText(ln, {
          x: marginX,
          y: y - fontSize,
          size: fontSize - 0.2,
          font: fontBold,
          color: accent,
        });
        y -= lineH;
      }
      y -= 8;
    }
  }

  // --- SALUTATION ---
  const safeSalutation = sanitizeWinAnsi(form.salutation);
  if (safeSalutation) {
    ensureSpace(lineH + metrics.paragraphGap);
    page.drawText(safeSalutation, {
      x: marginX,
      y: y - fontSize,
      size: fontSize,
      font: fontBold,
      color: inkPrimary,
    });
    y -= lineH + metrics.paragraphGap;
  }

  // --- BODY PARAGRAPH HELPER ---
  const drawBodyParagraph = (rawText: string) => {
    const lines = wrapText(rawText, contentW, fontSize, fontRegular);
    if (lines.length === 0) return;
    for (const line of lines) {
      ensureSpace(lineH + 2);
      if (line) {
        page.drawText(line, {
          x: marginX,
          y: y - fontSize,
          size: fontSize,
          font: fontRegular,
          color: inkBody,
        });
      }
      y -= lineH;
    }
    y -= metrics.paragraphGap;
  };

  if (form.openingParagraph.trim()) {
    drawBodyParagraph(form.openingParagraph);
  }
  if (form.middleParagraph.trim()) {
    drawBodyParagraph(form.middleParagraph);
  }

  // --- OPTIONAL HIGHLIGHT BULLETS ---
  const activeBullets = getActiveBullets(form);
  if (activeBullets.length > 0) {
    const bulletIndent = 16;
    for (const bullet of activeBullets) {
      const bLines = wrapText(bullet, contentW - bulletIndent, fontSize, fontRegular);
      if (bLines.length === 0) continue;
      ensureSpace(lineH * Math.min(2, bLines.length));
      bLines.forEach((line, idx) => {
        ensureSpace(lineH + 2);
        if (idx === 0) {
          if (form.templateId === 'startup_brief') {
            page.drawRectangle({
              x: marginX + 4,
              y: y - fontSize + 2.2,
              width: 4,
              height: 4,
              color: accent,
            });
          } else {
            page.drawCircle({
              x: marginX + 6,
              y: y - fontSize + 3.4,
              size: 1.9,
              color: accent,
            });
          }
        }
        page.drawText(line, {
          x: marginX + bulletIndent,
          y: y - fontSize,
          size: fontSize,
          font: fontRegular,
          color: inkBody,
        });
        y -= lineH;
      });
      y -= metrics.bulletGap;
    }
    y -= metrics.paragraphGap - metrics.bulletGap + 2;
  }

  if (form.closingParagraph.trim()) {
    drawBodyParagraph(form.closingParagraph);
  }

  // --- SIGN-OFF & OPTIONAL SIGNATURE ---
  const signOffNeeded = sigImage ? 82 : 52;
  ensureSpace(signOffNeeded);
  y -= 6;

  const safeSignOff = sanitizeWinAnsi(form.signOff);
  if (safeSignOff) {
    page.drawText(safeSignOff, {
      x: marginX,
      y: y - fontSize,
      size: fontSize,
      font: fontRegular,
      color: inkBody,
    });
    y -= lineH;
  }

  if (sigImage) {
    const dims = sigImage.scaleToFit(150, 34);
    page.drawImage(sigImage, {
      x: marginX,
      y: y - dims.height - 4,
      width: dims.width,
      height: dims.height,
    });
    y -= dims.height + 10;
  } else {
    y -= 18;
  }

  if (safeSender) {
    page.drawText(safeSender, {
      x: marginX,
      y: y - fontSize,
      size: fontSize,
      font: fontBold,
      color: inkPrimary,
    });
  }

  // --- FOOTER ONLY IF MULTI-PAGE ---
  const totalPages = allPages.length;
  if (totalPages > 1) {
    allPages.forEach((p, idx) => {
      const pageTxt = sanitizeWinAnsi(
        labels.pageIndicator
          .replace('{page}', String(idx + 1))
          .replace('{total}', String(totalPages)),
      );
      const pw = fontRegular.widthOfTextAtSize(pageTxt, 7.8);
      p.drawText(pageTxt, {
        x: pageW - marginX - pw,
        y: 24,
        size: 7.8,
        font: fontRegular,
        color: inkMuted,
      });
    });
  }

  const bytes = await pdfDoc.save();
  return { bytes, pageCount: totalPages };
}
