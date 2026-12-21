import {
  formatMoney,
  parseHexColor,
  sanitizeForWinAnsi,
  type RentReceiptInput,
  type RentReceiptTotals,
} from './receipt';

export interface RentReceiptPdfLabels {
  title: string;
  tenantCopy: string;
  landlordCopy: string;
  cutHere: string;
  receiptNo: string;
  datePaid: string;
  rentalPeriod: string;
  receivedFrom: string;
  receivedBy: string;
  propertyAddress: string;
  unit: string;
  paymentMethod: string;
  paymentMethodName: string;
  referenceNo: string;
  itemHeader: string;
  amountHeader: string;
  baseRent: string;
  previousBalance: string;
  totalDue: string;
  amountPaid: string;
  remainingBalance: string;
  creditBalance: string;
  paidInFull: string;
  partialPayment: string;
  overpaidCredit: string;
  amountInWords: string;
  notes: string;
  landlordSignature: string;
  tenantSignature: string;
  defaultAddon: string;
  toConnector: string;
}

export class RentReceiptPdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RentReceiptPdfError';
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
    if (!trimmed) continue;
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

export async function generateRentReceiptPdf(
  input: RentReceiptInput,
  totals: RentReceiptTotals,
  labels: RentReceiptPdfLabels,
): Promise<Uint8Array> {
  const parsed = parseHexColor(totals.accentHex);
  if (!parsed) {
    throw new RentReceiptPdfError('Invalid accent color.');
  }

  try {
    const { PDFDocument, StandardFonts, rgb, LineCapStyle } = await import('pdf-lib');
    const doc = await PDFDocument.create();

    const useSerif = input.pdfStyle === 'classic';
    const fontRegular = await doc.embedFont(
      useSerif ? StandardFonts.TimesRoman : StandardFonts.Helvetica,
    );
    const fontBold = await doc.embedFont(
      useSerif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold,
    );
    const fontItalic = await doc.embedFont(
      useSerif ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique,
    );

    const accent = rgb(parsed.r, parsed.g, parsed.b);
    const accentSoft = rgb(
      parsed.r * 0.1 + 0.9,
      parsed.g * 0.1 + 0.9,
      parsed.b * 0.1 + 0.9,
    );
    const dark = rgb(0.09, 0.11, 0.15);
    const muted = rgb(0.38, 0.42, 0.48);
    const rule = rgb(0.79, 0.82, 0.86);
    const subtleBg = rgb(0.965, 0.972, 0.98);
    const white = rgb(1, 1, 1);

    const statusColor =
      totals.paymentStatus === 'paidInFull'
        ? rgb(0.06, 0.44, 0.24)
        : totals.paymentStatus === 'overpaid'
          ? rgb(0.11, 0.31, 0.64)
          : rgb(0.71, 0.32, 0.05);

    const statusBg =
      totals.paymentStatus === 'paidInFull'
        ? rgb(0.9, 0.97, 0.92)
        : totals.paymentStatus === 'overpaid'
          ? rgb(0.91, 0.94, 0.99)
          : rgb(0.99, 0.95, 0.89);

    const statusText =
      totals.paymentStatus === 'paidInFull'
        ? labels.paidInFull
        : totals.paymentStatus === 'overpaid'
          ? labels.overpaidCredit
          : labels.partialPayment;

    const { width, height } = totals.paperDimensionsPt;
    const page = doc.addPage([width, height]);
    const clean = (s: string) => sanitizeForWinAnsi(s);
    const fmt = (val: number) => clean(formatMoney(val, totals.currency, true));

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

    const drawReceiptCopy = (
      boxX: number,
      boxBottomY: number,
      boxW: number,
      boxH: number,
      copyLabel: string | null,
      compact: boolean,
    ) => {
      const padX = compact ? 16 : 26;
      const padTop = compact ? 14 : 24;
      const innerX = boxX + padX;
      const innerW = boxW - padX * 2;
      const rightEdge = innerX + innerW;
      const scale = compact ? 0.84 : 1;
      const fs = (n: number) => Math.max(6.2, n * scale);

      // Outer card styling per PDF style
      if (input.pdfStyle === 'classic') {
        page.drawRectangle({
          x: boxX,
          y: boxBottomY,
          width: boxW,
          height: boxH,
          color: white,
          borderColor: accent,
          borderWidth: compact ? 1.2 : 1.5,
        });
        page.drawRectangle({
          x: boxX + 3.5,
          y: boxBottomY + 3.5,
          width: boxW - 7,
          height: boxH - 7,
          borderColor: rule,
          borderWidth: 0.6,
        });
      } else if (input.pdfStyle === 'minimal') {
        page.drawRectangle({
          x: boxX,
          y: boxBottomY,
          width: boxW,
          height: boxH,
          color: white,
          borderColor: rule,
          borderWidth: 0.6,
        });
        page.drawRectangle({
          x: boxX,
          y: boxBottomY,
          width: compact ? 4 : 5,
          height: boxH,
          color: accent,
        });
      } else {
        // Bold Header
        page.drawRectangle({
          x: boxX,
          y: boxBottomY,
          width: boxW,
          height: boxH,
          color: white,
          borderColor: rule,
          borderWidth: 0.75,
        });
      }

      let y = boxBottomY + boxH - padTop;

      // Header band
      if (input.pdfStyle === 'bold') {
        const headerH = compact ? 46 : 64;
        page.drawRectangle({
          x: boxX,
          y: boxBottomY + boxH - headerH,
          width: boxW,
          height: headerH,
          color: accent,
        });
        const titleY = boxBottomY + boxH - (compact ? 22 : 31);
        page.drawText(clean(labels.title).toUpperCase(), {
          x: innerX,
          y: titleY,
          size: fs(17),
          font: fontBold,
          color: white,
        });
        if (copyLabel) {
          page.drawText(clean(copyLabel).toUpperCase(), {
            x: innerX,
            y: titleY - (compact ? 12 : 15),
            size: fs(7.5),
            font: fontBold,
            color: rgb(0.9, 0.94, 0.97),
          });
        }
        drawRightText(
          `${labels.receiptNo}: ${input.receiptNumber || '-'}`,
          rightEdge,
          titleY + 1,
          fs(9.5),
          fontBold,
          white,
        );
        drawRightText(
          `${labels.datePaid}: ${input.datePaid || '-'}`,
          rightEdge,
          titleY - (compact ? 12 : 15),
          fs(8),
          fontRegular,
          rgb(0.92, 0.95, 0.98),
        );
        y = boxBottomY + boxH - headerH - (compact ? 11 : 18);
      } else {
        // Classic or Minimal header
        if (copyLabel) {
          const pillText = clean(copyLabel).toUpperCase();
          const pillW = fontBold.widthOfTextAtSize(pillText, fs(6.8)) + 12;
          const pillH = compact ? 12 : 15;
          page.drawRectangle({
            x: rightEdge - pillW,
            y: y - pillH + 3,
            width: pillW,
            height: pillH,
            color: accentSoft,
            borderColor: accent,
            borderWidth: 0.5,
          });
          page.drawText(pillText, {
            x: rightEdge - pillW + 6,
            y: y - pillH + (compact ? 6.5 : 7.8),
            size: fs(6.8),
            font: fontBold,
            color: accent,
          });
        }

        page.drawText(clean(labels.title).toUpperCase(), {
          x: innerX,
          y: y - (compact ? 9 : 12),
          size: fs(input.pdfStyle === 'classic' ? 16.5 : 15.5),
          font: fontBold,
          color: accent,
        });
        const metaTopY = y - (compact ? 21 : 28);
        const periodStr =
          input.periodFrom || input.periodTo
            ? `${input.periodFrom || '-'} ${labels.toConnector} ${input.periodTo || '-'}`
            : '-';
        page.drawText(
          clean(`${labels.receiptNo}: ${input.receiptNumber || '-'}   |   ${labels.datePaid}: ${input.datePaid || '-'}`),
          { x: innerX, y: metaTopY, size: fs(8), font: fontRegular, color: muted },
        );
        drawRightText(
          `${labels.rentalPeriod}: ${periodStr}`,
          rightEdge,
          metaTopY,
          fs(8),
          fontBold,
          dark,
        );

        y = metaTopY - (compact ? 6 : 9);
        page.drawLine({
          start: { x: innerX, y },
          end: { x: rightEdge, y },
          thickness: input.pdfStyle === 'classic' ? 1.2 : 0.75,
          color: accent,
        });
        y -= compact ? 10 : 16;
      }

      // Period strip for bold style
      if (input.pdfStyle === 'bold') {
        const periodStr =
          input.periodFrom || input.periodTo
            ? `${input.periodFrom || '-'} ${labels.toConnector} ${input.periodTo || '-'}`
            : '-';
        const stripH = compact ? 17 : 22;
        page.drawRectangle({
          x: innerX,
          y: y - stripH,
          width: innerW,
          height: stripH,
          color: subtleBg,
          borderColor: rule,
          borderWidth: 0.5,
        });
        page.drawText(clean(`${labels.rentalPeriod.toUpperCase()}: ${periodStr}`), {
          x: innerX + 8,
          y: y - stripH + (compact ? 6 : 7.5),
          size: fs(7.8),
          font: fontBold,
          color: dark,
        });
        drawRightText(
          `${labels.paymentMethod}: ${labels.paymentMethodName}${
            input.referenceNumber.trim() ? ` (${input.referenceNumber.trim()})` : ''
          }`,
          rightEdge - 8,
          y - stripH + (compact ? 6 : 7.5),
          fs(7.6),
          fontRegular,
          muted,
        );
        y -= stripH + (compact ? 9 : 14);
      }

      // Parties & Property grid (2 columns)
      const colGap = compact ? 14 : 20;
      const colW = (innerW - colGap) / 2;
      const leftStartY = y;

      const drawMetaField = (
        label: string,
        primary: string,
        secondary: string,
        x: number,
        startY: number,
      ): number => {
        let cy = startY;
        page.drawText(clean(label).toUpperCase(), {
          x,
          y: cy,
          size: fs(6.8),
          font: fontBold,
          color: accent,
        });
        cy -= compact ? 9.5 : 12;
        const pLines = wrapText(primary || '-', colW, (s) => fontBold.widthOfTextAtSize(s, fs(9))).slice(0, 2);
        for (const line of pLines) {
          page.drawText(line, { x, y: cy, size: fs(9), font: fontBold, color: dark });
          cy -= compact ? 9.5 : 12;
        }
        if (secondary.trim()) {
          const sLines = wrapText(secondary, colW, (s) => fontRegular.widthOfTextAtSize(s, fs(7.6))).slice(0, 2);
          for (const line of sLines) {
            page.drawText(line, { x, y: cy, size: fs(7.6), font: fontRegular, color: muted });
            cy -= compact ? 8.5 : 11;
          }
        }
        return cy;
      };

      const propertyPrimary = input.unitNumber.trim()
        ? `${input.propertyAddress.trim() || '-'}, ${labels.unit} ${input.unitNumber.trim()}`
        : input.propertyAddress.trim() || '-';
      const payMeta =
        input.pdfStyle === 'bold'
          ? ''
          : `${labels.paymentMethod}: ${labels.paymentMethodName}${
              input.referenceNumber.trim() ? ` · ${labels.referenceNo}: ${input.referenceNumber.trim()}` : ''
            }`;

      const leftEnd1 = drawMetaField(labels.receivedFrom, input.tenantName, payMeta, innerX, leftStartY);
      const rightEnd1 = drawMetaField(
        labels.receivedBy,
        input.landlordName,
        input.landlordContact,
        innerX + colW + colGap,
        leftStartY,
      );
      y = Math.min(leftEnd1, rightEnd1) - (compact ? 4 : 8);

      // Property address bar
      page.drawRectangle({
        x: innerX,
        y: y - (compact ? 15 : 20),
        width: innerW,
        height: compact ? 15 : 20,
        color: subtleBg,
        borderColor: rule,
        borderWidth: 0.4,
      });
      page.drawText(clean(`${labels.propertyAddress.toUpperCase()}:`), {
        x: innerX + 7,
        y: y - (compact ? 10 : 13),
        size: fs(6.8),
        font: fontBold,
        color: accent,
      });
      const propLabelW = fontBold.widthOfTextAtSize(clean(`${labels.propertyAddress.toUpperCase()}:`), fs(6.8)) + 12;
      const propLine = wrapText(propertyPrimary, innerW - propLabelW - 10, (s) =>
        fontRegular.widthOfTextAtSize(s, fs(8)),
      )[0];
      page.drawText(propLine, {
        x: innerX + propLabelW,
        y: y - (compact ? 10 : 13),
        size: fs(8),
        font: fontRegular,
        color: dark,
      });
      y -= (compact ? 15 : 20) + (compact ? 8 : 14);

      // Itemized table
      const tableRows: { label: string; value: string; muted?: boolean }[] = [
        { label: labels.baseRent, value: fmt(totals.baseRent) },
      ];
      for (const addon of totals.addons) {
        const title = addon.label.trim() || labels.defaultAddon;
        const valText = addon.kind === 'credit' ? `-${fmt(addon.amount)}` : fmt(addon.amount);
        tableRows.push({ label: title, value: valText });
      }
      if (totals.previousBalance !== 0) {
        tableRows.push({
          label: labels.previousBalance,
          value: fmt(totals.previousBalance),
          muted: true,
        });
      }

      const maxRows = compact ? 7 : 15;
      const shownRows = tableRows.slice(0, maxRows);
      const tblHeaderH = compact ? 15 : 20;
      const rowH = compact ? Math.min(13.5, Math.max(10.5, 86 / Math.max(shownRows.length, 1))) : 19;

      page.drawRectangle({
        x: innerX,
        y: y - tblHeaderH,
        width: innerW,
        height: tblHeaderH,
        color: accentSoft,
        borderColor: rule,
        borderWidth: 0.5,
      });
      page.drawText(clean(labels.itemHeader).toUpperCase(), {
        x: innerX + 8,
        y: y - tblHeaderH + (compact ? 4.8 : 6.5),
        size: fs(7.2),
        font: fontBold,
        color: accent,
      });
      drawRightText(
        clean(labels.amountHeader).toUpperCase(),
        rightEdge - 8,
        y - tblHeaderH + (compact ? 4.8 : 6.5),
        fs(7.2),
        fontBold,
        accent,
      );
      y -= tblHeaderH;

      for (let i = 0; i < shownRows.length; i += 1) {
        const row = shownRows[i];
        if (i % 2 === 1) {
          page.drawRectangle({
            x: innerX,
            y: y - rowH,
            width: innerW,
            height: rowH,
            color: rgb(0.985, 0.988, 0.992),
          });
        }
        const baseline = y - rowH + (compact ? 3.5 : 6);
        const clippedLabel = wrapText(row.label, innerW * 0.72, (s) =>
          fontRegular.widthOfTextAtSize(s, fs(8.2)),
        )[0];
        page.drawText(clippedLabel, {
          x: innerX + 8,
          y: baseline,
          size: fs(8.2),
          font: row.muted ? fontItalic : fontRegular,
          color: row.muted ? muted : dark,
        });
        drawRightText(row.value, rightEdge - 8, baseline, fs(8.2), fontRegular, dark);
        y -= rowH;
        page.drawLine({
          start: { x: innerX, y },
          end: { x: rightEdge, y },
          thickness: 0.4,
          color: rule,
        });
      }

      y -= compact ? 7 : 12;

      // Summary + Status band (2 columns: left = words & notes, right = totals)
      const totalsW = innerW * (compact ? 0.44 : 0.45);
      const totalsX = rightEdge - totalsW;
      const leftSummaryW = innerW - totalsW - (compact ? 12 : 18);

      // Left column: Status pill + Amount in words
      let ly = y;
      const badgeText = clean(statusText).toUpperCase();
      const badgeW = fontBold.widthOfTextAtSize(badgeText, fs(7.5)) + 14;
      const badgeH = compact ? 15 : 20;
      page.drawRectangle({
        x: innerX,
        y: ly - badgeH,
        width: badgeW,
        height: badgeH,
        color: statusBg,
        borderColor: statusColor,
        borderWidth: 0.8,
      });
      page.drawText(badgeText, {
        x: innerX + 7,
        y: ly - badgeH + (compact ? 4.8 : 6.5),
        size: fs(7.5),
        font: fontBold,
        color: statusColor,
      });
      ly -= badgeH + (compact ? 8 : 11);

      page.drawText(clean(labels.amountInWords).toUpperCase(), {
        x: innerX,
        y: ly,
        size: fs(6.5),
        font: fontBold,
        color: accent,
      });
      ly -= compact ? 9 : 12;
      const wordsLines = wrapText(totals.amountInWords, leftSummaryW, (s) =>
        fontItalic.widthOfTextAtSize(s, fs(7.8)),
      ).slice(0, compact ? 2 : 3);
      for (const line of wordsLines) {
        page.drawText(line, { x: innerX, y: ly, size: fs(7.8), font: fontItalic, color: dark });
        ly -= compact ? 8.8 : 11;
      }

      if (input.notes.trim()) {
        ly -= compact ? 4 : 8;
        page.drawText(clean(labels.notes).toUpperCase(), {
          x: innerX,
          y: ly,
          size: fs(6.5),
          font: fontBold,
          color: muted,
        });
        ly -= compact ? 8.5 : 11;
        const noteLines = wrapText(input.notes.trim(), leftSummaryW, (s) =>
          fontRegular.widthOfTextAtSize(s, fs(7.2)),
        ).slice(0, compact ? 2 : 4);
        for (const line of noteLines) {
          page.drawText(line, { x: innerX, y: ly, size: fs(7.2), font: fontRegular, color: muted });
          ly -= compact ? 8.2 : 10.5;
        }
      }

      // Right column: Totals box
      let ry = y;
      const totRows: { label: string; value: string; highlight?: boolean; color?: typeof dark }[] = [
        { label: labels.totalDue, value: fmt(totals.totalDue) },
        { label: labels.amountPaid, value: fmt(totals.amountPaid), highlight: true },
      ];
      if (totals.remainingBalance > 0) {
        totRows.push({
          label: labels.remainingBalance,
          value: fmt(totals.remainingBalance),
          color: statusColor,
        });
      } else if (totals.creditBalance > 0) {
        totRows.push({
          label: labels.creditBalance,
          value: fmt(totals.creditBalance),
          color: statusColor,
        });
      } else {
        totRows.push({
          label: labels.remainingBalance,
          value: fmt(0),
          color: statusColor,
        });
      }

      for (const tr of totRows) {
        const rh = tr.highlight ? (compact ? 18 : 24) : (compact ? 14 : 18);
        if (tr.highlight) {
          page.drawRectangle({
            x: totalsX,
            y: ry - rh,
            width: totalsW,
            height: rh,
            color: accent,
          });
        }
        const textC = tr.highlight ? white : tr.color ?? dark;
        const f = tr.highlight || tr.color ? fontBold : fontRegular;
        const ty = ry - rh + (tr.highlight ? (compact ? 5.8 : 8) : (compact ? 4 : 5.5));
        page.drawText(clean(tr.label), { x: totalsX + 7, y: ty, size: fs(tr.highlight ? 8.5 : 7.8), font: f, color: textC });
        drawRightText(tr.value, rightEdge - 7, ty, fs(tr.highlight ? 8.8 : 8), f, textC);
        ry -= rh;
      }

      // Signatures pinned cleanly near bottom of copy box
      const sigBaseY = boxBottomY + (compact ? 16 : 36);
      const sigLineY = sigBaseY + (compact ? 10 : 13);
      const sigW = (innerW - (compact ? 24 : 44)) / 2;

      // Landlord signature
      page.drawLine({
        start: { x: innerX, y: sigLineY },
        end: { x: innerX + sigW, y: sigLineY },
        thickness: 0.7,
        color: muted,
      });
      page.drawText(clean(labels.landlordSignature), {
        x: innerX,
        y: sigBaseY,
        size: fs(7.1),
        font: fontRegular,
        color: muted,
      });

      // Tenant signature
      const tenantSigX = rightEdge - sigW;
      page.drawLine({
        start: { x: tenantSigX, y: sigLineY },
        end: { x: rightEdge, y: sigLineY },
        thickness: 0.7,
        color: muted,
      });
      page.drawText(clean(labels.tenantSignature), {
        x: tenantSigX,
        y: sigBaseY,
        size: fs(7.1),
        font: fontRegular,
        color: muted,
      });
    };

    if (input.layoutMode === 'duplicate') {
      const marginX = 28;
      const outerMarginY = 22;
      const cutPadding = 14;
      const halfH = height / 2;
      const boxW = width - marginX * 2;
      const boxH = halfH - outerMarginY - cutPadding;

      // Top copy: Tenant Copy
      drawReceiptCopy(marginX, halfH + cutPadding, boxW, boxH, labels.tenantCopy, true);

      // Dashed scissor cut line down the center (LineCapStyle.Butt, NEVER Square!)
      const cutY = halfH;
      const cutLabel = clean(labels.cutHere).toUpperCase();
      const cutLabelW = fontBold.widthOfTextAtSize(cutLabel, 7) + 18;
      const midX = width / 2;

      page.drawLine({
        start: { x: 18, y: cutY },
        end: { x: midX - cutLabelW / 2 - 4, y: cutY },
        thickness: 0.85,
        color: muted,
        dashArray: [5, 4],
        lineCap: LineCapStyle.Butt,
      });
      page.drawLine({
        start: { x: midX + cutLabelW / 2 + 4, y: cutY },
        end: { x: width - 18, y: cutY },
        thickness: 0.85,
        color: muted,
        dashArray: [5, 4],
        lineCap: LineCapStyle.Butt,
      });

      // Small vector scissor icon on left side of cut label
      const sx = midX - cutLabelW / 2 + 3;
      page.drawCircle({ x: sx - 1, y: cutY + 2.4, size: 2.1, borderColor: muted, borderWidth: 0.8 });
      page.drawCircle({ x: sx - 1, y: cutY - 2.4, size: 2.1, borderColor: muted, borderWidth: 0.8 });
      page.drawLine({
        start: { x: sx + 1, y: cutY + 1.5 },
        end: { x: sx + 7, y: cutY - 2.2 },
        thickness: 0.8,
        color: muted,
      });
      page.drawLine({
        start: { x: sx + 1, y: cutY - 1.5 },
        end: { x: sx + 7, y: cutY + 2.2 },
        thickness: 0.8,
        color: muted,
      });

      page.drawText(cutLabel, {
        x: sx + 11,
        y: cutY - 2.3,
        size: 7,
        font: fontBold,
        color: muted,
      });

      // Bottom copy: Landlord Copy
      drawReceiptCopy(marginX, outerMarginY, boxW, boxH, labels.landlordCopy, true);
    } else {
      // 1× Full Page
      const marginX = 36;
      const marginY = 40;
      const boxW = width - marginX * 2;
      const boxH = height - marginY * 2;
      drawReceiptCopy(marginX, marginY, boxW, boxH, null, false);
    }

    return await doc.save();
  } catch (err) {
    throw new RentReceiptPdfError(
      err instanceof Error ? err.message : 'Failed to generate rent receipt PDF.',
    );
  }
}
