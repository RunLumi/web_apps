import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPacketFilename,
  buildPacketPlan,
  deriveDisplayLabel,
  detectMissingMonths,
  formatPacketSummaryText,
  formatPageRange,
  inferTaxYear,
  isLargePacket,
  isValidDateOverride,
  LARGE_PACKET_BYTES,
  moveItem,
  parseDateOverride,
  parseStatementDate,
  resolveEffectiveDate,
  sanitizeFilenameStem,
  sortStatements,
  toPdfSafeText,
} from '../src/apps/combine-bank-statements-pdf/statements.ts';

test('parseStatementDate detects common bank filename date formats', () => {
  const isoDay = parseStatementDate('2026-03-31-checking.pdf');
  assert.ok(isoDay);
  assert.equal(isoDay.precision, 'day');
  assert.equal(isoDay.label, '2026-03-31');
  assert.equal(isoDay.isoMonth, '2026-03');

  const isoMonth = parseStatementDate('2026-03-checking.pdf');
  assert.ok(isoMonth);
  assert.equal(isoMonth.precision, 'month');
  assert.equal(isoMonth.label, '2026-03');

  const monthName = parseStatementDate('Statement_Jan_2026.pdf');
  assert.ok(monthName);
  assert.equal(monthName.precision, 'month');
  assert.equal(monthName.label, '2026-01');

  const compactYm = parseStatementDate('202602_Chase.pdf');
  assert.ok(compactYm);
  assert.equal(compactYm.precision, 'month');
  assert.equal(compactYm.label, '2026-02');

  const monthYear = parseStatementDate('04-2026-Visa.pdf');
  assert.ok(monthYear);
  assert.equal(monthYear.precision, 'month');
  assert.equal(monthYear.label, '2026-04');

  const quarterFirst = parseStatementDate('Q1_2026.pdf');
  assert.ok(quarterFirst);
  assert.equal(quarterFirst.precision, 'quarter');
  assert.equal(quarterFirst.quarter, 1);
  assert.equal(quarterFirst.label, '2026 Q1');

  const quarterLast = parseStatementDate('2026-Q4-summary.pdf');
  assert.ok(quarterLast);
  assert.equal(quarterLast.precision, 'quarter');
  assert.equal(quarterLast.quarter, 4);
  assert.equal(quarterLast.label, '2026 Q4');

  const dmyName = parseStatementDate('31-Mar-2026.pdf');
  assert.ok(dmyName);
  assert.equal(dmyName.precision, 'day');
  assert.equal(dmyName.label, '2026-03-31');

  const leapDay = parseStatementDate('2024-02-29-statement.pdf');
  assert.ok(leapDay);
  assert.equal(leapDay.precision, 'day');
  assert.equal(leapDay.label, '2024-02-29');

  const yearOnly = parseStatementDate('2025-annual-summary.pdf');
  assert.ok(yearOnly);
  assert.equal(yearOnly.precision, 'year');
  assert.equal(yearOnly.label, '2025');

  const undated = parseStatementDate('checking-account-copy.pdf');
  assert.equal(undated, null);
});

test('parseStatementDate handles invalid calendar days gracefully', () => {
  // 2026 is not a leap year, so 2026-02-29 should not parse as day precision
  const nonLeap = parseStatementDate('2026-02-29-stmt.pdf');
  assert.ok(nonLeap);
  assert.notEqual(nonLeap.precision, 'day');
  assert.equal(nonLeap.isoMonth, '2026-02');
});

test('manual date overrides take precedence and validate cleanly', () => {
  assert.equal(isValidDateOverride(''), true);
  assert.equal(isValidDateOverride('2026-05'), true);
  assert.equal(isValidDateOverride('Q2 2026'), true);
  assert.equal(isValidDateOverride('05/2026'), true);
  assert.equal(isValidDateOverride('not-a-date'), false);

  const override = parseDateOverride('May 2026');
  assert.ok(override);
  assert.equal(override.label, '2026-05');

  const resolved = resolveEffectiveDate('2026-01-checking.pdf', '2026-08');
  assert.ok(resolved);
  assert.equal(resolved.label, '2026-08');

  // Empty or invalid override falls back to filename detection
  const fallback = resolveEffectiveDate('2026-01-checking.pdf', 'bad-input');
  assert.ok(fallback);
  assert.equal(fallback.label, '2026-01');
});

test('sortStatements orders chronologically and keeps undated items at end', () => {
  const input = [
    { id: 'c', filename: '2026-03-checking.pdf' },
    { id: 'u', filename: 'misc-notes.pdf' },
    { id: 'a', filename: 'Statement_Jan_2026.pdf' },
    { id: 'b', filename: '202602_Chase.pdf' },
  ];

  const oldest = sortStatements(input, 'oldest-first');
  assert.deepEqual(oldest.map((x) => x.id), ['a', 'b', 'c', 'u']);

  const newest = sortStatements(input, 'newest-first');
  assert.deepEqual(newest.map((x) => x.id), ['c', 'b', 'a', 'u']);

  const manual = sortStatements(input, 'manual');
  assert.deepEqual(manual.map((x) => x.id), ['c', 'u', 'a', 'b']);

  const moved = moveItem(oldest, 2, 0);
  assert.deepEqual(moved.map((x) => x.id), ['c', 'a', 'b', 'u']);
  assert.deepEqual(moveItem(oldest, 0, 99).map((x) => x.id), ['a', 'b', 'c', 'u']);
});

test('worked example: 3 statements (Jan 2p, Feb 3p, Mar 2p) with cover and duplex padding', () => {
  const statements = [
    { id: 'jan', filename: '2026-01-northstar-checking.pdf', pageCount: 2 },
    { id: 'feb', filename: '2026-02-northstar-checking.pdf', pageCount: 3 },
    { id: 'mar', filename: '2026-03-northstar-checking.pdf', pageCount: 2 },
  ];

  // Cover ON, Duplex OFF -> 8 total pages
  const standardPlan = buildPacketPlan(statements, {
    includeCoverPage: true,
    duplexPadding: false,
  });
  assert.equal(standardPlan.coverPageNumber, 1);
  assert.equal(standardPlan.coverPaddingPage, null);
  assert.equal(standardPlan.totalSourcePages, 7);
  assert.equal(standardPlan.totalBlankPages, 0);
  assert.equal(standardPlan.totalOutputPages, 8);
  assert.equal(standardPlan.missingMonths.length, 0);
  assert.equal(standardPlan.dateRangeLabel, '2026-01 → 2026-03');
  assert.deepEqual(
    standardPlan.entries.map((e) => [e.id, e.startPage, e.endPage, e.hasBlankPaddingAfter]),
    [
      ['jan', 2, 3, false],
      ['feb', 4, 6, false],
      ['mar', 7, 8, false],
    ],
  );

  // Cover ON, Duplex ON -> 10 total pages (blank p.2 after cover, blank p.8 after Feb)
  const duplexPlan = buildPacketPlan(statements, {
    includeCoverPage: true,
    duplexPadding: true,
  });
  assert.equal(duplexPlan.coverPageNumber, 1);
  assert.equal(duplexPlan.coverPaddingPage, 2);
  assert.equal(duplexPlan.totalSourcePages, 7);
  assert.equal(duplexPlan.totalBlankPages, 2);
  assert.equal(duplexPlan.totalOutputPages, 10);
  assert.deepEqual(
    duplexPlan.entries.map((e) => [e.id, e.startPage, e.endPage, e.paddingPage]),
    [
      ['jan', 3, 4, null],
      ['feb', 5, 7, 8],
      ['mar', 9, 10, null],
    ],
  );
  // Every statement starts on an odd right-hand page
  for (const entry of duplexPlan.entries) {
    assert.equal(entry.startPage % 2, 1);
  }
});

test('buildPacketPlan without cover page starts statement 1 on page 1', () => {
  const plan = buildPacketPlan(
    [
      { id: 's1', filename: '2026-01.pdf', pageCount: 3 },
      { id: 's2', filename: '2026-02.pdf', pageCount: 2 },
    ],
    { includeCoverPage: false, duplexPadding: true },
  );
  assert.equal(plan.coverPageNumber, null);
  assert.equal(plan.coverPaddingPage, null);
  assert.equal(plan.entries[0].startPage, 1);
  assert.equal(plan.entries[0].endPage, 3);
  assert.equal(plan.entries[0].paddingPage, 4);
  assert.equal(plan.entries[1].startPage, 5);
  assert.equal(plan.entries[1].endPage, 6);
  assert.equal(plan.totalOutputPages, 6);
});

test('detectMissingMonths catches cross-year gaps and ignores quarterly/annual PDFs', () => {
  const plan = buildPacketPlan(
    [
      { id: '1', filename: '2025-11-bank.pdf', pageCount: 2 },
      { id: '2', filename: '2026-02-bank.pdf', pageCount: 2 },
      { id: '3', filename: 'Q1_2026_summary.pdf', pageCount: 1 },
      { id: '4', filename: '2025-annual.pdf', pageCount: 4 },
    ],
    { includeCoverPage: false, duplexPadding: false },
  );
  const gaps = detectMissingMonths(plan.entries);
  assert.deepEqual(
    gaps.map((g) => g.isoMonth),
    ['2025-12', '2026-01'],
  );
});

test('empty packet plan returns zeroed counts cleanly', () => {
  const emptyWithCover = buildPacketPlan([], { includeCoverPage: true, duplexPadding: true });
  assert.equal(emptyWithCover.statementCount, 0);
  assert.equal(emptyWithCover.totalSourcePages, 0);
  assert.equal(emptyWithCover.totalBlankPages, 0);
  assert.equal(emptyWithCover.totalOutputPages, 1);

  const emptyNoCover = buildPacketPlan([], { includeCoverPage: false, duplexPadding: false });
  assert.equal(emptyNoCover.totalOutputPages, 0);
});

test('filename sanitization, tax year inference, summary text, and PDF-safe text', () => {
  assert.equal(sanitizeFilenameStem('Công ty Minh Anh — TK 4821!'), 'cong-ty-minh-anh-tk-4821');
  assert.equal(
    buildPacketFilename('Công ty Minh Anh', '2026', 3),
    'cong-ty-minh-anh-2026-bank-statements-3-files.pdf',
  );
  assert.equal(buildPacketFilename('', '', 0), 'bank-statements.pdf');
  assert.equal(deriveDisplayLabel('2026-01_chase_checking.pdf'), '2026-01 chase checking');
  assert.equal(deriveDisplayLabel('2026-01_chase.pdf', 'Jan Operating'), 'Jan Operating');
  assert.equal(formatPageRange(5, 5), '5');
  assert.equal(formatPageRange(3, 4), '3–4');
  assert.equal(toPdfSafeText('Sao kê tháng 1 — Đã đối soát → OK'), 'Sao ke thang 1 - Da doi soat -> OK');

  const plan = buildPacketPlan(
    [
      { id: '1', filename: '2026-01-checking.pdf', pageCount: 2 },
      { id: '2', filename: '2026-03-checking.pdf', pageCount: 2 },
    ],
    { includeCoverPage: true, duplexPadding: false },
  );
  assert.equal(inferTaxYear(plan.entries), '2026');
  const summary = formatPacketSummaryText(plan, { accountName: 'Northstar LLC', taxYear: '2026' });
  assert.match(summary, /Northstar LLC — 2026 Bank Statements Packet/);
  assert.match(summary, /Missing months: 2026-02/);
  assert.match(summary, /Cover \/ Index — p\. 1/);

  assert.equal(isLargePacket(LARGE_PACKET_BYTES), false);
  assert.equal(isLargePacket(LARGE_PACKET_BYTES + 1), true);
});
