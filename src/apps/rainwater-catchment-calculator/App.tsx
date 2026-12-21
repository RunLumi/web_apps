import { useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconHome,
  IconInfoCircle,
  IconRefresh,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildMonthlyCsv,
  calculateRainwater,
  convertArea,
  convertDepth,
  convertVolume,
  DEFAULT_RAINWATER_INPUT,
  distributeAnnualRainfall,
  LITERS_PER_US_GAL,
  MAX_FIRST_FLUSH_EVENTS,
  MAX_PITCH_DEG,
  MAX_RUNOFF_COEFF,
  MIN_RUNOFF_COEFF,
  type AreaMode,
  type ClimateCurveId,
  type DemandBreakdown,
  type DownpipeTierId,
  type FirstFlushPresetId,
  type RainwaterErrorCode,
  type RainwaterInput,
  type RainwaterResult,
  type RoofMaterialId,
  type UnitSystem,
} from './rainwater';

type DemandForm = {
  garden: string;
  toilet: string;
  laundry: string;
  carWash: string;
  custom: string;
};

type FormState = {
  units: UnitSystem;
  areaMode: AreaMode;
  roofArea: string;
  roofPitchDeg: string;
  roofMaterial: RoofMaterialId;
  customRunoffCoeff: string;
  annualRainfall: string;
  monthlyRainfall: string[];
  climateCurve: ClimateCurveId;
  firstFlushPreset: FirstFlushPresetId;
  firstFlushEventsPerMonth: string;
  tankCapacity: string;
  initialTankPercent: string;
  stormIntensity: string;
  demand: DemandForm;
};

function fmtInput(value: number, decimals = 1): string {
  const factor = 10 ** decimals;
  return String(Math.round(value * factor) / factor);
}

function toFormState(input: RainwaterInput): FormState {
  return {
    units: input.units,
    areaMode: input.areaMode,
    roofArea: String(input.roofArea),
    roofPitchDeg: String(input.roofPitchDeg),
    roofMaterial: input.roofMaterial,
    customRunoffCoeff: String(input.customRunoffCoeff),
    annualRainfall: String(input.annualRainfall),
    monthlyRainfall: input.monthlyRainfall.map((v) => fmtInput(v, 2)),
    climateCurve: input.climateCurve,
    firstFlushPreset: input.firstFlushPreset,
    firstFlushEventsPerMonth: String(input.firstFlushEventsPerMonth),
    tankCapacity: String(input.tankCapacity),
    initialTankPercent: String(input.initialTankPercent),
    stormIntensity: String(input.stormIntensity),
    demand: {
      garden: String(input.demand.garden),
      toilet: String(input.demand.toilet),
      laundry: String(input.demand.laundry),
      carWash: String(input.demand.carWash),
      custom: String(input.demand.custom),
    },
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function convertField(
  raw: string,
  converter: (value: number) => number,
  decimals = 1,
): string {
  const n = parseField(raw);
  if (!Number.isFinite(n) || n < 0) return raw;
  return fmtInput(converter(n), decimals);
}

function toRainwaterInput(form: FormState): RainwaterInput {
  return {
    units: form.units,
    areaMode: form.areaMode,
    roofArea: parseField(form.roofArea),
    roofPitchDeg: parseField(form.roofPitchDeg),
    roofMaterial: form.roofMaterial,
    customRunoffCoeff: parseField(form.customRunoffCoeff),
    annualRainfall: parseField(form.annualRainfall),
    monthlyRainfall: form.monthlyRainfall.map(parseField),
    climateCurve: form.climateCurve,
    firstFlushPreset: form.firstFlushPreset,
    firstFlushEventsPerMonth: parseField(form.firstFlushEventsPerMonth),
    tankCapacity: parseField(form.tankCapacity),
    initialTankPercent: parseField(form.initialTankPercent),
    stormIntensity: parseField(form.stormIntensity),
    demand: {
      garden: parseField(form.demand.garden),
      toilet: parseField(form.demand.toilet),
      laundry: parseField(form.demand.laundry),
      carWash: parseField(form.demand.carWash),
      custom: parseField(form.demand.custom),
    },
  };
}

function getMonthNames(ui: Record<string, string>): string[] {
  return [
    ui.monthJan,
    ui.monthFeb,
    ui.monthMar,
    ui.monthApr,
    ui.monthMay,
    ui.monthJun,
    ui.monthJul,
    ui.monthAug,
    ui.monthSep,
    ui.monthOct,
    ui.monthNov,
    ui.monthDec,
  ];
}

function getErrorMessage(code: RainwaterErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'invalid_roof_area':
      return ui.errorInvalidRoofArea;
    case 'roof_area_too_large':
      return ui.errorRoofAreaTooLarge;
    case 'invalid_pitch':
      return ui.errorInvalidPitch;
    case 'invalid_runoff_coeff':
      return ui.errorInvalidRunoffCoeff;
    case 'invalid_monthly_rainfall':
      return ui.errorInvalidMonthlyRainfall;
    case 'invalid_first_flush_events':
      return ui.errorInvalidFirstFlushEvents;
    case 'invalid_tank_capacity':
      return ui.errorInvalidTankCapacity;
    case 'invalid_initial_fill':
      return ui.errorInvalidInitialFill;
    case 'invalid_storm_intensity':
      return ui.errorInvalidStormIntensity;
    case 'invalid_demand':
      return ui.errorInvalidDemand;
  }
}

function getDownpipeLabel(tier: DownpipeTierId, ui: Record<string, string>): string {
  switch (tier) {
    case 'pipe_50':
      return ui.pipe50;
    case 'pipe_75':
      return ui.pipe75;
    case 'pipe_100':
      return ui.pipe100;
    case 'pipe_2x100':
      return ui.pipe2x100;
    case 'pipe_150':
      return ui.pipe150;
  }
}

function formatVolShort(
  lang: AppProps['lang'],
  liters: number,
  units: UnitSystem,
  ui: Record<string, string>,
): string {
  if (units === 'imperial') {
    const gal = liters / LITERS_PER_US_GAL;
    if (gal >= 10000) {
      return `${formatNumber(lang, gal / 1000, { maximumFractionDigits: 1 })}k ${ui.unitGal}`;
    }
    return `${formatNumber(lang, Math.round(gal), { maximumFractionDigits: 0 })} ${ui.unitGal}`;
  }
  if (liters >= 100000) {
    return `${formatNumber(lang, liters / 1000, { maximumFractionDigits: 1 })} ${ui.unitM3}`;
  }
  return `${formatNumber(lang, Math.round(liters), { maximumFractionDigits: 0 })} ${ui.unitL}`;
}

function formatVolExact(
  lang: AppProps['lang'],
  liters: number,
  units: UnitSystem,
  ui: Record<string, string>,
): string {
  if (units === 'imperial') {
    return `${formatNumber(lang, Math.round(liters / LITERS_PER_US_GAL), { maximumFractionDigits: 0 })} ${ui.unitGal}`;
  }
  return `${formatNumber(lang, Math.round(liters), { maximumFractionDigits: 0 })} ${ui.unitL}`;
}

function FlowDiagram({
  lang,
  data,
  ui,
}: {
  lang: AppProps['lang'];
  data: RainwaterResult;
  ui: Record<string, string>;
}) {
  const grossStr = formatVolShort(lang, data.grossAnnual.liters, data.units, ui);
  const ffStr = formatVolShort(lang, data.firstFlushAnnualLoss.liters, data.units, ui);
  const netStr = formatVolShort(lang, data.netAnnualHarvest.liters, data.units, ui);
  const usedStr = formatVolShort(lang, data.annualUsed.liters, data.units, ui);
  const ovStr = formatVolShort(lang, data.annualOverflow.liters, data.units, ui);
  const backupStr = formatVolShort(lang, data.annualDeficit.liters, data.units, ui);
  const tankCapStr = formatVolShort(lang, data.tankCapacity.liters, data.units, ui);

  return (
    <svg
      viewBox="0 0 640 206"
      width="100%"
      role="img"
      aria-label={ui.flowDiagramAria}
      style={{ display: 'block', maxWidth: '640px', height: 'auto' }}
    >
      {/* Roof icon & box */}
      <g transform="translate(12, 54)">
        <polygon
          points="8,24 62,2 116,24"
          fill="none"
          stroke="#0284c7"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect
          x="0"
          y="24"
          width="124"
          height="64"
          rx="8"
          fill="currentColor"
          fillOpacity="0.06"
          stroke="#0284c7"
          strokeWidth="1.5"
        />
        <text
          x="62"
          y="48"
          textAnchor="middle"
          fontSize="11"
          fill="currentColor"
          opacity="0.75"
        >
          {ui.stageRoof}
        </text>
        <text
          x="62"
          y="70"
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
          fill="#0284c7"
        >
          {grossStr}
        </text>
      </g>

      {/* Connector Roof -> Junction */}
      <line x1="136" y1="110" x2="178" y2="110" stroke="#0284c7" strokeWidth="2.5" />
      <polygon points="178,105 188,110 178,115" fill="#0284c7" />

      {/* Junction down to First-Flush */}
      <line x1="162" y1="110" x2="162" y2="152" stroke="#d97706" strokeWidth="2" strokeDasharray="4 3" />
      <polygon points="157,150 162,158 167,150" fill="#d97706" />

      {/* First-Flush Box */}
      <g transform="translate(104, 158)">
        <rect
          x="0"
          y="0"
          width="122"
          height="40"
          rx="6"
          fill="#d97706"
          fillOpacity="0.12"
          stroke="#d97706"
          strokeWidth="1.2"
        />
        <text
          x="61"
          y="16"
          textAnchor="middle"
          fontSize="10"
          fill="currentColor"
          opacity="0.8"
        >
          {ui.stageFirstFlush}
        </text>
        <text
          x="61"
          y="32"
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="#b45309"
        >
          {ffStr}
        </text>
      </g>

      {/* Net inflow box */}
      <g transform="translate(190, 78)">
        <rect
          x="0"
          y="0"
          width="116"
          height="64"
          rx="8"
          fill="#0ea5e9"
          fillOpacity="0.12"
          stroke="#0ea5e9"
          strokeWidth="1.5"
        />
        <text
          x="58"
          y="24"
          textAnchor="middle"
          fontSize="11"
          fill="currentColor"
          opacity="0.75"
        >
          {ui.stageNetIn}
        </text>
        <text
          x="58"
          y="46"
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
          fill="#0369a1"
        >
          {netStr}
        </text>
      </g>

      {/* Connector Net -> Cistern */}
      <line x1="306" y1="110" x2="342" y2="110" stroke="#0284c7" strokeWidth="2.5" />
      <polygon points="342,105 352,110 342,115" fill="#0284c7" />

      {/* Cistern Cylinder */}
      <g transform="translate(354, 48)">
        <rect
          x="0"
          y="12"
          width="114"
          height="100"
          rx="8"
          fill="currentColor"
          fillOpacity="0.04"
          stroke="#0284c7"
          strokeWidth="2"
        />
        <rect
          x="3"
          y={12 + Math.round((1 - Math.min(1, data.selfSufficiency)) * 94)}
          width="108"
          height={Math.max(4, Math.round(Math.min(1, data.selfSufficiency) * 94))}
          rx="5"
          fill="#0ea5e9"
          fillOpacity="0.28"
        />
        <text
          x="57"
          y="50"
          textAnchor="middle"
          fontSize="11"
          fill="currentColor"
          opacity="0.8"
        >
          {ui.stageCistern}
        </text>
        <text
          x="57"
          y="70"
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
          fill="currentColor"
        >
          {tankCapStr}
        </text>
        <text
          x="57"
          y="90"
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill="#0369a1"
        >
          {formatPercent(lang, data.selfSufficiency)}
        </text>
      </g>

      {/* Right side outputs: Used, Overflow, Backup */}
      <line x1="468" y1="74" x2="502" y2="38" stroke="#16a34a" strokeWidth="2" />
      <polygon points="498,35 507,33 505,42" fill="#16a34a" />
      <g transform="translate(508, 12)">
        <rect
          x="0"
          y="0"
          width="120"
          height="50"
          rx="7"
          fill="#16a34a"
          fillOpacity="0.12"
          stroke="#16a34a"
          strokeWidth="1.3"
        />
        <text x="60" y="20" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.8">
          {ui.stageUsed}
        </text>
        <text x="60" y="38" textAnchor="middle" fontSize="12" fontWeight="700" fill="#15803d">
          {usedStr}
        </text>
      </g>

      <line x1="468" y1="108" x2="500" y2="108" stroke="#64748b" strokeWidth="2" />
      <polygon points="500,103 508,108 500,113" fill="#64748b" />
      <g transform="translate(508, 83)">
        <rect
          x="0"
          y="0"
          width="120"
          height="50"
          rx="7"
          fill="#64748b"
          fillOpacity="0.12"
          stroke="#64748b"
          strokeWidth="1.3"
        />
        <text x="60" y="20" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.8">
          {ui.stageOverflow}
        </text>
        <text x="60" y="38" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">
          {ovStr}
        </text>
      </g>

      <line x1="468" y1="142" x2="502" y2="174" stroke="#dc2626" strokeWidth="2" strokeDasharray="4 3" />
      <polygon points="498,177 507,179 505,170" fill="#dc2626" />
      <g transform="translate(508, 152)">
        <rect
          x="0"
          y="0"
          width="120"
          height="48"
          rx="7"
          fill="#dc2626"
          fillOpacity="0.1"
          stroke="#dc2626"
          strokeWidth="1.3"
        />
        <text x="60" y="19" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.8">
          {ui.stageBackup}
        </text>
        <text x="60" y="36" textAnchor="middle" fontSize="12" fontWeight="700" fill="#b91c1c">
          {backupStr}
        </text>
      </g>
    </svg>
  );
}

function MonthlyBalanceChart({
  lang,
  data,
  monthNames,
  ui,
}: {
  lang: AppProps['lang'];
  data: RainwaterResult;
  monthNames: string[];
  ui: Record<string, string>;
}) {
  const width = 640;
  const height = 250;
  const padLeft = 56;
  const padRight = 56;
  const padTop = 26;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const isImp = data.units === 'imperial';
  const toDisp = (liters: number) => (isImp ? liters / LITERS_PER_US_GAL : liters);

  const maxBar = Math.max(
    1,
    ...data.months.map((m) => Math.max(toDisp(m.netHarvestL), toDisp(m.demandL))),
  );
  const tankMax = Math.max(1, toDisp(data.tankCapacity.liters));
  const groupW = plotW / 12;
  const barW = Math.max(6, Math.min(16, groupW * 0.34));

  const yBar = (v: number) => padTop + plotH - (v / maxBar) * plotH;
  const yTank = (v: number) => padTop + plotH - (v / tankMax) * plotH;

  const linePoints = data.months
    .map((m, idx) => {
      const cx = padLeft + groupW * idx + groupW / 2;
      return `${cx.toFixed(1)},${yTank(toDisp(m.endTankL)).toFixed(1)}`;
    })
    .join(' ');

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const unitShort = isImp ? ui.unitGal : ui.unitL;

  const fmtAxis = (val: number) => {
    if (val >= 1000) {
      return `${formatNumber(lang, val / 1000, { maximumFractionDigits: 1 })}k`;
    }
    return formatNumber(lang, Math.round(val), { maximumFractionDigits: 0 });
  };

  return (
    <div className="stack">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={ui.chartAria}
        style={{ display: 'block', maxWidth: '640px', height: 'auto' }}
      >
        {/* Horizontal gridlines and left/right axis ticks */}
        {gridTicks.map((t) => {
          const y = padTop + plotH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeOpacity={t === 0 ? 0.3 : 0.12}
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
                opacity="0.7"
              >
                {fmtAxis(maxBar * t)}
              </text>
              <text
                x={width - padRight + 6}
                y={y + 4}
                textAnchor="start"
                fontSize="10"
                fill="#0284c7"
                opacity="0.85"
              >
                {`${Math.round(t * 100)}%`}
              </text>
            </g>
          );
        })}

        {/* Axis unit labels */}
        <text x={padLeft - 6} y={13} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.6">
          {unitShort}
        </text>
        <text x={width - padRight + 6} y={13} textAnchor="start" fontSize="10" fill="#0284c7" opacity="0.8">
          {fmtAxis(tankMax)}
        </text>

        {/* Grouped bars: Net Harvest & Demand */}
        {data.months.map((m, idx) => {
          const gx = padLeft + groupW * idx;
          const hVal = toDisp(m.netHarvestL);
          const dVal = toDisp(m.demandL);
          const hY = yBar(hVal);
          const dY = yBar(dVal);
          const centerX = gx + groupW / 2;

          return (
            <g key={m.monthIndex}>
              <rect
                x={centerX - barW - 1}
                y={hY}
                width={barW}
                height={Math.max(0, padTop + plotH - hY)}
                rx="2"
                fill="#0ea5e9"
                opacity="0.85"
              />
              <rect
                x={centerX + 1}
                y={dY}
                width={barW}
                height={Math.max(0, padTop + plotH - dY)}
                rx="2"
                fill="#f59e0b"
                opacity="0.8"
              />
              <text
                x={centerX}
                y={height - 14}
                textAnchor="middle"
                fontSize="10"
                fill="currentColor"
                opacity="0.8"
              >
                {monthNames[idx]}
              </text>
            </g>
          );
        })}

        {/* End-of-month tank level line overlay */}
        <polyline
          points={linePoints}
          fill="none"
          stroke="#15803d"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {data.months.map((m, idx) => {
          const cx = padLeft + groupW * idx + groupW / 2;
          const cy = yTank(toDisp(m.endTankL));
          return <circle key={m.monthIndex} cx={cx} cy={cy} r="3.2" fill="#15803d" />;
        })}
      </svg>

      <div className="actions" style={{ gap: '1rem', fontSize: '0.85rem' }}>
        <span className="row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: '12px',
              height: '12px',
              borderRadius: '2px',
              background: '#0ea5e9',
            }}
          />
          {ui.legendHarvest}
        </span>
        <span className="row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: '12px',
              height: '12px',
              borderRadius: '2px',
              background: '#f59e0b',
            }}
          />
          {ui.legendDemand}
        </span>
        <span className="row" style={{ gap: '0.35rem' }}>
          <span
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: '14px',
              height: '3px',
              borderRadius: '2px',
              background: '#15803d',
            }}
          />
          {ui.legendTank}
        </span>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_RAINWATER_INPUT));
  const [showMonthly, setShowMonthly] = useState(false);

  const monthNames = getMonthNames(ui);
  const areaUnit = form.units === 'imperial' ? ui.unitFt2 : ui.unitM2;
  const depthUnit = form.units === 'imperial' ? ui.unitIn : ui.unitMm;
  const volUnit = form.units === 'imperial' ? ui.unitGal : ui.unitL;
  const intensityUnit = form.units === 'imperial' ? ui.unitInHr : ui.unitMmHr;

  const setUnits = (next: UnitSystem) => {
    setForm((prev) => {
      if (prev.units === next) return prev;
      const cvArea = (n: number) => convertArea(n, prev.units, next);
      const cvDepth = (n: number) => convertDepth(n, prev.units, next);
      const cvVol = (n: number) => convertVolume(n, prev.units, next);
      return {
        ...prev,
        units: next,
        roofArea: convertField(prev.roofArea, cvArea, 1),
        annualRainfall: convertField(prev.annualRainfall, cvDepth, 1),
        monthlyRainfall: prev.monthlyRainfall.map((m) => convertField(m, cvDepth, 2)),
        tankCapacity: convertField(prev.tankCapacity, cvVol, 0),
        stormIntensity: convertField(prev.stormIntensity, cvDepth, 2),
        demand: {
          garden: convertField(prev.demand.garden, cvVol, 0),
          toilet: convertField(prev.demand.toilet, cvVol, 0),
          laundry: convertField(prev.demand.laundry, cvVol, 0),
          carWash: convertField(prev.demand.carWash, cvVol, 0),
          custom: convertField(prev.demand.custom, cvVol, 0),
        },
      };
    });
  };

  const updateAnnualRainfall = (raw: string) => {
    setForm((prev) => {
      const n = parseField(raw);
      if (prev.climateCurve === 'custom' || !Number.isFinite(n) || n < 0) {
        return { ...prev, annualRainfall: raw };
      }
      const distributed = distributeAnnualRainfall(n, prev.climateCurve).map((v) =>
        fmtInput(v, 2),
      );
      return { ...prev, annualRainfall: raw, monthlyRainfall: distributed };
    });
  };

  const updateClimateCurve = (curve: ClimateCurveId) => {
    setForm((prev) => {
      if (curve === 'custom') {
        return { ...prev, climateCurve: curve };
      }
      const annual = parseField(prev.annualRainfall);
      if (!Number.isFinite(annual) || annual < 0) {
        return { ...prev, climateCurve: curve };
      }
      const distributed = distributeAnnualRainfall(annual, curve).map((v) => fmtInput(v, 2));
      return { ...prev, climateCurve: curve, monthlyRainfall: distributed };
    });
  };

  const updateMonthRain = (index: number, raw: string) => {
    setForm((prev) => {
      const next = [...prev.monthlyRainfall];
      next[index] = raw;
      const sum = next.reduce((acc, s) => {
        const n = parseField(s);
        return Number.isFinite(n) && n >= 0 ? acc + n : acc;
      }, 0);
      return {
        ...prev,
        climateCurve: 'custom',
        monthlyRainfall: next,
        annualRainfall: fmtInput(sum, 1),
      };
    });
  };

  const updateDemand = <K extends keyof DemandBreakdown>(key: K, raw: string) => {
    setForm((prev) => ({
      ...prev,
      demand: { ...prev.demand, [key]: raw },
    }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_RAINWATER_INPUT));
  };

  const result = calculateRainwater(toRainwaterInput(form));
  const data = result.ok ? result.data : null;

  const fmtOne = (v: number) =>
    formatNumber(lang, v, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtTwo = (v: number) =>
    formatNumber(lang, v, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtInt = (v: number) =>
    formatNumber(lang, Math.round(v), { maximumFractionDigits: 0 });

  const totalMonthlyDemandRaw = (['garden', 'toilet', 'laundry', 'carWash', 'custom'] as const)
    .map((k) => parseField(form.demand[k]))
    .reduce((sum, v) => (Number.isFinite(v) && v >= 0 ? sum + v : sum), 0);

  const summaryText = data
    ? [
        ui.summaryTitle,
        `${ui.effectivePlanAreaLabel}: ${fmtOne(data.units === 'imperial' ? data.planAreaFt2 : data.planAreaM2)} ${areaUnit}`,
        `${ui.roofMaterialLabel}: C = ${fmtTwo(data.runoffCoeff)}`,
        `${ui.annualRainfallLabel}: ${fmtOne(data.units === 'imperial' ? data.annualRainfallIn : data.annualRainfallMm)} ${depthUnit}`,
        `${ui.grossHarvestLabel}: ${formatVolExact(lang, data.grossAnnual.liters, data.units, ui)} (${fmtOne(data.grossAnnual.cubicMeters)} ${ui.unitM3})`,
        `${ui.firstFlushLossLabel}: ${formatVolExact(lang, data.firstFlushAnnualLoss.liters, data.units, ui)} (${ui.ffPerEventLabel}: ${fmtOne(data.units === 'imperial' ? data.firstFlush.perEventUsGal : data.firstFlush.perEventL)} ${volUnit})`,
        `${ui.netHarvestLabel}: ${formatVolExact(lang, data.netAnnualHarvest.liters, data.units, ui)}`,
        `${ui.annualDemandLabel}: ${formatVolExact(lang, data.annualDemand.liters, data.units, ui)}`,
        `${ui.rainwaterUsedLabel}: ${formatVolExact(lang, data.annualUsed.liters, data.units, ui)}`,
        `${ui.overflowLossLabel}: ${formatVolExact(lang, data.annualOverflow.liters, data.units, ui)}`,
        `${ui.deficitLabel}: ${formatVolExact(lang, data.annualDeficit.liters, data.units, ui)}`,
        `${ui.selfSufficiencyLabel}: ${formatPercent(lang, data.selfSufficiency)}`,
        `${ui.tankCapacityLabel}: ${formatVolExact(lang, data.tankCapacity.liters, data.units, ui)}`,
        `${ui.optimalTankLabel}: ${formatVolExact(lang, data.optimalTank.liters, data.units, ui)} (${formatPercent(lang, data.optimalTankSelfSufficiency)})`,
        `${ui.peakFlowLabel}: ${fmtOne(data.peakStorm.flowLPerMin)} ${ui.unitLpm} (${fmtOne(data.peakStorm.flowGpm)} ${ui.unitGpm})`,
        `${ui.recommendedPipeLabel}: ${getDownpipeLabel(data.peakStorm.downpipeTier, ui)}`,
      ].join('\n')
    : '';

  const csvText = data
    ? buildMonthlyCsv(
        data,
        {
          headers: [
            ui.colMonth,
            `${ui.colRain} (${depthUnit})`,
            `${ui.colGross} (${volUnit})`,
            `${ui.colFF} (${volUnit})`,
            `${ui.colNet} (${volUnit})`,
            `${ui.colDemand} (${volUnit})`,
            `${ui.colUsed} (${volUnit})`,
            `${ui.colOverflow} (${volUnit})`,
            `${ui.colDeficit} (${volUnit})`,
            `${ui.colEndTank} (${volUnit})`,
          ],
          monthNames,
          totalLabel: ui.csvTotalLabel,
        },
        data.units,
      )
    : '';

  const applyOptimalTank = () => {
    if (!data) return;
    const nextVal =
      form.units === 'imperial' ? data.optimalTank.usGal : data.optimalTank.liters;
    setForm((prev) => ({ ...prev, tankCapacity: fmtInput(nextVal, 0) }));
  };

  return (
    <div className="split">
      <div className="stack">
        <h2 className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
          <IconHome size={20} aria-hidden="true" />
          {ui.inputsHeading}
        </h2>

        <div className="stack">
          <span>{ui.unitsLabel}</span>
          <div className="actions" role="group" aria-label={ui.unitsLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'metric'}
              onClick={() => setUnits('metric')}
            >
              {ui.unitsMetric}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.units === 'imperial'}
              onClick={() => setUnits('imperial')}
            >
              {ui.unitsImperial}
            </button>
          </div>
        </div>

        <div className="stack">
          <span>{ui.areaModeLabel}</span>
          <div className="actions" role="group" aria-label={ui.areaModeLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={form.areaMode === 'plan'}
              onClick={() => setForm((prev) => ({ ...prev, areaMode: 'plan' }))}
            >
              {ui.areaModePlan}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={form.areaMode === 'sloped'}
              onClick={() => setForm((prev) => ({ ...prev, areaMode: 'sloped' }))}
            >
              {ui.areaModeSloped}
            </button>
          </div>
        </div>

        <div className="pair">
          <label>
            {`${ui.roofAreaLabel} (${areaUnit})`}
            <input
              type="number"
              min={1}
              step="any"
              value={form.roofArea}
              onChange={(e) => setForm((prev) => ({ ...prev, roofArea: e.target.value }))}
            />
          </label>
          {form.areaMode === 'sloped' && (
            <label>
              {ui.roofPitchLabel}
              <input
                type="number"
                min={0}
                max={MAX_PITCH_DEG}
                step="any"
                value={form.roofPitchDeg}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, roofPitchDeg: e.target.value }))
                }
              />
            </label>
          )}
        </div>

        <p className="meta row" style={{ gap: '0.4rem', alignItems: 'flex-start', justifyContent: 'flex-start' }}>
          <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
          <span>{ui.planAreaExplainer}</span>
        </p>

        <label>
          {ui.roofMaterialLabel}
          <select
            value={form.roofMaterial}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                roofMaterial: e.target.value as RoofMaterialId,
              }))
            }
          >
            <option value="standing_seam_metal">{ui.matStandingSeam}</option>
            <option value="corrugated_metal">{ui.matCorrugated}</option>
            <option value="concrete_clay_tile">{ui.matTile}</option>
            <option value="asphalt_shingle">{ui.matShingle}</option>
            <option value="flat_membrane">{ui.matMembrane}</option>
            <option value="green_roof">{ui.matGreenRoof}</option>
            <option value="custom">{ui.matCustom}</option>
          </select>
        </label>

        {form.roofMaterial === 'custom' && (
          <label>
            {ui.customCoeffLabel}
            <input
              type="number"
              min={MIN_RUNOFF_COEFF}
              max={MAX_RUNOFF_COEFF}
              step="0.01"
              value={form.customRunoffCoeff}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, customRunoffCoeff: e.target.value }))
              }
            />
          </label>
        )}

        <h3 className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
          <IconAdjustments size={18} aria-hidden="true" />
          {ui.climateHeading}
        </h3>

        <div className="pair">
          <label>
            {ui.climateCurveLabel}
            <select
              value={form.climateCurve}
              onChange={(e) => updateClimateCurve(e.target.value as ClimateCurveId)}
            >
              <option value="temperate">{ui.curveTemperate}</option>
              <option value="monsoon">{ui.curveMonsoon}</option>
              <option value="mediterranean">{ui.curveMediterranean}</option>
              <option value="semi_arid">{ui.curveSemiArid}</option>
              <option value="custom">{ui.curveCustom}</option>
            </select>
          </label>
          <label>
            {`${ui.annualRainfallLabel} (${depthUnit})`}
            <input
              type="number"
              min={0}
              step="any"
              value={form.annualRainfall}
              onChange={(e) => updateAnnualRainfall(e.target.value)}
            />
          </label>
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn"
            aria-expanded={showMonthly}
            onClick={() => setShowMonthly((v) => !v)}
          >
            <IconTable size={16} aria-hidden="true" />
            {showMonthly ? ui.hideMonthlyToggle : ui.editMonthlyToggle}
          </button>
        </div>

        {showMonthly && (
          <div className="panel stack">
            <p className="meta">{ui.monthlyRainNote}</p>
            <div className="pair">
              {monthNames.map((label, idx) => (
                <label key={label}>
                  {`${label} (${depthUnit})`}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={form.monthlyRainfall[idx]}
                    onChange={(e) => updateMonthRain(idx, e.target.value)}
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        <h3>{ui.firstFlushHeading}</h3>

        <div className="pair">
          <label>
            {ui.firstFlushPresetLabel}
            <select
              value={form.firstFlushPreset}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  firstFlushPreset: e.target.value as FirstFlushPresetId,
                }))
              }
            >
              <option value="light">{ui.ffLight}</option>
              <option value="standard">{ui.ffStandard}</option>
              <option value="heavy">{ui.ffHeavy}</option>
              <option value="us_1gal">{ui.ffUs1Gal}</option>
              <option value="us_2gal">{ui.ffUs2Gal}</option>
            </select>
          </label>
          <label>
            {ui.ffEventsLabel}
            <input
              type="number"
              min={0}
              max={MAX_FIRST_FLUSH_EVENTS}
              step={1}
              value={form.firstFlushEventsPerMonth}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, firstFlushEventsPerMonth: e.target.value }))
              }
            />
          </label>
        </div>

        <label>
          {`${ui.stormIntensityLabel} (${intensityUnit})`}
          <input
            type="number"
            min={1}
            step="any"
            value={form.stormIntensity}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, stormIntensity: e.target.value }))
            }
          />
        </label>

        <h3>{ui.cisternHeading}</h3>

        <div className="pair">
          <label>
            {`${ui.tankCapacityLabel} (${volUnit})`}
            <input
              type="number"
              min={1}
              step="any"
              value={form.tankCapacity}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, tankCapacity: e.target.value }))
              }
            />
          </label>
          <label>
            {ui.initialTankLabel}
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={form.initialTankPercent}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, initialTankPercent: e.target.value }))
              }
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {`${ui.demandGardenLabel} (${volUnit})`}
            <input
              type="number"
              min={0}
              step="any"
              value={form.demand.garden}
              onChange={(e) => updateDemand('garden', e.target.value)}
            />
          </label>
          <label>
            {`${ui.demandToiletLabel} (${volUnit})`}
            <input
              type="number"
              min={0}
              step="any"
              value={form.demand.toilet}
              onChange={(e) => updateDemand('toilet', e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {`${ui.demandLaundryLabel} (${volUnit})`}
            <input
              type="number"
              min={0}
              step="any"
              value={form.demand.laundry}
              onChange={(e) => updateDemand('laundry', e.target.value)}
            />
          </label>
          <label>
            {`${ui.demandCarWashLabel} (${volUnit})`}
            <input
              type="number"
              min={0}
              step="any"
              value={form.demand.carWash}
              onChange={(e) => updateDemand('carWash', e.target.value)}
            />
          </label>
        </div>

        <div className="pair">
          <label>
            {`${ui.demandCustomLabel} (${volUnit})`}
            <input
              type="number"
              min={0}
              step="any"
              value={form.demand.custom}
              onChange={(e) => updateDemand('custom', e.target.value)}
            />
          </label>
          <div className="stack" style={{ justifyContent: 'flex-end' }}>
            <span className="meta">{ui.totalMonthlyDemandLabel}</span>
            <strong dir="ltr">
              {`${fmtInt(totalMonthlyDemandRaw)} ${volUnit}`}
            </strong>
          </div>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={reset}>
            <IconRefresh size={16} aria-hidden="true" />
            {ui.resetDefaults}
          </button>
        </div>
      </div>

      <div className="panel stack">
        <h2 className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
          <IconCalculator size={20} aria-hidden="true" />
          {ui.resultsHeading}
        </h2>

        {!result.ok ? (
          <p role="alert" className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start' }}>
            <IconAlertTriangle size={18} aria-hidden="true" />
            <span>{getErrorMessage(result.error, ui)}</span>
          </p>
        ) : (
          <div className="stack" aria-live="polite">
            <div className="pair">
              <div className="stack">
                <span>{ui.netHarvestLabel}</span>
                <span className="stat" dir="ltr">
                  {formatVolExact(lang, result.data.netAnnualHarvest.liters, result.data.units, ui)}
                </span>
                <span className="meta" dir="ltr">
                  {result.data.units === 'imperial'
                    ? `${fmtOne(result.data.netAnnualHarvest.cubicMeters)} ${ui.unitM3} · ${formatVolExact(lang, result.data.netAnnualHarvest.liters, 'metric', ui)}`
                    : `${fmtOne(result.data.netAnnualHarvest.cubicMeters)} ${ui.unitM3} · ${formatVolExact(lang, result.data.netAnnualHarvest.liters, 'imperial', ui)}`}
                </span>
              </div>

              <div className="stack">
                <span>{ui.selfSufficiencyLabel}</span>
                <span className="stat" dir="ltr">
                  {formatPercent(lang, result.data.selfSufficiency)}
                </span>
                <span className="meta" dir="ltr">
                  {`${ui.captureEffLabel}: ${formatPercent(lang, result.data.captureEfficiency)}`}
                </span>
              </div>
            </div>

            <div className="pair">
              <div className="stack">
                <span>{ui.optimalTankLabel}</span>
                <strong dir="ltr">
                  {formatVolExact(lang, result.data.optimalTank.liters, result.data.units, ui)}
                </strong>
                <span className="meta" dir="ltr">
                  {`${formatPercent(lang, result.data.optimalTankSelfSufficiency)}`}
                </span>
                <div className="actions">
                  <button type="button" className="btn" onClick={applyOptimalTank}>
                    {ui.applyOptimalTank}
                  </button>
                </div>
              </div>

              <div className="stack">
                <span>{ui.peakFlowLabel}</span>
                <strong dir="ltr">
                  {result.data.units === 'imperial'
                    ? `${fmtOne(result.data.peakStorm.flowGpm)} ${ui.unitGpm}`
                    : `${fmtOne(result.data.peakStorm.flowLPerMin)} ${ui.unitLpm}`}
                </strong>
                <span className="meta" dir="ltr">
                  {result.data.units === 'imperial'
                    ? `${fmtOne(result.data.peakStorm.flowLPerMin)} ${ui.unitLpm}`
                    : `${fmtOne(result.data.peakStorm.flowGpm)} ${ui.unitGpm}`}
                </span>
                <span className="meta">
                  {getDownpipeLabel(result.data.peakStorm.downpipeTier, ui)}
                </span>
              </div>
            </div>

            <div className="output stack">
              <code dir="ltr">{ui.formulaCaption}</code>
              <div className="row">
                <span>{ui.effectivePlanAreaLabel}</span>
                <strong dir="ltr">
                  {`${fmtOne(result.data.units === 'imperial' ? result.data.planAreaFt2 : result.data.planAreaM2)} ${areaUnit} · C = ${fmtTwo(result.data.runoffCoeff)}`}
                </strong>
              </div>
              <div className="row">
                <span>{ui.unitYieldLabel}</span>
                <strong dir="ltr">
                  {`${fmtTwo(result.data.unitStormYieldLPerMm)} ${ui.unitL}/${ui.unitMm} · ${fmtTwo(result.data.unitStormYieldGalPerIn)} ${ui.unitGal}/${ui.unitIn}`}
                </strong>
              </div>
            </div>

            <h3>{ui.flowDiagramHeading}</h3>
            <div style={{ width: '100%', overflowX: 'auto' }}>
              <FlowDiagram lang={lang} data={result.data} ui={ui} />
            </div>

            <h3>{ui.chartHeading}</h3>
            <MonthlyBalanceChart
              lang={lang}
              data={result.data}
              monthNames={monthNames}
              ui={ui}
            />

            <div className="pair">
              <div className="output stack">
                <strong>{ui.firstFlushBoxHeading}</strong>
                <div className="row">
                  <span>{ui.ffPerEventLabel}</span>
                  <strong dir="ltr">
                    {result.data.units === 'imperial'
                      ? `${fmtOne(result.data.firstFlush.perEventUsGal)} ${ui.unitGal}`
                      : `${fmtOne(result.data.firstFlush.perEventL)} ${ui.unitL}`}
                  </strong>
                </div>
                <span className="meta" dir="ltr">
                  {result.data.units === 'imperial'
                    ? `${ui.ffRecRangeLabel}: ${fmtOne(result.data.firstFlush.recommendedMinGal)}–${fmtOne(result.data.firstFlush.recommendedMaxGal)} ${ui.unitGal}`
                    : `${ui.ffRecRangeLabel}: ${fmtOne(result.data.firstFlush.recommendedMinL)}–${fmtOne(result.data.firstFlush.recommendedMaxL)} ${ui.unitL}`}
                </span>
              </div>

              <div className="output stack">
                <strong>{ui.peakBoxHeading}</strong>
                <div className="row">
                  <span>{ui.recommendedPipeLabel}</span>
                </div>
                <span className="meta">
                  {getDownpipeLabel(result.data.peakStorm.downpipeTier, ui)}
                </span>
              </div>
            </div>

            <h3>{ui.monthlyTableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colMonth}</th>
                    <th>{`${ui.colRain} (${depthUnit})`}</th>
                    <th>{ui.colGross}</th>
                    <th>{ui.colFF}</th>
                    <th>{ui.colNet}</th>
                    <th>{ui.colDemand}</th>
                    <th>{ui.colUsed}</th>
                    <th>{ui.colOverflow}</th>
                    <th>{ui.colDeficit}</th>
                    <th>{ui.colEndTank}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.months.map((m) => {
                    const fmtV = (l: number) =>
                      result.data.units === 'imperial'
                        ? fmtInt(l / LITERS_PER_US_GAL)
                        : fmtInt(l);
                    return (
                      <tr key={m.monthIndex}>
                        <td>{monthNames[m.monthIndex]}</td>
                        <td dir="ltr">
                          {result.data.units === 'imperial'
                            ? fmtTwo(m.rainfallIn)
                            : fmtOne(m.rainfallMm)}
                        </td>
                        <td dir="ltr">{fmtV(m.grossHarvestL)}</td>
                        <td dir="ltr">{fmtV(m.firstFlushLossL)}</td>
                        <td dir="ltr">{fmtV(m.netHarvestL)}</td>
                        <td dir="ltr">{fmtV(m.demandL)}</td>
                        <td dir="ltr">{fmtV(m.usedL)}</td>
                        <td dir="ltr">{fmtV(m.overflowL)}</td>
                        <td dir="ltr">{fmtV(m.deficitL)}</td>
                        <td dir="ltr">{fmtV(m.endTankL)}</td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td>
                      <strong>{ui.rowTotal}</strong>
                    </td>
                    <td dir="ltr">
                      <strong>
                        {result.data.units === 'imperial'
                          ? fmtTwo(result.data.annualRainfallIn)
                          : fmtOne(result.data.annualRainfallMm)}
                      </strong>
                    </td>
                    <td dir="ltr">
                      <strong>
                        {result.data.units === 'imperial'
                          ? fmtInt(result.data.grossAnnual.usGal)
                          : fmtInt(result.data.grossAnnual.liters)}
                      </strong>
                    </td>
                    <td dir="ltr">
                      <strong>
                        {result.data.units === 'imperial'
                          ? fmtInt(result.data.firstFlushAnnualLoss.usGal)
                          : fmtInt(result.data.firstFlushAnnualLoss.liters)}
                      </strong>
                    </td>
                    <td dir="ltr">
                      <strong>
                        {result.data.units === 'imperial'
                          ? fmtInt(result.data.netAnnualHarvest.usGal)
                          : fmtInt(result.data.netAnnualHarvest.liters)}
                      </strong>
                    </td>
                    <td dir="ltr">
                      <strong>
                        {result.data.units === 'imperial'
                          ? fmtInt(result.data.annualDemand.usGal)
                          : fmtInt(result.data.annualDemand.liters)}
                      </strong>
                    </td>
                    <td dir="ltr">
                      <strong>
                        {result.data.units === 'imperial'
                          ? fmtInt(result.data.annualUsed.usGal)
                          : fmtInt(result.data.annualUsed.liters)}
                      </strong>
                    </td>
                    <td dir="ltr">
                      <strong>
                        {result.data.units === 'imperial'
                          ? fmtInt(result.data.annualOverflow.usGal)
                          : fmtInt(result.data.annualOverflow.liters)}
                      </strong>
                    </td>
                    <td dir="ltr">
                      <strong>
                        {result.data.units === 'imperial'
                          ? fmtInt(result.data.annualDeficit.usGal)
                          : fmtInt(result.data.annualDeficit.liters)}
                      </strong>
                    </td>
                    <td dir="ltr">
                      <strong>
                        {result.data.units === 'imperial'
                          ? fmtInt(result.data.months[11].endTankL / LITERS_PER_US_GAL)
                          : fmtInt(result.data.months[11].endTankL)}
                      </strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3>{ui.tankCurveHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colTankSize}</th>
                    <th>{ui.colSufficiency}</th>
                    <th>{ui.colOverflow}</th>
                    <th>{ui.colDeficit}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.tankCurve.map((opt) => {
                    const isOptimal =
                      Math.abs(opt.capacityL - result.data.optimalTank.liters) < 0.5;
                    return (
                      <tr key={opt.capacityL}>
                        <td dir="ltr">
                          {formatVolExact(lang, opt.capacityL, result.data.units, ui)}
                          {isOptimal && (
                            <span className="meta">{` · ${ui.optimalBadge}`}</span>
                          )}
                        </td>
                        <td dir="ltr">{formatPercent(lang, opt.selfSufficiency)}</td>
                        <td dir="ltr">
                          {formatVolExact(lang, opt.annualOverflowL, result.data.units, ui)}
                        </td>
                        <td dir="ltr">
                          {formatVolExact(lang, opt.annualDeficitL, result.data.units, ui)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="actions">
              <Copy common={common} text={summaryText}>
                {ui.copySummaryLabel}
              </Copy>
              <Download
                common={common}
                text={csvText}
                name="rainwater-catchment-schedule.csv"
                type="text/csv"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
