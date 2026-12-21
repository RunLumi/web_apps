import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  BOUNDS,
  buildSheetSlots,
  buildSheetSvg,
  computeSheetLayout,
  DEFAULT_OPTIONS,
  DEFAULT_STARTER_TEXTS,
  escapeXml,
  fitCardText,
  getFlipAxis,
  getPaperDimensionsMm,
  getSheetCount,
  mapBackCell,
  mmToPx,
  normalizeOptions,
  parseBulkCards,
  parseCsvLine,
  serializeCardsCsv,
  serializeCardsTxt,
  type SheetLabels,
  type SheetOptions,
} from '../src/apps/printable-flashcard-sheet-maker/flashcardSheet.ts';

const SAMPLE_LABELS: SheetLabels = {
  deckTitle: 'Web Dev HTTP Codes',
  frontLabel: 'Front Sheet',
  backLabel: 'Back Sheet',
  frontShort: 'FRONT',
  backShort: 'BACK',
  pageLabel: 'Sheet',
  flipHint: 'Flip long edge · Cols mirrored',
  sheetAriaFront: 'Printable flashcard front sheet preview',
  sheetAriaBack: 'Printable flashcard back sheet preview with duplex mirroring',
};

describe('printable-flashcard-sheet-maker pure logic', () => {
  it('parses all three starter decks cleanly with exact expected card counts', () => {
    const spanish = parseBulkCards(DEFAULT_STARTER_TEXTS.spanish);
    const http = parseBulkCards(DEFAULT_STARTER_TEXTS.http);
    const periodic = parseBulkCards(DEFAULT_STARTER_TEXTS.periodic);

    assert.equal(spanish.cards.length, 10);
    assert.equal(spanish.warnings.length, 0);
    assert.equal(spanish.detectedFormat, 'pipe');

    assert.equal(http.cards.length, 8);
    assert.equal(http.warnings.length, 0);
    assert.equal(http.detectedFormat, 'pipe');

    assert.equal(periodic.cards.length, 9);
    assert.equal(periodic.warnings.length, 0);
    assert.equal(periodic.detectedFormat, 'pipe');
  });

  it('matches the worked example geometry and 300 DPI pixel output exactly', () => {
    const httpCards = parseBulkCards(DEFAULT_STARTER_TEXTS.http).cards;
    const opts: SheetOptions = {
      ...DEFAULT_OPTIONS,
      paperSize: 'letter',
      orientation: 'portrait',
      grid: '2x4',
      flipEdge: 'long',
      marginMm: 10,
      gapMm: 2,
      showHeader: true,
    };

    const layout = computeSheetLayout(opts);
    assert.equal(layout.widthMm, 215.9);
    assert.equal(layout.heightMm, 279.4);
    assert.equal(layout.cardWidthMm, 96.95);
    assert.equal(layout.cardHeightMm, 59.73);
    assert.equal(getSheetCount(httpCards.length, opts.grid), 1);

    assert.equal(mmToPx(layout.widthMm, 300), 2550);
    assert.equal(mmToPx(layout.heightMm, 300), 3300);
    assert.equal(mmToPx(210, 300), 2480);
    assert.equal(mmToPx(297, 300), 3508);

    const frontSlots = buildSheetSlots(httpCards, 0, opts, 'front');
    const backSlots = buildSheetSlots(httpCards, 0, opts, 'back');

    const front1 = frontSlots.find((s) => s.globalIndex === 1);
    const back1 = backSlots.find((s) => s.globalIndex === 1);
    assert.ok(front1 && back1);
    assert.equal(front1.row, 0);
    assert.equal(front1.col, 0);
    assert.equal(back1.row, 0);
    assert.equal(back1.col, 1);
    assert.equal(front1.card?.front, '200 OK');
    assert.equal(back1.card?.back, 'Request succeeded normally');
  });

  it('computes exact duplex mirror axes for every orientation and flip edge', () => {
    assert.equal(getFlipAxis('portrait', 'long'), 'columns');
    assert.equal(getFlipAxis('portrait', 'short'), 'rows');
    assert.equal(getFlipAxis('landscape', 'long'), 'rows');
    assert.equal(getFlipAxis('landscape', 'short'), 'columns');

    // 3x3 portrait long-edge: columns mirror (0->2, 1->1, 2->0)
    assert.deepEqual(mapBackCell(0, 0, 3, 3, 'portrait', 'long'), { row: 0, col: 2 });
    assert.deepEqual(mapBackCell(1, 1, 3, 3, 'portrait', 'long'), { row: 1, col: 1 });
    assert.deepEqual(mapBackCell(2, 2, 3, 3, 'portrait', 'long'), { row: 2, col: 0 });

    // 2x4 portrait short-edge: rows mirror (0->3, 3->0)
    assert.deepEqual(mapBackCell(0, 0, 4, 2, 'portrait', 'short'), { row: 3, col: 0 });
    assert.deepEqual(mapBackCell(3, 1, 4, 2, 'portrait', 'short'), { row: 0, col: 1 });

    // 2x4 landscape long-edge: rows mirror
    assert.deepEqual(mapBackCell(0, 1, 4, 2, 'landscape', 'long'), { row: 3, col: 1 });
    // 2x4 landscape short-edge: columns mirror
    assert.deepEqual(mapBackCell(0, 0, 4, 2, 'landscape', 'short'), { row: 0, col: 1 });
  });

  it('paginates multi-sheet decks and keeps mirrored empty slots consistent', () => {
    const spanish = parseBulkCards(DEFAULT_STARTER_TEXTS.spanish).cards; // 10 cards
    assert.equal(getSheetCount(spanish.length, '2x4'), 2);

    const frontPage2 = buildSheetSlots(spanish, 1, DEFAULT_OPTIONS, 'front');
    const backPage2 = buildSheetSlots(spanish, 1, DEFAULT_OPTIONS, 'back');
    assert.equal(frontPage2.length, 8);
    assert.equal(backPage2.length, 8);

    const filledFront = frontPage2.filter((s) => s.card !== null);
    const filledBack = backPage2.filter((s) => s.card !== null);
    assert.equal(filledFront.length, 2);
    assert.equal(filledBack.length, 2);

    // Card #9 is row 0 col 0 on front -> row 0 col 1 on back
    const f9 = filledFront.find((s) => s.globalIndex === 9);
    const b9 = filledBack.find((s) => s.globalIndex === 9);
    assert.ok(f9 && b9);
    assert.equal(f9.row, 0);
    assert.equal(f9.col, 0);
    assert.equal(b9.row, 0);
    assert.equal(b9.col, 1);

    // Card #10 is row 0 col 1 on front -> row 0 col 0 on back
    const f10 = filledFront.find((s) => s.globalIndex === 10);
    const b10 = filledBack.find((s) => s.globalIndex === 10);
    assert.ok(f10 && b10);
    assert.equal(f10.row, 0);
    assert.equal(f10.col, 1);
    assert.equal(b10.row, 0);
    assert.equal(b10.col, 0);
  });

  it('parses pipe, tab, CSV with quoted commas/escapes, and mixed inputs', () => {
    assert.deepEqual(parseCsvLine('"Hello, ""world""","A, B"'), ['Hello, "world"', 'A, B']);

    const tabParsed = parseBulkCards('Alpha\tFirst letter\nBeta\tSecond letter');
    assert.equal(tabParsed.detectedFormat, 'tab');
    assert.equal(tabParsed.cards.length, 2);
    assert.equal(tabParsed.cards[0].front, 'Alpha');
    assert.equal(tabParsed.cards[1].back, 'Second letter');

    const csvParsed = parseBulkCards('"San Francisco, CA","Golden Gate Bridge"\n"Tokyo, JP",Shibuya');
    assert.equal(csvParsed.detectedFormat, 'csv');
    assert.equal(csvParsed.cards.length, 2);
    assert.equal(csvParsed.cards[0].front, 'San Francisco, CA');
    assert.equal(csvParsed.cards[0].back, 'Golden Gate Bridge');

    const mixedParsed = parseBulkCards('One | 1\nTwo\t2');
    assert.equal(mixedParsed.detectedFormat, 'mixed');
    assert.equal(mixedParsed.cards.length, 2);

    const emptyParsed = parseBulkCards('   \n\n  ');
    assert.equal(emptyParsed.detectedFormat, 'empty');
    assert.equal(emptyParsed.cards.length, 0);
  });

  it('reports clear warnings for invalid lines and enforces deck/text bounds', () => {
    const messy = [
      'No delimiter here',
      '| Missing front',
      'Missing back |',
      'Good Card | Good Answer',
      `${'A'.repeat(300)} | Long front test`,
    ].join('\n');

    const res = parseBulkCards(messy);
    assert.equal(res.cards.length, 2);
    assert.equal(res.cards[1].front.length, BOUNDS.maxTextLength);
    const reasons = res.warnings.map((w) => w.reason);
    assert.ok(reasons.includes('missingDelimiter'));
    assert.ok(reasons.includes('emptyFront'));
    assert.ok(reasons.includes('emptyBack'));
    assert.ok(reasons.includes('truncatedText'));

    const hugeLines = Array.from({ length: 140 }, (_, i) => `Term ${i + 1} | Def ${i + 1}`).join('\n');
    const capped = parseBulkCards(hugeLines);
    assert.equal(capped.cards.length, BOUNDS.maxCards);
    assert.ok(capped.warnings.some((w) => w.reason === 'truncatedDeck'));
  });

  it('round-trips cards through TXT and RFC-4180 CSV serializers', () => {
    const cards = [
      { id: 'c1', front: 'Hello, world', back: 'Say "hi"' },
      { id: 'c2', front: '200 OK', back: 'Success' },
    ];
    const txt = serializeCardsTxt(cards);
    assert.equal(txt, 'Hello, world | Say "hi"\n200 OK | Success');
    assert.equal(parseBulkCards(txt).cards.length, 2);

    const csv = serializeCardsCsv(cards, 'Term', 'Definition');
    const lines = csv.split('\n');
    assert.equal(lines[0], 'Term,Definition');
    assert.equal(lines[1], '"Hello, world","Say ""hi"""');
    assert.equal(lines[2], '200 OK,Success');
  });

  it('clamps geometry options and toggles cut guides and fold marks accurately', () => {
    const norm = normalizeOptions({
      ...DEFAULT_OPTIONS,
      marginMm: 999,
      gapMm: -5,
      cornerRadiusMm: 42,
      fontScale: 5,
    });
    assert.equal(norm.marginMm, BOUNDS.maxMarginMm);
    assert.equal(norm.gapMm, BOUNDS.minGapMm);
    assert.equal(norm.cornerRadiusMm, BOUNDS.maxCornerRadiusMm);
    assert.equal(norm.fontScale, BOUNDS.maxFontScale);

    const a4Land = getPaperDimensionsMm('a4', 'landscape');
    assert.deepEqual(a4Land, { widthMm: 297, heightMm: 210 });

    const withGuides = computeSheetLayout({ ...DEFAULT_OPTIONS, grid: '2x4', cutGuides: true, foldMarks: true });
    assert.equal(withGuides.cutLines.length, (2 + 1) + (4 + 1)); // 3 vertical + 5 horizontal
    assert.equal(withGuides.foldMarks.length, 8 * 4); // 4 corner ticks per card

    const noGuides = computeSheetLayout({ ...DEFAULT_OPTIONS, grid: '2x4', cutGuides: false, foldMarks: false });
    assert.equal(noGuides.cutLines.length, 0);
    assert.equal(noGuides.foldMarks.length, 0);
  });

  it('wraps long card text cleanly without exceeding box bounds', () => {
    const short = fitCardText('Hola', 80, 35, 'front', 1);
    assert.equal(short.lines.length, 1);
    assert.ok(short.fontSizeMm >= 5);

    const longDef = fitCardText(
      'This is a deliberately detailed flashcard answer that explains duplex printing alignment across multiple wrapped lines.',
      55,
      26,
      'back',
      1,
    );
    assert.ok(longDef.lines.length >= 2);
    assert.ok(longDef.lines.length * longDef.lineHeightMm <= 26 + 0.5);

    const longToken = fitCardText('supercalifragilisticexpialidocious', 30, 20, 'front', 1);
    assert.ok(longToken.lines.length >= 2);
  });

  it('builds valid XML-escaped vector SVG without forbidden tags or attributes', () => {
    const xssCards = [{ id: '1', front: 'A < B & "C"', back: "O'Reilly > MDN" }];
    const svgFront = buildSheetSvg(xssCards, 0, DEFAULT_OPTIONS, 'front', SAMPLE_LABELS);
    const svgBack = buildSheetSvg(xssCards, 0, DEFAULT_OPTIONS, 'back', SAMPLE_LABELS);

    assert.ok(svgFront.startsWith('<svg '));
    assert.ok(svgFront.includes('role="img"'));
    assert.ok(svgFront.includes('aria-label='));
    assert.ok(svgFront.includes(escapeXml('A < B & "C"')));
    assert.ok(svgBack.includes(escapeXml("O'Reilly > MDN")));
    assert.ok(svgFront.includes('#1 / 1'));
    assert.ok(svgBack.includes('#1 / 1'));

    assert.equal(svgFront.includes('<title'), false);
    assert.equal(svgFront.includes('<image '), false);
    assert.equal(svgFront.includes('dir="'), false);
    assert.equal(svgFront.includes('fontVariantNumeric='), false);
    assert.ok(svgFront.includes('style="background:#ffffff;'));
  });

  it('keeps EN and VI locale JSON ui keys in exact 1:1 parity without empty strings or TODOs', () => {
    const en = JSON.parse(
      readFileSync(
        new URL('../src/apps/printable-flashcard-sheet-maker/locales/en.json', import.meta.url),
        'utf8',
      ),
    );
    const vi = JSON.parse(
      readFileSync(
        new URL('../src/apps/printable-flashcard-sheet-maker/locales/vi.json', import.meta.url),
        'utf8',
      ),
    );

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);

    for (const key of enKeys) {
      assert.ok(String(en.ui[key]).trim().length > 0, `Empty en.ui.${key}`);
      assert.ok(String(vi.ui[key]).trim().length > 0, `Empty vi.ui.${key}`);
      assert.equal(/TODO/i.test(en.ui[key]), false, `TODO in en.ui.${key}`);
      assert.equal(/TODO/i.test(vi.ui[key]), false, `TODO in vi.ui.${key}`);
    }
    assert.notEqual(en.title, vi.title);
    assert.notEqual(en.description, vi.description);
    assert.equal(en.steps.length, 3);
    assert.equal(vi.steps.length, 3);
    assert.ok(en.faqs.length >= 2);
    assert.ok(vi.faqs.length >= 2);
  });
});
