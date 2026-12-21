import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconCalculator,
  IconRefresh,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  autoScaleMass,
  autoScaleMolarity,
  autoScaleVolume,
  buildSerialDilutionCsv,
  calculateDilution,
  calculateMolarity,
  calculateSerialDilution,
  calculateStockAcid,
  convertConcentrations,
  DEFAULT_CONVERT_INPUT,
  DEFAULT_DILUTION_INPUT,
  DEFAULT_MOLARITY_INPUT,
  DEFAULT_SERIAL_INPUT,
  DEFAULT_STOCK_INPUT,
  formatChemValue,
  LAB_REAGENTS,
  MASS_UNITS,
  MAX_SERIAL_TUBES,
  MIN_SERIAL_TUBES,
  MOLARITY_UNITS,
  UNIT_SYMBOL_MASS,
  UNIT_SYMBOL_MOLARITY,
  UNIT_SYMBOL_VOLUME,
  VOLUME_UNITS,
  type CalcMode,
  type ConcentrationInputKind,
  type DilutionSolveFor,
  type MassUnit,
  type MolaritySolveFor,
  type MolarityUnit,
  type Reagent,
  type ReagentCategory,
  type SerialTubeStep,
  type VolumeUnit,
} from './chemistry';

type Lang = AppProps['lang'];

function tpl(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function parseField(raw: string): number {
  const trimmed = raw.trim().replaceAll(',', '.');
  if (trimmed === '') return Number.NaN;
  return Number(trimmed);
}

function fmtChem(lang: Lang, value: number, sigFigs = 4): string {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e5 || abs < 1e-3) {
    return formatChemValue(value, sigFigs);
  }
  const decimals = Math.max(0, Math.min(6, sigFigs - 1 - Math.floor(Math.log10(abs))));
  return formatNumber(lang, value, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

function fmtScaledVol(lang: Lang, volL: number): string {
  const scaled = autoScaleVolume(volL);
  return `${fmtChem(lang, scaled.value, 4)} ${UNIT_SYMBOL_VOLUME[scaled.unit]}`;
}

function fmtScaledMass(lang: Lang, massG: number): string {
  const scaled = autoScaleMass(massG);
  return `${fmtChem(lang, scaled.value, 4)} ${UNIT_SYMBOL_MASS[scaled.unit]}`;
}

function fmtScaledMol(lang: Lang, molarM: number): string {
  const scaled = autoScaleMolarity(molarM);
  return `${fmtChem(lang, scaled.value, 4)} ${UNIT_SYMBOL_MOLARITY[scaled.unit]}`;
}

function fmtMoles(lang: Lang, moles: number, ui: AppProps['ui']): string {
  const abs = Math.abs(moles);
  if (abs >= 1) return `${fmtChem(lang, moles, 4)} ${ui.unitMol}`;
  if (abs >= 1e-3) return `${fmtChem(lang, moles * 1e3, 4)} ${ui.unitMmol}`;
  if (abs >= 1e-6) return `${fmtChem(lang, moles * 1e6, 4)} ${ui.unitUmol}`;
  return `${fmtChem(lang, moles * 1e9, 4)} ${ui.unitNmol}`;
}

function BeakerSvg({
  ariaLabel,
  stockFraction,
  diluentFraction,
  stockLabel,
  diluentLabel,
  stockText,
  diluentText,
  mode,
}: {
  ariaLabel: string;
  stockFraction: number;
  diluentFraction: number;
  stockLabel: string;
  diluentLabel: string;
  stockText: string;
  diluentText: string;
  mode: 'molarity' | 'dilution';
}) {
  const innerTop = 34;
  const innerHeight = 148;
  const innerBottom = innerTop + innerHeight;
  const beakerLeft = 44;
  const beakerWidth = 104;

  const clampedStock = Math.max(0, Math.min(1, stockFraction));
  const clampedDiluent = Math.max(0, Math.min(1 - clampedStock, diluentFraction));
  const fillFraction = mode === 'molarity' ? 0.8 : clampedStock + clampedDiluent;
  const totalPx = innerHeight * fillFraction;
  const stockPx =
    mode === 'dilution' && clampedStock > 0 ? Math.max(10, Math.min(totalPx, innerHeight * clampedStock)) : 0;
  const diluentPx = mode === 'dilution' ? Math.max(0, totalPx - stockPx) : totalPx;

  const stockY = innerBottom - stockPx;
  const diluentY = stockY - diluentPx;

  const ticks = [0.25, 0.5, 0.75, 1];

  return (
    <svg
      viewBox="0 0 320 206"
      role="img"
      aria-label={ariaLabel}
      style={{ width: '100%', maxWidth: '340px', height: 'auto', display: 'block' }}
    >
      <defs>
        <linearGradient id="stockGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#0369a1" stopOpacity="0.96" />
        </linearGradient>
        <linearGradient id="diluentGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.28" />
        </linearGradient>
        <clipPath id="beakerClip">
          <rect x={beakerLeft + 2} y={innerTop} width={beakerWidth - 4} height={innerHeight - 2} rx="8" />
        </clipPath>
      </defs>

      {/* Beaker liquid layers */}
      <g clipPath="url(#beakerClip)">
        <rect
          x={beakerLeft + 2}
          y={diluentY}
          width={beakerWidth - 4}
          height={diluentPx}
          fill="url(#diluentGrad)"
        />
        {mode === 'dilution' && stockPx > 0 && (
          <rect
            x={beakerLeft + 2}
            y={stockY}
            width={beakerWidth - 4}
            height={stockPx}
            fill="url(#stockGrad)"
          />
        )}
        {mode === 'molarity' && (
          <g fill="#0284c7" fillOpacity="0.68">
            <circle cx={68} cy={innerBottom - 10} r={3} />
            <circle cx={82} cy={innerBottom - 14} r={2.5} />
            <circle cx={96} cy={innerBottom - 9} r={3.2} />
            <circle cx={112} cy={innerBottom - 15} r={2.4} />
            <circle cx={125} cy={innerBottom - 10} r={2.8} />
            <circle cx={90} cy={innerBottom - 22} r={1.8} />
            <circle cx={106} cy={innerBottom - 24} r={1.6} />
          </g>
        )}
        {/* Meniscus highlight line */}
        <line
          x1={beakerLeft + 3}
          y1={diluentY}
          x2={beakerLeft + beakerWidth - 3}
          y2={diluentY}
          stroke="#0284c7"
          strokeWidth="1.5"
          strokeOpacity="0.65"
        />
      </g>

      {/* Graduation ticks */}
      {ticks.map((t) => {
        const y = innerBottom - innerHeight * t;
        return (
          <line
            key={t}
            x1={beakerLeft + 6}
            y1={y}
            x2={beakerLeft + (t === 0.5 || t === 1 ? 26 : 18)}
            y2={y}
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.4"
          />
        );
      })}

      {/* Beaker outline + pouring lip */}
      <path
        d={`M ${beakerLeft - 6} 26 L ${beakerLeft} ${innerTop} L ${beakerLeft} ${innerBottom - 10} Q ${beakerLeft} ${innerBottom} ${beakerLeft + 10} ${innerBottom} L ${beakerLeft + beakerWidth - 10} ${innerBottom} Q ${beakerLeft + beakerWidth} ${innerBottom} ${beakerLeft + beakerWidth} ${innerBottom - 10} L ${beakerLeft + beakerWidth} ${innerTop} L ${beakerLeft + beakerWidth + 6} 26`}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.7"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Callout annotations */}
      {mode === 'dilution' ? (
        <>
          <line
            x1={beakerLeft + beakerWidth + 4}
            y1={diluentY + diluentPx / 2}
            x2={166}
            y2={Math.max(46, Math.min(118, diluentY + diluentPx / 2))}
            stroke="#0284c7"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <rect x={168} y={42} width={144} height={46} rx={8} fill="currentColor" fillOpacity="0.06" />
          <text x={178} y={61} fontSize="11.5" fontWeight="600" fill="currentColor" fillOpacity="0.82">
            {diluentLabel}
          </text>
          <text x={178} y={79} fontSize="13" fontWeight="700" fill="#0284c7">
            {diluentText}
          </text>

          <line
            x1={beakerLeft + beakerWidth + 4}
            y1={Math.min(innerBottom - 8, stockY + stockPx / 2)}
            x2={166}
            y2={138}
            stroke="#0369a1"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <rect x={168} y={114} width={144} height={48} rx={8} fill="#0ea5e9" fillOpacity="0.14" />
          <text x={178} y={133} fontSize="11.5" fontWeight="600" fill="currentColor" fillOpacity="0.86">
            {stockLabel}
          </text>
          <text x={178} y={152} fontSize="13" fontWeight="700" fill="#0369a1">
            {stockText}
          </text>
        </>
      ) : (
        <>
          <rect x={168} y={74} width={144} height={58} rx={8} fill="#0ea5e9" fillOpacity="0.1" />
          <text x={178} y={96} fontSize="11.5" fontWeight="600" fill="currentColor" fillOpacity="0.8">
            {stockLabel}
          </text>
          <text x={178} y={118} fontSize="14" fontWeight="700" fill="#0284c7">
            {stockText}
          </text>
        </>
      )}
    </svg>
  );
}

function SerialRackSvg({
  ariaLabel,
  steps,
  tubeLabelPrefix,
}: {
  ariaLabel: string;
  steps: readonly SerialTubeStep[];
  tubeLabelPrefix: string;
}) {
  const count = steps.length;
  const colWidth = count <= 6 ? 56 : count <= 9 ? 44 : 36;
  const padX = 20;
  const width = Math.max(260, padX * 2 + count * colWidth);
  const tubeW = Math.min(26, colWidth * 0.54);
  const tubeTop = 36;
  const tubeH = 104;

  return (
    <svg
      viewBox={`0 0 ${width} 178`}
      role="img"
      aria-label={ariaLabel}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Rack base bar */}
      <rect x={10} y={tubeTop + tubeH - 8} width={width - 20} height={10} rx={4} fill="currentColor" fillOpacity="0.18" />
      <rect x={10} y={tubeTop + 36} width={width - 20} height={5} rx={2.5} fill="currentColor" fillOpacity="0.12" />

      {steps.map((step, idx) => {
        const cx = padX + idx * colWidth + colWidth / 2;
        const x = cx - tubeW / 2;
        // Logarithmic visual fade from 0.92 down to 0.08 across tubes.
        const t = count > 1 ? idx / (count - 1) : 0;
        const opacity = 0.92 * Math.pow(0.09, t);
        const liquidH = tubeH * 0.68;
        const liquidY = tubeTop + tubeH - liquidH;

        return (
          <g key={step.tube}>
            {/* Curved transfer arrow to next tube */}
            {idx < count - 1 && (
              <path
                d={`M ${cx + 2} ${tubeTop - 2} Q ${cx + colWidth / 2} ${tubeTop - 20} ${cx + colWidth - 2} ${tubeTop - 2}`}
                fill="none"
                stroke="#0284c7"
                strokeWidth="1.4"
                strokeOpacity="0.7"
              />
            )}
            {/* Liquid inside rounded test tube */}
            <path
              d={`M ${x + 1.5} ${liquidY} L ${x + 1.5} ${tubeTop + tubeH - tubeW / 2} A ${tubeW / 2 - 1.5} ${tubeW / 2 - 1.5} 0 0 0 ${x + tubeW - 1.5} ${tubeTop + tubeH - tubeW / 2} L ${x + tubeW - 1.5} ${liquidY} Z`}
              fill="#0284c7"
              fillOpacity={opacity}
            />
            {/* Tube glass outline */}
            <path
              d={`M ${x - 2} ${tubeTop} L ${x + tubeW + 2} ${tubeTop} M ${x} ${tubeTop} L ${x} ${tubeTop + tubeH - tubeW / 2} A ${tubeW / 2} ${tubeW / 2} 0 0 0 ${x + tubeW} ${tubeTop + tubeH - tubeW / 2} L ${x + tubeW} ${tubeTop}`}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.58"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Tube label */}
            <text
              x={cx}
              y={tubeTop + tubeH + 22}
              textAnchor="middle"
              fontSize={count > 9 ? '10' : '11'}
              fontWeight="600"
              fill="currentColor"
              fillOpacity="0.82"
            >
              {`${tubeLabelPrefix}${step.tube}`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<CalcMode>('dilution');

  // Reagent quick picker
  const [reagentQuery, setReagentQuery] = useState('');
  const [reagentCat, setReagentCat] = useState<'all' | ReagentCategory>('all');
  const [activeReagentId, setActiveReagentId] = useState<string>('nacl');

  // Mode 1: Molarity from Mass
  const [mSolveFor, setMSolveFor] = useState<MolaritySolveFor>(DEFAULT_MOLARITY_INPUT.solveFor);
  const [mMass, setMMass] = useState(String(DEFAULT_MOLARITY_INPUT.mass));
  const [mMassUnit, setMMassUnit] = useState<MassUnit>(DEFAULT_MOLARITY_INPUT.massUnit);
  const [mConc, setMConc] = useState(String(DEFAULT_MOLARITY_INPUT.molarity));
  const [mConcUnit, setMConcUnit] = useState<MolarityUnit>(DEFAULT_MOLARITY_INPUT.molarityUnit);
  const [mVol, setMVol] = useState(String(DEFAULT_MOLARITY_INPUT.volume));
  const [mVolUnit, setMVolUnit] = useState<VolumeUnit>(DEFAULT_MOLARITY_INPUT.volumeUnit);
  const [mMw, setMMw] = useState(String(DEFAULT_MOLARITY_INPUT.mw));

  // Mode 2: Dilution (C1V1 = C2V2)
  const [dSolveFor, setDSolveFor] = useState<DilutionSolveFor>(DEFAULT_DILUTION_INPUT.solveFor);
  const [dC1, setDC1] = useState(String(DEFAULT_DILUTION_INPUT.c1));
  const [dC1Unit, setDC1Unit] = useState<MolarityUnit>(DEFAULT_DILUTION_INPUT.c1Unit);
  const [dV1, setDV1] = useState(String(DEFAULT_DILUTION_INPUT.v1));
  const [dV1Unit, setDV1Unit] = useState<VolumeUnit>(DEFAULT_DILUTION_INPUT.v1Unit);
  const [dC2, setDC2] = useState(String(DEFAULT_DILUTION_INPUT.c2));
  const [dC2Unit, setDC2Unit] = useState<MolarityUnit>(DEFAULT_DILUTION_INPUT.c2Unit);
  const [dV2, setDV2] = useState(String(DEFAULT_DILUTION_INPUT.v2));
  const [dV2Unit, setDV2Unit] = useState<VolumeUnit>(DEFAULT_DILUTION_INPUT.v2Unit);
  const [dIsAcid, setDIsAcid] = useState(Boolean(DEFAULT_DILUTION_INPUT.isAcid));

  // Mode 3: Serial Dilution
  const [sStockConc, setSStockConc] = useState(String(DEFAULT_SERIAL_INPUT.stockConc));
  const [sStockUnit, setSStockUnit] = useState<MolarityUnit>(DEFAULT_SERIAL_INPUT.stockUnit);
  const [sFactor, setSFactor] = useState(String(DEFAULT_SERIAL_INPUT.dilutionFactor));
  const [sTubeVol, setSTubeVol] = useState(String(DEFAULT_SERIAL_INPUT.tubeVolume));
  const [sTubeVolUnit, setSTubeVolUnit] = useState<VolumeUnit>(DEFAULT_SERIAL_INPUT.tubeVolumeUnit);
  const [sNumTubes, setSNumTubes] = useState(String(DEFAULT_SERIAL_INPUT.numTubes));

  // Mode 4: Concentrated Stock & % Converter
  const [stDensity, setStDensity] = useState(String(DEFAULT_STOCK_INPUT.densityGml));
  const [stPurity, setStPurity] = useState(String(DEFAULT_STOCK_INPUT.purityPct));
  const [stMw, setStMw] = useState(String(DEFAULT_STOCK_INPUT.mw));
  const [stTargetConc, setStTargetConc] = useState(String(DEFAULT_STOCK_INPUT.targetMolarity ?? 1));
  const [stTargetConcUnit, setStTargetConcUnit] = useState<MolarityUnit>(
    DEFAULT_STOCK_INPUT.targetMolarityUnit ?? 'M',
  );
  const [stTargetVol, setStTargetVol] = useState(String(DEFAULT_STOCK_INPUT.targetVolume ?? 1));
  const [stTargetVolUnit, setStTargetVolUnit] = useState<VolumeUnit>(
    DEFAULT_STOCK_INPUT.targetVolumeUnit ?? 'L',
  );

  const [cvKind, setCvKind] = useState<ConcentrationInputKind>(DEFAULT_CONVERT_INPUT.kind);
  const [cvValue, setCvValue] = useState(String(DEFAULT_CONVERT_INPUT.value));
  const [cvMolUnit, setCvMolUnit] = useState<MolarityUnit>(DEFAULT_CONVERT_INPUT.molarityUnit ?? 'M');
  const [cvMw, setCvMw] = useState(String(DEFAULT_CONVERT_INPUT.mw));
  const [cvDensity, setCvDensity] = useState(String(DEFAULT_CONVERT_INPUT.densityGml ?? 1));

  const categoryLabels: Record<'all' | ReagentCategory, string> = {
    all: ui.reagentFilterAll,
    salt: ui.reagentCatSalt,
    buffer: ui.reagentCatBuffer,
    acid: ui.reagentCatAcid,
    base: ui.reagentCatBase,
    sugar: ui.reagentCatSugar,
    solvent: ui.reagentCatSolvent,
    detergent: ui.reagentCatDetergent,
    other: ui.reagentCatOther,
  };

  const filteredReagents = useMemo(() => {
    const q = reagentQuery.trim().toLowerCase();
    return LAB_REAGENTS.filter((r) => {
      if (reagentCat !== 'all' && r.category !== reagentCat) return false;
      if (!q) return true;
      return (
        r.formula.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    });
  }, [reagentCat, reagentQuery]);

  const applyReagent = (r: Reagent) => {
    setActiveReagentId(r.id);
    setMMw(String(r.mw));
    setStMw(String(r.mw));
    setCvMw(String(r.mw));
    if (r.densityGml !== undefined) {
      setStDensity(String(r.densityGml));
      setCvDensity(String(r.densityGml));
    }
    if (r.purityPct !== undefined) {
      setStPurity(String(r.purityPct));
    }
    if (r.isConcentratedAcid && r.densityGml !== undefined && r.purityPct !== undefined) {
      setDIsAcid(true);
      const stockM = (r.densityGml * 10 * r.purityPct) / r.mw;
      setDC1(String(Number(stockM.toFixed(2))));
      setDC1Unit('M');
    } else if (r.isConcentratedAcid) {
      setDIsAcid(true);
    } else {
      setDIsAcid(false);
    }
  };

  const resetCurrentMode = () => {
    if (mode === 'molarity') {
      setMSolveFor(DEFAULT_MOLARITY_INPUT.solveFor);
      setMMass(String(DEFAULT_MOLARITY_INPUT.mass));
      setMMassUnit(DEFAULT_MOLARITY_INPUT.massUnit);
      setMConc(String(DEFAULT_MOLARITY_INPUT.molarity));
      setMConcUnit(DEFAULT_MOLARITY_INPUT.molarityUnit);
      setMVol(String(DEFAULT_MOLARITY_INPUT.volume));
      setMVolUnit(DEFAULT_MOLARITY_INPUT.volumeUnit);
      setMMw(String(DEFAULT_MOLARITY_INPUT.mw));
    } else if (mode === 'dilution') {
      setDSolveFor(DEFAULT_DILUTION_INPUT.solveFor);
      setDC1(String(DEFAULT_DILUTION_INPUT.c1));
      setDC1Unit(DEFAULT_DILUTION_INPUT.c1Unit);
      setDV1(String(DEFAULT_DILUTION_INPUT.v1));
      setDV1Unit(DEFAULT_DILUTION_INPUT.v1Unit);
      setDC2(String(DEFAULT_DILUTION_INPUT.c2));
      setDC2Unit(DEFAULT_DILUTION_INPUT.c2Unit);
      setDV2(String(DEFAULT_DILUTION_INPUT.v2));
      setDV2Unit(DEFAULT_DILUTION_INPUT.v2Unit);
      setDIsAcid(Boolean(DEFAULT_DILUTION_INPUT.isAcid));
    } else if (mode === 'serial') {
      setSStockConc(String(DEFAULT_SERIAL_INPUT.stockConc));
      setSStockUnit(DEFAULT_SERIAL_INPUT.stockUnit);
      setSFactor(String(DEFAULT_SERIAL_INPUT.dilutionFactor));
      setSTubeVol(String(DEFAULT_SERIAL_INPUT.tubeVolume));
      setSTubeVolUnit(DEFAULT_SERIAL_INPUT.tubeVolumeUnit);
      setSNumTubes(String(DEFAULT_SERIAL_INPUT.numTubes));
    } else {
      setStDensity(String(DEFAULT_STOCK_INPUT.densityGml));
      setStPurity(String(DEFAULT_STOCK_INPUT.purityPct));
      setStMw(String(DEFAULT_STOCK_INPUT.mw));
      setStTargetConc(String(DEFAULT_STOCK_INPUT.targetMolarity ?? 1));
      setStTargetConcUnit(DEFAULT_STOCK_INPUT.targetMolarityUnit ?? 'M');
      setStTargetVol(String(DEFAULT_STOCK_INPUT.targetVolume ?? 1));
      setStTargetVolUnit(DEFAULT_STOCK_INPUT.targetVolumeUnit ?? 'L');
      setCvKind(DEFAULT_CONVERT_INPUT.kind);
      setCvValue(String(DEFAULT_CONVERT_INPUT.value));
      setCvMolUnit(DEFAULT_CONVERT_INPUT.molarityUnit ?? 'M');
      setCvMw(String(DEFAULT_CONVERT_INPUT.mw));
      setCvDensity(String(DEFAULT_CONVERT_INPUT.densityGml ?? 1));
    }
  };

  // Calculations
  const molarityResult = useMemo(
    () =>
      calculateMolarity({
        solveFor: mSolveFor,
        mass: parseField(mMass),
        massUnit: mMassUnit,
        molarity: parseField(mConc),
        molarityUnit: mConcUnit,
        volume: parseField(mVol),
        volumeUnit: mVolUnit,
        mw: parseField(mMw),
      }),
    [mSolveFor, mMass, mMassUnit, mConc, mConcUnit, mVol, mVolUnit, mMw],
  );

  const dilutionResult = useMemo(
    () =>
      calculateDilution({
        solveFor: dSolveFor,
        c1: parseField(dC1),
        c1Unit: dC1Unit,
        v1: parseField(dV1),
        v1Unit: dV1Unit,
        c2: parseField(dC2),
        c2Unit: dC2Unit,
        v2: parseField(dV2),
        v2Unit: dV2Unit,
        isAcid: dIsAcid,
      }),
    [dSolveFor, dC1, dC1Unit, dV1, dV1Unit, dC2, dC2Unit, dV2, dV2Unit, dIsAcid],
  );

  const serialFactorNum = parseField(sFactor);
  const serialResult = useMemo(
    () =>
      calculateSerialDilution({
        stockConc: parseField(sStockConc),
        stockUnit: sStockUnit,
        dilutionFactor: serialFactorNum,
        tubeVolume: parseField(sTubeVol),
        tubeVolumeUnit: sTubeVolUnit,
        numTubes: parseField(sNumTubes),
      }),
    [sStockConc, sStockUnit, serialFactorNum, sTubeVol, sTubeVolUnit, sNumTubes],
  );

  const stockResult = useMemo(
    () =>
      calculateStockAcid({
        densityGml: parseField(stDensity),
        purityPct: parseField(stPurity),
        mw: parseField(stMw),
        targetMolarity: parseField(stTargetConc),
        targetMolarityUnit: stTargetConcUnit,
        targetVolume: parseField(stTargetVol),
        targetVolumeUnit: stTargetVolUnit,
      }),
    [stDensity, stPurity, stMw, stTargetConc, stTargetConcUnit, stTargetVol, stTargetVolUnit],
  );

  const convertResult = useMemo(
    () =>
      convertConcentrations({
        kind: cvKind,
        value: parseField(cvValue),
        molarityUnit: cvMolUnit,
        mw: parseField(cvMw),
        densityGml: parseField(cvDensity),
      }),
    [cvKind, cvValue, cvMolUnit, cvMw, cvDensity],
  );

  // Protocol text & CSV generation
  const protocolText = useMemo(() => {
    if (mode === 'molarity' && molarityResult.ok) {
      const massStr = fmtScaledMass(lang, molarityResult.massG);
      const initStr = fmtScaledVol(lang, molarityResult.initialDissolveVolL);
      const finalStr = fmtScaledVol(lang, molarityResult.volumeL);
      const mwStr = fmtChem(lang, molarityResult.mw, 5);
      return [
        ui.protocolTitleMolarity,
        `${ui.molarityLabel}: ${fmtScaledMol(lang, molarityResult.molarityM)}`,
        `${ui.massLabel}: ${massStr}`,
        `${ui.volumeLabel}: ${finalStr}`,
        `${ui.mwLabel}: ${mwStr} ${ui.unitGPerMol}`,
        `${ui.molesLabel}: ${fmtMoles(lang, molarityResult.moles, ui)}`,
        `${ui.pctWVLabel}: ${fmtChem(lang, molarityResult.pctWV, 4)}${ui.unitPct}`,
        `${ui.ppmLabel}: ${fmtChem(lang, molarityResult.ppm, 5)}`,
        '',
        `1. ${tpl(ui.molarityStep1, { mass: massStr, mw: mwStr })}`,
        `2. ${tpl(ui.molarityStep2, { initialVol: initStr })}`,
        `3. ${tpl(ui.molarityStep3, { finalVol: finalStr })}`,
      ].join('\n');
    }
    if (mode === 'dilution' && dilutionResult.ok) {
      const c1Str = fmtScaledMol(lang, dilutionResult.c1M);
      const c2Str = fmtScaledMol(lang, dilutionResult.c2M);
      const v1Str = fmtScaledVol(lang, dilutionResult.v1L);
      const v2Str = fmtScaledVol(lang, dilutionResult.v2L);
      const dilStr = fmtScaledVol(lang, dilutionResult.diluentL);
      const preWaterStr = fmtScaledVol(lang, dilutionResult.diluentL * 0.85);
      const foldStr = fmtChem(lang, dilutionResult.dilutionFactor, 4);
      const lines = [
        ui.protocolTitleDilution,
        `${ui.c1Label}: ${c1Str}`,
        `${ui.c2Label}: ${c2Str}`,
        `${ui.v2Label}: ${v2Str}`,
        `${ui.pipetteStockLabel}: ${v1Str}`,
        `${ui.addDiluentLabel}: ${dilStr}`,
        `${ui.dilutionFactorResultLabel}: ${foldStr}${ui.unitFold}`,
        '',
        `1. ${tpl(ui.dilutionStep1, { preWater: preWaterStr })}`,
        `2. ${tpl(ui.dilutionStep2, { stockVol: v1Str, c1: c1Str })}`,
        `3. ${tpl(ui.dilutionStep3, { finalVol: v2Str, diluentVol: dilStr, c2: c2Str, fold: foldStr })}`,
      ];
      if (dilutionResult.acidWarning) {
        lines.push('', `${ui.acidWarningTitle} ${ui.acidWarningBody}`);
      }
      return lines.join('\n');
    }
    if (mode === 'serial' && serialResult.ok) {
      const lines = [
        ui.protocolTitleSerial,
        `${ui.stockConcLabel}: ${fmtScaledMol(lang, serialResult.stockConcM)}`,
        `${ui.dilutionFactorLabel}: ${fmtChem(lang, serialResult.dilutionFactor, 4)}${ui.unitFold}`,
        `${ui.serialSummaryStock}: ${fmtScaledVol(lang, serialResult.totalStockNeededL)}`,
        `${ui.serialSummaryDiluent}: ${fmtScaledVol(lang, serialResult.totalDiluentNeededL)}`,
        '',
        ...serialResult.steps.map((s) => {
          const src = s.sourceTube === null ? ui.sourceStock : `${ui.sourceTubePrefix} ${s.sourceTube}`;
          return `${ui.colTube} ${s.tube}: ${fmtScaledVol(lang, s.transferVolL)} (${src}) + ${fmtScaledVol(lang, s.diluentVolL)} → ${fmtScaledMol(lang, s.concentrationM)} (1:${fmtChem(lang, s.cumulativeFold, 4)})`;
        }),
      ];
      return lines.join('\n');
    }
    if (mode === 'stock' && stockResult.ok) {
      const lines = [
        ui.protocolTitleStock,
        `${ui.stockDensityLabel}: ${stDensity} ${ui.unitGPerMl}`,
        `${ui.stockPurityLabel}: ${stPurity}${ui.unitPct}`,
        `${ui.mwLabel}: ${stMw} ${ui.unitGPerMol}`,
        `${ui.molarityLabel}: ${fmtChem(lang, stockResult.molarityM, 4)} ${UNIT_SYMBOL_MOLARITY.M}`,
        `${ui.massConcLabel}: ${fmtChem(lang, stockResult.gPerL, 5)} ${ui.unitGPerL}`,
        `${ui.pctWVLabel}: ${fmtChem(lang, stockResult.pctWV, 4)}${ui.unitPct}`,
        `${ui.stockPer1L1MLabel}: ${fmtChem(lang, stockResult.mlPer1LOf1M, 4)} ${ui.unitMl}`,
      ];
      return lines.join('\n');
    }
    return '';
  }, [mode, molarityResult, dilutionResult, serialResult, stockResult, lang, ui, stDensity, stPurity, stMw]);

  const serialCsvText = useMemo(() => {
    if (!serialResult.ok) return '';
    const headers = [
      ui.colTube,
      ui.colSource,
      ui.colTransfer,
      ui.colDiluent,
      ui.colPrepVol,
      ui.colFinalConc,
      ui.colFold,
    ];
    const rows = serialResult.steps.map((s) => [
      String(s.tube),
      s.sourceTube === null ? ui.sourceStock : `${ui.sourceTubePrefix} ${s.sourceTube}`,
      fmtScaledVol(lang, s.transferVolL),
      fmtScaledVol(lang, s.diluentVolL),
      fmtScaledVol(lang, s.prepVolL),
      fmtScaledMol(lang, s.concentrationM),
      `1:${fmtChem(lang, s.cumulativeFold, 4)}`,
    ]);
    return buildSerialDilutionCsv(headers, rows);
  }, [serialResult, lang, ui]);

  const modeFormula =
    mode === 'molarity'
      ? ui.formulaCaptionMolarity
      : mode === 'dilution'
        ? ui.formulaCaptionDilution
        : mode === 'serial'
          ? ui.formulaCaptionSerial
          : ui.formulaCaptionStock;

  return (
    <div className="stack">
      {/* Mode selector bar */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="actions" role="group" aria-label={ui.modeGroupLabel}>
            <button
              type="button"
              className="btn"
              aria-pressed={mode === 'molarity'}
              onClick={() => setMode('molarity')}
            >
              <IconCalculator size={16} aria-hidden />
              {ui.modeMolarity}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={mode === 'dilution'}
              onClick={() => setMode('dilution')}
            >
              <IconCalculator size={16} aria-hidden />
              {ui.modeDilution}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={mode === 'serial'}
              onClick={() => setMode('serial')}
            >
              <IconTable size={16} aria-hidden />
              {ui.modeSerial}
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={mode === 'stock'}
              onClick={() => setMode('stock')}
            >
              <IconCalculator size={16} aria-hidden />
              {ui.modeStock}
            </button>
          </div>
          <code className="output" dir="ltr">
            {modeFormula}
          </code>
        </div>
      </div>

      {/* Main split workspace */}
      <div className="split">
        {/* Left: Inputs */}
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>

          {mode === 'molarity' && (
            <div className="stack">
              <div className="stack">
                <span>{ui.solveForLabel}</span>
                <div className="actions" role="group" aria-label={ui.solveForLabel}>
                  {(
                    [
                      ['mass', ui.solveMass],
                      ['molarity', ui.solveMolarity],
                      ['volume', ui.solveVolume],
                      ['mw', ui.solveMw],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className="btn"
                      aria-pressed={mSolveFor === key}
                      onClick={() => setMSolveFor(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pair">
                <label>
                  {ui.massLabel}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={mSolveFor === 'mass'}
                    value={
                      mSolveFor === 'mass' && molarityResult.ok
                        ? String(Number(molarityResult.massInUnit.toPrecision(6)))
                        : mMass
                    }
                    onChange={(e) => setMMass(e.target.value)}
                  />
                </label>
                <label>
                  {ui.solveMass}
                  <select value={mMassUnit} onChange={(e) => setMMassUnit(e.target.value as MassUnit)}>
                    {MASS_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_MASS[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.molarityLabel}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={mSolveFor === 'molarity'}
                    value={
                      mSolveFor === 'molarity' && molarityResult.ok
                        ? String(Number(molarityResult.molarityInUnit.toPrecision(6)))
                        : mConc
                    }
                    onChange={(e) => setMConc(e.target.value)}
                  />
                </label>
                <label>
                  {ui.solveMolarity}
                  <select value={mConcUnit} onChange={(e) => setMConcUnit(e.target.value as MolarityUnit)}>
                    {MOLARITY_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_MOLARITY[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.volumeLabel}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={mSolveFor === 'volume'}
                    value={
                      mSolveFor === 'volume' && molarityResult.ok
                        ? String(Number(molarityResult.volumeInUnit.toPrecision(6)))
                        : mVol
                    }
                    onChange={(e) => setMVol(e.target.value)}
                  />
                </label>
                <label>
                  {ui.solveVolume}
                  <select value={mVolUnit} onChange={(e) => setMVolUnit(e.target.value as VolumeUnit)}>
                    {VOLUME_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_VOLUME[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                {ui.mwLabel}
                <input
                  type="number"
                  min={0}
                  step="any"
                  disabled={mSolveFor === 'mw'}
                  value={
                    mSolveFor === 'mw' && molarityResult.ok
                      ? String(Number(molarityResult.mw.toPrecision(6)))
                      : mMw
                  }
                  onChange={(e) => setMMw(e.target.value)}
                />
              </label>
            </div>
          )}

          {mode === 'dilution' && (
            <div className="stack">
              <div className="stack">
                <span>{ui.solveForLabel}</span>
                <div className="actions" role="group" aria-label={ui.solveForLabel}>
                  {(
                    [
                      ['c1', ui.solveC1],
                      ['v1', ui.solveV1],
                      ['c2', ui.solveC2],
                      ['v2', ui.solveV2],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className="btn"
                      aria-pressed={dSolveFor === key}
                      onClick={() => setDSolveFor(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pair">
                <label>
                  {ui.c1Label}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={dSolveFor === 'c1'}
                    value={
                      dSolveFor === 'c1' && dilutionResult.ok
                        ? String(Number(dilutionResult.c1InUnit.toPrecision(6)))
                        : dC1
                    }
                    onChange={(e) => setDC1(e.target.value)}
                  />
                </label>
                <label>
                  {ui.solveC1}
                  <select value={dC1Unit} onChange={(e) => setDC1Unit(e.target.value as MolarityUnit)}>
                    {MOLARITY_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_MOLARITY[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.v1Label}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={dSolveFor === 'v1'}
                    value={
                      dSolveFor === 'v1' && dilutionResult.ok
                        ? String(Number(dilutionResult.v1InUnit.toPrecision(6)))
                        : dV1
                    }
                    onChange={(e) => setDV1(e.target.value)}
                  />
                </label>
                <label>
                  {ui.solveV1}
                  <select value={dV1Unit} onChange={(e) => setDV1Unit(e.target.value as VolumeUnit)}>
                    {VOLUME_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_VOLUME[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.c2Label}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={dSolveFor === 'c2'}
                    value={
                      dSolveFor === 'c2' && dilutionResult.ok
                        ? String(Number(dilutionResult.c2InUnit.toPrecision(6)))
                        : dC2
                    }
                    onChange={(e) => setDC2(e.target.value)}
                  />
                </label>
                <label>
                  {ui.solveC2}
                  <select value={dC2Unit} onChange={(e) => setDC2Unit(e.target.value as MolarityUnit)}>
                    {MOLARITY_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_MOLARITY[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.v2Label}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    disabled={dSolveFor === 'v2'}
                    value={
                      dSolveFor === 'v2' && dilutionResult.ok
                        ? String(Number(dilutionResult.v2InUnit.toPrecision(6)))
                        : dV2
                    }
                    onChange={(e) => setDV2(e.target.value)}
                  />
                </label>
                <label>
                  {ui.solveV2}
                  <select value={dV2Unit} onChange={(e) => setDV2Unit(e.target.value as VolumeUnit)}>
                    {VOLUME_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_VOLUME[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="row">
                <span>{ui.acidCheckboxLabel}</span>
                <input
                  type="checkbox"
                  checked={dIsAcid}
                  onChange={(e) => setDIsAcid(e.target.checked)}
                />
              </label>
            </div>
          )}

          {mode === 'serial' && (
            <div className="stack">
              <div className="pair">
                <label>
                  {ui.stockConcLabel}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={sStockConc}
                    onChange={(e) => setSStockConc(e.target.value)}
                  />
                </label>
                <label>
                  {ui.molarityLabel}
                  <select value={sStockUnit} onChange={(e) => setSStockUnit(e.target.value as MolarityUnit)}>
                    {MOLARITY_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_MOLARITY[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="stack">
                <span>{ui.presetLabel}</span>
                <div className="actions" role="group" aria-label={ui.presetLabel}>
                  {[2, 5, 10, 100].map((f) => (
                    <button
                      key={f}
                      type="button"
                      className="btn"
                      aria-pressed={Number(sFactor) === f}
                      onClick={() => setSFactor(String(f))}
                    >
                      {`1:${f}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pair">
                <label>
                  {ui.dilutionFactorLabel}
                  <input
                    type="number"
                    min={1.01}
                    step="any"
                    value={sFactor}
                    onChange={(e) => setSFactor(e.target.value)}
                  />
                </label>
                <label>
                  {ui.numTubesLabel}
                  <input
                    type="number"
                    min={MIN_SERIAL_TUBES}
                    max={MAX_SERIAL_TUBES}
                    step={1}
                    value={sNumTubes}
                    onChange={(e) => setSNumTubes(e.target.value)}
                  />
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.tubeVolumeLabel}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={sTubeVol}
                    onChange={(e) => setSTubeVol(e.target.value)}
                  />
                </label>
                <label>
                  {ui.volumeLabel}
                  <select value={sTubeVolUnit} onChange={(e) => setSTubeVolUnit(e.target.value as VolumeUnit)}>
                    {VOLUME_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_VOLUME[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}

          {mode === 'stock' && (
            <div className="stack">
              <h3>{ui.stockSubHeading}</h3>
              <div className="pair">
                <label>
                  {ui.stockDensityLabel}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={stDensity}
                    onChange={(e) => setStDensity(e.target.value)}
                  />
                </label>
                <label>
                  {ui.stockPurityLabel}
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={stPurity}
                    onChange={(e) => setStPurity(e.target.value)}
                  />
                </label>
              </div>

              <label>
                {ui.mwLabel}
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={stMw}
                  onChange={(e) => setStMw(e.target.value)}
                />
              </label>

              <h3>{ui.stockTargetHeading}</h3>
              <div className="pair">
                <label>
                  {ui.stockTargetConcLabel}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={stTargetConc}
                    onChange={(e) => setStTargetConc(e.target.value)}
                  />
                </label>
                <label>
                  {ui.molarityLabel}
                  <select
                    value={stTargetConcUnit}
                    onChange={(e) => setStTargetConcUnit(e.target.value as MolarityUnit)}
                  >
                    {MOLARITY_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_MOLARITY[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.stockTargetVolLabel}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={stTargetVol}
                    onChange={(e) => setStTargetVol(e.target.value)}
                  />
                </label>
                <label>
                  {ui.volumeLabel}
                  <select
                    value={stTargetVolUnit}
                    onChange={(e) => setStTargetVolUnit(e.target.value as VolumeUnit)}
                  >
                    {VOLUME_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_SYMBOL_VOLUME[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <h3>{ui.converterHeading}</h3>
              <div className="pair">
                <label>
                  {ui.converterKindLabel}
                  <select
                    value={cvKind}
                    onChange={(e) => setCvKind(e.target.value as ConcentrationInputKind)}
                  >
                    <option value="pctWV">{ui.kindPctWV}</option>
                    <option value="molarity">{ui.kindMolarity}</option>
                    <option value="gPerL">{ui.kindGPerL}</option>
                    <option value="ppm">{ui.kindPpm}</option>
                    <option value="pctVV">{ui.kindPctVV}</option>
                  </select>
                </label>
                <label>
                  {ui.converterValueLabel}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={cvValue}
                    onChange={(e) => setCvValue(e.target.value)}
                  />
                </label>
              </div>

              <div className="pair">
                {cvKind === 'molarity' ? (
                  <label>
                    {ui.molarityLabel}
                    <select value={cvMolUnit} onChange={(e) => setCvMolUnit(e.target.value as MolarityUnit)}>
                      {MOLARITY_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {UNIT_SYMBOL_MOLARITY[u]}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label>
                    {ui.converterDensityLabel}
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={cvDensity}
                      onChange={(e) => setCvDensity(e.target.value)}
                    />
                  </label>
                )}
                <label>
                  {ui.mwLabel}
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={cvMw}
                    onChange={(e) => setCvMw(e.target.value)}
                  />
                </label>
              </div>
            </div>
          )}

          <div className="actions">
            <button type="button" className="btn" onClick={resetCurrentMode}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        {/* Right: Results & Visuals */}
        <div className="panel stack">
          <h2>{ui.resultsHeading}</h2>

          {/* Mode 1 Output */}
          {mode === 'molarity' &&
            (molarityResult.ok ? (
              <div className="stack" aria-live="polite">
                <div className="stack">
                  <span>{ui.solvedResultLabel}</span>
                  <span className="stat" dir="ltr">
                    {molarityResult.solveFor === 'mass'
                      ? `${fmtChem(lang, molarityResult.massInUnit, 4)} ${UNIT_SYMBOL_MASS[molarityResult.massUnit]}`
                      : molarityResult.solveFor === 'molarity'
                        ? `${fmtChem(lang, molarityResult.molarityInUnit, 4)} ${UNIT_SYMBOL_MOLARITY[molarityResult.molarityUnit]}`
                        : molarityResult.solveFor === 'volume'
                          ? `${fmtChem(lang, molarityResult.volumeInUnit, 4)} ${UNIT_SYMBOL_VOLUME[molarityResult.volumeUnit]}`
                          : `${fmtChem(lang, molarityResult.mw, 5)} ${ui.unitGPerMol}`}
                  </span>
                </div>

                <BeakerSvg
                  mode="molarity"
                  ariaLabel={tpl(ui.beakerAriaMolarity, {
                    vol: fmtScaledVol(lang, molarityResult.volumeL),
                  })}
                  stockFraction={0.8}
                  diluentFraction={0}
                  stockLabel={fmtScaledMol(lang, molarityResult.molarityM)}
                  diluentLabel=""
                  stockText={fmtScaledVol(lang, molarityResult.volumeL)}
                  diluentText=""
                />

                <div className="stack">
                  <div className="row">
                    <span>{ui.molesLabel}</span>
                    <strong dir="ltr">{fmtMoles(lang, molarityResult.moles, ui)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.massConcLabel}</span>
                    <strong dir="ltr">{`${fmtChem(lang, molarityResult.gPerL, 4)} ${ui.unitGPerL}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.pctWVLabel}</span>
                    <strong dir="ltr">{`${fmtChem(lang, molarityResult.pctWV, 4)}${ui.unitPct}`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.ppmLabel}</span>
                    <strong dir="ltr">{fmtChem(lang, molarityResult.ppm, 5)}</strong>
                  </div>
                </div>

                <h3>{ui.recipeHeading}</h3>
                <ol className="stack" style={{ paddingInlineStart: '1.25rem', margin: 0 }}>
                  <li>
                    {tpl(ui.molarityStep1, {
                      mass: fmtScaledMass(lang, molarityResult.massG),
                      mw: fmtChem(lang, molarityResult.mw, 5),
                    })}
                  </li>
                  <li>
                    {tpl(ui.molarityStep2, {
                      initialVol: fmtScaledVol(lang, molarityResult.initialDissolveVolL),
                    })}
                  </li>
                  <li>
                    {tpl(ui.molarityStep3, {
                      finalVol: fmtScaledVol(lang, molarityResult.volumeL),
                    })}
                  </li>
                </ol>

                <div className="actions">
                  <Copy common={common} text={protocolText}>
                    {ui.copyProtocolLabel}
                  </Copy>
                </div>
              </div>
            ) : (
              <p role="alert">
                {molarityResult.error === 'outOfBounds' ? ui.errorOutOfBounds : ui.errorInvalidInput}
              </p>
            ))}

          {/* Mode 2 Output */}
          {mode === 'dilution' &&
            (dilutionResult.ok ? (
              <div className="stack" aria-live="polite">
                {dilutionResult.acidWarning && (
                  <div
                    role="alert"
                    className="panel stack"
                    style={{ borderColor: '#d97706', backgroundColor: 'rgba(217, 119, 6, 0.1)' }}
                  >
                    <div className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                      <IconAlertTriangle size={20} aria-hidden />
                      <strong>{ui.acidWarningTitle}</strong>
                    </div>
                    <p style={{ margin: 0 }}>{ui.acidWarningBody}</p>
                  </div>
                )}

                <div className="stack">
                  <span>{ui.solvedResultLabel}</span>
                  <span className="stat" dir="ltr">
                    {dilutionResult.solveFor === 'c1'
                      ? `${fmtChem(lang, dilutionResult.c1InUnit, 4)} ${UNIT_SYMBOL_MOLARITY[dilutionResult.c1Unit]}`
                      : dilutionResult.solveFor === 'v1'
                        ? `${fmtChem(lang, dilutionResult.v1InUnit, 4)} ${UNIT_SYMBOL_VOLUME[dilutionResult.v1Unit]}`
                        : dilutionResult.solveFor === 'c2'
                          ? `${fmtChem(lang, dilutionResult.c2InUnit, 4)} ${UNIT_SYMBOL_MOLARITY[dilutionResult.c2Unit]}`
                          : `${fmtChem(lang, dilutionResult.v2InUnit, 4)} ${UNIT_SYMBOL_VOLUME[dilutionResult.v2Unit]}`}
                  </span>
                </div>

                <BeakerSvg
                  mode="dilution"
                  ariaLabel={tpl(ui.beakerAriaDilution, {
                    stockPct: formatPercent(lang, dilutionResult.stockFraction),
                    diluentPct: formatPercent(lang, dilutionResult.diluentFraction),
                  })}
                  stockFraction={dilutionResult.stockFraction}
                  diluentFraction={dilutionResult.diluentFraction}
                  stockLabel={ui.beakerStockLabel}
                  diluentLabel={ui.beakerDiluentLabel}
                  stockText={fmtScaledVol(lang, dilutionResult.v1L)}
                  diluentText={fmtScaledVol(lang, dilutionResult.diluentL)}
                />

                <div className="stack">
                  <div className="row">
                    <span>{ui.pipetteStockLabel}</span>
                    <strong dir="ltr">{fmtScaledVol(lang, dilutionResult.v1L)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.addDiluentLabel}</span>
                    <strong dir="ltr">{fmtScaledVol(lang, dilutionResult.diluentL)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.dilutionFactorResultLabel}</span>
                    <strong dir="ltr">{`${fmtChem(lang, dilutionResult.dilutionFactor, 4)}${ui.unitFold}`}</strong>
                  </div>
                </div>

                <h3>{ui.recipeHeading}</h3>
                <ol className="stack" style={{ paddingInlineStart: '1.25rem', margin: 0 }}>
                  <li>
                    {tpl(ui.dilutionStep1, {
                      preWater: fmtScaledVol(lang, dilutionResult.diluentL * 0.85),
                    })}
                  </li>
                  <li>
                    {tpl(ui.dilutionStep2, {
                      stockVol: fmtScaledVol(lang, dilutionResult.v1L),
                      c1: fmtScaledMol(lang, dilutionResult.c1M),
                    })}
                  </li>
                  <li>
                    {tpl(ui.dilutionStep3, {
                      finalVol: fmtScaledVol(lang, dilutionResult.v2L),
                      diluentVol: fmtScaledVol(lang, dilutionResult.diluentL),
                      c2: fmtScaledMol(lang, dilutionResult.c2M),
                      fold: fmtChem(lang, dilutionResult.dilutionFactor, 4),
                    })}
                  </li>
                </ol>

                <div className="actions">
                  <Copy common={common} text={protocolText}>
                    {ui.copyProtocolLabel}
                  </Copy>
                </div>
              </div>
            ) : (
              <p role="alert">
                {dilutionResult.error === 'impossibleDilution'
                  ? ui.errorImpossibleDilution
                  : dilutionResult.error === 'outOfBounds'
                    ? ui.errorOutOfBounds
                    : ui.errorInvalidInput}
              </p>
            ))}

          {/* Mode 3 Output */}
          {mode === 'serial' &&
            (serialResult.ok ? (
              <div className="stack" aria-live="polite">
                <div className="pair">
                  <div className="stack">
                    <span className="meta">{ui.serialSummaryStock}</span>
                    <strong dir="ltr">{fmtScaledVol(lang, serialResult.totalStockNeededL)}</strong>
                  </div>
                  <div className="stack">
                    <span className="meta">{ui.serialSummaryDiluent}</span>
                    <strong dir="ltr">{fmtScaledVol(lang, serialResult.totalDiluentNeededL)}</strong>
                  </div>
                </div>
                <div className="pair">
                  <div className="stack">
                    <span className="meta">{ui.serialSummaryTransfer}</span>
                    <strong dir="ltr">{fmtScaledVol(lang, serialResult.transferVolL)}</strong>
                  </div>
                  <div className="stack">
                    <span className="meta">{ui.serialSummaryPerTube}</span>
                    <strong dir="ltr">{fmtScaledVol(lang, serialResult.tubeVolumeL)}</strong>
                  </div>
                </div>

                <SerialRackSvg
                  ariaLabel={tpl(ui.rackAriaSerial, { count: serialResult.numTubes })}
                  steps={serialResult.steps}
                  tubeLabelPrefix={ui.tubeLabelPrefix}
                />

                <h3>{ui.serialTableHeading}</h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colTube}</th>
                        <th>{ui.colSource}</th>
                        <th>{ui.colTransfer}</th>
                        <th>{ui.colDiluent}</th>
                        <th>{ui.colPrepVol}</th>
                        <th>{ui.colFinalConc}</th>
                        <th>{ui.colFold}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {serialResult.steps.map((s) => (
                        <tr key={s.tube}>
                          <td dir="ltr">{s.tube}</td>
                          <td>
                            {s.sourceTube === null
                              ? ui.sourceStock
                              : `${ui.sourceTubePrefix} ${s.sourceTube}`}
                          </td>
                          <td dir="ltr">{fmtScaledVol(lang, s.transferVolL)}</td>
                          <td dir="ltr">{fmtScaledVol(lang, s.diluentVolL)}</td>
                          <td dir="ltr">{fmtScaledVol(lang, s.prepVolL)}</td>
                          <td dir="ltr">
                            <strong>{fmtScaledMol(lang, s.concentrationM)}</strong>
                          </td>
                          <td dir="ltr">{`1:${fmtChem(lang, s.cumulativeFold, 4)}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="meta">
                  {tpl(ui.serialLastTubeNote, {
                    vol: fmtScaledVol(lang, serialResult.transferVolL),
                    finalVol: fmtScaledVol(lang, serialResult.tubeVolumeL),
                  })}
                </p>

                <div className="actions">
                  <Copy common={common} text={protocolText}>
                    {ui.copyProtocolLabel}
                  </Copy>
                  <Download
                    common={common}
                    text={serialCsvText}
                    name="serial-dilution.csv"
                    type="text/csv"
                  />
                </div>
              </div>
            ) : (
              <p role="alert">
                {Number.isFinite(serialFactorNum) && serialFactorNum <= 1
                  ? ui.errorSerialFactor
                  : serialResult.error === 'outOfBounds'
                    ? ui.errorOutOfBounds
                    : ui.errorInvalidInput}
              </p>
            ))}

          {/* Mode 4 Output */}
          {mode === 'stock' && (
            <div className="stack" aria-live="polite">
              <h3>{ui.stockSubHeading}</h3>
              {stockResult.ok ? (
                <div className="stack">
                  <span className="stat" dir="ltr">
                    {`${fmtChem(lang, stockResult.molarityM, 4)} ${UNIT_SYMBOL_MOLARITY.M}`}
                  </span>
                  <div className="stack">
                    <div className="row">
                      <span>{ui.massConcLabel}</span>
                      <strong dir="ltr">{`${fmtChem(lang, stockResult.gPerL, 5)} ${ui.unitGPerL}`}</strong>
                    </div>
                    <div className="row">
                      <span>{ui.pctWVLabel}</span>
                      <strong dir="ltr">{`${fmtChem(lang, stockResult.pctWV, 4)}${ui.unitPct}`}</strong>
                    </div>
                    <div className="row">
                      <span>{ui.ppmLabel}</span>
                      <strong dir="ltr">{fmtChem(lang, stockResult.ppm, 5)}</strong>
                    </div>
                    <div className="row">
                      <span>{ui.molalityApproxLabel}</span>
                      <strong dir="ltr">{fmtChem(lang, stockResult.molPerKgSolution, 4)}</strong>
                    </div>
                    <div className="row">
                      <span>{ui.stockPer1L1MLabel}</span>
                      <strong dir="ltr">{`${fmtChem(lang, stockResult.mlPer1LOf1M, 4)} ${ui.unitMl}`}</strong>
                    </div>
                    {stockResult.impossibleTarget && (
                      <p role="alert">{ui.acidWarningTarget}</p>
                    )}
                    {stockResult.targetStockVolMl !== null && stockResult.targetDiluentVolMl !== null && (
                      <>
                        <div className="row">
                          <span>{ui.targetStockNeededLabel}</span>
                          <strong dir="ltr">
                            {fmtScaledVol(lang, stockResult.targetStockVolMl / 1000)}
                          </strong>
                        </div>
                        <div className="row">
                          <span>{ui.targetDiluentNeededLabel}</span>
                          <strong dir="ltr">
                            {fmtScaledVol(lang, stockResult.targetDiluentVolMl / 1000)}
                          </strong>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <p role="alert">
                  {stockResult.error === 'outOfBounds' ? ui.errorOutOfBounds : ui.errorInvalidInput}
                </p>
              )}

              <h3>{ui.converterHeading}</h3>
              {convertResult.ok ? (
                <div className="stack">
                  <div className="row">
                    <span>{ui.molarityLabel}</span>
                    <strong dir="ltr">{fmtScaledMol(lang, convertResult.molarityM)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.massConcLabel}</span>
                    <strong dir="ltr">{`${fmtChem(lang, convertResult.gPerL, 5)} ${ui.unitGPerL} (${fmtChem(lang, convertResult.mgPerMl, 5)} ${ui.unitMgPerMl})`}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.pctWVLabel}</span>
                    <strong dir="ltr">{`${fmtChem(lang, convertResult.pctWV, 4)}${ui.unitPct}`}</strong>
                  </div>
                  {convertResult.pctVV !== null && (
                    <div className="row">
                      <span>{ui.pctVVLabel}</span>
                      <strong dir="ltr">{`${fmtChem(lang, convertResult.pctVV, 4)}${ui.unitPct}`}</strong>
                    </div>
                  )}
                  <div className="row">
                    <span>{ui.ppmLabel}</span>
                    <strong dir="ltr">{fmtChem(lang, convertResult.ppm, 5)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.ppbLabel}</span>
                    <strong dir="ltr">{fmtChem(lang, convertResult.ppb, 5)}</strong>
                  </div>
                </div>
              ) : (
                <p role="alert">
                  {cvKind === 'pctVV' ? ui.errorDensityRequired : ui.errorInvalidInput}
                </p>
              )}

              <div className="actions">
                <Copy common={common} text={protocolText}>
                  {ui.copyProtocolLabel}
                </Copy>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Built-in 28 Lab Reagents Database */}
      <div className="panel stack">
        <h3>{ui.reagentPickerHeading}</h3>
        <div className="pair">
          <input
            type="search"
            aria-label={ui.reagentPickerHeading}
            placeholder={ui.reagentSearchPlaceholder}
            value={reagentQuery}
            onChange={(e) => setReagentQuery(e.target.value)}
          />
          <select
            aria-label={ui.reagentFilterAll}
            value={reagentCat}
            onChange={(e) => setReagentCat(e.target.value as 'all' | ReagentCategory)}
          >
            {(Object.keys(categoryLabels) as ('all' | ReagentCategory)[]).map((cat) => (
              <option key={cat} value={cat}>
                {categoryLabels[cat]}
              </option>
            ))}
          </select>
        </div>

        {filteredReagents.length === 0 ? (
          <p className="meta">{ui.reagentNoneMatch}</p>
        ) : (
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            {filteredReagents.map((r) => (
              <button
                key={r.id}
                type="button"
                className="btn"
                aria-pressed={activeReagentId === r.id}
                title={`${r.name} — ${r.mw} g/mol`}
                onClick={() => applyReagent(r)}
              >
                <span dir="ltr">{`${r.formula} (${r.mw})`}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
