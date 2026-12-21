import {
  amountToWords,
  computePricing,
  formatMoney,
  PAPER_SPECS,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  type BillOfSaleForm,
  type ItemFieldRow,
} from './billOfSale';

export interface BillOfSalePdfLabels {
  docTitle: string;
  originalBadge: string;
  sellerCopyBadge: string;
  buyerCopyBadge: string;
  templateLabel: string;
  refLabel: string;
  dateLabel: string;
  locationLabel: string;
  sellerHeading: string;
  buyerHeading: string;
  itemHeading: string;
  paymentHeading: string;
  priceLabel: string;
  writtenAmountLabel: string;
  methodLabel: string;
  tradeLabel: string;
  taxLabel: string;
  depositLabel: string;
  balanceDueLabel: string;
  totalLabel: string;
  termsHeading: string;
  lienFreeText: string;
  asIsHeading: string;
  asIsText: string;
  limitedWarrantyHeading: string;
  limitedWarrantyText: string;
  odometerHeading: string;
  odometerDisclosureText: string;
  additionalTermsLabel: string;
  signaturesHeading: string;
  sellerSignatureLabel: string;
  buyerSignatureLabel: string;
  printNameLabel: string;
  dateSignedLabel: string;
  witnessHeading: string;
  witness1Label: string;
  witness2Label: string;
  notaryHeading: string;
  notaryStateLabel: string;
  notaryCountyLabel: string;
  notaryBodyText: string;
  notarySignatureLabel: string;
  notaryCommissionLabel: string;
  notarySealLabel: string;
  footerDisclaimer: string;
  pageLabel: string;
  notProvided: string;
}

export interface GeneratedBillOfSalePdf {
  bytes: Uint8Array;
  pageCount: number;
}

export interface PdfSignatures {
  sellerPngDataUrl?: string | null;
  buyerPngDataUrl?: string | null;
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
 * Generates a crisp vector Bill of Sale PDF using lazy-loaded pdf-lib.
 * Never imports pdf-lib at module top level so initial page load stays lean.
 */
export async function generateBillOfSalePdf(
  form: BillOfSaleForm,
  itemRows: ItemFieldRow[],
  templateLabel: string,
  paymentMethodLabel: string,
  labels: BillOfSalePdfLabels,
  signatures: PdfSignatures = {},
): Promise<GeneratedBillOfSalePdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const paper = PAPER_SPECS[form.paperSize];
  const pageW = paper.widthPt;
  const pageH = paper.heightPt;
  const marginX = 42;
  const marginTop = 40;
  const marginBottom = 42;
  const contentW = pageW - marginX * 2;
  const footerReserve = 24;

  const doc = await PDFDocument.create();
  const titleSafe = sanitizeWinAnsi(labels.docTitle);
  const refSafe = sanitizeWinAnsi(form.documentRef);
  doc.setTitle(refSafe ? `${titleSafe} - ${refSafe}` : titleSafe);
  doc.setSubject(sanitizeWinAnsi(templateLabel));
  doc.setCreator('Lumi Bill of Sale Form & PDF Generator');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await doc.embedFont(StandardFonts.HelveticaOblique);

  // Palette: crisp legal document navy/charcoal with light neutral tints
  const inkPrimary = rgb(0.11, 0.14, 0.19);
  const inkBody = rgb(0.16, 0.19, 0.24);
  const inkMuted = rgb(0.41, 0.45, 0.52);
  const accent = rgb(0.12, 0.29, 0.46);
  const border = rgb(0.76, 0.8, 0.86);
  const borderStrong = rgb(0.28, 0.34, 0.42);
  const tintLight = rgb(0.95, 0.96, 0.98);
  const tintAccent = rgb(0.92, 0.95, 0.98);

  const sellerPngBytes =
    form.signatureMode === 'drawn' && signatures.sellerPngDataUrl
      ? dataUrlToUint8Array(signatures.sellerPngDataUrl)
      : null;
  const buyerPngBytes =
    form.signatureMode === 'drawn' && signatures.buyerPngDataUrl
      ? dataUrlToUint8Array(signatures.buyerPngDataUrl)
      : null;

  const sellerSigImg = sellerPngBytes ? await doc.embedPng(sellerPngBytes) : null;
  const buyerSigImg = buyerPngBytes ? await doc.embedPng(buyerPngBytes) : null;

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
          // Break unusually long single token (e.g., serial or URL)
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

  const pricing = computePricing(form);
  const priceText = sanitizeWinAnsi(formatMoney(pricing.price, form.currency));
  const amountWordsText = sanitizeWinAnsi(amountToWords(pricing.price, form.currency));
  const copies: string[] = form.duplicateCopies
    ? [labels.sellerCopyBadge, labels.buyerCopyBadge]
    : [labels.originalBadge];

  const allPages: ReturnType<typeof doc.addPage>[] = [];

  for (const copyBadgeRaw of copies) {
    let page = doc.addPage([pageW, pageH]);
    allPages.push(page);
    let y = pageH - marginTop;

    const minY = marginBottom + footerReserve;
    const ensureSpace = (neededHeight: number) => {
      if (y - neededHeight < minY) {
        page = doc.addPage([pageW, pageH]);
        allPages.push(page);
        y = pageH - marginTop;
        // Continuation mini header
        const contTitle = `${sanitizeWinAnsi(labels.docTitle).toUpperCase()} - ${sanitizeWinAnsi(copyBadgeRaw).toUpperCase()}`;
        page.drawText(contTitle, {
          x: marginX,
          y: y - 10,
          size: 8,
          font: fontBold,
          color: inkMuted,
        });
        page.drawLine({
          start: { x: marginX, y: y - 14 },
          end: { x: pageW - marginX, y: y - 14 },
          thickness: 0.6,
          color: border,
          lineCap: LineCapStyle.Projecting,
        });
        y -= 26;
      }
    };

    const drawSectionHeader = (title: string) => {
      ensureSpace(24);
      page.drawRectangle({
        x: marginX,
        y: y - 15,
        width: contentW,
        height: 15,
        color: tintAccent,
      });
      page.drawLine({
        start: { x: marginX, y: y - 15 },
        end: { x: pageW - marginX, y: y - 15 },
        thickness: 0.9,
        color: accent,
        lineCap: LineCapStyle.Projecting,
      });
      page.drawText(sanitizeWinAnsi(title).toUpperCase(), {
        x: marginX + 6,
        y: y - 11,
        size: 7.5,
        font: fontBold,
        color: accent,
      });
      y -= 21;
    };

    // 1. Document Masthead
    const badgeClean = sanitizeWinAnsi(copyBadgeRaw).toUpperCase();
    const badgeW = fontBold.widthOfTextAtSize(badgeClean, 7) + 12;
    page.drawRectangle({
      x: pageW - marginX - badgeW,
      y: y - 14,
      width: badgeW,
      height: 14,
      color: tintLight,
      borderColor: accent,
      borderWidth: 0.6,
    });
    page.drawText(badgeClean, {
      x: pageW - marginX - badgeW + 6,
      y: y - 10,
      size: 7,
      font: fontBold,
      color: accent,
    });

    page.drawText(sanitizeWinAnsi(labels.docTitle).toUpperCase(), {
      x: marginX,
      y: y - 14,
      size: 18,
      font: fontBold,
      color: inkPrimary,
    });

    y -= 24;
    page.drawText(sanitizeWinAnsi(templateLabel), {
      x: marginX,
      y: y - 4,
      size: 9.5,
      font: fontBold,
      color: accent,
    });

    const metaParts: string[] = [];
    if (form.documentRef.trim()) {
      metaParts.push(`${sanitizeWinAnsi(labels.refLabel)}: ${sanitizeWinAnsi(form.documentRef.trim())}`);
    }
    metaParts.push(
      `${sanitizeWinAnsi(labels.dateLabel)}: ${sanitizeWinAnsi(form.transferDate.trim() || labels.notProvided)}`,
    );
    if (form.transferLocation.trim()) {
      metaParts.push(
        `${sanitizeWinAnsi(labels.locationLabel)}: ${sanitizeWinAnsi(form.transferLocation.trim())}`,
      );
    }

    y -= 16;
    page.drawText(metaParts.join('   |   '), {
      x: marginX,
      y,
      size: 8.2,
      font: fontRegular,
      color: inkMuted,
    });

    y -= 8;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageW - marginX, y },
      thickness: 1.5,
      color: accent,
      lineCap: LineCapStyle.Projecting,
    });
    y -= 14;

    // 2. Seller & Buyer Two-Column Card
    const drawPartyLines = (p: BillOfSaleForm['seller']): string[] => {
      const lines: string[] = [sanitizeWinAnsi(p.name.trim() || labels.notProvided)];
      if (p.address.trim()) lines.push(sanitizeWinAnsi(p.address.trim()));
      if (p.cityStateZip.trim()) lines.push(sanitizeWinAnsi(p.cityStateZip.trim()));
      const contact = [p.phone.trim(), p.email.trim()].filter(Boolean).map(sanitizeWinAnsi).join('  |  ');
      if (contact) lines.push(contact);
      return lines;
    };

    const colGap = 12;
    const colW = (contentW - colGap) / 2;
    const sellerWrapped = drawPartyLines(form.seller).flatMap((l, idx) =>
      wrapText(l, colW - 14, idx === 0 ? 9.5 : 8.3, idx === 0),
    );
    const buyerWrapped = drawPartyLines(form.buyer).flatMap((l, idx) =>
      wrapText(l, colW - 14, idx === 0 ? 9.5 : 8.3, idx === 0),
    );
    const maxPartyLines = Math.max(sellerWrapped.length, buyerWrapped.length, 2);
    const partyBoxH = 22 + maxPartyLines * 11.5 + 8;

    ensureSpace(partyBoxH + 10);

    const drawPartyBox = (x: number, heading: string, lines: string[], rawNamePresent: boolean) => {
      page.drawRectangle({
        x,
        y: y - partyBoxH,
        width: colW,
        height: partyBoxH,
        borderColor: border,
        borderWidth: 0.75,
        color: rgb(1, 1, 1),
      });
      page.drawRectangle({
        x,
        y: y - 15,
        width: colW,
        height: 15,
        color: tintLight,
      });
      page.drawLine({
        start: { x, y: y - 15 },
        end: { x: x + colW, y: y - 15 },
        thickness: 0.5,
        color: border,
        lineCap: LineCapStyle.Projecting,
      });
      page.drawText(sanitizeWinAnsi(heading).toUpperCase(), {
        x: x + 7,
        y: y - 10.5,
        size: 7,
        font: fontBold,
        color: accent,
      });

      let py = y - 27;
      lines.forEach((line, idx) => {
        const isName = idx === 0 && rawNamePresent;
        page.drawText(line, {
          x: x + 7,
          y: py,
          size: isName ? 9.5 : 8.2,
          font: isName ? fontBold : fontRegular,
          color: isName ? inkPrimary : inkBody,
        });
        py -= 11.5;
      });
    };

    drawPartyBox(marginX, labels.sellerHeading, sellerWrapped, Boolean(form.seller.name.trim()));
    drawPartyBox(
      marginX + colW + colGap,
      labels.buyerHeading,
      buyerWrapped,
      Boolean(form.buyer.name.trim()),
    );
    y -= partyBoxH + 14;

    // 3. Asset / Property Description Grid
    drawSectionHeader(labels.itemHeading);

    const cellPadX = 6;
    const labelColW = 132;
    const valueColW = contentW - labelColW - cellPadX * 2;
    for (let i = 0; i < itemRows.length; i += 1) {
      const row = itemRows[i];
      const keySafe = sanitizeWinAnsi(row.key);
      const valLines = wrapText(row.value, valueColW, 8.5, false);
      const rowH = Math.max(17, valLines.length * 10.5 + 7);
      ensureSpace(rowH);

      if (i % 2 === 1) {
        page.drawRectangle({
          x: marginX,
          y: y - rowH,
          width: contentW,
          height: rowH,
          color: tintLight,
        });
      }
      page.drawLine({
        start: { x: marginX, y: y - rowH },
        end: { x: pageW - marginX, y: y - rowH },
        thickness: 0.4,
        color: border,
        lineCap: LineCapStyle.Projecting,
      });

      page.drawText(keySafe, {
        x: marginX + cellPadX,
        y: y - 11.5,
        size: 8.1,
        font: fontBold,
        color: inkMuted,
      });

      let ry = y - 11.5;
      for (const vl of valLines) {
        page.drawText(vl, {
          x: marginX + labelColW + cellPadX,
          y: ry,
          size: 8.5,
          font: fontRegular,
          color: inkPrimary,
        });
        ry -= 10.5;
      }

      y -= rowH;
    }
    y -= 14;

    // 4. Purchase Price & Payment Summary
    drawSectionHeader(labels.paymentHeading);

    const priceBoxLines = wrapText(amountWordsText, contentW - 140, 8.4, false);
    const hasTax = pricing.tax > 0;
    const hasDeposit = pricing.deposit > 0;
    const hasTrade = form.paymentMethod === 'trade_cash' && Boolean(form.tradeDescription.trim());
    const paymentExtraRows = (hasTax ? 1 : 0) + (hasDeposit ? 2 : 0) + (hasTrade ? 1 : 0);
    const paymentCardH =
      36 + Math.max(1, priceBoxLines.length) * 11 + paymentExtraRows * 13 + 8;
    ensureSpace(paymentCardH + 8);

    page.drawRectangle({
      x: marginX,
      y: y - paymentCardH,
      width: contentW,
      height: paymentCardH,
      borderColor: border,
      borderWidth: 0.75,
      color: rgb(1, 1, 1),
    });

    page.drawText(sanitizeWinAnsi(labels.priceLabel).toUpperCase(), {
      x: marginX + 8,
      y: y - 13,
      size: 7,
      font: fontBold,
      color: inkMuted,
    });
    page.drawText(priceText, {
      x: marginX + 8,
      y: y - 27,
      size: 13.5,
      font: fontBold,
      color: accent,
    });

    page.drawText(sanitizeWinAnsi(labels.methodLabel).toUpperCase(), {
      x: pageW - marginX - 180,
      y: y - 13,
      size: 7,
      font: fontBold,
      color: inkMuted,
    });
    page.drawText(sanitizeWinAnsi(paymentMethodLabel), {
      x: pageW - marginX - 180,
      y: y - 26,
      size: 9.5,
      font: fontBold,
      color: inkPrimary,
    });

    let pyPay = y - 40;
    page.drawText(`${sanitizeWinAnsi(labels.writtenAmountLabel)}:`, {
      x: marginX + 8,
      y: pyPay,
      size: 8.1,
      font: fontBold,
      color: inkMuted,
    });
    for (const line of priceBoxLines) {
      page.drawText(line, {
        x: marginX + 100,
        y: pyPay,
        size: 8.4,
        font: fontItalic,
        color: inkPrimary,
      });
      pyPay -= 11;
    }

    if (hasTrade) {
      pyPay -= 2;
      const tradeSafe = sanitizeWinAnsi(form.tradeDescription.trim());
      page.drawText(`${sanitizeWinAnsi(labels.tradeLabel)}: ${tradeSafe}`, {
        x: marginX + 8,
        y: pyPay,
        size: 8.2,
        font: fontRegular,
        color: inkBody,
      });
      pyPay -= 13;
    }

    if (hasTax || hasDeposit) {
      pyPay -= 2;
      page.drawLine({
        start: { x: marginX + 8, y: pyPay + 8 },
        end: { x: pageW - marginX - 8, y: pyPay + 8 },
        thickness: 0.45,
        color: border,
        lineCap: LineCapStyle.Projecting,
      });
    }

    const drawMoneyRow = (lbl: string, amt: number, bold = false) => {
      page.drawText(sanitizeWinAnsi(lbl), {
        x: marginX + 8,
        y: pyPay,
        size: 8.3,
        font: bold ? fontBold : fontRegular,
        color: bold ? inkPrimary : inkMuted,
      });
      const valStr = sanitizeWinAnsi(formatMoney(amt, form.currency));
      const valW = (bold ? fontBold : fontRegular).widthOfTextAtSize(valStr, 8.5);
      page.drawText(valStr, {
        x: pageW - marginX - 8 - valW,
        y: pyPay,
        size: 8.5,
        font: bold ? fontBold : fontRegular,
        color: bold ? accent : inkPrimary,
      });
      pyPay -= 13;
    };

    if (hasTax) drawMoneyRow(labels.taxLabel, pricing.tax);
    if (hasDeposit) {
      drawMoneyRow(labels.depositLabel, pricing.deposit);
      drawMoneyRow(labels.balanceDueLabel, pricing.balanceDue, true);
    }

    y -= paymentCardH + 14;

    // 5. Condition, Warranty & Disclosures
    drawSectionHeader(labels.termsHeading);

    const drawParagraph = (heading: string | null, body: string, fontSize = 8.1) => {
      const wrapped = wrapText(body, contentW - 8, fontSize, false);
      const h = (heading ? 12 : 0) + wrapped.length * 10.5 + 6;
      ensureSpace(h);
      if (heading) {
        page.drawText(sanitizeWinAnsi(heading).toUpperCase(), {
          x: marginX + 4,
          y: y - 9,
          size: 7.4,
          font: fontBold,
          color: inkPrimary,
        });
        y -= 11;
      }
      for (const line of wrapped) {
        if (line) {
          page.drawText(line, {
            x: marginX + 4,
            y: y - 9,
            size: fontSize,
            font: fontRegular,
            color: inkBody,
          });
        }
        y -= 10.5;
      }
      y -= 5;
    };

    if (form.lienFreeStatement) {
      drawParagraph(null, labels.lienFreeText, 8.1);
    }

    if (form.warrantyType === 'as_is') {
      drawParagraph(labels.asIsHeading, labels.asIsText, 8.0);
    } else {
      const warrantyBody =
        labels.limitedWarrantyText.replace('{days}', String(form.warrantyDays)) +
        (form.warrantyTerms.trim() ? ` ${form.warrantyTerms.trim()}` : '');
      drawParagraph(labels.limitedWarrantyHeading, warrantyBody, 8.0);
    }

    if (form.template === 'vehicle' && form.odometerDisclosure) {
      const odoReading = form.vehicle.odometer.trim() || labels.notProvided;
      const odoBody = labels.odometerDisclosureText
        .replace('{reading}', odoReading)
        .replace('{unit}', form.vehicle.odometerUnit);
      drawParagraph(labels.odometerHeading, odoBody, 8.0);
    }

    if (form.additionalTerms.trim()) {
      drawParagraph(labels.additionalTermsLabel, form.additionalTerms.trim(), 8.0);
    }

    y -= 6;

    // 6. Seller & Buyer Signature Block
    const sigBlockH = 88;
    ensureSpace(sigBlockH + 22);
    drawSectionHeader(labels.signaturesHeading);

    const drawSignatureColumn = (
      x: number,
      sigLabel: string,
      partyName: string,
      sigImg: typeof sellerSigImg,
    ) => {
      const sigLineY = y - 34;

      if (sigImg) {
        const dims = sigImg.scaleToFit(colW - 24, 28);
        page.drawImage(sigImg, {
          x: x + 6,
          y: sigLineY + 2,
          width: dims.width,
          height: dims.height,
        });
      }

      page.drawLine({
        start: { x, y: sigLineY },
        end: { x: x + colW, y: sigLineY },
        thickness: 0.9,
        color: borderStrong,
        lineCap: LineCapStyle.Butt,
      });

      page.drawText(sanitizeWinAnsi(sigLabel), {
        x,
        y: sigLineY - 11,
        size: 7.5,
        font: fontBold,
        color: inkMuted,
      });

      page.drawText(
        `${sanitizeWinAnsi(labels.printNameLabel)}: ${sanitizeWinAnsi(partyName.trim() || '__________________________')}`,
        {
          x,
          y: sigLineY - 25,
          size: 8.0,
          font: fontRegular,
          color: inkBody,
        },
      );

      page.drawText(`${sanitizeWinAnsi(labels.dateSignedLabel)}: ___________________`, {
        x,
        y: sigLineY - 39,
        size: 8.0,
        font: fontRegular,
        color: inkBody,
      });
    };

    drawSignatureColumn(marginX, labels.sellerSignatureLabel, form.seller.name, sellerSigImg);
    drawSignatureColumn(
      marginX + colW + colGap,
      labels.buyerSignatureLabel,
      form.buyer.name,
      buyerSigImg,
    );
    y -= 86;

    // 7. Optional Witness Signature Lines
    if (form.includeWitnesses) {
      ensureSpace(64);
      drawSectionHeader(labels.witnessHeading);
      const wLineY = y - 20;
      for (let i = 0; i < 2; i += 1) {
        const wx = marginX + i * (colW + colGap);
        page.drawLine({
          start: { x: wx, y: wLineY },
          end: { x: wx + colW, y: wLineY },
          thickness: 0.8,
          color: borderStrong,
          lineCap: LineCapStyle.Butt,
        });
        page.drawText(sanitizeWinAnsi(i === 0 ? labels.witness1Label : labels.witness2Label), {
          x: wx,
          y: wLineY - 10,
          size: 7.4,
          font: fontBold,
          color: inkMuted,
        });
        page.drawText(`${sanitizeWinAnsi(labels.printNameLabel)}: _____________________`, {
          x: wx,
          y: wLineY - 22,
          size: 7.8,
          font: fontRegular,
          color: inkBody,
        });
      }
      y -= 54;
    }

    // 8. Optional Notary Public Acknowledgment Block
    if (form.includeNotary) {
      const notaryLines = wrapText(labels.notaryBodyText, contentW - 140, 7.8, false);
      const notaryBoxH = Math.max(82, 46 + notaryLines.length * 10 + 18);
      ensureSpace(notaryBoxH + 10);

      page.drawRectangle({
        x: marginX,
        y: y - notaryBoxH,
        width: contentW,
        height: notaryBoxH,
        borderColor: borderStrong,
        borderWidth: 0.8,
        color: tintLight,
      });

      page.drawText(sanitizeWinAnsi(labels.notaryHeading).toUpperCase(), {
        x: marginX + 8,
        y: y - 13,
        size: 7.6,
        font: fontBold,
        color: accent,
      });

      page.drawText(
        `${sanitizeWinAnsi(labels.notaryStateLabel)}: ___________________   ${sanitizeWinAnsi(labels.notaryCountyLabel)}: ___________________`,
        {
          x: marginX + 8,
          y: y - 27,
          size: 7.8,
          font: fontRegular,
          color: inkBody,
        },
      );

      let ny = y - 40;
      for (const line of notaryLines) {
        page.drawText(line, {
          x: marginX + 8,
          y: ny,
          size: 7.8,
          font: fontRegular,
          color: inkBody,
        });
        ny -= 10;
      }

      const nSigY = y - notaryBoxH + 22;
      page.drawLine({
        start: { x: marginX + 8, y: nSigY },
        end: { x: marginX + 210, y: nSigY },
        thickness: 0.75,
        color: borderStrong,
        lineCap: LineCapStyle.Butt,
      });
      page.drawText(sanitizeWinAnsi(labels.notarySignatureLabel), {
        x: marginX + 8,
        y: nSigY - 10,
        size: 7.2,
        font: fontBold,
        color: inkMuted,
      });

      page.drawText(`${sanitizeWinAnsi(labels.notaryCommissionLabel)}: _______________`, {
        x: marginX + 224,
        y: nSigY - 1,
        size: 7.5,
        font: fontRegular,
        color: inkBody,
      });

      // Seal box on the right
      const sealSize = 54;
      const sealX = pageW - marginX - sealSize - 10;
      const sealY = y - notaryBoxH + 12;
      page.drawRectangle({
        x: sealX,
        y: sealY,
        width: sealSize,
        height: sealSize,
        borderColor: border,
        borderWidth: 0.7,
        borderDashArray: [3, 2],
      });
      const sealLabel = sanitizeWinAnsi(labels.notarySealLabel);
      const sealW = fontRegular.widthOfTextAtSize(sealLabel, 6.2);
      page.drawText(sealLabel, {
        x: sealX + sealSize / 2 - sealW / 2,
        y: sealY + sealSize / 2 - 2,
        size: 6.2,
        font: fontRegular,
        color: inkMuted,
      });

      y -= notaryBoxH + 10;
    }
  }

  // Footers with disclaimer & page numbers on every page
  const totalPages = allPages.length;
  const disclaimerSafe = sanitizeWinAnsi(labels.footerDisclaimer);
  allPages.forEach((p, idx) => {
    const footY = marginBottom - 12;
    p.drawLine({
      start: { x: marginX, y: footY + 12 },
      end: { x: pageW - marginX, y: footY + 12 },
      thickness: 0.45,
      color: border,
      lineCap: LineCapStyle.Projecting,
    });
    const dLines = wrapText(disclaimerSafe, contentW - 86, 6.6, false);
    if (dLines[0]) {
      p.drawText(dLines[0], {
        x: marginX,
        y: footY + 2,
        size: 6.6,
        font: fontItalic,
        color: inkMuted,
      });
    }
    const pageTxt = sanitizeWinAnsi(
      labels.pageLabel.replace('{page}', String(idx + 1)).replace('{total}', String(totalPages)),
    );
    const pw = fontRegular.widthOfTextAtSize(pageTxt, 7.2);
    p.drawText(pageTxt, {
      x: pageW - marginX - pw,
      y: footY + 2,
      size: 7.2,
      font: fontRegular,
      color: inkMuted,
    });
  });

  const bytes = await doc.save();
  return { bytes, pageCount: totalPages };
}
