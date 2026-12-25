import type { CsvLayout } from '../../lib/i18n/format.ts';

export type Participant = {
  id: string;
  name: string;
};

export type Expense = {
  id: string;
  description: string;
  amount: number;
  payerId: string;
  participantIds: string[];
};

export type TripInput = {
  participants: Participant[];
  expenses: Expense[];
};

export type ExpenseShare = {
  participantId: string;
  shareCents: number;
  share: number;
};

export type ResolvedExpense = {
  id: string;
  description: string;
  amountCents: number;
  amount: number;
  payerId: string;
  payerName: string;
  participantIds: string[];
  participantNames: string[];
  shares: ExpenseShare[];
};

export type MemberSummary = {
  participantId: string;
  name: string;
  totalPaidCents: number;
  totalPaid: number;
  totalShareCents: number;
  totalShare: number;
  netBalanceCents: number;
  netBalance: number;
};

export type Transfer = {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amountCents: number;
  amount: number;
};

export type SettlementResult = {
  totalSpentCents: number;
  totalSpent: number;
  averagePerPersonCents: number;
  averagePerPerson: number;
  expenses: ResolvedExpense[];
  balances: MemberSummary[];
  transfers: Transfer[];
  isSettled: boolean;
  sumSharesCents: number;
  sumNetBalancesCents: number;
};

export type SplitErrorCode =
  | 'noParticipants'
  | 'tooManyParticipants'
  | 'emptyParticipantName'
  | 'duplicateParticipantName'
  | 'duplicateParticipantId'
  | 'participantNameTooLong'
  | 'participantIsPayer'
  | 'participantIsLastInExpense'
  | 'tooManyExpenses'
  | 'emptyExpenseDescription'
  | 'expenseDescriptionTooLong'
  | 'invalidAmount'
  | 'amountOutOfRange'
  | 'invalidPayer'
  | 'noExpenseParticipants'
  | 'invalidExpenseParticipant'
  | 'duplicateExpenseId';

export type SplitResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: SplitErrorCode };

export const LIMITS = {
  maxParticipants: 50,
  maxExpenses: 200,
  maxNameLength: 60,
  maxDescriptionLength: 100,
  minAmount: 0.01,
  maxAmount: 1_000_000,
  minAmountCents: 1,
  maxAmountCents: 100_000_000,
} as const;

export const DEFAULT_TRIP: TripInput = {
  participants: [
    { id: 'p-alice', name: 'Alice' },
    { id: 'p-bob', name: 'Bob' },
    { id: 'p-cara', name: 'Cara' },
  ],
  expenses: [
    {
      id: 'e-hotel',
      description: 'Hotel',
      amount: 300,
      payerId: 'p-alice',
      participantIds: ['p-alice', 'p-bob', 'p-cara'],
    },
    {
      id: 'e-dinner',
      description: 'Dinner',
      amount: 90,
      payerId: 'p-bob',
      participantIds: ['p-alice', 'p-bob', 'p-cara'],
    },
    {
      id: 'e-coffee',
      description: 'Coffee',
      amount: 30,
      payerId: 'p-cara',
      participantIds: ['p-alice', 'p-bob', 'p-cara'],
    },
  ],
};

export function dollarsToCents(amount: number): number {
  const sign = amount < 0 ? -1 : 1;
  return sign * Math.round((Math.abs(amount) + Number.EPSILON) * 100);
}

export function centsToDollars(cents: number): number {
  return cents / 100;
}

/**
 * Splits an integer cent amount across participants so the resulting shares
 * sum to exactly `amountCents`. Remainder cents are assigned one each to the
 * earliest participants in the deterministic ordered list.
 */
export function splitCentsEvenly(amountCents: number, orderedParticipantIds: string[]): number[] {
  const count = orderedParticipantIds.length;
  if (count === 0) return [];
  const base = Math.floor(amountCents / count);
  const remainder = amountCents - base * count;
  return orderedParticipantIds.map((_, index) => (index < remainder ? base + 1 : base));
}

/** NFC form with single spaces, so names that look the same on screen compare equal. */
function cleanName(name: string): string {
  return name.normalize('NFC').replace(/\s+/g, ' ').trim();
}

export function validateParticipantName(
  rawName: string,
  existing: Participant[],
): SplitResult<string> {
  const name = cleanName(rawName);
  if (!name) return { ok: false, error: 'emptyParticipantName' };
  if (name.length > LIMITS.maxNameLength) {
    return { ok: false, error: 'participantNameTooLong' };
  }
  if (existing.length >= LIMITS.maxParticipants) {
    return { ok: false, error: 'tooManyParticipants' };
  }
  const normalized = name.toLocaleLowerCase();
  if (existing.some((p) => cleanName(p.name).toLocaleLowerCase() === normalized)) {
    return { ok: false, error: 'duplicateParticipantName' };
  }
  return { ok: true, data: name };
}

export function validateExpenseInput(
  raw: {
    description: string;
    amount: number;
    payerId: string;
    participantIds: string[];
  },
  participants: Participant[],
  currentExpenseCount: number,
): SplitResult<{
  description: string;
  amount: number;
  amountCents: number;
  payerId: string;
  participantIds: string[];
}> {
  if (currentExpenseCount >= LIMITS.maxExpenses) {
    return { ok: false, error: 'tooManyExpenses' };
  }
  const description = raw.description.trim();
  if (!description) return { ok: false, error: 'emptyExpenseDescription' };
  if (description.length > LIMITS.maxDescriptionLength) {
    return { ok: false, error: 'expenseDescriptionTooLong' };
  }
  if (!Number.isFinite(raw.amount)) {
    return { ok: false, error: 'invalidAmount' };
  }
  if (raw.amount < LIMITS.minAmount || raw.amount > LIMITS.maxAmount) {
    return { ok: false, error: 'amountOutOfRange' };
  }
  const amountCents = dollarsToCents(raw.amount);
  if (amountCents < LIMITS.minAmountCents || amountCents > LIMITS.maxAmountCents) {
    return { ok: false, error: 'amountOutOfRange' };
  }
  const validIds = new Set(participants.map((p) => p.id));
  if (!validIds.has(raw.payerId)) {
    return { ok: false, error: 'invalidPayer' };
  }
  const selectedSet = new Set(raw.participantIds);
  for (const id of selectedSet) {
    if (!validIds.has(id)) {
      return { ok: false, error: 'invalidExpenseParticipant' };
    }
  }
  const orderedIds = participants.filter((p) => selectedSet.has(p.id)).map((p) => p.id);
  if (orderedIds.length === 0) {
    return { ok: false, error: 'noExpenseParticipants' };
  }
  return {
    ok: true,
    data: {
      description,
      amount: centsToDollars(amountCents),
      amountCents,
      payerId: raw.payerId,
      participantIds: orderedIds,
    },
  };
}

/**
 * Checks whether a participant can be removed cleanly without orphaning
 * expenses they paid or leaving an expense with zero split participants.
 */
export function canRemoveParticipant(
  participantId: string,
  trip: TripInput,
): SplitResult<true> {
  if (trip.participants.length <= 1) {
    return { ok: false, error: 'noParticipants' };
  }
  if (trip.expenses.some((e) => e.payerId === participantId)) {
    return { ok: false, error: 'participantIsPayer' };
  }
  if (
    trip.expenses.some((e) => {
      const unique = new Set(e.participantIds);
      return unique.size === 1 && unique.has(participantId);
    })
  ) {
    return { ok: false, error: 'participantIsLastInExpense' };
  }
  return { ok: true, data: true };
}

/**
 * Computes cent-exact balances and a greedy settlement plan of at most N - 1 transfers
 * by repeatedly pairing the largest creditor with the largest debtor.
 */
export function calculateSettlement(input: TripInput): SplitResult<SettlementResult> {
  if (input.participants.length === 0) {
    return { ok: false, error: 'noParticipants' };
  }
  if (input.participants.length > LIMITS.maxParticipants) {
    return { ok: false, error: 'tooManyParticipants' };
  }
  if (input.expenses.length > LIMITS.maxExpenses) {
    return { ok: false, error: 'tooManyExpenses' };
  }

  const participantMap = new Map<string, Participant>();
  for (const participant of input.participants) {
    const trimmedName = participant.name.trim();
    if (!trimmedName) {
      return { ok: false, error: 'emptyParticipantName' };
    }
    if (trimmedName.length > LIMITS.maxNameLength) {
      return { ok: false, error: 'participantNameTooLong' };
    }
    if (participantMap.has(participant.id)) {
      return { ok: false, error: 'duplicateParticipantId' };
    }
    participantMap.set(participant.id, { id: participant.id, name: trimmedName });
  }

  const paidCents = new Map<string, number>();
  const shareCents = new Map<string, number>();
  for (const p of input.participants) {
    paidCents.set(p.id, 0);
    shareCents.set(p.id, 0);
  }

  const seenExpenseIds = new Set<string>();
  const resolvedExpenses: ResolvedExpense[] = [];
  let totalSpentCents = 0;

  for (const expense of input.expenses) {
    if (seenExpenseIds.has(expense.id)) {
      return { ok: false, error: 'duplicateExpenseId' };
    }
    seenExpenseIds.add(expense.id);

    const validated = validateExpenseInput(
      {
        description: expense.description,
        amount: expense.amount,
        payerId: expense.payerId,
        participantIds: expense.participantIds,
      },
      input.participants,
      0,
    );
    if (!validated.ok) return validated;

    const { description, amountCents, payerId, participantIds } = validated.data;
    const shareValues = splitCentsEvenly(amountCents, participantIds);
    const shares: ExpenseShare[] = participantIds.map((pid, idx) => ({
      participantId: pid,
      shareCents: shareValues[idx],
      share: centsToDollars(shareValues[idx]),
    }));

    totalSpentCents += amountCents;
    paidCents.set(payerId, (paidCents.get(payerId) ?? 0) + amountCents);
    for (const item of shares) {
      shareCents.set(item.participantId, (shareCents.get(item.participantId) ?? 0) + item.shareCents);
    }

    const payer = participantMap.get(payerId)!;
    resolvedExpenses.push({
      id: expense.id,
      description,
      amountCents,
      amount: centsToDollars(amountCents),
      payerId,
      payerName: payer.name,
      participantIds,
      participantNames: participantIds.map((pid) => participantMap.get(pid)!.name),
      shares,
    });
  }

  const balances: MemberSummary[] = input.participants.map((p) => {
    const clean = participantMap.get(p.id)!;
    const paid = paidCents.get(p.id) ?? 0;
    const share = shareCents.get(p.id) ?? 0;
    const net = paid - share;
    return {
      participantId: clean.id,
      name: clean.name,
      totalPaidCents: paid,
      totalPaid: centsToDollars(paid),
      totalShareCents: share,
      totalShare: centsToDollars(share),
      netBalanceCents: net,
      netBalance: centsToDollars(net),
    };
  });

  const sumSharesCents = balances.reduce((acc, row) => acc + row.totalShareCents, 0);
  const sumNetBalancesCents = balances.reduce((acc, row) => acc + row.netBalanceCents, 0);

  // Greedy settlement (short, not always the fewest transfers): always match largest creditor and debtor.
  const creditors = balances
    .filter((b) => b.netBalanceCents > 0)
    .map((b) => ({ id: b.participantId, name: b.name, remaining: b.netBalanceCents }));
  const debtors = balances
    .filter((b) => b.netBalanceCents < 0)
    .map((b) => ({ id: b.participantId, name: b.name, remaining: -b.netBalanceCents }));

  const transfers: Transfer[] = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.remaining - a.remaining || a.id.localeCompare(b.id));
    debtors.sort((a, b) => b.remaining - a.remaining || a.id.localeCompare(b.id));

    const creditor = creditors[0];
    const debtor = debtors[0];
    const payment = Math.min(creditor.remaining, debtor.remaining);

    transfers.push({
      fromId: debtor.id,
      fromName: debtor.name,
      toId: creditor.id,
      toName: creditor.name,
      amountCents: payment,
      amount: centsToDollars(payment),
    });

    creditor.remaining -= payment;
    debtor.remaining -= payment;

    if (creditor.remaining === 0) creditors.shift();
    if (debtor.remaining === 0) debtors.shift();
  }

  const averagePerPersonCents = Math.round(totalSpentCents / input.participants.length);

  return {
    ok: true,
    data: {
      totalSpentCents,
      totalSpent: centsToDollars(totalSpentCents),
      averagePerPersonCents,
      averagePerPerson: centsToDollars(averagePerPersonCents),
      expenses: resolvedExpenses,
      balances,
      transfers,
      isSettled: transfers.length === 0,
      sumSharesCents,
      sumNetBalancesCents,
    },
  };
}

/**
 * Escapes a single CSV field following RFC-4180 rules.
 */
export const DEFAULT_CSV_LAYOUT: CsvLayout = { delimiter: ',', decimal: '.' };

/** Quotes a cell that holds the field delimiter, a double quote or a line break (RFC-4180). */
export function escapeCsvCell(value: string | number, delimiter: string = ','): string {
  const str = String(value);
  if (str.includes(delimiter) || /["\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

/** Stops a spreadsheet from running typed text as a formula when the CSV is opened. */
function csvText(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export type CsvLabels = {
  sectionBalances: string;
  sectionTransfers: string;
  sectionExpenses: string;
  person: string;
  totalPaid: string;
  totalShare: string;
  netBalance: string;
  from: string;
  to: string;
  amount: string;
  description: string;
  paidBy: string;
  splitAmong: string;
};

export function buildSettlementCsv(
  result: SettlementResult,
  labels: CsvLabels,
  layout: CsvLayout = DEFAULT_CSV_LAYOUT,
): string {
  const rows: string[] = [];
  const pushRow = (cells: Array<string | number>) => {
    rows.push(cells.map((cell) => escapeCsvCell(cell, layout.delimiter)).join(layout.delimiter));
  };
  const money = (amount: number) => amount.toFixed(2).replace('.', layout.decimal);

  pushRow([labels.sectionBalances]);
  pushRow([labels.person, labels.totalPaid, labels.totalShare, labels.netBalance]);
  for (const b of result.balances) {
    pushRow([csvText(b.name), money(b.totalPaid), money(b.totalShare), money(b.netBalance)]);
  }

  pushRow([]);
  pushRow([labels.sectionTransfers]);
  pushRow([labels.from, labels.to, labels.amount]);
  for (const t of result.transfers) {
    pushRow([csvText(t.fromName), csvText(t.toName), money(t.amount)]);
  }

  pushRow([]);
  pushRow([labels.sectionExpenses]);
  pushRow([labels.description, labels.amount, labels.paidBy, labels.splitAmong]);
  for (const e of result.expenses) {
    pushRow([
      csvText(e.description),
      money(e.amount),
      csvText(e.payerName),
      csvText(e.participantNames.join('; ')),
    ]);
  }

  return rows.join('\r\n');
}

export type SummaryTextLabels = {
  title: string;
  totalSpent: string;
  transfersNeeded: string;
  settled: string;
  transfersHeading: string;
  balancesHeading: string;
  paidLabel: string;
  shareLabel: string;
  paysWord: string;
};

export function formatPlainTextSummary(
  result: SettlementResult,
  labels: SummaryTextLabels,
  formatAmount: (value: number) => string = (v) => v.toFixed(2),
): string {
  const lines: string[] = [
    labels.title,
    `${labels.totalSpent}: ${formatAmount(result.totalSpent)}`,
    `${labels.transfersNeeded}: ${result.transfers.length}`,
    '',
    labels.transfersHeading,
  ];

  if (result.transfers.length === 0) {
    lines.push(labels.settled);
  } else {
    for (const t of result.transfers) {
      lines.push(`${t.fromName} ${labels.paysWord} ${t.toName}: ${formatAmount(t.amount)}`);
    }
  }

  lines.push('', labels.balancesHeading);
  for (const b of result.balances) {
    const sign = b.netBalanceCents > 0 ? '+' : '';
    lines.push(
      `${b.name}: ${sign}${formatAmount(b.netBalance)} (${labels.paidLabel} ${formatAmount(b.totalPaid)}, ${labels.shareLabel} ${formatAmount(b.totalShare)})`,
    );
  }

  return lines.join('\n');
}
