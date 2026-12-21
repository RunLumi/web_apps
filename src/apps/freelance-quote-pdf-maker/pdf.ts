import {
  ACCENT_PALETTES,
  buildSenderContactItems,
  calculateExpiryDate,
  calculateQuoteTotals,
  formatMoneyForPdf,
  PAPER_SPECS,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  type QuoteForm,
  type UnitType,
} from './quote';

export interface GeneratedQuotePdf {
  bytes: Uint8Array;
  pageCount: number;
}

export interface QuotePdfLabels {
  estimateBadge: string;
  quoteNumber: string;
  issueDate: string;
  validUntil: string;
  fromHeading: string;
  preparedForHeading: string;
  projectHeading: string;
  scopeHeading: string;
  optionalHeading: string;
  optionalTag: string;
  colItem: string;
  colQty: string;
  colUnit: string;
  colRate: string;
  colDisc: string;
  colTax: string;
  colAmount: string;
  taxYes: string;
  taxNo: string;
  subtotal: string;
  globalDiscount: string;
  taxLabel: string;
  totalEstimate: string;
  depositDue: string;
  balanceDue: string;
  optionalSubtotal: string;
  optionalEstTax: string;
  optionalTotal: string;
  totalWithOptional: string;
  milestonesHeading: string;
  colMilestone: string;
  colShare: string;
  colTrigger: string;
  exclusionsHeading: string;
  termsHeading: string;
  acceptanceHeading: string;
  acceptanceText: string;
  clientSigLabel: string;
  clientNameLabel: string;
  clientDateLabel: string;
  studioSigLabel: string;
  pageIndicator: string;
  creatorApp: string;
  unitLabels: Record<UnitType, string>;
}

/**
 * Generates a vector estimate/quote PDF via lazy-loaded pdf-lib.
 * No top-level pdf-lib import keeps initial JS bundles lean.
 */
export async function generateQuotePdf(
  form: QuoteForm,
  labels: QuotePdfLabels,
): Promise<GeneratedQuotePdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const totals = calculateQuoteTotals(form);
  const paper = PAPER_SPECS[form.paperSize];
  const accentSpec = ACCENT_PALETTES[form.accentId];

  const pageW = paper.widthPt;
  const pageH = paper.heightPt;
  const marginX = 40;
  const marginBottom = 46;
  const contentW = pageW - marginX * 2;
  const minY = marginBottom;

  const pdfDoc = await PDFDocument.create();
  const safeStudio = sanitizeWinAnsi(form.studioName);
  const safeClient = sanitizeWinAnsi(form.clientCompany);
  const safeQuoteNo = sanitizeWinAnsi(form.quoteNumber);
  const safeProject = sanitizeWinAnsi(form.projectTitle);

  pdfDoc.setTitle(
    [safeQuoteNo, safeProject || 'Project Estimate', safeClient].filter(Boolean).join(' - '),
  );
  if (safeStudio) pdfDoc.setAuthor(safeStudio);
  pdfDoc.setCreator(sanitizeWinAnsi(labels.creatorApp));

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const accent = rgb(accentSpec.rgb[0], accentSpec.rgb[1], accentSpec.rgb[2]);
  const accentTint = rgb(accentSpec.tintRgb[0], accentSpec.tintRgb[1], accentSpec.tintRgb[2]);
  const inkPrimary = rgb(0.075, 0.095, 0.125);
  const inkBody = rgb(0.18, 0.21, 0.255);
  const inkMuted = rgb(0.41, 0.445, 0.5);
  const borderLight = rgb(0.83, 0.855, 0.89);
  const surfaceSoft = rgb(0.972, 0.976, 0.984);
  const white = rgb(1, 1, 1);

  const money = (v: number) => sanitizeWinAnsi(formatMoneyForPdf(v, form.currency));
  const expiryDate = calculateExpiryDate(form.issueDate, form.validityDays);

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
  let y = pageH - 40;

  const drawRight = (
    text: string,
    rightX: number,
    posY: number,
    size: number,
    font = fontRegular,
    color = inkPrimary,
  ) => {
    const safe = sanitizeWinAnsi(text);
    const w = font.widthOfTextAtSize(safe, size);
    page.drawText(safe, { x: rightX - w, y: posY, size, font, color });
  };

  const addContinuationPage = () => {
    page = pdfDoc.addPage([pageW, pageH]);
    allPages.push(page);
    y = pageH - 36;

    const leftLabel = safeStudio ? safeStudio.toUpperCase() : sanitizeWinAnsi(labels.estimateBadge);
    page.drawText(leftLabel, {
      x: marginX,
      y: y - 8,
      size: 7.5,
      font: fontBold,
      color: inkMuted,
    });
    const rightLabel = [safeQuoteNo, safeProject].filter(Boolean).join('  |  ');
    if (rightLabel) {
      drawRight(rightLabel, pageW - marginX, y - 8, 7.5, fontRegular, inkMuted);
    }
    page.drawLine({
      start: { x: marginX, y: y - 14 },
      end: { x: pageW - marginX, y: y - 14 },
      thickness: 0.6,
      color: borderLight,
      lineCap: LineCapStyle.Butt,
    });
    y -= 28;
  };

  const ensureSpace = (needed: number, onNewPage?: () => void) => {
    if (y - needed < minY) {
      addContinuationPage();
      if (onNewPage) onNewPage();
    }
  };

  const contactItems = buildSenderContactItems(form)
    .map((s) => sanitizeWinAnsi(s))
    .filter(Boolean);

  // ========================
  // 1. EDITORIAL HEADER
  // ========================
  const badgeText = sanitizeWinAnsi(labels.estimateBadge).toUpperCase();

  if (form.templateId === 'executive_split') {
    const bandH = 92;
    page.drawRectangle({
      x: 0,
      y: pageH - bandH,
      width: pageW,
      height: bandH,
      color: accent,
    });
    page.drawText(safeStudio || ' ', {
      x: marginX,
      y: pageH - 38,
      size: 19,
      font: fontBold,
      color: white,
    });
    const subRole = sanitizeWinAnsi([form.senderName, form.senderRole].filter(Boolean).join('  ·  '));
    if (subRole) {
      page.drawText(subRole, {
        x: marginX,
        y: pageH - 55,
        size: 9.2,
        font: fontRegular,
        color: rgb(0.9, 0.93, 0.96),
      });
    }
    if (contactItems.length > 0) {
      const cText = wrapText(contactItems.join('  |  '), contentW * 0.62, 7.6, fontRegular)[0] ?? '';
      page.drawText(cText, {
        x: marginX,
        y: pageH - 72,
        size: 7.6,
        font: fontRegular,
        color: rgb(0.84, 0.89, 0.94),
      });
    }

    drawRight(badgeText, pageW - marginX, pageH - 36, 11, fontBold, rgb(0.86, 0.91, 0.96));
    if (safeQuoteNo) {
      drawRight(safeQuoteNo, pageW - marginX, pageH - 54, 13, fontBold, white);
    }
    if (expiryDate) {
      drawRight(
        `${sanitizeWinAnsi(labels.validUntil)}: ${expiryDate}`,
        pageW - marginX,
        pageH - 71,
        8,
        fontRegular,
        rgb(0.88, 0.92, 0.96),
      );
    }

    // Snapshot tint strip
    const stripH = 26;
    page.drawRectangle({
      x: 0,
      y: pageH - bandH - stripH,
      width: pageW,
      height: stripH,
      color: accentTint,
    });
    const colW = contentW / 3;
    const stripY = pageH - bandH - 16.5;
    page.drawText(`${sanitizeWinAnsi(labels.issueDate)}: ${sanitizeWinAnsi(form.issueDate)}`, {
      x: marginX,
      y: stripY,
      size: 7.8,
      font: fontBold,
      color: inkPrimary,
    });
    page.drawText(`${sanitizeWinAnsi(labels.totalEstimate)}: ${money(totals.total)}`, {
      x: marginX + colW,
      y: stripY,
      size: 7.8,
      font: fontBold,
      color: accent,
    });
    if (form.depositPct > 0) {
      drawRight(
        `${sanitizeWinAnsi(labels.depositDue)} (${form.depositPct}%): ${money(totals.depositAmount)}`,
        pageW - marginX,
        stripY,
        7.8,
        fontBold,
        inkPrimary,
      );
    }
    y = pageH - bandH - stripH - 22;
  } else if (form.templateId === 'modern_agency') {
    const barH = 62;
    const topY = pageH - 36;
    page.drawRectangle({
      x: marginX,
      y: topY - barH,
      width: 5,
      height: barH,
      color: accent,
    });
    page.drawText(badgeText, {
      x: marginX + 14,
      y: topY - 12,
      size: 8,
      font: fontBold,
      color: accent,
    });
    page.drawText(safeStudio || ' ', {
      x: marginX + 14,
      y: topY - 32,
      size: 20,
      font: fontBold,
      color: inkPrimary,
    });
    const contactJoined = contactItems.join('  |  ');
    if (contactJoined) {
      page.drawText(wrapText(contactJoined, contentW * 0.62, 7.8, fontRegular)[0] ?? '', {
        x: marginX + 14,
        y: topY - 49,
        size: 7.8,
        font: fontRegular,
        color: inkMuted,
      });
    }

    // Compact dark pill/box for quote meta on right
    const boxW = 148;
    const boxX = pageW - marginX - boxW;
    page.drawRectangle({
      x: boxX,
      y: topY - barH,
      width: boxW,
      height: barH,
      color: accentTint,
      borderColor: accent,
      borderWidth: 0.75,
    });
    page.drawText(sanitizeWinAnsi(labels.quoteNumber).toUpperCase(), {
      x: boxX + 10,
      y: topY - 15,
      size: 6.8,
      font: fontBold,
      color: accent,
    });
    page.drawText(safeQuoteNo || '-', {
      x: boxX + 10,
      y: topY - 29,
      size: 11.5,
      font: fontBold,
      color: inkPrimary,
    });
    page.drawText(`${sanitizeWinAnsi(labels.issueDate)}: ${sanitizeWinAnsi(form.issueDate)}`, {
      x: boxX + 10,
      y: topY - 42,
      size: 7.2,
      font: fontRegular,
      color: inkMuted,
    });
    if (expiryDate) {
      page.drawText(`${sanitizeWinAnsi(labels.validUntil)}: ${expiryDate}`, {
        x: boxX + 10,
        y: topY - 53,
        size: 7.2,
        font: fontBold,
        color: inkBody,
      });
    }

    y = topY - barH - 22;
  } else {
    // studio_minimal
    const topY = pageH - 42;
    page.drawText(safeStudio || ' ', {
      x: marginX,
      y: topY - 14,
      size: 20,
      font: fontBold,
      color: inkPrimary,
    });
    const senderLine = sanitizeWinAnsi([form.senderName, form.senderRole].filter(Boolean).join(', '));
    if (senderLine) {
      page.drawText(senderLine, {
        x: marginX,
        y: topY - 29,
        size: 9,
        font: fontRegular,
        color: accent,
      });
    }
    if (contactItems.length > 0) {
      page.drawText(wrapText(contactItems.join('  |  '), contentW * 0.62, 7.8, fontRegular)[0] ?? '', {
        x: marginX,
        y: topY - 42,
        size: 7.8,
        font: fontRegular,
        color: inkMuted,
      });
    }

    drawRight(badgeText, pageW - marginX, topY - 10, 12, fontBold, accent);
    if (safeQuoteNo) {
      drawRight(
        `${sanitizeWinAnsi(labels.quoteNumber)}: ${safeQuoteNo}`,
        pageW - marginX,
        topY - 24,
        8.5,
        fontBold,
        inkPrimary,
      );
    }
    drawRight(
      `${sanitizeWinAnsi(labels.issueDate)}: ${sanitizeWinAnsi(form.issueDate)}`,
      pageW - marginX,
      topY - 36,
      7.8,
      fontRegular,
      inkMuted,
    );
    if (expiryDate) {
      drawRight(
        `${sanitizeWinAnsi(labels.validUntil)}: ${expiryDate}`,
        pageW - marginX,
        topY - 47,
        7.8,
        fontRegular,
        inkMuted,
      );
    }

    y = topY - 58;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageW - marginX, y },
      thickness: 1.5,
      color: accent,
      lineCap: LineCapStyle.Butt,
    });
    y -= 20;
  }

  // ========================
  // 2. FROM / PREPARED FOR + PROJECT BRIEF
  // ========================
  const halfW = (contentW - 24) / 2;
  const col2X = marginX + halfW + 24;
  const infoTopY = y;

  // Prepared For (left)
  page.drawText(sanitizeWinAnsi(labels.preparedForHeading).toUpperCase(), {
    x: marginX,
    y: infoTopY - 7,
    size: 7,
    font: fontBold,
    color: accent,
  });
  let ly = infoTopY - 20;
  if (safeClient) {
    page.drawText(safeClient, { x: marginX, y: ly, size: 10.2, font: fontBold, color: inkPrimary });
    ly -= 13;
  }
  const safeClientContact = sanitizeWinAnsi(form.clientContact);
  if (safeClientContact) {
    page.drawText(safeClientContact, { x: marginX, y: ly, size: 8.5, font: fontRegular, color: inkBody });
    ly -= 11.5;
  }
  const safeClientEmail = sanitizeWinAnsi(form.clientEmail);
  if (safeClientEmail) {
    page.drawText(safeClientEmail, { x: marginX, y: ly, size: 8, font: fontRegular, color: inkMuted });
    ly -= 11;
  }
  if (form.clientAddress.trim()) {
    for (const addrLn of wrapText(form.clientAddress, halfW, 7.8, fontRegular).slice(0, 3)) {
      page.drawText(addrLn, { x: marginX, y: ly, size: 7.8, font: fontRegular, color: inkMuted });
      ly -= 10.5;
    }
  }

  // Project Summary (right)
  page.drawText(sanitizeWinAnsi(labels.projectHeading).toUpperCase(), {
    x: col2X,
    y: infoTopY - 7,
    size: 7,
    font: fontBold,
    color: accent,
  });
  let ry = infoTopY - 20;
  if (safeProject) {
    const pLines = wrapText(safeProject, halfW, 10.2, fontBold).slice(0, 2);
    for (const ln of pLines) {
      page.drawText(ln, { x: col2X, y: ry, size: 10.2, font: fontBold, color: inkPrimary });
      ry -= 13;
    }
  }
  if (form.projectSummary.trim()) {
    const sLines = wrapText(form.projectSummary, halfW, 7.9, fontRegular).slice(0, 4);
    for (const ln of sLines) {
      page.drawText(ln, { x: col2X, y: ry, size: 7.9, font: fontRegular, color: inkBody });
      ry -= 10.8;
    }
  }

  y = Math.min(ly, ry) - 14;

  // ========================
  // 3. LINE ITEMS TABLE HELPER
  // ========================
  const colItemW = contentW * 0.44;
  const colQtyW = contentW * 0.07;
  const colUnitW = contentW * 0.10;
  const colRateW = contentW * 0.14;
  const colDiscW = contentW * 0.07;
  const colTaxW = contentW * 0.05;
  const colAmtRight = pageW - marginX - 6;

  const xItem = marginX + 6;
  const xQtyRight = marginX + colItemW + colQtyW - 4;
  const xUnit = marginX + colItemW + colQtyW + 4;
  const xRateRight = marginX + colItemW + colQtyW + colUnitW + colRateW - 4;
  const xDiscRight = marginX + colItemW + colQtyW + colUnitW + colRateW + colDiscW - 4;
  const xTaxCenter = marginX + colItemW + colQtyW + colUnitW + colRateW + colDiscW + colTaxW / 2;

  const drawTableHeader = (headingText: string, tintBg: boolean) => {
    page.drawText(sanitizeWinAnsi(headingText).toUpperCase(), {
      x: marginX,
      y: y - 8,
      size: 7.5,
      font: fontBold,
      color: accent,
    });
    y -= 13;
    const hH = 20;
    page.drawRectangle({
      x: marginX,
      y: y - hH,
      width: contentW,
      height: hH,
      color: tintBg ? accent : surfaceSoft,
    });
    const textColor = tintBg ? white : inkMuted;
    const hy = y - 13;
    page.drawText(sanitizeWinAnsi(labels.colItem).toUpperCase(), {
      x: xItem,
      y: hy,
      size: 6.8,
      font: fontBold,
      color: textColor,
    });
    drawRight(sanitizeWinAnsi(labels.colQty).toUpperCase(), xQtyRight, hy, 6.8, fontBold, textColor);
    page.drawText(sanitizeWinAnsi(labels.colUnit).toUpperCase(), {
      x: xUnit,
      y: hy,
      size: 6.8,
      font: fontBold,
      color: textColor,
    });
    drawRight(sanitizeWinAnsi(labels.colRate).toUpperCase(), xRateRight, hy, 6.8, fontBold, textColor);
    drawRight(sanitizeWinAnsi(labels.colDisc).toUpperCase(), xDiscRight, hy, 6.8, fontBold, textColor);
    const taxLbl = sanitizeWinAnsi(labels.colTax).toUpperCase();
    const tw = fontBold.widthOfTextAtSize(taxLbl, 6.8);
    page.drawText(taxLbl, { x: xTaxCenter - tw / 2, y: hy, size: 6.8, font: fontBold, color: textColor });
    drawRight(sanitizeWinAnsi(labels.colAmount).toUpperCase(), colAmtRight, hy, 6.8, fontBold, textColor);
    y -= hH;
  };

  const drawLineRow = (
    computed: (typeof totals.baseLines)[number],
    zebra: boolean,
    isOptional: boolean,
    repeatHeading: string,
  ) => {
    const titleLines = wrapText(computed.item.title || '-', colItemW - 14, 8.6, fontBold);
    const descLines = computed.item.description.trim()
      ? wrapText(computed.item.description, colItemW - 14, 7.2, fontRegular)
      : [];
    const rowH = Math.max(24, titleLines.length * 10.5 + descLines.length * 9 + 12);

    ensureSpace(rowH + 6, () => drawTableHeader(repeatHeading, !isOptional && form.templateId !== 'studio_minimal'));

    if (zebra) {
      page.drawRectangle({
        x: marginX,
        y: y - rowH,
        width: contentW,
        height: rowH,
        color: isOptional ? surfaceSoft : rgb(0.985, 0.987, 0.992),
      });
    }

    let ty = y - 12;
    for (const ln of titleLines) {
      page.drawText(ln, { x: xItem, y: ty, size: 8.6, font: fontBold, color: inkPrimary });
      ty -= 10.5;
    }
    for (const ln of descLines) {
      page.drawText(ln, { x: xItem, y: ty, size: 7.2, font: fontRegular, color: inkMuted });
      ty -= 9;
    }

    const ryMid = y - 13;
    drawRight(String(computed.item.quantity), xQtyRight, ryMid, 8, fontRegular, inkBody);
    page.drawText(sanitizeWinAnsi(labels.unitLabels[computed.item.unit]), {
      x: xUnit,
      y: ryMid,
      size: 7.5,
      font: fontRegular,
      color: inkMuted,
    });
    drawRight(money(computed.item.unitRate), xRateRight, ryMid, 7.7, fontRegular, inkBody);
    drawRight(
      computed.item.discountPct > 0 ? `-${computed.item.discountPct}%` : '-',
      xDiscRight,
      ryMid,
      7.5,
      fontRegular,
      computed.item.discountPct > 0 ? accent : inkMuted,
    );
    const tStr = sanitizeWinAnsi(computed.item.taxable ? labels.taxYes : labels.taxNo);
    const tW = fontRegular.widthOfTextAtSize(tStr, 7.3);
    page.drawText(tStr, { x: xTaxCenter - tW / 2, y: ryMid, size: 7.3, font: fontRegular, color: inkMuted });
    drawRight(money(computed.net), colAmtRight, ryMid, 8.3, fontBold, inkPrimary);

    y -= rowH;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageW - marginX, y },
      thickness: isOptional ? 0.5 : 0.45,
      color: borderLight,
      lineCap: LineCapStyle.Butt,
    });
  };

  // Base Scope Items
  drawTableHeader(labels.scopeHeading, form.templateId !== 'studio_minimal');
  totals.baseLines.forEach((line, idx) =>
    drawLineRow(line, idx % 2 === 1, false, labels.scopeHeading),
  );
  y -= 14;

  // ========================
  // 4. TOTALS SUMMARY BOX
  // ========================
  const summaryW = 240;
  const summaryX = pageW - marginX - summaryW;
  const summaryRows: { label: string; value: string; bold?: boolean; accent?: boolean }[] = [
    { label: labels.subtotal, value: money(totals.baseSubtotal) },
  ];
  if (totals.globalDiscountAmount > 0) {
    const discTag =
      form.discountMode === 'percent'
        ? `${labels.globalDiscount} (${form.discountValue}%)`
        : labels.globalDiscount;
    summaryRows.push({ label: discTag, value: `-${money(totals.globalDiscountAmount)}` });
  }
  if (form.taxRatePct > 0) {
    summaryRows.push({
      label: `${labels.taxLabel} (${form.taxRatePct}%)`,
      value: money(totals.taxAmount),
    });
  }
  const totalsBoxH =
    summaryRows.length * 15 + 32 + (form.depositPct > 0 ? 36 : 8);
  ensureSpace(totalsBoxH + 8);

  const totalsStartY = y;
  for (const r of summaryRows) {
    page.drawText(sanitizeWinAnsi(r.label), {
      x: summaryX + 8,
      y: y - 9,
      size: 8.2,
      font: fontRegular,
      color: inkMuted,
    });
    drawRight(r.value, pageW - marginX - 8, y - 9, 8.4, fontRegular, inkBody);
    y -= 15;
  }

  // Main total highlight bar
  const totalBarH = 26;
  page.drawRectangle({
    x: summaryX,
    y: y - totalBarH,
    width: summaryW,
    height: totalBarH,
    color: accent,
  });
  page.drawText(sanitizeWinAnsi(labels.totalEstimate).toUpperCase(), {
    x: summaryX + 10,
    y: y - 16.5,
    size: 8.2,
    font: fontBold,
    color: white,
  });
  drawRight(money(totals.total), pageW - marginX - 10, y - 16.5, 11, fontBold, white);
  y -= totalBarH;

  if (form.depositPct > 0) {
    const depBoxH = 34;
    page.drawRectangle({
      x: summaryX,
      y: y - depBoxH,
      width: summaryW,
      height: depBoxH,
      color: accentTint,
      borderColor: borderLight,
      borderWidth: 0.6,
    });
    page.drawText(sanitizeWinAnsi(`${labels.depositDue} (${form.depositPct}%)`), {
      x: summaryX + 10,
      y: y - 13,
      size: 8,
      font: fontBold,
      color: accent,
    });
    drawRight(money(totals.depositAmount), pageW - marginX - 10, y - 13, 8.5, fontBold, accent);

    page.drawText(sanitizeWinAnsi(labels.balanceDue), {
      x: summaryX + 10,
      y: y - 26,
      size: 7.8,
      font: fontRegular,
      color: inkMuted,
    });
    drawRight(money(totals.balanceDue), pageW - marginX - 10, y - 26, 8, fontRegular, inkBody);
    y -= depBoxH;
  }

  // Subtle decorative side note beside totals
  if (totalsStartY - y > 40) {
    page.drawText(sanitizeWinAnsi(`${labels.fromHeading}: ${form.studioName}`), {
      x: marginX,
      y: totalsStartY - 12,
      size: 8,
      font: fontBold,
      color: inkPrimary,
    });
    if (form.senderName.trim()) {
      page.drawText(sanitizeWinAnsi([form.senderName, form.senderRole].filter(Boolean).join(' · ')), {
        x: marginX,
        y: totalsStartY - 24,
        size: 7.6,
        font: fontRegular,
        color: inkMuted,
      });
    }
    if (expiryDate) {
      page.drawText(sanitizeWinAnsi(`${labels.validUntil}: ${expiryDate}`), {
        x: marginX,
        y: totalsStartY - 38,
        size: 7.8,
        font: fontItalic,
        color: inkMuted,
      });
    }
  }

  y -= 18;

  // ========================
  // 5. OPTIONAL ADD-ONS (SEPARATE FROM BASE TOTAL)
  // ========================
  if (totals.optionalLines.length > 0) {
    ensureSpace(88);
    drawTableHeader(labels.optionalHeading, false);
    totals.optionalLines.forEach((line, idx) =>
      drawLineRow(line, idx % 2 === 1, true, labels.optionalHeading),
    );
    y -= 6;
    const optBoxH = 38;
    ensureSpace(optBoxH + 8);
    page.drawRectangle({
      x: marginX,
      y: y - optBoxH,
      width: contentW,
      height: optBoxH,
      color: surfaceSoft,
      borderColor: accent,
      borderWidth: 0.7,
      borderDashArray: [3, 2],
    });
    page.drawText(
      sanitizeWinAnsi(
        `${labels.optionalSubtotal}: ${money(totals.optionalSubtotal)}   |   ${labels.optionalEstTax}: ${money(totals.optionalTaxEstimate)}`,
      ),
      {
        x: marginX + 10,
        y: y - 14,
        size: 7.8,
        font: fontRegular,
        color: inkMuted,
      },
    );
    drawRight(
      `${sanitizeWinAnsi(labels.optionalTotal)}: ${money(totals.optionalTotalWithTax)}`,
      pageW - marginX - 10,
      y - 14,
      8.1,
      fontBold,
      inkPrimary,
    );
    page.drawText(sanitizeWinAnsi(labels.optionalTag), {
      x: marginX + 10,
      y: y - 28,
      size: 7.2,
      font: fontItalic,
      color: inkMuted,
    });
    drawRight(
      `${sanitizeWinAnsi(labels.totalWithOptional)}: ${money(totals.totalIfAllOptionalAccepted)}`,
      pageW - marginX - 10,
      y - 28,
      8.2,
      fontBold,
      accent,
    );
    y -= optBoxH + 16;
  }

  // ========================
  // 6. PAYMENT MILESTONES
  // ========================
  if (form.showMilestones && form.milestones.length > 0) {
    const msHeaderH = 32;
    const msTotalH = msHeaderH + form.milestones.length * 18 + 12;
    ensureSpace(Math.min(msTotalH, 90));

    page.drawText(sanitizeWinAnsi(labels.milestonesHeading).toUpperCase(), {
      x: marginX,
      y: y - 8,
      size: 7.5,
      font: fontBold,
      color: accent,
    });
    y -= 13;
    page.drawRectangle({
      x: marginX,
      y: y - 17,
      width: contentW,
      height: 17,
      color: surfaceSoft,
    });
    page.drawText(sanitizeWinAnsi(labels.colMilestone).toUpperCase(), {
      x: marginX + 6,
      y: y - 11.5,
      size: 6.7,
      font: fontBold,
      color: inkMuted,
    });
    page.drawText(sanitizeWinAnsi(labels.colTrigger).toUpperCase(), {
      x: marginX + contentW * 0.36,
      y: y - 11.5,
      size: 6.7,
      font: fontBold,
      color: inkMuted,
    });
    drawRight(
      sanitizeWinAnsi(labels.colShare).toUpperCase(),
      marginX + contentW * 0.78,
      y - 11.5,
      6.7,
      fontBold,
      inkMuted,
    );
    drawRight(
      sanitizeWinAnsi(labels.colAmount).toUpperCase(),
      pageW - marginX - 6,
      y - 11.5,
      6.7,
      fontBold,
      inkMuted,
    );
    y -= 17;

    totals.computedMilestones.forEach((cm) => {
      ensureSpace(19);
      page.drawText(sanitizeWinAnsi(cm.milestone.label || '-'), {
        x: marginX + 6,
        y: y - 12,
        size: 8.1,
        font: fontBold,
        color: inkPrimary,
      });
      page.drawText(
        wrapText(cm.milestone.dueTrigger || '-', contentW * 0.34, 7.6, fontRegular)[0] ?? '',
        {
          x: marginX + contentW * 0.36,
          y: y - 12,
          size: 7.6,
          font: fontRegular,
          color: inkMuted,
        },
      );
      drawRight(`${cm.milestone.percentage}%`, marginX + contentW * 0.78, y - 12, 8, fontRegular, inkBody);
      drawRight(money(cm.amount), pageW - marginX - 6, y - 12, 8.2, fontBold, inkPrimary);
      y -= 18;
      page.drawLine({
        start: { x: marginX, y },
        end: { x: pageW - marginX, y },
        thickness: 0.4,
        color: borderLight,
        lineCap: LineCapStyle.Butt,
      });
    });
    y -= 16;
  }

  // ========================
  // 7. SCOPE EXCLUSIONS & TERMS
  // ========================
  if (form.scopeExclusions.trim() || form.termsNotes.trim()) {
    const drawNoteBlock = (heading: string, text: string) => {
      const lines = wrapText(text, contentW, 7.8, fontRegular);
      if (lines.length === 0) return;
      ensureSpace(18 + Math.min(lines.length, 3) * 10.5);
      page.drawText(sanitizeWinAnsi(heading).toUpperCase(), {
        x: marginX,
        y: y - 7,
        size: 7.2,
        font: fontBold,
        color: accent,
      });
      y -= 16;
      for (const ln of lines) {
        ensureSpace(12);
        if (ln) {
          page.drawText(ln, { x: marginX, y: y - 2, size: 7.8, font: fontRegular, color: inkBody });
        }
        y -= 10.8;
      }
      y -= 8;
    };

    if (form.scopeExclusions.trim()) {
      drawNoteBlock(labels.exclusionsHeading, form.scopeExclusions);
    }
    if (form.termsNotes.trim()) {
      drawNoteBlock(labels.termsHeading, form.termsNotes);
    }
  }

  // ========================
  // 8. ACCEPTANCE SIGNATURE BLOCK
  // ========================
  if (form.includeAcceptance) {
    ensureSpace(110);
    y -= 6;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageW - marginX, y },
      thickness: 0.75,
      color: accent,
      lineCap: LineCapStyle.Butt,
    });
    y -= 14;
    page.drawText(sanitizeWinAnsi(labels.acceptanceHeading).toUpperCase(), {
      x: marginX,
      y,
      size: 7.6,
      font: fontBold,
      color: accent,
    });
    y -= 12;
    const accLines = wrapText(labels.acceptanceText, contentW, 7.5, fontItalic).slice(0, 2);
    for (const ln of accLines) {
      page.drawText(ln, { x: marginX, y, size: 7.5, font: fontItalic, color: inkMuted });
      y -= 10;
    }
    y -= 24;

    const sigGap = 24;
    const sigColW = (contentW - sigGap) / 2;
    const rightSigX = marginX + sigColW + sigGap;

    // Client signature line
    page.drawLine({
      start: { x: marginX, y },
      end: { x: marginX + sigColW, y },
      thickness: 0.75,
      color: inkMuted,
      lineCap: LineCapStyle.Butt,
    });
    page.drawText(sanitizeWinAnsi(labels.clientSigLabel), {
      x: marginX,
      y: y - 10,
      size: 7,
      font: fontRegular,
      color: inkMuted,
    });

    // Studio signature line
    page.drawLine({
      start: { x: rightSigX, y },
      end: { x: rightSigX + sigColW, y },
      thickness: 0.75,
      color: inkMuted,
      lineCap: LineCapStyle.Butt,
    });
    page.drawText(sanitizeWinAnsi(labels.studioSigLabel), {
      x: rightSigX,
      y: y - 10,
      size: 7,
      font: fontRegular,
      color: inkMuted,
    });

    y -= 34;

    // Client Name & Date lines
    const nameW = sigColW * 0.62;
    const dateX = marginX + nameW + 12;
    const dateW = sigColW - nameW - 12;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: marginX + nameW, y },
      thickness: 0.65,
      color: borderLight,
      lineCap: LineCapStyle.Butt,
    });
    page.drawText(sanitizeWinAnsi(labels.clientNameLabel), {
      x: marginX,
      y: y - 10,
      size: 7,
      font: fontRegular,
      color: inkMuted,
    });
    page.drawLine({
      start: { x: dateX, y },
      end: { x: dateX + dateW, y },
      thickness: 0.65,
      color: borderLight,
      lineCap: LineCapStyle.Butt,
    });
    page.drawText(sanitizeWinAnsi(labels.clientDateLabel), {
      x: dateX,
      y: y - 10,
      size: 7,
      font: fontRegular,
      color: inkMuted,
    });

    // Prefill studio representative name
    page.drawText(sanitizeWinAnsi(form.senderName || form.studioName || ' '), {
      x: rightSigX,
      y: y + 4,
      size: 8.2,
      font: fontBold,
      color: inkPrimary,
    });
    page.drawLine({
      start: { x: rightSigX, y },
      end: { x: rightSigX + sigColW, y },
      thickness: 0.65,
      color: borderLight,
      lineCap: LineCapStyle.Butt,
    });
    page.drawText(sanitizeWinAnsi(form.studioName || ''), {
      x: rightSigX,
      y: y - 10,
      size: 7,
      font: fontRegular,
      color: inkMuted,
    });
  }

  // ========================
  // 9. FOOTER ON EVERY PAGE (Page X of Y)
  // ========================
  const totalPages = allPages.length;
  allPages.forEach((p, idx) => {
    p.drawLine({
      start: { x: marginX, y: 30 },
      end: { x: pageW - marginX, y: 30 },
      thickness: 0.45,
      color: borderLight,
      lineCap: LineCapStyle.Butt,
    });
    const leftFooter = [safeStudio, safeQuoteNo].filter(Boolean).join('  ·  ');
    if (leftFooter) {
      p.drawText(leftFooter, {
        x: marginX,
        y: 19,
        size: 7.2,
        font: fontRegular,
        color: inkMuted,
      });
    }
    const pageTxt = sanitizeWinAnsi(
      labels.pageIndicator
        .replace('{page}', String(idx + 1))
        .replace('{total}', String(totalPages)),
    );
    const pw = fontRegular.widthOfTextAtSize(pageTxt, 7.2);
    p.drawText(pageTxt, {
      x: pageW - marginX - pw,
      y: 19,
      size: 7.2,
      font: fontBold,
      color: inkMuted,
    });
  });

  const bytes = await pdfDoc.save();
  return { bytes, pageCount: totalPages };
}
