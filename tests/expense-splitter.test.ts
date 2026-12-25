import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  buildSettlementCsv,
  calculateSettlement,
  canRemoveParticipant,
  DEFAULT_TRIP,
  dollarsToCents,
  escapeCsvCell,
  formatPlainTextSummary,
  LIMITS,
  splitCentsEvenly,
  validateExpenseInput,
  validateParticipantName,
  type SettlementResult,
  type TripInput,
} from '../src/apps/expense-splitter/split.ts';

function verifyTransfersSettleToZero(result: SettlementResult): void {
  const remaining = new Map<string, number>();
  for (const b of result.balances) {
    remaining.set(b.participantId, b.netBalanceCents);
  }
  assert.equal(result.sumSharesCents, result.totalSpentCents);
  assert.equal(result.sumNetBalancesCents, 0);

  for (const t of result.transfers) {
    assert.ok(t.amountCents > 0, `transfer amount must be positive, got ${t.amountCents}`);
    remaining.set(t.fromId, (remaining.get(t.fromId) ?? 0) + t.amountCents);
    remaining.set(t.toId, (remaining.get(t.toId) ?? 0) - t.amountCents);
  }

  for (const [id, net] of remaining.entries()) {
    assert.equal(net, 0, `balance for ${id} did not settle to 0 (got ${net})`);
  }
}

test('default worked example: $420 trip settles in 2 transfers', () => {
  const res = calculateSettlement(DEFAULT_TRIP);
  if (!res.ok) assert.fail(res.error);

  const { data } = res;
  assert.equal(data.totalSpentCents, 42000);
  assert.equal(data.totalSpent, 420);
  assert.equal(data.averagePerPersonCents, 14000);
  assert.equal(data.isSettled, false);

  const byName = new Map(data.balances.map((b) => [b.name, b]));
  assert.equal(byName.get('Alice')?.totalPaidCents, 30000);
  assert.equal(byName.get('Alice')?.totalShareCents, 14000);
  assert.equal(byName.get('Alice')?.netBalanceCents, 16000);

  assert.equal(byName.get('Bob')?.totalPaidCents, 9000);
  assert.equal(byName.get('Bob')?.totalShareCents, 14000);
  assert.equal(byName.get('Bob')?.netBalanceCents, -5000);

  assert.equal(byName.get('Cara')?.totalPaidCents, 3000);
  assert.equal(byName.get('Cara')?.totalShareCents, 14000);
  assert.equal(byName.get('Cara')?.netBalanceCents, -11000);

  assert.equal(data.transfers.length, 2);
  assert.deepEqual(
    data.transfers.map((t) => ({ from: t.fromName, to: t.toName, amount: t.amount })),
    [
      { from: 'Cara', to: 'Alice', amount: 110 },
      { from: 'Bob', to: 'Alice', amount: 50 },
    ],
  );

  verifyTransfersSettleToZero(data);
});

test('indivisible cent split: $10.00 / 3 distributes exact 1000 cents', () => {
  const shares = splitCentsEvenly(1000, ['p1', 'p2', 'p3']);
  assert.deepEqual(shares, [334, 333, 333]);
  assert.equal(
    shares.reduce((a, b) => a + b, 0),
    1000,
  );

  const trip: TripInput = {
    participants: [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
      { id: 'p3', name: 'Cara' },
    ],
    expenses: [
      {
        id: 'e1',
        description: 'Snacks',
        amount: 10,
        payerId: 'p1',
        participantIds: ['p1', 'p2', 'p3'],
      },
    ],
  };

  const res = calculateSettlement(trip);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.totalSpentCents, 1000);
  assert.equal(res.data.balances[0].totalShareCents, 334);
  assert.equal(res.data.balances[1].totalShareCents, 333);
  assert.equal(res.data.balances[2].totalShareCents, 333);
  assert.equal(res.data.balances[0].netBalanceCents, 666);
  assert.equal(res.data.balances[1].netBalanceCents, -333);
  assert.equal(res.data.balances[2].netBalanceCents, -333);

  verifyTransfersSettleToZero(res.data);
});

test('dollarsToCents avoids common IEEE-754 rounding errors', () => {
  assert.equal(dollarsToCents(19.99), 1999);
  assert.equal(dollarsToCents(0.1 + 0.2), 30);
  assert.equal(dollarsToCents(100.05), 10005);
  assert.equal(dollarsToCents(0.01), 1);
});

test('subset splits charge only selected participants and are deterministic', () => {
  const trip: TripInput = {
    participants: [
      { id: 'p-a', name: 'Alice' },
      { id: 'p-b', name: 'Bob' },
      { id: 'p-c', name: 'Cara' },
    ],
    expenses: [
      {
        id: 'e-coffee',
        description: 'Specialty coffee',
        amount: 12,
        payerId: 'p-a',
        participantIds: ['p-c', 'p-b'],
      },
    ],
  };

  const res = calculateSettlement(trip);
  if (!res.ok) assert.fail(res.error);

  const byId = new Map(res.data.balances.map((b) => [b.participantId, b]));
  assert.equal(byId.get('p-a')?.totalPaidCents, 1200);
  assert.equal(byId.get('p-a')?.totalShareCents, 0);
  assert.equal(byId.get('p-a')?.netBalanceCents, 1200);
  assert.equal(byId.get('p-b')?.totalShareCents, 600);
  assert.equal(byId.get('p-c')?.totalShareCents, 600);

  // Canonical order matches trip.participants order
  assert.deepEqual(res.data.expenses[0].participantIds, ['p-b', 'p-c']);
  verifyTransfersSettleToZero(res.data);
});

test('already-settled group produces zero transfers', () => {
  const equalTrip: TripInput = {
    participants: [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
    ],
    expenses: [
      { id: 'e1', description: 'Lunch', amount: 40, payerId: 'p1', participantIds: ['p1', 'p2'] },
      { id: 'e2', description: 'Taxi', amount: 40, payerId: 'p2', participantIds: ['p1', 'p2'] },
    ],
  };

  const res = calculateSettlement(equalTrip);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.data.isSettled, true);
  assert.equal(res.data.transfers.length, 0);
  verifyTransfersSettleToZero(res.data);

  const emptyExpensesRes = calculateSettlement({
    participants: equalTrip.participants,
    expenses: [],
  });
  if (!emptyExpensesRes.ok) assert.fail(emptyExpensesRes.error);
  assert.equal(emptyExpensesRes.data.totalSpentCents, 0);
  assert.equal(emptyExpensesRes.data.transfers.length, 0);
  assert.equal(emptyExpensesRes.data.isSettled, true);
});

test('greedy settlement handles 5-person offsetting balances in <= N-1 transfers', () => {
  const trip: TripInput = {
    participants: [
      { id: '1', name: 'A' },
      { id: '2', name: 'B' },
      { id: '3', name: 'C' },
      { id: '4', name: 'D' },
      { id: '5', name: 'E' },
    ],
    expenses: [
      { id: 'e1', description: 'Cabin', amount: 500, payerId: '1', participantIds: ['1', '2', '3', '4', '5'] },
      { id: 'e2', description: 'Groceries', amount: 123.45, payerId: '2', participantIds: ['1', '2', '3', '4', '5'] },
      { id: 'e3', description: 'Kayaks', amount: 85.99, payerId: '3', participantIds: ['2', '3', '4'] },
      { id: 'e4', description: 'Fuel', amount: 64.01, payerId: '4', participantIds: ['1', '4', '5'] },
    ],
  };

  const res = calculateSettlement(trip);
  if (!res.ok) assert.fail(res.error);
  assert.ok(res.data.transfers.length <= trip.participants.length - 1);
  verifyTransfersSettleToZero(res.data);
});

test('validation rejects negative, zero, empty, duplicate, and out-of-range inputs', () => {
  const emptyGroup = calculateSettlement({ participants: [], expenses: [] });
  assert.equal(emptyGroup.ok, false);
  if (!emptyGroup.ok) assert.equal(emptyGroup.error, 'noParticipants');

  const dupMember = calculateSettlement({
    participants: [
      { id: 'p1', name: 'Alice' },
      { id: 'p1', name: 'Bob' },
    ],
    expenses: [],
  });
  assert.equal(dupMember.ok, false);
  if (!dupMember.ok) assert.equal(dupMember.error, 'duplicateParticipantId');

  const negAmount = validateExpenseInput(
    { description: 'Coffee', amount: -5, payerId: 'p-alice', participantIds: ['p-alice'] },
    DEFAULT_TRIP.participants,
    0,
  );
  assert.equal(negAmount.ok, false);
  if (!negAmount.ok) assert.equal(negAmount.error, 'amountOutOfRange');

  const zeroAmount = validateExpenseInput(
    { description: 'Coffee', amount: 0, payerId: 'p-alice', participantIds: ['p-alice'] },
    DEFAULT_TRIP.participants,
    0,
  );
  assert.equal(zeroAmount.ok, false);
  if (!zeroAmount.ok) assert.equal(zeroAmount.error, 'amountOutOfRange');

  const nanAmount = validateExpenseInput(
    { description: 'Coffee', amount: Number.NaN, payerId: 'p-alice', participantIds: ['p-alice'] },
    DEFAULT_TRIP.participants,
    0,
  );
  assert.equal(nanAmount.ok, false);
  if (!nanAmount.ok) assert.equal(nanAmount.error, 'invalidAmount');

  const overMaxAmount = validateExpenseInput(
    {
      description: 'Yacht',
      amount: LIMITS.maxAmount + 1,
      payerId: 'p-alice',
      participantIds: ['p-alice'],
    },
    DEFAULT_TRIP.participants,
    0,
  );
  assert.equal(overMaxAmount.ok, false);
  if (!overMaxAmount.ok) assert.equal(overMaxAmount.error, 'amountOutOfRange');

  const emptyDesc = validateExpenseInput(
    { description: '   ', amount: 10, payerId: 'p-alice', participantIds: ['p-alice'] },
    DEFAULT_TRIP.participants,
    0,
  );
  assert.equal(emptyDesc.ok, false);
  if (!emptyDesc.ok) assert.equal(emptyDesc.error, 'emptyExpenseDescription');

  const emptySplit = validateExpenseInput(
    { description: 'Coffee', amount: 10, payerId: 'p-alice', participantIds: [] },
    DEFAULT_TRIP.participants,
    0,
  );
  assert.equal(emptySplit.ok, false);
  if (!emptySplit.ok) assert.equal(emptySplit.error, 'noExpenseParticipants');

  const badPayer = validateExpenseInput(
    { description: 'Coffee', amount: 10, payerId: 'ghost', participantIds: ['p-alice'] },
    DEFAULT_TRIP.participants,
    0,
  );
  assert.equal(badPayer.ok, false);
  if (!badPayer.ok) assert.equal(badPayer.error, 'invalidPayer');

  const badParticipant = validateExpenseInput(
    { description: 'Coffee', amount: 10, payerId: 'p-alice', participantIds: ['ghost'] },
    DEFAULT_TRIP.participants,
    0,
  );
  assert.equal(badParticipant.ok, false);
  if (!badParticipant.ok) assert.equal(badParticipant.error, 'invalidExpenseParticipant');

  const dupName = validateParticipantName(' alice ', DEFAULT_TRIP.participants);
  assert.equal(dupName.ok, false);
  if (!dupName.ok) assert.equal(dupName.error, 'duplicateParticipantName');

  const emptyName = validateParticipantName('   ', DEFAULT_TRIP.participants);
  assert.equal(emptyName.ok, false);
  if (!emptyName.ok) assert.equal(emptyName.error, 'emptyParticipantName');

  const removePayer = canRemoveParticipant('p-alice', DEFAULT_TRIP);
  assert.equal(removePayer.ok, false);
  if (!removePayer.ok) assert.equal(removePayer.error, 'participantIsPayer');

  const soleSplitTrip: TripInput = {
    participants: [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
    ],
    expenses: [
      { id: 'e1', description: 'Ticket', amount: 25, payerId: 'p1', participantIds: ['p2'] },
    ],
  };
  const removeSole = canRemoveParticipant('p2', soleSplitTrip);
  assert.equal(removeSole.ok, false);
  if (!removeSole.ok) assert.equal(removeSole.error, 'participantIsLastInExpense');
});

test('RFC-4180 CSV escaping and summary formatter work properly', () => {
  assert.equal(escapeCsvCell('Hotel'), 'Hotel');
  assert.equal(escapeCsvCell('Dinner, wine'), '"Dinner, wine"');
  assert.equal(escapeCsvCell('Bob "Bobby"'), '"Bob ""Bobby"""');
  assert.equal(escapeCsvCell('Line 1\nLine 2'), '"Line 1\nLine 2"');
  assert.equal(escapeCsvCell('Line 1\r\nLine 2'), '"Line 1\r\nLine 2"');

  const trip: TripInput = {
    participants: [
      { id: 'p1', name: 'Alice, Jr.' },
      { id: 'p2', name: 'Bob "B"' },
    ],
    expenses: [
      {
        id: 'e1',
        description: 'Pizza, beer\n& tip',
        amount: 50,
        payerId: 'p1',
        participantIds: ['p1', 'p2'],
      },
    ],
  };

  const res = calculateSettlement(trip);
  if (!res.ok) assert.fail(res.error);

  const csv = buildSettlementCsv(res.data, {
    sectionBalances: 'Balances',
    sectionTransfers: 'Transfers',
    sectionExpenses: 'Expenses',
    person: 'Person',
    totalPaid: 'Paid',
    totalShare: 'Share',
    netBalance: 'Net',
    from: 'From',
    to: 'To',
    amount: 'Amount',
    description: 'Description',
    paidBy: 'Paid by',
    splitAmong: 'Split among',
  });

  assert.ok(csv.includes('\r\n'));
  assert.ok(csv.includes('"Alice, Jr."'));
  assert.ok(csv.includes('"Bob ""B"""'));
  assert.ok(csv.includes('"Pizza, beer\n& tip"'));
  assert.ok(csv.includes('25.00'));
  assert.ok(csv.includes('-25.00'));

  const text = formatPlainTextSummary(res.data, {
    title: 'Settlement plan',
    totalSpent: 'Total spent',
    transfersNeeded: 'Transfers needed',
    settled: 'All settled',
    transfersHeading: 'Who pays whom',
    balancesHeading: 'Balances',
    paidLabel: 'Paid',
    shareLabel: 'Share',
    paysWord: 'pays',
  });

  assert.ok(text.includes('Total spent: 50.00'));
  assert.ok(text.includes('Transfers needed: 1'));
  assert.ok(text.includes('Bob "B" pays Alice, Jr.: 25.00'));
});

test('escapeCsvCell quotes the cell delimiter, not only a comma', () => {
  assert.equal(escapeCsvCell('a;b', ';'), '"a;b"');
  assert.equal(escapeCsvCell('a,b', ';'), 'a,b');
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell('a;b'), 'a;b');
});

test('CSV follows the locale layout: semicolon fields and decimal commas', () => {
  const res = calculateSettlement(DEFAULT_TRIP);
  assert.ok(res.ok);
  const labels = {
    sectionBalances: 'Balances',
    sectionTransfers: 'Transfers',
    sectionExpenses: 'Expenses',
    person: 'Person',
    totalPaid: 'Paid',
    totalShare: 'Share',
    netBalance: 'Net',
    from: 'From',
    to: 'To',
    amount: 'Amount',
    description: 'Description',
    paidBy: 'Paid by',
    splitAmong: 'Split among',
  };
  const lines = buildSettlementCsv(res.data, labels, { delimiter: ';', decimal: ',' }).split('\r\n');
  assert.equal(lines[2], 'Alice;300,00;140,00;160,00');
  assert.ok(lines.includes('Bob;90,00;140,00;-50,00'));
  assert.ok(lines.includes('Cara;Alice;110,00'));
  assert.ok(lines.includes('Hotel;300,00;Alice;"Alice; Bob; Cara"'));
});

test('CSV keeps the comma layout unless another layout is asked for', () => {
  const res = calculateSettlement(DEFAULT_TRIP);
  assert.ok(res.ok);
  const labels = {
    sectionBalances: 'Balances',
    sectionTransfers: 'Transfers',
    sectionExpenses: 'Expenses',
    person: 'Person',
    totalPaid: 'Paid',
    totalShare: 'Share',
    netBalance: 'Net',
    from: 'From',
    to: 'To',
    amount: 'Amount',
    description: 'Description',
    paidBy: 'Paid by',
    splitAmong: 'Split among',
  };
  const lines = buildSettlementCsv(res.data, labels).split('\r\n');
  assert.equal(lines[2], 'Alice,300.00,140.00,160.00');
  assert.ok(lines.includes('Hotel,300.00,Alice,Alice; Bob; Cara'));
});

test('CSV export keeps typed text from running as a spreadsheet formula', () => {
  const res = calculateSettlement({
    participants: [
      { id: 'p1', name: '=1+1' },
      { id: 'p2', name: 'Ann-Marie' },
    ],
    expenses: [
      { id: 'e1', description: '@SUM(A1)', amount: 10, payerId: 'p2', participantIds: ['p1', 'p2'] },
      { id: 'e2', description: '-2+3', amount: 2, payerId: 'p2', participantIds: ['p1'] },
    ],
  });
  assert.ok(res.ok);
  const labels = {
    sectionBalances: 'Balances',
    sectionTransfers: 'Transfers',
    sectionExpenses: 'Expenses',
    person: 'Person',
    totalPaid: 'Paid',
    totalShare: 'Share',
    netBalance: 'Net',
    from: 'From',
    to: 'To',
    amount: 'Amount',
    description: 'Description',
    paidBy: 'Paid by',
    splitAmong: 'Split among',
  };
  const lines = buildSettlementCsv(res.data, labels).split('\r\n');
  // Negative money stays a number; only typed text gets the apostrophe.
  assert.equal(lines[2], "'=1+1,0.00,7.00,-7.00");
  assert.ok(lines.includes("'=1+1,Ann-Marie,7.00"));
  assert.ok(lines.includes("'@SUM(A1),10.00,Ann-Marie,'=1+1; Ann-Marie"));
  assert.ok(lines.includes("'-2+3,2.00,Ann-Marie,'=1+1"));
});

test('participant names that look the same on screen count as duplicates', () => {
  const existing = [{ id: 'p1', name: 'Jos\u00e9 Lee' }];
  for (const lookalike of ['Jose\u0301 Lee', 'jos\u00e9   lee', 'Jos\u00e9\u00a0Lee']) {
    const res = validateParticipantName(lookalike, existing);
    assert.deepEqual(res, { ok: false, error: 'duplicateParticipantName' }, lookalike);
  }
  assert.deepEqual(validateParticipantName('  Ann   Lee ', existing), { ok: true, data: 'Ann Lee' });
  // Boundary: the length limit applies after spaces are collapsed.
  const atLimit = 'a'.repeat(LIMITS.maxNameLength - 2);
  assert.equal(validateParticipantName(atLimit + '    b', existing).ok, true);
  assert.equal(validateParticipantName(atLimit + 'bbb', existing).ok, false);
});

test('copy does not promise the fewest transfers, which the greedy plan cannot guarantee', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f'];
  const res = calculateSettlement({
    participants: names.map((id) => ({ id, name: id })),
    // +5, +4 against -4, -3, -2: the best plan needs 3 transfers, greedy uses 4.
    expenses: [
      { id: '1', description: 'x', amount: 4, payerId: 'a', participantIds: ['c'] },
      { id: '2', description: 'x', amount: 1, payerId: 'a', participantIds: ['d'] },
      { id: '3', description: 'x', amount: 2, payerId: 'b', participantIds: ['d'] },
      { id: '4', description: 'x', amount: 2, payerId: 'b', participantIds: ['e'] },
    ],
  });
  assert.ok(res.ok);
  assert.equal(res.data.transfers.length, 4);
  verifyTransfersSettleToZero(res.data);

  const dir = new URL('../src/apps/expense-splitter/locales/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const text = readFileSync(new URL(file, dir), 'utf8');
    assert.doesNotMatch(
      text,
      /minimum transfers|fewest|toi gian chuyen khoan|ít lần chuyển khoản nhất|tối giản|m\u00ednimas transferencias|\u6700\u5c11|transferts minimum|m\u00ednimo de transfer|minimo di bonifici/i,
      file,
    );
  }
});
