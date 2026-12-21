import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  buildTocLayout,
  DEFAULT_DEMO_FILENAME,
  DEMO_HANDBOOK_PAGES,
  detectNonWinAnsiChars,
  MAX_OUTLINE_ITEMS,
  planPdfOutlineDictionary,
  sanitizeTitle,
  type OutlineItem,
} from './outline.ts';

export type PdfErrorCode = 'encrypted' | 'corrupt' | 'failed';

export class PdfProcessingError extends Error {
  readonly code: PdfErrorCode;

  constructor(code: PdfErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
}

export type PdfOutlineInspection = {
  pageCount: number;
  title?: string;
  author?: string;
  existingBookmarks: OutlineItem[];
  hasExistingBookmarks: boolean;
};

export type ExportBookmarkedPdfOptions = {
  prependTocPage: boolean;
  tocHeading?: string;
  tocSubtitle?: string;
  openSidebarOnLoad: boolean;
  docTitle?: string;
};

export type ExportBookmarkedPdfResult = {
  bytes: Uint8Array;
  beforeBytes: number;
  afterBytes: number;
  finalPageCount: number;
  bookmarkCount: number;
  prependedToc: boolean;
  tocTransliteratedCount: number;
  tocOverflowCount: number;
};

function classifyPdfError(err: unknown): PdfProcessingError {
  if (err instanceof PdfProcessingError) return err;
  const text =
    err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();

  if (text.includes('encrypt') || text.includes('password')) {
    return new PdfProcessingError('encrypted', 'PDF is encrypted or password-protected.');
  }

  if (
    text.includes('invalid') ||
    text.includes('header') ||
    text.includes('parse') ||
    text.includes('corrupt') ||
    text.includes('no pdf') ||
    text.includes('xref')
  ) {
    return new PdfProcessingError('corrupt', 'PDF file appears corrupt or unreadable.');
  }

  return new PdfProcessingError('failed', 'PDF processing failed.');
}

function toWinAnsiSafeText(input: string): { text: string; modified: boolean } {
  if (!detectNonWinAnsiChars(input)) {
    return { text: input, modified: false };
  }
  const stripped = input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7e\xa0-\xff]/g, '');
  const fallback = stripped.trim() || 'Section';
  return { text: fallback, modified: true };
}

function truncateTextToWidth(
  text: string,
  maxWidth: number,
  fontSize: number,
  measure: (candidate: string, size: number) => number,
): string {
  if (measure(text, fontSize) <= maxWidth) return text;
  const ellipsis = '...';
  let candidate = text;
  while (candidate.length > 1 && measure(candidate + ellipsis, fontSize) > maxWidth) {
    candidate = candidate.slice(0, -1).trimEnd();
  }
  return candidate + ellipsis;
}

function hasMethod<K extends string>(
  obj: unknown,
  key: K,
): obj is Record<K, (...args: unknown[]) => unknown> {
  return Boolean(obj && typeof obj === 'object' && key in obj && typeof (obj as Record<string, unknown>)[key] === 'function');
}

function decodePdfStringObject(raw: unknown): string {
  if (!raw || typeof raw !== 'object') return '';
  if (hasMethod(raw, 'decodeText')) {
    try {
      const decoded = raw.decodeText();
      if (typeof decoded === 'string') return decoded;
    } catch {
      // Fallback below
    }
  }
  if (hasMethod(raw, 'asString')) {
    try {
      const value = raw.asString();
      if (typeof value === 'string') return value;
    } catch {
      // Fallback below
    }
  }
  return '';
}

function resolveRefKey(ref: unknown): string | null {
  if (!ref || typeof ref !== 'object') return null;
  if ('objectNumber' in ref && typeof ref.objectNumber === 'number') {
    const gen = 'generationNumber' in ref && typeof ref.generationNumber === 'number' ? ref.generationNumber : 0;
    return `${ref.objectNumber}:${gen}`;
  }
  return null;
}

function extractPageNumberFromDest(
  dest: unknown,
  context: unknown,
  pageKeyMap: ReadonlyMap<string, number>,
  namedDests: ReadonlyMap<string, unknown>,
  PDFName: { of: (name: string) => unknown },
): number {
  if (!dest || !hasMethod(context, 'lookup')) return 1;

  let resolved: unknown = context.lookup(dest);

  // Named destination lookup
  const maybeName = decodePdfStringObject(resolved);
  if (maybeName && namedDests.has(maybeName)) {
    resolved = context.lookup(namedDests.get(maybeName));
  }

  // Destination dictionary ({ D: [...] })
  if (resolved && typeof resolved === 'object' && hasMethod(resolved, 'get') && !hasMethod(resolved, 'size')) {
    const dEntry = resolved.get(PDFName.of('D'));
    if (dEntry) {
      resolved = context.lookup(dEntry);
    }
  }

  // Array destination: [pageRef, /XYZ, ...]
  if (resolved && hasMethod(resolved, 'get') && hasMethod(resolved, 'size')) {
    const size = resolved.size();
    if (typeof size === 'number' && size > 0) {
      const firstItem = resolved.get(0);
      const key = resolveRefKey(firstItem);
      if (key && pageKeyMap.has(key)) {
        return pageKeyMap.get(key) ?? 1;
      }
      if (typeof firstItem === 'object' && firstItem && 'asNumber' in firstItem && hasMethod(firstItem, 'asNumber')) {
        const num = firstItem.asNumber();
        if (typeof num === 'number' && Number.isFinite(num)) {
          return Math.max(1, num + 1);
        }
      }
    }
  }

  return 1;
}

function collectExistingOutlines(
  doc: {
    catalog: unknown;
    context: unknown;
    getPages: () => { ref: unknown }[];
  },
  PDFName: { of: (name: string) => unknown },
): OutlineItem[] {
  const { catalog, context } = doc;
  if (!hasMethod(catalog, 'get') || !hasMethod(context, 'lookup')) return [];

  const outlinesRef = catalog.get(PDFName.of('Outlines'));
  if (!outlinesRef) return [];
  const outlinesDict = context.lookup(outlinesRef);
  if (!outlinesDict || !hasMethod(outlinesDict, 'get')) return [];

  const pages = doc.getPages();
  const pageKeyMap = new Map<string, number>();
  for (let i = 0; i < pages.length; i += 1) {
    const key = resolveRefKey(pages[i].ref);
    if (key) pageKeyMap.set(key, i + 1);
  }

  const namedDests = new Map<string, unknown>();
  const destsRef = catalog.get(PDFName.of('Dests'));
  if (destsRef) {
    const destsObj = context.lookup(destsRef);
    if (destsObj && hasMethod(destsObj, 'keys') && hasMethod(destsObj, 'get')) {
      const keys = destsObj.keys();
      if (Array.isArray(keys)) {
        for (const k of keys) {
          const decodedKey = decodePdfStringObject(k);
          if (decodedKey) namedDests.set(decodedKey, destsObj.get(k));
        }
      }
    }
  }

  const items: OutlineItem[] = [];
  const visited = new Set<string>();

  const walk = (nodeRef: unknown, level: number) => {
    let currentRef: unknown = nodeRef;
    while (currentRef && items.length < MAX_OUTLINE_ITEMS) {
      const key = resolveRefKey(currentRef);
      if (key) {
        if (visited.has(key)) break;
        visited.add(key);
      }

      const nodeDict = context.lookup(currentRef);
      if (!nodeDict || !hasMethod(nodeDict, 'get')) break;

      const rawTitle = nodeDict.get(PDFName.of('Title'));
      const titleObj = rawTitle ? context.lookup(rawTitle) : null;
      const title = sanitizeTitle(decodePdfStringObject(titleObj));

      let page = 1;
      const destEntry = nodeDict.get(PDFName.of('Dest'));
      if (destEntry) {
        page = extractPageNumberFromDest(destEntry, context, pageKeyMap, namedDests, PDFName);
      } else {
        const actionEntry = nodeDict.get(PDFName.of('A'));
        if (actionEntry) {
          const actionDict = context.lookup(actionEntry);
          if (actionDict && hasMethod(actionDict, 'get')) {
            const actionDest = actionDict.get(PDFName.of('D'));
            if (actionDest) {
              page = extractPageNumberFromDest(actionDest, context, pageKeyMap, namedDests, PDFName);
            }
          }
        }
      }

      const countObj = nodeDict.get(PDFName.of('Count'));
      let open = true;
      if (countObj && hasMethod(countObj, 'asNumber')) {
        const num = countObj.asNumber();
        if (typeof num === 'number' && num < 0) open = false;
      }

      if (title) {
        items.push({
          id: `pdf-${items.length + 1}`,
          title,
          page: Math.max(1, Math.min(pages.length || 1, page)),
          level: Math.max(0, Math.min(3, level)),
          open,
        });
      }

      const firstChild = nodeDict.get(PDFName.of('First'));
      if (firstChild) {
        walk(firstChild, level + 1);
      }

      currentRef = nodeDict.get(PDFName.of('Next'));
    }
  };

  const firstRef = outlinesDict.get(PDFName.of('First'));
  if (firstRef) walk(firstRef, 0);

  return items;
}

/**
 * Lazily loads pdf-lib and inspects page count, metadata, and any existing /Outlines bookmarks.
 */
export async function inspectPdfOutline(bytes: Uint8Array): Promise<PdfOutlineInspection> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const { PDFDocument, PDFName } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes);
    const pageCount = doc.getPageCount();
    const existingBookmarks = collectExistingOutlines(doc, PDFName);

    return {
      pageCount,
      title: doc.getTitle()?.trim() || undefined,
      author: doc.getAuthor()?.trim() || undefined,
      existingBookmarks,
      hasExistingBookmarks: existingBookmarks.length > 0,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Writes a real ISO 32000-1 /Outlines dictionary tree into the PDF and optionally prepends
 * a printable, clickable Table of Contents cover page with dot leaders & shifted page numbers.
 */
export async function exportBookmarkedPdf(
  bytes: Uint8Array,
  items: readonly OutlineItem[],
  options: ExportBookmarkedPdfOptions,
): Promise<ExportBookmarkedPdfResult> {
  if (bytes.byteLength === 0) {
    throw new PdfProcessingError('corrupt', 'PDF file is empty.');
  }

  try {
    const {
      LineCapStyle,
      PDFArray,
      PDFDocument,
      PDFHexString,
      PDFName,
      PDFNull,
      PDFNumber,
      StandardFonts,
      rgb,
    } = await import('pdf-lib');

    const doc = await PDFDocument.load(bytes);
    const sourcePageCount = doc.getPageCount();
    if (options.docTitle && options.docTitle.trim().length > 0) {
      doc.setTitle(options.docTitle.trim());
    }

    const offset = options.prependTocPage ? 1 : 0;
    const plan = planPdfOutlineDictionary(items, sourcePageCount, offset);

    let tocTransliteratedCount = 0;
    let tocOverflowCount = 0;

    // 1) Optional printable Table of Contents cover page at page index 0
    if (options.prependTocPage) {
      const tocPage = doc.insertPage(0, [A4_WIDTH_PT, A4_HEIGHT_PT]);
      const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
      const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

      const margin = 48;
      const contentW = A4_WIDTH_PT - margin * 2;
      const accent = rgb(0.05, 0.45, 0.72);
      const ink = rgb(0.09, 0.13, 0.2);
      const slate = rgb(0.39, 0.45, 0.55);
      const subtle = rgb(0.76, 0.82, 0.88);
      const bgSoft = rgb(0.955, 0.975, 0.995);

      // Top accent bar
      tocPage.drawRectangle({
        x: margin,
        y: A4_HEIGHT_PT - margin - 6,
        width: contentW,
        height: 6,
        color: accent,
      });

      const headingSafe = toWinAnsiSafeText(options.tocHeading?.trim() || 'Table of Contents');
      const subtitleSafe = toWinAnsiSafeText(
        options.tocSubtitle?.trim() ||
          `${plan.entries.length} bookmarked section(s) — page numbers adjusted for this cover page.`,
      );

      tocPage.drawText('DOCUMENT NAVIGATION', {
        x: margin,
        y: A4_HEIGHT_PT - margin - 30,
        size: 8.5,
        font: fontBold,
        color: accent,
      });

      tocPage.drawText(headingSafe.text, {
        x: margin,
        y: A4_HEIGHT_PT - margin - 58,
        size: 24,
        font: fontBold,
        color: ink,
      });

      tocPage.drawText(
        truncateTextToWidth(subtitleSafe.text, contentW, 10, (s, sz) =>
          fontRegular.widthOfTextAtSize(s, sz),
        ),
        {
          x: margin,
          y: A4_HEIGHT_PT - margin - 76,
          size: 10,
          font: fontRegular,
          color: slate,
        },
      );

      // Header divider
      tocPage.drawLine({
        start: { x: margin, y: A4_HEIGHT_PT - margin - 90 },
        end: { x: A4_WIDTH_PT - margin, y: A4_HEIGHT_PT - margin - 90 },
        thickness: 1,
        color: accent,
        opacity: 0.45,
        dashArray: [5, 3],
        lineCap: LineCapStyle.Butt,
      });

      const tocEntries = buildTocLayout(items, sourcePageCount, true);
      const startY = A4_HEIGHT_PT - margin - 118;
      const bottomLimitY = margin + 48;
      const availableHeight = startY - bottomLimitY;

      const maxRows = 38;
      const visibleEntries = tocEntries.slice(0, maxRows);
      tocOverflowCount = Math.max(0, tocEntries.length - maxRows);

      const baseRowHeight =
        visibleEntries.length <= 16
          ? 24
          : visibleEntries.length <= 26
            ? 19.5
            : Math.max(14.5, availableHeight / Math.max(1, visibleEntries.length));

      const allPagesAfterInsert = doc.getPages();
      const linkAnnots: ReturnType<typeof doc.context.register>[] = [];

      let cursorY = startY;
      for (const entry of visibleEntries) {
        if (cursorY < bottomLimitY) break;

        const indentX = entry.level * 18;
        const textX = margin + indentX;
        const fontSize = entry.level === 0 ? Math.min(11.5, baseRowHeight * 0.62) : Math.min(10, baseRowHeight * 0.56);
        const font = entry.level === 0 ? fontBold : fontRegular;
        const color = entry.level === 0 ? ink : entry.level === 1 ? rgb(0.2, 0.26, 0.34) : slate;

        const safeTitle = toWinAnsiSafeText(entry.title);
        if (safeTitle.modified) tocTransliteratedCount += 1;

        const pageStr = String(entry.displayPage);
        const pageWidth = fontBold.widthOfTextAtSize(pageStr, fontSize);
        const pageX = A4_WIDTH_PT - margin - pageWidth;
        const maxTitleWidth = Math.max(60, pageX - textX - 24);

        const drawnTitle = truncateTextToWidth(safeTitle.text, maxTitleWidth, fontSize, (s, sz) =>
          font.widthOfTextAtSize(s, sz),
        );
        const titleWidth = font.widthOfTextAtSize(drawnTitle, fontSize);

        // Subtle tint bar behind top-level chapter entries
        if (entry.isTopLevel) {
          tocPage.drawRectangle({
            x: margin - 6,
            y: cursorY - 5,
            width: contentW + 12,
            height: fontSize + 9,
            color: bgSoft,
          });
        }

        tocPage.drawText(drawnTitle, {
          x: textX,
          y: cursorY,
          size: fontSize,
          font,
          color,
        });

        // Crisp dot leader line
        const leaderStart = textX + titleWidth + 8;
        const leaderEnd = pageX - 8;
        if (leaderEnd - leaderStart > 10) {
          tocPage.drawLine({
            start: { x: leaderStart, y: cursorY + 2 },
            end: { x: leaderEnd, y: cursorY + 2 },
            thickness: 0.75,
            color: subtle,
            dashArray: [1, 3],
            lineCap: LineCapStyle.Butt,
          });
        }

        tocPage.drawText(pageStr, {
          x: pageX,
          y: cursorY,
          size: fontSize,
          font: fontBold,
          color: entry.level === 0 ? accent : ink,
        });

        // Clickable internal Link annotation on the TOC row
        const targetIdx = Math.max(0, Math.min(allPagesAfterInsert.length - 1, entry.displayPage - 1));
        const targetPageRef = allPagesAfterInsert[targetIdx].ref;
        const destArr = doc.context.obj([
          targetPageRef,
          PDFName.of('XYZ'),
          PDFNull,
          PDFNull,
          PDFNull,
        ]);
        const linkDict = doc.context.obj({
          Type: PDFName.of('Annot'),
          Subtype: PDFName.of('Link'),
          Rect: [margin - 4, cursorY - 4, A4_WIDTH_PT - margin + 4, cursorY + fontSize + 4],
          Border: [0, 0, 0],
          Dest: destArr,
        });
        linkAnnots.push(doc.context.register(linkDict));

        cursorY -= baseRowHeight;
      }

      if (linkAnnots.length > 0) {
        const annotsArray = PDFArray.withContext(doc.context);
        for (const ref of linkAnnots) {
          annotsArray.push(ref);
        }
        tocPage.node.set(PDFName.of('Annots'), annotsArray);
      }

      if (tocOverflowCount > 0) {
        tocPage.drawText(
          `+ ${tocOverflowCount} additional section(s) available in the interactive PDF bookmarks sidebar.`,
          {
            x: margin,
            y: margin + 24,
            size: 8.5,
            font: fontRegular,
            color: slate,
          },
        );
      }

      tocPage.drawLine({
        start: { x: margin, y: margin + 12 },
        end: { x: A4_WIDTH_PT - margin, y: margin + 12 },
        thickness: 0.75,
        color: subtle,
      });

      tocPage.drawText('Generated locally — click any row or open the PDF bookmarks panel to jump.', {
        x: margin,
        y: margin,
        size: 8,
        font: fontRegular,
        color: slate,
      });
    }

    // 2) Build real ISO 32000-1 /Outlines dictionary tree
    const allPages = doc.getPages();
    if (plan.entries.length > 0 && plan.rootFirstIndex !== null && plan.rootLastIndex !== null) {
      const outlinesDict = doc.context.obj({
        Type: PDFName.of('Outlines'),
        Count: PDFNumber.of(plan.rootVisibleCount),
      });
      const outlinesRef = doc.context.register(outlinesDict);

      // Allocate a ref for every outline item dictionary up front
      const itemDicts = plan.entries.map((entry) => {
        const targetIdx = Math.max(0, Math.min(allPages.length - 1, entry.targetPage - 1));
        const targetPageRef = allPages[targetIdx].ref;
        const destArray = doc.context.obj([
          targetPageRef,
          PDFName.of('XYZ'),
          PDFNull,
          PDFNull,
          PDFNull,
        ]);
        const dict = doc.context.obj({
          Title: PDFHexString.fromText(entry.title),
          Dest: destArray,
        });
        return dict;
      });
      const itemRefs = itemDicts.map((dict) => doc.context.register(dict));

      // Wire Parent, Prev, Next, First, Last, Count
      outlinesDict.set(PDFName.of('First'), itemRefs[plan.rootFirstIndex]);
      outlinesDict.set(PDFName.of('Last'), itemRefs[plan.rootLastIndex]);

      for (let i = 0; i < plan.entries.length; i += 1) {
        const meta = plan.entries[i];
        const dict = itemDicts[i];
        dict.set(
          PDFName.of('Parent'),
          meta.parentIndex === null ? outlinesRef : itemRefs[meta.parentIndex],
        );
        if (meta.prevIndex !== null) {
          dict.set(PDFName.of('Prev'), itemRefs[meta.prevIndex]);
        }
        if (meta.nextIndex !== null) {
          dict.set(PDFName.of('Next'), itemRefs[meta.nextIndex]);
        }
        if (meta.firstChildIndex !== null) {
          dict.set(PDFName.of('First'), itemRefs[meta.firstChildIndex]);
        }
        if (meta.lastChildIndex !== null) {
          dict.set(PDFName.of('Last'), itemRefs[meta.lastChildIndex]);
        }
        if (meta.totalDescendantCount > 0) {
          dict.set(PDFName.of('Count'), PDFNumber.of(meta.signedCount));
        }
      }

      doc.catalog.set(PDFName.of('Outlines'), outlinesRef);
      if (options.openSidebarOnLoad) {
        doc.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));
      } else {
        doc.catalog.delete(PDFName.of('PageMode'));
      }
    } else {
      doc.catalog.delete(PDFName.of('Outlines'));
      doc.catalog.delete(PDFName.of('PageMode'));
    }

    const saved = await doc.save({ useObjectStreams: true });
    return {
      bytes: new Uint8Array(saved),
      beforeBytes: bytes.byteLength,
      afterBytes: saved.byteLength,
      finalPageCount: allPages.length,
      bookmarkCount: plan.entries.length,
      prependedToc: options.prependTocPage,
      tocTransliteratedCount,
      tocOverflowCount,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}

/**
 * Generates a clean 8-page Demo Handbook PDF completely locally so visitors can test
 * bookmarks, indentation levels, and printable Table of Contents generation immediately.
 */
export async function generateDemoHandbookPdf(): Promise<{
  bytes: Uint8Array;
  filename: string;
}> {
  try {
    const { LineCapStyle, PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

    const doc = await PDFDocument.create();
    doc.setTitle('Lumi Product Operations Handbook');
    doc.setAuthor('Lumi Web Apps');
    doc.setSubject('8-page handbook demo for testing native PDF bookmarks and TOC generation');
    doc.setKeywords(['lumi', 'handbook', 'bookmarks', 'outlines', 'table-of-contents']);
    doc.setCreator('Lumi PDF Bookmark & TOC Editor');

    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const margin = 48;
    const contentW = A4_WIDTH_PT - margin * 2;
    const accent = rgb(0.05, 0.45, 0.72);
    const ink = rgb(0.09, 0.13, 0.2);
    const slate = rgb(0.39, 0.45, 0.55);
    const borderLight = rgb(0.8, 0.85, 0.9);
    const softBg = rgb(0.955, 0.975, 0.995);

    const wrapText = (text: string, maxWidth: number, fontSize: number): string[] => {
      const words = text.split(/\s+/);
      const lines: string[] = [];
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (fontRegular.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
          current = candidate;
        } else {
          if (current) lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
      return lines;
    };

    for (const spec of DEMO_HANDBOOK_PAGES) {
      const page = doc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT]);
      const isCover = spec.pageNumber === 1;

      // Top accent strip
      page.drawRectangle({
        x: margin,
        y: A4_HEIGHT_PT - margin - 6,
        width: contentW,
        height: isCover ? 10 : 6,
        color: accent,
      });

      // Outer subtle dashed frame for cover
      if (isCover) {
        page.drawRectangle({
          x: margin - 10,
          y: margin - 10,
          width: contentW + 20,
          height: A4_HEIGHT_PT - margin * 2 + 20,
          borderColor: borderLight,
          borderWidth: 1,
          borderDashArray: [6, 4],
          borderLineCap: LineCapStyle.Butt,
        });
      }

      // Kicker badge
      const kickerY = isCover ? 680 : 756;
      page.drawRectangle({
        x: margin,
        y: kickerY - 4,
        width: fontBold.widthOfTextAtSize(spec.kicker, 8.5) + 18,
        height: 18,
        color: accent,
      });
      page.drawText(spec.kicker, {
        x: margin + 9,
        y: kickerY + 2,
        size: 8.5,
        font: fontBold,
        color: rgb(1, 1, 1),
      });

      // Title
      const titleSize = isCover ? 28 : 22;
      const titleY = isCover ? 632 : 716;
      page.drawText(spec.title, {
        x: margin,
        y: titleY,
        size: titleSize,
        font: fontBold,
        color: ink,
      });

      // Subtitle
      const subLines = wrapText(spec.subtitle, contentW, 11);
      let cursorY = titleY - 26;
      for (const line of subLines) {
        page.drawText(line, {
          x: margin,
          y: cursorY,
          size: 11,
          font: fontRegular,
          color: slate,
        });
        cursorY -= 16;
      }

      // Divider
      cursorY -= 10;
      page.drawLine({
        start: { x: margin, y: cursorY },
        end: { x: A4_WIDTH_PT - margin, y: cursorY },
        thickness: 1,
        color: accent,
        opacity: 0.4,
        dashArray: [5, 3],
        lineCap: LineCapStyle.Butt,
      });
      cursorY -= 32;

      // Sections
      for (const sec of spec.sections) {
        const bodyLines = wrapText(sec.body, contentW - 28, 10.5);
        const boxHeight = 36 + bodyLines.length * 16 + 14;

        page.drawRectangle({
          x: margin,
          y: cursorY - boxHeight + 18,
          width: contentW,
          height: boxHeight,
          color: softBg,
          borderColor: borderLight,
          borderWidth: 0.9,
        });

        page.drawText(sec.heading, {
          x: margin + 14,
          y: cursorY - 2,
          size: 12.5,
          font: fontBold,
          color: ink,
        });

        let bodyY = cursorY - 22;
        for (const bl of bodyLines) {
          page.drawText(bl, {
            x: margin + 14,
            y: bodyY,
            size: 10.5,
            font: fontRegular,
            color: rgb(0.22, 0.28, 0.36),
          });
          bodyY -= 16;
        }

        cursorY -= boxHeight + 22;
      }

      // Footer
      page.drawLine({
        start: { x: margin, y: margin + 14 },
        end: { x: A4_WIDTH_PT - margin, y: margin + 14 },
        thickness: 0.75,
        color: borderLight,
      });
      page.drawText('Lumi Product Operations Handbook — Demo PDF', {
        x: margin,
        y: margin,
        size: 8.5,
        font: fontRegular,
        color: slate,
      });
      const pageLabel = `Page ${spec.pageNumber} of ${DEMO_HANDBOOK_PAGES.length}`;
      page.drawText(pageLabel, {
        x: A4_WIDTH_PT - margin - fontBold.widthOfTextAtSize(pageLabel, 8.5),
        y: margin,
        size: 8.5,
        font: fontBold,
        color: slate,
      });
    }

    const bytes = await doc.save({ useObjectStreams: true });
    return {
      bytes: new Uint8Array(bytes),
      filename: DEFAULT_DEMO_FILENAME,
    };
  } catch (err) {
    throw classifyPdfError(err);
  }
}
