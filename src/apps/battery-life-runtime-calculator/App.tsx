import { useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  calculateConstantRuntime,
  calculateDutyCycle,
  calculatePowerBank,
  capacityToUnits,
  CHEMISTRY_PRESETS,
  formatCleanNumber,
  formatCurrentAuto,
  parseNumericInput,
  type ActiveTimeUnit,
  type BatteryErrorCode,
  type BatteryMode,
  type CapacityUnit,
  type ChemistryId,
  type DischargePoint,
  type EnergySegment,
  type EnergySegmentId,
  type LoadUnit,
  type PowerBankSegment,
  type PowerBankSegmentId,
  type SleepCurrentUnit,
  type SleepTimeUnit,
} from './battery';

type Lang = AppProps['lang'];

const ERROR_KEY_MAP: Record<BatteryErrorCode, string> = {
  invalidNumber: 'errInvalidNumber',
  nonPositive: 'errNonPositive',
  outOfBounds: 'errOutOfBounds',
  invalidEfficiency: 'errInvalidEfficiency',
  invalidDod: 'errInvalidDod',
  invalidPeukert: 'errInvalidPeukert',
  invalidTempDerating: 'errInvalidTempDerating',
};

const CHEM_LABEL_MAP: Record<ChemistryId, string> = {
  liion: 'chemLiion',
  lifepo4: 'chemLifepo4',
  nimh: 'chemNimh',
  leadacid: 'chemLeadAcid',
  custom: 'chemCustom',
};

const SEG_COLOR_MAP: Record<EnergySegmentId, string> = {
  delivered: '#0d9488',
  regulatorLoss: '#d97706',
  dodReserve: '#64748b',
  tempDerating: '#ea580c',
  peukertLoss: '#dc2626',
};

const SEG_LABEL_MAP: Record<EnergySegmentId, string> = {
  delivered: 'segDelivered',
  regulatorLoss: 'segRegLoss',
  dodReserve: 'segDodReserve',
  tempDerating: 'segTempDerating',
  peukertLoss: 'segPeukertLoss',
};

const PB_SEG_COLOR_MAP: Record<PowerBankSegmentId, string> = {
  deliveredToPhone: '#0d9488',
  phoneChargeLoss: '#d97706',
  cableLoss: '#6366f1',
  boostLoss: '#dc2626',
};

const PB_SEG_LABEL_MAP: Record<PowerBankSegmentId, string> = {
  deliveredToPhone: 'segPbDelivered',
  phoneChargeLoss: 'segPbPhoneLoss',
  cableLoss: 'segPbCableLoss',
  boostLoss: 'segPbBoostLoss',
};

type PresetId = 'esp32' | 'powerbank' | 'lifepo4' | 'ledstrip' | 'nimhradio';

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function fmtNum(lang: Lang, value: number, maxDecimals = 2, minDecimals = 0): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  });
}

function fmtPct1(lang: Lang, fraction: number): string {
  return formatNumber(lang, fraction, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatSweepDuration(
  seconds: number,
  ui: Record<string, string>,
  lang: Lang,
): string {
  if (seconds >= 3600) {
    return `${fmtNum(lang, seconds / 3600, 1)} ${ui.unitHour}`;
  }
  if (seconds >= 60) {
    return `${fmtNum(lang, seconds / 60, 0)} ${ui.unitMin}`;
  }
  return `${fmtNum(lang, seconds, 0)} ${ui.unitSec}`;
}

function DischargeCurveSvg({
  points,
  runtimeHours,
  idealHours,
  dodFloorPct,
  lang,
  ui,
}: {
  points: readonly DischargePoint[];
  runtimeHours: number;
  idealHours: number;
  dodFloorPct: number;
  lang: Lang;
  ui: Record<string, string>;
}) {
  const width = 420;
  const height = 210;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxH = Math.max(runtimeHours, idealHours, 0.001);
  const toX = (h: number) => padL + (h / maxH) * plotW;
  const toY = (soc: number) => padT + ((100 - soc) / 100) * plotH;

  const realPath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${toX(p.hour).toFixed(1)},${toY(p.realSocPct).toFixed(1)}`)
    .join(' ');
  const idealPath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${toX(p.hour).toFixed(1)},${toY(p.idealSocPct).toFixed(1)}`)
    .join(' ');

  const floorY = toY(dodFloorPct);
  const yTicks: readonly number[] = [0, 25, 50, 75, 100];
  const xTickCount = 4;
  const xTicks = Array.from({ length: xTickCount + 1 }, (_, i) => (maxH * i) / xTickCount);

  const ariaLabel = fill(ui.constChartAria, {
    real: fmtNum(lang, runtimeHours, 2),
    ideal: fmtNum(lang, idealHours, 2),
    floor: fmtNum(lang, dodFloorPct, 0),
  });

  return (
    <div className="stack">
      <div className="row">
        <span className="meta">{ui.constChartHeading}</span>
        <span className="meta" style={{ fontSize: '0.8rem' }}>
          <span style={{ color: '#0d9488', fontWeight: 700 }}>● {ui.chartLegendReal}</span>
          {' · '}
          <span style={{ color: '#64748b', fontWeight: 600 }}>┄ {ui.chartLegendIdeal}</span>
        </span>
      </div>
      <div dir="ltr" style={{ maxWidth: '100%' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ariaLabel}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          {/* Horizontal gridlines & Y ticks */}
          {yTicks.map((tick) => {
            const y = toY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity="0.14"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y}
                  fill="currentColor"
                  fillOpacity="0.7"
                  fontSize="10"
                  textAnchor="end"
                  dominantBaseline="central"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {/* X ticks */}
          {xTicks.map((h, idx) => {
            const x = toX(h);
            return (
              <text
                key={idx}
                x={x}
                y={height - 14}
                fill="currentColor"
                fillOpacity="0.7"
                fontSize="10"
                textAnchor="middle"
              >
                {fmtNum(lang, h, h >= 10 ? 0 : 1)}h
              </text>
            );
          })}

          {/* X axis label */}
          <text
            x={padL + plotW / 2}
            y={height - 2}
            fill="currentColor"
            fillOpacity="0.65"
            fontSize="9.5"
            textAnchor="middle"
          >
            {ui.chartAxisHours}
          </text>

          {/* Axes */}
          <line
            x1={padL}
            y1={padT}
            x2={padL}
            y2={padT + plotH}
            stroke="currentColor"
            strokeOpacity="0.4"
            strokeWidth="1.2"
          />
          <line
            x1={padL}
            y1={padT + plotH}
            x2={width - padR}
            y2={padT + plotH}
            stroke="currentColor"
            strokeOpacity="0.4"
            strokeWidth="1.2"
          />

          {/* DoD floor reserve band */}
          {dodFloorPct > 0 && (
            <>
              <rect
                x={padL}
                y={floorY}
                width={plotW}
                height={padT + plotH - floorY}
                fill="#64748b"
                fillOpacity="0.12"
              />
              <line
                x1={padL}
                y1={floorY}
                x2={width - padR}
                y2={floorY}
                stroke="#64748b"
                strokeDasharray="3 3"
                strokeWidth="1.2"
              />
              <text
                x={width - padR - 4}
                y={floorY - 5}
                fill="#64748b"
                fontSize="9.5"
                fontWeight="600"
                textAnchor="end"
              >
                {fill(ui.chartReserveLine, { pct: fmtNum(lang, dodFloorPct, 0) })}
              </text>
            </>
          )}

          {/* Ideal curve */}
          <path
            d={idealPath}
            fill="none"
            stroke="#64748b"
            strokeWidth="2"
            strokeDasharray="5 4"
          />

          {/* Realistic curve */}
          <path
            d={realPath}
            fill="none"
            stroke="#0d9488"
            strokeWidth="2.6"
          />

          {/* End marker on realistic curve */}
          <circle
            cx={toX(Math.min(runtimeHours, maxH))}
            cy={toY(dodFloorPct)}
            r="4"
            fill="#0d9488"
          />
        </svg>
      </div>
    </div>
  );
}

function StackedEnergyBarSvg({
  segments,
  ariaLabel,
}: {
  segments: readonly { key: string; fraction: number; color: string }[];
  ariaLabel: string;
}) {
  const width = 420;
  const height = 34;
  let offset = 0;

  return (
    <div dir="ltr" style={{ maxWidth: '100%' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '6px' }}
      >
        <rect x="0" y="0" width={width} height={height} rx="6" fill="currentColor" fillOpacity="0.08" />
        {segments.map((seg) => {
          const w = Math.max(0, seg.fraction * width);
          const x = offset;
          offset += w;
          if (w < 0.5) return null;
          return (
            <rect
              key={seg.key}
              x={x}
              y="0"
              width={w}
              height={height}
              fill={seg.color}
            />
          );
        })}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<BatteryMode>('constant');

  // --- Mode 1: Constant Draw Runtime ---
  const [chemistry, setChemistry] = useState<ChemistryId>('liion');
  const [capInput, setCapInput] = useState<string>('2000');
  const [capUnit, setCapUnit] = useState<CapacityUnit>('mAh');
  const [voltageInput, setVoltageInput] = useState<string>('3.7');
  const [loadInput, setLoadInput] = useState<string>('200');
  const [loadUnit, setLoadUnit] = useState<LoadUnit>('mA');
  const [regEffInput, setRegEffInput] = useState<string>('100');
  const [dodInput, setDodInput] = useState<string>('85');
  const [tempDerateInput, setTempDerateInput] = useState<string>('100');
  const [peukertInput, setPeukertInput] = useState<string>('1.00');
  const [peukertRefInput, setPeukertRefInput] = useState<string>('5');

  // --- Mode 2: IoT Sleep / Active Duty Cycle ---
  const [dcCapInput, setDcCapInput] = useState<string>('2500');
  const [dcCapUnit, setDcCapUnit] = useState<CapacityUnit>('mAh');
  const [dcVoltageInput, setDcVoltageInput] = useState<string>('3.7');
  const [activeMaInput, setActiveMaInput] = useState<string>('100');
  const [activeDurInput, setActiveDurInput] = useState<string>('1');
  const [activeDurUnit, setActiveDurUnit] = useState<ActiveTimeUnit>('s');
  const [sleepCurrentInput, setSleepCurrentInput] = useState<string>('100');
  const [sleepCurrentUnit, setSleepCurrentUnit] = useState<SleepCurrentUnit>('uA');
  const [sleepDurInput, setSleepDurInput] = useState<string>('59');
  const [sleepDurUnit, setSleepDurUnit] = useState<SleepTimeUnit>('s');
  const [dcRegEffInput, setDcRegEffInput] = useState<string>('90');
  const [dcDodInput, setDcDodInput] = useState<string>('85');
  const [dcTempInput, setDcTempInput] = useState<string>('100');

  // --- Mode 3: Power Bank Charges Estimator ---
  const [pbCapInput, setPbCapInput] = useState<string>('10000');
  const [pbVoltageInput, setPbVoltageInput] = useState<string>('3.7');
  const [pbBoostInput, setPbBoostInput] = useState<string>('88');
  const [pbCableInput, setPbCableInput] = useState<string>('95');
  const [pbPhoneEffInput, setPbPhoneEffInput] = useState<string>('82');
  const [phoneMahInput, setPhoneMahInput] = useState<string>('4000');
  const [phoneVoltageInput, setPhoneVoltageInput] = useState<string>('3.85');

  const applyChemistry = (id: ChemistryId) => {
    setChemistry(id);
    const preset = CHEMISTRY_PRESETS.find((p) => p.id === id);
    if (!preset || id === 'custom') return;
    setVoltageInput(String(preset.nominalVoltageV));
    setDodInput(String(preset.defaultDodPct));
    setPeukertInput(preset.defaultPeukert.toFixed(2));
    setPeukertRefInput(String(preset.peukertRefHours));
  };

  const applyPreset = (id: PresetId) => {
    if (id === 'esp32') {
      setMode('dutyCycle');
      setDcCapInput('2500');
      setDcCapUnit('mAh');
      setDcVoltageInput('3.7');
      setActiveMaInput('120');
      setActiveDurInput('500');
      setActiveDurUnit('ms');
      setSleepCurrentInput('25');
      setSleepCurrentUnit('uA');
      setSleepDurInput('60');
      setSleepDurUnit('s');
      setDcRegEffInput('90');
      setDcDodInput('80');
      setDcTempInput('95');
      return;
    }
    if (id === 'powerbank') {
      setMode('powerBank');
      setPbCapInput('10000');
      setPbVoltageInput('3.7');
      setPbBoostInput('88');
      setPbCableInput('95');
      setPbPhoneEffInput('82');
      setPhoneMahInput('4000');
      setPhoneVoltageInput('3.85');
      return;
    }
    setMode('constant');
    if (id === 'lifepo4') {
      setChemistry('lifepo4');
      setCapInput('100');
      setCapUnit('Ah');
      setVoltageInput('12.8');
      setLoadInput('60');
      setLoadUnit('W');
      setRegEffInput('90');
      setDodInput('85');
      setTempDerateInput('100');
      setPeukertInput('1.02');
      setPeukertRefInput('5');
      return;
    }
    if (id === 'ledstrip') {
      setChemistry('liion');
      setCapInput('10000');
      setCapUnit('mAh');
      setVoltageInput('3.7');
      setLoadInput('500');
      setLoadUnit('mA');
      setRegEffInput('88');
      setDodInput('85');
      setTempDerateInput('100');
      setPeukertInput('1.03');
      setPeukertRefInput('5');
      return;
    }
    // nimhradio
    setChemistry('nimh');
    setCapInput('2400');
    setCapUnit('mAh');
    setVoltageInput('1.2');
    setLoadInput('120');
    setLoadUnit('mA');
    setRegEffInput('92');
    setDodInput('85');
    setTempDerateInput('100');
    setPeukertInput('1.05');
    setPeukertRefInput('5');
  };

  // --- Solve Mode 1 ---
  const pCap = parseNumericInput(capInput);
  const pVolt = parseNumericInput(voltageInput);
  const pLoad = parseNumericInput(loadInput);
  const pRegEff = parseNumericInput(regEffInput);
  const pDod = parseNumericInput(dodInput);
  const pTemp = parseNumericInput(tempDerateInput);
  const pPeukert = parseNumericInput(peukertInput);
  const pPeukertRef = parseNumericInput(peukertRefInput);

  const constEquiv =
    pCap !== null && pCap > 0 && pVolt !== null && pVolt > 0
      ? capacityToUnits(pCap, capUnit, pVolt)
      : null;

  const constResult =
    pCap === null ||
    pVolt === null ||
    pLoad === null ||
    pRegEff === null ||
    pDod === null ||
    pTemp === null ||
    pPeukert === null ||
    pPeukertRef === null
      ? ({ ok: false, error: 'invalidNumber' } as const)
      : calculateConstantRuntime({
          capacityValue: pCap,
          capacityUnit: capUnit,
          voltageV: pVolt,
          loadValue: pLoad,
          loadUnit,
          regulatorEfficiencyPct: pRegEff,
          dodPct: pDod,
          peukertExponent: pPeukert,
          peukertRefHours: pPeukertRef,
          tempDeratingPct: pTemp,
        });

  const constSol = constResult.ok ? constResult.solution : null;
  const constErr = !constResult.ok ? ui[ERROR_KEY_MAP[constResult.error]] : '';

  const constSummary = constSol
    ? [
        ui.summaryConstTitle,
        `${ui.capacityLabel}: ${formatCleanNumber(constSol.ratedMah, 1)} mAh / ${formatCleanNumber(constSol.ratedAh, 3)} Ah / ${formatCleanNumber(constSol.ratedWh, 2)} Wh @ ${formatCleanNumber(constSol.voltageV, 2)} V`,
        `${ui.loadLabel}: ${formatCurrentAuto(constSol.loadMa)} (${formatCleanNumber(constSol.loadW, 2)} W)`,
        `${ui.statBatteryDraw}: ${formatCurrentAuto(constSol.batteryDrawMa)} (${formatCleanNumber(constSol.cRate, 3)} C)`,
        `${ui.statRuntime}: ${formatCleanNumber(constSol.runtimeHours, 2)} h (${formatCleanNumber(constSol.runtimeDays, 2)} d)`,
        `${ui.statIdealRuntime}: ${formatCleanNumber(constSol.idealRuntimeHours, 2)} h`,
        `${ui.statUsableEnergy}: ${formatCleanNumber(constSol.usableWh, 2)} Wh`,
      ].join('\n')
    : '';

  // --- Solve Mode 2 ---
  const dCap = parseNumericInput(dcCapInput);
  const dVolt = parseNumericInput(dcVoltageInput);
  const dActMa = parseNumericInput(activeMaInput);
  const dActDur = parseNumericInput(activeDurInput);
  const dSlpI = parseNumericInput(sleepCurrentInput);
  const dSlpDur = parseNumericInput(sleepDurInput);
  const dReg = parseNumericInput(dcRegEffInput);
  const dDod = parseNumericInput(dcDodInput);
  const dTemp = parseNumericInput(dcTempInput);

  const dutyResult =
    dCap === null ||
    dVolt === null ||
    dActMa === null ||
    dActDur === null ||
    dSlpI === null ||
    dSlpDur === null ||
    dReg === null ||
    dDod === null ||
    dTemp === null
      ? ({ ok: false, error: 'invalidNumber' } as const)
      : calculateDutyCycle({
          capacityValue: dCap,
          capacityUnit: dcCapUnit,
          voltageV: dVolt,
          activeCurrentMa: dActMa,
          activeDurationValue: dActDur,
          activeDurationUnit: activeDurUnit,
          sleepCurrentValue: dSlpI,
          sleepCurrentUnit,
          sleepDurationValue: dSlpDur,
          sleepDurationUnit: sleepDurUnit,
          regulatorEfficiencyPct: dReg,
          dodPct: dDod,
          tempDeratingPct: dTemp,
        });

  const dutySol = dutyResult.ok ? dutyResult.solution : null;
  const dutyErr = !dutyResult.ok ? ui[ERROR_KEY_MAP[dutyResult.error]] : '';

  const dutySummary = dutySol
    ? [
        ui.summaryDutyTitle,
        `${ui.capacityLabel}: ${formatCleanNumber(dutySol.ratedMah, 0)} mAh (${formatCleanNumber(dutySol.usableMah, 0)} mAh usable)`,
        `${ui.statAvgCurrent}: ${formatCurrentAuto(dutySol.averageCurrentMa)} (${ui.statBatteryAvgCurrent}: ${formatCurrentAuto(dutySol.batteryAvgCurrentMa)})`,
        `${ui.statDutyCycle}: ${fmtPct1(lang, dutySol.dutyCycleFraction)}`,
        `${ui.shareActive}: ${fmtPct1(lang, dutySol.activeEnergyShare)} · ${ui.shareSleep}: ${fmtPct1(lang, dutySol.sleepEnergyShare)}`,
        `${ui.statLifeDays}: ${formatCleanNumber(dutySol.runtimeDays, 1)} (${formatCleanNumber(dutySol.runtimeYears, 2)} yr)`,
      ].join('\n')
    : '';

  // --- Solve Mode 3 ---
  const bCap = parseNumericInput(pbCapInput);
  const bVolt = parseNumericInput(pbVoltageInput);
  const bBoost = parseNumericInput(pbBoostInput);
  const bCable = parseNumericInput(pbCableInput);
  const bPhoneEff = parseNumericInput(pbPhoneEffInput);
  const bPhoneMah = parseNumericInput(phoneMahInput);
  const bPhoneVolt = parseNumericInput(phoneVoltageInput);

  const pbResult =
    bCap === null ||
    bVolt === null ||
    bBoost === null ||
    bCable === null ||
    bPhoneEff === null ||
    bPhoneMah === null ||
    bPhoneVolt === null
      ? ({ ok: false, error: 'invalidNumber' } as const)
      : calculatePowerBank({
          bankMah: bCap,
          bankVoltageV: bVolt,
          boostEfficiencyPct: bBoost,
          cableEfficiencyPct: bCable,
          phoneChargeEfficiencyPct: bPhoneEff,
          phoneMah: bPhoneMah,
          phoneVoltageV: bPhoneVolt,
        });

  const pbSol = pbResult.ok ? pbResult.solution : null;
  const pbErr = !pbResult.ok ? ui[ERROR_KEY_MAP[pbResult.error]] : '';

  const pbSummary = pbSol
    ? [
        ui.summaryPbTitle,
        `${ui.statBankWh}: ${formatCleanNumber(pbSol.ratedMah, 0)} mAh = ${formatCleanNumber(pbSol.ratedWh, 2)} Wh`,
        `${ui.statNetEff}: ${fmtPct1(lang, pbSol.netEfficiencyRatio)}`,
        `${ui.statEquiv5v}: ${formatCleanNumber(pbSol.equivalentMahAt5v, 0)} mAh @ 5 V`,
        `${ui.statFullCharges}: ${formatCleanNumber(pbSol.fullCharges, 2)}`,
        `${ui.statTopUps80}: ${formatCleanNumber(pbSol.chargesTo80Pct, 2)}`,
      ].join('\n')
    : '';

  return (
    <div className="stack">
      {/* Mode Selector Tabs */}
      <div className="actions" role="tablist" aria-label={ui.tabsLabel}>
        {(
          [
            ['constant', 'tabConstant'],
            ['dutyCycle', 'tabDutyCycle'],
            ['powerBank', 'tabPowerBank'],
          ] as const
        ).map(([id, key]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            className={mode === id ? 'btn primary' : 'btn'}
            onClick={() => setMode(id)}
          >
            {ui[key]}
          </button>
        ))}
      </div>

      {/* Quick Real-World Presets */}
      <div className="stack">
        <span className="meta">{ui.presetsLabel}</span>
        <div className="actions">
          {(
            [
              ['esp32', 'presetEsp32'],
              ['powerbank', 'presetPowerBank'],
              ['lifepo4', 'presetLifepo4'],
              ['ledstrip', 'presetLedStrip'],
              ['nimhradio', 'presetNimhRadio'],
            ] as const
          ).map(([id, key]) => (
            <button
              key={id}
              type="button"
              className="btn"
              onClick={() => applyPreset(id)}
            >
              {ui[key]}
            </button>
          ))}
        </div>
      </div>

      {/* ================= MODE 1: CONSTANT DRAW RUNTIME ================= */}
      {mode === 'constant' && (
        <div className="split">
          <div className="stack panel">
            <h2>{ui.constInputsHeading}</h2>

            {/* Chemistry selector */}
            <div className="stack">
              <span className="meta">{ui.chemistryLabel}</span>
              <div className="actions" role="group" aria-label={ui.chemistryLabel}>
                {CHEMISTRY_PRESETS.map((chem) => (
                  <button
                    key={chem.id}
                    type="button"
                    className={chemistry === chem.id ? 'btn primary' : 'btn'}
                    aria-pressed={chemistry === chem.id}
                    onClick={() => applyChemistry(chem.id)}
                  >
                    {ui[CHEM_LABEL_MAP[chem.id]]}
                  </button>
                ))}
              </div>
            </div>

            {/* Capacity + unit + voltage */}
            <div className="pair">
              <label>
                {ui.capacityLabel}
                <div className="row" style={{ gap: '0.5rem' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={capInput}
                    onChange={(e) => setCapInput(e.target.value)}
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <select
                    aria-label={ui.capacityUnitLabel}
                    value={capUnit}
                    onChange={(e) => setCapUnit(e.target.value as CapacityUnit)}
                    style={{ width: 'auto' }}
                  >
                    <option value="mAh">mAh</option>
                    <option value="Ah">Ah</option>
                    <option value="Wh">Wh</option>
                  </select>
                </div>
              </label>

              <label>
                {ui.voltageLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={voltageInput}
                  onChange={(e) => {
                    setVoltageInput(e.target.value);
                    setChemistry('custom');
                  }}
                />
              </label>
            </div>

            {constEquiv && (
              <p className="meta" dir="ltr">
                {fill(ui.capacityEquiv, {
                  mah: fmtNum(lang, constEquiv.mah, 0),
                  ah: fmtNum(lang, constEquiv.ah, 3),
                  wh: fmtNum(lang, constEquiv.wh, 2),
                })}
              </p>
            )}

            {/* Load draw + Regulator efficiency */}
            <div className="pair">
              <label>
                {ui.loadLabel}
                <div className="row" style={{ gap: '0.5rem' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={loadInput}
                    onChange={(e) => setLoadInput(e.target.value)}
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <select
                    aria-label={ui.loadUnitLabel}
                    value={loadUnit}
                    onChange={(e) => setLoadUnit(e.target.value as LoadUnit)}
                    style={{ width: 'auto' }}
                  >
                    <option value="mA">mA</option>
                    <option value="A">A</option>
                    <option value="W">W</option>
                  </select>
                </div>
              </label>

              <label>
                {ui.regEffLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={regEffInput}
                  onChange={(e) => setRegEffInput(e.target.value)}
                />
              </label>
            </div>

            {/* DoD + Temp derating */}
            <div className="pair">
              <label>
                {ui.dodLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={dodInput}
                  onChange={(e) => setDodInput(e.target.value)}
                />
              </label>

              <label>
                {ui.tempDeratingLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={tempDerateInput}
                  onChange={(e) => setTempDerateInput(e.target.value)}
                />
              </label>
            </div>

            {/* Peukert exponent + reference hours */}
            <div className="pair">
              <label>
                {ui.peukertLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={peukertInput}
                  onChange={(e) => setPeukertInput(e.target.value)}
                />
              </label>

              <label>
                {ui.peukertRefLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={peukertRefInput}
                  onChange={(e) => setPeukertRefInput(e.target.value)}
                />
              </label>
            </div>
            <p className="meta">{ui.peukertHint}</p>

            {constErr && (
              <p role="alert" style={{ color: '#dc2626', fontWeight: 600 }}>
                {constErr}
              </p>
            )}
          </div>

          <div className="stack panel">
            <div className="row">
              <h2>{ui.constResultsHeading}</h2>
              {constSol && (
                <Copy text={constSummary} common={common}>
                  {ui.copySummary}
                </Copy>
              )}
            </div>

            {constSol && (
              <>
                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statRuntime}</span>
                    <strong dir="ltr">{fmtNum(lang, constSol.runtimeHours, 2)} h</strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statIdealRuntime}</span>
                    <strong dir="ltr">{fmtNum(lang, constSol.idealRuntimeHours, 2)} h</strong>
                  </div>
                </div>

                <p className="meta" dir="ltr">
                  {fill(ui.runtimeDetail, {
                    hours: fmtNum(lang, constSol.runtimeHours, 2),
                    minutes: fmtNum(lang, constSol.runtimeMinutes, 0),
                    days: fmtNum(lang, constSol.runtimeDays, 2),
                  })}
                </p>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statBatteryDraw}</span>
                    <strong dir="ltr">{formatCurrentAuto(constSol.batteryDrawMa)}</strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statCRate}</span>
                    <strong dir="ltr">{fmtNum(lang, constSol.cRate, 3)} C</strong>
                  </div>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statUsableEnergy}</span>
                    <strong dir="ltr">{fmtNum(lang, constSol.usableWh, 2)} Wh</strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statDeliveredEnergy}</span>
                    <strong dir="ltr">{fmtNum(lang, constSol.effectiveDeliveredWh, 2)} Wh</strong>
                  </div>
                </div>

                <p className="meta">
                  {fill(ui.peukertNote, {
                    factor: fmtNum(lang, constSol.peukertFactor, 3),
                    usable: formatPercent(lang, constSol.effectiveFactor),
                  })}
                </p>

                {/* Discharge curve SVG */}
                <DischargeCurveSvg
                  points={constSol.dischargeCurve}
                  runtimeHours={constSol.runtimeHours}
                  idealHours={constSol.idealRuntimeHours}
                  dodFloorPct={constSol.dodFloorPct}
                  lang={lang}
                  ui={ui}
                />

                {/* Stacked energy breakdown bar */}
                <div className="stack">
                  <span className="meta">
                    {fill(ui.breakdownHeading, { total: fmtNum(lang, constSol.ratedWh, 2) })}
                  </span>
                  <StackedEnergyBarSvg
                    segments={constSol.segments.map((s: EnergySegment) => ({
                      key: s.id,
                      fraction: s.fraction,
                      color: SEG_COLOR_MAP[s.id],
                    }))}
                    ariaLabel={ui.breakdownAria}
                  />
                  <div className="table-scroll">
                    <table>
                      <tbody>
                        {constSol.segments
                          .filter((s: EnergySegment) => s.wh > 0.0001)
                          .map((s: EnergySegment) => (
                            <tr key={s.id}>
                              <td>
                                <span
                                  style={{
                                    display: 'inline-block',
                                    width: '10px',
                                    height: '10px',
                                    borderRadius: '2px',
                                    backgroundColor: SEG_COLOR_MAP[s.id],
                                    marginInlineEnd: '0.45rem',
                                  }}
                                />
                                {ui[SEG_LABEL_MAP[s.id]]}
                              </td>
                              <td dir="ltr" style={{ textAlign: 'end' }}>
                                {fmtNum(lang, s.wh, 2)} Wh
                              </td>
                              <td dir="ltr" style={{ textAlign: 'end' }}>
                                {fmtPct1(lang, s.fraction)}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= MODE 2: IOT DUTY CYCLE SIMULATOR ================= */}
      {mode === 'dutyCycle' && (
        <div className="split">
          <div className="stack panel">
            <h2>{ui.dutyInputsHeading}</h2>

            <div className="pair">
              <label>
                {ui.capacityLabel}
                <div className="row" style={{ gap: '0.5rem' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={dcCapInput}
                    onChange={(e) => setDcCapInput(e.target.value)}
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <select
                    aria-label={ui.capacityUnitLabel}
                    value={dcCapUnit}
                    onChange={(e) => setDcCapUnit(e.target.value as CapacityUnit)}
                    style={{ width: 'auto' }}
                  >
                    <option value="mAh">mAh</option>
                    <option value="Ah">Ah</option>
                    <option value="Wh">Wh</option>
                  </select>
                </div>
              </label>

              <label>
                {ui.voltageLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={dcVoltageInput}
                  onChange={(e) => setDcVoltageInput(e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.activeCurrentLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={activeMaInput}
                  onChange={(e) => setActiveMaInput(e.target.value)}
                />
              </label>

              <label>
                {ui.activeDurationLabel}
                <div className="row" style={{ gap: '0.5rem' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={activeDurInput}
                    onChange={(e) => setActiveDurInput(e.target.value)}
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <select
                    aria-label={ui.activeTimeUnitLabel}
                    value={activeDurUnit}
                    onChange={(e) => setActiveDurUnit(e.target.value as ActiveTimeUnit)}
                    style={{ width: 'auto' }}
                  >
                    <option value="ms">{ui.unitMs}</option>
                    <option value="s">{ui.unitSec}</option>
                    <option value="min">{ui.unitMin}</option>
                  </select>
                </div>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.sleepCurrentLabel}
                <div className="row" style={{ gap: '0.5rem' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={sleepCurrentInput}
                    onChange={(e) => setSleepCurrentInput(e.target.value)}
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <select
                    aria-label={ui.sleepCurrentUnitLabel}
                    value={sleepCurrentUnit}
                    onChange={(e) => setSleepCurrentUnit(e.target.value as SleepCurrentUnit)}
                    style={{ width: 'auto' }}
                  >
                    <option value="uA">{ui.unitUa}</option>
                    <option value="mA">{ui.unitMa}</option>
                  </select>
                </div>
              </label>

              <label>
                {ui.sleepDurationLabel}
                <div className="row" style={{ gap: '0.5rem' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={sleepDurInput}
                    onChange={(e) => setSleepDurInput(e.target.value)}
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <select
                    aria-label={ui.sleepTimeUnitLabel}
                    value={sleepDurUnit}
                    onChange={(e) => setSleepDurUnit(e.target.value as SleepTimeUnit)}
                    style={{ width: 'auto' }}
                  >
                    <option value="s">{ui.unitSec}</option>
                    <option value="min">{ui.unitMin}</option>
                    <option value="h">{ui.unitHour}</option>
                  </select>
                </div>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.regEffLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={dcRegEffInput}
                  onChange={(e) => setDcRegEffInput(e.target.value)}
                />
              </label>
              <label>
                {ui.dodLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={dcDodInput}
                  onChange={(e) => setDcDodInput(e.target.value)}
                />
              </label>
            </div>

            <label>
              {ui.tempDeratingLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={dcTempInput}
                onChange={(e) => setDcTempInput(e.target.value)}
              />
            </label>

            {dutyErr && (
              <p role="alert" style={{ color: '#dc2626', fontWeight: 600 }}>
                {dutyErr}
              </p>
            )}
          </div>

          <div className="stack panel">
            <div className="row">
              <h2>{ui.dutyResultsHeading}</h2>
              {dutySol && (
                <Copy text={dutySummary} common={common}>
                  {ui.copySummary}
                </Copy>
              )}
            </div>

            {dutySol && (
              <>
                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statAvgCurrent}</span>
                    <strong dir="ltr">{formatCurrentAuto(dutySol.averageCurrentMa)}</strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statBatteryAvgCurrent}</span>
                    <strong dir="ltr">{formatCurrentAuto(dutySol.batteryAvgCurrentMa)}</strong>
                  </div>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statLifeDays}</span>
                    <strong dir="ltr">{fmtNum(lang, dutySol.runtimeDays, 1)}</strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statDutyCycle}</span>
                    <strong dir="ltr">{fmtPct1(lang, dutySol.dutyCycleFraction)}</strong>
                  </div>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statLifeMonths}</span>
                    <strong dir="ltr">{fmtNum(lang, dutySol.runtimeMonths, 1)}</strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statLifeYears}</span>
                    <strong dir="ltr">{fmtNum(lang, dutySol.runtimeYears, 2)}</strong>
                  </div>
                </div>

                <p className="meta">
                  {fill(ui.dutyPeriodNote, {
                    period: fmtNum(lang, dutySol.totalPeriodS, 2),
                    cycles: fmtNum(lang, dutySol.cyclesPerDay, 0),
                    totalCycles: fmtNum(lang, dutySol.totalCycles, 0),
                  })}
                </p>

                {/* Active vs Sleep energy share bar */}
                <div className="stack">
                  <span className="meta">{ui.energyShareHeading}</span>
                  <StackedEnergyBarSvg
                    segments={[
                      { key: 'active', fraction: dutySol.activeEnergyShare, color: '#ea580c' },
                      { key: 'sleep', fraction: dutySol.sleepEnergyShare, color: '#2563eb' },
                    ]}
                    ariaLabel={fill(ui.energyShareAria, {
                      active: fmtPct1(lang, dutySol.activeEnergyShare),
                      sleep: fmtPct1(lang, dutySol.sleepEnergyShare),
                    })}
                  />
                  <div className="row meta">
                    <span>
                      <span style={{ color: '#ea580c', fontWeight: 700 }}>■</span>{' '}
                      {ui.shareActive}: <strong dir="ltr">{fmtPct1(lang, dutySol.activeEnergyShare)}</strong>
                    </span>
                    <span>
                      <span style={{ color: '#2563eb', fontWeight: 700 }}>■</span>{' '}
                      {ui.shareSleep}: <strong dir="ltr">{fmtPct1(lang, dutySol.sleepEnergyShare)}</strong>
                    </span>
                  </div>
                </div>

                {/* Sleep interval optimization table */}
                <div className="stack">
                  <span className="meta">{ui.dutySweepHeading}</span>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colSleepInterval}</th>
                          <th style={{ textAlign: 'end' }}>{ui.colAvgCurrent}</th>
                          <th style={{ textAlign: 'end' }}>{ui.colEstLife}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dutySol.sweep.map((pt) => (
                          <tr key={pt.sleepSeconds}>
                            <td>{formatSweepDuration(pt.sleepSeconds, ui, lang)}</td>
                            <td dir="ltr" style={{ textAlign: 'end' }}>
                              {formatCurrentAuto(pt.avgCurrentMa)}
                            </td>
                            <td dir="ltr" style={{ textAlign: 'end' }}>
                              {pt.runtimeDays >= 365
                                ? fill(ui.lifeYearsFmt, { years: fmtNum(lang, pt.runtimeDays / 365.25, 2) })
                                : fill(ui.lifeDaysFmt, { days: fmtNum(lang, pt.runtimeDays, 1) })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= MODE 3: POWER BANK ESTIMATOR ================= */}
      {mode === 'powerBank' && (
        <div className="split">
          <div className="stack panel">
            <h2>{ui.pbInputsHeading}</h2>

            <div className="pair">
              <label>
                {ui.pbCapacityLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={pbCapInput}
                  onChange={(e) => setPbCapInput(e.target.value)}
                />
              </label>

              <label>
                {ui.pbVoltageLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={pbVoltageInput}
                  onChange={(e) => setPbVoltageInput(e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.pbBoostEffLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={pbBoostInput}
                  onChange={(e) => setPbBoostInput(e.target.value)}
                />
              </label>

              <label>
                {ui.pbCableEffLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={pbCableInput}
                  onChange={(e) => setPbCableInput(e.target.value)}
                />
              </label>
            </div>

            <label>
              {ui.pbPhoneEffLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={pbPhoneEffInput}
                onChange={(e) => setPbPhoneEffInput(e.target.value)}
              />
            </label>

            <div className="pair">
              <label>
                {ui.phoneMahLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={phoneMahInput}
                  onChange={(e) => setPhoneMahInput(e.target.value)}
                />
              </label>

              <label>
                {ui.phoneVoltageLabel}
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={phoneVoltageInput}
                  onChange={(e) => setPhoneVoltageInput(e.target.value)}
                />
              </label>
            </div>

            <p className="meta">{ui.pbNetNote}</p>

            {pbErr && (
              <p role="alert" style={{ color: '#dc2626', fontWeight: 600 }}>
                {pbErr}
              </p>
            )}
          </div>

          <div className="stack panel">
            <div className="row">
              <h2>{ui.pbResultsHeading}</h2>
              {pbSol && (
                <Copy text={pbSummary} common={common}>
                  {ui.copySummary}
                </Copy>
              )}
            </div>

            {pbSol && (
              <>
                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statFullCharges}</span>
                    <strong dir="ltr">{fmtNum(lang, pbSol.fullCharges, 2)}×</strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statTopUps80}</span>
                    <strong dir="ltr">{fmtNum(lang, pbSol.chargesTo80Pct, 2)}×</strong>
                  </div>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statNetEff}</span>
                    <strong dir="ltr">{fmtPct1(lang, pbSol.netEfficiencyRatio)}</strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statEquiv5v}</span>
                    <strong dir="ltr">{fmtNum(lang, pbSol.equivalentMahAt5v, 0)} mAh</strong>
                  </div>
                </div>

                <div className="pair">
                  <div className="stat">
                    <span className="meta">{ui.statBankWh}</span>
                    <strong dir="ltr">{fmtNum(lang, pbSol.ratedWh, 2)} Wh</strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.statPhoneWh}</span>
                    <strong dir="ltr">{fmtNum(lang, pbSol.phoneWh, 2)} Wh</strong>
                  </div>
                </div>

                <p className="meta" dir="ltr">
                  {fill(ui.pbDeliveredLine, {
                    delivered: fmtNum(lang, pbSol.deliverableToPhoneWh, 2),
                    usb: fmtNum(lang, pbSol.deliverableUsbWh, 2),
                  })}
                </p>

                {/* Conversion loss stacked bar */}
                <div className="stack">
                  <span className="meta">
                    {fill(ui.pbBreakdownHeading, { total: fmtNum(lang, pbSol.ratedWh, 2) })}
                  </span>
                  <StackedEnergyBarSvg
                    segments={pbSol.segments.map((s: PowerBankSegment) => ({
                      key: s.id,
                      fraction: s.fraction,
                      color: PB_SEG_COLOR_MAP[s.id],
                    }))}
                    ariaLabel={fill(ui.pbBreakdownAria, {
                      delivered: `${fmtNum(lang, pbSol.deliverableToPhoneWh, 2)} Wh`,
                    })}
                  />
                  <div className="table-scroll">
                    <table>
                      <tbody>
                        {pbSol.segments.map((s: PowerBankSegment) => (
                          <tr key={s.id}>
                            <td>
                              <span
                                style={{
                                  display: 'inline-block',
                                  width: '10px',
                                  height: '10px',
                                  borderRadius: '2px',
                                  backgroundColor: PB_SEG_COLOR_MAP[s.id],
                                  marginInlineEnd: '0.45rem',
                                }}
                              />
                              {ui[PB_SEG_LABEL_MAP[s.id]]}
                            </td>
                            <td dir="ltr" style={{ textAlign: 'end' }}>
                              {fmtNum(lang, s.wh, 2)} Wh
                            </td>
                            <td dir="ltr" style={{ textAlign: 'end' }}>
                              {fmtPct1(lang, s.fraction)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
