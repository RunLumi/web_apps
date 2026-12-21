export type LoanType = 'federal' | 'private';

export type PaymentMode = 'payment' | 'term';

export type StrategyId = 'avalanche' | 'snowball';

export type RefiTermYears = 5 | 7 | 10 | 15 | 20;

export type PresetId = 'undergrad' | 'grad' | 'aggressive';

export type ScenarioId = 'current' | 'strategy' | 'refi';

export type LoanInput = {
  id: string;
  name: string;
  balance: number;
  aprPct: number;
  minPayment: number;
  termYears: number;
  paymentMode: PaymentMode;
  type: LoanType;
};

export type CalculatorInput = {
  loans: LoanInput[];
  strategy: StrategyId;
  extraMonthlyPayment: number;
  refiAprPct: number;
  refiTermYears: RefiTermYears;
  originationFee: number;
  rollFeeIntoLoan: boolean;
  applyExtraToRefi: boolean;
};

export type ValidationErrorCode =
  | 'noLoans'
  | 'tooManyLoans'
  | 'invalidNumber'
  | 'loanNameEmpty'
  | 'balanceRange'
  | 'aprRange'
  | 'minPaymentRange'
  | 'termRange'
  | 'extraPaymentRange'
  | 'refiAprRange'
  | 'refiTermInvalid'
  | 'originationFeeRange';

export type ScheduleRow = {
  month: number;
  startingBalance: number;
  payment: number;
  principal: number;
  interest: number;
  endingBalance: number;
  cumulativeInterest: number;
  cumulativePrincipal: number;
};

export type YearlyScheduleRow = {
  year: number;
  startMonth: number;
  endMonth: number;
  startingBalance: number;
  payment: number;
  principal: number;
  interest: number;
  endingBalance: number;
  cumulativeInterest: number;
};

export type LoanPayoffItem = {
  id: string;
  name: string;
  type: LoanType;
  originalBalance: number;
  aprPct: number;
  minPayment: number;
  payoffMonth: number | null;
  totalInterestPaid: number;
};

export type ScenarioSummary = {
  id: ScenarioId;
  initialBalance: number;
  upfrontFee: number;
  financedFee: number;
  baseMonthlyPayment: number;
  effectiveMonthlyBudget: number;
  monthsToPayoff: number;
  unreachable: boolean;
  totalInterest: number;
  totalPrincipal: number;
  totalPaid: number;
  interestSavedVsCurrent: number;
  netSavingsVsCurrent: number;
  monthsSavedVsCurrent: number;
  monthlySchedule: ScheduleRow[];
  yearlySchedule: YearlyScheduleRow[];
  payoffOrder: LoanPayoffItem[];
};

export type CombinedTrajectoryPoint = {
  month: number;
  currentBalance: number;
  strategyBalance: number;
  refiBalance: number;
  currentCumInterest: number;
  refiCumInterest: number;
};

export type PortfolioMetrics = {
  totalBalance: number;
  weightedAvgAprPct: number;
  federalBalance: number;
  privateBalance: number;
  federalSharePct: number;
  federalCount: number;
  privateCount: number;
  totalMinPayment: number;
  monthlyBudgetWithExtra: number;
};

export type RefiBreakEvenResult = {
  originationFee: number;
  breakEvenMonth: number | null;
  totalInterestSavingsAtEnd: number;
  hasFee: boolean;
};

export type CalculatorOutput = {
  portfolio: PortfolioMetrics;
  strategy: StrategyId;
  applyExtraToRefi: boolean;
  current: ScenarioSummary;
  extraStrategy: ScenarioSummary;
  refi: ScenarioSummary;
  refiMonthlyDeltaVsCurrent: number;
  refiNetSavingsVsStrategy: number;
  breakEven: RefiBreakEvenResult;
  bestScenarioByTotalCost: ScenarioId;
  maxSimulatedMonths: number;
  trajectory: CombinedTrajectoryPoint[];
  resolvedLoans: Array<{
    id: string;
    name: string;
    type: LoanType;
    balance: number;
    aprPct: number;
    resolvedMinPayment: number;
    termYears: number;
    paymentMode: PaymentMode;
  }>;
};

export type CalculationResult =
  | { ok: true; data: CalculatorOutput }
  | { ok: false; error: ValidationErrorCode; loanIndex?: number };

export const REFI_TERM_OPTIONS: readonly RefiTermYears[] = [5, 7, 10, 15, 20];

export const LIMITS = {
  minLoans: 1,
  maxLoans: 10,
  maxNameLength: 60,
  minBalance: 0.01,
  maxBalance: 2_000_000,
  minAprPct: 0,
  maxAprPct: 40,
  minPayment: 0.01,
  maxPayment: 100_000,
  minTermYears: 1,
  maxTermYears: 30,
  minExtraPayment: 0,
  maxExtraPayment: 50_000,
  minRefiAprPct: 0,
  maxRefiAprPct: 30,
  minOriginationFee: 0,
  maxOriginationFee: 50_000,
  maxSimulationMonths: 600,
} as const;

export type PresetConfig = {
  id: PresetId;
  loans: Array<{
    id: string;
    nameKey: string;
    balance: number;
    aprPct: number;
    termYears: number;
    paymentMode: PaymentMode;
    type: LoanType;
  }>;
  strategy: StrategyId;
  extraMonthlyPayment: number;
  refiAprPct: number;
  refiTermYears: RefiTermYears;
  originationFee: number;
  rollFeeIntoLoan: boolean;
  applyExtraToRefi: boolean;
};

export const PRESETS: Record<PresetId, PresetConfig> = {
  undergrad: {
    id: 'undergrad',
    loans: [
      {
        id: 'u-1',
        nameKey: 'presetUndergradLoan1',
        balance: 8500,
        aprPct: 4.99,
        termYears: 10,
        paymentMode: 'term',
        type: 'federal',
      },
      {
        id: 'u-2',
        nameKey: 'presetUndergradLoan2',
        balance: 14000,
        aprPct: 6.53,
        termYears: 10,
        paymentMode: 'term',
        type: 'federal',
      },
      {
        id: 'u-3',
        nameKey: 'presetUndergradLoan3',
        balance: 9500,
        aprPct: 8.75,
        termYears: 10,
        paymentMode: 'term',
        type: 'private',
      },
    ],
    strategy: 'avalanche',
    extraMonthlyPayment: 100,
    refiAprPct: 5.25,
    refiTermYears: 7,
    originationFee: 0,
    rollFeeIntoLoan: false,
    applyExtraToRefi: false,
  },
  grad: {
    id: 'grad',
    loans: [
      {
        id: 'g-1',
        nameKey: 'presetGradLoan1',
        balance: 41000,
        aprPct: 7.05,
        termYears: 10,
        paymentMode: 'term',
        type: 'federal',
      },
      {
        id: 'g-2',
        nameKey: 'presetGradLoan2',
        balance: 38000,
        aprPct: 8.05,
        termYears: 10,
        paymentMode: 'term',
        type: 'federal',
      },
      {
        id: 'g-3',
        nameKey: 'presetGradLoan3',
        balance: 21000,
        aprPct: 9.9,
        termYears: 10,
        paymentMode: 'term',
        type: 'private',
      },
    ],
    strategy: 'avalanche',
    extraMonthlyPayment: 200,
    refiAprPct: 5.75,
    refiTermYears: 10,
    originationFee: 500,
    rollFeeIntoLoan: false,
    applyExtraToRefi: false,
  },
  aggressive: {
    id: 'aggressive',
    loans: [
      {
        id: 'a-1',
        nameKey: 'presetAggressiveLoan1',
        balance: 22000,
        aprPct: 7.9,
        termYears: 10,
        paymentMode: 'term',
        type: 'private',
      },
      {
        id: 'a-2',
        nameKey: 'presetAggressiveLoan2',
        balance: 18000,
        aprPct: 8.85,
        termYears: 10,
        paymentMode: 'term',
        type: 'private',
      },
    ],
    strategy: 'avalanche',
    extraMonthlyPayment: 0,
    refiAprPct: 4.95,
    refiTermYears: 5,
    originationFee: 0,
    rollFeeIntoLoan: false,
    applyExtraToRefi: false,
  },
};

export function toCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function calculateMonthlyPayment(
  principal: number,
  aprPct: number,
  months: number,
): number {
  if (!Number.isFinite(principal) || !Number.isFinite(aprPct) || !Number.isFinite(months)) {
    return 0;
  }
  if (principal <= 0 || months <= 0) return 0;
  if (aprPct <= 0) {
    return fromCents(toCents(principal / months));
  }
  const monthlyRate = aprPct / 100 / 12;
  const factor = Math.pow(1 + monthlyRate, months);
  const payment = (principal * monthlyRate * factor) / (factor - 1);
  return fromCents(toCents(payment));
}

export function isValidRefiTerm(term: number): term is RefiTermYears {
  return REFI_TERM_OPTIONS.includes(term as RefiTermYears);
}

function buildYearlySchedule(monthlySchedule: readonly ScheduleRow[]): YearlyScheduleRow[] {
  const yearly: YearlyScheduleRow[] = [];
  for (let i = 0; i < monthlySchedule.length; i += 12) {
    const chunk = monthlySchedule.slice(i, i + 12);
    if (chunk.length === 0) continue;
    let paymentCents = 0;
    let principalCents = 0;
    let interestCents = 0;
    for (const row of chunk) {
      paymentCents += toCents(row.payment);
      principalCents += toCents(row.principal);
      interestCents += toCents(row.interest);
    }
    const first = chunk[0];
    const last = chunk[chunk.length - 1];
    yearly.push({
      year: Math.floor(i / 12) + 1,
      startMonth: first.month,
      endMonth: last.month,
      startingBalance: first.startingBalance,
      payment: fromCents(paymentCents),
      principal: fromCents(principalCents),
      interest: fromCents(interestCents),
      endingBalance: last.endingBalance,
      cumulativeInterest: last.cumulativeInterest,
    });
  }
  return yearly;
}

type InternalLoan = {
  index: number;
  id: string;
  name: string;
  type: LoanType;
  originalCents: number;
  balanceCents: number;
  aprPct: number;
  monthlyRate: number;
  minPaymentCents: number;
  targetTermMonths?: number;
  interestPaidCents: number;
  payoffMonth: number | null;
};

function comparePriority(a: InternalLoan, b: InternalLoan, strategy: StrategyId): number {
  if (strategy === 'avalanche') {
    if (b.aprPct !== a.aprPct) return b.aprPct - a.aprPct;
    if (a.balanceCents !== b.balanceCents) return a.balanceCents - b.balanceCents;
    return a.index - b.index;
  }
  if (a.balanceCents !== b.balanceCents) return a.balanceCents - b.balanceCents;
  if (b.aprPct !== a.aprPct) return b.aprPct - a.aprPct;
  return a.index - b.index;
}

function simulateLoans(
  loans: readonly {
    id: string;
    name: string;
    type: LoanType;
    balanceCents: number;
    aprPct: number;
    minPaymentCents: number;
    targetTermMonths?: number;
  }[],
  mode: 'current' | StrategyId,
  extraMonthlyCents: number,
  scenarioId: ScenarioId,
  upfrontFeeCents: number,
  financedFeeCents: number,
): ScenarioSummary {
  const internal: InternalLoan[] = loans.map((loan, index) => ({
    index,
    id: loan.id,
    name: loan.name,
    type: loan.type,
    originalCents: loan.balanceCents,
    balanceCents: loan.balanceCents,
    aprPct: loan.aprPct,
    monthlyRate: loan.aprPct / 100 / 12,
    minPaymentCents: loan.minPaymentCents,
    targetTermMonths: loan.targetTermMonths,
    interestPaidCents: 0,
    payoffMonth: null,
  }));

  let baseMinSumCents = 0;
  let initialBalanceCents = 0;
  for (const loan of internal) {
    baseMinSumCents += loan.minPaymentCents;
    initialBalanceCents += loan.balanceCents;
  }

  const fixedBudgetCents =
    mode === 'current' ? baseMinSumCents : baseMinSumCents + extraMonthlyCents;

  const monthlySchedule: ScheduleRow[] = [];
  let cumulativeInterestCents = 0;
  let cumulativePrincipalCents = 0;
  let totalPaidCents = 0;
  let month = 0;

  while (month < LIMITS.maxSimulationMonths) {
    const active = internal.filter((loan) => loan.balanceCents > 0);
    if (active.length === 0) break;

    month += 1;
    let startingBalanceCents = 0;
    let monthInterestCents = 0;
    let monthPrincipalCents = 0;
    let monthPaymentCents = 0;

    // 1. Accrue monthly interest (rounded to nearest cent per loan)
    for (const loan of active) {
      startingBalanceCents += loan.balanceCents;
      const interestCents = Math.round(loan.balanceCents * loan.monthlyRate);
      loan.balanceCents += interestCents;
      loan.interestPaidCents += interestCents;
      monthInterestCents += interestCents;
    }

    // 2. Pay minimum required payments on each active loan.
    // On the exact scheduled final month of a term-based loan, absorb sub-$5 cent-rounding dust
    // so a 10-year loan closes cleanly in 120 months instead of leaving a spurious $0.39 month 121.
    let remainingBudgetCents = fixedBudgetCents;
    for (const loan of active) {
      const isFinalRoundingSweep =
        mode === 'current' &&
        loan.targetTermMonths !== undefined &&
        month === loan.targetTermMonths &&
        loan.balanceCents > loan.minPaymentCents &&
        loan.balanceCents - loan.minPaymentCents <= 500;
      const paymentCents = isFinalRoundingSweep
        ? loan.balanceCents
        : Math.min(loan.minPaymentCents, loan.balanceCents);
      loan.balanceCents -= paymentCents;
      monthPaymentCents += paymentCents;
      if (mode !== 'current') {
        remainingBudgetCents -= paymentCents;
      }
      if (loan.balanceCents === 0 && loan.payoffMonth === null) {
        loan.payoffMonth = month;
      }
    }

    // 3. Roll over freed minimums + extra payment into priority loan(s)
    if (mode !== 'current' && remainingBudgetCents > 0) {
      const remainingActive = internal
        .filter((loan) => loan.balanceCents > 0)
        .sort((a, b) => comparePriority(a, b, mode));

      for (const loan of remainingActive) {
        if (remainingBudgetCents <= 0) break;
        const extraApplied = Math.min(remainingBudgetCents, loan.balanceCents);
        loan.balanceCents -= extraApplied;
        monthPaymentCents += extraApplied;
        remainingBudgetCents -= extraApplied;
        if (loan.balanceCents === 0 && loan.payoffMonth === null) {
          loan.payoffMonth = month;
        }
      }
    }

    let endingBalanceCents = 0;
    for (const loan of internal) {
      endingBalanceCents += loan.balanceCents;
    }

    monthPrincipalCents = monthPaymentCents - monthInterestCents;
    cumulativeInterestCents += monthInterestCents;
    cumulativePrincipalCents += monthPrincipalCents;
    totalPaidCents += monthPaymentCents;

    monthlySchedule.push({
      month,
      startingBalance: fromCents(startingBalanceCents),
      payment: fromCents(monthPaymentCents),
      principal: fromCents(monthPrincipalCents),
      interest: fromCents(monthInterestCents),
      endingBalance: fromCents(endingBalanceCents),
      cumulativeInterest: fromCents(cumulativeInterestCents),
      cumulativePrincipal: fromCents(cumulativePrincipalCents),
    });
  }

  const unreachable = internal.some((loan) => loan.balanceCents > 0);
  const payoffOrder: LoanPayoffItem[] = internal
    .slice()
    .sort((a, b) => {
      if (a.payoffMonth === null && b.payoffMonth === null) return a.index - b.index;
      if (a.payoffMonth === null) return 1;
      if (b.payoffMonth === null) return -1;
      if (a.payoffMonth !== b.payoffMonth) return a.payoffMonth - b.payoffMonth;
      return a.index - b.index;
    })
    .map((loan) => ({
      id: loan.id,
      name: loan.name,
      type: loan.type,
      originalBalance: fromCents(loan.originalCents),
      aprPct: loan.aprPct,
      minPayment: fromCents(loan.minPaymentCents),
      payoffMonth: loan.payoffMonth,
      totalInterestPaid: fromCents(loan.interestPaidCents),
    }));

  const totalPaidWithFeeCents = totalPaidCents + upfrontFeeCents;

  return {
    id: scenarioId,
    initialBalance: fromCents(initialBalanceCents),
    upfrontFee: fromCents(upfrontFeeCents),
    financedFee: fromCents(financedFeeCents),
    baseMonthlyPayment: fromCents(baseMinSumCents),
    effectiveMonthlyBudget: fromCents(fixedBudgetCents),
    monthsToPayoff: month,
    unreachable,
    totalInterest: fromCents(cumulativeInterestCents),
    totalPrincipal: fromCents(cumulativePrincipalCents),
    totalPaid: fromCents(totalPaidWithFeeCents),
    interestSavedVsCurrent: 0,
    netSavingsVsCurrent: 0,
    monthsSavedVsCurrent: 0,
    monthlySchedule,
    yearlySchedule: buildYearlySchedule(monthlySchedule),
    payoffOrder,
  };
}

function solveBreakEvenMonth(
  currentSchedule: readonly ScheduleRow[],
  refiSchedule: readonly ScheduleRow[],
  originationFee: number,
): RefiBreakEvenResult {
  const currentTotalInterest =
    currentSchedule.length > 0
      ? currentSchedule[currentSchedule.length - 1].cumulativeInterest
      : 0;
  const refiTotalInterest =
    refiSchedule.length > 0 ? refiSchedule[refiSchedule.length - 1].cumulativeInterest : 0;
  const totalInterestSavingsAtEnd = fromCents(
    toCents(currentTotalInterest) - toCents(refiTotalInterest),
  );

  if (originationFee <= 0) {
    return {
      originationFee: 0,
      breakEvenMonth: totalInterestSavingsAtEnd > 0 ? 0 : null,
      totalInterestSavingsAtEnd,
      hasFee: false,
    };
  }

  const feeCents = toCents(originationFee);
  const maxMonths = Math.max(currentSchedule.length, refiSchedule.length);
  let breakEvenMonth: number | null = null;

  for (let m = 1; m <= maxMonths; m += 1) {
    const curRow =
      m <= currentSchedule.length
        ? currentSchedule[m - 1]
        : currentSchedule[currentSchedule.length - 1];
    const refiRow =
      m <= refiSchedule.length ? refiSchedule[m - 1] : refiSchedule[refiSchedule.length - 1];
    const savedCents =
      toCents(curRow ? curRow.cumulativeInterest : 0) -
      toCents(refiRow ? refiRow.cumulativeInterest : 0);
    if (savedCents >= feeCents) {
      breakEvenMonth = m;
      break;
    }
  }

  return {
    originationFee,
    breakEvenMonth,
    totalInterestSavingsAtEnd,
    hasFee: true,
  };
}

export function calculateStudentLoanPlan(input: CalculatorInput): CalculationResult {
  if (!Array.isArray(input.loans) || input.loans.length < LIMITS.minLoans) {
    return { ok: false, error: 'noLoans' };
  }
  if (input.loans.length > LIMITS.maxLoans) {
    return { ok: false, error: 'tooManyLoans' };
  }

  if (
    !Number.isFinite(input.extraMonthlyPayment) ||
    !Number.isFinite(input.refiAprPct) ||
    !Number.isFinite(input.refiTermYears) ||
    !Number.isFinite(input.originationFee)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (
    input.extraMonthlyPayment < LIMITS.minExtraPayment ||
    input.extraMonthlyPayment > LIMITS.maxExtraPayment
  ) {
    return { ok: false, error: 'extraPaymentRange' };
  }

  if (input.refiAprPct < LIMITS.minRefiAprPct || input.refiAprPct > LIMITS.maxRefiAprPct) {
    return { ok: false, error: 'refiAprRange' };
  }

  if (!isValidRefiTerm(input.refiTermYears)) {
    return { ok: false, error: 'refiTermInvalid' };
  }

  if (
    input.originationFee < LIMITS.minOriginationFee ||
    input.originationFee > LIMITS.maxOriginationFee
  ) {
    return { ok: false, error: 'originationFeeRange' };
  }

  const resolvedLoans: CalculatorOutput['resolvedLoans'] = [];
  const simLoans: Array<{
    id: string;
    name: string;
    type: LoanType;
    balanceCents: number;
    aprPct: number;
    minPaymentCents: number;
    targetTermMonths?: number;
  }> = [];

  let totalBalanceCents = 0;
  let weightedAprSum = 0;
  let federalBalanceCents = 0;
  let privateBalanceCents = 0;
  let federalCount = 0;
  let privateCount = 0;
  let totalMinPaymentCents = 0;

  for (let i = 0; i < input.loans.length; i += 1) {
    const loan = input.loans[i];
    const trimmedName = loan.name.trim();
    if (trimmedName.length === 0 || trimmedName.length > LIMITS.maxNameLength) {
      return { ok: false, error: 'loanNameEmpty', loanIndex: i };
    }
    if (!Number.isFinite(loan.balance) || !Number.isFinite(loan.aprPct)) {
      return { ok: false, error: 'invalidNumber', loanIndex: i };
    }
    if (loan.balance < LIMITS.minBalance || loan.balance > LIMITS.maxBalance) {
      return { ok: false, error: 'balanceRange', loanIndex: i };
    }
    if (loan.aprPct < LIMITS.minAprPct || loan.aprPct > LIMITS.maxAprPct) {
      return { ok: false, error: 'aprRange', loanIndex: i };
    }

    let resolvedMinPayment: number;
    if (loan.paymentMode === 'term') {
      if (
        !Number.isFinite(loan.termYears) ||
        loan.termYears < LIMITS.minTermYears ||
        loan.termYears > LIMITS.maxTermYears
      ) {
        return { ok: false, error: 'termRange', loanIndex: i };
      }
      resolvedMinPayment = calculateMonthlyPayment(
        loan.balance,
        loan.aprPct,
        Math.round(loan.termYears * 12),
      );
      if (resolvedMinPayment < LIMITS.minPayment) {
        resolvedMinPayment = LIMITS.minPayment;
      }
    } else {
      if (!Number.isFinite(loan.minPayment)) {
        return { ok: false, error: 'invalidNumber', loanIndex: i };
      }
      if (loan.minPayment < LIMITS.minPayment || loan.minPayment > LIMITS.maxPayment) {
        return { ok: false, error: 'minPaymentRange', loanIndex: i };
      }
      resolvedMinPayment = fromCents(toCents(loan.minPayment));
    }

    const balanceCents = toCents(loan.balance);
    const minPaymentCents = toCents(resolvedMinPayment);
    const loanType: LoanType = loan.type === 'federal' ? 'federal' : 'private';

    totalBalanceCents += balanceCents;
    weightedAprSum += balanceCents * loan.aprPct;
    totalMinPaymentCents += minPaymentCents;
    if (loanType === 'federal') {
      federalBalanceCents += balanceCents;
      federalCount += 1;
    } else {
      privateBalanceCents += balanceCents;
      privateCount += 1;
    }

    resolvedLoans.push({
      id: loan.id,
      name: trimmedName,
      type: loanType,
      balance: fromCents(balanceCents),
      aprPct: loan.aprPct,
      resolvedMinPayment,
      termYears: loan.termYears,
      paymentMode: loan.paymentMode,
    });

    simLoans.push({
      id: loan.id,
      name: trimmedName,
      type: loanType,
      balanceCents,
      aprPct: loan.aprPct,
      minPaymentCents,
      targetTermMonths: loan.paymentMode === 'term' ? Math.round(loan.termYears * 12) : undefined,
    });
  }

  const extraCents = toCents(input.extraMonthlyPayment);
  const feeCents = toCents(input.originationFee);
  const upfrontFeeCents = input.rollFeeIntoLoan ? 0 : feeCents;
  const financedFeeCents = input.rollFeeIntoLoan ? feeCents : 0;
  const refiPrincipalCents = totalBalanceCents + financedFeeCents;
  const refiMonths = input.refiTermYears * 12;
  const refiMonthlyPayment = calculateMonthlyPayment(
    fromCents(refiPrincipalCents),
    input.refiAprPct,
    refiMonths,
  );
  const refiMonthlyPaymentCents = toCents(refiMonthlyPayment);

  const current = simulateLoans(simLoans, 'current', 0, 'current', 0, 0);
  const extraStrategy = simulateLoans(
    simLoans,
    input.strategy,
    extraCents,
    'strategy',
    0,
    0,
  );

  const refi = simulateLoans(
    [
      {
        id: 'refinanced',
        name: 'Refinanced Loan',
        type: 'private',
        balanceCents: refiPrincipalCents,
        aprPct: input.refiAprPct,
        minPaymentCents: refiMonthlyPaymentCents,
        targetTermMonths: refiMonths,
      },
    ],
    input.applyExtraToRefi ? 'avalanche' : 'current',
    input.applyExtraToRefi ? extraCents : 0,
    'refi',
    upfrontFeeCents,
    financedFeeCents,
  );

  const curIntCents = toCents(current.totalInterest);
  const curPaidCents = toCents(current.totalPaid);

  extraStrategy.interestSavedVsCurrent = fromCents(
    curIntCents - toCents(extraStrategy.totalInterest),
  );
  extraStrategy.netSavingsVsCurrent = fromCents(
    curPaidCents - toCents(extraStrategy.totalPaid),
  );
  extraStrategy.monthsSavedVsCurrent = current.monthsToPayoff - extraStrategy.monthsToPayoff;

  refi.interestSavedVsCurrent = fromCents(curIntCents - toCents(refi.totalInterest));
  refi.netSavingsVsCurrent = fromCents(curPaidCents - toCents(refi.totalPaid));
  refi.monthsSavedVsCurrent = current.monthsToPayoff - refi.monthsToPayoff;

  const breakEven = solveBreakEvenMonth(
    current.monthlySchedule,
    refi.monthlySchedule,
    fromCents(feeCents),
  );

  const scenarioCosts: Array<{ id: ScenarioId; totalPaidCents: number; unreachable: boolean }> = [
    { id: 'current', totalPaidCents: toCents(current.totalPaid), unreachable: current.unreachable },
    {
      id: 'strategy',
      totalPaidCents: toCents(extraStrategy.totalPaid),
      unreachable: extraStrategy.unreachable,
    },
    { id: 'refi', totalPaidCents: toCents(refi.totalPaid), unreachable: refi.unreachable },
  ];

  const reachableCosts = scenarioCosts.filter((item) => !item.unreachable);
  const bestPool = reachableCosts.length > 0 ? reachableCosts : scenarioCosts;
  let bestScenarioByTotalCost: ScenarioId = bestPool[0].id;
  let bestCost = bestPool[0].totalPaidCents;
  for (let i = 1; i < bestPool.length; i += 1) {
    if (bestPool[i].totalPaidCents < bestCost) {
      bestCost = bestPool[i].totalPaidCents;
      bestScenarioByTotalCost = bestPool[i].id;
    }
  }

  const maxSimulatedMonths = Math.max(
    1,
    current.monthsToPayoff,
    extraStrategy.monthsToPayoff,
    refi.monthsToPayoff,
  );

  const trajectory: CombinedTrajectoryPoint[] = [
    {
      month: 0,
      currentBalance: fromCents(totalBalanceCents),
      strategyBalance: fromCents(totalBalanceCents),
      refiBalance: fromCents(refiPrincipalCents),
      currentCumInterest: 0,
      refiCumInterest: 0,
    },
  ];

  for (let m = 1; m <= maxSimulatedMonths; m += 1) {
    const curRow = m <= current.monthlySchedule.length ? current.monthlySchedule[m - 1] : null;
    const strRow =
      m <= extraStrategy.monthlySchedule.length ? extraStrategy.monthlySchedule[m - 1] : null;
    const refiRow = m <= refi.monthlySchedule.length ? refi.monthlySchedule[m - 1] : null;

    trajectory.push({
      month: m,
      currentBalance: curRow ? curRow.endingBalance : 0,
      strategyBalance: strRow ? strRow.endingBalance : 0,
      refiBalance: refiRow ? refiRow.endingBalance : 0,
      currentCumInterest: curRow ? curRow.cumulativeInterest : current.totalInterest,
      refiCumInterest: refiRow ? refiRow.cumulativeInterest : refi.totalInterest,
    });
  }

  const weightedAvgAprPct = totalBalanceCents > 0 ? weightedAprSum / totalBalanceCents : 0;
  const federalSharePct =
    totalBalanceCents > 0 ? (federalBalanceCents / totalBalanceCents) * 100 : 0;

  return {
    ok: true,
    data: {
      portfolio: {
        totalBalance: fromCents(totalBalanceCents),
        weightedAvgAprPct,
        federalBalance: fromCents(federalBalanceCents),
        privateBalance: fromCents(privateBalanceCents),
        federalSharePct,
        federalCount,
        privateCount,
        totalMinPayment: fromCents(totalMinPaymentCents),
        monthlyBudgetWithExtra: fromCents(totalMinPaymentCents + extraCents),
      },
      strategy: input.strategy,
      applyExtraToRefi: input.applyExtraToRefi,
      current,
      extraStrategy,
      refi,
      refiMonthlyDeltaVsCurrent: fromCents(
        toCents(refi.baseMonthlyPayment) - totalMinPaymentCents,
      ),
      refiNetSavingsVsStrategy: fromCents(
        toCents(extraStrategy.totalPaid) - toCents(refi.totalPaid),
      ),
      breakEven,
      bestScenarioByTotalCost,
      maxSimulatedMonths,
      trajectory,
      resolvedLoans,
    },
  };
}

export function csvCell(value: string | number): string {
  const raw = String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replaceAll('"', '""')}"`;
}

export type ScheduleCsvHeaders = {
  period: string;
  startingBalance: string;
  payment: string;
  principal: string;
  interest: string;
  endingBalance: string;
  cumulativeInterest: string;
};

export function buildScheduleCsv(
  rows: readonly ScheduleRow[] | readonly YearlyScheduleRow[],
  granularity: 'monthly' | 'yearly',
  headers: ScheduleCsvHeaders,
): string {
  const headerLine = [
    csvCell(headers.period),
    csvCell(headers.startingBalance),
    csvCell(headers.payment),
    csvCell(headers.principal),
    csvCell(headers.interest),
    csvCell(headers.endingBalance),
    csvCell(headers.cumulativeInterest),
  ].join(',');

  const lines = rows.map((row) => {
    const period = granularity === 'monthly' ? (row as ScheduleRow).month : (row as YearlyScheduleRow).year;
    return [
      csvCell(period),
      csvCell(row.startingBalance.toFixed(2)),
      csvCell(row.payment.toFixed(2)),
      csvCell(row.principal.toFixed(2)),
      csvCell(row.interest.toFixed(2)),
      csvCell(row.endingBalance.toFixed(2)),
      csvCell(row.cumulativeInterest.toFixed(2)),
    ].join(',');
  });

  return [headerLine, ...lines].join('\n');
}

export type ComparisonCsvHeaders = {
  month: string;
  currentBalance: string;
  strategyBalance: string;
  refiBalance: string;
  currentCumInterest: string;
  refiCumInterest: string;
};

export function buildTrajectoryCsv(
  trajectory: readonly CombinedTrajectoryPoint[],
  headers: ComparisonCsvHeaders,
): string {
  const headerLine = [
    csvCell(headers.month),
    csvCell(headers.currentBalance),
    csvCell(headers.strategyBalance),
    csvCell(headers.refiBalance),
    csvCell(headers.currentCumInterest),
    csvCell(headers.refiCumInterest),
  ].join(',');

  const lines = trajectory.map((pt) =>
    [
      csvCell(pt.month),
      csvCell(pt.currentBalance.toFixed(2)),
      csvCell(pt.strategyBalance.toFixed(2)),
      csvCell(pt.refiBalance.toFixed(2)),
      csvCell(pt.currentCumInterest.toFixed(2)),
      csvCell(pt.refiCumInterest.toFixed(2)),
    ].join(','),
  );

  return [headerLine, ...lines].join('\n');
}
