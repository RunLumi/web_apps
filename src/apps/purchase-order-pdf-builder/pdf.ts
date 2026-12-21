import {
  formatMoney,
  formatQuantity,
  PAPER_SPECS,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  THEME_PALETTES,
  type PoForm,
  type PoTotals,
  type UnitId,
} from './po';

export interface PoPdfLabels {
  docTitle: string;
  poNumberLabel: string;
  issueDateLabel: string;
  deliveryDateLabel: string;
  paymentTermsLabel: string;
  shippingMethodLabel: string;
  incotermsLabel: string;
  currencyLabel: string;
  departmentLabel: string;
  buyerHeading: string;
  vendorHeading: string;
  shipToHeading: string;
  sameAsBillTo: string;
  attnLabel: string;
  taxIdLabel: string;
  colSku: string;
  colDescription: string;
  colQty: string;
  colUnit: string;
  colUnitPrice: string;
  colDiscount: string;
  colTax: string;
  colAmount: string;
  taxYes: string;
  taxNo: string;
  subtotalLabel: string;
  discountTotalLabel: string;
  taxableSubtotalLabel: string;
  taxLabel: string;
  shippingFeeLabel: string;
  otherFeeLabel: string;
  grandTotalLabel: string;
  notesHeading: string;
  deliveryNotesHeading: string;
  termsHeading: string;
  approvalsHeading: string;
  requestedByLabel: string;
  approvedByLabel: string;
  authorizedSigLabel: string;
  signatureDateLabel: string;
  footerNote: string;
  pageLabel: string;
  notProvided: string;
  continuedLabel: string;
}

export interface GeneratedPoPdf {
  bytes: Uint8Array;
  pageCount: number;
}

/**
 * Generates a crisp multi-page vector Purchase Order PDF using lazy-loaded pdf-lib.
 * Table headers automatically repeat whenever line items overflow to a new page.
 */
export async function generatePurchaseOrderPdf(
  form: PoForm,
  totals: PoTotals,
  paymentTermsText: string,
  shippingMethodText: string,
  termsBodyText: string,
  unitLabels: Record<UnitId, string>,
  labels: PoPdfLabels,
): Promise<GeneratedPoPdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const paper = PAPER_SPECS[form.paperSize];
  const palette = THEME_PALETTES[form.theme];
  const pageW = paper.widthPt;
  const pageH = paper.heightPt;
  const marginX = 36;
  const marginTop = 36;
  const marginBottom = 38;
  const footerReserve = 22;
  const minY = marginBottom + footerReserve;
  const contentW = pageW - marginX * 2;

  const doc = await PDFDocument.create();
  const titleSafe = sanitizeWinAnsi(labels.docTitle);
  const poSafe = sanitizeWinAnsi(form.poNumber.trim());
  doc.setTitle(poSafe ? `${titleSafe} - ${poSafe}` : titleSafe);
  doc.setSubject(sanitizeWinAnsi(form.vendor.company.trim() || labels.docTitle));
  doc.setCreator('RunLumi Purchase Order PDF Builder');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await doc.embedFont(StandardFonts.HelveticaOblique);

  const accent = rgb(palette.accentRgb.r, palette.accentRgb.g, palette.accentRgb.b);
  const accentDark = rgb(
    palette.accentDarkRgb.r,
    palette.accentDarkRgb.g,
    palette.accentDarkRgb.b,
  );
  const tint = rgb(palette.tintRgb.r, palette.tintRgb.g, palette.tintRgb.b);
  const border = rgb(palette.borderRgb.r, palette.borderRgb.g, palette.borderRgb.b);
  const inkPrimary = rgb(0.09, 0.11, 0.15);
  const inkBody = rgb(0.18, 0.21, 0.26);
  const inkMuted = rgb(0.42, 0.46, 0.53);
  const rowAlt = rgb(0.975, 0.98, 0.988);
  const white = rgb(1, 1, 1);

  const money = (amount: number) => sanitizeWinAnsi(formatMoney(amount, form.currency, true));

  const wrapText = (
    raw: string,
    maxWidth: number,
    fontSize: number,
    bold = false,
  ): string[] => {
    const font = bold ? fontBold : fontRegular;
    const clean = sanitizeWinAnsiMultiline(raw);
    if (!clean) return [];
    const out: string[] = [];

    for (const paragraph of clean.split('\n')) {
      const trimmed = paragraph.trim();
      if (!trimmed) {
        out.push('');
        continue;
      }
      const words = trimmed.split(/\s+/);
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
          current = candidate;
        } else {
          if (current) out.push(current);
          if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
            let chunk = '';
            for (const ch of word) {
              const next = chunk + ch;
              if (font.widthOfTextAtSize(next, fontSize) > maxWidth && chunk) {
                out.push(chunk);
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
      if (current) out.push(current);
    }
    return out;
  };

  const pages: ReturnType<typeof doc.addPage>[] = [];
  let page = doc.addPage([pageW, pageH]);
  pages.push(page);
  let y = pageH - marginTop;

  const drawContinuationHeader = () => {
    const leftTxt = `${sanitizeWinAnsi(labels.docTitle).toUpperCase()}  -  ${poSafe || sanitizeWinAnsi(labels.notProvided)}`;
    const rightTxt = sanitizeWinAnsi(labels.continuedLabel).toUpperCase();
    page.drawText(leftTxt, {
      x: marginX,
      y: y - 9,
      size: 8,
      font: fontBold,
      color: accent,
    });
    const rw = fontRegular.widthOfTextAtSize(rightTxt, 7.2);
    page.drawText(rightTxt, {
      x: pageW - marginX - rw,
      y: y - 9,
      size: 7.2,
      font: fontRegular,
      color: inkMuted,
    });
    page.drawLine({
      start: { x: marginX, y: y - 14 },
      end: { x: pageW - marginX, y: y - 14 },
      thickness: 0.9,
      color: accent,
      lineCap: LineCapStyle.Projecting,
    });
    y -= 24;
  };

  const startNewPage = () => {
    page = doc.addPage([pageW, pageH]);
    pages.push(page);
    y = pageH - marginTop;
    drawContinuationHeader();
  };

  const ensureSpace = (needed: number): boolean => {
    if (y - needed < minY) {
      startNewPage();
      return true;
    }
    return false;
  };

  // --- 1. MASTHEAD ---
  const topBarH = 5;
  page.drawRectangle({
    x: marginX,
    y: y - topBarH,
    width: contentW,
    height: topBarH,
    color: accent,
  });
  y -= topBarH + 14;

  // Left: Buyer company branding + Doc Title
  const buyerTitle = sanitizeWinAnsi(form.buyer.company.trim() || labels.notProvided);
  page.drawText(sanitizeWinAnsi(labels.docTitle).toUpperCase(), {
    x: marginX,
    y: y - 14,
    size: 19,
    font: fontBold,
    color: accentDark,
  });
  page.drawText(buyerTitle, {
    x: marginX,
    y: y - 28,
    size: 9.5,
    font: fontBold,
    color: inkBody,
  });
  if (form.department.trim()) {
    page.drawText(
      `${sanitizeWinAnsi(labels.departmentLabel)}: ${sanitizeWinAnsi(form.department.trim())}`,
      {
        x: marginX,
        y: y - 39,
        size: 7.8,
        font: fontRegular,
        color: inkMuted,
      },
    );
  }

  // Right: Key PO Metadata Card
  const metaW = 196;
  const metaX = pageW - marginX - metaW;
  const metaRows: Array<{ label: string; value: string; highlight?: boolean }> = [
    {
      label: labels.poNumberLabel,
      value: form.poNumber.trim() || labels.notProvided,
      highlight: true,
    },
    {
      label: labels.issueDateLabel,
      value: form.issueDate.trim() || labels.notProvided,
    },
  ];
  if (form.deliveryDate.trim()) {
    metaRows.push({ label: labels.deliveryDateLabel, value: form.deliveryDate.trim() });
  }
  metaRows.push({ label: labels.paymentTermsLabel, value: paymentTermsText });
  metaRows.push({
    label: labels.shippingMethodLabel,
    value:
      form.incoterms !== 'none'
        ? `${shippingMethodText} (${form.incoterms})`
        : shippingMethodText,
  });
  metaRows.push({ label: labels.currencyLabel, value: form.currency });

  const metaRowH = 13;
  const metaCardH = metaRows.length * metaRowH + 8;
  page.drawRectangle({
    x: metaX,
    y: y - metaCardH + 4,
    width: metaW,
    height: metaCardH,
    color: tint,
    borderColor: border,
    borderWidth: 0.7,
  });

  let my = y - 7;
  metaRows.forEach((mr) => {
    const lbl = sanitizeWinAnsi(mr.label);
    const val = sanitizeWinAnsi(mr.value);
    page.drawText(lbl, {
      x: metaX + 8,
      y: my,
      size: 7.1,
      font: fontBold,
      color: inkMuted,
    });
    const fontToUse = mr.highlight ? fontBold : fontRegular;
    const sizeToUse = mr.highlight ? 8.2 : 7.5;
    const maxValW = metaW - 88;
    let displayVal = val;
    while (displayVal.length > 3 && fontToUse.widthOfTextAtSize(displayVal, sizeToUse) > maxValW) {
      displayVal = `${displayVal.slice(0, -4)}...`;
    }
    const vw = fontToUse.widthOfTextAtSize(displayVal, sizeToUse);
    page.drawText(displayVal, {
      x: metaX + metaW - 8 - vw,
      y: my,
      size: sizeToUse,
      font: fontToUse,
      color: mr.highlight ? accentDark : inkPrimary,
    });
    my -= metaRowH;
  });

  y -= Math.max(metaCardH + 10, 56);

  page.drawLine({
    start: { x: marginX, y },
    end: { x: pageW - marginX, y },
    thickness: 0.75,
    color: border,
    lineCap: LineCapStyle.Projecting,
  });
  y -= 12;

  // --- 2. THREE-COLUMN PARTY BLOCK (Vendor / Bill-To / Ship-To) ---
  const colGap = 10;
  const partyW = (contentW - colGap * 2) / 3;

  const buildPartyLines = (p: PoForm['buyer'], isSame = false): string[] => {
    if (isSame) return [sanitizeWinAnsi(labels.sameAsBillTo)];
    const lines: string[] = [];
    lines.push(sanitizeWinAnsi(p.company.trim() || labels.notProvided));
    if (p.contactName.trim()) {
      lines.push(`${sanitizeWinAnsi(labels.attnLabel)}: ${sanitizeWinAnsi(p.contactName.trim())}`);
    }
    if (p.address.trim()) lines.push(sanitizeWinAnsi(p.address.trim()));
    if (p.cityStateZip.trim()) lines.push(sanitizeWinAnsi(p.cityStateZip.trim()));
    if (p.phone.trim()) lines.push(sanitizeWinAnsi(p.phone.trim()));
    if (p.email.trim()) lines.push(sanitizeWinAnsi(p.email.trim()));
    if (p.taxId.trim()) {
      lines.push(`${sanitizeWinAnsi(labels.taxIdLabel)}: ${sanitizeWinAnsi(p.taxId.trim())}`);
    }
    return lines;
  };

  const vendorLines = buildPartyLines(form.vendor).flatMap((l, idx) =>
    wrapText(l, partyW - 14, idx === 0 ? 8.3 : 7.4, idx === 0),
  );
  const buyerLines = buildPartyLines(form.buyer).flatMap((l, idx) =>
    wrapText(l, partyW - 14, idx === 0 ? 8.3 : 7.4, idx === 0),
  );
  const shipLines = buildPartyLines(form.shipTo, form.shipToSameAsBillTo).flatMap((l, idx) =>
    wrapText(l, partyW - 14, idx === 0 ? 8.3 : 7.4, idx === 0 && !form.shipToSameAsBillTo),
  );

  const maxPartyLines = Math.max(vendorLines.length, buyerLines.length, shipLines.length, 3);
  const partyBoxH = 19 + maxPartyLines * 10 + 8;

  ensureSpace(partyBoxH + 10);

  const drawPartyCard = (x: number, heading: string, lines: string[], boldFirst: boolean) => {
    page.drawRectangle({
      x,
      y: y - partyBoxH,
      width: partyW,
      height: partyBoxH,
      borderColor: border,
      borderWidth: 0.65,
      color: white,
    });
    page.drawRectangle({
      x,
      y: y - 14,
      width: partyW,
      height: 14,
      color: tint,
    });
    page.drawLine({
      start: { x, y: y - 14 },
      end: { x: x + partyW, y: y - 14 },
      thickness: 0.5,
      color: border,
      lineCap: LineCapStyle.Projecting,
    });
    page.drawText(sanitizeWinAnsi(heading).toUpperCase(), {
      x: x + 7,
      y: y - 9.8,
      size: 6.7,
      font: fontBold,
      color: accent,
    });
    let py = y - 24;
    lines.forEach((line, idx) => {
      const isName = idx === 0 && boldFirst;
      page.drawText(line, {
        x: x + 7,
        y: py,
        size: isName ? 8.2 : 7.3,
        font: isName ? fontBold : fontRegular,
        color: isName ? inkPrimary : inkBody,
      });
      py -= 10;
    });
  };

  drawPartyCard(marginX, labels.vendorHeading, vendorLines, Boolean(form.vendor.company.trim()));
  drawPartyCard(
    marginX + partyW + colGap,
    labels.buyerHeading,
    buyerLines,
    Boolean(form.buyer.company.trim()),
  );
  drawPartyCard(
    marginX + (partyW + colGap) * 2,
    labels.shipToHeading,
    shipLines,
    !form.shipToSameAsBillTo && Boolean(form.shipTo.company.trim()),
  );
  y -= partyBoxH + 14;

  // --- 3. LINE ITEMS TABLE (with repeated headers across pages!) ---
  const colSkuW = Math.round(contentW * 0.12);
  const colQtyW = Math.round(contentW * 0.08);
  const colUnitW = Math.round(contentW * 0.075);
  const colPriceW = Math.round(contentW * 0.13);
  const colDiscW = Math.round(contentW * 0.08);
  const colTaxW = Math.round(contentW * 0.06);
  const colAmtW = Math.round(contentW * 0.14);
  const colDescW = contentW - (colSkuW + colQtyW + colUnitW + colPriceW + colDiscW + colTaxW + colAmtW);

  const cols = {
    sku: { x: marginX, w: colSkuW },
    desc: { x: marginX + colSkuW, w: colDescW },
    unit: { x: marginX + colSkuW + colDescW, w: colUnitW },
    qty: { x: marginX + colSkuW + colDescW + colUnitW, w: colQtyW },
    price: { x: marginX + colSkuW + colDescW + colUnitW + colQtyW, w: colPriceW },
    disc: { x: marginX + colSkuW + colDescW + colUnitW + colQtyW + colPriceW, w: colDiscW },
    tax: { x: marginX + colSkuW + colDescW + colUnitW + colQtyW + colPriceW + colDiscW, w: colTaxW },
    amt: {
      x: marginX + colSkuW + colDescW + colUnitW + colQtyW + colPriceW + colDiscW + colTaxW,
      w: colAmtW,
    },
  };

  const drawTextRight = (
    text: string,
    colX: number,
    colW: number,
    textY: number,
    size: number,
    bold: boolean,
    color: typeof inkPrimary,
  ) => {
    const f = bold ? fontBold : fontRegular;
    const w = f.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: colX + colW - 5 - w,
      y: textY,
      size,
      font: f,
      color,
    });
  };

  const drawTableHeader = () => {
    const hh = 20;
    page.drawRectangle({
      x: marginX,
      y: y - hh,
      width: contentW,
      height: hh,
      color: accent,
    });
    const ty = y - 13;
    const hs = 6.9;
    page.drawText(sanitizeWinAnsi(labels.colSku).toUpperCase(), {
      x: cols.sku.x + 5,
      y: ty,
      size: hs,
      font: fontBold,
      color: white,
    });
    page.drawText(sanitizeWinAnsi(labels.colDescription).toUpperCase(), {
      x: cols.desc.x + 5,
      y: ty,
      size: hs,
      font: fontBold,
      color: white,
    });
    page.drawText(sanitizeWinAnsi(labels.colUnit).toUpperCase(), {
      x: cols.unit.x + 4,
      y: ty,
      size: hs,
      font: fontBold,
      color: white,
    });
    drawTextRight(sanitizeWinAnsi(labels.colQty).toUpperCase(), cols.qty.x, cols.qty.w, ty, hs, true, white);
    drawTextRight(
      sanitizeWinAnsi(labels.colUnitPrice).toUpperCase(),
      cols.price.x,
      cols.price.w,
      ty,
      hs,
      true,
      white,
    );
    drawTextRight(
      sanitizeWinAnsi(labels.colDiscount).toUpperCase(),
      cols.disc.x,
      cols.disc.w,
      ty,
      hs,
      true,
      white,
    );
    const taxHdr = sanitizeWinAnsi(labels.colTax).toUpperCase();
    const taxHdrW = fontBold.widthOfTextAtSize(taxHdr, hs);
    page.drawText(taxHdr, {
      x: cols.tax.x + (cols.tax.w - taxHdrW) / 2,
      y: ty,
      size: hs,
      font: fontBold,
      color: white,
    });
    drawTextRight(
      sanitizeWinAnsi(labels.colAmount).toUpperCase(),
      cols.amt.x,
      cols.amt.w,
      ty,
      hs,
      true,
      white,
    );
    y -= hh;
  };

  ensureSpace(46);
  drawTableHeader();

  form.items.forEach((item, idx) => {
    const computed = totals.lines[idx];
    const descLines = wrapText(item.description.trim() || labels.notProvided, cols.desc.w - 10, 7.8, false);
    const skuLines = wrapText(item.sku.trim() || '-', cols.sku.w - 8, 7.2, false);
    const maxRowLines = Math.max(descLines.length, skuLines.length, 1);
    const rowH = Math.max(19, maxRowLines * 9.8 + 8);

    if (ensureSpace(rowH)) {
      drawTableHeader();
    }

    if (idx % 2 === 1) {
      page.drawRectangle({
        x: marginX,
        y: y - rowH,
        width: contentW,
        height: rowH,
        color: rowAlt,
      });
    }

    page.drawLine({
      start: { x: marginX, y: y - rowH },
      end: { x: pageW - marginX, y: y - rowH },
      thickness: 0.45,
      color: border,
      lineCap: LineCapStyle.Projecting,
    });

    const firstY = y - 12;

    let sy = firstY;
    skuLines.forEach((sl) => {
      page.drawText(sl, {
        x: cols.sku.x + 5,
        y: sy,
        size: 7.2,
        font: fontRegular,
        color: inkMuted,
      });
      sy -= 9.5;
    });

    let dy = firstY;
    descLines.forEach((dl) => {
      page.drawText(dl, {
        x: cols.desc.x + 5,
        y: dy,
        size: 7.8,
        font: fontRegular,
        color: inkPrimary,
      });
      dy -= 9.8;
    });

    page.drawText(sanitizeWinAnsi(unitLabels[item.unit] ?? item.unit), {
      x: cols.unit.x + 4,
      y: firstY,
      size: 7.4,
      font: fontRegular,
      color: inkBody,
    });

    drawTextRight(
      formatQuantity(computed ? computed.quantity : 0),
      cols.qty.x,
      cols.qty.w,
      firstY,
      7.7,
      false,
      inkPrimary,
    );
    drawTextRight(
      money(computed ? computed.unitPrice : 0),
      cols.price.x,
      cols.price.w,
      firstY,
      7.5,
      false,
      inkBody,
    );
    drawTextRight(
      computed && computed.discountPct > 0 ? `${computed.discountPct}%` : '-',
      cols.disc.x,
      cols.disc.w,
      firstY,
      7.4,
      false,
      inkMuted,
    );

    const taxMark = sanitizeWinAnsi(item.taxable ? labels.taxYes : labels.taxNo);
    const tmW = fontRegular.widthOfTextAtSize(taxMark, 7.1);
    page.drawText(taxMark, {
      x: cols.tax.x + (cols.tax.w - tmW) / 2,
      y: firstY,
      size: 7.1,
      font: fontRegular,
      color: item.taxable ? accent : inkMuted,
    });

    drawTextRight(
      money(computed ? computed.net : 0),
      cols.amt.x,
      cols.amt.w,
      firstY,
      7.8,
      true,
      inkPrimary,
    );

    y -= rowH;
  });

  // Table outer bottom border
  page.drawLine({
    start: { x: marginX, y },
    end: { x: pageW - marginX, y },
    thickness: 0.9,
    color: accent,
    lineCap: LineCapStyle.Projecting,
  });
  y -= 14;

  // --- 4. TOTALS SUMMARY + VENDOR NOTES SIDE BY SIDE ---
  const summaryRows: Array<{ label: string; value: string; muted?: boolean }> = [
    { label: labels.subtotalLabel, value: money(totals.grossSubtotal) },
  ];
  if (totals.discountTotal > 0) {
    summaryRows.push({
      label: labels.discountTotalLabel,
      value: `-${money(totals.discountTotal)}`,
    });
  }
  summaryRows.push({
    label: labels.taxableSubtotalLabel,
    value: money(totals.taxableSubtotal),
    muted: true,
  });
  summaryRows.push({
    label: `${labels.taxLabel} (${totals.taxRatePct}%)`,
    value: money(totals.taxAmount),
  });
  if (totals.shippingFee > 0) {
    summaryRows.push({ label: labels.shippingFeeLabel, value: money(totals.shippingFee) });
  }
  if (totals.otherFee > 0) {
    summaryRows.push({ label: labels.otherFeeLabel, value: money(totals.otherFee) });
  }

  const notesColW = Math.round(contentW * 0.54);
  const totalsColW = Math.round(contentW * 0.41);
  const totalsX = pageW - marginX - totalsColW;

  const vendorNoteLines = form.vendorNotes.trim()
    ? wrapText(form.vendorNotes.trim(), notesColW - 14, 7.5, false)
    : [];
  const deliveryNoteLines = form.deliveryInstructions.trim()
    ? wrapText(form.deliveryInstructions.trim(), notesColW - 14, 7.5, false)
    : [];

  const notesBlockH =
    (vendorNoteLines.length > 0 ? 15 + vendorNoteLines.length * 9.5 + 8 : 0) +
    (deliveryNoteLines.length > 0 ? 15 + deliveryNoteLines.length * 9.5 + 8 : 0);
  const totalsBlockH = summaryRows.length * 14 + 28;
  const sideBlockH = Math.max(notesBlockH, totalsBlockH);

  ensureSpace(sideBlockH + 8);
  const sideTopY = y;

  // Left: Vendor Notes & Delivery Instructions
  let ny = sideTopY;
  const drawNoteBox = (heading: string, lines: string[]) => {
    if (lines.length === 0) return;
    const h = 15 + lines.length * 9.5 + 6;
    page.drawRectangle({
      x: marginX,
      y: ny - h,
      width: notesColW,
      height: h,
      color: rowAlt,
      borderColor: border,
      borderWidth: 0.55,
    });
    page.drawText(sanitizeWinAnsi(heading).toUpperCase(), {
      x: marginX + 7,
      y: ny - 10.5,
      size: 6.7,
      font: fontBold,
      color: accent,
    });
    let ly = ny - 21;
    lines.forEach((line) => {
      if (line) {
        page.drawText(line, {
          x: marginX + 7,
          y: ly,
          size: 7.4,
          font: fontRegular,
          color: inkBody,
        });
      }
      ly -= 9.5;
    });
    ny -= h + 6;
  };

  drawNoteBox(labels.notesHeading, vendorNoteLines);
  drawNoteBox(labels.deliveryNotesHeading, deliveryNoteLines);

  // Right: Totals Table
  let ty = sideTopY;
  summaryRows.forEach((sr) => {
    page.drawText(sanitizeWinAnsi(sr.label), {
      x: totalsX + 6,
      y: ty - 10,
      size: sr.muted ? 7.3 : 7.9,
      font: fontRegular,
      color: sr.muted ? inkMuted : inkBody,
    });
    const f = sr.muted ? fontRegular : fontBold;
    const sz = sr.muted ? 7.3 : 7.9;
    const vw = f.widthOfTextAtSize(sr.value, sz);
    page.drawText(sr.value, {
      x: totalsX + totalsColW - 6 - vw,
      y: ty - 10,
      size: sz,
      font: f,
      color: sr.muted ? inkMuted : inkPrimary,
    });
    ty -= 14;
  });

  // Grand total banner
  const gtH = 22;
  page.drawRectangle({
    x: totalsX,
    y: ty - gtH,
    width: totalsColW,
    height: gtH,
    color: accent,
  });
  page.drawText(sanitizeWinAnsi(labels.grandTotalLabel).toUpperCase(), {
    x: totalsX + 8,
    y: ty - 14.2,
    size: 8.2,
    font: fontBold,
    color: white,
  });
  const gtVal = money(totals.grandTotal);
  const gtValW = fontBold.widthOfTextAtSize(gtVal, 10);
  page.drawText(gtVal, {
    x: totalsX + totalsColW - 8 - gtValW,
    y: ty - 14.5,
    size: 10,
    font: fontBold,
    color: white,
  });

  y = sideTopY - sideBlockH - 12;

  // --- 5. APPROVAL & AUTHORIZED SIGNATURES ---
  const sigBlockH = 74;
  ensureSpace(sigBlockH + 8);
  page.drawRectangle({
    x: marginX,
    y: y - 14,
    width: contentW,
    height: 14,
    color: tint,
  });
  page.drawLine({
    start: { x: marginX, y: y - 14 },
    end: { x: pageW - marginX, y: y - 14 },
    thickness: 0.75,
    color: accent,
    lineCap: LineCapStyle.Projecting,
  });
  page.drawText(sanitizeWinAnsi(labels.approvalsHeading).toUpperCase(), {
    x: marginX + 6,
    y: y - 10,
    size: 7,
    font: fontBold,
    color: accent,
  });

  const sigColGap = 16;
  const sigColW = (contentW - sigColGap * 2) / 3;
  const sigBaseY = y - 48;

  const drawSigField = (x: number, labelText: string, valueText: string, showDateLine: boolean) => {
    if (valueText) {
      page.drawText(sanitizeWinAnsi(valueText), {
        x: x + 2,
        y: sigBaseY + 6,
        size: 8.5,
        font: fontBold,
        color: inkPrimary,
      });
    }
    page.drawLine({
      start: { x, y: sigBaseY },
      end: { x: x + sigColW, y: sigBaseY },
      thickness: 0.75,
      color: inkMuted,
      lineCap: LineCapStyle.Butt,
    });
    page.drawText(sanitizeWinAnsi(labelText), {
      x,
      y: sigBaseY - 10,
      size: 6.9,
      font: fontBold,
      color: inkMuted,
    });
    if (showDateLine) {
      page.drawText(`${sanitizeWinAnsi(labels.signatureDateLabel)}: ______________`, {
        x,
        y: sigBaseY - 21,
        size: 6.9,
        font: fontRegular,
        color: inkMuted,
      });
    }
  };

  drawSigField(marginX, labels.requestedByLabel, form.requestedBy.trim(), true);
  drawSigField(marginX + sigColW + sigColGap, labels.approvedByLabel, form.approvedBy.trim(), true);
  drawSigField(marginX + (sigColW + sigColGap) * 2, labels.authorizedSigLabel, '', true);

  y -= sigBlockH + 8;

  // --- 6. TERMS & CONDITIONS ---
  const activeTerms = (form.customTerms.trim() || termsBodyText).trim();
  if (activeTerms) {
    const termsLines = wrapText(activeTerms, contentW - 8, 7.1, false);
    const termsH = 14 + termsLines.length * 9 + 6;
    ensureSpace(Math.min(termsH, 60));

    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageW - marginX, y },
      thickness: 0.5,
      color: border,
      lineCap: LineCapStyle.Projecting,
    });
    y -= 11;
    page.drawText(sanitizeWinAnsi(labels.termsHeading).toUpperCase(), {
      x: marginX,
      y,
      size: 6.9,
      font: fontBold,
      color: accent,
    });
    y -= 10;

    for (const line of termsLines) {
      if (ensureSpace(10)) {
        page.drawText(sanitizeWinAnsi(labels.termsHeading).toUpperCase(), {
          x: marginX,
          y,
          size: 6.9,
          font: fontBold,
          color: accent,
        });
        y -= 10;
      }
      if (line) {
        page.drawText(line, {
          x: marginX,
          y,
          size: 7.0,
          font: fontRegular,
          color: inkMuted,
        });
      }
      y -= 9;
    }
  }

  // --- 7. PAGE FOOTERS ---
  const totalPages = pages.length;
  const footNoteSafe = sanitizeWinAnsi(labels.footerNote);
  pages.forEach((p, idx) => {
    const footY = marginBottom - 12;
    p.drawLine({
      start: { x: marginX, y: footY + 11 },
      end: { x: pageW - marginX, y: footY + 11 },
      thickness: 0.45,
      color: border,
      lineCap: LineCapStyle.Projecting,
    });
    const noteLines = wrapText(footNoteSafe, contentW - 84, 6.4, false);
    if (noteLines[0]) {
      p.drawText(noteLines[0], {
        x: marginX,
        y: footY + 2,
        size: 6.4,
        font: fontItalic,
        color: inkMuted,
      });
    }
    const pageTxt = sanitizeWinAnsi(
      labels.pageLabel
        .replace('{page}', String(idx + 1))
        .replace('{total}', String(totalPages)),
    );
    const pw = fontRegular.widthOfTextAtSize(pageTxt, 7.0);
    p.drawText(pageTxt, {
      x: pageW - marginX - pw,
      y: footY + 2,
      size: 7.0,
      font: fontRegular,
      color: inkMuted,
    });
  });

  const bytes = await doc.save();
  return { bytes, pageCount: totalPages };
}
