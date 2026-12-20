import {
  formatMoney,
  parseHexColor,
  sanitizeForWinAnsi,
  type InvoiceInput,
  type InvoiceTotals,
  type ItemUnit,
} from './invoice';

export interface InvoicePdfLabels {
  title: string;
  invoiceNo: string;
  poNo: string;
  issueDate: string;
  dueDate: string;
  paymentTerms: string;
  paymentTermsName: string;
  statusText: string;
  from: string;
  billTo: string;
  taxId: string;
  description: string;
  qty: string;
  unit: string;
  rate: string;
  lineTotal: string;
  unitLabels: Record<ItemUnit, string>;
  subtotal: string;
  discount: string;
  shipping: string;
  grandTotal: string;
  amountPaid: string;
  balanceDue: string;
  overpaid: string;
  paymentInstructions: string;
  notes: string;
  taxExemptNote: string;
  defaultItem: string;
  pageOf: string;
}

export class InvoicePdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvoicePdfError';
  }
}

function wrapText(
  text: string,
  maxWidth: number,
  measure: (s: string) => number,
): string[] {
  const safe = sanitizeForWinAnsi(text);
  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
        while (measure(current) > maxWidth && current.length > 1) {
          let splitAt = current.length - 1;
          while (splitAt > 1 && measure(current.slice(0, splitAt)) > maxWidth) {
            splitAt -= 1;
          }
          lines.push(current.slice(0, splitAt));
          current = current.slice(splitAt);
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

export async function generateInvoicePdf(
  input: InvoiceInput,
  totals: InvoiceTotals,
  labels: InvoicePdfLabels,
): Promise<Uint8Array> {
  const parsed = parseHexColor(totals.accentHex);
  if (!parsed) {
    throw new InvoicePdfError('Invalid accent color.');
  }

  try {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const fontItalic = await doc.embedFont(StandardFonts.HelveticaOblique);

    const accent = rgb(parsed.r, parsed.g, parsed.b);
    const dark = rgb(0.09, 0.12, 0.17);
    const muted = rgb(0.37, 0.43, 0.51);
    const border = rgb(0.82, 0.85, 0.90);
    const tint = rgb(0.95, 0.97, 0.99);
    const stripe = rgb(0.98, 0.985, 0.995);
    const white = rgb(1, 1, 1);

    const theme = input.theme;
    const { width, height } = totals.paperDimensionsPt;
    const margin = 42;
    const contentWidth = width - margin * 2;
    const bottomLimit = margin + 40;

    let page = doc.addPage([width, height]);
    let y = height - margin;

    const clean = (s: string) => sanitizeForWinAnsi(s);
    const fmt = (val: number) =>
      clean(
        formatMoney(val, totals.currencySymbol, totals.currencyDecimals, totals.currencySuffix),
      );

    const drawFrameIfClassic = (targetPage: typeof page) => {
      if (theme === 'classic') {
        targetPage.drawRectangle({
          x: margin - 10,
          y: margin - 10,
          width: contentWidth + 20,
          height: height - margin * 2 + 20,
          borderColor: dark,
          borderWidth: 1,
        });
      }
    };

    const drawRightText = (
      text: string,
      rightX: number,
      posY: number,
      size: number,
      font: typeof fontRegular,
      color = dark,
    ) => {
      const safe = clean(text);
      const textWidth = font.widthOfTextAtSize(safe, size);
      page.drawText(safe, { x: rightX - textWidth, y: posY, size, font, color });
    };

    const addPage = () => {
      page = doc.addPage([width, height]);
      drawFrameIfClassic(page);
      y = height - margin;
    };

    const ensureSpace = (needed: number) => {
      if (y - needed < bottomLimit) {
        addPage();
      }
    };

    drawFrameIfClassic(page);

    // Header rendering per theme
    if (theme === 'modern') {
      const headerHeight = 68;
      page.drawRectangle({
        x: margin,
        y: y - headerHeight,
        width: contentWidth,
        height: headerHeight,
        color: accent,
      });

      page.drawText(clean(labels.title).toUpperCase(), {
        x: margin + 18,
        y: y - 34,
        size: 22,
        font: fontBold,
        color: white,
      });
      page.drawText(clean(labels.statusText).toUpperCase(), {
        x: margin + 18,
        y: y - 51,
        size: 8.5,
        font: fontBold,
        color: white,
      });

      drawRightText(
        `${labels.invoiceNo}: ${input.invoiceNumber || '-'}`,
        margin + contentWidth - 18,
        y - 28,
        10.5,
        fontBold,
        white,
      );
      const subMeta = input.poNumber.trim()
        ? `${labels.poNo}: ${input.poNumber.trim()}`
        : `${labels.paymentTerms}: ${labels.paymentTermsName}`;
      drawRightText(subMeta, margin + contentWidth - 18, y - 46, 9, fontRegular, white);

      y -= headerHeight + 18;
    } else if (theme === 'minimal') {
      page.drawText(clean(labels.title).toUpperCase(), {
        x: margin,
        y: y - 22,
        size: 26,
        font: fontBold,
        color: dark,
      });
      drawRightText(
        `${labels.invoiceNo}: ${input.invoiceNumber || '-'}`,
        margin + contentWidth,
        y - 14,
        11,
        fontBold,
        accent,
      );
      drawRightText(
        clean(labels.statusText).toUpperCase(),
        margin + contentWidth,
        y - 28,
        8.5,
        fontBold,
        muted,
      );
      y -= 38;
      page.drawRectangle({
        x: margin,
        y: y - 3,
        width: contentWidth,
        height: 3,
        color: accent,
      });
      y -= 20;
    } else {
      // Classic Ledger
      const boxH = 60;
      page.drawRectangle({
        x: margin,
        y: y - boxH,
        width: contentWidth,
        height: boxH,
        color: tint,
        borderColor: dark,
        borderWidth: 0.75,
      });
      const splitX = margin + contentWidth * 0.58;
      page.drawLine({
        start: { x: splitX, y },
        end: { x: splitX, y: y - boxH },
        thickness: 0.75,
        color: dark,
      });

      page.drawText(clean(labels.title).toUpperCase(), {
        x: margin + 14,
        y: y - 28,
        size: 20,
        font: fontBold,
        color: accent,
      });
      const senderTitle = input.sender.name.trim() || '-';
      page.drawText(clean(senderTitle).slice(0, 48), {
        x: margin + 14,
        y: y - 45,
        size: 9.5,
        font: fontRegular,
        color: muted,
      });

      page.drawText(clean(`${labels.invoiceNo}: ${input.invoiceNumber || '-'}`), {
        x: splitX + 12,
        y: y - 20,
        size: 9.5,
        font: fontBold,
        color: dark,
      });
      page.drawText(clean(`${labels.issueDate}: ${input.issueDate || '-'}`), {
        x: splitX + 12,
        y: y - 34,
        size: 8.5,
        font: fontRegular,
        color: dark,
      });
      page.drawText(clean(`${labels.dueDate}: ${input.dueDate || '-'}`), {
        x: splitX + 12,
        y: y - 48,
        size: 8.5,
        font: fontBold,
        color: accent,
      });

      y -= boxH + 16;
    }

    // Metadata strip (for modern & minimal, plus PO/terms/status for classic)
    const metaItems: { label: string; value: string }[] = [
      { label: labels.issueDate, value: input.issueDate || '-' },
      { label: labels.dueDate, value: input.dueDate || '-' },
      { label: labels.paymentTerms, value: labels.paymentTermsName },
    ];
    if (input.poNumber.trim()) {
      metaItems.push({ label: labels.poNo, value: input.poNumber.trim() });
    }
    if (theme === 'classic') {
      metaItems.push({ label: labels.amountPaid, value: fmt(totals.amountPaid) });
    }

    const metaCellW = contentWidth / metaItems.length;
    const metaStripH = 34;
    if (theme !== 'minimal') {
      page.drawRectangle({
        x: margin,
        y: y - metaStripH,
        width: contentWidth,
        height: metaStripH,
        color: theme === 'modern' ? tint : white,
        borderColor: theme === 'classic' ? dark : border,
        borderWidth: 0.6,
      });
    }
    for (let i = 0; i < metaItems.length; i += 1) {
      const m = metaItems[i];
      const cellX = margin + i * metaCellW;
      if (i > 0 && theme === 'classic') {
        page.drawLine({
          start: { x: cellX, y },
          end: { x: cellX, y: y - metaStripH },
          thickness: 0.5,
          color: border,
        });
      }
      page.drawText(clean(m.label).toUpperCase(), {
        x: cellX + (theme === 'minimal' ? 0 : 8),
        y: y - 12,
        size: 7,
        font: fontBold,
        color: muted,
      });
      page.drawText(clean(m.value), {
        x: cellX + (theme === 'minimal' ? 0 : 8),
        y: y - 26,
        size: 9.2,
        font: fontBold,
        color: dark,
      });
    }
    y -= metaStripH + 14;
    if (theme === 'minimal') {
      page.drawLine({
        start: { x: margin, y: y + 8 },
        end: { x: margin + contentWidth, y: y + 8 },
        thickness: 0.6,
        color: border,
      });
    }

    // Sender & Client columns
    const colGap = 20;
    const colWidth = (contentWidth - colGap) / 2;
    const drawPartyBlock = (
      label: string,
      party: InvoiceInput['sender'],
      startX: number,
    ): number => {
      let localY = y;
      page.drawText(clean(label).toUpperCase(), {
        x: startX,
        y: localY,
        size: 8,
        font: fontBold,
        color: accent,
      });
      localY -= 14;
      const nameText = party.name.trim() || '-';
      const nameLines = wrapText(nameText, colWidth, (s) => fontBold.widthOfTextAtSize(s, 10.5));
      for (const line of nameLines) {
        page.drawText(line, { x: startX, y: localY, size: 10.5, font: fontBold, color: dark });
        localY -= 13;
      }
      const details: string[] = [party.address, party.email, party.phone].filter(
        (v: string) => v.trim().length > 0,
      );
      if (party.taxId.trim()) {
        details.push(`${labels.taxId}: ${party.taxId.trim()}`);
      }
      for (const detail of details) {
        const dLines = wrapText(detail, colWidth, (s) => fontRegular.widthOfTextAtSize(s, 8.8));
        for (const line of dLines) {
          page.drawText(line, { x: startX, y: localY, size: 8.8, font: fontRegular, color: muted });
          localY -= 11.5;
        }
      }
      return localY;
    };

    const senderEndY = drawPartyBlock(labels.from, input.sender, margin);
    const clientEndY = drawPartyBlock(labels.billTo, input.client, margin + colWidth + colGap);
    y = Math.min(senderEndY, clientEndY) - 16;

    // Table geometry
    const colDescX = margin + 8;
    const colDescW = contentWidth * 0.44;
    const colQtyEdge = margin + contentWidth * 0.50;
    const colQtyRight = margin + contentWidth * 0.59;
    const colUnitCenter = margin + contentWidth * 0.655;
    const colUnitEdge = margin + contentWidth * 0.61;
    const colRateEdge = margin + contentWidth * 0.70;
    const colRateRight = margin + contentWidth * 0.835;
    const colTotalEdge = margin + contentWidth * 0.845;
    const colTotalRight = margin + contentWidth - 8;

    const drawClassicVerticals = (topY: number, bottomY: number) => {
      if (theme !== 'classic') return;
      for (const xPos of [margin, colQtyEdge, colUnitEdge, colRateEdge, colTotalEdge, margin + contentWidth]) {
        page.drawLine({
          start: { x: xPos, y: topY },
          end: { x: xPos, y: bottomY },
          thickness: 0.5,
          color: dark,
        });
      }
    };

    const drawTableHeader = () => {
      const headerH = 23;
      if (theme === 'modern') {
        page.drawRectangle({
          x: margin,
          y: y - headerH,
          width: contentWidth,
          height: headerH,
          color: tint,
          borderColor: border,
          borderWidth: 0.5,
        });
      } else if (theme === 'classic') {
        page.drawRectangle({
          x: margin,
          y: y - headerH,
          width: contentWidth,
          height: headerH,
          color: accent,
        });
        drawClassicVerticals(y, y - headerH);
      } else {
        page.drawLine({
          start: { x: margin, y: y - headerH },
          end: { x: margin + contentWidth, y: y - headerH },
          thickness: 1.2,
          color: dark,
        });
      }

      const textY = y - 15;
      const headColor = theme === 'classic' ? white : theme === 'modern' ? accent : dark;
      page.drawText(clean(labels.description).toUpperCase(), {
        x: colDescX,
        y: textY,
        size: 8,
        font: fontBold,
        color: headColor,
      });
      drawRightText(clean(labels.qty).toUpperCase(), colQtyRight, textY, 8, fontBold, headColor);
      const unitHead = clean(labels.unit).toUpperCase();
      const unitHeadW = fontBold.widthOfTextAtSize(unitHead, 8);
      page.drawText(unitHead, {
        x: colUnitCenter - unitHeadW / 2,
        y: textY,
        size: 8,
        font: fontBold,
        color: headColor,
      });
      drawRightText(clean(labels.rate).toUpperCase(), colRateRight, textY, 8, fontBold, headColor);
      drawRightText(
        clean(labels.lineTotal).toUpperCase(),
        colTotalRight,
        textY,
        8,
        fontBold,
        headColor,
      );
      y -= headerH;
    };

    drawTableHeader();

    for (let i = 0; i < totals.items.length; i += 1) {
      const item = totals.items[i];
      const exemptSuffix =
        !item.taxable && input.taxPercent > 0 && totals.hasMixedTaxability ? ' *' : '';
      const rawDesc = (item.description.trim() || labels.defaultItem) + exemptSuffix;
      const descLines = wrapText(rawDesc, colDescW - 10, (s) => fontRegular.widthOfTextAtSize(s, 9.2));
      const rowHeight = Math.max(24, descLines.length * 12.5 + 10);

      if (y - rowHeight < bottomLimit) {
        addPage();
        drawTableHeader();
      }

      if (theme === 'modern' && i % 2 === 1) {
        page.drawRectangle({
          x: margin,
          y: y - rowHeight,
          width: contentWidth,
          height: rowHeight,
          color: stripe,
        });
      }

      let lineY = y - 15;
      for (const line of descLines) {
        page.drawText(line, {
          x: colDescX,
          y: lineY,
          size: 9.2,
          font: fontRegular,
          color: dark,
        });
        lineY -= 12.5;
      }

      const numY = y - 15;
      drawRightText(String(item.qty), colQtyRight, numY, 9.2, fontRegular, dark);
      const unitStr = clean(labels.unitLabels[item.unit]);
      const unitStrW = fontRegular.widthOfTextAtSize(unitStr, 8.6);
      page.drawText(unitStr, {
        x: colUnitCenter - unitStrW / 2,
        y: numY,
        size: 8.6,
        font: fontRegular,
        color: muted,
      });
      drawRightText(fmt(item.rate), colRateRight, numY, 9.2, fontRegular, dark);
      drawRightText(fmt(item.lineTotal), colTotalRight, numY, 9.2, fontBold, dark);

      const rowTop = y;
      y -= rowHeight;
      drawClassicVerticals(rowTop, y);
      page.drawLine({
        start: { x: margin, y },
        end: { x: margin + contentWidth, y },
        thickness: theme === 'classic' ? 0.6 : 0.5,
        color: theme === 'classic' ? dark : border,
      });
    }

    if (input.taxPercent > 0 && totals.hasMixedTaxability) {
      y -= 12;
      page.drawText(clean(labels.taxExemptNote), {
        x: margin,
        y,
        size: 7.8,
        font: fontItalic,
        color: muted,
      });
    }

    y -= 20;

    // Totals block
    const summaryWidth = Math.min(255, contentWidth * 0.5);
    const summaryX = margin + contentWidth - summaryWidth;
    const labelX = summaryX + 10;
    const valueRight = margin + contentWidth - 10;

    const totalRows: {
      label: string;
      value: string;
      bold?: boolean;
      highlight?: boolean;
    }[] = [{ label: labels.subtotal, value: fmt(totals.subtotal) }];

    if (totals.discountAmount > 0) {
      const discLabel =
        input.discountType === 'percent'
          ? `${labels.discount} (${input.discountValue}%)`
          : labels.discount;
      totalRows.push({ label: discLabel, value: `-${fmt(totals.discountAmount)}` });
    }
    if (input.taxPercent > 0) {
      totalRows.push({
        label: `${totals.taxLabel} (${input.taxPercent}%)`,
        value: fmt(totals.taxAmount),
      });
    }
    if (totals.shipping > 0) {
      totalRows.push({ label: labels.shipping, value: fmt(totals.shipping) });
    }
    totalRows.push({ label: labels.grandTotal, value: fmt(totals.grandTotal), bold: true });
    if (totals.amountPaid > 0) {
      totalRows.push({ label: labels.amountPaid, value: `-${fmt(totals.amountPaid)}` });
    }
    if (totals.overpaidAmount > 0) {
      totalRows.push({
        label: labels.overpaid,
        value: fmt(totals.overpaidAmount),
        bold: true,
        highlight: true,
      });
    } else {
      totalRows.push({
        label: labels.balanceDue,
        value: fmt(totals.balanceDue),
        bold: true,
        highlight: true,
      });
    }

    const totalsStartY = y;
    const estTotalsH = totalRows.reduce((sum, r) => sum + (r.highlight ? 26 : 18), 0);
    ensureSpace(estTotalsH + 24);

    let ty = y === totalsStartY ? totalsStartY : y;

    // Optional left-side Payment Instructions alongside totals on modern/minimal if it fits
    const leftBlockW = contentWidth - summaryWidth - 20;
    let leftEndY = ty;
    if (input.paymentInstructions.trim() && leftBlockW > 140) {
      const payLines = wrapText(
        input.paymentInstructions.trim(),
        leftBlockW - 14,
        (s) => fontRegular.widthOfTextAtSize(s, 8.6),
      );
      const boxH = Math.max(42, payLines.length * 11.5 + 22);
      if (ty - boxH >= bottomLimit) {
        page.drawRectangle({
          x: margin,
          y: ty - boxH,
          width: leftBlockW,
          height: boxH,
          color: theme === 'minimal' ? white : tint,
          borderColor: theme === 'classic' ? dark : border,
          borderWidth: 0.6,
        });
        page.drawText(clean(labels.paymentInstructions).toUpperCase(), {
          x: margin + 9,
          y: ty - 13,
          size: 7.4,
          font: fontBold,
          color: accent,
        });
        let py = ty - 25;
        for (const line of payLines) {
          page.drawText(line, { x: margin + 9, y: py, size: 8.6, font: fontRegular, color: dark });
          py -= 11.5;
        }
        leftEndY = ty - boxH;
      }
    }

    const totalsTopY = ty;
    for (const row of totalRows) {
      const rowH = row.highlight ? 26 : 18;
      if (row.highlight) {
        if (theme === 'minimal') {
          page.drawLine({
            start: { x: summaryX, y: ty },
            end: { x: summaryX + summaryWidth, y: ty },
            thickness: 1.5,
            color: accent,
          });
          page.drawRectangle({
            x: summaryX,
            y: ty - rowH,
            width: summaryWidth,
            height: rowH,
            color: tint,
          });
        } else {
          page.drawRectangle({
            x: summaryX,
            y: ty - rowH,
            width: summaryWidth,
            height: rowH,
            color: accent,
          });
        }
      }
      const textColor = row.highlight && theme !== 'minimal' ? white : dark;
      const font = row.bold ? fontBold : fontRegular;
      const fontSize = row.highlight ? 10.5 : 9;
      const baseline = row.highlight ? ty - 16.5 : ty - 12.5;
      page.drawText(clean(row.label), {
        x: labelX,
        y: baseline,
        size: fontSize,
        font,
        color: textColor,
      });
      drawRightText(row.value, valueRight, baseline, fontSize, font, textColor);
      ty -= rowH;
    }

    if (theme === 'classic') {
      page.drawRectangle({
        x: summaryX,
        y: ty,
        width: summaryWidth,
        height: totalsTopY - ty,
        borderColor: dark,
        borderWidth: 0.75,
      });
    }

    y = Math.min(ty, leftEndY) - 22;

    // Fallback payment instructions if narrow layout didn't draw alongside totals
    if (input.paymentInstructions.trim() && leftBlockW <= 140) {
      const payLines = wrapText(
        input.paymentInstructions.trim(),
        contentWidth,
        (s) => fontRegular.widthOfTextAtSize(s, 9),
      );
      ensureSpace(payLines.length * 12 + 24);
      page.drawText(clean(labels.paymentInstructions).toUpperCase(), {
        x: margin,
        y,
        size: 8,
        font: fontBold,
        color: accent,
      });
      y -= 13;
      for (const line of payLines) {
        page.drawText(line, { x: margin, y, size: 9, font: fontRegular, color: dark });
        y -= 12;
      }
      y -= 14;
    }

    // Notes block
    if (input.notes.trim()) {
      const noteLines = wrapText(
        input.notes.trim(),
        contentWidth,
        (s) => fontRegular.widthOfTextAtSize(s, 8.8),
      );
      ensureSpace(noteLines.length * 12 + 24);
      page.drawText(clean(labels.notes).toUpperCase(), {
        x: margin,
        y,
        size: 8,
        font: fontBold,
        color: accent,
      });
      y -= 13;
      for (const line of noteLines) {
        page.drawText(line, { x: margin, y, size: 8.8, font: fontRegular, color: muted });
        y -= 12;
      }
    }

    // Page numbers footer
    const pages = doc.getPages();
    for (let idx = 0; idx < pages.length; idx += 1) {
      const p = pages[idx];
      const footerText = clean(
        labels.pageOf
          .replace('{page}', String(idx + 1))
          .replace('{total}', String(pages.length)),
      );
      const fw = fontRegular.widthOfTextAtSize(footerText, 8);
      p.drawText(footerText, {
        x: margin + contentWidth - fw,
        y: margin - 2,
        size: 8,
        font: fontRegular,
        color: muted,
      });
    }

    return await doc.save();
  } catch (err) {
    throw new InvoicePdfError(
      err instanceof Error ? err.message : 'Failed to generate invoice PDF.',
    );
  }
}
