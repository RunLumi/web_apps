import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assignUniqueReceiptFilenames,
  buildExpenseCsv,
  buildExpenseJson,
  buildReceiptFilename,
  buildStoredZip,
  computeCrc32,
  computeInkRatio,
  detectReceiptRegions,
  escapeCsvCell,
  isBlankPage,
  isValidIsoDate,
  parseExpenseAmount,
  parsePageRangeGroups,
  sanitizeSlug,
  sanitizeZipName,
  summarizeExpenses,
  type ReceiptMeta,
  type RgbaBuffer,
} from '../src/apps/pdf-receipt-splitter/receiptSplit.ts';

function createWhiteBuffer(width: number, height: number): RgbaBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(255);
  return { width, height, data };
}

function drawRect(
  buf: RgbaBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r: number,
  g: number,
  b: number,
): void {
  const sx = Math.max(0, Math.floor(x0));
  const sy = Math.max(0, Math.floor(y0));
  const ex = Math.min(buf.width, Math.ceil(x1));
  const ey = Math.min(buf.height, Math.ceil(y1));
  for (let y = sy; y < ey; y += 1) {
    for (let x = sx; x < ex; x += 1) {
      const idx = (y * buf.width + x) * 4;
      buf.data[idx] = r;
      buf.data[idx + 1] = g;
      buf.data[idx + 2] = b;
      buf.data[idx + 3] = 255;
    }
  }
}

function drawSyntheticReceipt(
  buf: RgbaBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  // Subtle receipt header bar
  drawRect(buf, x, y, x + w, y + Math.round(h * 0.14), 35, 70, 130);
  // Simulated text lines spaced inside receipt
  const lineStartY = y + Math.round(h * 0.2);
  const lineEndY = y + h - Math.round(h * 0.12);
  const step = Math.max(8, Math.round(h * 0.08));
  for (let ly = lineStartY; ly < lineEndY; ly += step) {
    drawRect(buf, x + 6, ly, x + w - 8, ly + 3, 40, 45, 55);
  }
  // Bottom barcode strip
  drawRect(buf, x + 10, y + h - Math.round(h * 0.08), x + w - 10, y + h - 4, 25, 25, 30);
}

test('detectReceiptRegions finds 2 side-by-side flatbed receipts in reading order', () => {
  const buf = createWhiteBuffer(600, 800);
  // Left receipt
  drawSyntheticReceipt(buf, 40, 160, 210, 440);
  // Right receipt (wide white gap between x=250 and x=350)
  drawSyntheticReceipt(buf, 350, 165, 210, 440);

  const regions = detectReceiptRegions(buf, { whiteThreshold: 236, paddingPct: 1.5 });
  assert.equal(regions.length, 2, `Expected 2 receipts, got ${regions.length}`);

  const [left, right] = regions;
  assert.ok(left.box.x < right.box.x, 'Left receipt must appear before right receipt');
  assert.ok(left.box.x + left.box.w < right.box.x + 0.05, 'Boxes should be cleanly separated');
  assert.ok(left.box.x >= 0.03 && left.box.x <= 0.11);
  assert.ok(right.box.x >= 0.54 && right.box.x <= 0.62);
  assert.ok(left.inkRatio > 0.05);
  assert.ok(right.inkRatio > 0.05);
});

test('detectReceiptRegions finds 3 receipts in reading order (2 top, 1 bottom)', () => {
  const buf = createWhiteBuffer(600, 800);
  drawSyntheticReceipt(buf, 35, 50, 220, 280);
  drawSyntheticReceipt(buf, 345, 55, 220, 280);
  drawSyntheticReceipt(buf, 110, 470, 380, 260);

  const regions = detectReceiptRegions(buf, { whiteThreshold: 236, paddingPct: 1 });
  assert.equal(regions.length, 3, `Expected 3 receipts, got ${regions.length}`);
  assert.ok(regions[0].box.y < 0.2);
  assert.ok(regions[1].box.y < 0.2);
  assert.ok(regions[0].box.x < regions[1].box.x);
  assert.ok(regions[2].box.y > 0.5);
});

test('computeInkRatio and isBlankPage detect near-blank separator pages accurately', () => {
  const blank = createWhiteBuffer(400, 500);
  // Tiny dust speck
  drawRect(blank, 10, 10, 18, 12, 200, 200, 200);
  const ratio = computeInkRatio(blank, 236);
  assert.ok(ratio < 0.001);
  assert.equal(isBlankPage(ratio), true);
  assert.deepEqual(detectReceiptRegions(blank, { whiteThreshold: 236 }), []);

  const printed = createWhiteBuffer(400, 500);
  drawSyntheticReceipt(printed, 60, 60, 260, 360);
  const printedRatio = computeInkRatio(printed, 236);
  assert.equal(isBlankPage(printedRatio), false);
});

test('parsePageRangeGroups handles default, ranges, keywords, and error cases', () => {
  const def = parsePageRangeGroups('', 4);
  assert.equal(def.ok, true);
  if (def.ok) {
    assert.deepEqual(
      def.groups.map((g) => g.pages),
      [[1], [2], [3], [4]],
    );
  }

  const grouped = parsePageRangeGroups('1-2, 3, 4-end', 5);
  assert.equal(grouped.ok, true);
  if (grouped.ok) {
    assert.deepEqual(
      grouped.groups.map((g) => g.pages),
      [[1, 2], [3], [4, 5]],
    );
    assert.deepEqual(
      grouped.groups.map((g) => g.rangeLabel),
      ['1-2', '3', '4-5'],
    );
  }

  const oob = parsePageRangeGroups('1, 9', 4);
  assert.equal(oob.ok, false);
  if (!oob.ok) assert.equal(oob.error.code, 'outOfRange');

  const reversed = parsePageRangeGroups('4-2', 5);
  assert.equal(reversed.ok, false);
  if (!reversed.ok) assert.equal(reversed.error.code, 'invalidSyntax');

  const bad = parsePageRangeGroups('1-2, abc', 5);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.error.code, 'invalidSyntax');
});

test('smart filename sanitization, date check, and collision dedupe', () => {
  assert.equal(sanitizeSlug('Phở Bò Đặc Biệt & Café!'), 'pho-bo-dac-biet-cafe');
  assert.equal(isValidIsoDate('2026-04-12'), true);
  assert.equal(isValidIsoDate('2026-02-30'), false);
  assert.equal(isValidIsoDate('12/04/2026'), false);

  assert.equal(
    buildReceiptFilename({
      date: '2026-04-12',
      vendor: 'Bluebird Coffee Roasters',
      amount: '18.5',
      index: 0,
    }),
    '2026-04-12_bluebird-coffee-roasters_18.50.pdf',
  );

  const dupes = assignUniqueReceiptFilenames([
    { id: 'a', date: '2026-04-12', vendor: 'Coffee Shop', amount: '5', pages: [1] },
    { id: 'b', date: '2026-04-12', vendor: 'Coffee Shop', amount: '5.00', pages: [1] },
    { id: 'c', date: '2026-04-12', vendor: 'coffee shop', amount: '5.00', pages: [2] },
  ]);
  assert.equal(dupes.get('a'), '2026-04-12_coffee-shop_5.00.pdf');
  assert.equal(dupes.get('b'), '2026-04-12_coffee-shop_5.00-2.pdf');
  assert.equal(dupes.get('c'), '2026-04-12_coffee-shop_5.00-3.pdf');
});

test('worked example numbers, summary totals, category fractions, CSV & JSON match exactly', () => {
  const sampleReceipts: ReceiptMeta[] = [
    {
      id: 'r1',
      pageNumber: 1,
      pages: [1],
      box: { x: 0.06, y: 0.15, w: 0.38, h: 0.56 },
      isFullPage: false,
      vendor: 'Bluebird Coffee Roasters',
      date: '2026-04-12',
      amount: '18.50',
      currency: 'USD',
      category: 'Meals',
      include: true,
      inkRatio: 0.12,
      isBlank: false,
    },
    {
      id: 'r2',
      pageNumber: 1,
      pages: [1],
      box: { x: 0.56, y: 0.15, w: 0.38, h: 0.56 },
      isFullPage: false,
      vendor: 'Metro Transit Express',
      date: '2026-04-12',
      amount: '42.00',
      currency: 'USD',
      category: 'Travel',
      include: true,
      inkRatio: 0.11,
      isBlank: false,
    },
    {
      id: 'r3',
      pageNumber: 2,
      pages: [2],
      box: { x: 0, y: 0, w: 1, h: 1 },
      isFullPage: true,
      vendor: 'Harborview Grand Hotel',
      date: '2026-04-14',
      amount: '289.40',
      currency: 'USD',
      category: 'Lodging',
      include: true,
      inkRatio: 0.14,
      isBlank: false,
    },
    {
      id: 'r4',
      pageNumber: 3,
      pages: [3],
      box: { x: 0.25, y: 0.18, w: 0.48, h: 0.6 },
      isFullPage: false,
      vendor: 'Apex Office Supplies',
      date: '2026-04-15',
      amount: '64.20',
      currency: 'USD',
      category: 'Supplies',
      include: true,
      inkRatio: 0.12,
      isBlank: false,
    },
  ];

  const filenames = assignUniqueReceiptFilenames(sampleReceipts);
  assert.equal(filenames.get('r1'), '2026-04-12_bluebird-coffee-roasters_18.50.pdf');
  assert.equal(filenames.get('r2'), '2026-04-12_metro-transit-express_42.00.pdf');
  assert.equal(filenames.get('r3'), '2026-04-14_harborview-grand-hotel_289.40.pdf');
  assert.equal(filenames.get('r4'), '2026-04-15_apex-office-supplies_64.20.pdf');

  assert.equal(sanitizeZipName('scanned-receipts-bundle.pdf', 4), 'scanned-receipts-bundle-split-4.zip');

  const summary = summarizeExpenses(sampleReceipts);
  assert.equal(summary.includedCount, 4);
  assert.equal(summary.totalAmount, 414.1);
  assert.equal(summary.hasMixedCurrencies, false);
  assert.equal(summary.categoryTotals[0].category, 'Lodging');
  assert.equal(summary.categoryTotals[0].amount, 289.4);

  const csv = buildExpenseCsv(sampleReceipts, filenames);
  assert.ok(csv.startsWith('Filename,Date,Vendor,Amount,Currency,Category,SourcePages,Mode,Included\r\n'));
  assert.ok(csv.includes('2026-04-14_harborview-grand-hotel_289.40.pdf'));

  const json = JSON.parse(buildExpenseJson(sampleReceipts, filenames));
  assert.equal(json.summary.totalAmount, 414.1);
  assert.equal(json.receipts.length, 4);
});

test('escapeCsvCell guards spreadsheet formula injection and RFC 4180 quoting', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeCsvCell('-10'), "'-10");
  assert.equal(escapeCsvCell('@evil'), "'@evil");
  assert.equal(escapeCsvCell('Cafe, "North"'), '"Cafe, ""North"""');
  assert.equal(escapeCsvCell(' =HYPERLINK("x")'), `"' =HYPERLINK(""x"")"`);
});

test('parseExpenseAmount supports US and EU formatted numbers safely', () => {
  assert.equal(parseExpenseAmount('$1,250.50'), 1250.5);
  assert.equal(parseExpenseAmount('1.250,50'), 1250.5);
  assert.equal(parseExpenseAmount('18,50'), 18.5);
  assert.equal(parseExpenseAmount(''), null);
  assert.equal(parseExpenseAmount('abc'), null);
});

test('buildStoredZip writes valid stored ZIP headers, CRC-32, and entry payload', () => {
  const payloadA = new TextEncoder().encode('%PDF-1.7 test-receipt-A');
  const payloadB = new TextEncoder().encode('Filename,Amount\r\na.pdf,18.50\r\n');
  const zip = buildStoredZip([
    { name: '2026-04-12_coffee_18.50.pdf', data: payloadA },
    { name: 'expenses.csv', data: payloadB },
  ]);

  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // Local file header signature "PK\x03\x04"
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // EOCD signature at end - 22 bytes ("PK\x05\x06")
  const eocdOffset = zip.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
  // Verify stored CRC-32 of first entry
  assert.equal(view.getUint32(14, true), computeCrc32(payloadA));
  // Verify exact payload bytes follow local header + filename
  const nameLen = view.getUint16(26, true);
  const extractedA = zip.slice(30 + nameLen, 30 + nameLen + payloadA.length);
  assert.deepEqual(extractedA, payloadA);
});

test('detectReceiptRegions splits close receipts cleanly via white-gap projection', () => {
  const buf = createWhiteBuffer(600, 800);
  // Two tall receipts separated by a clear ~44px white gutter
  drawSyntheticReceipt(buf, 30, 120, 245, 520);
  drawSyntheticReceipt(buf, 320, 120, 245, 520);

  const regions = detectReceiptRegions(buf, { whiteThreshold: 236, paddingPct: 1, minGapRatio: 0.03 });
  assert.equal(regions.length, 2);
  assert.ok(regions[0].box.x < regions[1].box.x);
  assert.ok(regions[0].box.w < 0.48 && regions[1].box.w < 0.48);
});
