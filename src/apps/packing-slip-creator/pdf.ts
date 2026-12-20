import {
  formatAddressLines,
  formatWeight,
  sanitizeForWinAnsi,
  type PackingInput,
  type PackingTotals,
} from './packing';

export interface PackingPdfLabels {
  slipTitle: string;
  orderNo: string;
  shipDate: string;
  carrier: string;
  carrierName: string;
  trackingNo: string;
  packageNo: string;
  shipFrom: string;
  shipTo: string;
  sku: string;
  description: string;
  ordered: string;
  shipped: string;
  backordered: string;
  weight: string;
  totalOrdered: string;
  totalShipped: string;
  totalBackordered: string;
  totalWeight: string;
  notes: string;
  defaultItem: string;
  thankYou: string;
  labelWeight: string;
  labelOrderRef: string;
  labelTrackingRef: string;
  labelNoBarcodeNote: string;
}

export class PackingPdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PackingPdfError';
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

export async function generatePackingPdf(
  input: PackingInput,
  totals: PackingTotals,
  labels: PackingPdfLabels,
): Promise<Uint8Array> {
  try {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const fontMonoBold = await doc.embedFont(StandardFonts.CourierBold);

    const black = rgb(0.06, 0.09, 0.14);
    const slate = rgb(0.16, 0.22, 0.31);
    const muted = rgb(0.39, 0.45, 0.52);
    const border = rgb(0.8, 0.84, 0.88);
    const tint = rgb(0.95, 0.96, 0.98);
    const zebra = rgb(0.98, 0.985, 0.992);
    const white = rgb(1, 1, 1);

    const clean = (s: string) => sanitizeForWinAnsi(s);

    const drawRightText = (
      targetPage: ReturnType<typeof doc.addPage>,
      text: string,
      rightX: number,
      posY: number,
      size: number,
      font: typeof fontRegular,
      color = black,
    ) => {
      const safe = clean(text);
      const w = font.widthOfTextAtSize(safe, size);
      targetPage.drawText(safe, { x: rightX - w, y: posY, size, font, color });
    };

    // 1. Packing Slip page(s) — Letter or A4
    if (input.mode === 'slip' || input.mode === 'both') {
      const { width, height } = totals.pageDimensionsPt.slip;
      const margin = 42;
      const contentWidth = width - margin * 2;
      const bottomLimit = margin + 44;

      let page = doc.addPage([width, height]);
      let y = height - margin;

      const drawSlipFooter = (targetPage: ReturnType<typeof doc.addPage>) => {
        targetPage.drawLine({
          start: { x: margin, y: margin + 22 },
          end: { x: margin + contentWidth, y: margin + 22 },
          thickness: 0.6,
          color: border,
        });
        targetPage.drawText(clean(labels.thankYou), {
          x: margin,
          y: margin + 8,
          size: 8.5,
          font: fontRegular,
          color: muted,
        });
        if (input.packageNumber.trim()) {
          drawRightText(
            targetPage,
            `${labels.packageNo}: ${input.packageNumber.trim()}`,
            margin + contentWidth,
            margin + 8,
            8.5,
            fontBold,
            muted,
          );
        }
      };

      // Header band
      const headerHeight = 68;
      page.drawRectangle({
        x: margin,
        y: y - headerHeight,
        width: contentWidth,
        height: headerHeight,
        color: slate,
      });

      page.drawText(clean(labels.slipTitle).toUpperCase(), {
        x: margin + 16,
        y: y - 30,
        size: 19,
        font: fontBold,
        color: white,
      });

      const subLeft = `${labels.carrier}: ${labels.carrierName}${input.packageNumber.trim() ? `  |  ${labels.packageNo}: ${input.packageNumber.trim()}` : ''}`;
      page.drawText(clean(subLeft), {
        x: margin + 16,
        y: y - 49,
        size: 8.5,
        font: fontRegular,
        color: white,
      });

      drawRightText(
        page,
        `${labels.orderNo}: ${input.orderNumber.trim() || '-'}`,
        margin + contentWidth - 16,
        y - 25,
        10.5,
        fontBold,
        white,
      );
      drawRightText(
        page,
        `${labels.shipDate}: ${input.shipDate.trim() || '-'}`,
        margin + contentWidth - 16,
        y - 41,
        8.5,
        fontRegular,
        white,
      );
      if (input.trackingNumber.trim()) {
        drawRightText(
          page,
          `${labels.trackingNo}: ${input.trackingNumber.trim()}`,
          margin + contentWidth - 16,
          y - 54,
          8.5,
          fontRegular,
          white,
        );
      }

      y -= headerHeight + 22;

      // Ship From / Ship To columns
      const colGap = 22;
      const colW = (contentWidth - colGap) / 2;

      const drawAddressColumn = (
        heading: string,
        lines: string[],
        startX: number,
      ): number => {
        let ly = y;
        page.drawText(clean(heading).toUpperCase(), {
          x: startX,
          y: ly,
          size: 8,
          font: fontBold,
          color: slate,
        });
        ly -= 14;
        const effectiveLines = lines.length > 0 ? lines : ['-'];
        for (let i = 0; i < effectiveLines.length; i += 1) {
          const isFirst = i === 0;
          const font = isFirst ? fontBold : fontRegular;
          const size = isFirst ? 10 : 9;
          const color = isFirst ? black : muted;
          const wrapped = wrapText(effectiveLines[i], colW, (s) => font.widthOfTextAtSize(s, size));
          for (const line of wrapped) {
            page.drawText(line, { x: startX, y: ly, size, font, color });
            ly -= isFirst ? 13 : 12;
          }
        }
        return ly;
      };

      const fromEndY = drawAddressColumn(labels.shipFrom, formatAddressLines(input.shipFrom), margin);
      const toEndY = drawAddressColumn(
        labels.shipTo,
        formatAddressLines(input.shipTo),
        margin + colW + colGap,
      );
      y = Math.min(fromEndY, toEndY) - 16;

      // Table column positions
      const colSkuX = margin + 6;
      const colSkuW = contentWidth * 0.16;
      const colDescX = colSkuX + colSkuW + 6;
      const colDescW = contentWidth * 0.34;
      const colOrdR = margin + contentWidth * 0.63;
      const colShpR = margin + contentWidth * 0.74;
      const colBckR = margin + contentWidth * 0.85;
      const colWtR = margin + contentWidth - 6;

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
        const ty = y - 14.5;
        page.drawText(clean(labels.sku).toUpperCase(), {
          x: colSkuX,
          y: ty,
          size: 7.5,
          font: fontBold,
          color: slate,
        });
        page.drawText(clean(labels.description).toUpperCase(), {
          x: colDescX,
          y: ty,
          size: 7.5,
          font: fontBold,
          color: slate,
        });
        drawRightText(page, clean(labels.ordered).toUpperCase(), colOrdR, ty, 7.5, fontBold, slate);
        drawRightText(page, clean(labels.shipped).toUpperCase(), colShpR, ty, 7.5, fontBold, slate);
        drawRightText(
          page,
          clean(labels.backordered).toUpperCase(),
          colBckR,
          ty,
          7.5,
          fontBold,
          slate,
        );
        drawRightText(page, clean(labels.weight).toUpperCase(), colWtR, ty, 7.5, fontBold, slate);
        y -= 22;
      };

      drawTableHeader();

      for (let i = 0; i < totals.items.length; i += 1) {
        const item = totals.items[i];
        const skuText = item.sku.trim() || '-';
        const descText = item.description.trim() || labels.defaultItem;
        const skuLines = wrapText(skuText, colSkuW, (s) => fontRegular.widthOfTextAtSize(s, 8.5));
        const descLines = wrapText(descText, colDescW, (s) => fontRegular.widthOfTextAtSize(s, 9));
        const maxLines = Math.max(skuLines.length, descLines.length);
        const rowH = Math.max(24, maxLines * 12.5 + 9);

        if (y - rowH < bottomLimit) {
          drawSlipFooter(page);
          page = doc.addPage([width, height]);
          y = height - margin;
          drawTableHeader();
        }

        if (i % 2 === 1) {
          page.drawRectangle({
            x: margin,
            y: y - rowH,
            width: contentWidth,
            height: rowH,
            color: zebra,
          });
        }

        let sy = y - 14.5;
        for (const line of skuLines) {
          page.drawText(line, { x: colSkuX, y: sy, size: 8.5, font: fontRegular, color: muted });
          sy -= 12.5;
        }
        let dy = y - 14.5;
        for (const line of descLines) {
          page.drawText(line, { x: colDescX, y: dy, size: 9, font: fontRegular, color: black });
          dy -= 12.5;
        }

        const ny = y - 14.5;
        drawRightText(page, String(item.qtyOrdered), colOrdR, ny, 9, fontRegular, black);
        drawRightText(page, String(item.qtyShipped), colShpR, ny, 9, fontBold, black);
        drawRightText(
          page,
          String(item.qtyBackordered),
          colBckR,
          ny,
          9,
          item.qtyBackordered > 0 ? fontBold : fontRegular,
          item.qtyBackordered > 0 ? black : muted,
        );
        drawRightText(
          page,
          formatWeight(item.lineWeight, input.weightUnit),
          colWtR,
          ny,
          8.5,
          fontRegular,
          muted,
        );

        y -= rowH;
        page.drawLine({
          start: { x: margin, y },
          end: { x: margin + contentWidth, y },
          thickness: 0.5,
          color: border,
        });
      }

      y -= 18;

      // Summary totals box
      const summaryW = Math.min(260, contentWidth * 0.52);
      const summaryX = margin + contentWidth - summaryW;
      const boxH = 82;
      if (y - boxH < bottomLimit) {
        drawSlipFooter(page);
        page = doc.addPage([width, height]);
        y = height - margin;
      }

      page.drawRectangle({
        x: summaryX,
        y: y - boxH,
        width: summaryW,
        height: boxH,
        color: tint,
        borderColor: border,
        borderWidth: 0.75,
      });

      const summaryRows: { label: string; value: string; bold?: boolean }[] = [
        { label: labels.totalOrdered, value: String(totals.totalOrdered) },
        { label: labels.totalShipped, value: String(totals.totalShipped), bold: true },
        {
          label: labels.totalBackordered,
          value: String(totals.totalBackordered),
          bold: totals.hasBackorder,
        },
        {
          label: labels.totalWeight,
          value: `${formatWeight(totals.totalWeightKg, 'kg')} (${formatWeight(totals.totalWeightLb, 'lb')})`,
          bold: true,
        },
      ];

      let ry = y - 18;
      for (const row of summaryRows) {
        page.drawText(clean(row.label), {
          x: summaryX + 12,
          y: ry,
          size: 9,
          font: row.bold ? fontBold : fontRegular,
          color: black,
        });
        drawRightText(
          page,
          row.value,
          summaryX + summaryW - 12,
          ry,
          9,
          row.bold ? fontBold : fontRegular,
          black,
        );
        ry -= 18;
      }

      y -= boxH + 18;

      // Optional return / notes box
      if (input.notes.trim()) {
        const noteLines = wrapText(
          input.notes.trim(),
          contentWidth - 20,
          (s) => fontRegular.widthOfTextAtSize(s, 8.8),
        );
        const noteH = Math.max(36, noteLines.length * 12 + 22);
        if (y - noteH < bottomLimit) {
          drawSlipFooter(page);
          page = doc.addPage([width, height]);
          y = height - margin;
        }
        page.drawRectangle({
          x: margin,
          y: y - noteH,
          width: contentWidth,
          height: noteH,
          color: zebra,
          borderColor: border,
          borderWidth: 0.75,
        });
        page.drawText(clean(labels.notes).toUpperCase(), {
          x: margin + 10,
          y: y - 13,
          size: 7.5,
          font: fontBold,
          color: slate,
        });
        let ny = y - 26;
        for (const line of noteLines) {
          page.drawText(line, { x: margin + 10, y: ny, size: 8.8, font: fontRegular, color: muted });
          ny -= 12;
        }
      }

      drawSlipFooter(page);
    }

    // 2. Thermal Shipping Label page — exact 4×6 in (288×432 pt)
    if (input.mode === 'label' || input.mode === 'both') {
      const { width, height } = totals.pageDimensionsPt.label;
      const pad = 12;
      const innerX = pad;
      const innerW = width - pad * 2;
      const page = doc.addPage([width, height]);

      // Outer thermal border
      page.drawRectangle({
        x: innerX,
        y: pad,
        width: innerW,
        height: height - pad * 2,
        borderColor: black,
        borderWidth: 1.5,
      });

      let y = height - pad;

      // Top black carrier banner
      const bannerH = 44;
      page.drawRectangle({
        x: innerX,
        y: y - bannerH,
        width: innerW,
        height: bannerH,
        color: black,
      });

      page.drawText(clean(labels.carrierName).toUpperCase(), {
        x: innerX + 10,
        y: y - 29,
        size: 16,
        font: fontBold,
        color: white,
      });

      if (input.packageNumber.trim()) {
        drawRightText(
          page,
          input.packageNumber.trim(),
          innerX + innerW - 10,
          y - 27,
          10.5,
          fontBold,
          white,
        );
      }

      y -= bannerH;

      // Ship From + Meta row
      const topRowH = 92;
      const leftW = innerW * 0.62;
      page.drawText(clean(labels.shipFrom).toUpperCase(), {
        x: innerX + 9,
        y: y - 13,
        size: 6.8,
        font: fontBold,
        color: muted,
      });

      const fromLines = formatAddressLines(input.shipFrom);
      let fy = y - 24;
      const fromSlice = fromLines.length > 0 ? fromLines : ['-'];
      for (const line of fromSlice) {
        const wrapped = wrapText(line, leftW - 12, (s) => fontRegular.widthOfTextAtSize(s, 7.5));
        for (const wLine of wrapped) {
          if (fy < y - topRowH + 8) break;
          page.drawText(wLine, {
            x: innerX + 9,
            y: fy,
            size: 7.5,
            font: fontRegular,
            color: black,
          });
          fy -= 9.5;
        }
      }

      // Vertical separator inside top row
      page.drawLine({
        start: { x: innerX + leftW, y },
        end: { x: innerX + leftW, y: y - topRowH },
        thickness: 0.75,
        color: black,
      });

      const metaX = innerX + leftW + 8;
      page.drawText(clean(labels.shipDate).toUpperCase(), {
        x: metaX,
        y: y - 13,
        size: 6.5,
        font: fontBold,
        color: muted,
      });
      page.drawText(clean(input.shipDate.trim() || '-'), {
        x: metaX,
        y: y - 24,
        size: 8.5,
        font: fontBold,
        color: black,
      });

      page.drawText(clean(labels.labelWeight).toUpperCase(), {
        x: metaX,
        y: y - 42,
        size: 6.5,
        font: fontBold,
        color: muted,
      });
      page.drawText(clean(formatWeight(totals.totalWeightKg, 'kg')), {
        x: metaX,
        y: y - 54,
        size: 9.5,
        font: fontBold,
        color: black,
      });
      page.drawText(clean(formatWeight(totals.totalWeightLb, 'lb')), {
        x: metaX,
        y: y - 66,
        size: 8,
        font: fontRegular,
        color: muted,
      });

      y -= topRowH;

      // Heavy divider
      page.drawLine({
        start: { x: innerX, y },
        end: { x: innerX + innerW, y },
        thickness: 1.5,
        color: black,
      });

      // Large SHIP TO block
      const shipToH = 148;
      page.drawText(clean(labels.shipTo).toUpperCase(), {
        x: innerX + 10,
        y: y - 15,
        size: 7.5,
        font: fontBold,
        color: muted,
      });

      const toLines = formatAddressLines(input.shipTo);
      const effectiveTo = toLines.length > 0 ? toLines : ['-'];
      let ty = y - 34;
      for (let i = 0; i < effectiveTo.length; i += 1) {
        const isPrimary = i === 0;
        const font = isPrimary ? fontBold : i === 1 ? fontBold : fontRegular;
        const size = isPrimary ? 13.5 : 10.5;
        const lineH = isPrimary ? 16.5 : 13.5;
        const wrapped = wrapText(effectiveTo[i], innerW - 22, (s) => font.widthOfTextAtSize(s, size));
        for (const wLine of wrapped) {
          if (ty < y - shipToH + 10) break;
          page.drawText(wLine, {
            x: innerX + 12,
            y: ty,
            size,
            font,
            color: black,
          });
          ty -= lineH;
        }
      }

      y -= shipToH;

      // Heavy divider
      page.drawLine({
        start: { x: innerX, y },
        end: { x: innerX + innerW, y },
        thickness: 1.5,
        color: black,
      });

      // Clean Order # / Tracking # text box (no fake scannable barcode)
      const refBoxH = 84;
      const boxPadX = innerX + 10;
      const boxW = innerW - 20;
      page.drawRectangle({
        x: boxPadX,
        y: y - refBoxH + 10,
        width: boxW,
        height: refBoxH - 20,
        color: tint,
        borderColor: black,
        borderWidth: 1,
      });

      page.drawText(clean(labels.labelOrderRef).toUpperCase(), {
        x: boxPadX + 9,
        y: y - 22,
        size: 6.5,
        font: fontBold,
        color: muted,
      });
      page.drawText(clean(input.orderNumber.trim() || '-'), {
        x: boxPadX + 9,
        y: y - 35,
        size: 11,
        font: fontMonoBold,
        color: black,
      });

      page.drawText(clean(labels.labelTrackingRef).toUpperCase(), {
        x: boxPadX + 9,
        y: y - 50,
        size: 6.5,
        font: fontBold,
        color: muted,
      });
      const trackingDisplay = input.trackingNumber.trim() || '-';
      const trackingLines = wrapText(trackingDisplay, boxW - 18, (s) =>
        fontMonoBold.widthOfTextAtSize(s, 10),
      );
      page.drawText(trackingLines[0] ?? '-', {
        x: boxPadX + 9,
        y: y - 64,
        size: 10,
        font: fontMonoBold,
        color: black,
      });

      y -= refBoxH;

      // Optional bottom note strip + disclaimer
      page.drawLine({
        start: { x: innerX, y },
        end: { x: innerX + innerW, y },
        thickness: 0.75,
        color: border,
      });

      if (input.notes.trim()) {
        const noteLines = wrapText(
          input.notes.trim(),
          innerW - 20,
          (s) => fontRegular.widthOfTextAtSize(s, 7.2),
        );
        let ny = y - 13;
        for (const line of noteLines.slice(0, 2)) {
          page.drawText(line, { x: innerX + 10, y: ny, size: 7.2, font: fontRegular, color: black });
          ny -= 9.5;
        }
      }

      page.drawText(clean(labels.labelNoBarcodeNote), {
        x: innerX + 10,
        y: pad + 8,
        size: 6.3,
        font: fontRegular,
        color: muted,
      });
    }

    return await doc.save();
  } catch (err) {
    throw new PackingPdfError(
      err instanceof Error ? err.message : 'Failed to generate packing slip / label PDF.',
    );
  }
}
