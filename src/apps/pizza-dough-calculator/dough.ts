export type PizzaStyleId =
  | 'neapolitan'
  | 'new-york'
  | 'detroit'
  | 'roman-teglia'
  | 'sicilian'
  | 'same-day';

export type WeightUnit = 'g' | 'oz';
export type TempUnit = 'C' | 'F';
export type YeastType = 'idy' | 'ady' | 'fresh' | 'sourdough';
export type PanShape = 'round' | 'rect';
export type LengthUnit = 'cm' | 'in';

export type ThicknessClass = 'thin' | 'classic' | 'pan' | 'thick';

export type TimelineStepId =
  | 'mix'
  | 'fold'
  | 'ball'
  | 'cold'
  | 'temper'
  | 'stretch'
  | 'bake';

export type PanPreset = {
  shape: PanShape;
  diameterCm: number;
  widthCm: number;
  lengthCm: number;
};

export type PizzaStylePreset = {
  id: PizzaStyleId;
  ballCount: number;
  ballWeightG: number;
  hydrationPct: number;
  saltPct: number;
  oilPct: number;
  sugarPct: number;
  bulkHours: number;
  coldHours: number;
  roomTempC: number;
  bakeTempC: number;
  pan: PanPreset;
  targetDf: number;
};

export type DoughInput = {
  ballCount: number;
  ballWeight: number;
  weightUnit: WeightUnit;
  hydrationPct: number;
  saltPct: number;
  oilPct: number;
  sugarPct: number;
  yeastType: YeastType;
  sourdoughPct: number;
  roomTemp: number;
  tempUnit: TempUnit;
  bulkHours: number;
  coldHours: number;
};

export type IngredientKey =
  | 'flour'
  | 'water'
  | 'salt'
  | 'oil'
  | 'sugar'
  | 'yeast'
  | 'sourdough';

export type IngredientLine = {
  key: IngredientKey;
  grams: number;
  bakersPct: number;
  shareOfTotal: number;
};

export type YeastEquivalents = {
  idyPct: number;
  adyPct: number;
  freshPct: number;
  idyG: number;
  adyG: number;
  freshG: number;
};

export type DoughResult = {
  ballCount: number;
  ballWeightG: number;
  totalDoughG: number;
  flourG: number;
  waterG: number;
  saltG: number;
  oilG: number;
  sugarG: number;
  leavenerG: number;
  leavenerPct: number;
  totalBakersPct: number;
  roomTempC: number;
  effectiveHours21C: number;
  yeast: YeastEquivalents;
  sourdoughInfo: {
    starterFlourG: number;
    starterWaterG: number;
    totalFlourG: number;
    totalWaterG: number;
    effectiveHydrationPct: number;
  } | null;
  ingredients: IngredientLine[];
};

export type PanEstimate = {
  areaCm2: number;
  doughFactorGPerCm2: number;
  thickness: ThicknessClass;
  recommendedWeightG: number;
  totalPansAreaCm2: number;
};

export type LocalTimestamp = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

export type TimelineStep = {
  id: TimelineStepId;
  at: LocalTimestamp;
  epochMinutes: number;
  durationMinutes: number;
  tempC: number;
};

export type ValidationErrorKey =
  | 'errorBallCount'
  | 'errorBallWeight'
  | 'errorHydration'
  | 'errorSalt'
  | 'errorOil'
  | 'errorSugar'
  | 'errorSourdough'
  | 'errorRoomTemp'
  | 'errorBulkHours'
  | 'errorColdHours'
  | 'errorTargetTime'
  | 'errorPanSize';

export const GRAMS_PER_OZ = 28.349523125;
export const CM_PER_IN = 2.54;
export const COLD_TEMP_C = 4;
export const REF_ROOM_TEMP_C = 21;
export const FRIDGE_RATE_RELATIVE = 0.18;
export const WARMUP_HOURS_AFTER_COLD = 1.5;
export const STRETCH_PREP_MINUTES = 30;
export const BALL_STAGE_MINUTES = 15;
export const YEAST_MODEL_K = 1.65;
export const YEAST_MODEL_EXP = 1.05;
export const MIN_IDY_PCT = 0.02;
export const MAX_IDY_PCT = 2.5;

export const YEAST_RATIOS: Readonly<Record<'idy' | 'ady' | 'fresh', number>> = {
  idy: 1,
  ady: 1.25,
  fresh: 3,
};

export const BOUNDS = {
  minBallCount: 1,
  maxBallCount: 50,
  minBallWeightG: 100,
  maxBallWeightG: 2500,
  minHydration: 45,
  maxHydration: 100,
  minSalt: 0,
  maxSalt: 5,
  minOil: 0,
  maxOil: 10,
  minSugar: 0,
  maxSugar: 10,
  minSourdough: 1,
  maxSourdough: 40,
  minRoomTempC: 10,
  maxRoomTempC: 38,
  minBulkHours: 0.5,
  maxBulkHours: 72,
  minColdHours: 0,
  maxColdHours: 120,
  minPanCm: 10,
  maxPanCm: 80,
} as const;

export const PIZZA_STYLE_PRESETS: readonly PizzaStylePreset[] = [
  {
    id: 'neapolitan',
    ballCount: 4,
    ballWeightG: 250,
    hydrationPct: 62,
    saltPct: 2.8,
    oilPct: 0,
    sugarPct: 0,
    bulkHours: 2,
    coldHours: 22,
    roomTempC: 21,
    bakeTempC: 450,
    pan: { shape: 'round', diameterCm: 30, widthCm: 25, lengthCm: 35 },
    targetDf: 0.35,
  },
  {
    id: 'new-york',
    ballCount: 4,
    ballWeightG: 280,
    hydrationPct: 63,
    saltPct: 2.2,
    oilPct: 2.0,
    sugarPct: 1.5,
    bulkHours: 2,
    coldHours: 46,
    roomTempC: 21,
    bakeTempC: 260,
    pan: { shape: 'round', diameterCm: 35, widthCm: 25, lengthCm: 35 },
    targetDf: 0.30,
  },
  {
    id: 'detroit',
    ballCount: 2,
    ballWeightG: 340,
    hydrationPct: 72,
    saltPct: 2.5,
    oilPct: 2.0,
    sugarPct: 0,
    bulkHours: 2,
    coldHours: 22,
    roomTempC: 22,
    bakeTempC: 260,
    pan: { shape: 'rect', diameterCm: 30, widthCm: 20, lengthCm: 25 },
    targetDf: 0.68,
  },
  {
    id: 'roman-teglia',
    ballCount: 2,
    ballWeightG: 650,
    hydrationPct: 80,
    saltPct: 2.5,
    oilPct: 2.5,
    sugarPct: 0,
    bulkHours: 1,
    coldHours: 47,
    roomTempC: 21,
    bakeTempC: 250,
    pan: { shape: 'rect', diameterCm: 30, widthCm: 30, lengthCm: 40 },
    targetDf: 0.54,
  },
  {
    id: 'sicilian',
    ballCount: 2,
    ballWeightG: 580,
    hydrationPct: 68,
    saltPct: 2.3,
    oilPct: 3.0,
    sugarPct: 1.0,
    bulkHours: 2,
    coldHours: 22,
    roomTempC: 22,
    bakeTempC: 245,
    pan: { shape: 'rect', diameterCm: 30, widthCm: 30, lengthCm: 40 },
    targetDf: 0.48,
  },
  {
    id: 'same-day',
    ballCount: 4,
    ballWeightG: 260,
    hydrationPct: 64,
    saltPct: 2.5,
    oilPct: 1.0,
    sugarPct: 0.5,
    bulkHours: 4,
    coldHours: 0,
    roomTempC: 22,
    bakeTempC: 250,
    pan: { shape: 'round', diameterCm: 30, widthCm: 25, lengthCm: 35 },
    targetDf: 0.37,
  },
];

export const DEFAULT_STYLE_ID: PizzaStyleId = 'neapolitan';
export const DEFAULT_TARGET_BAKE_TIME = '2026-12-26T19:00';

export function getStylePreset(id: PizzaStyleId): PizzaStylePreset {
  return PIZZA_STYLE_PRESETS.find((p) => p.id === id) ?? PIZZA_STYLE_PRESETS[0];
}

export function ozToGrams(oz: number): number {
  return oz * GRAMS_PER_OZ;
}

export function gramsToOz(g: number): number {
  return g / GRAMS_PER_OZ;
}

export function fToC(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function cToF(c: number): number {
  return (c * 9) / 5 + 32;
}

export function inToCm(inches: number): number {
  return inches * CM_PER_IN;
}

export function cmToIn(cm: number): number {
  return cm / CM_PER_IN;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Estimates required Instant Dry Yeast (% of flour weight) using a Q10-style
 * room temperature factor (doubling every +8°C around 21°C), a 4°C cold
 * fermentation slowdown factor, and a 1.5h room-temp warmup when cold proofing.
 */
export function estimateIdyPercent(
  roomTempC: number,
  bulkHours: number,
  coldHours: number,
): { idyPct: number; effectiveHours21C: number } {
  const roomRate = Math.pow(2, (roomTempC - REF_ROOM_TEMP_C) / 8);
  const warmupHours = coldHours > 0 ? WARMUP_HOURS_AFTER_COLD : 0;
  const effectiveHours21C = Math.max(
    0.25,
    bulkHours * roomRate + coldHours * FRIDGE_RATE_RELATIVE + warmupHours,
  );
  const raw = YEAST_MODEL_K / Math.pow(effectiveHours21C, YEAST_MODEL_EXP);
  const idyPct = clamp(raw, MIN_IDY_PCT, MAX_IDY_PCT);
  return { idyPct, effectiveHours21C };
}

export function convertYeastPercent(
  idyPct: number,
  target: 'idy' | 'ady' | 'fresh',
): number {
  return idyPct * YEAST_RATIOS[target];
}

export function validateDoughInput(input: DoughInput): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];
  if (
    !Number.isFinite(input.ballCount) ||
    !Number.isInteger(input.ballCount) ||
    input.ballCount < BOUNDS.minBallCount ||
    input.ballCount > BOUNDS.maxBallCount
  ) {
    errors.push('errorBallCount');
  }

  const weightG =
    input.weightUnit === 'oz' ? ozToGrams(input.ballWeight) : input.ballWeight;
  if (
    !Number.isFinite(weightG) ||
    weightG < BOUNDS.minBallWeightG ||
    weightG > BOUNDS.maxBallWeightG
  ) {
    errors.push('errorBallWeight');
  }

  if (
    !Number.isFinite(input.hydrationPct) ||
    input.hydrationPct < BOUNDS.minHydration ||
    input.hydrationPct > BOUNDS.maxHydration
  ) {
    errors.push('errorHydration');
  }

  if (
    !Number.isFinite(input.saltPct) ||
    input.saltPct < BOUNDS.minSalt ||
    input.saltPct > BOUNDS.maxSalt
  ) {
    errors.push('errorSalt');
  }

  if (
    !Number.isFinite(input.oilPct) ||
    input.oilPct < BOUNDS.minOil ||
    input.oilPct > BOUNDS.maxOil
  ) {
    errors.push('errorOil');
  }

  if (
    !Number.isFinite(input.sugarPct) ||
    input.sugarPct < BOUNDS.minSugar ||
    input.sugarPct > BOUNDS.maxSugar
  ) {
    errors.push('errorSugar');
  }

  if (
    input.yeastType === 'sourdough' &&
    (!Number.isFinite(input.sourdoughPct) ||
      input.sourdoughPct < BOUNDS.minSourdough ||
      input.sourdoughPct > BOUNDS.maxSourdough)
  ) {
    errors.push('errorSourdough');
  }

  const roomTempC =
    input.tempUnit === 'F' ? fToC(input.roomTemp) : input.roomTemp;
  if (
    !Number.isFinite(roomTempC) ||
    roomTempC < BOUNDS.minRoomTempC ||
    roomTempC > BOUNDS.maxRoomTempC
  ) {
    errors.push('errorRoomTemp');
  }

  if (
    !Number.isFinite(input.bulkHours) ||
    input.bulkHours < BOUNDS.minBulkHours ||
    input.bulkHours > BOUNDS.maxBulkHours
  ) {
    errors.push('errorBulkHours');
  }

  if (
    !Number.isFinite(input.coldHours) ||
    input.coldHours < BOUNDS.minColdHours ||
    input.coldHours > BOUNDS.maxColdHours
  ) {
    errors.push('errorColdHours');
  }

  return errors;
}

export function calculateDough(input: DoughInput): DoughResult | null {
  if (validateDoughInput(input).length > 0) return null;

  const ballWeightG =
    input.weightUnit === 'oz' ? ozToGrams(input.ballWeight) : input.ballWeight;
  const roomTempC =
    input.tempUnit === 'F' ? fToC(input.roomTemp) : input.roomTemp;
  const totalDoughG = input.ballCount * ballWeightG;

  const { idyPct, effectiveHours21C } = estimateIdyPercent(
    roomTempC,
    input.bulkHours,
    input.coldHours,
  );

  const adyPct = convertYeastPercent(idyPct, 'ady');
  const freshPct = convertYeastPercent(idyPct, 'fresh');

  const leavenerPct =
    input.yeastType === 'sourdough'
      ? input.sourdoughPct
      : input.yeastType === 'ady'
        ? adyPct
        : input.yeastType === 'fresh'
          ? freshPct
          : idyPct;

  const totalBakersPct =
    100 +
    input.hydrationPct +
    input.saltPct +
    input.oilPct +
    input.sugarPct +
    leavenerPct;

  const flourG = (totalDoughG * 100) / totalBakersPct;
  const waterG = (flourG * input.hydrationPct) / 100;
  const saltG = (flourG * input.saltPct) / 100;
  const oilG = (flourG * input.oilPct) / 100;
  const sugarG = (flourG * input.sugarPct) / 100;
  const leavenerG = (flourG * leavenerPct) / 100;

  const yeast: YeastEquivalents = {
    idyPct,
    adyPct,
    freshPct,
    idyG: (flourG * idyPct) / 100,
    adyG: (flourG * adyPct) / 100,
    freshG: (flourG * freshPct) / 100,
  };

  const sourdoughInfo =
    input.yeastType === 'sourdough'
      ? (() => {
          const starterFlourG = leavenerG / 2;
          const starterWaterG = leavenerG / 2;
          const totalFlourG = flourG + starterFlourG;
          const totalWaterG = waterG + starterWaterG;
          return {
            starterFlourG,
            starterWaterG,
            totalFlourG,
            totalWaterG,
            effectiveHydrationPct: (totalWaterG / totalFlourG) * 100,
          };
        })()
      : null;

  const ingredients: IngredientLine[] = [
    {
      key: 'flour',
      grams: flourG,
      bakersPct: 100,
      shareOfTotal: flourG / totalDoughG,
    },
    {
      key: 'water',
      grams: waterG,
      bakersPct: input.hydrationPct,
      shareOfTotal: waterG / totalDoughG,
    },
    {
      key: 'salt',
      grams: saltG,
      bakersPct: input.saltPct,
      shareOfTotal: saltG / totalDoughG,
    },
  ];

  if (input.oilPct > 0) {
    ingredients.push({
      key: 'oil',
      grams: oilG,
      bakersPct: input.oilPct,
      shareOfTotal: oilG / totalDoughG,
    });
  }

  if (input.sugarPct > 0) {
    ingredients.push({
      key: 'sugar',
      grams: sugarG,
      bakersPct: input.sugarPct,
      shareOfTotal: sugarG / totalDoughG,
    });
  }

  ingredients.push({
    key: input.yeastType === 'sourdough' ? 'sourdough' : 'yeast',
    grams: leavenerG,
    bakersPct: leavenerPct,
    shareOfTotal: leavenerG / totalDoughG,
  });

  return {
    ballCount: input.ballCount,
    ballWeightG,
    totalDoughG,
    flourG,
    waterG,
    saltG,
    oilG,
    sugarG,
    leavenerG,
    leavenerPct,
    totalBakersPct,
    roomTempC,
    effectiveHours21C,
    yeast,
    sourdoughInfo,
    ingredients,
  };
}

export function classifyThickness(df: number): ThicknessClass {
  if (df < 0.32) return 'thin';
  if (df < 0.44) return 'classic';
  if (df < 0.6) return 'pan';
  return 'thick';
}

export function estimatePan(
  shape: PanShape,
  diameter: number,
  width: number,
  length: number,
  unit: LengthUnit,
  ballWeightG: number,
  ballCount: number,
  targetDf = 0.36,
): PanEstimate | null {
  const diameterCm = unit === 'in' ? inToCm(diameter) : diameter;
  const widthCm = unit === 'in' ? inToCm(width) : width;
  const lengthCm = unit === 'in' ? inToCm(length) : length;

  let areaCm2 = 0;
  if (shape === 'round') {
    if (
      !Number.isFinite(diameterCm) ||
      diameterCm < BOUNDS.minPanCm ||
      diameterCm > BOUNDS.maxPanCm
    ) {
      return null;
    }
    const radius = diameterCm / 2;
    areaCm2 = Math.PI * radius * radius;
  } else {
    if (
      !Number.isFinite(widthCm) ||
      !Number.isFinite(lengthCm) ||
      widthCm < BOUNDS.minPanCm ||
      widthCm > BOUNDS.maxPanCm ||
      lengthCm < BOUNDS.minPanCm ||
      lengthCm > BOUNDS.maxPanCm
    ) {
      return null;
    }
    areaCm2 = widthCm * lengthCm;
  }

  const safeWeight = Number.isFinite(ballWeightG) && ballWeightG > 0 ? ballWeightG : 0;
  const safeCount = Number.isFinite(ballCount) && ballCount > 0 ? ballCount : 1;
  const doughFactorGPerCm2 = safeWeight / areaCm2;
  const thickness = classifyThickness(doughFactorGPerCm2);
  const recommendedWeightG = clamp(
    Math.round((areaCm2 * targetDf) / 5) * 5,
    BOUNDS.minBallWeightG,
    BOUNDS.maxBallWeightG,
  );

  return {
    areaCm2,
    doughFactorGPerCm2,
    thickness,
    recommendedWeightG,
    totalPansAreaCm2: areaCm2 * safeCount,
  };
}

export function parseLocalDateTime(value: string): LocalTimestamp | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (
    year < 2000 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  const check = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day, hour, minute };
}

function toEpochMinutes(ts: LocalTimestamp): number {
  return Math.floor(
    Date.UTC(ts.year, ts.month - 1, ts.day, ts.hour, ts.minute) / 60000,
  );
}

function fromEpochMinutes(epochMinutes: number): LocalTimestamp {
  const d = new Date(epochMinutes * 60000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLocalDateTimeValue(ts: LocalTimestamp): string {
  return `${ts.year}-${pad2(ts.month)}-${pad2(ts.day)}T${pad2(ts.hour)}:${pad2(ts.minute)}`;
}

export function formatLocalTimeShort(ts: LocalTimestamp): string {
  return `${pad2(ts.hour)}:${pad2(ts.minute)}`;
}

export function formatLocalDateShort(ts: LocalTimestamp): string {
  return `${pad2(ts.day)}/${pad2(ts.month)}`;
}

export function buildFermentationTimeline(
  targetBakeTime: string,
  bulkHours: number,
  coldHours: number,
  roomTempC: number,
): TimelineStep[] | null {
  const target = parseLocalDateTime(targetBakeTime);
  if (!target) return null;
  if (
    !Number.isFinite(bulkHours) ||
    bulkHours < BOUNDS.minBulkHours ||
    bulkHours > BOUNDS.maxBulkHours ||
    !Number.isFinite(coldHours) ||
    coldHours < BOUNDS.minColdHours ||
    coldHours > BOUNDS.maxColdHours
  ) {
    return null;
  }

  const bakeMin = toEpochMinutes(target);
  const bulkMin = Math.round(bulkHours * 60);
  const coldMin = Math.round(coldHours * 60);
  const stretchMin = STRETCH_PREP_MINUTES;

  if (coldMin > 0) {
    const temperMin = Math.round(WARMUP_HOURS_AFTER_COLD * 60);
    const ballStageMin = BALL_STAGE_MINUTES;
    const totalSpan = bulkMin + ballStageMin + coldMin + temperMin + stretchMin;
    const mixMin = bakeMin - totalSpan;
    const foldOffset = Math.max(10, Math.min(30, Math.floor(bulkMin / 2)));
    const steps: TimelineStep[] = [
      {
        id: 'mix',
        at: fromEpochMinutes(mixMin),
        epochMinutes: mixMin,
        durationMinutes: foldOffset,
        tempC: roomTempC,
      },
      {
        id: 'fold',
        at: fromEpochMinutes(mixMin + foldOffset),
        epochMinutes: mixMin + foldOffset,
        durationMinutes: bulkMin - foldOffset,
        tempC: roomTempC,
      },
      {
        id: 'ball',
        at: fromEpochMinutes(mixMin + bulkMin),
        epochMinutes: mixMin + bulkMin,
        durationMinutes: ballStageMin,
        tempC: roomTempC,
      },
      {
        id: 'cold',
        at: fromEpochMinutes(mixMin + bulkMin + ballStageMin),
        epochMinutes: mixMin + bulkMin + ballStageMin,
        durationMinutes: coldMin,
        tempC: COLD_TEMP_C,
      },
      {
        id: 'temper',
        at: fromEpochMinutes(bakeMin - stretchMin - temperMin),
        epochMinutes: bakeMin - stretchMin - temperMin,
        durationMinutes: temperMin,
        tempC: roomTempC,
      },
      {
        id: 'stretch',
        at: fromEpochMinutes(bakeMin - stretchMin),
        epochMinutes: bakeMin - stretchMin,
        durationMinutes: stretchMin,
        tempC: roomTempC,
      },
      {
        id: 'bake',
        at: fromEpochMinutes(bakeMin),
        epochMinutes: bakeMin,
        durationMinutes: 0,
        tempC: roomTempC,
      },
    ];
    return steps;
  }

  // Same-day / room-temperature schedule (no cold ferment)
  const mixMin = bakeMin - bulkMin - stretchMin;
  const ballProofMin = Math.min(90, Math.max(10, Math.round(bulkMin * 0.35)));
  const ballStartMin = bakeMin - stretchMin - ballProofMin;
  const maxFoldMin = Math.max(1, ballStartMin - mixMin - 1);
  const foldOffset =
    bulkMin >= 45 ? Math.min(20, Math.max(10, Math.floor((ballStartMin - mixMin) / 2))) : 0;

  const steps: TimelineStep[] = [
    {
      id: 'mix',
      at: fromEpochMinutes(mixMin),
      epochMinutes: mixMin,
      durationMinutes: foldOffset > 0 ? foldOffset : ballStartMin - mixMin,
      tempC: roomTempC,
    },
  ];

  if (foldOffset > 0 && foldOffset <= maxFoldMin) {
    steps.push({
      id: 'fold',
      at: fromEpochMinutes(mixMin + foldOffset),
      epochMinutes: mixMin + foldOffset,
      durationMinutes: ballStartMin - (mixMin + foldOffset),
      tempC: roomTempC,
    });
  }

  steps.push(
    {
      id: 'ball',
      at: fromEpochMinutes(ballStartMin),
      epochMinutes: ballStartMin,
      durationMinutes: ballProofMin,
      tempC: roomTempC,
    },
    {
      id: 'stretch',
      at: fromEpochMinutes(bakeMin - stretchMin),
      epochMinutes: bakeMin - stretchMin,
      durationMinutes: stretchMin,
      tempC: roomTempC,
    },
    {
      id: 'bake',
      at: fromEpochMinutes(bakeMin),
      epochMinutes: bakeMin,
      durationMinutes: 0,
      tempC: roomTempC,
    },
  );

  return steps;
}
