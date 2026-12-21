import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addEntryRow,
  BLANK_TEMPLATE_COLUMNS,
  buildLedgerCsv,
  buildSummaryText,
  computeCategoryBreakdown,
  computeLedgerSummary,
  computeReconciliation,
  createEmptyForm,
  createSampleForm,
  escapeCsvCell,
  estimateBlankRowsPerPage,
  formatCents,
  getPaperDimensions,
  isValidIsoDate,
  moveEntryRow,
  parseMoneyToCents,
  removeEntryRow,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  validateRegisterForm,
  type CategoryId,
} from '../src/apps/checkbook-register-pdf-maker/register.ts';

const EN_CATEGORIES: Record<CategoryId, string> = {
  income: 'Income',
  housing: 'Housing',
  groceries: 'Groceries',
  utilities: 'Utilities',
  transportation: 'Transportation',
  dining: 'Dining',
  healthcare: 'Healthcare',
  savings: 'Savings',
  subscriptions: 'Subscriptions',
  other: 'Other',
};

test('sample household register calculates exact running balances and worked example totals', () => {
  const form = createSampleForm();
  const summary = computeLedgerSummary(form.openingBalance, form.entries);

  assert.equal(summary.openingBalanceCents, 245000);
  assert.equal(summary.totalDepositsCents, 368000);
  assert.equal(summary.totalPaymentsCents, 261045);
  assert.equal(summary.netChangeCents, 106955);
  assert.equal(summary.endingBalanceCents, 351955);

  // Spot-check key running balances row by row
  assert.equal(summary.rows[0].runningBalanceCents, 565000); // +3200.00 payroll
  assert.equal(summary.rows[1].runningBalanceCents, 420000); // -1450.00 rent
  assert.equal(summary.rows[2].runningBalanceCents, 403155); // -168.45 groceries
  assert.equal(summary.rows[5].runningBalanceCents, 367875); // -125.00 dental (uncleared)
  assert.equal(summary.rows[8].runningBalanceCents, 401955); // +480.00 freelance (uncleared)
  assert.equal(summary.rows[9].runningBalanceCents, 351955); // -500.00 savings

  // Cleared vs outstanding checks & deposits
  assert.equal(summary.clearedCount, 8);
  assert.equal(summary.outstandingPaymentCount, 1);
  assert.equal(summary.outstandingPaymentsCents, 12500);
  assert.equal(summary.outstandingDepositCount, 1);
  assert.equal(summary.outstandingDepositsCents, 48000);
  assert.equal(summary.clearedBalanceCents, 316455);
});

test('bank statement reconciliation balances exactly to $0.00 on sample and detects drift', () => {
  const form = createSampleForm();
  const summary = computeLedgerSummary(form.openingBalance, form.entries);

  const balanced = computeReconciliation(form.statementBalance, summary);
  assert.equal(balanced.statementBalanceCents, 316455);
  assert.equal(balanced.outstandingDepositsCents, 48000);
  assert.equal(balanced.outstandingChecksCents, 12500);
  assert.equal(balanced.adjustedStatementBalanceCents, 351955);
  assert.equal(balanced.registerBalanceCents, 351955);
  assert.equal(balanced.differenceCents, 0);
  assert.equal(balanced.isBalanced, true);

  // Off by $10.00 lower statement balance -> +$10.00 difference
  const off = computeReconciliation('3154.55', summary);
  assert.equal(off.differenceCents, 1000);
  assert.equal(off.isBalanced, false);

  // Off by $0.01 higher statement balance -> -$0.01 difference
  const over = computeReconciliation('3164.56', summary);
  assert.equal(over.differenceCents, -1);
  assert.equal(over.isBalanced, false);
});

test('category breakdown sums payments accurately and sorts descending', () => {
  const form = createSampleForm();
  const breakdown = computeCategoryBreakdown(form.entries);

  const sumCents = breakdown.reduce((acc, item) => acc + item.amountCents, 0);
  const sumShare = breakdown.reduce((acc, item) => acc + item.share, 0);

  assert.equal(sumCents, 261045);
  assert.ok(Math.abs(sumShare - 1) < 1e-9);
  assert.equal(breakdown[0].category, 'housing');
  assert.equal(breakdown[0].amountCents, 145000);
  assert.equal(breakdown[1].category, 'savings');
  assert.equal(breakdown[1].amountCents, 50000);
  assert.equal(breakdown[breakdown.length - 1].category, 'subscriptions');
  assert.equal(breakdown[breakdown.length - 1].amountCents, 6500);

  // No payments -> empty list
  assert.deepEqual(computeCategoryBreakdown(createEmptyForm().entries), []);
});

test('parseMoneyToCents and isValidIsoDate enforce strict bounds', () => {
  assert.equal(parseMoneyToCents('1,234.56'), 123456);
  assert.equal(parseMoneyToCents(''), 0);
  assert.equal(parseMoneyToCents('-50.25', true), -5025);
  assert.equal(parseMoneyToCents('-50.25', false), null);
  assert.equal(parseMoneyToCents('12.345'), null);
  assert.equal(parseMoneyToCents('abc'), null);
  assert.equal(parseMoneyToCents('999999999'), null);

  assert.equal(isValidIsoDate(''), true);
  assert.equal(isValidIsoDate('2026-03-18'), true);
  assert.equal(isValidIsoDate('2026-02-29'), false);
  assert.equal(isValidIsoDate('2024-02-29'), true);
  assert.equal(isValidIsoDate('03/18/2026'), false);
});

test('formatCents supports standard and ASCII-safe PDF modes', () => {
  assert.equal(formatCents(351955, 'USD'), '$3,519.55');
  assert.equal(formatCents(-12500, 'USD'), '-$125.00');
  assert.equal(formatCents(0, 'USD'), '$0.00');
  assert.equal(formatCents(150000, 'EUR', true), 'EUR 1,500.00');
  assert.equal(formatCents(250000, 'GBP', true), 'GBP 2,500.00');
  assert.equal(formatCents(500000, 'VND', true), 'VND 5,000');
  assert.equal(formatCents(500000, 'VND', false), '5,000 ₫');
});

test('row manipulation helpers preserve immutability and bounds', () => {
  const form = createSampleForm();
  const added = addEntryRow(form.entries, 'new-1');
  assert.equal(added.length, form.entries.length + 1);
  assert.equal(added[added.length - 1].id, 'new-1');

  const removed = removeEntryRow(added, 'new-1');
  assert.equal(removed.length, form.entries.length);

  const movedDown = moveEntryRow(form.entries, 0, 1);
  assert.equal(movedDown[0].id, form.entries[1].id);
  assert.equal(movedDown[1].id, form.entries[0].id);

  // Out-of-bounds move is a safe no-op copy
  const topNoop = moveEntryRow(form.entries, 0, -1);
  assert.equal(topNoop[0].id, form.entries[0].id);
});

test('validateRegisterForm reports errors and warnings accurately', () => {
  const sample = createSampleForm();
  const sampleSummary = computeLedgerSummary(sample.openingBalance, sample.entries);
  const sampleRecon = computeReconciliation(sample.statementBalance, sampleSummary);
  assert.deepEqual(validateRegisterForm(sample, sampleRecon), []);

  // Unbalanced produces a warning, not a blocking error
  const offRecon = computeReconciliation('3000.00', sampleSummary);
  const offIssues = validateRegisterForm(sample, offRecon);
  assert.equal(offIssues.length, 1);
  assert.equal(offIssues[0].severity, 'warning');
  assert.equal(offIssues[0].code, 'warnUnbalanced');

  // Empty account name + invalid blank pages
  const blankBad = createSampleForm();
  blankBad.mode = 'blank';
  blankBad.accountName = '   ';
  blankBad.blank.pages = 11;
  const blankIssues = validateRegisterForm(blankBad, sampleRecon);
  assert.ok(blankIssues.some((i) => i.code === 'errAccountName'));
  assert.ok(blankIssues.some((i) => i.code === 'errBlankPages'));
});

test('blank printable pack estimates sensible row counts and template ratios sum to 1', () => {
  const portraitLetter = getPaperDimensions('letter', 'portrait');
  const landscapeLetter = getPaperDimensions('letter', 'landscape');
  assert.equal(portraitLetter.widthPt, 612);
  assert.equal(landscapeLetter.widthPt, 792);

  const compactRows = estimateBlankRowsPerPage('letter', 'portrait', 'compact', false, true);
  const standardRows = estimateBlankRowsPerPage('letter', 'portrait', 'standard', true, true);
  const largeRows = estimateBlankRowsPerPage('letter', 'portrait', 'large', true, true);
  assert.ok(compactRows > standardRows);
  assert.ok(standardRows > largeRows);
  assert.ok(largeRows >= 6);

  for (const [, cols] of Object.entries(BLANK_TEMPLATE_COLUMNS)) {
    const ratioSum = cols.reduce((acc, c) => acc + c.widthRatio, 0);
    assert.ok(Math.abs(ratioSum - 1) < 1e-6);
  }
});

test('sanitizeWinAnsi handles Vietnamese, punctuation, and symbols cleanly', () => {
  assert.equal(
    sanitizeWinAnsi('Tài khoản Điện nước — Tháng 03/2026 ✓ “Đủ”'),
    'Tai khoan Dien nuoc - Thang 03/2026 Y "Du"',
  );
  assert.equal(sanitizeWinAnsi('−$125.00 • 500₫'), '-$125.00 * 500VND');
  assert.equal(sanitizeOutputFilename('Tài khoản #1 / Tháng 03', 'fallback'), 'tai-khoan-1-thang-03');
  assert.equal(sanitizeOutputFilename('!!!', 'fallback'), 'fallback');
});

test('escapeCsvCell and buildLedgerCsv prevent formula injection and preserve running balances', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+1+2'), "'+1+2");
  assert.equal(escapeCsvCell('@cmd'), "'@cmd");
  assert.equal(escapeCsvCell('-125.00'), '-125.00');
  assert.equal(escapeCsvCell('Cafe, "North"'), '"Cafe, ""North"""');

  const form = createSampleForm();
  const summary = computeLedgerSummary(form.openingBalance, form.entries);
  const csv = buildLedgerCsv(summary, EN_CATEGORIES, {
    ref: 'Ref #',
    date: 'Date',
    payee: 'Payee',
    category: 'Category',
    cleared: 'Cleared',
    payment: 'Payment',
    deposit: 'Deposit',
    balance: 'Balance',
    openingBalance: 'Opening Balance',
    yes: 'Yes',
    no: 'No',
  });

  const lines = csv.split('\r\n');
  assert.equal(lines.length, form.entries.length + 2); // header + opening + 10 entries
  assert.ok(lines[0].startsWith('Ref #,Date,Payee'));
  assert.ok(lines[1].endsWith(',2450.00'));
  assert.ok(lines[lines.length - 1].endsWith(',3519.55'));
});

test('buildSummaryText includes account, totals, and balanced reconciliation status', () => {
  const form = createSampleForm();
  const summary = computeLedgerSummary(form.openingBalance, form.entries);
  const recon = computeReconciliation(form.statementBalance, summary);
  const text = buildSummaryText(form, summary, recon, {
    title: 'Checkbook Summary',
    account: 'Account',
    period: 'Period',
    openingBalance: 'Opening',
    totalDeposits: 'Deposits',
    totalPayments: 'Payments',
    endingBalance: 'Ending',
    statementBalance: 'Statement',
    outstandingDeposits: '+ Outstanding Deposits',
    outstandingChecks: '- Outstanding Checks',
    adjustedStatement: 'Adjusted',
    difference: 'Diff',
    balanced: 'Balanced',
    unbalanced: 'Out of balance',
    entriesCount: 'Transactions',
  });

  assert.ok(text.includes('Household Checking'));
  assert.ok(text.includes('$3,519.55'));
  assert.ok(text.includes('$0.00 (Balanced)'));
});
