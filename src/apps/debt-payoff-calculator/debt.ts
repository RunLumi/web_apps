import type { CsvLayout } from '../../lib/i18n/format.ts';

export type StrategyId = 'avalanche' | 'snowball' | 'minimums';

export type DebtInput = {
  id: string;
  name: string;
  balance: number;
  aprPct: number;
  minPayment: number;
};

export type PayoffInput = {
  debts: readonly DebtInput[];
  extraMonthlyPayment: number;
};

export type DebtErrorCode =
  | 'noDebts'
  | 'tooManyDebts'
  | 'invalidNumber'
  | 'debtNameEmpty'
  | 'balanceRange'
  | 'aprRange'
  | 'minPaymentRange'
  | 'extraPaymentRange';

export type DebtResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: DebtErrorCode; debtIndex?: number };

export type PayoffOrderItem = {
  id: string;
  name: string;
  originalBalance: number;
  aprPct: number;
  minPayment: number;
  payoffMonth: number | null;
  totalInterestPaid: number;
};

export type MonthlyBalancePoint = {
  month: number;
  remainingBalance: number;
  interestPaid: number;
  paymentMade: number;
  principalPaid: number;
};

export type StrategySummary = {
  id: StrategyId;
  paidOff: boolean;
  unreachable: boolean;
  monthsToPayoff: number;
  totalInterest: number;
  totalPaid: number;
  payoffOrder: PayoffOrderItem[];
  monthlySeries: MonthlyBalancePoint[];
  interestSavedVsMinimum: number | null;
  monthsSavedVsMinimum: number | null;
};

export type CombinedSeriesPoint = {
  month: number;
  // null: that run stopped early at the simulation guard, so the month was never simulated.
  avalancheBalance: number | null;
  avalancheInterest: number | null;
  snowballBalance: number | null;
  snowballInterest: number | null;
  minimumsBalance: number | null;
  minimumsInterest: number | null;
};

export type DebtPayoffReport = {
  totalBalance: number;
  totalMinPayment: number;
  extraMonthlyPayment: number;
  monthlyBudget: number;
  maxSimulatedMonths: number;
  avalanche: StrategySummary;
  snowball: StrategySummary;
  minimums: StrategySummary;
  interestDiffBetweenStrategies: number;
  monthsDiffBetweenStrategies: number;
  recommendedStrategy: 'avalanche' | 'snowball' | 'tie';
  combinedSeries: CombinedSeriesPoint[];
};

export type CsvLabels = {
  month: string;
  avalancheBalance: string;
  avalancheInterest: string;
  snowballBalance: string;
  snowballInterest: string;
  minimumsBalance: string;
  minimumsInterest: string;
};

export const LIMITS = {
  minDebts: 1,
  maxDebts: 20,
  minBalance: 0.01,
  maxBalance: 10_000_000,
  minAprPct: 0,
  maxAprPct: 100,
  minMinPayment: 0.01,
  maxMinPayment: 1_000_000,
  minExtraPayment: 0,
  maxExtraPayment: 1_000_000,
  maxMonths: 600,
  maxNameLength: 60,
} as const;

const MAX_SAFE_SIM_CENTS = 10_000_000_000_000; // $100 billion guard against JS safe-int overflow

export const DEFAULT_INPUT: PayoffInput = {
  debts: [
    { id: 'debt-1', name: 'Store Card', balance: 1200, aprPct: 22.9, minPayment: 40 },
    { id: 'debt-2', name: 'Credit Card A', balance: 4500, aprPct: 24.9, minPayment: 135 },
    { id: 'debt-3', name: 'Personal Loan', balance: 6000, aprPct: 11.5, minPayment: 160 },
  ],
  extraMonthlyPayment: 200,
};

function toCents(amount: number): number {
  return Math.round(amount * 100);
}

function fromCents(cents: number): number {
  return cents / 100;
}

type InternalDebt = {
  id: string;
  name: string;
  index: number;
  initialCents: number;
  balanceCents: number;
  aprPct: number;
  monthlyRate: number;
  minPaymentCents: number;
  totalInterestCents: number;
  payoffMonth: number | null;
};

function validateInput(
  input: PayoffInput,
): DebtResult<{ debts: InternalDebt[]; extraCents: number; totalMinCents: number; totalBalanceCents: number }> {
  if (!Array.isArray(input.debts) || input.debts.length < LIMITS.minDebts) {
    return { ok: false, error: 'noDebts' };
  }
  if (input.debts.length > LIMITS.maxDebts) {
    return { ok: false, error: 'tooManyDebts' };
  }
  if (!Number.isFinite(input.extraMonthlyPayment)) {
    return { ok: false, error: 'invalidNumber' };
  }
  if (
    input.extraMonthlyPayment < LIMITS.minExtraPayment ||
    input.extraMonthlyPayment > LIMITS.maxExtraPayment
  ) {
    return { ok: false, error: 'extraPaymentRange' };
  }

  const debts: InternalDebt[] = [];
  let totalMinCents = 0;
  let totalBalanceCents = 0;

  for (let i = 0; i < input.debts.length; i++) {
    const raw = input.debts[i];
    const name = raw.name.trim();
    if (!name || name.length > LIMITS.maxNameLength) {
      return { ok: false, error: 'debtNameEmpty', debtIndex: i };
    }
    if (
      !Number.isFinite(raw.balance) ||
      !Number.isFinite(raw.aprPct) ||
      !Number.isFinite(raw.minPayment)
    ) {
      return { ok: false, error: 'invalidNumber', debtIndex: i };
    }
    if (raw.balance < LIMITS.minBalance || raw.balance > LIMITS.maxBalance) {
      return { ok: false, error: 'balanceRange', debtIndex: i };
    }
    if (raw.aprPct < LIMITS.minAprPct || raw.aprPct > LIMITS.maxAprPct) {
      return { ok: false, error: 'aprRange', debtIndex: i };
    }
    if (raw.minPayment < LIMITS.minMinPayment || raw.minPayment > LIMITS.maxMinPayment) {
      return { ok: false, error: 'minPaymentRange', debtIndex: i };
    }

    const initialCents = toCents(raw.balance);
    const minPaymentCents = toCents(raw.minPayment);
    if (initialCents < 1) {
      return { ok: false, error: 'balanceRange', debtIndex: i };
    }
    if (minPaymentCents < 1) {
      return { ok: false, error: 'minPaymentRange', debtIndex: i };
    }

    totalBalanceCents += initialCents;
    totalMinCents += minPaymentCents;
    debts.push({
      id: raw.id,
      name,
      index: i,
      initialCents,
      balanceCents: initialCents,
      aprPct: raw.aprPct,
      monthlyRate: raw.aprPct / 100 / 12,
      minPaymentCents,
      totalInterestCents: 0,
      payoffMonth: null,
    });
  }

  return {
    ok: true,
    data: {
      debts,
      extraCents: toCents(input.extraMonthlyPayment),
      totalMinCents,
      totalBalanceCents,
    },
  };
}

function cloneDebts(debts: readonly InternalDebt[]): InternalDebt[] {
  return debts.map((d) => ({ ...d }));
}

function compareDebtsForStrategy(strategy: StrategyId, a: InternalDebt, b: InternalDebt): number {
  if (strategy === 'avalanche') {
    if (b.aprPct !== a.aprPct) return b.aprPct - a.aprPct;
    if (a.balanceCents !== b.balanceCents) return a.balanceCents - b.balanceCents;
    return a.index - b.index;
  }
  if (strategy === 'snowball') {
    if (a.balanceCents !== b.balanceCents) return a.balanceCents - b.balanceCents;
    if (b.aprPct !== a.aprPct) return b.aprPct - a.aprPct;
    return a.index - b.index;
  }
  return a.index - b.index;
}

function simulateStrategy(
  strategy: StrategyId,
  sourceDebts: readonly InternalDebt[],
  extraCents: number,
  totalMinCents: number,
): StrategySummary {
  const debts = cloneDebts(sourceDebts);
  const initialTotalCents = debts.reduce((sum, d) => sum + d.initialCents, 0);
  const monthlyBudgetCents = strategy === 'minimums' ? totalMinCents : totalMinCents + extraCents;

  const monthlySeries: MonthlyBalancePoint[] = [
    {
      month: 0,
      remainingBalance: fromCents(initialTotalCents),
      interestPaid: 0,
      paymentMade: 0,
      principalPaid: 0,
    },
  ];

  let totalInterestCents = 0;
  let totalPaidCents = 0;
  let paidOff = false;
  let overflowed = false;
  let lastMonth = 0;

  for (let month = 1; month <= LIMITS.maxMonths; month++) {
    lastMonth = month;
    let monthInterestCents = 0;
    let monthPaymentCents = 0;

    // 1. Accrue monthly interest on each remaining balance
    for (const debt of debts) {
      if (debt.balanceCents <= 0) continue;
      const interestCents =
        debt.monthlyRate === 0 ? 0 : Math.round(debt.balanceCents * debt.monthlyRate);
      debt.balanceCents += interestCents;
      debt.totalInterestCents += interestCents;
      monthInterestCents += interestCents;
    }

    // 2. Pay required minimums on all active debts
    for (const debt of debts) {
      if (debt.balanceCents <= 0) continue;
      const pay = Math.min(debt.balanceCents, debt.minPaymentCents);
      debt.balanceCents -= pay;
      monthPaymentCents += pay;
      if (debt.balanceCents === 0 && debt.payoffMonth === null) {
        debt.payoffMonth = month;
      }
    }

    // 3. Rollover pool (extra payment + minimums freed from paid-off debts)
    if (strategy !== 'minimums') {
      let poolCents = Math.max(0, monthlyBudgetCents - monthPaymentCents);
      if (poolCents > 0) {
        const active = debts
          .filter((d) => d.balanceCents > 0)
          .sort((a, b) => compareDebtsForStrategy(strategy, a, b));

        for (const debt of active) {
          if (poolCents <= 0) break;
          const extraPay = Math.min(debt.balanceCents, poolCents);
          debt.balanceCents -= extraPay;
          monthPaymentCents += extraPay;
          poolCents -= extraPay;
          if (debt.balanceCents === 0 && debt.payoffMonth === null) {
            debt.payoffMonth = month;
          }
        }
      }
    }

    totalInterestCents += monthInterestCents;
    totalPaidCents += monthPaymentCents;

    const remainingCents = debts.reduce((sum, d) => sum + d.balanceCents, 0);
    const monthPrincipalCents = monthPaymentCents - monthInterestCents;

    monthlySeries.push({
      month,
      remainingBalance: fromCents(remainingCents),
      interestPaid: fromCents(monthInterestCents),
      paymentMade: fromCents(monthPaymentCents),
      principalPaid: fromCents(monthPrincipalCents),
    });

    if (remainingCents === 0) {
      paidOff = true;
      break;
    }

    if (remainingCents > MAX_SAFE_SIM_CENTS) {
      overflowed = true;
      break;
    }
  }

  const payoffOrder: PayoffOrderItem[] = debts
    .map((d) => ({
      id: d.id,
      name: d.name,
      originalBalance: fromCents(d.initialCents),
      aprPct: d.aprPct,
      minPayment: fromCents(d.minPaymentCents),
      payoffMonth: d.payoffMonth,
      totalInterestPaid: fromCents(d.totalInterestCents),
    }))
    .sort((a, b) => {
      if (a.payoffMonth !== null && b.payoffMonth !== null) {
        return a.payoffMonth - b.payoffMonth || a.originalBalance - b.originalBalance;
      }
      if (a.payoffMonth !== null) return -1;
      if (b.payoffMonth !== null) return 1;
      return a.originalBalance - b.originalBalance;
    });

  return {
    id: strategy,
    paidOff,
    unreachable: !paidOff || overflowed,
    monthsToPayoff: lastMonth,
    totalInterest: fromCents(totalInterestCents),
    totalPaid: fromCents(totalPaidCents),
    payoffOrder,
    monthlySeries,
    interestSavedVsMinimum: null,
    monthsSavedVsMinimum: null,
  };
}

export function calculateDebtPayoff(input: PayoffInput): DebtResult<DebtPayoffReport> {
  const validated = validateInput(input);
  if (!validated.ok) return validated;

  const { debts, extraCents, totalMinCents, totalBalanceCents } = validated.data;

  const minimums = simulateStrategy('minimums', debts, 0, totalMinCents);
  const avalanche = simulateStrategy('avalanche', debts, extraCents, totalMinCents);
  const snowball = simulateStrategy('snowball', debts, extraCents, totalMinCents);

  if (minimums.paidOff) {
    if (avalanche.paidOff) {
      avalanche.interestSavedVsMinimum = fromCents(
        toCents(minimums.totalInterest) - toCents(avalanche.totalInterest),
      );
      avalanche.monthsSavedVsMinimum = minimums.monthsToPayoff - avalanche.monthsToPayoff;
    }
    if (snowball.paidOff) {
      snowball.interestSavedVsMinimum = fromCents(
        toCents(minimums.totalInterest) - toCents(snowball.totalInterest),
      );
      snowball.monthsSavedVsMinimum = minimums.monthsToPayoff - snowball.monthsToPayoff;
    }
  }

  // An unfinished run stops at an arbitrary month, so its totals cannot be compared.
  const comparable = avalanche.paidOff && snowball.paidOff;
  const interestDiffCents = comparable
    ? toCents(snowball.totalInterest) - toCents(avalanche.totalInterest)
    : 0;
  const interestDiffBetweenStrategies = fromCents(interestDiffCents);
  const monthsDiffBetweenStrategies = comparable
    ? snowball.monthsToPayoff - avalanche.monthsToPayoff
    : 0;

  let recommendedStrategy: 'avalanche' | 'snowball' | 'tie' = 'tie';
  if (interestDiffCents > 0) {
    recommendedStrategy = 'avalanche';
  } else if (interestDiffCents < 0) {
    recommendedStrategy = 'snowball';
  }

  const maxSimulatedMonths = Math.max(
    avalanche.monthlySeries.length - 1,
    snowball.monthlySeries.length - 1,
    minimums.monthlySeries.length - 1,
  );

  // A paid-off run stays at zero; an unfinished run has no values after its last month.
  const afterEnd = (summary: StrategySummary) => (summary.paidOff ? 0 : null);
  const combinedSeries: CombinedSeriesPoint[] = [];
  for (let m = 0; m <= maxSimulatedMonths; m++) {
    const aPt = avalanche.monthlySeries[m];
    const sPt = snowball.monthlySeries[m];
    const mPt = minimums.monthlySeries[m];
    combinedSeries.push({
      month: m,
      avalancheBalance: aPt ? aPt.remainingBalance : afterEnd(avalanche),
      avalancheInterest: aPt ? aPt.interestPaid : afterEnd(avalanche),
      snowballBalance: sPt ? sPt.remainingBalance : afterEnd(snowball),
      snowballInterest: sPt ? sPt.interestPaid : afterEnd(snowball),
      minimumsBalance: mPt ? mPt.remainingBalance : afterEnd(minimums),
      minimumsInterest: mPt ? mPt.interestPaid : afterEnd(minimums),
    });
  }

  return {
    ok: true,
    data: {
      totalBalance: fromCents(totalBalanceCents),
      totalMinPayment: fromCents(totalMinCents),
      extraMonthlyPayment: fromCents(extraCents),
      monthlyBudget: fromCents(totalMinCents + extraCents),
      maxSimulatedMonths,
      avalanche,
      snowball,
      minimums,
      interestDiffBetweenStrategies,
      monthsDiffBetweenStrategies,
      recommendedStrategy,
      combinedSeries,
    },
  };
}

/** Default name for an added row, numbered so it does not repeat an existing name. */
export function nextDebtName(base: string, names: readonly string[]): string {
  const taken = new Set(names.map((name) => name.trim()));
  let number = names.length + 1;
  while (taken.has(`${base} ${number}`)) number++;
  return `${base} ${number}`;
}

function escapeCsvCell(value: string, delimiter: string): string {
  if (value.includes(delimiter) || /["\r\n]/.test(value)) {
    return '"' + value.replaceAll('"', '""') + '"';
  }
  return value;
}

export function buildPayoffCsv(
  series: readonly CombinedSeriesPoint[],
  labels: CsvLabels,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const { delimiter, decimal } = layout;
  const cell = (value: string) => escapeCsvCell(value, delimiter);
  const amount = (value: number | null) =>
    value === null ? '' : value.toFixed(2).replace('.', decimal);

  const header = [
    labels.month,
    labels.avalancheBalance,
    labels.avalancheInterest,
    labels.snowballBalance,
    labels.snowballInterest,
    labels.minimumsBalance,
    labels.minimumsInterest,
  ]
    .map(cell)
    .join(delimiter);

  const lines = series.map((row) =>
    [
      String(row.month),
      amount(row.avalancheBalance),
      amount(row.avalancheInterest),
      amount(row.snowballBalance),
      amount(row.snowballInterest),
      amount(row.minimumsBalance),
      amount(row.minimumsInterest),
    ]
      .map(cell)
      .join(delimiter),
  );

  return [header, ...lines].join('\r\n');
}
