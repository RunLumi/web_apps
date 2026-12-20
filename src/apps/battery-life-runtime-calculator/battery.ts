export type BatteryMode = 'constant' | 'dutyCycle' | 'powerBank';

export type CapacityUnit = 'mAh' | 'Ah' | 'Wh';
export type LoadUnit = 'mA' | 'A' | 'W';
export type ActiveTimeUnit = 'ms' | 's' | 'min';
export type SleepTimeUnit = 's' | 'min' | 'h';
export type SleepCurrentUnit = 'uA' | 'mA';

export type ChemistryId = 'liion' | 'lifepo4' | 'nimh' | 'leadacid' | 'custom';

export type BatteryErrorCode =
  | 'invalidNumber'
  | 'nonPositive'
  | 'outOfBounds'
  | 'invalidEfficiency'
  | 'invalidDod'
  | 'invalidPeukert'
  | 'invalidTempDerating';

export type ChemistryPreset = {
  id: ChemistryId;
  nominalVoltageV: number;
  defaultDodPct: number;
  defaultPeukert: number;
  peukertRefHours: number;
};

export const CHEMISTRY_PRESETS: readonly ChemistryPreset[] = [
  { id: 'liion', nominalVoltageV: 3.7, defaultDodPct: 85, defaultPeukert: 1.03, peukertRefHours: 5 },
  { id: 'lifepo4', nominalVoltageV: 3.2, defaultDodPct: 85, defaultPeukert: 1.02, peukertRefHours: 5 },
  { id: 'nimh', nominalVoltageV: 1.2, defaultDodPct: 85, defaultPeukert: 1.05, peukertRefHours: 5 },
  { id: 'leadacid', nominalVoltageV: 12, defaultDodPct: 50, defaultPeukert: 1.2, peukertRefHours: 20 },
  { id: 'custom', nominalVoltageV: 3.7, defaultDodPct: 85, defaultPeukert: 1.0, peukertRefHours: 5 },
];

export const MAX_CAPACITY_MAH = 10_000_000;
export const MAX_VOLTAGE_V = 1000;
export const MAX_CURRENT_MA = 1_000_000;
export const MAX_POWER_W = 100_000;
export const MAX_DURATION_SECONDS = 86_400 * 30;
export const MIN_PEUKERT = 1.0;
export const MAX_PEUKERT = 1.5;

export function parseNumericInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;
  let normalized: string;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/,/g, '');
  } else if (/^[+-]?\d{1,3}(,\d{3})+$/.test(cleaned)) {
    // Treat grouped comma thousands like "10,000" or "1,250,000" as integers
    normalized = cleaned.replace(/,/g, '');
  } else if (cleaned.includes(',')) {
    // Support European decimal comma like "3,7"
    normalized = cleaned.replace(',', '.');
  } else {
    normalized = cleaned;
  }
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export type CapacityUnits = {
  mah: number;
  ah: number;
  wh: number;
};

export function capacityToUnits(
  value: number,
  unit: CapacityUnit,
  voltageV: number,
): CapacityUnits {
  if (unit === 'mAh') {
    const ah = value / 1000;
    return { mah: value, ah, wh: ah * voltageV };
  }
  if (unit === 'Ah') {
    return { mah: value * 1000, ah: value, wh: value * voltageV };
  }
  const ah = value / voltageV;
  return { mah: ah * 1000, ah, wh: value };
}

export type LoadUnits = {
  ma: number;
  a: number;
  w: number;
};

export function loadToUnits(value: number, unit: LoadUnit, voltageV: number): LoadUnits {
  if (unit === 'mA') {
    const a = value / 1000;
    return { ma: value, a, w: a * voltageV };
  }
  if (unit === 'A') {
    return { ma: value * 1000, a: value, w: value * voltageV };
  }
  const a = value / voltageV;
  return { ma: a * 1000, a, w: value };
}

export function durationToSeconds(
  value: number,
  unit: ActiveTimeUnit | SleepTimeUnit,
): number {
  if (unit === 'ms') return value / 1000;
  if (unit === 's') return value;
  if (unit === 'min') return value * 60;
  return value * 3600;
}

export function sleepCurrentToMa(value: number, unit: SleepCurrentUnit): number {
  return unit === 'uA' ? value / 1000 : value;
}

export type EnergySegmentId =
  | 'delivered'
  | 'regulatorLoss'
  | 'dodReserve'
  | 'tempDerating'
  | 'peukertLoss';

export type EnergySegment = {
  id: EnergySegmentId;
  wh: number;
  fraction: number;
};

export type DischargePoint = {
  hour: number;
  realSocPct: number;
  idealSocPct: number;
};

export type ConstantRuntimeInput = {
  capacityValue: number;
  capacityUnit: CapacityUnit;
  voltageV: number;
  loadValue: number;
  loadUnit: LoadUnit;
  regulatorEfficiencyPct: number;
  dodPct: number;
  peukertExponent: number;
  peukertRefHours: number;
  tempDeratingPct: number;
};

export type ConstantRuntimeSolution = {
  ratedMah: number;
  ratedAh: number;
  ratedWh: number;
  voltageV: number;
  loadMa: number;
  loadA: number;
  loadW: number;
  batteryDrawMa: number;
  batteryDrawA: number;
  batteryDrawW: number;
  regulatorLossW: number;
  cRate: number;
  effectiveFactor: number;
  peukertFactor: number;
  usableMah: number;
  usableWh: number;
  effectiveDeliveredWh: number;
  idealRuntimeHours: number;
  runtimeHours: number;
  runtimeMinutes: number;
  runtimeDays: number;
  dodFloorPct: number;
  segments: readonly EnergySegment[];
  dischargeCurve: readonly DischargePoint[];
};

export type ConstantRuntimeResult =
  | { ok: true; solution: ConstantRuntimeSolution }
  | { ok: false; error: BatteryErrorCode };

function buildDischargeCurve(
  runtimeHours: number,
  idealRuntimeHours: number,
  dodFloorPct: number,
): DischargePoint[] {
  const steps = 20;
  const maxHour = Math.max(runtimeHours, idealRuntimeHours);
  const points: DischargePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const hour = (maxHour * i) / steps;
    const realFrac = runtimeHours > 0 ? Math.min(1, hour / runtimeHours) : 1;
    const idealFrac = idealRuntimeHours > 0 ? Math.min(1, hour / idealRuntimeHours) : 1;
    const realSocPct = 100 - (100 - dodFloorPct) * realFrac;
    const idealSocPct = 100 - 100 * idealFrac;
    points.push({ hour, realSocPct, idealSocPct });
  }
  return points;
}

export function calculateConstantRuntime(input: ConstantRuntimeInput): ConstantRuntimeResult {
  const {
    capacityValue,
    capacityUnit,
    voltageV,
    loadValue,
    loadUnit,
    regulatorEfficiencyPct,
    dodPct,
    peukertExponent,
    peukertRefHours,
    tempDeratingPct,
  } = input;

  if (
    !Number.isFinite(capacityValue) ||
    !Number.isFinite(voltageV) ||
    !Number.isFinite(loadValue) ||
    !Number.isFinite(regulatorEfficiencyPct) ||
    !Number.isFinite(dodPct) ||
    !Number.isFinite(peukertExponent) ||
    !Number.isFinite(peukertRefHours) ||
    !Number.isFinite(tempDeratingPct)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (capacityValue <= 0 || voltageV <= 0 || loadValue <= 0 || peukertRefHours <= 0) {
    return { ok: false, error: 'nonPositive' };
  }
  if (regulatorEfficiencyPct <= 0 || regulatorEfficiencyPct > 100) {
    return { ok: false, error: 'invalidEfficiency' };
  }
  if (dodPct <= 0 || dodPct > 100) {
    return { ok: false, error: 'invalidDod' };
  }
  if (peukertExponent < MIN_PEUKERT || peukertExponent > MAX_PEUKERT) {
    return { ok: false, error: 'invalidPeukert' };
  }
  if (tempDeratingPct <= 0 || tempDeratingPct > 110) {
    return { ok: false, error: 'invalidTempDerating' };
  }

  if (voltageV > MAX_VOLTAGE_V) {
    return { ok: false, error: 'outOfBounds' };
  }

  const cap = capacityToUnits(capacityValue, capacityUnit, voltageV);
  const load = loadToUnits(loadValue, loadUnit, voltageV);

  if (cap.mah > MAX_CAPACITY_MAH || load.ma > MAX_CURRENT_MA || load.w > MAX_POWER_W) {
    return { ok: false, error: 'outOfBounds' };
  }

  const regEff = regulatorEfficiencyPct / 100;
  const dod = dodPct / 100;
  const tempFactor = tempDeratingPct / 100;
  const effectiveFactor = dod * tempFactor;

  const batteryDrawA = load.a / regEff;
  const batteryDrawMa = load.ma / regEff;
  const batteryDrawW = load.w / regEff;
  const regulatorLossW = Math.max(0, batteryDrawW - load.w);

  const idealRuntimeHours = cap.ah / load.a;
  const baseBatteryHours = cap.ah / batteryDrawA;

  // Peukert's Law: t_full = H * (C / (I * H))^k
  const peukertFullHours =
    peukertExponent === 1
      ? baseBatteryHours
      : peukertRefHours * Math.pow(cap.ah / (batteryDrawA * peukertRefHours), peukertExponent);

  const peukertFactor = baseBatteryHours > 0 ? peukertFullHours / baseBatteryHours : 1;
  const runtimeHours = peukertFullHours * effectiveFactor;

  const usableMah = cap.mah * effectiveFactor;
  const usableWh = cap.wh * effectiveFactor;
  const effectiveDeliveredWh = load.w * runtimeHours;
  const regLossWh = regulatorLossW * runtimeHours;
  const dodReserveWh = cap.wh * (1 - dod);
  const tempLossWh = Math.max(0, cap.wh * dod * (1 - tempFactor));
  const peukertLossWh = Math.max(0, usableWh - batteryDrawW * runtimeHours);

  const totalAccountedWh =
    effectiveDeliveredWh + regLossWh + dodReserveWh + tempLossWh + peukertLossWh;
  const safeDenom = totalAccountedWh > 0 ? totalAccountedWh : 1;

  const segments: EnergySegment[] = [
    { id: 'delivered', wh: effectiveDeliveredWh, fraction: effectiveDeliveredWh / safeDenom },
    { id: 'regulatorLoss', wh: regLossWh, fraction: regLossWh / safeDenom },
    { id: 'dodReserve', wh: dodReserveWh, fraction: dodReserveWh / safeDenom },
    { id: 'tempDerating', wh: tempLossWh, fraction: tempLossWh / safeDenom },
    { id: 'peukertLoss', wh: peukertLossWh, fraction: peukertLossWh / safeDenom },
  ];

  const dodFloorPct = Math.max(0, 100 - dodPct);

  return {
    ok: true,
    solution: {
      ratedMah: cap.mah,
      ratedAh: cap.ah,
      ratedWh: cap.wh,
      voltageV,
      loadMa: load.ma,
      loadA: load.a,
      loadW: load.w,
      batteryDrawMa,
      batteryDrawA,
      batteryDrawW,
      regulatorLossW,
      cRate: batteryDrawA / cap.ah,
      effectiveFactor,
      peukertFactor,
      usableMah,
      usableWh,
      effectiveDeliveredWh,
      idealRuntimeHours,
      runtimeHours,
      runtimeMinutes: runtimeHours * 60,
      runtimeDays: runtimeHours / 24,
      dodFloorPct,
      segments,
      dischargeCurve: buildDischargeCurve(runtimeHours, idealRuntimeHours, dodFloorPct),
    },
  };
}

export type DutyCycleInput = {
  capacityValue: number;
  capacityUnit: CapacityUnit;
  voltageV: number;
  activeCurrentMa: number;
  activeDurationValue: number;
  activeDurationUnit: ActiveTimeUnit;
  sleepCurrentValue: number;
  sleepCurrentUnit: SleepCurrentUnit;
  sleepDurationValue: number;
  sleepDurationUnit: SleepTimeUnit;
  regulatorEfficiencyPct: number;
  dodPct: number;
  tempDeratingPct: number;
};

export type DutyCycleSweepPoint = {
  sleepSeconds: number;
  avgCurrentMa: number;
  runtimeDays: number;
};

export type DutyCycleSolution = {
  ratedMah: number;
  ratedAh: number;
  ratedWh: number;
  usableMah: number;
  activeCurrentMa: number;
  sleepCurrentMa: number;
  activeDurationS: number;
  sleepDurationS: number;
  totalPeriodS: number;
  dutyCycleFraction: number;
  averageCurrentMa: number;
  batteryAvgCurrentMa: number;
  activeEnergyShare: number;
  sleepEnergyShare: number;
  runtimeHours: number;
  runtimeDays: number;
  runtimeMonths: number;
  runtimeYears: number;
  cyclesPerDay: number;
  totalCycles: number;
  sweep: readonly DutyCycleSweepPoint[];
};

export type DutyCycleResult =
  | { ok: true; solution: DutyCycleSolution }
  | { ok: false; error: BatteryErrorCode };

const SWEEP_SLEEP_SECONDS: readonly number[] = [10, 30, 60, 300, 900, 3600];

export function calculateDutyCycle(input: DutyCycleInput): DutyCycleResult {
  const {
    capacityValue,
    capacityUnit,
    voltageV,
    activeCurrentMa,
    activeDurationValue,
    activeDurationUnit,
    sleepCurrentValue,
    sleepCurrentUnit,
    sleepDurationValue,
    sleepDurationUnit,
    regulatorEfficiencyPct,
    dodPct,
    tempDeratingPct,
  } = input;

  if (
    !Number.isFinite(capacityValue) ||
    !Number.isFinite(voltageV) ||
    !Number.isFinite(activeCurrentMa) ||
    !Number.isFinite(activeDurationValue) ||
    !Number.isFinite(sleepCurrentValue) ||
    !Number.isFinite(sleepDurationValue) ||
    !Number.isFinite(regulatorEfficiencyPct) ||
    !Number.isFinite(dodPct) ||
    !Number.isFinite(tempDeratingPct)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (
    capacityValue <= 0 ||
    voltageV <= 0 ||
    activeCurrentMa <= 0 ||
    activeDurationValue <= 0 ||
    sleepCurrentValue < 0 ||
    sleepDurationValue <= 0
  ) {
    return { ok: false, error: 'nonPositive' };
  }

  if (regulatorEfficiencyPct <= 0 || regulatorEfficiencyPct > 100) {
    return { ok: false, error: 'invalidEfficiency' };
  }
  if (dodPct <= 0 || dodPct > 100) {
    return { ok: false, error: 'invalidDod' };
  }
  if (tempDeratingPct <= 0 || tempDeratingPct > 110) {
    return { ok: false, error: 'invalidTempDerating' };
  }

  const activeDurationS = durationToSeconds(activeDurationValue, activeDurationUnit);
  const sleepDurationS = durationToSeconds(sleepDurationValue, sleepDurationUnit);
  const sleepCurrentMa = sleepCurrentToMa(sleepCurrentValue, sleepCurrentUnit);

  if (
    voltageV > MAX_VOLTAGE_V ||
    activeCurrentMa > MAX_CURRENT_MA ||
    sleepCurrentMa > MAX_CURRENT_MA ||
    activeDurationS > MAX_DURATION_SECONDS ||
    sleepDurationS > MAX_DURATION_SECONDS
  ) {
    return { ok: false, error: 'outOfBounds' };
  }

  const cap = capacityToUnits(capacityValue, capacityUnit, voltageV);
  if (cap.mah > MAX_CAPACITY_MAH) {
    return { ok: false, error: 'outOfBounds' };
  }

  const totalPeriodS = activeDurationS + sleepDurationS;
  const activeChargeMas = activeCurrentMa * activeDurationS;
  const sleepChargeMas = sleepCurrentMa * sleepDurationS;
  const totalChargeMas = activeChargeMas + sleepChargeMas;

  const averageCurrentMa = totalChargeMas / totalPeriodS;
  const regEff = regulatorEfficiencyPct / 100;
  const batteryAvgCurrentMa = averageCurrentMa / regEff;

  const effectiveFactor = (dodPct / 100) * (tempDeratingPct / 100);
  const usableMah = cap.mah * effectiveFactor;

  const runtimeHours = usableMah / batteryAvgCurrentMa;
  const runtimeDays = runtimeHours / 24;
  const runtimeMonths = runtimeDays / 30.4375;
  const runtimeYears = runtimeDays / 365.25;

  const activeEnergyShare = totalChargeMas > 0 ? activeChargeMas / totalChargeMas : 0;
  const sleepEnergyShare = totalChargeMas > 0 ? sleepChargeMas / totalChargeMas : 0;
  const dutyCycleFraction = activeDurationS / totalPeriodS;

  const cyclesPerDay = 86_400 / totalPeriodS;
  const totalCycles = (runtimeHours * 3600) / totalPeriodS;

  const sweep: DutyCycleSweepPoint[] = SWEEP_SLEEP_SECONDS.map((s) => {
    const p = activeDurationS + s;
    const avg = (activeCurrentMa * activeDurationS + sleepCurrentMa * s) / p;
    const hours = usableMah / (avg / regEff);
    return {
      sleepSeconds: s,
      avgCurrentMa: avg,
      runtimeDays: hours / 24,
    };
  });

  return {
    ok: true,
    solution: {
      ratedMah: cap.mah,
      ratedAh: cap.ah,
      ratedWh: cap.wh,
      usableMah,
      activeCurrentMa,
      sleepCurrentMa,
      activeDurationS,
      sleepDurationS,
      totalPeriodS,
      dutyCycleFraction,
      averageCurrentMa,
      batteryAvgCurrentMa,
      activeEnergyShare,
      sleepEnergyShare,
      runtimeHours,
      runtimeDays,
      runtimeMonths,
      runtimeYears,
      cyclesPerDay,
      totalCycles,
      sweep,
    },
  };
}

export type PowerBankInput = {
  bankMah: number;
  bankVoltageV: number;
  boostEfficiencyPct: number;
  cableEfficiencyPct: number;
  phoneChargeEfficiencyPct: number;
  phoneMah: number;
  phoneVoltageV: number;
};

export type PowerBankSegmentId =
  | 'deliveredToPhone'
  | 'phoneChargeLoss'
  | 'cableLoss'
  | 'boostLoss';

export type PowerBankSegment = {
  id: PowerBankSegmentId;
  wh: number;
  fraction: number;
};

export type PowerBankSolution = {
  ratedMah: number;
  ratedWh: number;
  deliverableUsbWh: number;
  deliverableToPhoneWh: number;
  equivalentMahAt5v: number;
  phoneWh: number;
  netEfficiencyRatio: number;
  fullCharges: number;
  chargesTo80Pct: number;
  boostLossWh: number;
  cableLossWh: number;
  phoneChargeLossWh: number;
  segments: readonly PowerBankSegment[];
};

export type PowerBankResult =
  | { ok: true; solution: PowerBankSolution }
  | { ok: false; error: BatteryErrorCode };

export function calculatePowerBank(input: PowerBankInput): PowerBankResult {
  const {
    bankMah,
    bankVoltageV,
    boostEfficiencyPct,
    cableEfficiencyPct,
    phoneChargeEfficiencyPct,
    phoneMah,
    phoneVoltageV,
  } = input;

  if (
    !Number.isFinite(bankMah) ||
    !Number.isFinite(bankVoltageV) ||
    !Number.isFinite(boostEfficiencyPct) ||
    !Number.isFinite(cableEfficiencyPct) ||
    !Number.isFinite(phoneChargeEfficiencyPct) ||
    !Number.isFinite(phoneMah) ||
    !Number.isFinite(phoneVoltageV)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (bankMah <= 0 || bankVoltageV <= 0 || phoneMah <= 0 || phoneVoltageV <= 0) {
    return { ok: false, error: 'nonPositive' };
  }
  if (
    boostEfficiencyPct <= 0 ||
    boostEfficiencyPct > 100 ||
    cableEfficiencyPct <= 0 ||
    cableEfficiencyPct > 100 ||
    phoneChargeEfficiencyPct <= 0 ||
    phoneChargeEfficiencyPct > 100
  ) {
    return { ok: false, error: 'invalidEfficiency' };
  }
  if (
    bankMah > MAX_CAPACITY_MAH ||
    phoneMah > MAX_CAPACITY_MAH ||
    bankVoltageV > MAX_VOLTAGE_V ||
    phoneVoltageV > MAX_VOLTAGE_V
  ) {
    return { ok: false, error: 'outOfBounds' };
  }

  const ratedWh = (bankMah * bankVoltageV) / 1000;
  const phoneWh = (phoneMah * phoneVoltageV) / 1000;

  const boostEff = boostEfficiencyPct / 100;
  const cableEff = cableEfficiencyPct / 100;
  const phoneEff = phoneChargeEfficiencyPct / 100;

  const afterBoostWh = ratedWh * boostEff;
  const boostLossWh = ratedWh - afterBoostWh;

  const deliverableUsbWh = afterBoostWh * cableEff;
  const cableLossWh = afterBoostWh - deliverableUsbWh;

  const deliverableToPhoneWh = deliverableUsbWh * phoneEff;
  const phoneChargeLossWh = deliverableUsbWh - deliverableToPhoneWh;

  const netEfficiencyRatio = boostEff * cableEff * phoneEff;
  const equivalentMahAt5v = (deliverableUsbWh * 1000) / 5;

  const fullCharges = deliverableToPhoneWh / phoneWh;
  const chargesTo80Pct = deliverableToPhoneWh / (phoneWh * 0.8);

  const segments: PowerBankSegment[] = [
    { id: 'deliveredToPhone', wh: deliverableToPhoneWh, fraction: deliverableToPhoneWh / ratedWh },
    { id: 'phoneChargeLoss', wh: phoneChargeLossWh, fraction: phoneChargeLossWh / ratedWh },
    { id: 'cableLoss', wh: cableLossWh, fraction: cableLossWh / ratedWh },
    { id: 'boostLoss', wh: boostLossWh, fraction: boostLossWh / ratedWh },
  ];

  return {
    ok: true,
    solution: {
      ratedMah: bankMah,
      ratedWh,
      deliverableUsbWh,
      deliverableToPhoneWh,
      equivalentMahAt5v,
      phoneWh,
      netEfficiencyRatio,
      fullCharges,
      chargesTo80Pct,
      boostLossWh,
      cableLossWh,
      phoneChargeLossWh,
      segments,
    },
  };
}

export function formatCleanNumber(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(maxDecimals));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

export function formatCurrentAuto(ma: number): string {
  if (ma < 1) return `${formatCleanNumber(ma * 1000, 1)} µA`;
  if (ma >= 1000) return `${formatCleanNumber(ma / 1000, 3)} A`;
  return `${formatCleanNumber(ma, 3)} mA`;
}
