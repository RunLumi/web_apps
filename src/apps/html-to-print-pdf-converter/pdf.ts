import {
  computePageDimensionsPt,
  darkenRgb,
  hexToRgbTuple,
  MAX_FONT_SCALE,
  MIN_FONT_SCALE,
  mmToPt,
  parseHtmlDocument,
  resolveMarginMm,
  sanitizeWinAnsi,
  sanitizeWinAnsiPreserveSpaces,
  THEME_CONFIGS,
  type BlockNode,
  type FontFamilyKind,
  type InlineRun,
  type PrintExportOptions,
  type RgbTuple,
} from './htmlDoc';

export interface PrintPdfLabels {
  docTitleFallback: string;
  pageLabel: string;
  codeFallbackLang: string;
}

export interface GeneratedPrintPdf {
  bytes: Uint8Array;
  pageCount: number;
  title: string;
}

interface TextStyleFlags {
  bold: boolean;
  italic: boolean;
  code: boolean;
  link: boolean;
}

interface StyledToken {
  text: string;
  isSpace: boolean;
  style: TextStyleFlags;
}

interface MeasuredRun {
  text: string;
  width: number;
  style: TextStyleFlags;
}

interface WrappedLine {
  runs: MeasuredRun[];
  width: number;
}

const DEFAULT_STYLE: TextStyleFlags = {
  bold: false,
  italic: false,
  code: false,
  link: false,
};

function flattenInlineTokens(
  nodes: readonly InlineRun[],
  inherited: TextStyleFlags = DEFAULT_STYLE,
): StyledToken[] {
  const tokens: StyledToken[] = [];

  const pushText = (raw: string, style: TextStyleFlags) => {
    const safe = sanitizeWinAnsiPreserveSpaces(raw.replace(/\r?\n/g, ' '));
    if (!safe) return;
    const parts = safe.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      tokens.push({
        text: part,
        isSpace: /^\s+$/.test(part),
        style,
      });
    }
  };

  for (const node of nodes) {
    if (node.type === 'text') {
      pushText(node.value, inherited);
    } else if (node.type === 'code') {
      pushText(node.value, { ...inherited, code: true });
    } else if (node.type === 'bold') {
      tokens.push(...flattenInlineTokens(node.children, { ...inherited, bold: true }));
    } else if (node.type === 'italic') {
      tokens.push(...flattenInlineTokens(node.children, { ...inherited, italic: true }));
    } else if (node.type === 'link') {
      tokens.push(...flattenInlineTokens(node.children, { ...inherited, link: true }));
    }
  }

  return tokens;
}

export async function generatePrintPdf(
  rawHtml: string,
  options: PrintExportOptions,
  labels: PrintPdfLabels,
): Promise<GeneratedPrintPdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const parsed = parseHtmlDocument(rawHtml);
  const pageDims = computePageDimensionsPt(options.paperSize, options.orientation);
  const theme = THEME_CONFIGS[options.theme];
  const marginPt = mmToPt(resolveMarginMm(options));
  const scale =
    Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, options.fontScalePercent)) / 100;

  const pageW = pageDims.widthPt;
  const pageH = pageDims.heightPt;
  const marginX = marginPt;
  const headerText = sanitizeWinAnsi(options.headerTitle.trim());
  const footerText = sanitizeWinAnsi(options.footerNote.trim());
  const hasHeader = headerText.length > 0;
  const hasFooter = footerText.length > 0 || options.showPageNumbers;

  const headerReserve = hasHeader ? 18 : 0;
  const footerReserve = hasFooter ? 20 : 0;
  const contentW = Math.max(120, pageW - marginX * 2);
  const topStartY = pageH - marginPt - headerReserve;
  const minY = marginPt + footerReserve;

  const toColor = (c: RgbTuple) => rgb(c.r, c.g, c.b);
  const accentTuple = hexToRgbTuple(options.accentHex);
  const accentDarkTuple = darkenRgb(accentTuple, 0.72);

  const accent = toColor(accentTuple);
  const accentDark = toColor(accentDarkTuple);
  const ink = toColor(theme.inkRgb);
  const muted = toColor(theme.mutedRgb);
  const border = toColor(theme.borderRgb);
  const codeBg = toColor(theme.codeBgRgb);
  const codeBorder = toColor(theme.codeBorderRgb);
  const codeText = toColor(theme.codeTextRgb);
  const quoteBg = toColor(theme.quoteBgRgb);
  const tableZebra = toColor(theme.tableZebraRgb);
  const white = rgb(1, 1, 1);

  const doc = await PDFDocument.create();
  const safeTitle = sanitizeWinAnsi(parsed.title || labels.docTitleFallback);
  doc.setTitle(safeTitle);
  doc.setSubject(headerText || safeTitle);
  doc.setCreator('Lumi HTML to Clean Print-Ready PDF Converter');

  const fontSets: Record<
    FontFamilyKind,
    {
      regular: Awaited<ReturnType<typeof doc.embedFont>>;
      bold: Awaited<ReturnType<typeof doc.embedFont>>;
      italic: Awaited<ReturnType<typeof doc.embedFont>>;
      boldItalic: Awaited<ReturnType<typeof doc.embedFont>>;
    }
  > = {
    serif: {
      regular: await doc.embedFont(StandardFonts.TimesRoman),
      bold: await doc.embedFont(StandardFonts.TimesRomanBold),
      italic: await doc.embedFont(StandardFonts.TimesRomanItalic),
      boldItalic: await doc.embedFont(StandardFonts.TimesRomanBoldItalic),
    },
    sans: {
      regular: await doc.embedFont(StandardFonts.Helvetica),
      bold: await doc.embedFont(StandardFonts.HelveticaBold),
      italic: await doc.embedFont(StandardFonts.HelveticaOblique),
      boldItalic: await doc.embedFont(StandardFonts.HelveticaBoldOblique),
    },
  };

  const monoRegular = await doc.embedFont(StandardFonts.Courier);
  const monoBold = await doc.embedFont(StandardFonts.CourierBold);

  const pickFont = (family: FontFamilyKind, style: TextStyleFlags) => {
    if (style.code) return style.bold ? monoBold : monoRegular;
    const set = fontSets[family];
    if (style.bold && style.italic) return set.boldItalic;
    if (style.bold) return set.bold;
    if (style.italic) return set.italic;
    return set.regular;
  };

  const bodySize = Math.max(8, Math.min(14, theme.baseFontPt * scale));
  const lineRatio = theme.lineHeight;
  const bodyLineH = bodySize * lineRatio;

  const pages: ReturnType<typeof doc.addPage>[] = [];
  let pageIndex = 0;
  let page = doc.addPage([pageW, pageH]);
  pages.push(page);
  let y = topStartY;

  const addNewPage = () => {
    page = doc.addPage([pageW, pageH]);
    pages.push(page);
    pageIndex = pages.length - 1;
    y = topStartY;
  };

  const isAtTopOfPage = (): boolean => y >= topStartY - 2;

  const ensureSpace = (needed: number): boolean => {
    if (y - needed < minY && !isAtTopOfPage()) {
      addNewPage();
      return true;
    }
    return false;
  };

  const splitLongWord = (
    word: string,
    maxWidth: number,
    fontSize: number,
    family: FontFamilyKind,
    style: TextStyleFlags,
  ): string[] => {
    const font = pickFont(family, style);
    const sz = style.code ? fontSize * 0.89 : fontSize;
    const chunks: string[] = [];
    let current = '';
    for (const ch of word) {
      const next = current + ch;
      if (font.widthOfTextAtSize(next, sz) > maxWidth && current) {
        chunks.push(current);
        current = ch;
      } else {
        current = next;
      }
    }
    if (current) chunks.push(current);
    return chunks;
  };

  const wrapInline = (
    nodes: readonly InlineRun[],
    maxWidth: number,
    fontSize: number,
    family: FontFamilyKind,
    baseStyle: TextStyleFlags = DEFAULT_STYLE,
  ): WrappedLine[] => {
    const tokens = flattenInlineTokens(nodes, baseStyle);
    const lines: WrappedLine[] = [];
    let currentRuns: MeasuredRun[] = [];
    let currentWidth = 0;

    const flushLine = () => {
      while (currentRuns.length > 0 && /^\s+$/.test(currentRuns[currentRuns.length - 1].text)) {
        const popped = currentRuns.pop();
        if (popped) currentWidth -= popped.width;
      }
      lines.push({ runs: currentRuns, width: Math.max(0, currentWidth) });
      currentRuns = [];
      currentWidth = 0;
    };

    const measureToken = (text: string, style: TextStyleFlags): number => {
      const font = pickFont(family, style);
      const sz = style.code ? fontSize * 0.89 : fontSize;
      const pad = style.code ? 3.5 : 0;
      return font.widthOfTextAtSize(text, sz) + pad;
    };

    const pushRun = (text: string, style: TextStyleFlags, width: number) => {
      const prev = currentRuns[currentRuns.length - 1];
      if (
        prev &&
        !style.code &&
        !prev.style.code &&
        prev.style.bold === style.bold &&
        prev.style.italic === style.italic &&
        prev.style.link === style.link
      ) {
        prev.text += text;
        prev.width += width;
      } else {
        currentRuns.push({ text, width, style });
      }
      currentWidth += width;
    };

    for (const tok of tokens) {
      if (tok.isSpace) {
        if (currentRuns.length === 0) continue;
        const spaceW = measureToken(' ', tok.style);
        if (currentWidth + spaceW > maxWidth) {
          flushLine();
        } else {
          pushRun(' ', tok.style, spaceW);
        }
        continue;
      }

      const tokW = measureToken(tok.text, tok.style);
      if (currentWidth + tokW <= maxWidth) {
        pushRun(tok.text, tok.style, tokW);
        continue;
      }

      if (currentRuns.length > 0) {
        flushLine();
      }

      if (tokW <= maxWidth) {
        pushRun(tok.text, tok.style, tokW);
      } else {
        const innerMax = Math.max(20, maxWidth - (tok.style.code ? 4 : 0));
        const chunks = splitLongWord(tok.text, innerMax, fontSize, family, tok.style);
        chunks.forEach((chunk, idx) => {
          const cw = measureToken(chunk, tok.style);
          pushRun(chunk, tok.style, cw);
          if (idx < chunks.length - 1) flushLine();
        });
      }
    }

    if (currentRuns.length > 0 || lines.length === 0) {
      flushLine();
    }

    return lines;
  };

  const drawWrappedLine = (
    line: WrappedLine,
    startX: number,
    baselineY: number,
    fontSize: number,
    family: FontFamilyKind,
    defaultColor: typeof ink,
  ) => {
    let cursorX = startX;
    for (const run of line.runs) {
      const font = pickFont(family, run.style);
      const sz = run.style.code ? fontSize * 0.89 : fontSize;
      if (run.style.code) {
        page.drawRectangle({
          x: cursorX,
          y: baselineY - sz * 0.24,
          width: run.width,
          height: sz * 1.18,
          color: codeBg,
          borderColor: codeBorder,
          borderWidth: 0.35,
        });
        page.drawText(run.text, {
          x: cursorX + 1.75,
          y: baselineY,
          size: sz,
          font,
          color: codeText,
        });
      } else {
        const color = run.style.link ? accent : defaultColor;
        page.drawText(run.text, {
          x: cursorX,
          y: baselineY,
          size: sz,
          font,
          color,
        });
        if (run.style.link) {
          page.drawLine({
            start: { x: cursorX, y: baselineY - 1.2 },
            end: { x: cursorX + run.width, y: baselineY - 1.2 },
            thickness: 0.45,
            color: accent,
            lineCap: LineCapStyle.Butt,
          });
        }
      }
      cursorX += run.width;
    }
  };

  const renderBlock = (block: BlockNode, x: number, width: number) => {
    switch (block.type) {
      case 'heading': {
        const scaleMap: Record<1 | 2 | 3 | 4 | 5 | 6, number> = {
          1: 1.85,
          2: 1.38,
          3: 1.18,
          4: 1.05,
          5: 0.96,
          6: 0.9,
        };
        const hSize = bodySize * scaleMap[block.level];
        const hLineH = hSize * 1.24;
        const spaceBefore = isAtTopOfPage()
          ? 0
          : block.level === 1
            ? hSize * 0.6
            : block.level === 2
              ? hSize * 0.9
              : hSize * 0.65;
        const spaceAfter = block.level === 1 ? 10 : block.level === 2 ? 7 : 5;
        const lines = wrapInline(
          block.children,
          block.level === 1 && theme.coverStyle === 'bar' ? Math.max(80, width - 12) : width,
          hSize,
          theme.headingFont,
          { ...DEFAULT_STYLE, bold: true },
        );
        const blockH = spaceBefore + lines.length * hLineH + spaceAfter;
        ensureSpace(blockH + bodyLineH * 2);

        if (!isAtTopOfPage()) y -= spaceBefore;
        const headingTopY = y;

        if (block.level === 1 && theme.coverStyle === 'bar') {
          const barH = lines.length * hLineH + 4;
          page.drawRectangle({
            x,
            y: headingTopY - barH,
            width: 3.5,
            height: barH,
            color: accent,
          });
        }

        for (const line of lines) {
          y -= hLineH;
          let drawX = x;
          if (block.level === 1 && theme.coverStyle === 'bar') {
            drawX = x + 11;
          } else if (block.level === 1 && theme.coverStyle === 'centered') {
            drawX = x + Math.max(0, (width - line.width) / 2);
          }
          drawWrappedLine(
            line,
            drawX,
            y + hLineH * 0.24,
            hSize,
            theme.headingFont,
            block.level <= 2 ? accentDark : ink,
          );
        }

        if (block.level === 1 && theme.coverStyle === 'rule') {
          y -= 3;
          page.drawLine({
            start: { x, y },
            end: { x: x + width, y },
            thickness: 1.6,
            color: accent,
            lineCap: LineCapStyle.Butt,
          });
        } else if (theme.headingUnderline && (block.level === 1 || block.level === 2)) {
          y -= 2.5;
          page.drawLine({
            start: { x, y },
            end: { x: x + width, y },
            thickness: block.level === 1 ? 1.1 : 0.6,
            color: block.level === 1 ? accent : border,
            lineCap: LineCapStyle.Butt,
          });
        }
        y -= spaceAfter;
        break;
      }

      case 'paragraph': {
        const lines = wrapInline(block.children, width, bodySize, theme.bodyFont);
        for (const line of lines) {
          ensureSpace(bodyLineH);
          y -= bodyLineH;
          drawWrappedLine(line, x, y + bodyLineH * 0.26, bodySize, theme.bodyFont, ink);
        }
        y -= bodySize * 0.62;
        break;
      }

      case 'hr': {
        ensureSpace(16);
        y -= 7;
        page.drawLine({
          start: { x, y },
          end: { x: x + width, y },
          thickness: 0.7,
          color: border,
          lineCap: LineCapStyle.Butt,
        });
        y -= 9;
        break;
      }

      case 'list': {
        const gutter = 18;
        const itemW = Math.max(60, width - gutter);
        block.items.forEach((item, idx) => {
          const lines = wrapInline(item, itemW, bodySize, theme.bodyFont);
          ensureSpace(bodyLineH);
          const markerBaseline = y - bodyLineH + bodyLineH * 0.26;
          if (block.ordered) {
            const label = `${idx + 1}.`;
            const f = fontSets[theme.bodyFont].bold;
            const lw = f.widthOfTextAtSize(label, bodySize * 0.92);
            page.drawText(label, {
              x: x + gutter - 5 - lw,
              y: markerBaseline,
              size: bodySize * 0.92,
              font: f,
              color: accent,
            });
          } else {
            page.drawCircle({
              x: x + 7,
              y: markerBaseline + bodySize * 0.28,
              size: Math.max(1.6, bodySize * 0.16),
              color: accent,
            });
          }

          for (let li = 0; li < lines.length; li += 1) {
            if (li > 0) ensureSpace(bodyLineH);
            y -= bodyLineH;
            drawWrappedLine(lines[li], x + gutter, y + bodyLineH * 0.26, bodySize, theme.bodyFont, ink);
          }
          y -= 2.5;
        });
        y -= bodySize * 0.45;
        break;
      }

      case 'blockquote': {
        const padLeft = 14;
        const padRight = 10;
        const innerW = Math.max(60, width - padLeft - padRight);
        ensureSpace(bodyLineH * 2 + 12);

        let segPageIdx = pageIndex;
        let segTopY = y;

        const drawQuoteSurface = (pg: typeof page, topY: number, bottomY: number) => {
          const h = Math.max(0, topY - bottomY);
          if (h <= 0) return;
          pg.drawRectangle({
            x,
            y: bottomY,
            width,
            height: h,
            color: quoteBg,
          });
          pg.drawRectangle({
            x,
            y: bottomY,
            width: 3,
            height: h,
            color: accent,
          });
        };

        y -= 6;
        const quoteSize = Math.max(8, bodySize * 0.96);
        const quoteLineH = quoteSize * lineRatio;

        for (const inner of block.blocks) {
          if (inner.type === 'paragraph') {
            const lines = wrapInline(inner.children, innerW, quoteSize, theme.bodyFont, {
              ...DEFAULT_STYLE,
              italic: true,
            });
            for (const line of lines) {
              if (y - quoteLineH < minY && !isAtTopOfPage()) {
                drawQuoteSurface(pages[segPageIdx], segTopY, y - 4);
                addNewPage();
                segPageIdx = pageIndex;
                segTopY = y;
                y -= 6;
              }
              y -= quoteLineH;
              drawWrappedLine(
                line,
                x + padLeft,
                y + quoteLineH * 0.25,
                quoteSize,
                theme.bodyFont,
                muted,
              );
            }
            y -= quoteSize * 0.42;
          } else {
            renderBlock(inner, x + padLeft, innerW);
          }
        }

        y -= 3;
        drawQuoteSurface(pages[segPageIdx], segTopY, y);
        y -= 8;
        break;
      }

      case 'code': {
        const codeSize = Math.max(7, bodySize * 0.84);
        const codeLineH = codeSize * 1.4;
        const padX = 10;
        const padY = 8;
        const innerW = Math.max(60, width - padX * 2);
        const rawLines = block.value.replace(/\r\n?/g, '\n').split('\n');
        const wrappedCode: string[] = [];

        for (const rl of rawLines) {
          const safe = sanitizeWinAnsiPreserveSpaces(rl);
          if (!safe) {
            wrappedCode.push('');
            continue;
          }
          if (monoRegular.widthOfTextAtSize(safe, codeSize) <= innerW) {
            wrappedCode.push(safe);
          } else {
            let chunk = '';
            for (const ch of safe) {
              const next = chunk + ch;
              if (monoRegular.widthOfTextAtSize(next, codeSize) > innerW && chunk) {
                wrappedCode.push(chunk);
                chunk = ch;
              } else {
                chunk = next;
              }
            }
            if (chunk) wrappedCode.push(chunk);
          }
        }

        const langTag = sanitizeWinAnsi(block.language || labels.codeFallbackLang).toUpperCase();
        const headerBarH = 14;
        const totalBoxH = headerBarH + padY * 2 + wrappedCode.length * codeLineH;
        const maxSinglePageH = topStartY - minY - 10;

        if (totalBoxH <= maxSinglePageH) {
          ensureSpace(totalBoxH + 8);
        } else {
          ensureSpace(headerBarH + padY * 2 + codeLineH * 2);
        }

        let lineIdx = 0;
        let isFirstChunk = true;
        while (lineIdx < wrappedCode.length || isFirstChunk) {
          const avail = Math.max(codeLineH * 2, y - minY - 4);
          const topPad = isFirstChunk ? headerBarH + padY : padY;
          const maxLinesFit = Math.max(1, Math.floor((avail - topPad - padY) / codeLineH));
          const chunk = wrappedCode.slice(lineIdx, lineIdx + maxLinesFit);
          const chunkH = topPad + Math.max(1, chunk.length) * codeLineH + padY;

          page.drawRectangle({
            x,
            y: y - chunkH,
            width,
            height: chunkH,
            color: codeBg,
            borderColor: codeBorder,
            borderWidth: 0.6,
          });
          page.drawRectangle({
            x,
            y: y - chunkH,
            width: 3,
            height: chunkH,
            color: accent,
          });

          let cy = y;
          if (isFirstChunk) {
            page.drawLine({
              start: { x: x + 3, y: y - headerBarH },
              end: { x: x + width, y: y - headerBarH },
              thickness: 0.45,
              color: codeBorder,
              lineCap: LineCapStyle.Butt,
            });
            page.drawText(langTag, {
              x: x + padX,
              y: y - 10,
              size: 6.4,
              font: monoBold,
              color: muted,
            });
            cy -= headerBarH + padY;
          } else {
            cy -= padY;
          }

          for (const cl of chunk) {
            cy -= codeLineH;
            if (cl) {
              page.drawText(cl, {
                x: x + padX,
                y: cy + codeLineH * 0.28,
                size: codeSize,
                font: monoRegular,
                color: codeText,
              });
            }
          }

          y -= chunkH;
          lineIdx += chunk.length;
          isFirstChunk = false;
          if (lineIdx < wrappedCode.length) {
            addNewPage();
          }
        }
        y -= 9;
        break;
      }

      case 'table': {
        const colCount = Math.max(
          block.headers.length,
          ...block.rows.map((r) => r.length),
          0,
        );
        if (colCount === 0) break;

        const tblSize = Math.max(7.4, bodySize * 0.86);
        const tblLineH = tblSize * 1.32;
        const cellPadX = 6;
        const cellPadY = 5;

        const weights: number[] = [];
        for (let c = 0; c < colCount; c += 1) {
          const hdrLen = flattenInlineTokens(block.headers[c] ?? [])
            .map((t) => t.text)
            .join('').length;
          let maxLen = Math.max(5, hdrLen);
          for (const row of block.rows) {
            const cellLen = flattenInlineTokens(row[c] ?? [])
              .map((t) => t.text)
              .join('').length;
            if (cellLen > maxLen) maxLen = cellLen;
          }
          weights.push(Math.min(40, Math.max(6, maxLen)));
        }
        const totalWeight = weights.reduce((acc, w) => acc + w, 0);
        const colWidths = weights.map((w) => (w / totalWeight) * width);

        const drawCell = (
          lines: WrappedLine[],
          cellX: number,
          topY: number,
          color: typeof ink,
        ) => {
          let cy = topY - cellPadY;
          for (const line of lines) {
            cy -= tblLineH;
            drawWrappedLine(line, cellX + cellPadX, cy + tblLineH * 0.28, tblSize, theme.bodyFont, color);
          }
        };

        const headerWrapped = block.hasHeader
          ? Array.from({ length: colCount }, (_, c) =>
              wrapInline(block.headers[c] ?? [], Math.max(16, colWidths[c] - cellPadX * 2), tblSize, theme.bodyFont, {
                ...DEFAULT_STYLE,
                bold: true,
              }),
            )
          : [];
        const headerMaxLines =
          block.hasHeader && headerWrapped.length > 0
            ? Math.max(1, ...headerWrapped.map((l) => l.length))
            : 0;
        const headerH = block.hasHeader ? headerMaxLines * tblLineH + cellPadY * 2 : 0;

        const drawHeaderRow = () => {
          if (!block.hasHeader) return;
          page.drawRectangle({
            x,
            y: y - headerH,
            width,
            height: headerH,
            color: accentDark,
          });
          let cx = x;
          for (let c = 0; c < colCount; c += 1) {
            drawCell(headerWrapped[c], cx, y, white);
            cx += colWidths[c];
          }
          page.drawLine({
            start: { x, y: y - headerH },
            end: { x: x + width, y: y - headerH },
            thickness: 0.8,
            color: accent,
            lineCap: LineCapStyle.Butt,
          });
          y -= headerH;
        };

        ensureSpace(headerH + tblLineH + cellPadY * 2 + 8);
        drawHeaderRow();

        block.rows.forEach((row, rIdx) => {
          const wrappedCells = Array.from({ length: colCount }, (_, c) =>
            wrapInline(row[c] ?? [], Math.max(16, colWidths[c] - cellPadX * 2), tblSize, theme.bodyFont),
          );
          const rowMaxLines = Math.max(1, ...wrappedCells.map((l) => l.length));
          const rowH = rowMaxLines * tblLineH + cellPadY * 2;

          if (y - rowH < minY && !isAtTopOfPage()) {
            addNewPage();
            drawHeaderRow();
          }

          if (rIdx % 2 === 1) {
            page.drawRectangle({
              x,
              y: y - rowH,
              width,
              height: rowH,
              color: tableZebra,
            });
          }

          let cx = x;
          for (let c = 0; c < colCount; c += 1) {
            drawCell(wrappedCells[c], cx, y, ink);
            cx += colWidths[c];
          }

          page.drawLine({
            start: { x, y: y - rowH },
            end: { x: x + width, y: y - rowH },
            thickness: 0.4,
            color: border,
            lineCap: LineCapStyle.Butt,
          });
          y -= rowH;
        });

        page.drawLine({
          start: { x, y },
          end: { x: x + width, y },
          thickness: 0.9,
          color: accent,
          lineCap: LineCapStyle.Butt,
        });
        y -= 11;
        break;
      }
    }
  };

  for (const block of parsed.blocks) {
    renderBlock(block, marginX, contentW);
  }

  // Running headers & footers across all pages
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    if (hasHeader) {
      const hy = pageH - marginPt + 2;
      p.drawText(headerText.toUpperCase(), {
        x: marginX,
        y: hy,
        size: 6.8,
        font: fontSets[theme.bodyFont].regular,
        color: muted,
      });
      p.drawLine({
        start: { x: marginX, y: hy - 5 },
        end: { x: pageW - marginX, y: hy - 5 },
        thickness: 0.45,
        color: border,
        lineCap: LineCapStyle.Butt,
      });
    }

    if (hasFooter) {
      const fy = Math.max(12, marginPt - 10);
      p.drawLine({
        start: { x: marginX, y: fy + 10 },
        end: { x: pageW - marginX, y: fy + 10 },
        thickness: 0.45,
        color: border,
        lineCap: LineCapStyle.Butt,
      });
      if (footerText) {
        const footerFont = fontSets[theme.bodyFont].italic;
        let fLine = footerText;
        const maxFooterW = Math.max(60, contentW - (options.showPageNumbers ? 86 : 0));
        while (fLine.length > 6 && footerFont.widthOfTextAtSize(fLine, 6.5) > maxFooterW) {
          fLine = `${fLine.slice(0, -4)}...`;
        }
        p.drawText(fLine, {
          x: marginX,
          y: fy + 1,
          size: 6.5,
          font: footerFont,
          color: muted,
        });
      }
      if (options.showPageNumbers) {
        const pageTxt = sanitizeWinAnsi(
          labels.pageLabel
            .replace('{page}', String(idx + 1))
            .replace('{total}', String(totalPages)),
        );
        const pf = fontSets[theme.bodyFont].regular;
        const pw = pf.widthOfTextAtSize(pageTxt, 7.1);
        p.drawText(pageTxt, {
          x: pageW - marginX - pw,
          y: fy + 1,
          size: 7.1,
          font: pf,
          color: muted,
        });
      }
    }
  });

  const bytes = await doc.save();
  return {
    bytes: new Uint8Array(bytes),
    pageCount: totalPages,
    title: safeTitle,
  };
}
