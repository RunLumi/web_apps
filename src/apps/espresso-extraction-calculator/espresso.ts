export type SolverMode = 'solveEy' | 'solveTds';

export type TasteTag = 'none' | 'sour' | 'balanced' | 'bitter' | 'watery' | 'heavy';

export type ExtractionZone = 'under' | 'ideal' | 'over';

export type ShotStyle = 'ristretto' | 'espresso' | 'lungo';

export type TimeZone = 'fast' | 'slightlyFast' | 'ideal' | 'slightlySlow' | 'choked';

export type DialInStatus = 'dialed' | 'turboOk' | 'under' | 'over' | 'fast' | 'slow' | 'adjust';

export type ValidationError =
  | 'doseRange'
  | 'yieldRange'
  | 'shotTimeRange'
  | 'tdsRange'
  | 'targetEyRange'
  | 'bypassRange';

export type PresetId = 'classic' | 'ristretto' | 'modernLight' | 'turbo' | 'lungo';

export type StylePreset = {
  id: PresetId;
  doseG: number;
  yieldG: number;
  shotTimeS: number;
  tdsPct: number;
  targetEyPct: number;
};

export type EspressoInput = {
  mode: SolverMode;
  doseG: number;
  yieldG: number;
  shotTimeS: number;
  tdsPct: number;
  targetEyPct: number;
  bypassWaterG: number;
  tasteTag: TasteTag;
};

export type AdviceCode =
  | 'timeIdeal'
  | 'timeFastGrindFiner'
  | 'timeSlightlyFast'
  | 'timeSlightlySlow'
  | 'timeChokedGrindCoarser'
  | 'turboProfile'
  | 'eySweetSpot'
  | 'eyLowPush'
  | 'eyHighPullBack'
  | 'tasteSour'
  | 'tasteBalanced'
  | 'tasteBitter'
  | 'tasteWatery'
  | 'tasteHeavy';

export type AdviceItem = {
  code: AdviceCode;
  tone: 'good' | 'warn' | 'info';
  suggestedYieldG?: number;
  suggestedDoseG?: number;
  suggestedBypassG?: number;
};

export type IsoRatioSegment = {
  ratio: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  labelX: number;
  labelY: number;
};

export type ChartPoint = {
  eyPct: number;
  tdsPct: number;
  clampedEy: number;
  clampedTds: number;
  isOutOfBounds: boolean;
};

export type EspressoResult = {
  mode: SolverMode;
  doseG: number;
  yieldG: number;
  shotTimeS: number;
  brewRatio: number;
  tdsPct: number;
  eyPct: number;
  dissolvedSolidsG: number;
  flowRateGps: number;
  bypassWaterG: number;
  finalBeverageG: number;
  totalWaterRatio: number;
  dilutedTdsPct: number;
  dilutionFactor: number;
  extractionZone: ExtractionZone;
  shotStyle: ShotStyle;
  timeZone: TimeZone;
  dialInStatus: DialInStatus;
  advice: AdviceItem[];
  chartPoint: ChartPoint;
  suggestedYieldLowG: number;
  suggestedYieldHighG: number;
};

export type CalcOutput =
  | { ok: true; value: EspressoResult }
  | { ok: false; error: ValidationError };

export const LIMITS = {
  doseMin: 5,
  doseMax: 35,
  yieldMin: 10,
  yieldMax: 120,
  shotTimeMin: 8,
  shotTimeMax: 90,
  tdsMin: 1,
  tdsMax: 25,
  targetEyMin: 10,
  targetEyMax: 30,
  bypassMin: 0,
  bypassMax: 500,
} as const;

export const CHART_BOUNDS = {
  eyMin: 14,
  eyMax: 26,
  tdsMin: 6,
  tdsMax: 16,
  sweetEyMin: 18,
  sweetEyMax: 22,
} as const;

export const STYLE_PRESETS: readonly StylePreset[] = [
  {
    id: 'classic',
    doseG: 18,
    yieldG: 36,
    shotTimeS: 28,
    tdsPct: 10.0,
    targetEyPct: 20.0,
  },
  {
    id: 'ristretto',
    doseG: 18,
    yieldG: 27,
    shotTimeS: 26,
    tdsPct: 12.5,
    targetEyPct: 18.8,
  },
  {
    id: 'modernLight',
    doseG: 18,
    yieldG: 45,
    shotTimeS: 27,
    tdsPct: 8.4,
    targetEyPct: 21.0,
  },
  {
    id: 'turbo',
    doseG: 18,
    yieldG: 54,
    shotTimeS: 16,
    tdsPct: 7.2,
    targetEyPct: 21.6,
  },
  {
    id: 'lungo',
    doseG: 18,
    yieldG: 54,
    shotTimeS: 35,
    tdsPct: 6.8,
    targetEyPct: 20.4,
  },
] as const;

export const ISO_RATIOS: readonly number[] = [1.5, 2.0, 2.5, 3.0] as const;

export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function calcBrewRatio(doseG: number, yieldG: number): number {
  return yieldG / doseG;
}

export function calcExtractionYield(doseG: number, yieldG: number, tdsPct: number): number {
  return (yieldG * tdsPct) / doseG;
}

export function calcRequiredTds(doseG: number, yieldG: number, targetEyPct: number): number {
  return (targetEyPct * doseG) / yieldG;
}

export function calcDilutedTds(yieldG: number, tdsPct: number, bypassWaterG: number): number {
  return (yieldG * tdsPct) / (yieldG + bypassWaterG);
}

export function calcFlowRate(yieldG: number, shotTimeS: number): number {
  return yieldG / shotTimeS;
}

export function classifyExtractionZone(eyPct: number): ExtractionZone {
  if (eyPct < CHART_BOUNDS.sweetEyMin) return 'under';
  if (eyPct > CHART_BOUNDS.sweetEyMax) return 'over';
  return 'ideal';
}

export function classifyShotStyle(brewRatio: number): ShotStyle {
  if (brewRatio < 1.8) return 'ristretto';
  if (brewRatio <= 2.5) return 'espresso';
  return 'lungo';
}

export function classifyTimeZone(shotTimeS: number): TimeZone {
  if (shotTimeS < 22) return 'fast';
  if (shotTimeS < 25) return 'slightlyFast';
  if (shotTimeS <= 32) return 'ideal';
  if (shotTimeS <= 36) return 'slightlySlow';
  return 'choked';
}

export function computeIsoRatioSegment(ratio: number): IsoRatioSegment | null {
  const { eyMin, eyMax, tdsMin, tdsMax } = CHART_BOUNDS;
  const eyAtTdsMin = tdsMin * ratio;
  const eyAtTdsMax = tdsMax * ratio;
  const startEy = Math.max(eyMin, eyAtTdsMin);
  const endEy = Math.min(eyMax, eyAtTdsMax);
  if (startEy >= endEy) return null;

  const y1 = startEy / ratio;
  const y2 = endEy / ratio;

  return {
    ratio,
    x1: startEy,
    y1,
    x2: endEy,
    y2,
    labelX: endEy,
    labelY: y2,
  };
}

export function buildDialInAdvice(params: {
  doseG: number;
  yieldG: number;
  shotTimeS: number;
  brewRatio: number;
  eyPct: number;
  tdsPct: number;
  tasteTag: TasteTag;
}): { status: DialInStatus; items: AdviceItem[] } {
  const { doseG, yieldG, shotTimeS, brewRatio, eyPct, tasteTag } = params;
  const extractionZone = classifyExtractionZone(eyPct);
  const timeZone = classifyTimeZone(shotTimeS);
  const isTurboShot = timeZone === 'fast' && brewRatio >= 2.7 && extractionZone === 'ideal';
  const items: AdviceItem[] = [];

  if (isTurboShot) {
    items.push({ code: 'turboProfile', tone: 'info' });
  } else if (timeZone === 'fast') {
    items.push({
      code: 'timeFastGrindFiner',
      tone: 'warn',
      suggestedYieldG: Math.round(yieldG + 4),
    });
  } else if (timeZone === 'slightlyFast') {
    items.push({ code: 'timeSlightlyFast', tone: 'info' });
  } else if (timeZone === 'ideal') {
    items.push({ code: 'timeIdeal', tone: 'good' });
  } else if (timeZone === 'slightlySlow') {
    items.push({ code: 'timeSlightlySlow', tone: 'info' });
  } else {
    items.push({
      code: 'timeChokedGrindCoarser',
      tone: 'warn',
      suggestedYieldG: Math.max(LIMITS.yieldMin, Math.round(yieldG - 4)),
    });
  }

  if (extractionZone === 'under') {
    items.push({
      code: 'eyLowPush',
      tone: 'warn',
      suggestedYieldG: Math.min(LIMITS.yieldMax, Math.round(yieldG + 5)),
    });
  } else if (extractionZone === 'over') {
    items.push({
      code: 'eyHighPullBack',
      tone: 'warn',
      suggestedYieldG: Math.max(LIMITS.yieldMin, Math.round(yieldG - 5)),
    });
  } else {
    items.push({ code: 'eySweetSpot', tone: 'good' });
  }

  switch (tasteTag) {
    case 'sour':
      items.push({
        code: 'tasteSour',
        tone: 'warn',
        suggestedYieldG: Math.min(LIMITS.yieldMax, Math.round(yieldG + 5)),
      });
      break;
    case 'bitter':
      items.push({
        code: 'tasteBitter',
        tone: 'warn',
        suggestedYieldG: Math.max(LIMITS.yieldMin, Math.round(yieldG - 5)),
      });
      break;
    case 'watery':
      items.push({
        code: 'tasteWatery',
        tone: 'warn',
        suggestedDoseG: Math.min(LIMITS.doseMax, roundTo(doseG + 0.5, 1)),
        suggestedYieldG: Math.max(LIMITS.yieldMin, Math.round(doseG * 2)),
      });
      break;
    case 'heavy':
      items.push({
        code: 'tasteHeavy',
        tone: 'info',
        suggestedYieldG: Math.min(LIMITS.yieldMax, Math.round(yieldG + 5)),
        suggestedBypassG: 15,
      });
      break;
    case 'balanced':
      items.push({ code: 'tasteBalanced', tone: 'good' });
      break;
    case 'none':
      break;
  }

  let status: DialInStatus = 'adjust';
  if (isTurboShot && (tasteTag === 'none' || tasteTag === 'balanced')) {
    status = 'turboOk';
  } else if (
    extractionZone === 'ideal' &&
    timeZone === 'ideal' &&
    (tasteTag === 'none' || tasteTag === 'balanced')
  ) {
    status = 'dialed';
  } else if (extractionZone === 'under' || tasteTag === 'sour') {
    status = 'under';
  } else if (extractionZone === 'over' || tasteTag === 'bitter') {
    status = 'over';
  } else if (timeZone === 'fast') {
    status = 'fast';
  } else if (timeZone === 'choked') {
    status = 'slow';
  }

  return { status, items };
}

export function calculateEspresso(input: EspressoInput): CalcOutput {
  if (
    !Number.isFinite(input.doseG) ||
    input.doseG < LIMITS.doseMin ||
    input.doseG > LIMITS.doseMax
  ) {
    return { ok: false, error: 'doseRange' };
  }
  if (
    !Number.isFinite(input.yieldG) ||
    input.yieldG < LIMITS.yieldMin ||
    input.yieldG > LIMITS.yieldMax
  ) {
    return { ok: false, error: 'yieldRange' };
  }
  if (
    !Number.isFinite(input.shotTimeS) ||
    input.shotTimeS < LIMITS.shotTimeMin ||
    input.shotTimeS > LIMITS.shotTimeMax
  ) {
    return { ok: false, error: 'shotTimeRange' };
  }
  if (
    !Number.isFinite(input.bypassWaterG) ||
    input.bypassWaterG < LIMITS.bypassMin ||
    input.bypassWaterG > LIMITS.bypassMax
  ) {
    return { ok: false, error: 'bypassRange' };
  }

  let tdsPct = input.tdsPct;
  let eyPct = input.targetEyPct;

  if (input.mode === 'solveEy') {
    if (
      !Number.isFinite(input.tdsPct) ||
      input.tdsPct < LIMITS.tdsMin ||
      input.tdsPct > LIMITS.tdsMax
    ) {
      return { ok: false, error: 'tdsRange' };
    }
    eyPct = calcExtractionYield(input.doseG, input.yieldG, tdsPct);
  } else {
    if (
      !Number.isFinite(input.targetEyPct) ||
      input.targetEyPct < LIMITS.targetEyMin ||
      input.targetEyPct > LIMITS.targetEyMax
    ) {
      return { ok: false, error: 'targetEyRange' };
    }
    tdsPct = calcRequiredTds(input.doseG, input.yieldG, eyPct);
  }

  const brewRatio = calcBrewRatio(input.doseG, input.yieldG);
  const dissolvedSolidsG = input.yieldG * (tdsPct / 100);
  const flowRateGps = calcFlowRate(input.yieldG, input.shotTimeS);
  const finalBeverageG = input.yieldG + input.bypassWaterG;
  const totalWaterRatio = finalBeverageG / input.doseG;
  const dilutedTdsPct = calcDilutedTds(input.yieldG, tdsPct, input.bypassWaterG);
  const dilutionFactor = finalBeverageG / input.yieldG;

  const extractionZone = classifyExtractionZone(eyPct);
  const shotStyle = classifyShotStyle(brewRatio);
  const timeZone = classifyTimeZone(input.shotTimeS);

  const { status: dialInStatus, items: advice } = buildDialInAdvice({
    doseG: input.doseG,
    yieldG: input.yieldG,
    shotTimeS: input.shotTimeS,
    brewRatio,
    eyPct,
    tdsPct,
    tasteTag: input.tasteTag,
  });

  const clampedEy = clamp(eyPct, CHART_BOUNDS.eyMin, CHART_BOUNDS.eyMax);
  const clampedTds = clamp(tdsPct, CHART_BOUNDS.tdsMin, CHART_BOUNDS.tdsMax);
  const isOutOfBounds =
    eyPct < CHART_BOUNDS.eyMin ||
    eyPct > CHART_BOUNDS.eyMax ||
    tdsPct < CHART_BOUNDS.tdsMin ||
    tdsPct > CHART_BOUNDS.tdsMax;

  const suggestedYieldLowG = tdsPct > 0 ? roundTo((CHART_BOUNDS.sweetEyMin * input.doseG) / tdsPct, 1) : 0;
  const suggestedYieldHighG = tdsPct > 0 ? roundTo((CHART_BOUNDS.sweetEyMax * input.doseG) / tdsPct, 1) : 0;

  return {
    ok: true,
    value: {
      mode: input.mode,
      doseG: input.doseG,
      yieldG: input.yieldG,
      shotTimeS: input.shotTimeS,
      brewRatio,
      tdsPct,
      eyPct,
      dissolvedSolidsG,
      flowRateGps,
      bypassWaterG: input.bypassWaterG,
      finalBeverageG,
      totalWaterRatio,
      dilutedTdsPct,
      dilutionFactor,
      extractionZone,
      shotStyle,
      timeZone,
      dialInStatus,
      advice,
      chartPoint: {
        eyPct,
        tdsPct,
        clampedEy,
        clampedTds,
        isOutOfBounds,
      },
      suggestedYieldLowG,
      suggestedYieldHighG,
    },
  };
}
