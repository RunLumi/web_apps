import {
  formatMoney,
  parseHexColor,
  sanitizeForWinAnsi,
  type ReceiptInput,
  type ReceiptTotals,
} from './receipt';

export interface ReceiptPdfLabels {
  title: string;
  receiptNo: string;
  date: string;
  paymentMethod: string;
  paymentMethodName: string;
  receivedBy: string;
  receivedFrom: string;
  description: string;
  qty: string;
  unitPrice: string;
  lineTotal: string;
  subtotal: string;
  discount: string;
  tax: string;
  grandTotal: string;
  amountPaid: string;
  balanceDue: string;
  changeDue: string;
  paidInFull: string;
  amountInWords: string;
  notes: string;
  signature: string;
  defaultItem: string;
}

export class ReceiptPdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReceiptPdfError';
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
        // Split very long unbroken words if needed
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

export async function generateReceiptPdf(
  input: ReceiptInput,
  totals: ReceiptTotals,
  labels: ReceiptPdfLabels,
): Promise<Uint8Array> {
  const parsed = parseHexColor(totals.accentHex);
  if (!parsed) {
    throw new ReceiptPdfError('Invalid accent color.');
  }

  try {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const accent = rgb(parsed.r, parsed.g, parsed.b);
    const dark = rgb(0.11, 0.14, 0.19);
    const muted = rgb(0.39, 0.45, 0.52);
    const border = rgb(0.84, 0.87, 0.91);
    const tint = rgb(0.95, 0.97, 0.99);
    const white = rgb(1, 1, 1);

    const { width, height } = totals.paperDimensionsPt;
    const margin = 44;
    const contentWidth = width - margin * 2;
    const bottomLimit = margin + 40;

    let page = doc.addPage([width, height]);
    let y = height - margin;

    const clean = (s: string) => sanitizeForWinAnsi(s);
    const fmt = (val: number) =>
      clean(
        formatMoney(val, totals.currencySymbol, totals.currencyDecimals, totals.currencySuffix),
      );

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

    const ensureSpace = (needed: number) => {
      if (y - needed < bottomLimit) {
        page = doc.addPage([width, height]);
        y = height - margin;
      }
    };

    // Accent header bar
    const headerHeight = 62;
    page.drawRectangle({
      x: margin,
      y: y - headerHeight,
      width: contentWidth,
      height: headerHeight,
      color: accent,
    });

    page.drawText(clean(labels.title).toUpperCase(), {
      x: margin + 18,
      y: y - 30,
      size: 20,
      font: fontBold,
      color: white,
    });

    const metaLine1 = `${labels.receiptNo}: ${input.receiptNumber || '-'}`;
    const metaLine2 = `${labels.date}: ${input.date || '-'}  |  ${labels.paymentMethod}: ${labels.paymentMethodName}`;
    drawRightText(metaLine1, margin + contentWidth - 18, y - 26, 10, fontBold, white);
    drawRightText(metaLine2, margin + contentWidth - 18, y - 43, 9, fontRegular, white);

    y -= headerHeight + 22;

    // Seller & Buyer columns
    const colGap = 20;
    const colWidth = (contentWidth - colGap) / 2;
    const drawPartyBlock = (label: string, party: ReceiptInput['seller'], startX: number): number => {
      let localY = y;
      page.drawText(clean(label).toUpperCase(), {
        x: startX,
        y: localY,
        size: 8.5,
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
      const details = [party.address, party.phone, party.email].filter((v) => v.trim().length > 0);
      for (const detail of details) {
        const dLines = wrapText(detail, colWidth, (s) => fontRegular.widthOfTextAtSize(s, 9));
        for (const line of dLines) {
          page.drawText(line, { x: startX, y: localY, size: 9, font: fontRegular, color: muted });
          localY -= 12;
        }
      }
      return localY;
    };

    const sellerEndY = drawPartyBlock(labels.receivedBy, input.seller, margin);
    const buyerEndY = drawPartyBlock(labels.receivedFrom, input.buyer, margin + colWidth + colGap);
    y = Math.min(sellerEndY, buyerEndY) - 14;

    // Divider line
    page.drawLine({
      start: { x: margin, y },
      end: { x: margin + contentWidth, y },
      thickness: 0.75,
      color: border,
    });
    y -= 18;

    // Table header coordinates
    const colDescX = margin + 8;
    const colDescW = contentWidth * 0.50;
    const colQtyRight = margin + contentWidth * 0.64;
    const colPriceRight = margin + contentWidth * 0.82;
    const colTotalRight = margin + contentWidth - 8;

    const drawTableHeader = () => {
      page.drawRectangle({
        x: margin,
        y: y - 22,
        width: contentWidth,
        height: 22,
        color: tint,
        borderColor: border,
        borderWidth: 0.5,
      });
      const textY = y - 15;
      page.drawText(clean(labels.description).toUpperCase(), {
        x: colDescX,
        y: textY,
        size: 8.5,
        font: fontBold,
        color: accent,
      });
      drawRightText(clean(labels.qty).toUpperCase(), colQtyRight, textY, 8.5, fontBold, accent);
      drawRightText(
        clean(labels.unitPrice).toUpperCase(),
        colPriceRight,
        textY,
        8.5,
        fontBold,
        accent,
      );
      drawRightText(
        clean(labels.lineTotal).toUpperCase(),
        colTotalRight,
        textY,
        8.5,
        fontBold,
        accent,
      );
      y -= 22;
    };

    drawTableHeader();

    // Line items
    for (let i = 0; i < totals.items.length; i += 1) {
      const item = totals.items[i];
      const desc = item.description.trim() || labels.defaultItem;
      const descLines = wrapText(desc, colDescW - 10, (s) => fontRegular.widthOfTextAtSize(s, 9.5));
      const rowHeight = Math.max(24, descLines.length * 13 + 10);

      if (y - rowHeight < bottomLimit) {
        page = doc.addPage([width, height]);
        y = height - margin;
        drawTableHeader();
      }

      if (i % 2 === 1) {
        page.drawRectangle({
          x: margin,
          y: y - rowHeight,
          width: contentWidth,
          height: rowHeight,
          color: rgb(0.985, 0.99, 0.996),
        });
      }

      let lineY = y - 15;
      for (const line of descLines) {
        page.drawText(line, {
          x: colDescX,
          y: lineY,
          size: 9.5,
          font: fontRegular,
          color: dark,
        });
        lineY -= 13;
      }

      const numY = y - 15;
      drawRightText(String(item.qty), colQtyRight, numY, 9.5, fontRegular, dark);
      drawRightText(fmt(item.unitPrice), colPriceRight, numY, 9.5, fontRegular, dark);
      drawRightText(fmt(item.lineTotal), colTotalRight, numY, 9.5, fontBold, dark);

      y -= rowHeight;
      page.drawLine({
        start: { x: margin, y },
        end: { x: margin + contentWidth, y },
        thickness: 0.5,
        color: border,
      });
    }

    y -= 18;

    // Totals block
    const summaryWidth = Math.min(250, contentWidth * 0.52);
    const summaryX = margin + contentWidth - summaryWidth;
    const labelX = summaryX + 10;
    const valueRight = margin + contentWidth - 10;

    const totalRows: { label: string; value: string; bold?: boolean; highlight?: boolean }[] = [
      { label: labels.subtotal, value: fmt(totals.subtotal) },
    ];
    if (totals.discountAmount > 0) {
      const discLabel =
        input.discountType === 'percent'
          ? `${labels.discount} (${input.discountValue}%)`
          : labels.discount;
      totalRows.push({ label: discLabel, value: `-${fmt(totals.discountAmount)}` });
    }
    if (input.taxPercent > 0) {
      totalRows.push({ label: `${labels.tax} (${input.taxPercent}%)`, value: fmt(totals.taxAmount) });
    }
    totalRows.push({
      label: labels.grandTotal,
      value: fmt(totals.grandTotal),
      bold: true,
      highlight: true,
    });
    totalRows.push({ label: labels.amountPaid, value: fmt(totals.amountPaid) });
    if (totals.balanceDue > 0) {
      totalRows.push({ label: labels.balanceDue, value: fmt(totals.balanceDue), bold: true });
    } else if (totals.changeDue > 0) {
      totalRows.push({ label: labels.changeDue, value: fmt(totals.changeDue), bold: true });
    } else {
      totalRows.push({ label: labels.paidInFull, value: fmt(0), bold: true });
    }

    ensureSpace(totalRows.length * 20 + 60);

    for (const row of totalRows) {
      const rowH = row.highlight ? 26 : 19;
      if (row.highlight) {
        page.drawRectangle({
          x: summaryX,
          y: y - rowH + 6,
          width: summaryWidth,
          height: rowH,
          color: accent,
        });
      }
      const textColor = row.highlight ? white : dark;
      const font = row.bold ? fontBold : fontRegular;
      const fontSize = row.highlight ? 11 : 9.5;
      const baseline = row.highlight ? y - 10 : y - 6;

      page.drawText(clean(row.label), { x: labelX, y: baseline, size: fontSize, font, color: textColor });
      drawRightText(row.value, valueRight, baseline, fontSize, font, textColor);
      y -= rowH;
    }

    y -= 16;

    // Amount in words box
    const wordsLines = wrapText(
      totals.amountInWords,
      contentWidth - 24,
      (s) => fontBold.widthOfTextAtSize(s, 9.5),
    );
    const wordsBoxH = Math.max(36, wordsLines.length * 13 + 22);
    ensureSpace(wordsBoxH + 20);
    page.drawRectangle({
      x: margin,
      y: y - wordsBoxH,
      width: contentWidth,
      height: wordsBoxH,
      color: tint,
      borderColor: border,
      borderWidth: 0.75,
    });
    page.drawText(clean(labels.amountInWords).toUpperCase(), {
      x: margin + 12,
      y: y - 13,
      size: 7.5,
      font: fontBold,
      color: accent,
    });
    let wy = y - 26;
    for (const line of wordsLines) {
      page.drawText(line, { x: margin + 12, y: wy, size: 9.5, font: fontBold, color: dark });
      wy -= 13;
    }
    y -= wordsBoxH + 18;

    // Optional notes
    if (input.notes.trim()) {
      const noteLines = wrapText(
        input.notes.trim(),
        contentWidth,
        (s) => fontRegular.widthOfTextAtSize(s, 9),
      );
      ensureSpace(noteLines.length * 12 + 30);
      page.drawText(clean(labels.notes).toUpperCase(), {
        x: margin,
        y,
        size: 8,
        font: fontBold,
        color: accent,
      });
      y -= 13;
      for (const line of noteLines) {
        page.drawText(line, { x: margin, y, size: 9, font: fontRegular, color: muted });
        y -= 12;
      }
      y -= 18;
    }

    // Signature line
    ensureSpace(50);
    y = Math.min(y, Math.max(bottomLimit + 30, y - 18));
    const sigWidth = 200;
    page.drawLine({
      start: { x: margin + contentWidth - sigWidth, y },
      end: { x: margin + contentWidth, y },
      thickness: 0.75,
      color: muted,
    });
    page.drawText(clean(labels.signature), {
      x: margin + contentWidth - sigWidth,
      y: y - 13,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });

    return await doc.save();
  } catch (err) {
    throw new ReceiptPdfError(
      err instanceof Error ? err.message : 'Failed to generate receipt PDF.',
    );
  }
}
