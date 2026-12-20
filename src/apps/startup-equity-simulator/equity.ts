export type CurrencyCode = 'USD' | 'EUR' | 'GBP';

export type VestingSchedule = 'monthly' | 'quarterly' | 'annual';

export type AccelerationType = 'none' | 'single' | 'double';

export type FundingRoundInput = {
  id: string;
  name: string;
  preMoneyValuation: number;
  amountRaised: number;
  poolRefreshPct: number;
};

export type EquityInput = {
  currency: CurrencyCode;
  grantedShares: number;
  totalCompanyShares: number;
  strikePrice: number;
  currentSharePrice: number;
  vestingMonths: number;
  cliffMonths: number;
  vestingSchedule: VestingSchedule;
  acceleration: AccelerationType;
  annualBaseSalary: number;
  targetExitValuation: number;
  liquidationPrefMultiple: number;
  rounds: readonly FundingRoundInput[];
};

export type ValidationError =
  | 'invalidGrantedShares'
  | 'invalidTotalShares'
  | 'grantExceedsTotalShares'
  | 'invalidStrikePrice'
  | 'invalidCurrentPrice'
  | 'invalidVestingMonths'
  | 'invalidCliffMonths'
  | 'invalidBaseSalary'
  | 'invalidTargetExit'
  | 'invalidLiquidationPref'
  | 'tooManyRounds'
  | 'invalidRoundPreMoney'
  | 'invalidRoundRaised'
  | 'invalidRoundPoolPct'
  | 'roundPoolExceedsEquity';

export type EquityResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ValidationError; roundIndex?: number };

export type VestingPoint = {
  month: number;
  vestedFraction: number;
  vestedShares: number;
  newlyVestedShares: number;
  unvestedShares: number;
  paperGrossValue: number;
  intrinsicSpread: number;
  isCliff: boolean;
};

export type DilutionStage = {
  id: string;
  label: string;
  kind: 'grant' | 'round' | 'exit';
  preMoneyValuation: number | null;
  amountRaised: number;
  postMoneyValuation: number;
  poolRefreshPct: number;
  investorOwnershipPct: number;
  roundDilutionPct: number;
  cumulativeDilutionPct: number;
  totalSharesAfter: number;
  investorSharesIssued: number;
  poolSharesIssued: number;
  sharePrice: number;
  employeeOwnershipFraction: number;
  employeeOwnershipPct: number;
  paperGrossValue: number;
  paperNetGain: number;
};

export type ExitScenarioRow = {
  exitValuation: number;
  isTarget: boolean;
  sharePriceAtExit: number;
  grossProceeds: number;
  exerciseCost: number;
  netPreTaxGain: number;
  annualizedNetGain: number;
  totalAnnualComp: number;
  equityVsSalaryPct: number | null;
  clearsLiquidationPref: boolean;
  multipleOnExercise: number | null;
};

export type EquitySimulation = {
  input: EquityInput;
  initialOwnershipFraction: number;
  initialOwnershipPct: number;
  finalOwnershipFraction: number;
  finalOwnershipPct: number;
  cumulativeDilutionPct: number;
  totalFullyDilutedSharesAfter: number;
  totalExerciseCost: number;
  currentPaperGrossValue: number;
  currentIntrinsicSpread: number;
  totalCapitalRaised: number;
  liquidationPrefStack: number;
  vestingYears: number;
  cliffShares: number;
  monthlyAfterCliffShares: number;
  vestingSchedulePoints: VestingPoint[];
  dilutionStages: DilutionStage[];
  exitScenarios: ExitScenarioRow[];
  targetScenario: ExitScenarioRow;
};

export type ChartTick = {
  value: number;
  pos: number;
};

export type VestingChartPoint = {
  month: number;
  vestedShares: number;
  x: number;
  y: number;
  isCliff: boolean;
};

export type VestingChartGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  maxMonth: number;
  maxShares: number;
  linePath: string;
  areaPath: string;
  xTicks: ChartTick[];
  yTicks: ChartTick[];
  cliffPoint: VestingChartPoint | null;
  milestonePoints: VestingChartPoint[];
  allPoints: VestingChartPoint[];
};

export type DilutionBarGeometry = {
  id: string;
  label: string;
  kind: 'grant' | 'round' | 'exit';
  ownershipPct: number;
  roundDilutionPct: number;
  x: number;
  y: number;
  barWidth: number;
  barHeight: number;
  centerX: number;
};

export type DilutionChartGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  maxOwnershipPct: number;
  initialLineY: number;
  initialOwnershipPct: number;
  yTicks: ChartTick[];
  bars: DilutionBarGeometry[];
};

export type CsvHeaders = {
  month: string;
  vestedFractionPct: string;
  vestedShares: string;
  newlyVestedShares: string;
  unvestedShares: string;
  currentGrossValue: string;
  intrinsicSpread: string;
  isCliff: string;
};

export type SummaryLabels = {
  title: string;
  grantLabel: string;
  ownershipLabel: string;
  exerciseCostLabel: string;
  currentPriceLabel: string;
  vestingLabel: string;
  vestingMonthsUnit: string;
  cliffLabel: string;
  roundsHeading: string;
  noRoundsLabel: string;
  dilutionTag: string;
  sharePriceTag: string;
  targetExitHeading: string;
  grossProceedsLabel: string;
  netGainLabel: string;
  annualizedLabel: string;
  totalAnnualCompLabel: string;
  prefStackLabel: string;
  disclaimer: string;
};

export const CURRENCIES: readonly CurrencyCode[] = ['USD', 'EUR', 'GBP'];

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export const VESTING_SCHEDULES: readonly VestingSchedule[] = ['monthly', 'quarterly', 'annual'];

export const ACCELERATION_TYPES: readonly AccelerationType[] = ['none', 'single', 'double'];

export const STANDARD_EXIT_VALUATIONS: readonly number[] = [
  50_000_000,
  100_000_000,
  250_000_000,
  500_000_000,
  1_000_000_000,
];

export const LIMITS = {
  minGrantedShares: 1,
  maxGrantedShares: 1_000_000_000,
  minTotalShares: 1,
  maxTotalShares: 100_000_000_000,
  minPrice: 0,
  maxPrice: 1_000_000,
  minVestingMonths: 1,
  maxVestingMonths: 120,
  minCliffMonths: 0,
  minBaseSalary: 0,
  maxBaseSalary: 10_000_000,
  minExitValuation: 1,
  maxExitValuation: 1_000_000_000_000,
  minLiquidationPref: 0,
  maxLiquidationPref: 5,
  maxRounds: 5,
  minRoundPreMoney: 1,
  maxRoundValuation: 1_000_000_000_000,
  minRoundRaised: 0,
  minPoolRefreshPct: 0,
  maxPoolRefreshPct: 50,
} as const;

export const DEFAULT_ROUNDS: readonly FundingRoundInput[] = [
  {
    id: 'round-1',
    name: 'Seed',
    preMoneyValuation: 15_000_000,
    amountRaised: 3_000_000,
    poolRefreshPct: 0,
  },
  {
    id: 'round-2',
    name: 'Series A',
    preMoneyValuation: 60_000_000,
    amountRaised: 15_000_000,
    poolRefreshPct: 10,
  },
];

export const DEFAULT_INPUT: EquityInput = {
  currency: 'USD',
  grantedShares: 50_000,
  totalCompanyShares: 10_000_000,
  strikePrice: 0.5,
  currentSharePrice: 1.2,
  vestingMonths: 48,
  cliffMonths: 12,
  vestingSchedule: 'monthly',
  acceleration: 'double',
  annualBaseSalary: 150_000,
  targetExitValuation: 250_000_000,
  liquidationPrefMultiple: 1,
  rounds: DEFAULT_ROUNDS,
};

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function computeVestedFraction(
  month: number,
  vestingMonths: number,
  cliffMonths: number,
  schedule: VestingSchedule,
): number {
  if (month <= 0) return 0;
  if (month >= vestingMonths) return 1;
  if (month < cliffMonths) return 0;

  if (schedule === 'monthly') {
    return month / vestingMonths;
  }

  const step = schedule === 'quarterly' ? 3 : 12;
  const elapsedAfterCliff = month - cliffMonths;
  const steppedMonth = cliffMonths + Math.floor(elapsedAfterCliff / step) * step;
  return Math.min(1, steppedMonth / vestingMonths);
}

export function validateInput(input: EquityInput): EquityResult<EquityInput> {
  if (
    !isFiniteInRange(input.grantedShares, LIMITS.minGrantedShares, LIMITS.maxGrantedShares)
  ) {
    return { ok: false, error: 'invalidGrantedShares' };
  }
  if (
    !isFiniteInRange(input.totalCompanyShares, LIMITS.minTotalShares, LIMITS.maxTotalShares)
  ) {
    return { ok: false, error: 'invalidTotalShares' };
  }
  if (input.grantedShares > input.totalCompanyShares) {
    return { ok: false, error: 'grantExceedsTotalShares' };
  }
  if (!isFiniteInRange(input.strikePrice, LIMITS.minPrice, LIMITS.maxPrice)) {
    return { ok: false, error: 'invalidStrikePrice' };
  }
  if (!isFiniteInRange(input.currentSharePrice, LIMITS.minPrice, LIMITS.maxPrice)) {
    return { ok: false, error: 'invalidCurrentPrice' };
  }
  if (
    !Number.isInteger(input.vestingMonths) ||
    !isFiniteInRange(input.vestingMonths, LIMITS.minVestingMonths, LIMITS.maxVestingMonths)
  ) {
    return { ok: false, error: 'invalidVestingMonths' };
  }
  if (
    !Number.isInteger(input.cliffMonths) ||
    !isFiniteInRange(input.cliffMonths, LIMITS.minCliffMonths, input.vestingMonths)
  ) {
    return { ok: false, error: 'invalidCliffMonths' };
  }
  if (
    !isFiniteInRange(input.annualBaseSalary, LIMITS.minBaseSalary, LIMITS.maxBaseSalary)
  ) {
    return { ok: false, error: 'invalidBaseSalary' };
  }
  if (
    !isFiniteInRange(input.targetExitValuation, LIMITS.minExitValuation, LIMITS.maxExitValuation)
  ) {
    return { ok: false, error: 'invalidTargetExit' };
  }
  if (
    !isFiniteInRange(
      input.liquidationPrefMultiple,
      LIMITS.minLiquidationPref,
      LIMITS.maxLiquidationPref,
    )
  ) {
    return { ok: false, error: 'invalidLiquidationPref' };
  }
  if (input.rounds.length > LIMITS.maxRounds) {
    return { ok: false, error: 'tooManyRounds' };
  }

  for (let i = 0; i < input.rounds.length; i++) {
    const round = input.rounds[i];
    if (
      !isFiniteInRange(round.preMoneyValuation, LIMITS.minRoundPreMoney, LIMITS.maxRoundValuation)
    ) {
      return { ok: false, error: 'invalidRoundPreMoney', roundIndex: i };
    }
    if (
      !isFiniteInRange(round.amountRaised, LIMITS.minRoundRaised, LIMITS.maxRoundValuation)
    ) {
      return { ok: false, error: 'invalidRoundRaised', roundIndex: i };
    }
    if (
      !isFiniteInRange(round.poolRefreshPct, LIMITS.minPoolRefreshPct, LIMITS.maxPoolRefreshPct)
    ) {
      return { ok: false, error: 'invalidRoundPoolPct', roundIndex: i };
    }
    const postMoney = round.preMoneyValuation + round.amountRaised;
    if (postMoney <= 0) {
      return { ok: false, error: 'invalidRoundPreMoney', roundIndex: i };
    }
    const investorFraction = round.amountRaised / postMoney;
    const poolFraction = round.poolRefreshPct / 100;
    if (investorFraction + poolFraction >= 0.999999) {
      return { ok: false, error: 'roundPoolExceedsEquity', roundIndex: i };
    }
  }

  return { ok: true, data: input };
}

export function simulateEquity(input: EquityInput): EquityResult<EquitySimulation> {
  const valid = validateInput(input);
  if (!valid.ok) return valid;

  const initialOwnershipFraction = input.grantedShares / input.totalCompanyShares;
  const initialOwnershipPct = initialOwnershipFraction * 100;
  const totalExerciseCost = input.grantedShares * input.strikePrice;
  const currentPaperGrossValue = input.grantedShares * input.currentSharePrice;
  const currentIntrinsicSpread =
    input.grantedShares * Math.max(0, input.currentSharePrice - input.strikePrice);
  const vestingYears = input.vestingMonths / 12;

  const vestingSchedulePoints: VestingPoint[] = [];
  let prevVested = 0;
  for (let m = 0; m <= input.vestingMonths; m++) {
    const frac = computeVestedFraction(
      m,
      input.vestingMonths,
      input.cliffMonths,
      input.vestingSchedule,
    );
    const vestedShares = frac * input.grantedShares;
    const newlyVestedShares = Math.max(0, vestedShares - prevVested);
    prevVested = vestedShares;
    vestingSchedulePoints.push({
      month: m,
      vestedFraction: frac,
      vestedShares,
      newlyVestedShares,
      unvestedShares: Math.max(0, input.grantedShares - vestedShares),
      paperGrossValue: vestedShares * input.currentSharePrice,
      intrinsicSpread: vestedShares * Math.max(0, input.currentSharePrice - input.strikePrice),
      isCliff: input.cliffMonths > 0 && m === input.cliffMonths,
    });
  }

  const cliffShares =
    input.cliffMonths > 0
      ? (input.cliffMonths / input.vestingMonths) * input.grantedShares
      : 0;
  const monthlyAfterCliffShares =
    input.vestingMonths > 0 ? input.grantedShares / input.vestingMonths : 0;

  const grantStage: DilutionStage = {
    id: 'grant',
    label: 'Grant',
    kind: 'grant',
    preMoneyValuation: null,
    amountRaised: 0,
    postMoneyValuation: input.totalCompanyShares * input.currentSharePrice,
    poolRefreshPct: 0,
    investorOwnershipPct: 0,
    roundDilutionPct: 0,
    cumulativeDilutionPct: 0,
    totalSharesAfter: input.totalCompanyShares,
    investorSharesIssued: 0,
    poolSharesIssued: 0,
    sharePrice: input.currentSharePrice,
    employeeOwnershipFraction: initialOwnershipFraction,
    employeeOwnershipPct: initialOwnershipPct,
    paperGrossValue: currentPaperGrossValue,
    paperNetGain: currentPaperGrossValue - totalExerciseCost,
  };

  const dilutionStages: DilutionStage[] = [grantStage];

  let currentShares = input.totalCompanyShares;
  let totalCapitalRaised = 0;

  for (let i = 0; i < input.rounds.length; i++) {
    const round = input.rounds[i];
    const postMoney = round.preMoneyValuation + round.amountRaised;
    const investorFraction = round.amountRaised / postMoney;
    const poolFraction = round.poolRefreshPct / 100;
    const existingRetention = 1 - investorFraction - poolFraction;
    const roundDilutionPct = (1 - existingRetention) * 100;

    const totalSharesAfter = currentShares / existingRetention;
    const investorSharesIssued = investorFraction * totalSharesAfter;
    const poolSharesIssued = poolFraction * totalSharesAfter;
    const sharePrice = postMoney / totalSharesAfter;
    const empFraction = input.grantedShares / totalSharesAfter;
    const empOwnershipPct = empFraction * 100;
    const cumulativeDilutionPct = (1 - empFraction / initialOwnershipFraction) * 100;
    const paperGross = input.grantedShares * sharePrice;

    dilutionStages.push({
      id: round.id,
      label: round.name.trim() || `Round ${i + 1}`,
      kind: 'round',
      preMoneyValuation: round.preMoneyValuation,
      amountRaised: round.amountRaised,
      postMoneyValuation: postMoney,
      poolRefreshPct: round.poolRefreshPct,
      investorOwnershipPct: investorFraction * 100,
      roundDilutionPct,
      cumulativeDilutionPct,
      totalSharesAfter,
      investorSharesIssued,
      poolSharesIssued,
      sharePrice,
      employeeOwnershipFraction: empFraction,
      employeeOwnershipPct: empOwnershipPct,
      paperGrossValue: paperGross,
      paperNetGain: paperGross - totalExerciseCost,
    });

    currentShares = totalSharesAfter;
    totalCapitalRaised += round.amountRaised;
  }

  const finalOwnershipFraction = input.grantedShares / currentShares;
  const finalOwnershipPct = finalOwnershipFraction * 100;
  const cumulativeDilutionPct = (1 - finalOwnershipFraction / initialOwnershipFraction) * 100;
  const liquidationPrefStack = totalCapitalRaised * input.liquidationPrefMultiple;

  const targetGrossProceeds = finalOwnershipFraction * input.targetExitValuation;
  const exitSharePrice = input.targetExitValuation / currentShares;

  dilutionStages.push({
    id: 'exit',
    label: 'Exit',
    kind: 'exit',
    preMoneyValuation: null,
    amountRaised: 0,
    postMoneyValuation: input.targetExitValuation,
    poolRefreshPct: 0,
    investorOwnershipPct: 0,
    roundDilutionPct: 0,
    cumulativeDilutionPct,
    totalSharesAfter: currentShares,
    investorSharesIssued: 0,
    poolSharesIssued: 0,
    sharePrice: exitSharePrice,
    employeeOwnershipFraction: finalOwnershipFraction,
    employeeOwnershipPct: finalOwnershipPct,
    paperGrossValue: targetGrossProceeds,
    paperNetGain: targetGrossProceeds - totalExerciseCost,
  });

  const buildExitRow = (valuation: number, isTarget: boolean): ExitScenarioRow => {
    const grossProceeds = finalOwnershipFraction * valuation;
    const netPreTaxGain = grossProceeds - totalExerciseCost;
    const annualizedNetGain = vestingYears > 0 ? netPreTaxGain / vestingYears : netPreTaxGain;
    const totalAnnualComp = input.annualBaseSalary + annualizedNetGain;
    const equityVsSalaryPct =
      input.annualBaseSalary > 0 ? (annualizedNetGain / input.annualBaseSalary) * 100 : null;
    const multipleOnExercise =
      totalExerciseCost > 0 ? grossProceeds / totalExerciseCost : null;
    return {
      exitValuation: valuation,
      isTarget,
      sharePriceAtExit: valuation / currentShares,
      grossProceeds,
      exerciseCost: totalExerciseCost,
      netPreTaxGain,
      annualizedNetGain,
      totalAnnualComp,
      equityVsSalaryPct,
      clearsLiquidationPref: valuation > liquidationPrefStack,
      multipleOnExercise,
    };
  };

  const valuationSet = new Set<number>(STANDARD_EXIT_VALUATIONS);
  valuationSet.add(input.targetExitValuation);
  const sortedValuations = Array.from(valuationSet).sort((a, b) => a - b);

  const exitScenarios: ExitScenarioRow[] = sortedValuations.map((val) =>
    buildExitRow(val, Math.abs(val - input.targetExitValuation) < 1e-6),
  );
  const targetScenario =
    exitScenarios.find((row) => row.isTarget) ?? buildExitRow(input.targetExitValuation, true);

  return {
    ok: true,
    data: {
      input,
      initialOwnershipFraction,
      initialOwnershipPct,
      finalOwnershipFraction,
      finalOwnershipPct,
      cumulativeDilutionPct,
      totalFullyDilutedSharesAfter: currentShares,
      totalExerciseCost,
      currentPaperGrossValue,
      currentIntrinsicSpread,
      totalCapitalRaised,
      liquidationPrefStack,
      vestingYears,
      cliffShares,
      monthlyAfterCliffShares,
      vestingSchedulePoints,
      dilutionStages,
      exitScenarios,
      targetScenario,
    },
  };
}

function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exp = Math.floor(Math.log10(value));
  const base = Math.pow(10, exp);
  const scaled = value / base;
  if (scaled <= 1) return base;
  if (scaled <= 1.2) return 1.2 * base;
  if (scaled <= 1.5) return 1.5 * base;
  if (scaled <= 2) return 2 * base;
  if (scaled <= 2.5) return 2.5 * base;
  if (scaled <= 5) return 5 * base;
  return 10 * base;
}

export function buildVestingChartGeometry(
  points: readonly VestingPoint[],
  width = 640,
  height = 260,
): VestingChartGeometry {
  const padLeft = 64;
  const padRight = 22;
  const padTop = 26;
  const padBottom = 40;
  const plotW = Math.max(10, width - padLeft - padRight);
  const plotH = Math.max(10, height - padTop - padBottom);

  const lastPoint = points[points.length - 1];
  const maxMonth = Math.max(1, lastPoint ? lastPoint.month : 48);
  const maxShares = Math.max(1, lastPoint ? lastPoint.vestedShares : 100);

  const xOf = (month: number): number => padLeft + (month / maxMonth) * plotW;
  const yOf = (shares: number): number => padTop + (1 - shares / maxShares) * plotH;

  const allPoints: VestingChartPoint[] = points.map((p) => ({
    month: p.month,
    vestedShares: p.vestedShares,
    x: xOf(p.month),
    y: yOf(p.vestedShares),
    isCliff: p.isCliff,
  }));

  let linePath = '';
  for (let i = 0; i < allPoints.length; i++) {
    const curr = allPoints[i];
    if (i === 0) {
      linePath = `M ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
    } else {
      const prev = allPoints[i - 1];
      if (Math.abs(curr.vestedShares - prev.vestedShares) > 1e-9) {
        linePath += ` L ${curr.x.toFixed(2)} ${prev.y.toFixed(2)}`;
      }
      linePath += ` L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
    }
  }

  const baseLineY = padTop + plotH;
  const lastCoord = allPoints[allPoints.length - 1];
  const firstCoord = allPoints[0];
  const areaPath =
    allPoints.length > 0 && lastCoord && firstCoord
      ? `${linePath} L ${lastCoord.x.toFixed(2)} ${baseLineY.toFixed(2)} L ${firstCoord.x.toFixed(2)} ${baseLineY.toFixed(2)} Z`
      : '';

  const yTickValues: number[] = [0, 0.25, 0.5, 0.75, 1].map((frac) => maxShares * frac);
  const yTicks: ChartTick[] = yTickValues.map((value) => ({
    value,
    pos: yOf(value),
  }));

  const stepMonth =
    maxMonth <= 12 ? 3 : maxMonth <= 24 ? 6 : maxMonth <= 60 ? 12 : 24;
  const xTickMonths: number[] = [0];
  for (let m = stepMonth; m < maxMonth; m += stepMonth) {
    xTickMonths.push(m);
  }
  if (xTickMonths[xTickMonths.length - 1] !== maxMonth) {
    xTickMonths.push(maxMonth);
  }
  const xTicks: ChartTick[] = xTickMonths.map((month) => ({
    value: month,
    pos: xOf(month),
  }));

  const cliffPoint = allPoints.find((p) => p.isCliff) ?? null;
  const milestonePoints = allPoints.filter(
    (p) => p.month > 0 && (p.month === maxMonth || p.month % stepMonth === 0 || p.isCliff),
  );

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    plotW,
    plotH,
    maxMonth,
    maxShares,
    linePath,
    areaPath,
    xTicks,
    yTicks,
    cliffPoint,
    milestonePoints,
    allPoints,
  };
}

export function buildDilutionChartGeometry(
  stages: readonly DilutionStage[],
  width = 640,
  height = 260,
): DilutionChartGeometry {
  const padLeft = 58;
  const padRight = 24;
  const padTop = 34;
  const padBottom = 52;
  const plotW = Math.max(10, width - padLeft - padRight);
  const plotH = Math.max(10, height - padTop - padBottom);

  const initialOwnershipPct = stages[0]?.employeeOwnershipPct ?? 0;
  const rawMax = Math.max(0.01, ...stages.map((s) => s.employeeOwnershipPct));
  const maxOwnershipPct = niceCeil(rawMax * 1.15);

  const yOf = (pct: number): number => padTop + (1 - pct / maxOwnershipPct) * plotH;

  const count = Math.max(1, stages.length);
  const slotW = plotW / count;
  const barWidth = Math.min(76, Math.max(24, slotW * 0.54));

  const bars: DilutionBarGeometry[] = stages.map((stage, i) => {
    const centerX = padLeft + slotW * i + slotW / 2;
    const x = centerX - barWidth / 2;
    const y = yOf(stage.employeeOwnershipPct);
    const barHeight = Math.max(2, padTop + plotH - y);
    return {
      id: stage.id,
      label: stage.label,
      kind: stage.kind,
      ownershipPct: stage.employeeOwnershipPct,
      roundDilutionPct: stage.roundDilutionPct,
      x,
      y,
      barWidth,
      barHeight,
      centerX,
    };
  });

  const yTicks: ChartTick[] = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
    const value = maxOwnershipPct * frac;
    return { value, pos: yOf(value) };
  });

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    plotW,
    plotH,
    maxOwnershipPct,
    initialLineY: yOf(initialOwnershipPct),
    initialOwnershipPct,
    yTicks,
    bars,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildVestingCsv(
  points: readonly VestingPoint[],
  headers: CsvHeaders,
  yesLabel: string,
  noLabel: string,
): string {
  const headerLine = [
    headers.month,
    headers.vestedFractionPct,
    headers.vestedShares,
    headers.newlyVestedShares,
    headers.unvestedShares,
    headers.currentGrossValue,
    headers.intrinsicSpread,
    headers.isCliff,
  ]
    .map(escapeCsvCell)
    .join(',');

  const lines: string[] = [headerLine];
  for (const pt of points) {
    lines.push(
      [
        String(pt.month),
        (pt.vestedFraction * 100).toFixed(2),
        Math.round(pt.vestedShares).toString(),
        Math.round(pt.newlyVestedShares).toString(),
        Math.round(pt.unvestedShares).toString(),
        pt.paperGrossValue.toFixed(2),
        pt.intrinsicSpread.toFixed(2),
        pt.isCliff ? yesLabel : noLabel,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return lines.join('\r\n');
}

export function buildOfferSummaryText(
  sim: EquitySimulation,
  labels: SummaryLabels,
  formatMoney: (value: number) => string,
  formatSharePrice: (value: number) => string,
  formatShares: (value: number) => string,
  formatPct: (pct: number) => string,
): string {
  const lines: string[] = [
    labels.title,
    `${labels.grantLabel}: ${formatShares(sim.input.grantedShares)} / ${formatShares(sim.input.totalCompanyShares)} (${formatPct(sim.initialOwnershipPct)} -> ${formatPct(sim.finalOwnershipPct)})`,
    `${labels.exerciseCostLabel}: ${formatMoney(sim.totalExerciseCost)} (@ ${formatSharePrice(sim.input.strikePrice)})`,
    `${labels.currentPriceLabel}: ${formatSharePrice(sim.input.currentSharePrice)} (${formatMoney(sim.currentPaperGrossValue)})`,
    `${labels.vestingLabel}: ${sim.input.vestingMonths} ${labels.vestingMonthsUnit} | ${labels.cliffLabel}: ${sim.input.cliffMonths} ${labels.vestingMonthsUnit}`,
    '',
    labels.roundsHeading,
  ];

  const roundsOnly = sim.dilutionStages.filter((s) => s.kind === 'round');
  if (roundsOnly.length === 0) {
    lines.push(`- ${labels.noRoundsLabel}`);
  } else {
    for (const r of roundsOnly) {
      lines.push(
        `- ${r.label}: ${formatPct(r.employeeOwnershipPct)} (${labels.dilutionTag} ${formatPct(r.roundDilutionPct)}, ${labels.sharePriceTag} ${formatSharePrice(r.sharePrice)})`,
      );
    }
  }

  lines.push('');
  lines.push(`${labels.targetExitHeading}: ${formatMoney(sim.targetScenario.exitValuation)}`);
  lines.push(`- ${labels.grossProceedsLabel}: ${formatMoney(sim.targetScenario.grossProceeds)}`);
  lines.push(`- ${labels.netGainLabel}: ${formatMoney(sim.targetScenario.netPreTaxGain)}`);
  lines.push(`- ${labels.annualizedLabel}: ${formatMoney(sim.targetScenario.annualizedNetGain)}`);
  lines.push(`- ${labels.totalAnnualCompLabel}: ${formatMoney(sim.targetScenario.totalAnnualComp)}`);
  lines.push(`- ${labels.prefStackLabel}: ${formatMoney(sim.liquidationPrefStack)}`);
  lines.push('');
  lines.push(labels.disclaimer);

  return lines.join('\n');
}
