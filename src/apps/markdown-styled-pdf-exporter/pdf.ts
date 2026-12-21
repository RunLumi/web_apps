import {
  extractDocumentTitle,
  extractToc,
  MARGIN_PRESETS,
  PAPER_SPECS,
  parseMarkdown,
  sanitizeWinAnsi,
  sanitizeWinAnsiPreserveSpaces,
  THEME_CONFIGS,
  type BlockNode,
  type DocumentStats,
  type ExportOptions,
  type FontFamilyKind,
  type InlineNode,
  type RgbTuple,
  type TableAlign,
} from './markdownPdf';

export interface StyledPdfLabels {
  docTitleFallback: string;
  tocHeading: string;
  footerNote: string;
  pageLabel: string;
  wordsMeta: string;
  readTimeMeta: string;
  codeFallbackLang: string;
}

export interface GeneratedStyledPdf {
  bytes: Uint8Array;
  pageCount: number;
  tocCount: number;
}

interface TextStyleFlags {
  bold: boolean;
  italic: boolean;
  code: boolean;
  strike: boolean;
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

interface TocSlot {
  id: string;
  pageIndex: number;
  baselineY: number;
  textEndX: number;
  fontSize: number;
}

const DEFAULT_STYLE: TextStyleFlags = {
  bold: false,
  italic: false,
  code: false,
  strike: false,
  link: false,
};

function flattenInlineTokens(
  nodes: readonly InlineNode[],
  inherited: TextStyleFlags = DEFAULT_STYLE,
): StyledToken[] {
  const tokens: StyledToken[] = [];

  const pushText = (raw: string, style: TextStyleFlags) => {
    const safe = sanitizeWinAnsiPreserveSpaces(raw.replace(/\r?\n/g, ' '));
    if (!safe) return;
    if (style.code) {
      // Keep inline code tokens atomic when short, split by space when long
      const parts = safe.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        tokens.push({
          text: part,
          isSpace: /^\s+$/.test(part),
          style,
        });
      }
      return;
    }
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
    } else if (node.type === 'strong') {
      tokens.push(...flattenInlineTokens(node.children, { ...inherited, bold: true }));
    } else if (node.type === 'em') {
      tokens.push(...flattenInlineTokens(node.children, { ...inherited, italic: true }));
    } else if (node.type === 'strike') {
      tokens.push(...flattenInlineTokens(node.children, { ...inherited, strike: true }));
    } else if (node.type === 'link') {
      tokens.push(...flattenInlineTokens(node.text, { ...inherited, link: true }));
    }
  }

  return tokens;
}

export async function generateStyledPdf(
  markdown: string,
  options: ExportOptions,
  stats: DocumentStats,
  labels: StyledPdfLabels,
): Promise<GeneratedStyledPdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const blocks = parseMarkdown(markdown);
  const paper = PAPER_SPECS[options.paperSize];
  const margin = MARGIN_PRESETS[options.margin];
  const theme = THEME_CONFIGS[options.theme];

  const pageW = paper.widthPt;
  const pageH = paper.heightPt;
  const marginX = margin.horizontalPt;
  const marginTop = margin.topPt;
  const marginBottom = margin.bottomPt;
  const headerReserve = options.headerTitle.trim() ? 18 : 0;
  const footerReserve = 22;
  const contentW = pageW - marginX * 2;
  const minY = marginBottom + footerReserve;

  const toColor = (c: RgbTuple) => rgb(c.r, c.g, c.b);
  const accent = toColor(theme.accentRgb);
  const accentDark = toColor(theme.accentDarkRgb);
  const ink = toColor(theme.inkRgb);
  const muted = toColor(theme.mutedRgb);
  const surfaceTint = toColor(theme.surfaceTintRgb);
  const codeBg = toColor(theme.codeBgRgb);
  const codeBorder = toColor(theme.codeBorderRgb);
  const codeText = toColor(theme.codeTextRgb);
  const quoteBg = toColor(theme.quoteBgRgb);
  const tableHeaderBg = toColor(theme.tableHeaderBgRgb);
  const tableHeaderText = toColor(theme.tableHeaderTextRgb);
  const tableZebra = toColor(theme.tableZebraRgb);
  const border = toColor(theme.borderRgb);
  const linkColor = toColor(theme.linkRgb);
  const white = rgb(1, 1, 1);

  const doc = await PDFDocument.create();
  const docTitle = sanitizeWinAnsi(extractDocumentTitle(blocks, labels.docTitleFallback));
  doc.setTitle(docTitle);
  doc.setSubject(sanitizeWinAnsi(options.headerTitle.trim() || docTitle));
  doc.setCreator('RunLumi Markdown to Styled PDF Exporter');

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

  const bodySize = Math.min(13, Math.max(9, options.fontSizePt));
  const lineRatio = Math.min(1.9, Math.max(1.2, options.lineHeight));
  const bodyLineH = bodySize * lineRatio;

  const pages: ReturnType<typeof doc.addPage>[] = [];
  let pageIndex = 0;
  let page = doc.addPage([pageW, pageH]);
  pages.push(page);
  let y = pageH - marginTop;

  const headingPages = new Map<string, number>();
  const tocSlots: TocSlot[] = [];

  const getPageTopY = (isFirstPage: boolean): number => {
    if (isFirstPage && options.showCoverHeader) return pageH - marginTop;
    return pageH - marginTop - headerReserve;
  };

  y = getPageTopY(true);

  const addNewPage = () => {
    page = doc.addPage([pageW, pageH]);
    pages.push(page);
    pageIndex = pages.length - 1;
    y = getPageTopY(false);
  };

  const isAtTopOfPage = (): boolean => y >= getPageTopY(pageIndex === 0) - 2;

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

  const wrapPlainText = (
    raw: string,
    maxWidth: number,
    fontSize: number,
    family: FontFamilyKind,
    bold = false,
  ): string[] => {
    const font = pickFont(family, { ...DEFAULT_STYLE, bold });
    const safe = sanitizeWinAnsi(raw);
    if (!safe) return [];
    const lines: string[] = [];
    let current = '';
    for (const word of safe.split(/\s+/)) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          const parts = splitLongWord(word, maxWidth, fontSize, family, { ...DEFAULT_STYLE, bold });
          for (let i = 0; i < parts.length - 1; i += 1) lines.push(parts[i]);
          current = parts[parts.length - 1] ?? '';
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  const wrapInline = (
    nodes: readonly InlineNode[],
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
      // Trim trailing whitespace runs
      while (currentRuns.length > 0 && /^\s+$/.test(currentRuns[currentRuns.length - 1].text)) {
        const popped = currentRuns.pop()!;
        currentWidth -= popped.width;
      }
      lines.push({ runs: currentRuns, width: Math.max(0, currentWidth) });
      currentRuns = [];
      currentWidth = 0;
    };

    const measureToken = (text: string, style: TextStyleFlags): number => {
      const font = pickFont(family, style);
      const sz = style.code ? fontSize * 0.89 : fontSize;
      const pad = style.code ? 4 : 0;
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
        prev.style.strike === style.strike &&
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
        const innerMax = Math.max(24, maxWidth - (tok.style.code ? 4 : 0));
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
          x: cursorX + 2,
          y: baselineY,
          size: sz,
          font,
          color: codeText,
        });
      } else {
        const color = run.style.link ? linkColor : defaultColor;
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
            color: linkColor,
            lineCap: LineCapStyle.Butt,
          });
        }
        if (run.style.strike) {
          const strikeY = baselineY + sz * 0.28;
          page.drawLine({
            start: { x: cursorX, y: strikeY },
            end: { x: cursorX + run.width, y: strikeY },
            thickness: 0.6,
            color,
            lineCap: LineCapStyle.Butt,
          });
        }
      }
      cursorX += run.width;
    }
  };

  // --- COVER HEADER BLOCK ---
  const firstH1Index = blocks.findIndex((b) => b.type === 'heading' && b.level === 1);
  if (options.showCoverHeader && blocks.length > 0) {
    const titleLines = wrapPlainText(docTitle, contentW - (theme.coverStyle === 'band' ? 18 : 24), 20, theme.headingFont, true);
    const metaText = sanitizeWinAnsi(
      `${stats.words} ${labels.wordsMeta}  |  ${stats.readingTimeMinutes} ${labels.readTimeMeta}`,
    );
    const subtitleText = sanitizeWinAnsi(options.headerTitle.trim());
    const hasDistinctSubtitle =
      subtitleText.length > 0 && subtitleText.toLowerCase() !== docTitle.toLowerCase();

    const blockH =
      18 +
      (hasDistinctSubtitle ? 13 : 0) +
      titleLines.length * 24 +
      16 +
      (theme.coverStyle === 'boxed' ? 12 : 6);

    if (theme.coverStyle === 'boxed') {
      page.drawRectangle({
        x: marginX,
        y: y - blockH,
        width: contentW,
        height: blockH,
        color: surfaceTint,
        borderColor: border,
        borderWidth: 0.85,
      });
      page.drawRectangle({
        x: marginX,
        y: y - 4,
        width: contentW,
        height: 4,
        color: accent,
      });
      let cy = y - 20;
      if (hasDistinctSubtitle) {
        page.drawText(subtitleText.toUpperCase(), {
          x: marginX + 12,
          y: cy,
          size: 7.4,
          font: fontSets[theme.bodyFont].bold,
          color: accent,
        });
        cy -= 14;
      }
      for (const tl of titleLines) {
        page.drawText(tl, {
          x: marginX + 12,
          y: cy - 8,
          size: 19,
          font: fontSets[theme.headingFont].bold,
          color: accentDark,
        });
        cy -= 24;
      }
      page.drawText(metaText, {
        x: marginX + 12,
        y: y - blockH + 10,
        size: 7.8,
        font: fontSets[theme.bodyFont].regular,
        color: muted,
      });
      y -= blockH + 18;
    } else if (theme.coverStyle === 'band') {
      page.drawRectangle({
        x: marginX,
        y: y - blockH + 4,
        width: 4.5,
        height: blockH - 4,
        color: accent,
      });
      let cy = y - 14;
      if (hasDistinctSubtitle) {
        page.drawText(subtitleText.toUpperCase(), {
          x: marginX + 14,
          y: cy,
          size: 7.5,
          font: fontSets[theme.bodyFont].bold,
          color: accent,
        });
        cy -= 13;
      }
      for (const tl of titleLines) {
        page.drawText(tl, {
          x: marginX + 14,
          y: cy - 8,
          size: 20,
          font: fontSets[theme.headingFont].bold,
          color: accentDark,
        });
        cy -= 24;
      }
      page.drawText(metaText, {
        x: marginX + 14,
        y: y - blockH + 8,
        size: 7.9,
        font: fontSets[theme.bodyFont].regular,
        color: muted,
      });
      y -= blockH + 12;
      page.drawLine({
        start: { x: marginX, y },
        end: { x: pageW - marginX, y },
        thickness: 0.6,
        color: border,
        lineCap: LineCapStyle.Projecting,
      });
      y -= 16;
    } else {
      // Editorial top rule style
      page.drawLine({
        start: { x: marginX, y },
        end: { x: pageW - marginX, y },
        thickness: 2,
        color: accent,
        lineCap: LineCapStyle.Projecting,
      });
      let cy = y - 16;
      if (hasDistinctSubtitle) {
        page.drawText(subtitleText.toUpperCase(), {
          x: marginX,
          y: cy,
          size: 7.4,
          font: fontSets[theme.bodyFont].bold,
          color: accent,
        });
        cy -= 14;
      }
      for (const tl of titleLines) {
        page.drawText(tl, {
          x: marginX,
          y: cy - 7,
          size: 20,
          font: fontSets[theme.headingFont].bold,
          color: accentDark,
        });
        cy -= 24;
      }
      page.drawText(metaText, {
        x: marginX,
        y: y - blockH + 8,
        size: 7.9,
        font: fontSets[theme.bodyFont].italic,
        color: muted,
      });
      y -= blockH;
      page.drawLine({
        start: { x: marginX, y },
        end: { x: pageW - marginX, y },
        thickness: 0.8,
        color: accent,
        lineCap: LineCapStyle.Projecting,
      });
      y -= 18;
    }
  }

  // --- AUTO TABLE OF CONTENTS (two-pass page number patching) ---
  const tocEntries = options.showToc ? extractToc(blocks, 3) : [];
  if (tocEntries.length > 0) {
    const tocTitleFont = fontSets[theme.headingFont].bold;
    const tocBodyFont = fontSets[theme.bodyFont].regular;
    const tocLineH = 14;
    const headerH = 22;
    const tocBoxH = headerH + tocEntries.length * tocLineH + 10;

    // Only keep TOC box intact if it fits on one page
    if (tocBoxH < pageH - marginTop - minY - 20) {
      ensureSpace(tocBoxH + 12);
    }

    const boxTopY = y;
    const visibleEntries = tocEntries.slice(0, 60);
    const drawnBoxH = Math.min(tocBoxH, boxTopY - minY);
    if (drawnBoxH > headerH + tocLineH) {
      page.drawRectangle({
        x: marginX,
        y: boxTopY - Math.min(headerH + visibleEntries.length * tocLineH + 10, drawnBoxH),
        width: contentW,
        height: Math.min(headerH + visibleEntries.length * tocLineH + 10, drawnBoxH),
        color: surfaceTint,
        borderColor: border,
        borderWidth: 0.6,
      });
    }

    page.drawText(sanitizeWinAnsi(labels.tocHeading).toUpperCase(), {
      x: marginX + 12,
      y: y - 14,
      size: 7.6,
      font: tocTitleFont,
      color: accent,
    });
    page.drawLine({
      start: { x: marginX + 12, y: y - 19 },
      end: { x: pageW - marginX - 12, y: y - 19 },
      thickness: 0.5,
      color: border,
      lineCap: LineCapStyle.Projecting,
    });
    y -= 29;

    for (const entry of visibleEntries) {
      if (y - tocLineH < minY) {
        addNewPage();
        page.drawText(sanitizeWinAnsi(labels.tocHeading).toUpperCase(), {
          x: marginX + 12,
          y: y - 10,
          size: 7.6,
          font: tocTitleFont,
          color: accent,
        });
        y -= 22;
      }
      const indent = (entry.level - 1) * 14;
      const fs = entry.level === 1 ? 8.8 : 8.2;
      const f = entry.level === 1 ? fontSets[theme.bodyFont].bold : tocBodyFont;
      const maxLabelW = contentW - 56 - indent;
      let labelText = sanitizeWinAnsi(entry.text);
      while (labelText.length > 4 && f.widthOfTextAtSize(labelText, fs) > maxLabelW) {
        labelText = `${labelText.slice(0, -4)}...`;
      }
      const labelX = marginX + 12 + indent;
      page.drawText(labelText, {
        x: labelX,
        y,
        size: fs,
        font: f,
        color: entry.level === 1 ? ink : muted,
      });
      const labelW = f.widthOfTextAtSize(labelText, fs);
      tocSlots.push({
        id: entry.id,
        pageIndex,
        baselineY: y,
        textEndX: labelX + labelW,
        fontSize: fs,
      });
      y -= tocLineH;
    }
    y -= 14;
  }

  // --- BLOCK RENDERERS ---
  const renderBlock = (block: BlockNode, x: number, width: number, skipIfCoverH1 = false) => {
    switch (block.type) {
      case 'heading': {
        // Always record exact page number for TOC resolution
        if (skipIfCoverH1) {
          headingPages.set(block.id, pageIndex + 1);
          return;
        }
        const scaleMap: Record<1 | 2 | 3 | 4 | 5 | 6, number> = {
          1: 1.75,
          2: 1.38,
          3: 1.18,
          4: 1.04,
          5: 0.96,
          6: 0.9,
        };
        const hSize = bodySize * scaleMap[block.level];
        const hLineH = hSize * 1.24;
        const spaceBefore = isAtTopOfPage() ? 0 : block.level <= 2 ? hSize * 0.85 : hSize * 0.65;
        const spaceAfter = block.level <= 2 ? 7 : 5;
        const lines = wrapInline(block.children, width, hSize, theme.headingFont, {
          ...DEFAULT_STYLE,
          bold: true,
        });
        const headingBlockH = spaceBefore + lines.length * hLineH + spaceAfter;
        // Widow/orphan protection: keep heading with at least ~2 lines of following text
        ensureSpace(headingBlockH + bodyLineH * 2.1);

        if (!isAtTopOfPage()) y -= spaceBefore;
        headingPages.set(block.id, pageIndex + 1);

        for (const line of lines) {
          y -= hLineH;
          drawWrappedLine(
            line,
            x,
            y + hLineH * 0.25,
            hSize,
            theme.headingFont,
            block.level <= 2 ? accentDark : ink,
          );
        }
        if (theme.headingUnderline && (block.level === 1 || block.level === 2)) {
          y -= 2;
          page.drawLine({
            start: { x, y },
            end: { x: x + width, y },
            thickness: block.level === 1 ? 1.1 : 0.6,
            color: block.level === 1 ? accent : border,
            lineCap: LineCapStyle.Projecting,
          });
        }
        y -= spaceAfter;
        break;
      }

      case 'paragraph': {
        const lines = wrapInline(block.children, width, bodySize, theme.bodyFont);
        for (let i = 0; i < lines.length; i += 1) {
          ensureSpace(bodyLineH);
          y -= bodyLineH;
          drawWrappedLine(lines[i], x, y + bodyLineH * 0.26, bodySize, theme.bodyFont, ink);
        }
        y -= bodySize * 0.58;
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
          lineCap: LineCapStyle.Projecting,
        });
        y -= 9;
        break;
      }

      case 'code': {
        const codeSize = Math.max(7.2, bodySize * 0.84);
        const codeLineH = codeSize * 1.38;
        const padX = 10;
        const padY = 8;
        const innerW = width - padX * 2;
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

        const langTag = sanitizeWinAnsi(block.lang || labels.codeFallbackLang).toUpperCase();
        const headerBarH = 14;
        const totalBoxH = headerBarH + padY * 2 + wrappedCode.length * codeLineH;

        if (totalBoxH <= pageH - marginTop - minY - 10) {
          ensureSpace(totalBoxH + 8);
        } else {
          ensureSpace(headerBarH + padY * 2 + codeLineH * 2);
        }

        let lineIdx = 0;
        let isFirstChunk = true;
        while (lineIdx < wrappedCode.length || isFirstChunk) {
          const avail = y - minY - 4;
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
              lineCap: LineCapStyle.Projecting,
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

      case 'blockquote': {
        const padLeft = 14;
        const padRight = 10;
        const innerW = width - padLeft - padRight;
        const startPageIdx = pageIndex;
        const startY = y;

        // Rough minimum space so blockquote starts cleanly
        ensureSpace(bodyLineH * 2 + 12);
        const actualStartPage = pageIndex;
        const actualStartY = y;

        // Collect all lines so we can draw accurate left bar & background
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
            width: 3.2,
            height: h,
            color: accent,
          });
        };

        // Render inner content while tracking page segments
        let segPageIdx = actualStartPage;
        let segTopY = actualStartY;
        y -= 6;
        const quoteSize = Math.max(8.5, bodySize * 0.96);
        const quoteLineH = quoteSize * lineRatio;

        const renderQuoteInner = (innerBlocks: readonly BlockNode[]) => {
          for (const inner of innerBlocks) {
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
              y -= quoteSize * 0.45;
            } else {
              renderBlock(inner, x + padLeft, innerW, false);
            }
          }
        };

        // Avoid unused warning on startPageIdx/startY
        void startPageIdx;
        void startY;

        renderQuoteInner(block.blocks);
        y -= 3;
        drawQuoteSurface(pages[segPageIdx], segTopY, y);
        y -= 8;
        break;
      }

      case 'list': {
        const gutter = 18;
        const itemTextW = Math.max(60, width - gutter);

        block.items.forEach((item, idx) => {
          const lines = wrapInline(item.children, itemTextW, bodySize, theme.bodyFont);
          ensureSpace(bodyLineH);

          const markerBaseline = y - bodyLineH + bodyLineH * 0.26;
          if (item.checked !== null) {
            const boxSize = Math.max(7.2, bodySize * 0.74);
            const bx = x + 3;
            const by = markerBaseline + 0.5;
            if (item.checked) {
              page.drawRectangle({
                x: bx,
                y: by,
                width: boxSize,
                height: boxSize,
                color: accent,
                borderColor: accent,
                borderWidth: 0.6,
              });
              page.drawLine({
                start: { x: bx + boxSize * 0.2, y: by + boxSize * 0.5 },
                end: { x: bx + boxSize * 0.43, y: by + boxSize * 0.24 },
                thickness: 1.1,
                color: white,
                lineCap: LineCapStyle.Round,
              });
              page.drawLine({
                start: { x: bx + boxSize * 0.43, y: by + boxSize * 0.24 },
                end: { x: bx + boxSize * 0.82, y: by + boxSize * 0.76 },
                thickness: 1.1,
                color: white,
                lineCap: LineCapStyle.Round,
              });
            } else {
              page.drawRectangle({
                x: bx,
                y: by,
                width: boxSize,
                height: boxSize,
                color: white,
                borderColor: muted,
                borderWidth: 0.85,
              });
            }
          } else if (block.ordered) {
            const numLabel = `${block.start + idx}.`;
            const f = fontSets[theme.bodyFont].bold;
            const nw = f.widthOfTextAtSize(numLabel, bodySize * 0.92);
            page.drawText(numLabel, {
              x: x + gutter - 5 - nw,
              y: markerBaseline,
              size: bodySize * 0.92,
              font: f,
              color: accent,
            });
          } else {
            const dotR = Math.max(1.7, bodySize * 0.17);
            page.drawCircle({
              x: x + 7,
              y: markerBaseline + bodySize * 0.28,
              size: dotR,
              color: accent,
            });
          }

          const itemColor = item.checked ? muted : ink;
          for (let li = 0; li < lines.length; li += 1) {
            if (li > 0) ensureSpace(bodyLineH);
            y -= bodyLineH;
            drawWrappedLine(
              lines[li],
              x + gutter,
              y + bodyLineH * 0.26,
              bodySize,
              theme.bodyFont,
              itemColor,
            );
          }

          if (item.subLists.length > 0) {
            for (const sub of item.subLists) {
              renderBlock(sub, x + gutter, itemTextW, false);
            }
          } else {
            y -= 2.5;
          }
        });

        y -= bodySize * 0.42;
        break;
      }

      case 'table': {
        const colCount = block.alignments.length;
        if (colCount === 0) break;
        const tblSize = Math.max(7.6, bodySize * 0.86);
        const tblLineH = tblSize * 1.32;
        const cellPadX = 6;
        const cellPadY = 5;

        // Estimate proportional column widths from header & body text length
        const weights: number[] = [];
        for (let c = 0; c < colCount; c += 1) {
          const hdrLen = flattenInlineTokens(block.headers[c] ?? [])
            .map((t) => t.text)
            .join('').length;
          let maxLen = Math.max(4, hdrLen);
          for (const row of block.rows) {
            const cellLen = flattenInlineTokens(row[c] ?? [])
              .map((t) => t.text)
              .join('').length;
            if (cellLen > maxLen) maxLen = cellLen;
          }
          weights.push(Math.min(40, Math.max(6, maxLen)));
        }
        const totalWeight = weights.reduce((s, w) => s + w, 0);
        const colWidths = weights.map((w) => (w / totalWeight) * width);

        const drawCellAligned = (
          lines: WrappedLine[],
          cellX: number,
          cellW: number,
          topY: number,
          align: TableAlign,
          color: typeof ink,
        ) => {
          const innerW = cellW - cellPadX * 2;
          let cy = topY - cellPadY;
          for (const line of lines) {
            cy -= tblLineH;
            let tx = cellX + cellPadX;
            if (align === 'center') tx += Math.max(0, (innerW - line.width) / 2);
            else if (align === 'right') tx += Math.max(0, innerW - line.width);
            drawWrappedLine(line, tx, cy + tblLineH * 0.28, tblSize, theme.bodyFont, color);
          }
        };

        const headerWrapped = block.headers.map((cell, c) =>
          wrapInline(cell, Math.max(18, colWidths[c] - cellPadX * 2), tblSize, theme.bodyFont, {
            ...DEFAULT_STYLE,
            bold: true,
          }),
        );
        const headerMaxLines = Math.max(1, ...headerWrapped.map((l) => l.length));
        const headerH = headerMaxLines * tblLineH + cellPadY * 2;

        const drawHeaderRow = () => {
          page.drawRectangle({
            x,
            y: y - headerH,
            width,
            height: headerH,
            color: tableHeaderBg,
          });
          let cx = x;
          for (let c = 0; c < colCount; c += 1) {
            drawCellAligned(
              headerWrapped[c],
              cx,
              colWidths[c],
              y,
              block.alignments[c] ?? 'left',
              tableHeaderText,
            );
            cx += colWidths[c];
          }
          page.drawLine({
            start: { x, y: y - headerH },
            end: { x: x + width, y: y - headerH },
            thickness: 0.75,
            color: accent,
            lineCap: LineCapStyle.Projecting,
          });
          y -= headerH;
        };

        ensureSpace(headerH + tblLineH + cellPadY * 2 + 8);
        drawHeaderRow();

        block.rows.forEach((row, rIdx) => {
          const wrappedCells = block.alignments.map((_, c) =>
            wrapInline(row[c] ?? [], Math.max(18, colWidths[c] - cellPadX * 2), tblSize, theme.bodyFont),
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
            drawCellAligned(
              wrappedCells[c],
              cx,
              colWidths[c],
              y,
              block.alignments[c] ?? 'left',
              ink,
            );
            cx += colWidths[c];
          }

          page.drawLine({
            start: { x, y: y - rowH },
            end: { x: x + width, y: y - rowH },
            thickness: 0.4,
            color: border,
            lineCap: LineCapStyle.Projecting,
          });
          y -= rowH;
        });

        // Subtle outer border around bottom
        page.drawLine({
          start: { x, y },
          end: { x: x + width, y },
          thickness: 0.85,
          color: accent,
          lineCap: LineCapStyle.Projecting,
        });
        y -= 11;
        break;
      }
    }
  };

  blocks.forEach((block, idx) => {
    const skipCoverH1 = options.showCoverHeader && idx === firstH1Index;
    renderBlock(block, marginX, contentW, skipCoverH1);
  });

  // --- PASS 2: PATCH REAL TOC PAGE NUMBERS + LEADER DOTS ---
  const tocNumFont = fontSets[theme.bodyFont].bold;
  for (const slot of tocSlots) {
    const targetPage = headingPages.get(slot.id);
    if (targetPage === undefined) continue;
    const p = pages[slot.pageIndex];
    if (!p) continue;
    const numStr = String(targetPage);
    const numW = tocNumFont.widthOfTextAtSize(numStr, slot.fontSize);
    const numX = pageW - marginX - 12 - numW;
    p.drawText(numStr, {
      x: numX,
      y: slot.baselineY,
      size: slot.fontSize,
      font: tocNumFont,
      color: accent,
    });
    const dotStart = slot.textEndX + 6;
    const dotEnd = numX - 6;
    if (dotEnd > dotStart + 6) {
      const dotFont = fontSets[theme.bodyFont].regular;
      const dotUnit = ' .';
      const dotUnitW = dotFont.widthOfTextAtSize(dotUnit, 7.2);
      const count = Math.floor((dotEnd - dotStart) / dotUnitW);
      if (count > 0) {
        p.drawText(dotUnit.repeat(count), {
          x: dotStart,
          y: slot.baselineY,
          size: 7.2,
          font: dotFont,
          color: border,
        });
      }
    }
  }

  // --- RUNNING HEADERS & FOOTERS ---
  const totalPages = pages.length;
  const headerSafe = sanitizeWinAnsi(options.headerTitle.trim());
  const footerSafe = sanitizeWinAnsi(labels.footerNote);

  pages.forEach((p, idx) => {
    const showHeader = headerSafe.length > 0 && !(idx === 0 && options.showCoverHeader);
    if (showHeader) {
      const hy = pageH - marginTop + 2;
      p.drawText(headerSafe.toUpperCase(), {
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
        lineCap: LineCapStyle.Projecting,
      });
    }

    const fy = marginBottom - 8;
    p.drawLine({
      start: { x: marginX, y: fy + 10 },
      end: { x: pageW - marginX, y: fy + 10 },
      thickness: 0.45,
      color: border,
      lineCap: LineCapStyle.Projecting,
    });
    if (footerSafe) {
      const footLines = wrapPlainText(footerSafe, contentW - 84, 6.4, theme.bodyFont, false);
      if (footLines[0]) {
        p.drawText(footLines[0], {
          x: marginX,
          y: fy + 1,
          size: 6.4,
          font: fontSets[theme.bodyFont].italic,
          color: muted,
        });
      }
    }
    if (options.showPageNumbers) {
      const pageTxt = sanitizeWinAnsi(
        labels.pageLabel
          .replace('{page}', String(idx + 1))
          .replace('{total}', String(totalPages)),
      );
      const pw = fontSets[theme.bodyFont].regular.widthOfTextAtSize(pageTxt, 7.1);
      p.drawText(pageTxt, {
        x: pageW - marginX - pw,
        y: fy + 1,
        size: 7.1,
        font: fontSets[theme.bodyFont].regular,
        color: muted,
      });
    }
  });

  const bytes = await doc.save();
  return { bytes, pageCount: totalPages, tocCount: tocSlots.length };
}
