import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_DETECTION_OPTIONS,
  MAX_CUSTOM_PATTERN_LEN,
  REDACTION_STYLE_PRESETS,
  applyRedactionBoxesToRgba,
  buildAuditReport,
  canRedo,
  canUndo,
  compileCustomPattern,
  createBoxFromPoints,
  createHistory,
  findSensitiveMatches,
  formatAuditCsv,
  formatAuditJson,
  formatAuditMarkdown,
  isValidDateCandidate,
  isValidIbanMod97,
  isValidIpv4,
  mergeMatchesIntoBoxes,
  normalizeBoxToPdfRect,
  normalizeRect,
  passesLuhn,
  pushHistory,
  redoHistory,
  sanitizeReportBasename,
  undoHistory,
  verifyRegionFullyErased,
  type ExtractedTextRun,
  type RedactionBox,
} from '../src/apps/pdf-text-redactor/redactPdf.ts';

test('passesLuhn verifies valid cards and rejects invalid/degenerate numbers', () => {
  assert.equal(passesLuhn('4111-1111-1111-1111'), true);
  assert.equal(passesLuhn('4111 1111 1111 1111'), true);
  assert.equal(passesLuhn('4242424242424242'), true);
  assert.equal(passesLuhn('4111-1111-1111-1112'), false);
  assert.equal(passesLuhn('0000-0000-0000-0000'), false);
  assert.equal(passesLuhn('1111111111111111'), false);
  assert.equal(passesLuhn('123456'), false);
  assert.equal(passesLuhn('abcd-1111-1111-1111'), false);
});

test('isValidIbanMod97 validates ISO 13616 checksums', () => {
  assert.equal(isValidIbanMod97('DE89 3704 0044 0532 0130 00'), true);
  assert.equal(isValidIbanMod97('GB82 WEST 1234 5698 7654 32'), true);
  assert.equal(isValidIbanMod97('DE89 3704 0044 0532 0130 01'), false);
  assert.equal(isValidIbanMod97('XX00INVALID'), false);
});

test('isValidIpv4 and isValidDateCandidate enforce strict bounds', () => {
  assert.equal(isValidIpv4('198.51.100.42'), true);
  assert.equal(isValidIpv4('0.0.0.0'), true);
  assert.equal(isValidIpv4('255.255.255.255'), true);
  assert.equal(isValidIpv4('256.1.1.1'), false);
  assert.equal(isValidIpv4('192.168.01.1'), false);
  assert.equal(isValidIpv4('1.2.3'), false);

  assert.equal(isValidDateCandidate('1990-05-14'), true);
  assert.equal(isValidDateCandidate('14/05/1990'), true);
  assert.equal(isValidDateCandidate('2099-13-01'), false);
  assert.equal(isValidDateCandidate('1850-01-01'), false);
});

test('findSensitiveMatches reproduces the exact worked example counts without leaking secrets', () => {
  const sampleRuns: ExtractedTextRun[] = [
    // Page 1
    { text: 'demo.user@runlumi.invalid', pageNumber: 1, x: 0.1, y: 0.2, width: 0.3, height: 0.025 },
    { text: '+1 (555) 010-2099', pageNumber: 1, x: 0.1, y: 0.28, width: 0.22, height: 0.025 },
    { text: '000-00-0000', pageNumber: 1, x: 0.1, y: 0.36, width: 0.16, height: 0.025 },
    { text: '1990-05-14', pageNumber: 1, x: 0.1, y: 0.44, width: 0.14, height: 0.025 },
    { text: '4111-1111-1111-1111', pageNumber: 1, x: 0.1, y: 0.52, width: 0.26, height: 0.025 },
    {
      text: 'Contact alex.morgan@northwind.invalid for audit questions.',
      pageNumber: 1,
      x: 0.1,
      y: 0.62,
      width: 0.7,
      height: 0.025,
    },
    {
      text: 'Codename: PROJECT-NIGHTINGALE',
      pageNumber: 1,
      x: 0.1,
      y: 0.7,
      width: 0.42,
      height: 0.025,
    },
    // Page 2
    { text: 'DE89 3704 0044 0532 0130 00', pageNumber: 2, x: 0.1, y: 0.2, width: 0.36, height: 0.025 },
    { text: 'sk-demo-000000000000', pageNumber: 2, x: 0.1, y: 0.28, width: 0.28, height: 0.025 },
    { text: 'Bearer demo_tok_000000000000', pageNumber: 2, x: 0.1, y: 0.36, width: 0.38, height: 0.025 },
    { text: '198.51.100.42', pageNumber: 2, x: 0.1, y: 0.44, width: 0.18, height: 0.025 },
    { text: '555-019-2834', pageNumber: 2, x: 0.1, y: 0.52, width: 0.16, height: 0.025 },
    { text: 'billing.demo@runlumi.invalid', pageNumber: 2, x: 0.1, y: 0.6, width: 0.32, height: 0.025 },
  ];

  // Default 6 categories ON (email, phone, ssn, card, iban, token)
  const defaultRes = findSensitiveMatches(sampleRuns, DEFAULT_DETECTION_OPTIONS);
  assert.equal(defaultRes.regexError, null);
  assert.equal(defaultRes.countsByCategory.email, 3);
  assert.equal(defaultRes.countsByCategory.phone, 2);
  assert.equal(defaultRes.countsByCategory.ssn, 1);
  assert.equal(defaultRes.countsByCategory.card, 1);
  assert.equal(defaultRes.countsByCategory.iban, 1);
  assert.equal(defaultRes.countsByCategory.token, 2);
  assert.equal(defaultRes.countsByCategory.ipv4, 0);
  assert.equal(defaultRes.countsByCategory.dob, 0);
  assert.equal(defaultRes.matches.length, 10);

  // Add custom keyword PROJECT-NIGHTINGALE -> 11 total
  const withCustom = findSensitiveMatches(sampleRuns, {
    ...DEFAULT_DETECTION_OPTIONS,
    customQuery: 'PROJECT-NIGHTINGALE',
  });
  assert.equal(withCustom.countsByCategory.custom, 1);
  assert.equal(withCustom.matches.length, 11);

  // Enable IPv4 and DOB as well -> 13 total
  const allOn = findSensitiveMatches(sampleRuns, {
    ...DEFAULT_DETECTION_OPTIONS,
    ipv4: true,
    dob: true,
    customQuery: 'PROJECT-NIGHTINGALE',
  });
  assert.equal(allOn.countsByCategory.ipv4, 1);
  assert.equal(allOn.countsByCategory.dob, 1);
  assert.equal(allOn.matches.length, 13);

  // Ensure matches never retain secret strings
  const serialized = JSON.stringify(allOn.matches);
  for (const secret of [
    'demo.user@runlumi.invalid',
    '4111-1111-1111-1111',
    '000-00-0000',
    'sk-demo-000000000000',
    'DE89 3704 0044 0532 0130 00',
    'PROJECT-NIGHTINGALE',
  ]) {
    assert.equal(serialized.includes(secret), false, `Match leaked secret: ${secret}`);
  }
});

test('findSensitiveMatches catches patterns split across adjacent text runs on the same baseline', () => {
  const splitRuns: ExtractedTextRun[] = [
    { text: '4111-1111-', pageNumber: 1, x: 0.1, y: 0.3, width: 0.12, height: 0.024 },
    { text: '1111-1111', pageNumber: 1, x: 0.221, y: 0.3, width: 0.11, height: 0.024 },
    { text: 'demo.user', pageNumber: 1, x: 0.1, y: 0.4, width: 0.11, height: 0.024 },
    { text: '@runlumi.invalid', pageNumber: 1, x: 0.21, y: 0.4, width: 0.18, height: 0.024 },
  ];

  const res = findSensitiveMatches(splitRuns, DEFAULT_DETECTION_OPTIONS);
  assert.equal(res.countsByCategory.card, 1);
  assert.equal(res.countsByCategory.email, 1);
  const cardMatch = res.matches.find((m) => m.category === 'card');
  assert.ok(cardMatch);
  assert.ok(cardMatch.rect.width > 0.2);
});

test('compileCustomPattern handles invalid regex and excessive length cleanly', () => {
  const ok = compileCustomPattern('NDA-\\d{4}', true, false);
  assert.equal(ok.error, null);
  assert.ok(ok.regex);

  const bad = compileCustomPattern('[unclosed', true, false);
  assert.equal(bad.regex, null);
  assert.equal(bad.error, 'invalidRegex');

  const tooLong = compileCustomPattern('a'.repeat(MAX_CUSTOM_PATTERN_LEN + 1), false, false);
  assert.equal(tooLong.regex, null);
  assert.equal(tooLong.error, 'tooLong');

  const empty = compileCustomPattern('   ', true, false);
  assert.equal(empty.regex, null);
  assert.equal(empty.error, null);
});

test('normalized geometry and PDF coordinate conversion work accurately', () => {
  const rev = createBoxFromPoints({ x: 0.6, y: 0.8 }, { x: 0.2, y: 0.3 });
  assert.deepEqual(rev, { x: 0.2, y: 0.3, width: 0.4, height: 0.5 });

  assert.equal(createBoxFromPoints({ x: 0.1, y: 0.1 }, { x: 0.101, y: 0.101 }), null);
  assert.equal(normalizeRect({ x: 0.9, y: 0.9, width: 0.5, height: 0.5 })?.width, 0.1);

  const pdfRect = normalizeBoxToPdfRect({ x: 0.1, y: 0.2, width: 0.5, height: 0.25 }, 600, 800);
  assert.deepEqual(pdfRect, { x: 60, y: 440, width: 300, height: 200 });
});

test('mergeMatchesIntoBoxes skips duplicates covering existing regions', () => {
  const existing: RedactionBox[] = [
    {
      id: 'b1',
      pageNumber: 1,
      category: 'email',
      style: 'black',
      enabled: true,
      source: 'auto',
      x: 0.1,
      y: 0.2,
      width: 0.3,
      height: 0.04,
    },
  ];
  const merged = mergeMatchesIntoBoxes(
    existing,
    [
      {
        id: 'm1',
        pageNumber: 1,
        category: 'email',
        rect: { x: 0.1, y: 0.2, width: 0.3, height: 0.04 },
        length: 25,
      },
      {
        id: 'm2',
        pageNumber: 2,
        category: 'ssn',
        rect: { x: 0.1, y: 0.5, width: 0.2, height: 0.04 },
        length: 11,
      },
    ],
    'slate',
  );
  assert.equal(merged.addedCount, 1);
  assert.equal(merged.boxes.length, 2);
  assert.equal(merged.boxes[1].style, 'slate');
});

test('applyRedactionBoxesToRgba destructively erases interior pixels and preserves outside pixels', () => {
  const width = 100;
  const height = 100;
  const original = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < original.length; i += 4) {
    original[i] = 240; // R
    original[i + 1] = 120; // G
    original[i + 2] = 60; // B
    original[i + 3] = 200; // A
  }

  const boxes: RedactionBox[] = [
    {
      id: 'burn-1',
      pageNumber: 1,
      category: 'ssn',
      style: 'black',
      enabled: true,
      source: 'manual',
      x: 0.2,
      y: 0.3,
      width: 0.4,
      height: 0.2,
    },
    {
      id: 'skip-2',
      pageNumber: 1,
      category: 'email',
      style: 'white',
      enabled: false,
      source: 'auto',
      x: 0.0,
      y: 0.0,
      width: 0.1,
      height: 0.1,
    },
  ];

  const result = applyRedactionBoxesToRgba(original, width, height, boxes);
  assert.equal(result.boxesApplied, 1);
  assert.equal(result.pixelsErased, 40 * 20);
  assert.equal(
    verifyRegionFullyErased(result.pixels, width, height, boxes[0], REDACTION_STYLE_PRESETS.black.rgba),
    true,
  );
  // Original buffer remains unmutated
  assert.equal(original[(35 * width + 35) * 4], 240);
  // Outside pixel (and disabled box pixel) remain completely untouched
  assert.equal(result.pixels[(5 * width + 5) * 4], 240);
  assert.equal(result.pixels[(5 * width + 5) * 4 + 1], 120);
  assert.equal(result.pixels[(90 * width + 90) * 4 + 2], 60);
});

test('undo/redo history stack tracks past, present, future, and honors max steps', () => {
  let h = createHistory<string[]>(['init']);
  assert.equal(canUndo(h), false);
  assert.equal(canRedo(h), false);

  h = pushHistory(h, ['a'], 3);
  h = pushHistory(h, ['a', 'b'], 3);
  h = pushHistory(h, ['a', 'b', 'c'], 3);
  h = pushHistory(h, ['a', 'b', 'c', 'd'], 3);
  assert.equal(h.past.length, 3);
  assert.deepEqual(h.present, ['a', 'b', 'c', 'd']);

  h = undoHistory(h);
  assert.deepEqual(h.present, ['a', 'b', 'c']);
  assert.equal(canRedo(h), true);

  h = redoHistory(h);
  assert.deepEqual(h.present, ['a', 'b', 'c', 'd']);

  h = undoHistory(h);
  h = pushHistory(h, ['branch'], 3);
  assert.equal(canRedo(h), false);
  assert.deepEqual(h.present, ['branch']);
});

test('audit report formats JSON, CSV, and Markdown with accurate counts and zero leaked secrets', () => {
  const boxes: RedactionBox[] = [
    {
      id: '1',
      pageNumber: 2,
      category: 'token',
      style: 'labeled',
      enabled: true,
      source: 'auto',
      x: 0.1,
      y: 0.28,
      width: 0.3,
      height: 0.03,
    },
    {
      id: '2',
      pageNumber: 1,
      category: 'email',
      style: 'black',
      enabled: true,
      source: 'auto',
      x: 0.1,
      y: 0.2,
      width: 0.28,
      height: 0.03,
    },
    {
      id: '3',
      pageNumber: 1,
      category: 'manual',
      style: 'slate',
      enabled: false,
      source: 'manual',
      x: 0.5,
      y: 0.5,
      width: 0.1,
      height: 0.1,
    },
  ];

  const report = buildAuditReport(
    { sourceFile: 'nda packet (final).pdf', totalPages: 2, dpi: 200 },
    boxes,
  );

  assert.equal(report.mode, 'rasterized-burn-in');
  assert.equal(report.metadataStripped, true);
  assert.equal(report.textLayerRemoved, true);
  assert.equal(report.enabledBoxes, 2);
  assert.equal(report.disabledBoxes, 1);
  assert.equal(report.redactedPages, 2);
  assert.equal(report.entries[0].pageNumber, 1);
  assert.equal(report.entries[1].pageNumber, 2);

  const json = formatAuditJson(report);
  const csv = formatAuditCsv(report);
  const md = formatAuditMarkdown(report);

  assert.ok(json.includes('"metadataStripped": true'));
  assert.ok(csv.startsWith('page,category,style,source,x,y,width,height\n'));
  assert.equal(csv.split('\n').length, 3);
  assert.ok(md.includes('No Original Text Retained'));
  assert.equal(sanitizeReportBasename('nda packet (final).pdf'), 'nda-packet-final');
});
