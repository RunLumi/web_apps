import {
  formatHours,
  formatMoney,
  parseHexColor,
  sanitizeForWinAnsi,
  type TimesheetInput,
  type TimesheetTotals,
} from './timesheet';

export interface TimesheetPdfLabels {
  docTitle: string;
  docSubtitle: string;
  timesheetNo: string;
  period: string;
  issueDate: string;
  contractor: string;
  client: string;
  department: string;
  projectPo: string;
  taxIdRef: string;
  notW9Notice: string;
  colDate: string;
  colShift: string;
  colBreak: string;
  colTask: string;
  colBillable: string;
  colReg: string;
  colOt: string;
  colTotal: string;
  yes: string;
  no: string;
  overnightTag: string;
  summaryHeading: string;
  regularHours: string;
  overtimeHours: string;
  nonBillableHours: string;
  laborSubtotal: string;
  expenses: string;
  grandTotal: string;
  notes: string;
  contractorSignature: string;
  clientSignature: string;
  dateSigned: string;
  pageOf: string; // e.g., "Page {page} of {total}"
  toConnector: string;
  emptyRows: string;
  continued: string;
}

export class TimesheetPdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimesheetPdfError';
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

function formatPageOf(template: string, page: number, total: number): string {
  return template.replace('{page}', String(page)).replace('{total}', String(total));
}

export async function generateTimesheetPdf(
  input: TimesheetInput,
  totals: TimesheetTotals,
  labels: TimesheetPdfLabels,
): Promise<Uint8Array> {
  const parsed = parseHexColor(totals.accentHex);
  if (!parsed) {
    throw new TimesheetPdfError('Invalid accent color.');
  }

  try {
    const { PDFDocument, StandardFonts, rgb, LineCapStyle } = await import('pdf-lib');
    const doc = await PDFDocument.create();

    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const fontItalic = await doc.embedFont(StandardFonts.HelveticaOblique);

    const accent = rgb(parsed.r, parsed.g, parsed.b);
    const accentSoft = rgb(
      parsed.r * 0.08 + 0.92,
      parsed.g * 0.08 + 0.92,
      parsed.b * 0.08 + 0.92,
    );
    const accentMuted = rgb(
      parsed.r * 0.25 + 0.75,
      parsed.g * 0.25 + 0.75,
      parsed.b * 0.25 + 0.75,
    );
    const dark = rgb(0.1, 0.12, 0.16);
    const muted = rgb(0.39, 0.43, 0.49);
    const rule = rgb(0.8, 0.83, 0.87);
    const subtleBg = rgb(0.968, 0.974, 0.982);
    const otAmber = rgb(0.71, 0.35, 0.05);
    const nonBillSlate = rgb(0.45, 0.49, 0.55);
    const white = rgb(1, 1, 1);

    const { width, height } = totals.paperDimensionsPt;
    const marginX = 36;
    const contentW = width - marginX * 2;
    const rightEdge = marginX + contentW;
    const footerY = 26;
    const bottomSafeY = 48;

    const clean = (s: string) => sanitizeForWinAnsi(s);
    const fmt = (val: number) => clean(formatMoney(val, totals.currency, true));

    const drawRightText = (
      page: ReturnType<typeof doc.addPage>,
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

    // Column geometry summing strictly to contentW
    const colDateW = 62;
    const colShiftW = 78;
    const colBreakW = 36;
    const colBillW = 38;
    const colRegW = 38;
    const colOtW = 36;
    const colTotW = 42;
    const colTaskW = Math.max(
      90,
      contentW - (colDateW + colShiftW + colBreakW + colBillW + colRegW + colOtW + colTotW),
    );

    const xDate = marginX;
    const xShift = xDate + colDateW;
    const xBreak = xShift + colShiftW;
    const xTask = xBreak + colBreakW;
    const xBill = xTask + colTaskW;
    const xReg = xBill + colBillW;
    const xOt = xReg + colRegW;
    const xTot = xOt + colOtW;

    const drawTableHeader = (page: ReturnType<typeof doc.addPage>, topY: number): number => {
      const h = 21;
      page.drawRectangle({
        x: marginX,
        y: topY - h,
        width: contentW,
        height: h,
        color: accentSoft,
        borderColor: accentMuted,
        borderWidth: 0.6,
      });
      const textY = topY - h + 7;
      page.drawText(clean(labels.colDate).toUpperCase(), {
        x: xDate + 5,
        y: textY,
        size: 6.7,
        font: fontBold,
        color: accent,
      });
      page.drawText(clean(labels.colShift).toUpperCase(), {
        x: xShift + 3,
        y: textY,
        size: 6.7,
        font: fontBold,
        color: accent,
      });
      drawRightText(page, clean(labels.colBreak).toUpperCase(), xBreak + colBreakW - 4, textY, 6.7, fontBold, accent);
      page.drawText(clean(labels.colTask).toUpperCase(), {
        x: xTask + 6,
        y: textY,
        size: 6.7,
        font: fontBold,
        color: accent,
      });
      page.drawText(clean(labels.colBillable).toUpperCase(), {
        x: xBill + 4,
        y: textY,
        size: 6.5,
        font: fontBold,
        color: accent,
      });
      drawRightText(page, clean(labels.colReg).toUpperCase(), xReg + colRegW - 4, textY, 6.7, fontBold, accent);
      drawRightText(page, clean(labels.colOt).toUpperCase(), xOt + colOtW - 4, textY, 6.7, fontBold, accent);
      drawRightText(page, clean(labels.colTotal).toUpperCase(), xTot + colTotW - 5, textY, 6.7, fontBold, accent);
      return topY - h;
    };

    const drawPageHeaderFirst = (page: ReturnType<typeof doc.addPage>): number => {
      const bandH = 66;
      page.drawRectangle({
        x: 0,
        y: height - bandH,
        width,
        height: bandH,
        color: accent,
      });
      page.drawText(clean(labels.docTitle).toUpperCase(), {
        x: marginX,
        y: height - 30,
        size: 16.5,
        font: fontBold,
        color: white,
      });
      page.drawText(clean(labels.docSubtitle), {
        x: marginX,
        y: height - 47,
        size: 8.2,
        font: fontRegular,
        color: rgb(0.9, 0.94, 0.98),
      });
      drawRightText(
        page,
        `${labels.timesheetNo}: ${input.timesheetNumber || '-'}`,
        rightEdge,
        height - 29,
        9.5,
        fontBold,
        white,
      );
      const periodText = `${totals.periodStart} ${labels.toConnector} ${totals.periodEnd}`;
      drawRightText(
        page,
        `${labels.period}: ${periodText}`,
        rightEdge,
        height - 43,
        8,
        fontRegular,
        rgb(0.92, 0.95, 0.98),
      );
      if (input.issueDate.trim()) {
        drawRightText(
          page,
          `${labels.issueDate}: ${input.issueDate.trim()}`,
          rightEdge,
          height - 55,
          7.3,
          fontRegular,
          rgb(0.84, 0.89, 0.94),
        );
      }

      let y = height - bandH - 18;

      // Contractor & Client 2-column grid
      const colGap = 24;
      const halfW = (contentW - colGap) / 2;

      const drawParty = (
        heading: string,
        primary: string,
        secondaryLines: string[],
        x: number,
        startY: number,
      ): number => {
        let cy = startY;
        page.drawText(clean(heading).toUpperCase(), {
          x,
          y: cy,
          size: 7,
          font: fontBold,
          color: accent,
        });
        cy -= 12.5;
        const pLines = wrapText(primary || '-', halfW, (s) => fontBold.widthOfTextAtSize(s, 9.5)).slice(0, 2);
        for (const line of pLines) {
          page.drawText(line, { x, y: cy, size: 9.5, font: fontBold, color: dark });
          cy -= 11.5;
        }
        for (const raw of secondaryLines) {
          if (!raw.trim()) continue;
          const wrapped = wrapText(raw.trim(), halfW, (s) => fontRegular.widthOfTextAtSize(s, 7.8)).slice(0, 2);
          for (const line of wrapped) {
            page.drawText(line, { x, y: cy, size: 7.8, font: fontRegular, color: muted });
            cy -= 10.5;
          }
        }
        return cy;
      };

      const contractorEnd = drawParty(
        labels.contractor,
        input.contractorName || input.contractorBusiness || '-',
        [
          input.contractorName && input.contractorBusiness ? input.contractorBusiness : '',
          input.contractorAddress,
          input.contractorEmail,
        ],
        marginX,
        y,
      );

      const clientEnd = drawParty(
        labels.client,
        input.clientCompany || input.clientName || '-',
        [
          input.clientCompany && input.clientName ? input.clientName : '',
          input.clientDepartment ? `${labels.department}: ${input.clientDepartment}` : '',
          input.projectPo ? `${labels.projectPo}: ${input.projectPo}` : '',
        ],
        marginX + halfW + colGap,
        y,
      );

      y = Math.min(contractorEnd, clientEnd) - 8;

      // Dashed reference bar (optional masked Tax ID / EIN Reference + honesty disclaimer)
      const refBoxH = input.maskedTaxId.trim() ? 28 : 19;
      page.drawRectangle({
        x: marginX,
        y: y - refBoxH,
        width: contentW,
        height: refBoxH,
        color: subtleBg,
        borderColor: rule,
        borderWidth: 0.7,
        borderDashArray: [3, 2],
      });
      if (input.maskedTaxId.trim()) {
        page.drawText(
          clean(`${labels.taxIdRef.toUpperCase()}: ${input.maskedTaxId.trim()}`),
          {
            x: marginX + 8,
            y: y - 11.5,
            size: 7.4,
            font: fontBold,
            color: dark,
          },
        );
        page.drawText(clean(labels.notW9Notice), {
          x: marginX + 8,
          y: y - 22,
          size: 6.7,
          font: fontItalic,
          color: muted,
        });
      } else {
        page.drawText(clean(labels.notW9Notice), {
          x: marginX + 8,
          y: y - 12,
          size: 6.8,
          font: fontItalic,
          color: muted,
        });
      }

      y -= refBoxH + 14;
      return y;
    };

    const drawPageHeaderContinuation = (page: ReturnType<typeof doc.addPage>): number => {
      const bandH = 34;
      page.drawRectangle({
        x: 0,
        y: height - bandH,
        width,
        height: bandH,
        color: accent,
      });
      page.drawText(clean(`${labels.docTitle} — ${labels.continued}`).toUpperCase(), {
        x: marginX,
        y: height - 21,
        size: 10.5,
        font: fontBold,
        color: white,
      });
      drawRightText(
        page,
        `${labels.timesheetNo}: ${input.timesheetNumber || '-'}`,
        rightEdge,
        height - 21,
        8.5,
        fontBold,
        white,
      );
      return height - bandH - 18;
    };

    let page = doc.addPage([width, height]);
    const pages: ReturnType<typeof doc.addPage>[] = [page];
    let y = drawPageHeaderFirst(page);
    y = drawTableHeader(page, y);

    const rowHeight = 18;

    if (totals.rows.length === 0) {
      page.drawRectangle({
        x: marginX,
        y: y - 26,
        width: contentW,
        height: 26,
        color: white,
        borderColor: rule,
        borderWidth: 0.4,
      });
      page.drawText(clean(labels.emptyRows), {
        x: marginX + 10,
        y: y - 16,
        size: 8.2,
        font: fontItalic,
        color: muted,
      });
      y -= 32;
    } else {
      for (let i = 0; i < totals.rows.length; i += 1) {
        const row = totals.rows[i];
        const taskWrapped = wrapText(row.task || '-', colTaskW - 10, (s) =>
          fontRegular.widthOfTextAtSize(s, 7.6),
        ).slice(0, 2);
        const currentRowH = taskWrapped.length > 1 ? 26 : rowHeight;

        if (y - currentRowH < bottomSafeY + 12) {
          page = doc.addPage([width, height]);
          pages.push(page);
          y = drawPageHeaderContinuation(page);
          y = drawTableHeader(page, y);
        }

        if (i % 2 === 1) {
          page.drawRectangle({
            x: marginX,
            y: y - currentRowH,
            width: contentW,
            height: currentRowH,
            color: subtleBg,
          });
        }

        const baseLineY = y - 12;
        page.drawText(clean(row.date || '-'), {
          x: xDate + 5,
          y: baseLineY,
          size: 7.7,
          font: fontRegular,
          color: dark,
        });

        const shiftLabel =
          row.startTime && row.endTime
            ? `${row.startTime}-${row.endTime}${row.isOvernight ? ` ${labels.overnightTag}` : ''}`
            : '-';
        page.drawText(clean(shiftLabel), {
          x: xShift + 3,
          y: baseLineY,
          size: 7.3,
          font: fontRegular,
          color: row.isOvernight ? otAmber : dark,
        });

        drawRightText(
          page,
          `${row.breakMinutes}m`,
          xBreak + colBreakW - 4,
          baseLineY,
          7.5,
          fontRegular,
          muted,
        );

        for (let t = 0; t < taskWrapped.length; t += 1) {
          page.drawText(taskWrapped[t], {
            x: xTask + 6,
            y: baseLineY - t * 9.5,
            size: 7.5,
            font: fontRegular,
            color: dark,
          });
        }

        page.drawText(clean(row.billable ? labels.yes : labels.no), {
          x: xBill + 6,
          y: baseLineY,
          size: 7.3,
          font: fontBold,
          color: row.billable ? accent : nonBillSlate,
        });

        drawRightText(
          page,
          row.regularMinutes > 0 ? formatHours(row.regularHours) : '-',
          xReg + colRegW - 4,
          baseLineY,
          7.6,
          fontRegular,
          dark,
        );

        drawRightText(
          page,
          row.overtimeMinutes > 0 ? formatHours(row.overtimeHours) : '-',
          xOt + colOtW - 4,
          baseLineY,
          7.6,
          row.overtimeMinutes > 0 ? fontBold : fontRegular,
          row.overtimeMinutes > 0 ? otAmber : muted,
        );

        drawRightText(
          page,
          formatHours(row.hours),
          xTot + colTotW - 5,
          baseLineY,
          7.8,
          fontBold,
          row.billable ? dark : nonBillSlate,
        );

        y -= currentRowH;
        page.drawLine({
          start: { x: marginX, y },
          end: { x: rightEdge, y },
          thickness: 0.35,
          color: rule,
          lineCap: LineCapStyle.Butt,
        });
      }
    }

    // Ensure room for Totals box + Notes + Signature lines
    const neededSummaryH = 195;
    if (y - neededSummaryH < bottomSafeY) {
      page = doc.addPage([width, height]);
      pages.push(page);
      y = drawPageHeaderContinuation(page);
    } else {
      y -= 18;
    }

    // 2-column summary band: left = notes & expenses note, right = billing totals box
    const totalsBoxW = contentW * 0.48;
    const totalsX = rightEdge - totalsBoxW;
    const notesW = contentW - totalsBoxW - 20;

    let leftY = y;
    if (input.expensesNote.trim() && totals.expenses > 0) {
      page.drawText(clean(labels.expenses).toUpperCase(), {
        x: marginX,
        y: leftY - 8,
        size: 7,
        font: fontBold,
        color: accent,
      });
      leftY -= 19;
      const expLines = wrapText(input.expensesNote.trim(), notesW, (s) =>
        fontRegular.widthOfTextAtSize(s, 7.8),
      ).slice(0, 3);
      for (const line of expLines) {
        page.drawText(line, { x: marginX, y: leftY, size: 7.8, font: fontRegular, color: muted });
        leftY -= 10.5;
      }
      leftY -= 6;
    }

    if (input.notes.trim()) {
      page.drawText(clean(labels.notes).toUpperCase(), {
        x: marginX,
        y: leftY - 8,
        size: 7,
        font: fontBold,
        color: accent,
      });
      leftY -= 19;
      const noteLines = wrapText(input.notes.trim(), notesW, (s) =>
        fontRegular.widthOfTextAtSize(s, 7.8),
      ).slice(0, 5);
      for (const line of noteLines) {
        page.drawText(line, { x: marginX, y: leftY, size: 7.8, font: fontRegular, color: dark });
        leftY -= 10.8;
      }
    }

    // Totals Box
    let rightY = y;
    const totHeaderH = 19;
    page.drawRectangle({
      x: totalsX,
      y: rightY - totHeaderH,
      width: totalsBoxW,
      height: totHeaderH,
      color: accentSoft,
      borderColor: accentMuted,
      borderWidth: 0.6,
    });
    page.drawText(clean(labels.summaryHeading).toUpperCase(), {
      x: totalsX + 8,
      y: rightY - 12.5,
      size: 7.2,
      font: fontBold,
      color: accent,
    });
    rightY -= totHeaderH;

    const totalLines: { label: string; value: string; bold?: boolean; highlight?: boolean; color?: typeof dark }[] = [
      {
        label: `${labels.regularHours} (${formatHours(totals.regularHours)} h x ${fmt(totals.hourlyRate)})`,
        value: fmt(totals.regularPay),
      },
    ];
    if (input.enableOvertime || totals.overtimeMinutes > 0) {
      totalLines.push({
        label: `${labels.overtimeHours} (${formatHours(totals.overtimeHours)} h x ${input.overtimeMultiplier}x)`,
        value: fmt(totals.overtimePay),
        color: totals.overtimeMinutes > 0 ? otAmber : muted,
      });
    }
    totalLines.push({
      label: `${labels.nonBillableHours} (${formatHours(totals.nonBillableHours)} h)`,
      value: fmt(0),
      color: nonBillSlate,
    });
    totalLines.push({
      label: labels.laborSubtotal,
      value: fmt(totals.laborSubtotal),
      bold: true,
    });
    if (totals.expenses > 0) {
      totalLines.push({
        label: labels.expenses,
        value: fmt(totals.expenses),
      });
    }
    totalLines.push({
      label: labels.grandTotal,
      value: fmt(totals.grandTotal),
      bold: true,
      highlight: true,
    });

    for (const line of totalLines) {
      const rh = line.highlight ? 25 : 18;
      if (line.highlight) {
        page.drawRectangle({
          x: totalsX,
          y: rightY - rh,
          width: totalsBoxW,
          height: rh,
          color: accent,
        });
      } else {
        page.drawRectangle({
          x: totalsX,
          y: rightY - rh,
          width: totalsBoxW,
          height: rh,
          color: white,
          borderColor: rule,
          borderWidth: 0.4,
        });
      }
      const textC = line.highlight ? white : line.color ?? dark;
      const font = line.bold ? fontBold : fontRegular;
      const ty = rightY - rh + (line.highlight ? 8.5 : 5.8);
      const labelText = wrapText(line.label, totalsBoxW - 86, (s) =>
        font.widthOfTextAtSize(s, line.highlight ? 8.5 : 7.2),
      )[0];
      page.drawText(labelText, {
        x: totalsX + 8,
        y: ty,
        size: line.highlight ? 8.5 : 7.2,
        font,
        color: textC,
      });
      drawRightText(
        page,
        line.value,
        rightEdge - 8,
        ty,
        line.highlight ? 9.5 : 7.8,
        line.bold ? fontBold : fontRegular,
        textC,
      );
      rightY -= rh;
    }

    // Signatures pinned below summary block (using dashArray + LineCapStyle.Butt)
    let sigSectionTop = Math.min(leftY, rightY) - 34;
    if (sigSectionTop - 26 < bottomSafeY) {
      page = doc.addPage([width, height]);
      pages.push(page);
      sigSectionTop = drawPageHeaderContinuation(page) - 42;
    }
    const sigY = sigSectionTop;
    const sigGap = 36;
    const sigW = (contentW - sigGap) / 2;

    const drawSignatureBlock = (x: number, label: string, nameHint: string) => {
      page.drawLine({
        start: { x, y: sigY },
        end: { x: x + sigW, y: sigY },
        thickness: 0.85,
        color: muted,
        dashArray: [3, 3],
        lineCap: LineCapStyle.Butt,
      });
      page.drawText(clean(label), {
        x,
        y: sigY - 12,
        size: 7.4,
        font: fontBold,
        color: dark,
      });
      if (nameHint.trim()) {
        page.drawText(clean(nameHint.trim()), {
          x,
          y: sigY - 22,
          size: 7,
          font: fontRegular,
          color: muted,
        });
      }
      drawRightText(page, clean(`${labels.dateSigned}: ___________`), x + sigW, sigY - 12, 6.8, fontRegular, muted);
    };

    drawSignatureBlock(marginX, labels.contractorSignature, input.contractorName);
    drawSignatureBlock(
      marginX + sigW + sigGap,
      labels.clientSignature,
      input.clientName || input.clientCompany,
    );

    // Stamp consistent footer & page numbers across all pages
    const totalPages = pages.length;
    for (let i = 0; i < totalPages; i += 1) {
      const p = pages[i];
      p.drawLine({
        start: { x: marginX, y: footerY + 12 },
        end: { x: rightEdge, y: footerY + 12 },
        thickness: 0.4,
        color: rule,
        lineCap: LineCapStyle.Butt,
      });
      p.drawText(clean(labels.notW9Notice), {
        x: marginX,
        y: footerY,
        size: 6.5,
        font: fontItalic,
        color: muted,
      });
      drawRightText(
        p,
        formatPageOf(labels.pageOf, i + 1, totalPages),
        rightEdge,
        footerY,
        6.8,
        fontRegular,
        muted,
      );
    }

    return await doc.save();
  } catch (err) {
    throw new TimesheetPdfError(
      err instanceof Error ? err.message : 'Failed to generate timesheet PDF.',
    );
  }
}
