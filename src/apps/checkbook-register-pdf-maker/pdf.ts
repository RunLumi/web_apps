import {
  BLANK_TEMPLATE_COLUMNS,
  estimateBlankRowsPerPage,
  formatCents,
  getPaperDimensions,
  ROW_HEIGHT_SPECS,
  sanitizeWinAnsi,
  THEME_PALETTES,
  type CategoryBreakdownItem,
  type CategoryId,
  type LedgerSummary,
  type ReconciliationResult,
  type RegisterForm,
} from './register';

export interface RegisterPdfLabels {
  docTitleRegister: string;
  docTitleBlank: string;
  accountLabel: string;
  accountRefLabel: string;
  periodLabel: string;
  currencyLabel: string;
  openingBalanceLabel: string;
  endingBalanceLabel: string;
  totalDepositsLabel: string;
  totalPaymentsLabel: string;
  colRef: string;
  colDate: string;
  colPayee: string;
  colCategory: string;
  colPayment: string;
  colCleared: string;
  colDeposit: string;
  colBalance: string;
  colAmount: string;
  colPlanned: string;
  colActual: string;
  colDifference: string;
  colDueDate: string;
  colPaid: string;
  colReceipt: string;
  colVendor: string;
  colMethod: string;
  colTax: string;
  reconHeading: string;
  statementBalanceLabel: string;
  statementDateLabel: string;
  plusOutstandingDeposits: string;
  minusOutstandingChecks: string;
  adjustedStatementLabel: string;
  registerBalanceLabel: string;
  differenceLabel: string;
  statusBalanced: string;
  statusUnbalanced: string;
  categoryHeading: string;
  continuedLabel: string;
  notProvided: string;
  pageLabel: string;
  footerNote: string;
  blankTemplateTitle: string;
  beginningBalanceFill: string;
  endingBalanceFill: string;
  writeInStatementBal: string;
  writeInPlusDeposits: string;
  writeInMinusChecks: string;
  writeInAdjustedBal: string;
  writeInCheckbookBal: string;
  writeInDifference: string;
  sheetTotalsLabel: string;
  notesLineLabel: string;
}

export interface GeneratedRegisterPdf {
  bytes: Uint8Array;
  pageCount: number;
}

/**
 * Generates a crisp multi-page vector PDF for either a typed transaction register
 * with bank reconciliation or a blank pen-ready printable register pack (1-10 pages).
 * Uses lazy-loaded pdf-lib so the main JS bundle stays lightweight.
 */
export async function generateRegisterPdf(
  form: RegisterForm,
  summary: LedgerSummary,
  reconciliation: ReconciliationResult,
  categories: readonly CategoryBreakdownItem[],
  categoryLabels: Record<CategoryId, string>,
  labels: RegisterPdfLabels,
): Promise<GeneratedRegisterPdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const dims = getPaperDimensions(form.paperSize, form.orientation);
  const palette = THEME_PALETTES[form.theme];
  const pageW = dims.widthPt;
  const pageH = dims.heightPt;
  const marginX = 32;
  const marginTop = 32;
  const marginBottom = 34;
  const footerReserve = 20;
  const minY = marginBottom + footerReserve;
  const contentW = pageW - marginX * 2;

  const doc = await PDFDocument.create();
  const baseTitle = form.mode === 'blank' ? labels.docTitleBlank : labels.docTitleRegister;
  const accountTitle = sanitizeWinAnsi(form.accountName.trim() || labels.notProvided);
  doc.setTitle(`${sanitizeWinAnsi(baseTitle)} - ${accountTitle}`);
  doc.setSubject(sanitizeWinAnsi(form.periodLabel.trim() || baseTitle));
  doc.setCreator('RunLumi Checkbook Register PDF Maker');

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
  const zebra = rgb(palette.zebraRgb.r, palette.zebraRgb.g, palette.zebraRgb.b);
  const border = rgb(palette.borderRgb.r, palette.borderRgb.g, palette.borderRgb.b);
  const inkPrimary = rgb(0.08, 0.1, 0.14);
  const inkBody = rgb(0.2, 0.23, 0.29);
  const inkMuted = rgb(0.43, 0.47, 0.54);
  const white = rgb(1, 1, 1);
  const positiveColor = rgb(0.08, 0.45, 0.22);
  const negativeColor = rgb(0.7, 0.13, 0.13);
  const balancedBg = rgb(0.9, 0.96, 0.92);
  const warnBg = rgb(0.99, 0.93, 0.92);

  const money = (cents: number) => sanitizeWinAnsi(formatCents(cents, form.currency, true));

  const truncateToWidth = (
    raw: string,
    maxW: number,
    fontSize: number,
    bold = false,
  ): string => {
    const clean = sanitizeWinAnsi(raw);
    if (!clean) return '';
    const font = bold ? fontBold : fontRegular;
    if (font.widthOfTextAtSize(clean, fontSize) <= maxW) return clean;
    let out = clean;
    while (out.length > 2 && font.widthOfTextAtSize(`${out}...`, fontSize) > maxW) {
      out = out.slice(0, -1);
    }
    return `${out}...`;
  };

  const drawTextRight = (
    page: ReturnType<typeof doc.addPage>,
    text: string,
    colX: number,
    colW: number,
    textY: number,
    size: number,
    bold: boolean,
    color: typeof inkPrimary,
    pad = 5,
  ) => {
    const f = bold ? fontBold : fontRegular;
    const w = f.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: colX + colW - pad - w,
      y: textY,
      size,
      font: f,
      color,
    });
  };

  const drawTextCenter = (
    page: ReturnType<typeof doc.addPage>,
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
      x: colX + (colW - w) / 2,
      y: textY,
      size,
      font: f,
      color,
    });
  };

  const drawCheckmark = (
    page: ReturnType<typeof doc.addPage>,
    cx: number,
    cy: number,
    size: number,
    color: typeof inkPrimary,
  ) => {
    page.drawLine({
      start: { x: cx - size * 0.4, y: cy + size * 0.02 },
      end: { x: cx - size * 0.1, y: cy - size * 0.34 },
      thickness: 1.05,
      color,
      lineCap: LineCapStyle.Round,
    });
    page.drawLine({
      start: { x: cx - size * 0.1, y: cy - size * 0.34 },
      end: { x: cx + size * 0.45, y: cy + size * 0.36 },
      thickness: 1.05,
      color,
      lineCap: LineCapStyle.Round,
    });
  };

  const drawFooterAllPages = (pages: ReturnType<typeof doc.addPage>[]) => {
    const total = pages.length;
    const noteSafe = truncateToWidth(labels.footerNote, contentW - 88, 6.4, false);
    pages.forEach((p, idx) => {
      const footY = marginBottom - 10;
      p.drawLine({
        start: { x: marginX, y: footY + 10 },
        end: { x: pageW - marginX, y: footY + 10 },
        thickness: 0.45,
        color: border,
        lineCap: LineCapStyle.Projecting,
      });
      if (noteSafe) {
        p.drawText(noteSafe, {
          x: marginX,
          y: footY + 1,
          size: 6.4,
          font: fontItalic,
          color: inkMuted,
        });
      }
      const pageTxt = sanitizeWinAnsi(
        labels.pageLabel
          .replace('{page}', String(idx + 1))
          .replace('{total}', String(total)),
      );
      const pw = fontRegular.widthOfTextAtSize(pageTxt, 6.9);
      p.drawText(pageTxt, {
        x: pageW - marginX - pw,
        y: footY + 1,
        size: 6.9,
        font: fontRegular,
        color: inkMuted,
      });
    });
  };

  const pages: ReturnType<typeof doc.addPage>[] = [];

  if (form.mode === 'blank') {
    const columnMap: Record<string, string> = {
      colRef: labels.colRef,
      colDate: labels.colDate,
      colPayee: labels.colPayee,
      colPayment: labels.colPayment,
      colCleared: labels.colCleared,
      colDeposit: labels.colDeposit,
      colBalance: labels.colBalance,
      colAmount: labels.colAmount,
      colCategory: labels.colCategory,
      colPlanned: labels.colPlanned,
      colActual: labels.colActual,
      colDifference: labels.colDifference,
      colDueDate: labels.colDueDate,
      colPaid: labels.colPaid,
      colReceipt: labels.colReceipt,
      colVendor: labels.colVendor,
      colMethod: labels.colMethod,
      colTax: labels.colTax,
    };

    const specs = BLANK_TEMPLATE_COLUMNS[form.blank.template];
    const rowPt = ROW_HEIGHT_SPECS[form.blank.rowHeight].pt;
    const totalBlankPages = Math.max(1, Math.min(10, Math.round(form.blank.pages)));

    const colRects: Array<{ x: number; w: number; label: string; align: 'left' | 'center' | 'right'; key: string }> = [];
    let runningX = marginX;
    specs.forEach((spec, idx) => {
      const w =
        idx === specs.length - 1
          ? marginX + contentW - runningX
          : Math.round(contentW * spec.widthRatio);
      colRects.push({
        x: runningX,
        w,
        label: sanitizeWinAnsi(columnMap[spec.key] ?? spec.key),
        align: spec.align,
        key: spec.key,
      });
      runningX += w;
    });

    for (let pageIdx = 0; pageIdx < totalBlankPages; pageIdx += 1) {
      const page = doc.addPage([pageW, pageH]);
      pages.push(page);
      let y = pageH - marginTop;
      const isFirst = pageIdx === 0;

      // Top accent strip
      page.drawRectangle({
        x: marginX,
        y: y - 4,
        width: contentW,
        height: 4,
        color: accent,
      });
      y -= 12;

      if (isFirst) {
        page.drawText(sanitizeWinAnsi(labels.blankTemplateTitle).toUpperCase(), {
          x: marginX,
          y: y - 12,
          size: 14.5,
          font: fontBold,
          color: accentDark,
        });
        const metaLine = [
          `${sanitizeWinAnsi(labels.accountLabel)}: ${sanitizeWinAnsi(form.accountName.trim() || '_____________________')}`,
          form.accountRef.trim() ? `(${sanitizeWinAnsi(form.accountRef.trim())})` : '',
          form.periodLabel.trim()
            ? `  |  ${sanitizeWinAnsi(labels.periodLabel)}: ${sanitizeWinAnsi(form.periodLabel.trim())}`
            : `  |  ${sanitizeWinAnsi(labels.periodLabel)}: _________________`,
        ]
          .filter(Boolean)
          .join(' ');
        page.drawText(truncateToWidth(metaLine, contentW * 0.68, 7.6, false), {
          x: marginX,
          y: y - 26,
          size: 7.6,
          font: fontRegular,
          color: inkBody,
        });

        // Beginning balance box on top right
        const balBoxW = 165;
        const balBoxH = 30;
        const balBoxX = pageW - marginX - balBoxW;
        page.drawRectangle({
          x: balBoxX,
          y: y - balBoxH - 2,
          width: balBoxW,
          height: balBoxH,
          color: tint,
          borderColor: border,
          borderWidth: 0.7,
        });
        page.drawText(sanitizeWinAnsi(labels.beginningBalanceFill).toUpperCase(), {
          x: balBoxX + 7,
          y: y - 12,
          size: 6.2,
          font: fontBold,
          color: accent,
        });
        if (form.blank.beginningBalanceNote.trim()) {
          page.drawText(
            truncateToWidth(form.blank.beginningBalanceNote.trim(), balBoxW - 14, 9.5, true),
            {
              x: balBoxX + 7,
              y: y - 25,
              size: 9.5,
              font: fontBold,
              color: inkPrimary,
            },
          );
        } else {
          page.drawLine({
            start: { x: balBoxX + 7, y: y - 26 },
            end: { x: balBoxX + balBoxW - 7, y: y - 26 },
            thickness: 0.6,
            color: inkMuted,
            lineCap: LineCapStyle.Butt,
          });
        }

        y -= 44;
      } else {
        const contLeft = `${sanitizeWinAnsi(labels.blankTemplateTitle).toUpperCase()}  -  ${sanitizeWinAnsi(form.accountName.trim() || labels.notProvided)}`;
        const contRight = `${sanitizeWinAnsi(labels.continuedLabel).toUpperCase()}  (${pageIdx + 1}/${totalBlankPages})`;
        page.drawText(truncateToWidth(contLeft, contentW - 120, 8.2, true), {
          x: marginX,
          y: y - 9,
          size: 8.2,
          font: fontBold,
          color: accent,
        });
        const rw = fontRegular.widthOfTextAtSize(contRight, 7.2);
        page.drawText(contRight, {
          x: pageW - marginX - rw,
          y: y - 9,
          size: 7.2,
          font: fontRegular,
          color: inkMuted,
        });
        y -= 18;
      }

      // Column headers
      const tableHeaderH = 22;
      page.drawRectangle({
        x: marginX,
        y: y - tableHeaderH,
        width: contentW,
        height: tableHeaderH,
        color: accent,
      });

      colRects.forEach((col, cIdx) => {
        if (cIdx > 0) {
          page.drawLine({
            start: { x: col.x, y },
            end: { x: col.x, y: y - tableHeaderH },
            thickness: 0.4,
            color: white,
            lineCap: LineCapStyle.Butt,
          });
        }
        const txt = truncateToWidth(col.label.toUpperCase(), col.w - 6, 6.7, true);
        const ty = y - 14;
        if (col.align === 'right') {
          drawTextRight(page, txt, col.x, col.w, ty, 6.7, true, white, 5);
        } else if (col.align === 'center') {
          drawTextCenter(page, txt, col.x, col.w, ty, 6.7, true, white);
        } else {
          page.drawText(txt, {
            x: col.x + 5,
            y: ty,
            size: 6.7,
            font: fontBold,
            color: white,
          });
        }
      });

      y -= tableHeaderH;

      const rowCount = estimateBlankRowsPerPage(
        form.paperSize,
        form.orientation,
        form.blank.rowHeight,
        form.blank.includeReconciliationBox,
        isFirst,
      );

      for (let r = 0; r < rowCount; r += 1) {
        if (form.blank.zebraTint && r % 2 === 1) {
          page.drawRectangle({
            x: marginX,
            y: y - rowPt,
            width: contentW,
            height: rowPt,
            color: zebra,
          });
        }

        // Row bottom line
        page.drawLine({
          start: { x: marginX, y: y - rowPt },
          end: { x: marginX + contentW, y: y - rowPt },
          thickness: 0.45,
          color: border,
          lineCap: LineCapStyle.Projecting,
        });

        // Vertical column guides & checkbox outlines
        colRects.forEach((col, cIdx) => {
          if (cIdx > 0) {
            page.drawLine({
              start: { x: col.x, y },
              end: { x: col.x, y: y - rowPt },
              thickness: 0.35,
              color: border,
              lineCap: LineCapStyle.Butt,
            });
          }
          if (col.key === 'colCleared' || col.key === 'colPaid' || col.key === 'colTax') {
            const boxSize = Math.min(8.5, rowPt * 0.42);
            page.drawRectangle({
              x: col.x + (col.w - boxSize) / 2,
              y: y - rowPt / 2 - boxSize / 2,
              width: boxSize,
              height: boxSize,
              borderColor: border,
              borderWidth: 0.55,
              color: white,
            });
          }
        });

        y -= rowPt;
      }

      // Outer table border
      const tableH = rowCount * rowPt + tableHeaderH;
      page.drawRectangle({
        x: marginX,
        y,
        width: contentW,
        height: tableH,
        borderColor: accent,
        borderWidth: 0.75,
      });

      // Optional Reconciliation Summary Box footer for pen entry
      if (form.blank.includeReconciliationBox) {
        y -= 10;
        const boxH = 72;
        page.drawRectangle({
          x: marginX,
          y: y - boxH,
          width: contentW,
          height: boxH,
          color: tint,
          borderColor: border,
          borderWidth: 0.75,
          borderDashArray: [3, 2],
        });
        page.drawText(sanitizeWinAnsi(labels.reconHeading).toUpperCase(), {
          x: marginX + 8,
          y: y - 12,
          size: 7,
          font: fontBold,
          color: accentDark,
        });

        const fieldColW = (contentW - 28) / 2;
        const drawFillField = (fx: number, fy: number, lbl: string) => {
          page.drawText(sanitizeWinAnsi(lbl), {
            x: fx,
            y: fy,
            size: 6.7,
            font: fontRegular,
            color: inkBody,
          });
          page.drawLine({
            start: { x: fx + fieldColW - 88, y: fy - 1 },
            end: { x: fx + fieldColW, y: fy - 1 },
            thickness: 0.55,
            color: inkMuted,
            lineCap: LineCapStyle.Butt,
          });
        };

        const leftX = marginX + 8;
        const rightX = marginX + 18 + fieldColW;
        drawFillField(leftX, y - 28, labels.writeInStatementBal);
        drawFillField(leftX, y - 43, labels.writeInPlusDeposits);
        drawFillField(leftX, y - 58, labels.writeInMinusChecks);
        drawFillField(rightX, y - 28, labels.writeInAdjustedBal);
        drawFillField(rightX, y - 43, labels.writeInCheckbookBal);
        drawFillField(rightX, y - 58, labels.writeInDifference);
      }
    }

    drawFooterAllPages(pages);
    const bytes = await doc.save();
    return { bytes, pageCount: totalBlankPages };
  }

  // --- REGISTER MODE (TYPED TRANSACTIONS + RECONCILIATION) ---
  let page = doc.addPage([pageW, pageH]);
  pages.push(page);
  let y = pageH - marginTop;

  const isLandscape = form.orientation === 'landscape';
  const refW = Math.round(contentW * (isLandscape ? 0.08 : 0.095));
  const dateW = Math.round(contentW * (isLandscape ? 0.1 : 0.115));
  const catW = Math.round(contentW * (isLandscape ? 0.13 : 0.135));
  const payW = Math.round(contentW * (isLandscape ? 0.11 : 0.12));
  const clrW = Math.round(contentW * 0.045);
  const depW = Math.round(contentW * (isLandscape ? 0.11 : 0.12));
  const balW = Math.round(contentW * (isLandscape ? 0.115 : 0.125));
  const payeeW = contentW - (refW + dateW + catW + payW + clrW + depW + balW);

  const cols = {
    ref: { x: marginX, w: refW },
    date: { x: marginX + refW, w: dateW },
    payee: { x: marginX + refW + dateW, w: payeeW },
    cat: { x: marginX + refW + dateW + payeeW, w: catW },
    pay: { x: marginX + refW + dateW + payeeW + catW, w: payW },
    clr: { x: marginX + refW + dateW + payeeW + catW + payW, w: clrW },
    dep: { x: marginX + refW + dateW + payeeW + catW + payW + clrW, w: depW },
    bal: { x: marginX + refW + dateW + payeeW + catW + payW + clrW + depW, w: balW },
  };

  const drawContinuationHeader = () => {
    const leftTxt = `${sanitizeWinAnsi(labels.docTitleRegister).toUpperCase()}  -  ${accountTitle}`;
    const rightTxt = sanitizeWinAnsi(labels.continuedLabel).toUpperCase();
    page.drawText(truncateToWidth(leftTxt, contentW - 100, 8, true), {
      x: marginX,
      y: y - 9,
      size: 8,
      font: fontBold,
      color: accent,
    });
    const rw = fontRegular.widthOfTextAtSize(rightTxt, 7);
    page.drawText(rightTxt, {
      x: pageW - marginX - rw,
      y: y - 9,
      size: 7,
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
    y -= 22;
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

  // Masthead
  page.drawRectangle({
    x: marginX,
    y: y - 4,
    width: contentW,
    height: 4,
    color: accent,
  });
  y -= 12;

  page.drawText(sanitizeWinAnsi(labels.docTitleRegister).toUpperCase(), {
    x: marginX,
    y: y - 13,
    size: 16,
    font: fontBold,
    color: accentDark,
  });
  page.drawText(
    truncateToWidth(
      form.accountRef.trim() ? `${accountTitle}  (${form.accountRef.trim()})` : accountTitle,
      contentW - 220,
      9.2,
      true,
    ),
    {
      x: marginX,
      y: y - 27,
      size: 9.2,
      font: fontBold,
      color: inkBody,
    },
  );
  const metaSubtitle = [
    form.periodLabel.trim() ? `${labels.periodLabel}: ${form.periodLabel.trim()}` : '',
    `${labels.currencyLabel}: ${form.currency}`,
  ]
    .filter(Boolean)
    .join('   |   ');
  page.drawText(truncateToWidth(metaSubtitle, contentW - 220, 7.6, false), {
    x: marginX,
    y: y - 38,
    size: 7.6,
    font: fontRegular,
    color: inkMuted,
  });

  // Top-right KPI summary card
  const kpiW = 204;
  const kpiH = 44;
  const kpiX = pageW - marginX - kpiW;
  page.drawRectangle({
    x: kpiX,
    y: y - kpiH,
    width: kpiW,
    height: kpiH,
    color: tint,
    borderColor: border,
    borderWidth: 0.7,
  });

  const kpiRows: Array<{ label: string; value: string; bold?: boolean; color?: typeof inkPrimary }> = [
    { label: labels.openingBalanceLabel, value: money(summary.openingBalanceCents) },
    { label: labels.totalDepositsLabel, value: `+${money(summary.totalDepositsCents)}`, color: positiveColor },
    {
      label: labels.endingBalanceLabel,
      value: money(summary.endingBalanceCents),
      bold: true,
      color: summary.endingBalanceCents < 0 ? negativeColor : accentDark,
    },
  ];
  let ky = y - 12;
  kpiRows.forEach((kr) => {
    page.drawText(truncateToWidth(kr.label, 108, 6.8, Boolean(kr.bold)), {
      x: kpiX + 7,
      y: ky,
      size: 6.8,
      font: kr.bold ? fontBold : fontRegular,
      color: kr.bold ? inkPrimary : inkMuted,
    });
    drawTextRight(
      page,
      kr.value,
      kpiX,
      kpiW,
      ky,
      kr.bold ? 8.3 : 7.3,
      Boolean(kr.bold),
      kr.color ?? inkPrimary,
      7,
    );
    ky -= 13;
  });

  y -= 54;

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
    const hs = 6.6;
    page.drawText(truncateToWidth(labels.colRef.toUpperCase(), cols.ref.w - 6, hs, true), {
      x: cols.ref.x + 4,
      y: ty,
      size: hs,
      font: fontBold,
      color: white,
    });
    page.drawText(truncateToWidth(labels.colDate.toUpperCase(), cols.date.w - 6, hs, true), {
      x: cols.date.x + 4,
      y: ty,
      size: hs,
      font: fontBold,
      color: white,
    });
    page.drawText(truncateToWidth(labels.colPayee.toUpperCase(), cols.payee.w - 8, hs, true), {
      x: cols.payee.x + 4,
      y: ty,
      size: hs,
      font: fontBold,
      color: white,
    });
    page.drawText(truncateToWidth(labels.colCategory.toUpperCase(), cols.cat.w - 6, hs, true), {
      x: cols.cat.x + 4,
      y: ty,
      size: hs,
      font: fontBold,
      color: white,
    });
    drawTextRight(
      page,
      truncateToWidth(labels.colPayment.toUpperCase(), cols.pay.w - 6, hs, true),
      cols.pay.x,
      cols.pay.w,
      ty,
      hs,
      true,
      white,
      4,
    );
    drawTextCenter(
      page,
      truncateToWidth(labels.colCleared, cols.clr.w - 2, hs, true),
      cols.clr.x,
      cols.clr.w,
      ty,
      hs,
      true,
      white,
    );
    drawTextRight(
      page,
      truncateToWidth(labels.colDeposit.toUpperCase(), cols.dep.w - 6, hs, true),
      cols.dep.x,
      cols.dep.w,
      ty,
      hs,
      true,
      white,
      4,
    );
    drawTextRight(
      page,
      truncateToWidth(labels.colBalance.toUpperCase(), cols.bal.w - 6, hs, true),
      cols.bal.x,
      cols.bal.w,
      ty,
      hs,
      true,
      white,
      4,
    );
    y -= hh;
  };

  drawTableHeader();

  // Opening balance anchor row
  const openRowH = 18;
  page.drawRectangle({
    x: marginX,
    y: y - openRowH,
    width: contentW,
    height: openRowH,
    color: tint,
  });
  page.drawLine({
    start: { x: marginX, y: y - openRowH },
    end: { x: marginX + contentW, y: y - openRowH },
    thickness: 0.5,
    color: border,
    lineCap: LineCapStyle.Projecting,
  });
  page.drawText(sanitizeWinAnsi(labels.openingBalanceLabel), {
    x: cols.payee.x + 4,
    y: y - 12,
    size: 7.4,
    font: fontBold,
    color: accentDark,
  });
  drawTextRight(
    page,
    money(summary.openingBalanceCents),
    cols.bal.x,
    cols.bal.w,
    y - 12,
    7.6,
    true,
    accentDark,
    4,
  );
  y -= openRowH;

  // Transaction rows
  const rowH = Math.max(18, Math.min(26, ROW_HEIGHT_SPECS[form.rowHeight].pt - 2));
  summary.rows.forEach((row, idx) => {
    if (ensureSpace(rowH)) {
      drawTableHeader();
    }
    if (form.zebraTint && idx % 2 === 1) {
      page.drawRectangle({
        x: marginX,
        y: y - rowH,
        width: contentW,
        height: rowH,
        color: zebra,
      });
    }
    page.drawLine({
      start: { x: marginX, y: y - rowH },
      end: { x: marginX + contentW, y: y - rowH },
      thickness: 0.4,
      color: border,
      lineCap: LineCapStyle.Projecting,
    });

    const textY = y - rowH / 2 - 2.6;
    page.drawText(truncateToWidth(row.entry.refNumber.trim(), cols.ref.w - 6, 6.9, false), {
      x: cols.ref.x + 4,
      y: textY,
      size: 6.9,
      font: fontRegular,
      color: inkMuted,
    });
    page.drawText(truncateToWidth(row.entry.date.trim(), cols.date.w - 6, 6.9, false), {
      x: cols.date.x + 4,
      y: textY,
      size: 6.9,
      font: fontRegular,
      color: inkBody,
    });
    page.drawText(
      truncateToWidth(row.entry.payee.trim() || '-', cols.payee.w - 8, 7.3, false),
      {
        x: cols.payee.x + 4,
        y: textY,
        size: 7.3,
        font: fontRegular,
        color: inkPrimary,
      },
    );
    page.drawText(
      truncateToWidth(categoryLabels[row.entry.category] ?? row.entry.category, cols.cat.w - 6, 6.6, false),
      {
        x: cols.cat.x + 4,
        y: textY,
        size: 6.6,
        font: fontRegular,
        color: inkMuted,
      },
    );

    if (row.paymentCents > 0) {
      drawTextRight(
        page,
        money(row.paymentCents),
        cols.pay.x,
        cols.pay.w,
        textY,
        7.2,
        false,
        negativeColor,
        4,
      );
    }

    // Vector checkbox
    const cbSize = 7.5;
    const cbX = cols.clr.x + (cols.clr.w - cbSize) / 2;
    const cbY = y - rowH / 2 - cbSize / 2;
    page.drawRectangle({
      x: cbX,
      y: cbY,
      width: cbSize,
      height: cbSize,
      borderColor: row.entry.cleared ? accent : border,
      borderWidth: 0.6,
      color: row.entry.cleared ? balancedBg : white,
    });
    if (row.entry.cleared) {
      drawCheckmark(page, cbX + cbSize / 2, cbY + cbSize / 2, 5.5, accent);
    }

    if (row.depositCents > 0) {
      drawTextRight(
        page,
        money(row.depositCents),
        cols.dep.x,
        cols.dep.w,
        textY,
        7.2,
        false,
        positiveColor,
        4,
      );
    }

    drawTextRight(
      page,
      money(row.runningBalanceCents),
      cols.bal.x,
      cols.bal.w,
      textY,
      7.3,
      true,
      row.runningBalanceCents < 0 ? negativeColor : inkPrimary,
      4,
    );

    y -= rowH;
  });

  // Totals row
  ensureSpace(22);
  const totH = 20;
  page.drawRectangle({
    x: marginX,
    y: y - totH,
    width: contentW,
    height: totH,
    color: tint,
    borderColor: accent,
    borderWidth: 0.7,
  });
  page.drawText(sanitizeWinAnsi(labels.sheetTotalsLabel).toUpperCase(), {
    x: cols.payee.x + 4,
    y: y - 13,
    size: 7.0,
    font: fontBold,
    color: accentDark,
  });
  drawTextRight(
    page,
    money(summary.totalPaymentsCents),
    cols.pay.x,
    cols.pay.w,
    y - 13,
    7.2,
    true,
    negativeColor,
    4,
  );
  drawTextRight(
    page,
    money(summary.totalDepositsCents),
    cols.dep.x,
    cols.dep.w,
    y - 13,
    7.2,
    true,
    positiveColor,
    4,
  );
  drawTextRight(
    page,
    money(summary.endingBalanceCents),
    cols.bal.x,
    cols.bal.w,
    y - 13,
    7.4,
    true,
    summary.endingBalanceCents < 0 ? negativeColor : accentDark,
    4,
  );
  y -= totH + 14;

  // Side-by-side: Bank Statement Reconciliation Box + Category Spend Summary
  const reconH = 104;
  ensureSpace(reconH + 8);
  const gap = 12;
  const reconW = Math.round(contentW * 0.56);
  const catWBox = contentW - reconW - gap;
  const boxTopY = y;

  // Reconciliation box
  page.drawRectangle({
    x: marginX,
    y: boxTopY - reconH,
    width: reconW,
    height: reconH,
    color: white,
    borderColor: border,
    borderWidth: 0.75,
  });
  page.drawRectangle({
    x: marginX,
    y: boxTopY - 17,
    width: reconW,
    height: 17,
    color: tint,
  });
  page.drawText(truncateToWidth(labels.reconHeading.toUpperCase(), reconW - 90, 6.8, true), {
    x: marginX + 7,
    y: boxTopY - 11.5,
    size: 6.8,
    font: fontBold,
    color: accentDark,
  });
  // Status pill
  const statusTxt = sanitizeWinAnsi(
    reconciliation.isBalanced ? labels.statusBalanced : labels.statusUnbalanced,
  ).toUpperCase();
  const pillW = Math.max(58, fontBold.widthOfTextAtSize(statusTxt, 6.0) + 12);
  page.drawRectangle({
    x: marginX + reconW - pillW - 5,
    y: boxTopY - 14.5,
    width: pillW,
    height: 12,
    color: reconciliation.isBalanced ? balancedBg : warnBg,
    borderColor: reconciliation.isBalanced ? positiveColor : negativeColor,
    borderWidth: 0.55,
  });
  drawTextCenter(
    page,
    statusTxt,
    marginX + reconW - pillW - 5,
    pillW,
    boxTopY - 10.6,
    6.0,
    true,
    reconciliation.isBalanced ? positiveColor : negativeColor,
  );

  const reconLines: Array<{ label: string; value: string; bold?: boolean; color?: typeof inkPrimary }> = [
    {
      label: form.statementDate.trim()
        ? `${labels.statementBalanceLabel} (${form.statementDate.trim()})`
        : labels.statementBalanceLabel,
      value: money(reconciliation.statementBalanceCents),
    },
    {
      label: labels.plusOutstandingDeposits,
      value: `+${money(reconciliation.outstandingDepositsCents)}`,
      color: positiveColor,
    },
    {
      label: labels.minusOutstandingChecks,
      value: `-${money(reconciliation.outstandingChecksCents)}`,
      color: negativeColor,
    },
    {
      label: labels.adjustedStatementLabel,
      value: money(reconciliation.adjustedStatementBalanceCents),
      bold: true,
    },
    {
      label: labels.registerBalanceLabel,
      value: money(reconciliation.registerBalanceCents),
      bold: true,
    },
    {
      label: labels.differenceLabel,
      value: money(reconciliation.differenceCents),
      bold: true,
      color: reconciliation.isBalanced ? positiveColor : negativeColor,
    },
  ];
  let ry = boxTopY - 29;
  reconLines.forEach((rl, i) => {
    if (i === 3) {
      page.drawLine({
        start: { x: marginX + 7, y: ry + 8 },
        end: { x: marginX + reconW - 7, y: ry + 8 },
        thickness: 0.45,
        color: border,
        lineCap: LineCapStyle.Butt,
      });
    }
    page.drawText(truncateToWidth(rl.label, reconW - 96, 6.9, Boolean(rl.bold)), {
      x: marginX + 7,
      y: ry,
      size: 6.9,
      font: rl.bold ? fontBold : fontRegular,
      color: rl.bold ? inkPrimary : inkBody,
    });
    drawTextRight(
      page,
      rl.value,
      marginX,
      reconW,
      ry,
      7.1,
      Boolean(rl.bold),
      rl.color ?? inkPrimary,
      7,
    );
    ry -= 13;
  });

  // Category spend summary box
  const catBoxX = marginX + reconW + gap;
  page.drawRectangle({
    x: catBoxX,
    y: boxTopY - reconH,
    width: catWBox,
    height: reconH,
    color: white,
    borderColor: border,
    borderWidth: 0.75,
  });
  page.drawRectangle({
    x: catBoxX,
    y: boxTopY - 17,
    width: catWBox,
    height: 17,
    color: tint,
  });
  page.drawText(truncateToWidth(labels.categoryHeading.toUpperCase(), catWBox - 12, 6.8, true), {
    x: catBoxX + 7,
    y: boxTopY - 11.5,
    size: 6.8,
    font: fontBold,
    color: accentDark,
  });

  let cy = boxTopY - 29;
  categories.slice(0, 6).forEach((item) => {
    const labelTxt = truncateToWidth(categoryLabels[item.category] ?? item.category, catWBox - 94, 6.7, false);
    const pct = `${Math.round(item.share * 100)}%`;
    page.drawText(labelTxt, {
      x: catBoxX + 7,
      y: cy,
      size: 6.7,
      font: fontRegular,
      color: inkBody,
    });
    drawTextRight(
      page,
      `${money(item.amountCents)} (${pct})`,
      catBoxX,
      catWBox,
      cy,
      6.5,
      false,
      inkPrimary,
      7,
    );
    // Tiny horizontal bar underneath
    const barTrackW = catWBox - 14;
    page.drawRectangle({
      x: catBoxX + 7,
      y: cy - 3.5,
      width: barTrackW,
      height: 2,
      color: tint,
    });
    page.drawRectangle({
      x: catBoxX + 7,
      y: cy - 3.5,
      width: Math.max(2, barTrackW * item.share),
      height: 2,
      color: accent,
    });
    cy -= 12.2;
  });

  drawFooterAllPages(pages);
  const bytes = await doc.save();
  return { bytes, pageCount: pages.length };
}
