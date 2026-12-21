import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CODE128_PATTERNS,
  DEFAULT_RENDER_OPTIONS,
  MAX_BATCH_LINES,
  analyzeContrast,
  buildBarcodeSvg,
  buildBatchSvgSheet,
  buildCode128Symbols,
  computeCode39Mod43,
  computeGs1CheckDigit,
  encodeBarcode,
  isbn13ToIsbn10,
  normalizeHexColor,
  parseBatchInput,
} from '../src/apps/barcode-generator-svg-png/barcode.ts';

test('CODE128_PATTERNS satisfy ISO/IEC 15417 structural invariants', () => {
  assert.equal(CODE128_PATTERNS.length, 107);
  const seen = new Set<string>();
  for (let i = 0; i < CODE128_PATTERNS.length; i++) {
    const pat = CODE128_PATTERNS[i];
    assert.ok(!seen.has(pat), `Duplicate Code 128 pattern at index ${i}: ${pat}`);
    seen.add(pat);
    const digits = [...pat].map(Number);
    const sum = digits.reduce((a, b) => a + b, 0);
    if (i < 106) {
      assert.equal(pat.length, 6, `Pattern ${i} must have 6 elements`);
      assert.equal(sum, 11, `Pattern ${i} must sum to 11 modules`);
      const barSum = digits[0] + digits[2] + digits[4];
      assert.equal(barSum % 2, 0, `Pattern ${i} bar width sum must be even`);
    } else {
      assert.equal(pat, '2331112', 'Stop pattern must be 2331112');
      assert.equal(sum, 13, 'Stop pattern must sum to 13 modules');
    }
  }
});

test('GS1 check digit calculation matches official vectors', () => {
  assert.equal(computeGs1CheckDigit('400638133393'), '1'); // EAN-13
  assert.equal(computeGs1CheckDigit('978030640615'), '7'); // ISBN-13
  assert.equal(computeGs1CheckDigit('03600029145'), '2'); // UPC-A
  assert.equal(computeGs1CheckDigit('9638507'), '4'); // EAN-8
  assert.equal(computeGs1CheckDigit('1001234567890'), '2'); // ITF-14
  assert.equal(computeGs1CheckDigit('0001234567890'), '5'); // ITF-14
});

test('EAN-13 encodes 4006381333931 accurately with 95 modules and guard bars', () => {
  const full = encodeBarcode('ean13', '4006381333931');
  assert.equal(full.ok, true);
  if (!full.ok) return;
  assert.equal(full.value, '4006381333931');
  assert.equal(full.checkDigit, '1');
  assert.equal(full.checkDigitComputed, false);
  assert.equal(full.totalModules, 95);
  assert.equal(full.hasGuards, true);
  assert.equal(full.bars.filter((b) => b.guard).length, 6); // 2 start + 2 center + 2 end

  // Auto-compute check digit from 12 digits
  const auto = encodeBarcode('ean13', '400638133393');
  assert.equal(auto.ok, true);
  if (!auto.ok) return;
  assert.equal(auto.value, '4006381333931');
  assert.equal(auto.checkDigitComputed, true);

  // Reject wrong check digit
  const bad = encodeBarcode('ean13', '4006381333930');
  assert.equal(bad.ok, false);
  if (bad.ok) return;
  assert.equal(bad.code, 'ean13-check-digit');
  assert.equal(bad.expectedCheckDigit, '1');
  assert.equal(bad.actualCheckDigit, '0');

  // Reject non-digits and wrong lengths
  assert.equal(encodeBarcode('ean13', '40063813339A').ok, false);
  assert.equal(encodeBarcode('ean13', '12345').ok, false);
});

test('EAN-8 encodes 96385074 accurately with 67 modules', () => {
  const res = encodeBarcode('ean8', '96385074');
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value, '96385074');
  assert.equal(res.totalModules, 67);
  assert.equal(res.checkDigit, '4');
  assert.equal(res.checkDigitComputed, false);

  const auto = encodeBarcode('ean8', '9638507');
  assert.equal(auto.ok, true);
  if (!auto.ok) return;
  assert.equal(auto.value, '96385074');
  assert.equal(auto.checkDigitComputed, true);

  const bad = encodeBarcode('ean8', '96385079');
  assert.equal(bad.ok, false);
  if (bad.ok) return;
  assert.equal(bad.code, 'ean8-check-digit');
  assert.equal(bad.expectedCheckDigit, '4');
});

test('UPC-A encodes 036000291452 with extended outer-digit guards', () => {
  const res = encodeBarcode('upca', '036000291452');
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value, '036000291452');
  assert.equal(res.checkDigit, '2');
  assert.equal(res.totalModules, 95);
  assert.equal(res.hasGuards, true);
  assert.ok(res.bars.filter((b) => b.guard).length > 6); // includes first & last digit bars

  const auto = encodeBarcode('upca', '03600029145');
  assert.equal(auto.ok, true);
  if (!auto.ok) return;
  assert.equal(auto.value, '036000291452');
  assert.equal(auto.checkDigitComputed, true);

  const bad = encodeBarcode('upca', '036000291459');
  assert.equal(bad.ok, false);
  if (bad.ok) return;
  assert.equal(bad.code, 'upca-check-digit');
  assert.equal(bad.expectedCheckDigit, '2');
});

test('ISBN-13 validates hyphens, 978/979 prefixes, check digits, and ISBN-10 conversion', () => {
  const res = encodeBarcode('isbn13', '978-0-306-40615-7');
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value, '9780306406157');
  assert.equal(res.checkDigit, '7');
  assert.equal(res.isbn10, '0306406152');
  assert.equal(res.totalModules, 95);

  // ISBN-10 ending with X
  assert.equal(isbn13ToIsbn10('9780804429573'), '080442957X');

  // 979 prefix has no ISBN-10 equivalent
  const p979 = encodeBarcode('isbn13', '979-10-90636-07-1');
  assert.equal(p979.ok, true);
  if (!p979.ok) return;
  assert.equal(p979.isbn10, null);

  // Reject invalid prefix
  const badPrefix = encodeBarcode('isbn13', '977-0-306-40615-7');
  assert.equal(badPrefix.ok, false);
  if (badPrefix.ok) return;
  assert.equal(badPrefix.code, 'isbn13-prefix');

  // Reject wrong check digit
  const badCheck = encodeBarcode('isbn13', '978-0-306-40615-0');
  assert.equal(badCheck.ok, false);
  if (badCheck.ok) return;
  assert.equal(badCheck.code, 'isbn13-check-digit');
  assert.equal(badCheck.expectedCheckDigit, '7');
});

test('Code 128 performs optimal auto B/C switching and valid Mod-103 checksum', () => {
  // Pure even digits start in Code C (105)
  const digits = buildCode128Symbols('123456');
  assert.deepEqual(digits.symbols.slice(0, 4), [105, 12, 34, 56]);
  // Checksum = (105 + 1*12 + 2*34 + 3*56) % 103 = (105 + 12 + 68 + 168) % 103 = 353 % 103 = 44
  assert.equal(digits.checksum, 44);
  assert.equal(digits.symbols.at(-2), 44);
  assert.equal(digits.symbols.at(-1), 106);

  // Mixed text switches B -> C cleanly
  const mixed = buildCode128Symbols('ABC123456');
  assert.equal(mixed.symbols[0], 104); // Start B
  assert.equal(mixed.symbols[4], 99); // Code C switch
  assert.deepEqual(mixed.symbols.slice(5, 8), [12, 34, 56]);
  assert.equal(mixed.symbols.at(-1), 106); // Stop

  // Encoded bar width matches totalModules: 11 * (len-1) + 13
  const enc = encodeBarcode('code128', 'ABC123456');
  assert.equal(enc.ok, true);
  if (!enc.ok) return;
  assert.equal(enc.totalModules, (mixed.symbols.length - 1) * 11 + 13);
  assert.equal(enc.checksumValue, mixed.checksum);

  // Reject empty & non-ASCII
  assert.equal(encodeBarcode('code128', '').ok, false);
  const nonAscii = encodeBarcode('code128', 'HELLO-VIỆT');
  assert.equal(nonAscii.ok, false);
  if (nonAscii.ok) return;
  assert.equal(nonAscii.code, 'code128-invalid-char');
});

test('Code 39 normalizes case, supports optional Mod-43, and rejects invalid characters', () => {
  assert.equal(computeCode39Mod43('CODE39'), 'W');
  const plain = encodeBarcode('code39', 'code-39/ok');
  assert.equal(plain.ok, true);
  if (!plain.ok) return;
  assert.equal(plain.value, 'CODE-39/OK');
  assert.equal(plain.checkDigit, null);

  const mod43 = encodeBarcode('code39', 'CODE39', { code39Mod43: true });
  assert.equal(mod43.ok, true);
  if (!mod43.ok) return;
  assert.equal(mod43.checkDigit, 'W');
  assert.equal(mod43.value, 'CODE39W');

  const bad = encodeBarcode('code39', 'BAD*CHAR');
  assert.equal(bad.ok, false);
  if (bad.ok) return;
  assert.equal(bad.code, 'code39-invalid-char');
});

test('ITF-14 encodes 14 digits into 135 modules with bearer bars', () => {
  const res = encodeBarcode('itf14', '10012345678902');
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value, '10012345678902');
  assert.equal(res.checkDigit, '2');
  assert.equal(res.totalModules, 135);
  assert.equal(res.hasBearerBar, true);

  const auto = encodeBarcode('itf14', '1001234567890');
  assert.equal(auto.ok, true);
  if (!auto.ok) return;
  assert.equal(auto.value, '10012345678902');
  assert.equal(auto.checkDigitComputed, true);

  const bad = encodeBarcode('itf14', '10012345678909');
  assert.equal(bad.ok, false);
  if (bad.ok) return;
  assert.equal(bad.code, 'itf14-check-digit');
});

test('Color normalization and scan contrast warnings behave accurately', () => {
  assert.equal(normalizeHexColor('#0f0'), '#00FF00');
  assert.equal(normalizeHexColor('111827'), '#111827');
  assert.equal(normalizeHexColor('xyz'), null);

  const good = analyzeContrast('#111827', '#FFFFFF');
  assert.equal(good.status, 'pass');
  assert.equal(good.ok, true);
  assert.ok(good.ratio > 15);
  assert.ok(good.pcs > 0.9);

  const inverted = analyzeContrast('#FFFFFF', '#111827');
  assert.equal(inverted.status, 'inverted');
  assert.equal(inverted.inverted, true);
  assert.ok(inverted.pcs < 0);

  const low = analyzeContrast('#BBBBBB', '#FFFFFF');
  assert.equal(low.status, 'low');
  assert.equal(low.ok, false);
});

test('SVG builder emits clean escaped vector markup and respects transparency/scale', () => {
  const enc = encodeBarcode('code128', 'A&B<1>');
  assert.equal(enc.ok, true);
  if (!enc.ok) return;

  const svg = buildBarcodeSvg(enc, {
    ...DEFAULT_RENDER_OPTIONS,
    scale: 2,
    transparentBg: false,
  });
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes('A&amp;B&lt;1&gt;'));
  assert.ok(!svg.includes('<title'));
  assert.ok(!svg.includes('dir='));

  const transparentSvg = buildBarcodeSvg(enc, {
    ...DEFAULT_RENDER_OPTIONS,
    transparentBg: true,
  });
  assert.ok(!transparentSvg.includes('fill="#FFFFFF"'));
});

test('Batch parser validates rows, enforces limit, and generates stacked SVG sheet', () => {
  assert.equal(parseBatchInput('ean13', '   \n\n').ok, false);

  const tooMany = Array.from({ length: MAX_BATCH_LINES + 1 }, () => '4006381333931').join('\n');
  const over = parseBatchInput('ean13', tooMany);
  assert.equal(over.ok, false);
  if (over.ok) return;
  assert.equal(over.code, 'batch-too-many');

  const mixed = parseBatchInput('ean13', '4006381333931\n4006381333930\n978030640615');
  assert.equal(mixed.ok, true);
  if (!mixed.ok) return;
  assert.equal(mixed.validCount, 2);
  assert.equal(mixed.errorCount, 1);

  const validItems = mixed.rows.filter((r) => r.result.ok).map((r) => r.result);
  const sheet = buildBatchSvgSheet(validItems, DEFAULT_RENDER_OPTIONS);
  assert.ok(sheet.includes('<g transform="translate('));
  assert.equal((sheet.match(/<g transform=/g) ?? []).length, 2);
});
