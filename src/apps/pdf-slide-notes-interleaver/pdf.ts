import {
  buildHandoutPageLayout,
  buildNotePageLayout,
  buildOutputFilename,
  computeInterleavePlan,
  DEFAULT_SLIDE_HEIGHT_PT,
  DEFAULT_SLIDE_WIDTH_PT,
  fitRectContain,
  INK_THEMES,
  MAX_INPUT_SLIDES,
  MAX_OUTPUT_PAGES,
  round2,
  sanitizeWinAnsi,
  type InterleaveConfig,
  type InterleavePlan,
  type NoteAreaGeometry,
  type PageSizePt,
  type Rect,
  type RulingMarks,
} from './interleave';

export interface PdfInspection {
  pageCount: number;
  pageSizes: PageSizePt[];
  firstPageWidthPt: number;
  firstPageHeightPt: number;
  hasMixedSizes: boolean;
}

export interface PdfLabels {
  slideNotesHeading: string;
  slidesRangeHeading: string;
  dateLabel: string;
  pageFooter: string;
  cueLabel: string;
  notesLabel: string;
  summaryLabel: string;
  copySuffix: string;
}

export interface GeneratedInterleavedPdf {
  bytes: Uint8Array;
  plan: InterleavePlan;
  filename: string;
}

export class InterleavePdfError extends Error {
  code: 'INVALID_PDF' | 'ENCRYPTED_PDF' | 'EMPTY_PDF' | 'TOO_MANY_SLIDES' | 'TOO_MANY_OUTPUT_PAGES';
  constructor(
    code: 'INVALID_PDF' | 'ENCRYPTED_PDF' | 'EMPTY_PDF' | 'TOO_MANY_SLIDES' | 'TOO_MANY_OUTPUT_PAGES',
    message?: string,
  ) {
    super(message ?? code);
    this.code = code;
  }
}

/**
 * Inspects a local PDF's page count and exact per-page dimensions using lazy-loaded pdf-lib.
 */
export async function inspectPdfBytes(bytes: Uint8Array): Promise<PdfInspection> {
  const { PDFDocument } = await import('pdf-lib');

  let doc;
  try {
    doc = await PDFDocument.load(bytes.slice(), { ignoreEncryption: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('encrypt')) {
      throw new InterleavePdfError('ENCRYPTED_PDF', 'PDF is password-protected or encrypted.');
    }
    throw new InterleavePdfError('INVALID_PDF', 'Could not parse PDF file.');
  }

  const pageCount = doc.getPageCount();
  if (pageCount <= 0) {
    throw new InterleavePdfError('EMPTY_PDF', 'PDF contains zero pages.');
  }
  if (pageCount > MAX_INPUT_SLIDES) {
    throw new InterleavePdfError('TOO_MANY_SLIDES', `PDF exceeds ${MAX_INPUT_SLIDES} pages.`);
  }

  const pages = doc.getPages();
  const pageSizes: PageSizePt[] = pages.map((page) => {
    const size = page.getSize();
    return { width: round2(size.width), height: round2(size.height) };
  });

  const first = pageSizes[0];
  const hasMixedSizes = pageSizes.some(
    (s) => Math.abs(s.width - first.width) > 1.5 || Math.abs(s.height - first.height) > 1.5,
  );

  return {
    pageCount,
    pageSizes,
    firstPageWidthPt: first.width,
    firstPageHeightPt: first.height,
    hasMixedSizes,
  };
}

/**
 * Generates a crisp 4-slide 16:9 vector demonstration presentation (960 x 540 pt)
 * so users can immediately test both Interleave and 2-Up Handout exports offline.
 */
export async function createDemoDeckPdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  const doc = await PDFDocument.create();
  doc.setTitle('Product Strategy & Q4 Roadmap (Demo Deck)');
  doc.setCreator('RunLumi Slide Notes Interleaver');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const W = DEFAULT_SLIDE_WIDTH_PT;
  const H = DEFAULT_SLIDE_HEIGHT_PT;
  const navy = rgb(0.08, 0.14, 0.28);
  const blue = rgb(0.15, 0.39, 0.92);
  const sky = rgb(0.92, 0.95, 1.0);
  const slate = rgb(0.32, 0.38, 0.48);
  const light = rgb(0.88, 0.91, 0.95);
  const white = rgb(1, 1, 1);
  const teal = rgb(0.05, 0.58, 0.53);
  const amber = rgb(0.85, 0.47, 0.02);

  const drawFooter = (page: ReturnType<typeof doc.addPage>, num: number, darkBg = false) => {
    const color = darkBg ? rgb(0.7, 0.78, 0.92) : slate;
    page.drawText('Product Strategy & Q4 Roadmap  |  Sample Lecture Deck', {
      x: 56,
      y: 26,
      size: 10,
      font: fontRegular,
      color,
    });
    const badge = `${num} / 4`;
    const bw = fontBold.widthOfTextAtSize(badge, 10);
    page.drawText(badge, {
      x: W - 56 - bw,
      y: 26,
      size: 10,
      font: fontBold,
      color,
    });
  };

  // Slide 1: Cover Slide
  {
    const page = doc.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: navy });
    page.drawRectangle({ x: 0, y: H - 10, width: W, height: 10, color: blue });
    page.drawCircle({ x: W - 90, y: 120, size: 170, color: rgb(0.11, 0.2, 0.38) });
    page.drawCircle({ x: W - 30, y: 390, size: 95, color: rgb(0.13, 0.26, 0.5) });

    page.drawRectangle({ x: 56, y: 356, width: 120, height: 26, color: blue });
    page.drawText('DEMO DECK', { x: 74, y: 365, size: 11, font: fontBold, color: white });

    page.drawText('Product Strategy &', { x: 56, y: 280, size: 46, font: fontBold, color: white });
    page.drawText('Q4 Roadmap Review', { x: 56, y: 226, size: 46, font: fontBold, color: rgb(0.6, 0.78, 1) });

    page.drawText(
      'Quarterly metrics, platform architecture milestones, and team action items.',
      { x: 56, y: 176, size: 18, font: fontRegular, color: rgb(0.82, 0.87, 0.96) },
    );

    page.drawLine({
      start: { x: 56, y: 112 },
      end: { x: 340, y: 112 },
      thickness: 1.5,
      color: blue,
      lineCap: LineCapStyle.Round,
    });
    page.drawText('Presented by Product Team   |   Q4 Planning Session', {
      x: 56,
      y: 84,
      size: 13,
      font: fontRegular,
      color: rgb(0.75, 0.82, 0.94),
    });
    drawFooter(page, 1, true);
  }

  // Slide 2: Key Metrics & Growth Targets
  {
    const page = doc.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: white });
    page.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: blue });
    page.drawText('01  |  KEY METRICS', { x: 56, y: H - 48, size: 11, font: fontBold, color: blue });
    page.drawText('Growth Targets & Adoption Snapshot', {
      x: 56,
      y: H - 84,
      size: 30,
      font: fontBold,
      color: navy,
    });

    const cards = [
      { label: 'ACTIVE WORKSPACES', value: '14,820', delta: '+28% QoQ', accent: blue },
      { label: 'RETENTION (90-DAY)', value: '86.4%', delta: '+4.2 pts', accent: teal },
      { label: 'NPS SCORE', value: '62', delta: '+9 pts YoY', accent: amber },
    ];
    cards.forEach((card, i) => {
      const cx = 56 + i * 288;
      const cy = 310;
      page.drawRectangle({
        x: cx,
        y: cy,
        width: 268,
        height: 112,
        color: sky,
        borderColor: light,
        borderWidth: 1,
      });
      page.drawRectangle({ x: cx, y: cy + 106, width: 268, height: 6, color: card.accent });
      page.drawText(card.label, { x: cx + 20, y: cy + 82, size: 10, font: fontBold, color: slate });
      page.drawText(card.value, { x: cx + 20, y: cy + 40, size: 32, font: fontBold, color: navy });
      page.drawText(card.delta, { x: cx + 20, y: cy + 18, size: 12, font: fontBold, color: card.accent });
    });

    // Simple vector bar chart
    page.drawRectangle({
      x: 56,
      y: 74,
      width: 500,
      height: 206,
      color: rgb(0.98, 0.99, 1),
      borderColor: light,
      borderWidth: 1,
    });
    page.drawText('Monthly Exports (Thousands)', { x: 76, y: 252, size: 13, font: fontBold, color: navy });
    const bars = [
      { lbl: 'Jul', val: 42 },
      { lbl: 'Aug', val: 58 },
      { lbl: 'Sep', val: 74 },
      { lbl: 'Oct', val: 89 },
      { lbl: 'Nov', val: 112 },
      { lbl: 'Dec', val: 136 },
    ];
    bars.forEach((b, i) => {
      const bx = 92 + i * 74;
      const bh = (b.val / 150) * 124;
      page.drawRectangle({
        x: bx,
        y: 112,
        width: 44,
        height: bh,
        color: i === bars.length - 1 ? blue : rgb(0.55, 0.72, 0.97),
      });
      page.drawText(String(b.val), {
        x: bx + (b.val >= 100 ? 10 : 14),
        y: 118 + bh,
        size: 10,
        font: fontBold,
        color: navy,
      });
      page.drawText(b.lbl, { x: bx + 11, y: 92, size: 10, font: fontRegular, color: slate });
    });

    // Right column takeaways
    page.drawText('Key Takeaways', { x: 588, y: 256, size: 16, font: fontBold, color: navy });
    const bullets = [
      'Self-serve onboarding cut activation time by 41%.',
      'University teams drove 62% of Q3 organic referrals.',
      'Offline vector export ranked #1 feature request.',
      'Prioritize handout printing and batch packs in Q4.',
    ];
    bullets.forEach((text, i) => {
      const by = 222 - i * 38;
      page.drawCircle({ x: 595, y: by + 4, size: 3.5, color: blue });
      page.drawText(text, { x: 608, y: by, size: 12, font: fontRegular, color: slate });
    });

    drawFooter(page, 2);
  }

  // Slide 3: Delivery Timeline & Milestones
  {
    const page = doc.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: white });
    page.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: teal });
    page.drawText('02  |  ROADMAP', { x: 56, y: H - 48, size: 11, font: fontBold, color: teal });
    page.drawText('Three-Phase Delivery Timeline', {
      x: 56,
      y: H - 84,
      size: 30,
      font: fontBold,
      color: navy,
    });

    const cols = [
      {
        tag: 'PHASE 1  |  OCT',
        title: 'Core Engine',
        color: blue,
        points: ['Local PDF parser', 'Interleave planner', 'Match Slide / A4 / Letter', 'Zero-upload privacy'],
      },
      {
        tag: 'PHASE 2  |  NOV',
        title: 'Note Templates',
        color: teal,
        points: ['Lined & Dot Grid', 'Graph & Cornell notes', 'Checklist action rows', '4 print-safe ink themes'],
      },
      {
        tag: 'PHASE 3  |  DEC',
        title: '2-Up Handouts',
        color: amber,
        points: ['Vector embedPage()', 'Stacked & side-by-side', 'Custom slide ratio', 'Duplex paper tips'],
      },
    ];

    cols.forEach((col, i) => {
      const cx = 56 + i * 292;
      const cy = 110;
      page.drawRectangle({
        x: cx,
        y: cy,
        width: 262,
        height: 298,
        color: rgb(0.985, 0.99, 0.995),
        borderColor: light,
        borderWidth: 1.2,
      });
      page.drawRectangle({ x: cx, y: cy + 258, width: 262, height: 40, color: col.color });
      page.drawText(col.tag, { x: cx + 18, y: cy + 274, size: 11, font: fontBold, color: white });
      page.drawText(col.title, { x: cx + 18, y: cy + 220, size: 22, font: fontBold, color: navy });

      col.points.forEach((pt, j) => {
        const py = cy + 178 - j * 36;
        page.drawRectangle({ x: cx + 18, y: py + 1, width: 9, height: 9, borderColor: col.color, borderWidth: 1.2 });
        page.drawText(pt, { x: cx + 36, y: py + 1, size: 13, font: fontRegular, color: slate });
      });

      if (i < 2) {
        page.drawLine({
          start: { x: cx + 266, y: cy + 150 },
          end: { x: cx + 288, y: cy + 150 },
          thickness: 2,
          color: light,
          lineCap: LineCapStyle.Round,
        });
      }
    });

    drawFooter(page, 3);
  }

  // Slide 4: Discussion & Action Items
  {
    const page = doc.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: white });
    page.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: amber });
    page.drawText('03  |  WRAP-UP', { x: 56, y: H - 48, size: 11, font: fontBold, color: amber });
    page.drawText('Open Questions & Next Steps', {
      x: 56,
      y: H - 84,
      size: 30,
      font: fontBold,
      color: navy,
    });

    // Left panel: questions
    page.drawRectangle({
      x: 56,
      y: 110,
      width: 406,
      height: 298,
      color: sky,
      borderColor: light,
      borderWidth: 1,
    });
    page.drawText('Discussion Prompts', { x: 82, y: 368, size: 18, font: fontBold, color: navy });
    const prompts = [
      '1. Which lecture formats need 2-up handouts most?',
      '2. Should title and appendix slides be skipped by default?',
      '3. Ideal default line spacing: 6 mm or 7 mm?',
      '4. Do print shops prefer A4 or US Letter margins?',
    ];
    prompts.forEach((p, i) => {
      page.drawText(p, { x: 82, y: 318 - i * 48, size: 13.5, font: fontRegular, color: navy });
    });

    // Right panel: action checkboxes
    page.drawRectangle({
      x: 492,
      y: 110,
      width: 412,
      height: 298,
      color: white,
      borderColor: light,
      borderWidth: 1.2,
    });
    page.drawText('Owner Action Items', { x: 518, y: 368, size: 18, font: fontBold, color: navy });
    const actions = [
      'Finalize vector note templates (Design)',
      'Validate duplex sheet savings formula (Eng)',
      'Run printer test on A4 & Letter stock (QA)',
      'Share Q4 launch checklist with team (PM)',
    ];
    actions.forEach((a, i) => {
      const ay = 318 - i * 48;
      page.drawRectangle({
        x: 518,
        y: ay - 2,
        width: 14,
        height: 14,
        borderColor: amber,
        borderWidth: 1.5,
      });
      page.drawText(a, { x: 542, y: ay + 1, size: 13.5, font: fontRegular, color: slate });
    });

    drawFooter(page, 4);
  }

  return doc.save();
}

/**
 * Interleaves vector note pages between PDF slides OR builds a 2-Up Handout PDF
 * embedding each original vector slide thumbnail beside/above a crisp notes area.
 */
export async function interleavePdf(
  sourceBytes: Uint8Array,
  sourceName: string,
  config: InterleaveConfig,
  labels: PdfLabels,
): Promise<GeneratedInterleavedPdf> {
  const { PDFDocument, StandardFonts, LineCapStyle, rgb } = await import('pdf-lib');

  let sourceDoc;
  try {
    sourceDoc = await PDFDocument.load(sourceBytes.slice(), { ignoreEncryption: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('encrypt')) {
      throw new InterleavePdfError('ENCRYPTED_PDF', 'PDF is password-protected or encrypted.');
    }
    throw new InterleavePdfError('INVALID_PDF', 'Could not parse PDF file.');
  }

  const pageCount = sourceDoc.getPageCount();
  if (pageCount <= 0) {
    throw new InterleavePdfError('EMPTY_PDF', 'PDF contains zero pages.');
  }
  if (pageCount > MAX_INPUT_SLIDES) {
    throw new InterleavePdfError('TOO_MANY_SLIDES', `PDF exceeds ${MAX_INPUT_SLIDES} pages.`);
  }

  const sourcePages = sourceDoc.getPages();
  const perPageSizes: PageSizePt[] = sourcePages.map((p) => {
    const s = p.getSize();
    return { width: round2(s.width), height: round2(s.height) };
  });

  const plan = computeInterleavePlan(pageCount, config, perPageSizes);
  if (plan.finalPages > MAX_OUTPUT_PAGES) {
    throw new InterleavePdfError(
      'TOO_MANY_OUTPUT_PAGES',
      `Output exceeds ${MAX_OUTPUT_PAGES} pages.`,
    );
  }

  const outDoc = await PDFDocument.create();
  outDoc.setCreator('RunLumi Slide Notes Interleaver');

  const fontRegular = await outDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await outDoc.embedFont(StandardFonts.HelveticaBold);

  const theme = INK_THEMES[config.inkTheme];
  const primaryColor = rgb(theme.primaryRgb.r, theme.primaryRgb.g, theme.primaryRgb.b);
  const subtleColor = rgb(theme.subtleRgb.r, theme.subtleRgb.g, theme.subtleRgb.b);
  const ruleColor = rgb(theme.ruleRgb.r, theme.ruleRgb.g, theme.ruleRgb.b);
  const tintColor = rgb(theme.tintRgb.r, theme.tintRgb.g, theme.tintRgb.b);
  const textColor = rgb(theme.textRgb.r, theme.textRgb.g, theme.textRgb.b);

  const drawRuling = (
    page: ReturnType<typeof outDoc.addPage>,
    py: (yTop: number) => number,
    style: Exclude<InterleaveConfig['noteStyle'], 'cornell'>,
    ruling: RulingMarks,
    box: Rect,
  ) => {
    if (style === 'lined') {
      for (const y of ruling.horizontalYs) {
        page.drawLine({
          start: { x: box.x, y: py(y) },
          end: { x: box.x + box.width, y: py(y) },
          thickness: 0.45,
          color: ruleColor,
          lineCap: LineCapStyle.Projecting,
        });
      }
      return;
    }

    if (style === 'grid') {
      for (const y of ruling.horizontalYs) {
        page.drawLine({
          start: { x: box.x, y: py(y) },
          end: { x: box.x + box.width, y: py(y) },
          thickness: 0.38,
          color: ruleColor,
          lineCap: LineCapStyle.Projecting,
        });
      }
      for (const x of ruling.verticalXs) {
        page.drawLine({
          start: { x, y: py(box.y) },
          end: { x, y: py(box.y + box.height) },
          thickness: 0.38,
          color: ruleColor,
          lineCap: LineCapStyle.Projecting,
        });
      }
      return;
    }

    if (style === 'dot') {
      for (const y of ruling.dotYs) {
        const pdfY = py(y);
        for (const x of ruling.dotXs) {
          page.drawCircle({
            x,
            y: pdfY,
            size: 0.65,
            color: ruleColor,
          });
        }
      }
      return;
    }

    if (style === 'checklist') {
      for (const cb of ruling.checkboxes) {
        page.drawRectangle({
          x: cb.x,
          y: py(cb.y + cb.size),
          width: cb.size,
          height: cb.size,
          borderColor: primaryColor,
          borderWidth: 0.7,
        });
        page.drawLine({
          start: { x: cb.lineStartX, y: py(cb.lineY) },
          end: { x: cb.lineEndX, y: py(cb.lineY) },
          thickness: 0.45,
          color: ruleColor,
          lineCap: LineCapStyle.Projecting,
        });
      }
    }
  };

  const drawNoteArea = (
    page: ReturnType<typeof outDoc.addPage>,
    py: (yTop: number) => number,
    noteArea: NoteAreaGeometry,
  ) => {
    if (noteArea.style === 'blank') {
      page.drawRectangle({
        x: noteArea.outerBox.x,
        y: py(noteArea.outerBox.y + noteArea.outerBox.height),
        width: noteArea.outerBox.width,
        height: noteArea.outerBox.height,
        borderColor: ruleColor,
        borderWidth: 0.6,
        borderDashArray: [3, 3],
      });
      return;
    }

    if (noteArea.style === 'cornell' && noteArea.cornell) {
      const c = noteArea.cornell;
      const drawLabelBar = (bar: Rect, text: string) => {
        page.drawRectangle({
          x: bar.x,
          y: py(bar.y + bar.height),
          width: bar.width,
          height: bar.height,
          color: tintColor,
        });
        page.drawLine({
          start: { x: bar.x, y: py(bar.y + bar.height) },
          end: { x: bar.x + bar.width, y: py(bar.y + bar.height) },
          thickness: 0.5,
          color: primaryColor,
          lineCap: LineCapStyle.Projecting,
        });
        const clean = sanitizeWinAnsi(text).toUpperCase();
        if (clean) {
          page.drawText(clean, {
            x: bar.x + 6,
            y: py(bar.y + bar.height - 4.2),
            size: 6.8,
            font: fontBold,
            color: subtleColor,
          });
        }
      };

      drawLabelBar(c.cueLabelBar, labels.cueLabel);
      drawLabelBar(c.notesLabelBar, labels.notesLabel);
      drawLabelBar(c.summaryLabelBar, labels.summaryLabel);

      drawRuling(page, py, 'lined', c.cueRuling, c.cueInner);
      drawRuling(page, py, 'lined', c.notesRuling, c.notesInner);
      drawRuling(page, py, 'lined', c.summaryRuling, c.summaryInner);

      page.drawRectangle({
        x: c.body.x,
        y: py(c.body.y + c.body.height),
        width: c.body.width,
        height: c.body.height,
        borderColor: primaryColor,
        borderWidth: 0.85,
      });
      page.drawLine({
        start: { x: c.notesBox.x, y: py(c.body.y) },
        end: { x: c.notesBox.x, y: py(c.summaryBox.y) },
        thickness: 0.8,
        color: primaryColor,
        lineCap: LineCapStyle.Projecting,
      });
      page.drawLine({
        start: { x: c.body.x, y: py(c.summaryBox.y) },
        end: { x: c.body.x + c.body.width, y: py(c.summaryBox.y) },
        thickness: 0.8,
        color: primaryColor,
        lineCap: LineCapStyle.Projecting,
      });
      return;
    }

    const nonCornellStyle = noteArea.style === 'cornell' ? 'lined' : noteArea.style;
    drawRuling(page, py, nonCornellStyle, noteArea.ruling, noteArea.outerBox);
  };

  const drawHeader = (
    page: ReturnType<typeof outDoc.addPage>,
    py: (yTop: number) => number,
    headerBox: Rect | null,
    dateLineXStart: number,
    dateLineXEnd: number,
    headingText: string,
  ) => {
    if (!headerBox) return;
    const cleanHeading = sanitizeWinAnsi(headingText);
    const cleanDate = sanitizeWinAnsi(labels.dateLabel);
    page.drawText(cleanHeading, {
      x: headerBox.x,
      y: py(headerBox.y + 18),
      size: 11,
      font: fontBold,
      color: textColor,
    });
    page.drawLine({
      start: { x: headerBox.x, y: py(headerBox.y + headerBox.height) },
      end: { x: headerBox.x + headerBox.width, y: py(headerBox.y + headerBox.height) },
      thickness: 0.75,
      color: primaryColor,
      lineCap: LineCapStyle.Projecting,
    });
    if (cleanDate && dateLineXEnd > dateLineXStart + 30) {
      page.drawText(cleanDate, {
        x: dateLineXStart,
        y: py(headerBox.y + 18),
        size: 8.5,
        font: fontRegular,
        color: subtleColor,
      });
      const dateTextW = fontRegular.widthOfTextAtSize(cleanDate, 8.5);
      page.drawLine({
        start: { x: dateLineXStart + dateTextW + 6, y: py(headerBox.y + 20) },
        end: { x: dateLineXEnd, y: py(headerBox.y + 20) },
        thickness: 0.45,
        color: ruleColor,
        lineCap: LineCapStyle.Projecting,
      });
    }
  };

  const drawFooter = (
    page: ReturnType<typeof outDoc.addPage>,
    py: (yTop: number) => number,
    pageWidth: number,
    footerY: number | null,
    outputPageNumber: number,
    totalOutputPages: number,
  ) => {
    if (footerY === null) return;
    const footerText = sanitizeWinAnsi(
      labels.pageFooter
        .replace('{page}', String(outputPageNumber))
        .replace('{total}', String(totalOutputPages)),
    );
    const fw = fontRegular.widthOfTextAtSize(footerText, 8);
    page.drawText(footerText, {
      x: pageWidth / 2 - fw / 2,
      y: py(footerY),
      size: 8,
      font: fontRegular,
      color: subtleColor,
    });
  };

  for (const item of plan.items) {
    if (item.kind === 'slide' && item.slideNumber) {
      const zeroIdx = item.slideNumber - 1;
      const srcSize = perPageSizes[zeroIdx];
      const matchesTarget =
        Math.abs(srcSize.width - item.widthPt) <= 1.5 &&
        Math.abs(srcSize.height - item.heightPt) <= 1.5;

      if (matchesTarget && config.pageSizeMode === 'match') {
        // Lossless vector page copy preserves annotations, fonts, and original dimensions
        const [copied] = await outDoc.copyPages(sourceDoc, [zeroIdx]);
        outDoc.addPage(copied);
      } else {
        const page = outDoc.addPage([item.widthPt, item.heightPt]);
        const embedded = await outDoc.embedPage(sourcePages[zeroIdx]);
        const fitted = fitRectContain(
          srcSize.width,
          srcSize.height,
          { x: 0, y: 0, width: item.widthPt, height: item.heightPt },
          16,
        );
        page.drawPage(embedded, {
          x: fitted.x,
          y: item.heightPt - fitted.y - fitted.height,
          width: fitted.width,
          height: fitted.height,
        });
      }
      continue;
    }

    if (item.kind === 'note') {
      const page = outDoc.addPage([item.widthPt, item.heightPt]);
      const py = (yTop: number) => item.heightPt - yTop;
      const layout = buildNotePageLayout(item.widthPt, item.heightPt, config);

      const startNum = item.relatedSlideStart ?? 1;
      const endNum = item.relatedSlideEnd ?? startNum;
      let heading =
        startNum === endNum
          ? labels.slideNotesHeading.replace('{slide}', String(startNum))
          : labels.slidesRangeHeading
              .replace('{start}', String(startNum))
              .replace('{end}', String(endNum));

      if ((item.noteCopiesTotal ?? 1) > 1 && item.noteCopyIndex) {
        heading += ` ${labels.copySuffix
          .replace('{copy}', String(item.noteCopyIndex))
          .replace('{copies}', String(item.noteCopiesTotal))}`;
      }

      drawHeader(page, py, layout.headerBox, layout.dateLineXStart, layout.dateLineXEnd, heading);
      drawNoteArea(page, py, layout.noteArea);
      drawFooter(
        page,
        py,
        layout.pageWidth,
        layout.footerY,
        item.outputPageNumber,
        plan.finalPages,
      );
      continue;
    }

    if (item.kind === 'handout' && item.slideNumber) {
      const zeroIdx = item.slideNumber - 1;
      const srcSize = perPageSizes[zeroIdx];
      const page = outDoc.addPage([item.widthPt, item.heightPt]);
      const py = (yTop: number) => item.heightPt - yTop;
      const layout = buildHandoutPageLayout(
        item.widthPt,
        item.heightPt,
        srcSize.width,
        srcSize.height,
        config,
      );

      const heading = labels.slideNotesHeading.replace('{slide}', String(item.slideNumber));
      drawHeader(page, py, layout.headerBox, layout.dateLineXStart, layout.dateLineXEnd, heading);

      // Subtle slot background & embedded vector slide thumbnail
      page.drawRectangle({
        x: layout.slideSlot.x,
        y: py(layout.slideSlot.y + layout.slideSlot.height),
        width: layout.slideSlot.width,
        height: layout.slideSlot.height,
        color: tintColor,
        borderColor: ruleColor,
        borderWidth: 0.6,
      });

      const embedded = await outDoc.embedPage(sourcePages[zeroIdx]);
      page.drawPage(embedded, {
        x: layout.embeddedSlideRect.x,
        y: py(layout.embeddedSlideRect.y + layout.embeddedSlideRect.height),
        width: layout.embeddedSlideRect.width,
        height: layout.embeddedSlideRect.height,
      });

      // Crisp border directly around the embedded slide thumbnail
      page.drawRectangle({
        x: layout.embeddedSlideRect.x,
        y: py(layout.embeddedSlideRect.y + layout.embeddedSlideRect.height),
        width: layout.embeddedSlideRect.width,
        height: layout.embeddedSlideRect.height,
        borderColor: primaryColor,
        borderWidth: 0.85,
      });

      drawNoteArea(page, py, layout.noteArea);
      drawFooter(
        page,
        py,
        layout.pageWidth,
        layout.footerY,
        item.outputPageNumber,
        plan.finalPages,
      );
    }
  }

  const bytes = await outDoc.save();
  const filename = buildOutputFilename(sourceName, config.workflow, config.noteStyle);
  return { bytes, plan, filename };
}
