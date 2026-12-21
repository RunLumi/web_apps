import {
  BINGO_THEMES,
  PAPER_DIMENSIONS_PT,
  sanitizeWinAnsi,
  type BingoCard,
  type BingoConfig,
  type GeneratedDeck,
} from './bingo';

export interface BingoPdfLabels {
  cardPrefix: string;
  ofLabel: string;
  seedLabel: string;
  callerSheetTitle: string;
  callerSheetSubtitle: string;
  freeTag: string;
  pageLabel: string;
}

export interface GeneratedBingoPdf {
  bytes: Uint8Array;
  pageCount: number;
  cardPages: number;
  callerPages: number;
}

interface TextFitResult {
  lines: string[];
  fontSize: number;
  lineHeight: number;
}

/**
 * Generates a crisp, watermark-free multi-page vector Bingo PDF pack using lazy-loaded pdf-lib.
 * Supports 1, 2, or 4 cards per US Letter / A4 page with dashed cut guides and an optional Caller Check-Off Sheet.
 */
export async function generateBingoPdf(
  config: BingoConfig,
  deck: GeneratedDeck,
  labels: BingoPdfLabels,
): Promise<GeneratedBingoPdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const theme = BINGO_THEMES[config.theme];
  const paper = PAPER_DIMENSIONS_PT[config.paperSize];
  const pageW = paper.width;
  const pageH = paper.height;

  const toColor = (c: { r: number; g: number; b: number }) => rgb(c.r, c.g, c.b);
  const bgColor = toColor(theme.bgRgb);
  const headerBgColor = toColor(theme.headerBgRgb);
  const headerTextColor = toColor(theme.headerTextRgb);
  const accentColor = toColor(theme.accentRgb);
  const tintColor = toColor(theme.tintRgb);
  const borderColor = toColor(theme.borderRgb);
  const gridColor = toColor(theme.gridRgb);
  const textColor = toColor(theme.textRgb);
  const mutedColor = toColor(theme.mutedRgb);
  const freeBgColor = toColor(theme.freeBgRgb);
  const freeTextColor = toColor(theme.freeTextRgb);
  const whiteColor = rgb(1, 1, 1);

  const doc = await PDFDocument.create();
  const titleSafe = sanitizeWinAnsi(config.title.trim() || 'Bingo Cards');
  doc.setTitle(titleSafe);
  doc.setSubject(`${deck.stats.cardCount} unique cards (Seed: ${sanitizeWinAnsi(deck.seedNormalized)})`);
  doc.setCreator('Lumi Custom Bingo Card Generator');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const wrapText = (
    text: string,
    maxWidth: number,
    fontSize: number,
    bold: boolean,
  ): string[] => {
    const font = bold ? fontBold : fontRegular;
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);

      if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
        current = word;
      } else {
        let chunk = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  const fitCellText = (
    rawText: string,
    maxWidth: number,
    maxHeight: number,
    isNumeric: boolean,
    isFree: boolean,
  ): TextFitResult => {
    const safe = sanitizeWinAnsi(rawText).trim() || (isFree ? 'FREE' : '');
    const startSize = isNumeric
      ? Math.min(maxHeight * 0.44, maxWidth * 0.44, 34)
      : isFree
        ? Math.min(maxHeight * 0.28, maxWidth * 0.26, 20)
        : Math.min(maxHeight * 0.2, maxWidth * 0.19, 13.5);
    const minSize = isNumeric ? 8 : 5.2;

    for (let size = startSize; size >= minSize; size -= 0.5) {
      const lineHeight = size * 1.18;
      const lines = isNumeric ? [safe] : wrapText(safe, maxWidth, size, isFree);
      const maxLineW = lines.reduce(
        (acc, ln) => Math.max(acc, (isNumeric || isFree ? fontBold : fontRegular).widthOfTextAtSize(ln, size)),
        0,
      );
      if (lines.length * lineHeight <= maxHeight && maxLineW <= maxWidth + 0.5) {
        return { lines, fontSize: size, lineHeight };
      }
    }

    const fallbackLines = wrapText(safe, maxWidth, minSize, isNumeric || isFree);
    const maxLines = Math.max(1, Math.floor(maxHeight / (minSize * 1.15)));
    const clipped = fallbackLines.slice(0, maxLines);
    if (fallbackLines.length > maxLines && clipped.length > 0) {
      const last = clipped[clipped.length - 1];
      clipped[clipped.length - 1] = last.length > 3 ? `${last.slice(0, -2)}..` : last;
    }
    return { lines: clipped, fontSize: minSize, lineHeight: minSize * 1.15 };
  };

  const fitSingleLine = (text: string, maxWidth: number, startSize: number, bold: boolean): { text: string; size: number } => {
    const font = bold ? fontBold : fontRegular;
    let size = startSize;
    while (size >= 6.5 && font.widthOfTextAtSize(text, size) > maxWidth) {
      size -= 0.5;
    }
    if (font.widthOfTextAtSize(text, size) <= maxWidth) return { text, size };
    let trimmed = text;
    while (trimmed.length > 1 && font.widthOfTextAtSize(`${trimmed}...`, size) > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    return { text: `${trimmed}...`, size };
  };

  const drawCard = (
    page: ReturnType<typeof doc.addPage>,
    card: BingoCard,
    boxX: number,
    boxY: number,
    boxW: number,
    boxH: number,
  ) => {
    const footerH = config.showCardNumber || config.showSeedFooter ? 13 : 0;
    const titleH = Math.min(Math.max(boxH * 0.1, 20), 42);
    const pad = Math.min(Math.max(boxW * 0.028, 6), 14);
    const cardX = boxX + pad;
    const cardW = boxW - pad * 2;
    const cardY = boxY + pad + footerH;
    const cardH = boxH - pad * 2 - footerH;

    // Make the grid square-proportioned inside available height
    const colHeaderH = Math.min(Math.max(cardH * 0.1, 18), 36);
    const maxGridH = cardH - titleH - colHeaderH;
    const gridSide = Math.min(cardW, maxGridH);
    const actualCardW = Math.max(gridSide, Math.min(cardW, gridSide + 8));
    const offsetX = cardX + (cardW - actualCardW) / 2;
    const gridX = offsetX + (actualCardW - gridSide) / 2;
    const actualCardH = titleH + colHeaderH + gridSide;
    const offsetY = cardY + (cardH - actualCardH) / 2;

    // Card background + outer frame
    page.drawRectangle({
      x: offsetX,
      y: offsetY,
      width: actualCardW,
      height: actualCardH,
      color: bgColor,
      borderColor,
      borderWidth: theme.isTonerSaver ? 1.6 : 1.2,
    });

    // Title band
    const titleBandY = offsetY + colHeaderH + gridSide;
    page.drawRectangle({
      x: offsetX,
      y: titleBandY,
      width: actualCardW,
      height: titleH,
      color: theme.isTonerSaver ? whiteColor : headerBgColor,
      borderColor,
      borderWidth: theme.isTonerSaver ? 1.4 : 0.8,
    });

    const cardTitleSafe = sanitizeWinAnsi(card.title);
    const titleFit = fitSingleLine(
      cardTitleSafe,
      actualCardW - 16,
      Math.min(titleH * 0.56, 22),
      true,
    );
    const titleW = fontBold.widthOfTextAtSize(titleFit.text, titleFit.size);
    page.drawText(titleFit.text, {
      x: offsetX + (actualCardW - titleW) / 2,
      y: titleBandY + (titleH - titleFit.size * 0.72) / 2,
      size: titleFit.size,
      font: fontBold,
      color: theme.isTonerSaver ? textColor : headerTextColor,
    });

    // Column headers row
    const colHeaderY = offsetY + gridSide;
    const cellW = gridSide / card.size;
    const cellH = gridSide / card.size;

    for (let col = 0; col < card.size; col += 1) {
      const cx = gridX + col * cellW;
      page.drawRectangle({
        x: cx,
        y: colHeaderY,
        width: cellW,
        height: colHeaderH,
        color: theme.isTonerSaver ? whiteColor : tintColor,
        borderColor: gridColor,
        borderWidth: 0.75,
      });

      const colText = sanitizeWinAnsi(card.columns[col] ?? '').toUpperCase();
      const colFit = fitSingleLine(colText, cellW - 6, Math.min(colHeaderH * 0.58, 18), true);
      const colW = fontBold.widthOfTextAtSize(colFit.text, colFit.size);
      page.drawText(colFit.text, {
        x: cx + (cellW - colW) / 2,
        y: colHeaderY + (colHeaderH - colFit.size * 0.72) / 2,
        size: colFit.size,
        font: fontBold,
        color: theme.isTonerSaver ? textColor : accentColor,
      });
    }

    // Cells
    for (const cell of card.cells) {
      const cx = gridX + cell.col * cellW;
      const cy = offsetY + (card.size - 1 - cell.row) * cellH;
      const isNumeric = typeof cell.numericValue === 'number';

      page.drawRectangle({
        x: cx,
        y: cy,
        width: cellW,
        height: cellH,
        color: cell.isFree ? freeBgColor : bgColor,
        borderColor: gridColor,
        borderWidth: theme.isTonerSaver ? 0.9 : 0.65,
      });

      const padX = Math.max(3, cellW * 0.08);
      const padY = Math.max(3, cellH * 0.08);
      const fit = fitCellText(
        cell.text,
        cellW - padX * 2,
        cellH - padY * 2,
        isNumeric,
        cell.isFree,
      );
      const font = isNumeric || cell.isFree ? fontBold : fontRegular;
      const textCol = cell.isFree ? freeTextColor : textColor;
      const totalTextH = fit.lines.length * fit.lineHeight;
      let baselineY = cy + (cellH + totalTextH) / 2 - fit.fontSize * 0.92;

      for (const line of fit.lines) {
        const lineW = font.widthOfTextAtSize(line, fit.fontSize);
        page.drawText(line, {
          x: cx + (cellW - lineW) / 2,
          y: baselineY,
          size: fit.fontSize,
          font,
          color: textCol,
        });
        baselineY -= fit.lineHeight;
      }
    }

    // Outer crisp grid stroke
    page.drawRectangle({
      x: gridX,
      y: offsetY,
      width: gridSide,
      height: gridSide,
      borderColor,
      borderWidth: 1.1,
    });

    // Optional card footer (no watermarks)
    if (footerH > 0) {
      const footerY = offsetY - footerH + 3.5;
      const leftText = config.showCardNumber
        ? sanitizeWinAnsi(`${labels.cardPrefix} #${card.cardNumber} ${labels.ofLabel} ${deck.stats.cardCount}`)
        : '';
      const rightText = config.showSeedFooter
        ? sanitizeWinAnsi(`${labels.seedLabel}: ${deck.seedNormalized}`)
        : '';
      const fSize = config.cardsPerPage === 4 ? 6.5 : 7.5;
      if (leftText) {
        page.drawText(leftText, {
          x: offsetX,
          y: footerY,
          size: fSize,
          font: fontRegular,
          color: mutedColor,
        });
      }
      if (rightText) {
        const rw = fontRegular.widthOfTextAtSize(rightText, fSize);
        page.drawText(rightText, {
          x: offsetX + actualCardW - rw,
          y: footerY,
          size: fSize,
          font: fontRegular,
          color: mutedColor,
        });
      }
    }
  };

  // Render card pages (1, 2, or 4 per sheet)
  const perPage = config.cardsPerPage;
  const pageMargin = perPage === 1 ? 30 : perPage === 2 ? 22 : 18;
  const usableW = pageW - pageMargin * 2;
  const usableH = pageH - pageMargin * 2;
  const cardPages = Math.ceil(deck.cards.length / perPage);

  for (let p = 0; p < cardPages; p += 1) {
    const page = doc.addPage([pageW, pageH]);
    const slice = deck.cards.slice(p * perPage, (p + 1) * perPage);

    if (perPage === 1) {
      drawCard(page, slice[0], pageMargin, pageMargin, usableW, usableH);
    } else if (perPage === 2) {
      const slotH = usableH / 2;
      const gap = 14;
      // Top card
      drawCard(page, slice[0], pageMargin, pageMargin + slotH + gap / 2, usableW, slotH - gap / 2);
      // Dashed horizontal cut guide
      page.drawLine({
        start: { x: 14, y: pageH / 2 },
        end: { x: pageW - 14, y: pageH / 2 },
        thickness: 0.6,
        color: gridColor,
        dashArray: [5, 4],
        lineCap: LineCapStyle.Butt,
      });
      // Bottom card
      if (slice[1]) {
        drawCard(page, slice[1], pageMargin, pageMargin, usableW, slotH - gap / 2);
      }
    } else {
      const slotW = usableW / 2;
      const slotH = usableH / 2;
      const gap = 12;
      const positions = [
        { x: pageMargin, y: pageMargin + slotH + gap / 2 },
        { x: pageMargin + slotW + gap / 2, y: pageMargin + slotH + gap / 2 },
        { x: pageMargin, y: pageMargin },
        { x: pageMargin + slotW + gap / 2, y: pageMargin },
      ];
      slice.forEach((card, i) => {
        const pos = positions[i];
        drawCard(page, card, pos.x, pos.y, slotW - gap / 2, slotH - gap / 2);
      });
      // Dashed cross cut guides
      page.drawLine({
        start: { x: 12, y: pageH / 2 },
        end: { x: pageW - 12, y: pageH / 2 },
        thickness: 0.6,
        color: gridColor,
        dashArray: [5, 4],
        lineCap: LineCapStyle.Butt,
      });
      page.drawLine({
        start: { x: pageW / 2, y: 12 },
        end: { x: pageW / 2, y: pageH - 12 },
        thickness: 0.6,
        color: gridColor,
        dashArray: [5, 4],
        lineCap: LineCapStyle.Butt,
      });
    }
  }

  // Optional Caller Check-Off Sheet
  let callerPages = 0;
  if (config.includeCallerSheet) {
    const m = 34;
    const drawCallerHeader = (page: ReturnType<typeof doc.addPage>, pageIdx: number, totalCallerPages: number) => {
      const barH = 44;
      const topY = pageH - m - barH;
      page.drawRectangle({
        x: m,
        y: topY,
        width: pageW - m * 2,
        height: barH,
        color: theme.isTonerSaver ? whiteColor : headerBgColor,
        borderColor,
        borderWidth: 1.2,
      });
      const headTitle = sanitizeWinAnsi(`${labels.callerSheetTitle} — ${config.title.trim() || 'Bingo'}`);
      const tf = fitSingleLine(headTitle, pageW - m * 2 - 20, 15, true);
      page.drawText(tf.text, {
        x: m + 10,
        y: topY + 23,
        size: tf.size,
        font: fontBold,
        color: theme.isTonerSaver ? textColor : headerTextColor,
      });
      const sub = sanitizeWinAnsi(
        `${labels.callerSheetSubtitle} | ${deck.stats.cardCount} | ${labels.seedLabel}: ${deck.seedNormalized}${
          totalCallerPages > 1 ? ` | ${labels.pageLabel} ${pageIdx + 1}/${totalCallerPages}` : ''
        }`,
      );
      const sf = fitSingleLine(sub, pageW - m * 2 - 20, 8.5, false);
      page.drawText(sf.text, {
        x: m + 10,
        y: topY + 9,
        size: sf.size,
        font: fontRegular,
        color: theme.isTonerSaver ? mutedColor : headerTextColor,
      });
      return topY - 14;
    };

    if (config.mode === 'numbers75' || config.mode === 'numbers90') {
      callerPages = 1;
      const page = doc.addPage([pageW, pageH]);
      const startY = drawCallerHeader(page, 0, 1);
      const cols = deck.callerColumns;
      const colCount = config.mode === 'numbers75' ? cols.length : 9;
      const maxRows = cols.reduce((acc, c) => Math.max(acc, c.items.length), 0);
      const boardW = pageW - m * 2;
      const colGap = 6;
      const colW = (boardW - colGap * (colCount - 1)) / colCount;
      const availH = startY - m - 16;
      const headerRowH = 26;
      const rowH = Math.min(34, (availH - headerRowH) / Math.max(1, maxRows));

      cols.forEach((col, cIdx) => {
        const cx = m + cIdx * (colW + colGap);
        page.drawRectangle({
          x: cx,
          y: startY - headerRowH,
          width: colW,
          height: headerRowH,
          color: theme.isTonerSaver ? whiteColor : tintColor,
          borderColor,
          borderWidth: 1,
        });
        const label = sanitizeWinAnsi(col.letter);
        const lw = fontBold.widthOfTextAtSize(label, 12);
        page.drawText(label, {
          x: cx + (colW - lw) / 2,
          y: startY - headerRowH + 8.5,
          size: 12,
          font: fontBold,
          color: theme.isTonerSaver ? textColor : accentColor,
        });

        col.items.forEach((item, rIdx) => {
          const ry = startY - headerRowH - (rIdx + 1) * rowH;
          page.drawRectangle({
            x: cx,
            y: ry,
            width: colW,
            height: rowH,
            color: bgColor,
            borderColor: gridColor,
            borderWidth: 0.6,
          });
          // Small check-off box
          const boxS = Math.min(10, rowH * 0.42);
          page.drawRectangle({
            x: cx + 6,
            y: ry + (rowH - boxS) / 2,
            width: boxS,
            height: boxS,
            borderColor: borderColor,
            borderWidth: 0.7,
            borderDashArray: [2, 1],
          });
          const itemSafe = sanitizeWinAnsi(item);
          const fontSize = Math.min(11, rowH * 0.45);
          page.drawText(itemSafe, {
            x: cx + 6 + boxS + 6,
            y: ry + (rowH - fontSize * 0.72) / 2,
            size: fontSize,
            font: fontBold,
            color: textColor,
          });
        });
      });
    } else {
      const items = deck.callerPool;
      const numCols = 2;
      const rowH = 23;
      const rowsPerCol = Math.max(1, Math.floor((pageH - m * 2 - 72) / rowH));
      const itemsPerPage = rowsPerCol * numCols;
      callerPages = Math.max(1, Math.ceil(items.length / itemsPerPage));

      for (let cp = 0; cp < callerPages; cp += 1) {
        const page = doc.addPage([pageW, pageH]);
        const startY = drawCallerHeader(page, cp, callerPages);
        const pageItems = items.slice(cp * itemsPerPage, (cp + 1) * itemsPerPage);
        const gap = 14;
        const colW = (pageW - m * 2 - gap) / numCols;

        pageItems.forEach((rawItem, idx) => {
          const colIdx = Math.floor(idx / rowsPerCol);
          const rowIdx = idx % rowsPerCol;
          const x = m + colIdx * (colW + gap);
          const y = startY - (rowIdx + 1) * rowH;

          page.drawRectangle({
            x,
            y,
            width: colW,
            height: rowH,
            color: rowIdx % 2 === 0 ? bgColor : theme.isTonerSaver ? whiteColor : tintColor,
            borderColor: gridColor,
            borderWidth: 0.45,
          });

          const cbSize = 10;
          page.drawRectangle({
            x: x + 6,
            y: y + (rowH - cbSize) / 2,
            width: cbSize,
            height: cbSize,
            color: whiteColor,
            borderColor,
            borderWidth: 0.75,
          });

          const itemNum = `${cp * itemsPerPage + idx + 1}. `;
          const textSafe = sanitizeWinAnsi(itemNum + rawItem);
          const fit = fitSingleLine(textSafe, colW - 28, 8.8, false);
          page.drawText(fit.text, {
            x: x + 22,
            y: y + (rowH - fit.size * 0.72) / 2,
            size: fit.size,
            font: fontRegular,
            color: textColor,
          });
        });
      }
    }
  }

  const bytes = await doc.save();
  return {
    bytes,
    pageCount: cardPages + callerPages,
    cardPages,
    callerPages,
  };
}
