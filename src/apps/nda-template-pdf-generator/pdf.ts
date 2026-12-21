import {
  PAPER_SPECS,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  type NdaDocument,
  type NdaDocumentLabels,
  type NdaForm,
  type PrintPreset,
} from './nda';

export interface GeneratedNdaPdf {
  bytes: Uint8Array;
  pageCount: number;
}

export interface NdaPdfSignatures {
  partyAPngDataUrl?: string | null;
  partyBPngDataUrl?: string | null;
}

export interface NdaPdfExtraLabels {
  pageIndicator: string;
  recitalsHeading: string;
  signatureLineLabel: string;
  printNameLabel: string;
  titleLabel: string;
  dateSignedLabel: string;
  creatorApp: string;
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

interface PresetTheme {
  centeredTitle: boolean;
  doubleRule: boolean;
  shadedHeaders: boolean;
  accentBarLeft: boolean;
  bodySize: number;
  lineHeight: number;
  headingSize: number;
  titleSize: number;
  marginX: number;
  marginTop: number;
}

function getPresetTheme(preset: PrintPreset): PresetTheme {
  switch (preset) {
    case 'classic_serif':
      return {
        centeredTitle: true,
        doubleRule: true,
        shadedHeaders: false,
        accentBarLeft: false,
        bodySize: 9.2,
        lineHeight: 13.0,
        headingSize: 9.5,
        titleSize: 16,
        marginX: 52,
        marginTop: 50,
      };
    case 'modern_sans':
      return {
        centeredTitle: false,
        doubleRule: false,
        shadedHeaders: true,
        accentBarLeft: true,
        bodySize: 8.8,
        lineHeight: 12.6,
        headingSize: 8.6,
        titleSize: 16.5,
        marginX: 46,
        marginTop: 44,
      };
    case 'minimal_brief':
      return {
        centeredTitle: false,
        doubleRule: false,
        shadedHeaders: false,
        accentBarLeft: false,
        bodySize: 8.6,
        lineHeight: 12.4,
        headingSize: 8.4,
        titleSize: 15,
        marginX: 50,
        marginTop: 48,
      };
  }
}

/**
 * Generates a crisp multi-page vector NDA PDF using lazy-loaded pdf-lib.
 * Never imports pdf-lib at module top level so initial page load stays lean.
 */
export async function generateNdaPdf(
  form: NdaForm,
  docModel: NdaDocument,
  docLabels: NdaDocumentLabels,
  extraLabels: NdaPdfExtraLabels,
  signatures: NdaPdfSignatures = {},
): Promise<GeneratedNdaPdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const paper = PAPER_SPECS[form.paperSize];
  const theme = getPresetTheme(form.printPreset);
  const pageW = paper.widthPt;
  const pageH = paper.heightPt;
  const marginX = theme.marginX;
  const marginTop = theme.marginTop;
  const marginBottom = 46;
  const footerReserve = 24;
  const contentW = pageW - marginX * 2;
  const minY = marginBottom + footerReserve;

  const pdfDoc = await PDFDocument.create();
  const titleSafe = sanitizeWinAnsi(docModel.title);
  const refSafe = sanitizeWinAnsi(form.documentRef.trim());
  pdfDoc.setTitle(refSafe ? `${titleSafe} - ${refSafe}` : titleSafe);
  pdfDoc.setSubject(sanitizeWinAnsi(docModel.subtitle));
  pdfDoc.setCreator(sanitizeWinAnsi(extraLabels.creatorApp));

  const useSerif = form.printPreset === 'classic_serif';
  const fontRegular = await pdfDoc.embedFont(
    useSerif ? StandardFonts.TimesRoman : StandardFonts.Helvetica,
  );
  const fontBold = await pdfDoc.embedFont(
    useSerif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold,
  );
  const fontItalic = await pdfDoc.embedFont(
    useSerif ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique,
  );

  // Palette per preset
  const palette =
    form.printPreset === 'classic_serif'
      ? {
          inkPrimary: rgb(0.09, 0.11, 0.15),
          inkBody: rgb(0.14, 0.16, 0.2),
          inkMuted: rgb(0.38, 0.4, 0.44),
          accent: rgb(0.14, 0.22, 0.36),
          border: rgb(0.68, 0.7, 0.74),
          borderStrong: rgb(0.22, 0.26, 0.32),
          tint: rgb(0.95, 0.95, 0.96),
        }
      : form.printPreset === 'modern_sans'
        ? {
            inkPrimary: rgb(0.08, 0.13, 0.2),
            inkBody: rgb(0.15, 0.2, 0.27),
            inkMuted: rgb(0.38, 0.45, 0.54),
            accent: rgb(0.1, 0.32, 0.54),
            border: rgb(0.78, 0.82, 0.88),
            borderStrong: rgb(0.2, 0.3, 0.42),
            tint: rgb(0.93, 0.96, 0.99),
          }
        : {
            inkPrimary: rgb(0.08, 0.08, 0.09),
            inkBody: rgb(0.16, 0.16, 0.18),
            inkMuted: rgb(0.42, 0.42, 0.45),
            accent: rgb(0.14, 0.14, 0.16),
            border: rgb(0.8, 0.8, 0.82),
            borderStrong: rgb(0.2, 0.2, 0.22),
            tint: rgb(0.96, 0.96, 0.97),
          };

  const partyAPngBytes =
    form.signatureMode === 'drawn' && signatures.partyAPngDataUrl
      ? dataUrlToUint8Array(signatures.partyAPngDataUrl)
      : null;
  const partyBPngBytes =
    form.signatureMode === 'drawn' && signatures.partyBPngDataUrl
      ? dataUrlToUint8Array(signatures.partyBPngDataUrl)
      : null;

  const partyASigImg = partyAPngBytes ? await pdfDoc.embedPng(partyAPngBytes) : null;
  const partyBSigImg = partyBPngBytes ? await pdfDoc.embedPng(partyBPngBytes) : null;

  const wrapText = (
    raw: string,
    maxWidth: number,
    fontSize: number,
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
        if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
          current = candidate;
        } else {
          if (current) lines.push(current);
          if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
            let chunk = '';
            for (const ch of word) {
              const next = chunk + ch;
              if (font.widthOfTextAtSize(next, fontSize) > maxWidth && chunk) {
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
  let y = pageH - marginTop;

  const addContinuationPage = () => {
    page = pdfDoc.addPage([pageW, pageH]);
    allPages.push(page);
    y = pageH - marginTop;

    const headerLeft = titleSafe.toUpperCase();
    const headerRight = refSafe || sanitizeWinAnsi(form.effectiveDate.trim());
    page.drawText(headerLeft, {
      x: marginX,
      y: y - 8,
      size: 7.4,
      font: fontBold,
      color: palette.inkMuted,
    });
    if (headerRight) {
      const rw = fontRegular.widthOfTextAtSize(headerRight, 7.4);
      page.drawText(headerRight, {
        x: pageW - marginX - rw,
        y: y - 8,
        size: 7.4,
        font: fontRegular,
        color: palette.inkMuted,
      });
    }
    page.drawLine({
      start: { x: marginX, y: y - 13 },
      end: { x: pageW - marginX, y: y - 13 },
      thickness: 0.5,
      color: palette.border,
      lineCap: LineCapStyle.Projecting,
    });
    y -= 26;
  };

  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < minY) {
      addContinuationPage();
    }
  };

  const drawParagraph = (text: string, opts?: { size?: number; lineH?: number; font?: typeof fontRegular; color?: typeof palette.inkBody; indent?: number; spaceAfter?: number }) => {
    const size = opts?.size ?? theme.bodySize;
    const lineH = opts?.lineH ?? theme.lineHeight;
    const font = opts?.font ?? fontRegular;
    const color = opts?.color ?? palette.inkBody;
    const indent = opts?.indent ?? 0;
    const spaceAfter = opts?.spaceAfter ?? 6;
    const lines = wrapText(text, contentW - indent, size, font);

    for (const line of lines) {
      ensureSpace(lineH + 2);
      if (line) {
        page.drawText(line, {
          x: marginX + indent,
          y: y - size,
          size,
          font,
          color,
        });
      }
      y -= lineH;
    }
    y -= spaceAfter;
  };

  const drawSectionHeading = (text: string, minFollowingHeight = 28) => {
    ensureSpace(22 + minFollowingHeight);
    const label = sanitizeWinAnsi(text);

    if (theme.shadedHeaders) {
      const barH = 16;
      page.drawRectangle({
        x: marginX,
        y: y - barH,
        width: contentW,
        height: barH,
        color: palette.tint,
      });
      page.drawLine({
        start: { x: marginX, y: y - barH },
        end: { x: pageW - marginX, y: y - barH },
        thickness: 0.85,
        color: palette.accent,
        lineCap: LineCapStyle.Projecting,
      });
      page.drawText(label.toUpperCase(), {
        x: marginX + 6,
        y: y - 11.5,
        size: theme.headingSize,
        font: fontBold,
        color: palette.accent,
      });
      y -= barH + 8;
    } else if (form.printPreset === 'minimal_brief') {
      page.drawText(label.toUpperCase(), {
        x: marginX,
        y: y - theme.headingSize,
        size: theme.headingSize,
        font: fontBold,
        color: palette.inkPrimary,
      });
      y -= theme.headingSize + 4;
      page.drawLine({
        start: { x: marginX, y },
        end: { x: pageW - marginX, y },
        thickness: 0.5,
        color: palette.border,
        lineCap: LineCapStyle.Projecting,
      });
      y -= 8;
    } else {
      // Classic serif
      page.drawText(label, {
        x: marginX,
        y: y - theme.headingSize,
        size: theme.headingSize,
        font: fontBold,
        color: palette.accent,
      });
      y -= theme.headingSize + 5;
    }
  };

  // --- MASTHEAD ---
  const subtitleSafe = sanitizeWinAnsi(docModel.subtitle);
  const metaSafe = sanitizeWinAnsi(docModel.metaLine);

  if (theme.accentBarLeft) {
    page.drawRectangle({
      x: marginX,
      y: y - 48,
      width: 4,
      height: 48,
      color: palette.accent,
    });
    page.drawText(titleSafe.toUpperCase(), {
      x: marginX + 12,
      y: y - 17,
      size: theme.titleSize,
      font: fontBold,
      color: palette.inkPrimary,
    });
    page.drawText(subtitleSafe, {
      x: marginX + 12,
      y: y - 31,
      size: 9.0,
      font: fontBold,
      color: palette.accent,
    });
    page.drawText(metaSafe, {
      x: marginX + 12,
      y: y - 44,
      size: 7.7,
      font: fontRegular,
      color: palette.inkMuted,
    });
    y -= 60;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageW - marginX, y },
      thickness: 1.0,
      color: palette.border,
      lineCap: LineCapStyle.Projecting,
    });
    y -= 16;
  } else if (theme.centeredTitle) {
    const titleUpper = titleSafe.toUpperCase();
    const tw = fontBold.widthOfTextAtSize(titleUpper, theme.titleSize);
    page.drawText(titleUpper, {
      x: (pageW - tw) / 2,
      y: y - theme.titleSize,
      size: theme.titleSize,
      font: fontBold,
      color: palette.inkPrimary,
    });
    y -= theme.titleSize + 8;

    const sw = fontItalic.widthOfTextAtSize(subtitleSafe, 9.6);
    page.drawText(subtitleSafe, {
      x: (pageW - sw) / 2,
      y: y - 8,
      size: 9.6,
      font: fontItalic,
      color: palette.accent,
    });
    y -= 19;

    const mw = fontRegular.widthOfTextAtSize(metaSafe, 8.0);
    page.drawText(metaSafe, {
      x: (pageW - mw) / 2,
      y: y - 7,
      size: 8.0,
      font: fontRegular,
      color: palette.inkMuted,
    });
    y -= 15;

    if (theme.doubleRule) {
      page.drawLine({
        start: { x: marginX, y },
        end: { x: pageW - marginX, y },
        thickness: 1.2,
        color: palette.accent,
        lineCap: LineCapStyle.Projecting,
      });
      page.drawLine({
        start: { x: marginX, y: y - 3 },
        end: { x: pageW - marginX, y: y - 3 },
        thickness: 0.45,
        color: palette.accent,
        lineCap: LineCapStyle.Projecting,
      });
      y -= 18;
    }
  } else {
    // Minimal startup brief
    page.drawText(titleSafe, {
      x: marginX,
      y: y - theme.titleSize,
      size: theme.titleSize,
      font: fontBold,
      color: palette.inkPrimary,
    });
    y -= theme.titleSize + 6;
    page.drawText(subtitleSafe, {
      x: marginX,
      y: y - 8,
      size: 8.6,
      font: fontRegular,
      color: palette.inkMuted,
    });
    y -= 16;
    page.drawText(metaSafe, {
      x: marginX,
      y: y - 7.5,
      size: 7.7,
      font: fontRegular,
      color: palette.inkMuted,
    });
    y -= 15;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageW - marginX, y },
      thickness: 1.0,
      color: palette.inkPrimary,
      lineCap: LineCapStyle.Projecting,
    });
    y -= 16;
  }

  // --- PREAMBLE ---
  drawParagraph(docModel.preamble, { spaceAfter: 8 });

  // --- RECITALS / PURPOSE ---
  drawSectionHeading(extraLabels.recitalsHeading, 24);
  drawParagraph(docModel.purposeParagraph, { spaceAfter: 10 });

  // --- NUMBERED CLAUSE SECTIONS ---
  for (const sec of docModel.sections) {
    const firstPara = sec.paragraphs[0] ?? '';
    const estLines = wrapText(firstPara, contentW, theme.bodySize).length;
    const minFollow = Math.min(48, Math.max(20, estLines * theme.lineHeight));
    drawSectionHeading(`${sec.number}. ${sec.heading}`, minFollow);

    for (const para of sec.paragraphs) {
      drawParagraph(para, { spaceAfter: sec.bullets.length > 0 ? 4 : 8 });
    }

    if (sec.bullets.length > 0) {
      const letters = 'abcdefghij';
      sec.bullets.forEach((bullet, idx) => {
        const prefix = `(${letters[idx] ?? String(idx + 1)})`;
        const bLines = wrapText(bullet, contentW - 24, theme.bodySize, fontRegular);
        ensureSpace(bLines.length > 0 ? theme.lineHeight * 1.4 : 10);
        bLines.forEach((line, lIdx) => {
          ensureSpace(theme.lineHeight + 2);
          if (lIdx === 0) {
            page.drawText(prefix, {
              x: marginX + 6,
              y: y - theme.bodySize,
              size: theme.bodySize - 0.3,
              font: fontBold,
              color: palette.accent,
            });
          }
          page.drawText(line, {
            x: marginX + 24,
            y: y - theme.bodySize,
            size: theme.bodySize,
            font: fontRegular,
            color: palette.inkBody,
          });
          y -= theme.lineHeight;
        });
        y -= 3;
      });
      y -= 5;
    }
  }

  // --- EXECUTION & SIGNATURE BLOCK ---
  const sigBlockNeeded = 152;
  ensureSpace(sigBlockNeeded);
  y -= 4;
  drawSectionHeading(docModel.signaturesHeading, 110);
  drawParagraph(docModel.signaturesIntro, { size: theme.bodySize - 0.3, spaceAfter: 12 });

  const colGap = 24;
  const colW = (contentW - colGap) / 2;
  const startSigY = y;

  const drawPartySignature = (
    x: number,
    roleHeading: string,
    partyName: string,
    entityLabel: string,
    signatoryName: string,
    signatoryTitle: string,
    sigImg: typeof partyASigImg,
  ) => {
    let py = startSigY;
    page.drawText(sanitizeWinAnsi(roleHeading).toUpperCase(), {
      x,
      y: py - 7.5,
      size: 7.5,
      font: fontBold,
      color: palette.accent,
    });
    py -= 18;

    const orgLine = sanitizeWinAnsi(
      `${partyName.trim() || docLabels.notProvided} (${entityLabel})`,
    );
    const orgWrapped = wrapText(orgLine, colW, 8.6, fontBold);
    for (const ln of orgWrapped.slice(0, 2)) {
      page.drawText(ln, {
        x,
        y: py - 8.5,
        size: 8.6,
        font: fontBold,
        color: palette.inkPrimary,
      });
      py -= 11;
    }

    const lineY = py - 32;
    if (sigImg) {
      const dims = sigImg.scaleToFit(colW - 16, 28);
      page.drawImage(sigImg, {
        x: x + 4,
        y: lineY + 2,
        width: dims.width,
        height: dims.height,
      });
    }

    page.drawLine({
      start: { x, y: lineY },
      end: { x: x + colW, y: lineY },
      thickness: 0.85,
      color: palette.borderStrong,
      lineCap: LineCapStyle.Butt,
    });
    page.drawText(sanitizeWinAnsi(extraLabels.signatureLineLabel), {
      x,
      y: lineY - 9.5,
      size: 7.2,
      font: fontRegular,
      color: palette.inkMuted,
    });

    const printNameVal = sanitizeWinAnsi(signatoryName.trim()) || '________________________';
    const titleVal = sanitizeWinAnsi(signatoryTitle.trim()) || '________________________';

    page.drawText(`${sanitizeWinAnsi(extraLabels.printNameLabel)}: ${printNameVal}`, {
      x,
      y: lineY - 23,
      size: 8.1,
      font: fontRegular,
      color: palette.inkBody,
    });
    page.drawText(`${sanitizeWinAnsi(extraLabels.titleLabel)}: ${titleVal}`, {
      x,
      y: lineY - 36,
      size: 8.1,
      font: fontRegular,
      color: palette.inkBody,
    });
    page.drawText(`${sanitizeWinAnsi(extraLabels.dateSignedLabel)}: ___________________`, {
      x,
      y: lineY - 49,
      size: 8.1,
      font: fontRegular,
      color: palette.inkBody,
    });

    return lineY - 58;
  };

  const endAY = drawPartySignature(
    marginX,
    docModel.partyAHeading,
    form.partyA.name,
    docLabels.entityLabels[form.partyA.entityType],
    form.partyA.signatoryName,
    form.partyA.signatoryTitle,
    partyASigImg,
  );
  const endBY = drawPartySignature(
    marginX + colW + colGap,
    docModel.partyBHeading,
    form.partyB.name,
    docLabels.entityLabels[form.partyB.entityType],
    form.partyB.signatoryName,
    form.partyB.signatoryTitle,
    partyBSigImg,
  );
  y = Math.min(endAY, endBY);

  // --- RUNNING FOOTER & PAGE NUMBERS ON ALL PAGES ---
  const totalPages = allPages.length;
  const disclaimerSafe = sanitizeWinAnsi(docModel.disclaimerText);
  allPages.forEach((p, idx) => {
    const footY = marginBottom - 14;
    p.drawLine({
      start: { x: marginX, y: footY + 12 },
      end: { x: pageW - marginX, y: footY + 12 },
      thickness: 0.45,
      color: palette.border,
      lineCap: LineCapStyle.Projecting,
    });
    const dLines = wrapText(disclaimerSafe, contentW - 84, 6.5, fontItalic);
    if (dLines[0]) {
      p.drawText(dLines[0], {
        x: marginX,
        y: footY + 2,
        size: 6.5,
        font: fontItalic,
        color: palette.inkMuted,
      });
    }
    const pageTxt = sanitizeWinAnsi(
      extraLabels.pageIndicator
        .replace('{page}', String(idx + 1))
        .replace('{total}', String(totalPages)),
    );
    const pw = fontRegular.widthOfTextAtSize(pageTxt, 7.2);
    p.drawText(pageTxt, {
      x: pageW - marginX - pw,
      y: footY + 2,
      size: 7.2,
      font: fontRegular,
      color: palette.inkMuted,
    });
  });

  const bytes = await pdfDoc.save();
  return { bytes, pageCount: totalPages };
}
