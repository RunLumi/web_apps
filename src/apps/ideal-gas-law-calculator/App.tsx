import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconInfoCircle,
  IconRefresh,
  IconTable,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  calculateVanDerWaals,
  compareAllGasesVdw,
  DEFAULT_COMBINED_INPUT,
  DEFAULT_IDEAL_INPUT,
  formatGasNumber,
  fromCubicMeters,
  fromKelvin,
  fromPascals,
  GAS_BY_ID,
  GAS_IDS,
  GASES,
  generateIsothermCurve,
  LAB_PRESETS,
  PRESSURE_SYMBOLS,
  PRESSURE_UNITS,
  REFERENCE_STATES,
  seededPositions,
  solveCombinedGas,
  solveIdealGas,
  TEMPERATURE_SYMBOLS,
  TEMPERATURE_UNITS,
  temperatureColorHex,
  toCubicMeters,
  VOLUME_SYMBOLS,
  VOLUME_UNITS,
  type CalcMode,
  type CombinedGasOutput,
  type CombinedSolveFor,
  type DeviationRegime,
  type GasId,
  type GasLawErrorCode,
  type GasSpec,
  type IdealGasOutput,
  type IdealSolveFor,
  type LabPresetId,
  type NamedGasLaw,
  type PressureUnit,
  type ReferenceStateId,
  type TemperatureUnit,
  type VanDerWaalsOutput,
  type VolumeUnit,
} from './gasLaw';

type Lang = AppProps['lang'];

const IDEAL_SOLVE_OPTIONS: readonly IdealSolveFor[] = ['P', 'V', 'n', 'T'];
const COMBINED_SOLVE_OPTIONS: readonly CombinedSolveFor[] = ['P1', 'V1', 'T1', 'P2', 'V2', 'T2'];
const CALC_MODES: readonly CalcMode[] = ['ideal', 'vdw', 'combined'];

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

function fmtVal(lang: Lang, value: number, sigFigs = 4): string {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e6 || abs < 1e-3) {
    return formatGasNumber(value, sigFigs);
  }
  const decimals = Math.max(0, Math.min(6, sigFigs - 1 - Math.floor(Math.log10(abs))));
  return formatNumber(lang, value, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

function fmtFixed(lang: Lang, value: number, decimals: number): string {
  if (!Number.isFinite(value)) return '—';
  return formatNumber(lang, value, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function gasLabel(gasId: GasId, ui: AppProps['ui']): string {
  const map: Record<GasId, string> = {
    N2: ui.gasN2,
    O2: ui.gasO2,
    CO2: ui.gasCO2,
    He: ui.gasHe,
    H2: ui.gasH2,
    CH4: ui.gasCH4,
    Ar: ui.gasAr,
    air: ui.gasAir,
  };
  return map[gasId];
}

function errorMessage(code: GasLawErrorCode, ui: AppProps['ui']): string {
  const map: Record<GasLawErrorCode, string> = {
    invalidNumber: ui.errInvalidNumber,
    nonPositivePressure: ui.errNonPositivePressure,
    nonPositiveVolume: ui.errNonPositiveVolume,
    nonPositiveMoles: ui.errNonPositiveMoles,
    belowAbsoluteZero: ui.errBelowAbsoluteZero,
    outOfRange: ui.errOutOfRange,
    excludedVolume: ui.errExcludedVolume,
  };
  return map[code];
}

function regimeLabel(regime: DeviationRegime, ui: AppProps['ui']): string {
  const map: Record<DeviationRegime, string> = {
    ideal: ui.vdwRegimeIdeal,
    attraction: ui.vdwRegimeAttraction,
    repulsion: ui.vdwRegimeRepulsion,
    subcritical: ui.vdwRegimeSubcritical,
  };
  return map[regime];
}

function regimeColor(regime: DeviationRegime): string {
  if (regime === 'ideal') return '#0f766e';
  if (regime === 'attraction') return '#0369a1';
  if (regime === 'repulsion') return '#b45309';
  return '#b91c1c';
}

function namedLawLabel(law: NamedGasLaw, ui: AppProps['ui']): string {
  const map: Record<NamedGasLaw, string> = {
    combined: ui.lawCombined,
    boyle: ui.lawBoyle,
    charles: ui.lawCharles,
    gayLussac: ui.lawGayLussac,
  };
  return map[law];
}

function idealRearranged(solveFor: IdealSolveFor): string {
  switch (solveFor) {
    case 'P':
      return 'P = nRT / V';
    case 'V':
      return 'V = nRT / P';
    case 'n':
      return 'n = PV / (RT)';
    case 'T':
      return 'T = PV / (nR)';
  }
}

function combinedRearranged(solveFor: CombinedSolveFor): string {
  switch (solveFor) {
    case 'P1':
      return 'P₁ = (P₂ · V₂ · T₁) / (T₂ · V₁)';
    case 'V1':
      return 'V₁ = (P₂ · V₂ · T₁) / (T₂ · P₁)';
    case 'T1':
      return 'T₁ = (P₁ · V₁ · T₂) / (P₂ · V₂)';
    case 'P2':
      return 'P₂ = (P₁ · V₁ · T₂) / (T₁ · V₂)';
    case 'V2':
      return 'V₂ = (P₁ · V₁ · T₂) / (T₁ · P₂)';
    case 'T2':
      return 'T₂ = (P₂ · V₂ · T₁) / (P₁ · V₁)';
  }
}

function svgPolyline(points: readonly { x: number; y: number }[]): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

interface IsothermChartProps {
  mode: CalcMode;
  lang: Lang;
  ui: AppProps['ui'];
  moles: number;
  tempK: number;
  activeVM3: number;
  activePPa: number;
  pressureUnit: PressureUnit;
  volumeUnit: VolumeUnit;
  vdwGas?: GasSpec;
  vdwRealPPa?: number;
  state1?: { vM3: number; pPa: number; tK: number };
  state2?: { vM3: number; pPa: number; tK: number };
}

function IsothermChartSvg({
  mode,
  lang,
  ui,
  moles,
  tempK,
  activeVM3,
  activePPa,
  pressureUnit,
  volumeUnit,
  vdwGas,
  vdwRealPPa,
  state1,
  state2,
}: IsothermChartProps) {
  const width = 420;
  const height = 250;
  const padL = 56;
  const padR = 18;
  const padT = 22;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const isCombined = mode === 'combined' && state1 && state2;
  const minVRef = isCombined ? Math.min(state1.vM3, state2.vM3) : activeVM3;
  const maxVRef = isCombined ? Math.max(state1.vM3, state2.vM3) : activeVM3;
  const vMinM3 = Math.max(minVRef * 0.35, 1e-9);
  const vMaxM3 = Math.max(maxVRef * 2.1, vMinM3 * 2.5);

  const deltaT = Math.min(50, Math.max(10, tempK * 0.35));
  const tCold = Math.max(5, tempK - deltaT);
  const tHot = tempK + deltaT;

  const curveCold = !isCombined ? generateIsothermCurve({ moles, temperatureK: tCold, vMinM3, vMaxM3, steps: 52 }) : [];
  const curveActive = !isCombined ? generateIsothermCurve({ moles, temperatureK: tempK, vMinM3, vMaxM3, steps: 52 }) : [];
  const curveHot = !isCombined ? generateIsothermCurve({ moles, temperatureK: tHot, vMinM3, vMaxM3, steps: 52 }) : [];
  const curveVdw =
    mode === 'vdw' && vdwGas
      ? generateIsothermCurve({ moles, temperatureK: tempK, vMinM3, vMaxM3, steps: 60, vdwGas })
      : [];
  const curveS1 = isCombined ? generateIsothermCurve({ moles, temperatureK: state1.tK, vMinM3, vMaxM3, steps: 52 }) : [];
  const curveS2 = isCombined ? generateIsothermCurve({ moles, temperatureK: state2.tK, vMinM3, vMaxM3, steps: 52 }) : [];

  const peakBase = isCombined
    ? Math.max(state1.pPa, state2.pPa) * 1.45
    : Math.max(activePPa, vdwRealPPa ?? 0) * 1.85;
  const pMaxPa = Math.max(peakBase, 1);

  const toX = (vM3: number) => padL + ((vM3 - vMinM3) / (vMaxM3 - vMinM3)) * plotW;
  const toY = (pPa: number) => padT + plotH - (Math.min(pPa, pMaxPa) / pMaxPa) * plotH;

  const clipPts = (pts: readonly { vM3: number; pPa: number }[]) =>
    pts
      .filter((pt) => pt.pPa <= pMaxPa * 1.05 && pt.vM3 >= vMinM3 && pt.vM3 <= vMaxM3)
      .map((pt) => ({ x: toX(pt.vM3), y: toY(pt.pPa) }));

  const coldPts = clipPts(curveCold);
  const activePts = clipPts(curveActive);
  const hotPts = clipPts(curveHot);
  const vdwPts = clipPts(curveVdw);
  const s1Pts = clipPts(curveS1);
  const s2Pts = clipPts(curveS2);

  const gridFracs: readonly number[] = [0, 0.25, 0.5, 0.75, 1];
  const aria =
    mode === 'vdw'
      ? ui.isothermAriaVdw
      : mode === 'combined'
        ? ui.isothermAriaCombined
        : ui.isothermAriaIdeal;

  const ax = toX(activeVM3);
  const ay = toY(activePPa);
  const vdwY = vdwRealPPa !== undefined && vdwRealPPa > 0 ? toY(vdwRealPPa) : null;

  const s1x = state1 ? toX(state1.vM3) : 0;
  const s1y = state1 ? toY(state1.pPa) : 0;
  const s2x = state2 ? toX(state2.vM3) : 0;
  const s2y = state2 ? toY(state2.pPa) : 0;

  return (
    <svg
      role="img"
      aria-label={aria}
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
    >
      <defs>
        <marker id="igl-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#0f766e" />
        </marker>
      </defs>

      {/* Plot area background */}
      <rect x={padL} y={padT} width={plotW} height={plotH} rx={6} fill="currentColor" fillOpacity="0.03" />

      {/* Horizontal and vertical grid lines + ticks */}
      {gridFracs.map((f) => {
        const y = padT + plotH * (1 - f);
        const pTick = fromPascals(pMaxPa * f, pressureUnit);
        const x = padL + plotW * f;
        const vTick = fromCubicMeters(vMinM3 + (vMaxM3 - vMinM3) * f, volumeUnit);
        return (
          <g key={f}>
            <line
              x1={padL}
              y1={y}
              x2={padL + plotW}
              y2={y}
              stroke="currentColor"
              strokeOpacity={f === 0 ? 0.35 : 0.1}
              strokeWidth={f === 0 ? 1.4 : 1}
            />
            <text
              x={padL - 6}
              y={y + 4}
              textAnchor="end"
              fontSize="10"
              fill="currentColor"
              fillOpacity="0.68"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtVal(lang, pTick, 3)}
            </text>
            <line
              x1={x}
              y1={padT}
              x2={x}
              y2={padT + plotH}
              stroke="currentColor"
              strokeOpacity={f === 0 ? 0.35 : 0.08}
              strokeWidth={f === 0 ? 1.4 : 1}
            />
            <text
              x={x}
              y={padT + plotH + 15}
              textAnchor="middle"
              fontSize="10"
              fill="currentColor"
              fillOpacity="0.68"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtVal(lang, vTick, 3)}
            </text>
          </g>
        );
      })}

      {/* Axis labels */}
      <text
        x={padL + plotW / 2}
        y={height - 6}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fill="currentColor"
        fillOpacity="0.78"
      >
        {`${ui.isothermAxisV} (${VOLUME_SYMBOLS[volumeUnit]})`}
      </text>
      <text
        transform={`translate(14, ${padT + plotH / 2}) rotate(-90)`}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fill="currentColor"
        fillOpacity="0.78"
      >
        {`${ui.isothermAxisP} (${PRESSURE_SYMBOLS[pressureUnit]})`}
      </text>

      {/* Curves */}
      {!isCombined ? (
        <>
          {coldPts.length > 1 && (
            <polyline points={svgPolyline(coldPts)} fill="none" stroke="#0ea5e9" strokeWidth="1.6" strokeDasharray="4 4" strokeOpacity="0.8" />
          )}
          {hotPts.length > 1 && (
            <polyline points={svgPolyline(hotPts)} fill="none" stroke="#f97316" strokeWidth="1.6" strokeDasharray="4 4" strokeOpacity="0.8" />
          )}
          {activePts.length > 1 && (
            <polyline points={svgPolyline(activePts)} fill="none" stroke="#0f766e" strokeWidth="2.5" strokeLinecap="round" />
          )}
          {vdwPts.length > 1 && (
            <polyline points={svgPolyline(vdwPts)} fill="none" stroke="#b91c1c" strokeWidth="2.2" strokeDasharray="6 3" />
          )}

          {/* Crosshair to active point */}
          <line x1={padL} y1={ay} x2={ax} y2={ay} stroke="#0f766e" strokeOpacity="0.35" strokeDasharray="3 3" />
          <line x1={ax} y1={ay} x2={ax} y2={padT + plotH} stroke="#0f766e" strokeOpacity="0.35" strokeDasharray="3 3" />

          {/* Ideal active dot */}
          <circle cx={ax} cy={ay} r={6} fill="#0f766e" stroke="#ffffff" strokeWidth="2" />

          {/* Van der Waals dot if shown */}
          {mode === 'vdw' && vdwY !== null && (
            <>
              <line x1={ax} y1={ay} x2={ax} y2={vdwY} stroke="#b91c1c" strokeWidth="1.6" strokeDasharray="2 2" />
              <circle cx={ax} cy={vdwY} r={5.5} fill="#b91c1c" stroke="#ffffff" strokeWidth="1.8" />
            </>
          )}

          {/* Active coordinate badge */}
          <rect
            x={Math.min(width - padR - 118, Math.max(padL + 4, ax + 10))}
            y={Math.max(padT + 4, Math.min(padT + plotH - 36, ay - 30))}
            width={114}
            height={26}
            rx={6}
            fill="#0f766e"
            fillOpacity="0.92"
          />
          <text
            x={Math.min(width - padR - 118, Math.max(padL + 4, ax + 10)) + 57}
            y={Math.max(padT + 4, Math.min(padT + plotH - 36, ay - 30)) + 16}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#ffffff"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {`${fmtVal(lang, fromCubicMeters(activeVM3, volumeUnit), 3)} ${VOLUME_SYMBOLS[volumeUnit]}, ${fmtVal(lang, fromPascals(activePPa, pressureUnit), 3)}`}
          </text>
        </>
      ) : (
        <>
          {s1Pts.length > 1 && (
            <polyline points={svgPolyline(s1Pts)} fill="none" stroke="#0284c7" strokeWidth="2" strokeDasharray="5 3" strokeOpacity="0.85" />
          )}
          {s2Pts.length > 1 && (
            <polyline points={svgPolyline(s2Pts)} fill="none" stroke="#0f766e" strokeWidth="2.4" />
          )}
          <line x1={s1x} y1={s1y} x2={s2x} y2={s2y} stroke="#0f766e" strokeWidth="1.8" markerEnd="url(#igl-arrow)" />
          <circle cx={s1x} cy={s1y} r={5.5} fill="#0284c7" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx={s2x} cy={s2y} r={6} fill="#0f766e" stroke="#ffffff" strokeWidth="2" />
          <text
            x={Math.min(width - padR - 20, s1x + 8)}
            y={Math.max(padT + 14, s1y - 8)}
            fontSize="10.5"
            fontWeight="700"
            fill="#0284c7"
          >
            {'1'}
          </text>
          <text
            x={Math.min(width - padR - 20, s2x + 8)}
            y={Math.max(padT + 14, s2y - 8)}
            fontSize="10.5"
            fontWeight="700"
            fill="#0f766e"
          >
            {'2'}
          </text>
        </>
      )}

      {/* Top-right compact legend */}
      {!isCombined ? (
        <g transform={`translate(${padL + 8}, ${padT + 8})`}>
          <rect x={0} y={0} width={mode === 'vdw' ? 286 : 196} height={18} rx={5} fill="currentColor" fillOpacity="0.06" />
          <line x1={6} y1={9} x2={18} y2={9} stroke="#0ea5e9" strokeWidth="1.8" strokeDasharray="3 2" />
          <text x={22} y={12} fontSize="9.5" fill="currentColor" fillOpacity="0.82">{ui.isothermLegendCold}</text>
          <line x1={66} y1={9} x2={78} y2={9} stroke="#0f766e" strokeWidth="2.4" />
          <text x={82} y={12} fontSize="9.5" fill="currentColor" fillOpacity="0.82">{ui.isothermLegendActive}</text>
          <line x1={132} y1={9} x2={144} y2={9} stroke="#f97316" strokeWidth="1.8" strokeDasharray="3 2" />
          <text x={148} y={12} fontSize="9.5" fill="currentColor" fillOpacity="0.82">{ui.isothermLegendHot}</text>
          {mode === 'vdw' && (
            <>
              <line x1={194} y1={9} x2={206} y2={9} stroke="#b91c1c" strokeWidth="2" strokeDasharray="4 2" />
              <text x={210} y={12} fontSize="9.5" fill="currentColor" fillOpacity="0.82">{ui.isothermLegendVdw}</text>
            </>
          )}
        </g>
      ) : (
        <g transform={`translate(${padL + 8}, ${padT + 8})`}>
          <rect x={0} y={0} width={148} height={18} rx={5} fill="currentColor" fillOpacity="0.06" />
          <circle cx={12} cy={9} r={3.5} fill="#0284c7" />
          <text x={20} y={12} fontSize="9.5" fill="currentColor" fillOpacity="0.82">{ui.isothermLegendState1}</text>
          <circle cx={82} cy={9} r={3.5} fill="#0f766e" />
          <text x={90} y={12} fontSize="9.5" fill="currentColor" fillOpacity="0.82">{ui.isothermLegendState2}</text>
        </g>
      )}
    </svg>
  );
}

interface ParticleCylinderProps {
  lang: Lang;
  ui: AppProps['ui'];
  volumeL: number;
  tempK: number;
  moles: number;
  pressureLabel: string;
  volumeUnit: VolumeUnit;
  temperatureUnit: TemperatureUnit;
  ghostVolumeL?: number;
}

function ParticleCylinderSvg({
  lang,
  ui,
  volumeL,
  tempK,
  moles,
  pressureLabel,
  volumeUnit,
  temperatureUnit,
  ghostVolumeL,
}: ParticleCylinderProps) {
  const width = 320;
  const height = 250;

  const cylLeft = 36;
  const cylW = 112;
  const cylTop = 34;
  const cylBottom = 216;
  const cylMaxH = cylBottom - cylTop;

  // Log-scale height between 0.2 L and 1000 L so small and large vessels both look expressive
  const volFrac = (vL: number) => {
    const safe = Math.max(0.1, Math.min(2000, vL));
    const norm = (Math.log10(safe) - Math.log10(0.1)) / (Math.log10(2000) - Math.log10(0.1));
    return Math.max(0.16, Math.min(0.94, norm));
  };

  const frac = volFrac(volumeL);
  const chamberH = cylMaxH * frac;
  const pistonY = cylBottom - chamberH;
  const color = temperatureColorHex(tempK);

  const ghostY = ghostVolumeL !== undefined ? cylBottom - cylMaxH * volFrac(ghostVolumeL) : null;

  // Particle count scales gently with log(moles)
  const particleCount = Math.max(8, Math.min(44, Math.round(14 + Math.log10(Math.max(0.05, moles)) * 10)));
  const particles = seededPositions(particleCount, 4231);
  // Motion tail scales with sqrt(T)
  const tailLen = Math.max(4, Math.min(18, Math.sqrt(Math.max(20, tempK) / 300) * 9));

  const volInUnit = fromCubicMeters(volumeL * 0.001, volumeUnit);
  const tempInUnit = fromKelvin(tempK, temperatureUnit);

  return (
    <svg
      role="img"
      aria-label={ui.cylinderAria}
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
    >
      <defs>
        <linearGradient id="igl-temp-bar" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="40%" stopColor="#14b8a6" />
          <stop offset="70%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
      </defs>

      {/* Gas chamber fill */}
      <rect x={cylLeft} y={pistonY} width={cylW} height={chamberH} fill={color} fillOpacity="0.16" />

      {/* Ghost state 1 piston line (Combined Gas Law mode) */}
      {ghostY !== null && (
        <>
          <line
            x1={cylLeft - 4}
            y1={ghostY}
            x2={cylLeft + cylW + 4}
            y2={ghostY}
            stroke="#0284c7"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
          <text
            x={cylLeft - 6}
            y={ghostY + 4}
            textAnchor="end"
            fontSize="9.5"
            fontWeight="700"
            fill="#0284c7"
          >
            {ui.cylinderState1Ghost}
          </text>
        </>
      )}

      {/* Gas particles with speed tails */}
      {particles.map((pt, idx) => {
        const px = cylLeft + 8 + pt.x * (cylW - 16);
        const py = pistonY + 8 + pt.y * Math.max(10, chamberH - 16);
        const tx = px - pt.vx * tailLen;
        const ty = py - pt.vy * tailLen;
        return (
          <g key={idx}>
            <line x1={tx} y1={ty} x2={px} y2={py} stroke={color} strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx={px} cy={py} r={3.2} fill={color} />
          </g>
        );
      })}

      {/* Piston rod + movable head */}
      <rect x={cylLeft + cylW / 2 - 5} y={10} width={10} height={Math.max(8, pistonY - 14)} rx={3} fill="currentColor" fillOpacity="0.32" />
      <rect x={cylLeft + 2} y={pistonY - 10} width={cylW - 4} height={11} rx={3} fill="currentColor" fillOpacity="0.58" />
      <line x1={cylLeft + 10} y1={pistonY - 5} x2={cylLeft + cylW - 10} y2={pistonY - 5} stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.2" />

      {/* Outer cylinder walls */}
      <path
        d={`M ${cylLeft} ${cylTop} L ${cylLeft} ${cylBottom} L ${cylLeft + cylW} ${cylBottom} L ${cylLeft + cylW} ${cylTop}`}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.72"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Temperature color bar */}
      <rect x={164} y={cylTop + 14} width={10} height={cylMaxH - 28} rx={5} fill="url(#igl-temp-bar)" />
      <text x={169} y={cylTop + 8} textAnchor="middle" fontSize="9.5" fill="currentColor" fillOpacity="0.7">
        {ui.tempScaleHot}
      </text>
      <text x={169} y={cylBottom - 2} textAnchor="middle" fontSize="9.5" fill="currentColor" fillOpacity="0.7">
        {ui.tempScaleCool}
      </text>

      {/* Right-hand telemetry cards */}
      <rect x={188} y={36} width={122} height={48} rx={8} fill="currentColor" fillOpacity="0.05" />
      <text x={198} y={54} fontSize="10.5" fontWeight="600" fill="currentColor" fillOpacity="0.7">
        {ui.pressureLabel}
      </text>
      <text
        x={198}
        y={74}
        fontSize="13.5"
        fontWeight="700"
        fill="currentColor"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {pressureLabel}
      </text>

      <rect x={188} y={96} width={122} height={48} rx={8} fill="currentColor" fillOpacity="0.05" />
      <text x={198} y={114} fontSize="10.5" fontWeight="600" fill="currentColor" fillOpacity="0.7">
        {ui.cylinderCaptionVolume}
      </text>
      <text
        x={198}
        y={134}
        fontSize="13.5"
        fontWeight="700"
        fill="#0f766e"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {`${fmtVal(lang, volInUnit, 4)} ${VOLUME_SYMBOLS[volumeUnit]}`}
      </text>

      <rect x={188} y={156} width={122} height={48} rx={8} fill={color} fillOpacity="0.14" />
      <text x={198} y={174} fontSize="10.5" fontWeight="600" fill="currentColor" fillOpacity="0.78">
        {ui.cylinderCaptionTemp}
      </text>
      <text
        x={198}
        y={194}
        fontSize="13.5"
        fontWeight="700"
        fill={color}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {`${fmtVal(lang, tempInUnit, 4)} ${TEMPERATURE_SYMBOLS[temperatureUnit]}`}
      </text>

      {/* Bottom caption */}
      <text
        x={cylLeft + cylW / 2}
        y={238}
        textAnchor="middle"
        fontSize="10.5"
        fill="currentColor"
        fillOpacity="0.7"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {`${ui.cylinderCaptionParticles}: ${particleCount}`}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [mode, setMode] = useState<CalcMode>('ideal');
  const [activePreset, setActivePreset] = useState<LabPresetId | null>('stp1mol');

  // Ideal Gas / Van der Waals shared state
  const [solveFor, setSolveFor] = useState<IdealSolveFor>(DEFAULT_IDEAL_INPUT.solveFor);
  const [pressure, setPressure] = useState<string>(String(DEFAULT_IDEAL_INPUT.pressure));
  const [pressureUnit, setPressureUnit] = useState<PressureUnit>(DEFAULT_IDEAL_INPUT.pressureUnit);
  const [volume, setVolume] = useState<string>(String(DEFAULT_IDEAL_INPUT.volume));
  const [volumeUnit, setVolumeUnit] = useState<VolumeUnit>(DEFAULT_IDEAL_INPUT.volumeUnit);
  const [moles, setMoles] = useState<string>(String(DEFAULT_IDEAL_INPUT.moles));
  const [temperature, setTemperature] = useState<string>(String(DEFAULT_IDEAL_INPUT.temperature));
  const [temperatureUnit, setTemperatureUnit] = useState<TemperatureUnit>(DEFAULT_IDEAL_INPUT.temperatureUnit);
  const [gasId, setGasId] = useState<GasId>(DEFAULT_IDEAL_INPUT.gasId);

  // Combined Gas Law state
  const [cSolveFor, setCSolveFor] = useState<CombinedSolveFor>(DEFAULT_COMBINED_INPUT.solveFor);
  const [p1, setP1] = useState<string>(String(DEFAULT_COMBINED_INPUT.p1));
  const [v1, setV1] = useState<string>(String(DEFAULT_COMBINED_INPUT.v1));
  const [t1, setT1] = useState<string>(String(DEFAULT_COMBINED_INPUT.t1));
  const [p2, setP2] = useState<string>(String(DEFAULT_COMBINED_INPUT.p2));
  const [v2, setV2] = useState<string>(String(DEFAULT_COMBINED_INPUT.v2));
  const [t2, setT2] = useState<string>(String(DEFAULT_COMBINED_INPUT.t2));
  const [cPUnit, setCPUnit] = useState<PressureUnit>(DEFAULT_COMBINED_INPUT.pressureUnit);
  const [cVUnit, setCVUnit] = useState<VolumeUnit>(DEFAULT_COMBINED_INPUT.volumeUnit);
  const [cTUnit, setCTUnit] = useState<TemperatureUnit>(DEFAULT_COMBINED_INPUT.temperatureUnit);

  const selectedGas: GasSpec = GAS_BY_ID[gasId];

  const idealResult = useMemo(
    () =>
      solveIdealGas({
        solveFor,
        pressure: parseField(pressure),
        pressureUnit,
        volume: parseField(volume),
        volumeUnit,
        moles: parseField(moles),
        temperature: parseField(temperature),
        temperatureUnit,
        gasId,
      }),
    [solveFor, pressure, pressureUnit, volume, volumeUnit, moles, temperature, temperatureUnit, gasId],
  );

  const vdwInput = useMemo(() => {
    if (mode === 'ideal' && idealResult.ok) {
      return {
        moles: idealResult.data.moles,
        volume: idealResult.data.volumes.L,
        volumeUnit: 'L' as VolumeUnit,
        temperature: idealResult.data.temperatureK,
        temperatureUnit: 'K' as TemperatureUnit,
        gasId,
      };
    }
    return {
      moles: parseField(moles),
      volume: parseField(volume),
      volumeUnit,
      temperature: parseField(temperature),
      temperatureUnit,
      gasId,
    };
  }, [mode, idealResult, moles, volume, volumeUnit, temperature, temperatureUnit, gasId]);

  const vdwResult = useMemo(() => calculateVanDerWaals(vdwInput), [vdwInput]);

  const vdwComparison = useMemo(
    () =>
      mode === 'vdw'
        ? compareAllGasesVdw({
            moles: parseField(moles),
            volume: parseField(volume),
            volumeUnit,
            temperature: parseField(temperature),
            temperatureUnit,
          })
        : [],
    [mode, moles, volume, volumeUnit, temperature, temperatureUnit],
  );

  const combinedResult = useMemo(
    () =>
      solveCombinedGas({
        solveFor: cSolveFor,
        p1: parseField(p1),
        v1: parseField(v1),
        t1: parseField(t1),
        p2: parseField(p2),
        v2: parseField(v2),
        t2: parseField(t2),
        pressureUnit: cPUnit,
        volumeUnit: cVUnit,
        temperatureUnit: cTUnit,
        gasId,
      }),
    [cSolveFor, p1, v1, t1, p2, v2, t2, cPUnit, cVUnit, cTUnit, gasId],
  );

  function applyPreset(presetId: LabPresetId) {
    const preset = LAB_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePreset(presetId);
    setMode(preset.mode);
    if (preset.ideal) {
      if (preset.ideal.solveFor) setSolveFor(preset.ideal.solveFor);
      if (preset.ideal.pressure !== undefined) setPressure(String(preset.ideal.pressure));
      if (preset.ideal.pressureUnit) setPressureUnit(preset.ideal.pressureUnit);
      if (preset.ideal.volume !== undefined) setVolume(String(preset.ideal.volume));
      if (preset.ideal.volumeUnit) setVolumeUnit(preset.ideal.volumeUnit);
      if (preset.ideal.moles !== undefined) setMoles(String(preset.ideal.moles));
      if (preset.ideal.temperature !== undefined) setTemperature(String(preset.ideal.temperature));
      if (preset.ideal.temperatureUnit) setTemperatureUnit(preset.ideal.temperatureUnit);
      if (preset.ideal.gasId) setGasId(preset.ideal.gasId);
    }
    if (preset.combined) {
      if (preset.combined.solveFor) setCSolveFor(preset.combined.solveFor);
      if (preset.combined.p1 !== undefined) setP1(String(preset.combined.p1));
      if (preset.combined.v1 !== undefined) setV1(String(preset.combined.v1));
      if (preset.combined.t1 !== undefined) setT1(String(preset.combined.t1));
      if (preset.combined.p2 !== undefined) setP2(String(preset.combined.p2));
      if (preset.combined.v2 !== undefined) setV2(String(preset.combined.v2));
      if (preset.combined.t2 !== undefined) setT2(String(preset.combined.t2));
      if (preset.combined.pressureUnit) setCPUnit(preset.combined.pressureUnit);
      if (preset.combined.volumeUnit) setCVUnit(preset.combined.volumeUnit);
      if (preset.combined.temperatureUnit) setCTUnit(preset.combined.temperatureUnit);
      if (preset.combined.gasId) setGasId(preset.combined.gasId);
    }
  }

  function applyReferenceState(refId: ReferenceStateId) {
    const ref = REFERENCE_STATES.find((r) => r.id === refId);
    if (!ref) return;
    setActivePreset(null);
    setPressure(String(ref.pressure));
    setPressureUnit(ref.pressureUnit);
    setTemperature(String(ref.temperature));
    setTemperatureUnit(ref.temperatureUnit);
    if (mode === 'ideal' && solveFor === 'P') {
      setSolveFor('V');
    }
  }

  function resetAll() {
    setActivePreset('stp1mol');
    setMode('ideal');
    setSolveFor(DEFAULT_IDEAL_INPUT.solveFor);
    setPressure(String(DEFAULT_IDEAL_INPUT.pressure));
    setPressureUnit(DEFAULT_IDEAL_INPUT.pressureUnit);
    setVolume(String(DEFAULT_IDEAL_INPUT.volume));
    setVolumeUnit(DEFAULT_IDEAL_INPUT.volumeUnit);
    setMoles(String(DEFAULT_IDEAL_INPUT.moles));
    setTemperature(String(DEFAULT_IDEAL_INPUT.temperature));
    setTemperatureUnit(DEFAULT_IDEAL_INPUT.temperatureUnit);
    setGasId(DEFAULT_IDEAL_INPUT.gasId);
    setCSolveFor(DEFAULT_COMBINED_INPUT.solveFor);
    setP1(String(DEFAULT_COMBINED_INPUT.p1));
    setV1(String(DEFAULT_COMBINED_INPUT.v1));
    setT1(String(DEFAULT_COMBINED_INPUT.t1));
    setP2(String(DEFAULT_COMBINED_INPUT.p2));
    setV2(String(DEFAULT_COMBINED_INPUT.v2));
    setT2(String(DEFAULT_COMBINED_INPUT.t2));
    setCPUnit(DEFAULT_COMBINED_INPUT.pressureUnit);
    setCVUnit(DEFAULT_COMBINED_INPUT.volumeUnit);
    setCTUnit(DEFAULT_COMBINED_INPUT.temperatureUnit);
  }

  // Build step-by-step substitution text + copyable plain-text report
  const solutionText = useMemo(() => {
    if (mode === 'ideal' && idealResult.ok) {
      const d: IdealGasOutput = idealResult.data;
      const pStr = `${fmtVal(lang, d.pressureInUnit, 5)} ${PRESSURE_SYMBOLS[pressureUnit]}`;
      const vStr = `${fmtVal(lang, d.volumeInUnit, 5)} ${VOLUME_SYMBOLS[volumeUnit]}`;
      const nStr = `${fmtVal(lang, d.moles, 5)} ${ui.unitMol}`;
      const tKStr = fmtVal(lang, d.temperatureK, 5);
      const rStr = fmtVal(lang, d.rInUnits, 6);
      const subTpl =
        d.solveFor === 'P'
          ? ui.stepIdealSubP
          : d.solveFor === 'V'
            ? ui.stepIdealSubV
            : d.solveFor === 'n'
              ? ui.stepIdealSubN
              : ui.stepIdealSubT;
      const sub = tpl(subTpl, { P: pStr, V: vStr, n: nStr, T: tKStr, R: rStr });
      const resStr =
        d.solveFor === 'P'
          ? pStr
          : d.solveFor === 'V'
            ? vStr
            : d.solveFor === 'n'
              ? nStr
              : `${fmtVal(lang, d.temperatureInUnit, 5)} ${TEMPERATURE_SYMBOLS[temperatureUnit]} (${tKStr} K)`;
      return [
        ui.solutionTitleIdeal,
        `${ui.stepFormula}: PV = nRT`,
        `${ui.stepRearranged}: ${idealRearranged(d.solveFor)}`,
        `${ui.stepSubstitute}: ${sub}`,
        `${ui.stepResult}: ${d.solveFor} = ${resStr}`,
        `${ui.gasLabel}: ${gasLabel(d.gas.id, ui)} (M = ${d.gas.molarMassGPerMol} g/mol)`,
        `${ui.massLabel}: ${fmtVal(lang, d.massG, 5)} g | ${ui.densityLabel}: ${fmtVal(lang, d.densityGPerL, 5)} g/L`,
      ].join('\n');
    }

    if (mode === 'vdw' && vdwResult.ok) {
      const d: VanDerWaalsOutput = vdwResult.data;
      const pRep = `${fmtVal(lang, fromPascals(d.repulsiveTermPa, pressureUnit), 5)} ${PRESSURE_SYMBOLS[pressureUnit]}`;
      const pAtt = `${fmtVal(lang, fromPascals(d.attractiveTermPa, pressureUnit), 5)} ${PRESSURE_SYMBOLS[pressureUnit]}`;
      const pReal = `${fmtVal(lang, fromPascals(d.realPressurePa, pressureUnit), 5)} ${PRESSURE_SYMBOLS[pressureUnit]}`;
      const pIdeal = `${fmtVal(lang, fromPascals(d.idealPressurePa, pressureUnit), 5)} ${PRESSURE_SYMBOLS[pressureUnit]}`;
      return [
        ui.solutionTitleVdw,
        `${ui.stepFormula}: P = nRT / (V − nb) − a(n/V)²`,
        `${ui.stepSubstitute}: ${tpl(ui.stepVdwSub, { rep: pRep, att: pAtt })}`,
        `${ui.vdwIdealPLabel}: ${pIdeal}`,
        `${ui.vdwRealPLabel}: ${pReal}`,
        `${ui.vdwDeviationLabel}: ${fmtFixed(lang, d.percentDeviation, 2)}% (Z = ${fmtVal(lang, d.compressibilityZ, 4)})`,
      ].join('\n');
    }

    if (mode === 'combined' && combinedResult.ok) {
      const d: CombinedGasOutput = combinedResult.data;
      const p1s = `${fmtVal(lang, d.p1InUnit, 4)} ${PRESSURE_SYMBOLS[cPUnit]}`;
      const v1s = `${fmtVal(lang, d.v1InUnit, 4)} ${VOLUME_SYMBOLS[cVUnit]}`;
      const t1s = `${fmtVal(lang, d.t1K, 4)} K`;
      const p2s = `${fmtVal(lang, d.p2InUnit, 4)} ${PRESSURE_SYMBOLS[cPUnit]}`;
      const v2s = `${fmtVal(lang, d.v2InUnit, 4)} ${VOLUME_SYMBOLS[cVUnit]}`;
      const t2s = `${fmtVal(lang, d.t2K, 4)} K`;
      let num = '';
      let den = '';
      let resStr = '';
      if (d.solveFor === 'P1') {
        num = `${p2s} × ${v2s} × ${t1s}`;
        den = `${t2s} × ${v1s}`;
        resStr = p1s;
      } else if (d.solveFor === 'V1') {
        num = `${p2s} × ${v2s} × ${t1s}`;
        den = `${t2s} × ${p1s}`;
        resStr = v1s;
      } else if (d.solveFor === 'T1') {
        num = `${p1s} × ${v1s} × ${t2s}`;
        den = `${p2s} × ${v2s}`;
        resStr = `${fmtVal(lang, d.t1InUnit, 4)} ${TEMPERATURE_SYMBOLS[cTUnit]} (${t1s})`;
      } else if (d.solveFor === 'P2') {
        num = `${p1s} × ${v1s} × ${t2s}`;
        den = `${t1s} × ${v2s}`;
        resStr = p2s;
      } else if (d.solveFor === 'V2') {
        num = `${p1s} × ${v1s} × ${t2s}`;
        den = `${t1s} × ${p2s}`;
        resStr = v2s;
      } else {
        num = `${p2s} × ${v2s} × ${t1s}`;
        den = `${p1s} × ${v1s}`;
        resStr = `${fmtVal(lang, d.t2InUnit, 4)} ${TEMPERATURE_SYMBOLS[cTUnit]} (${t2s})`;
      }
      return [
        ui.solutionTitleCombined,
        `${ui.stepFormula}: P₁V₁ / T₁ = P₂V₂ / T₂`,
        `${ui.stepRearranged}: ${combinedRearranged(d.solveFor)}`,
        `${ui.stepSubstitute}: ${tpl(ui.stepCombinedSub, { unknown: d.solveFor, num, den })}`,
        `${ui.stepResult}: ${d.solveFor} = ${resStr}`,
      ].join('\n');
    }

    return '';
  }, [
    mode,
    idealResult,
    vdwResult,
    combinedResult,
    lang,
    ui,
    pressureUnit,
    volumeUnit,
    temperatureUnit,
    cPUnit,
    cVUnit,
    cTUnit,
  ]);

  const modeLabel = (m: CalcMode) =>
    m === 'ideal' ? ui.modeIdeal : m === 'vdw' ? ui.modeVdw : ui.modeCombined;

  const presetLabel = (id: LabPresetId) => {
    const map: Record<LabPresetId, string> = {
      stp1mol: ui.presetStp1mol,
      scuba200: ui.presetScuba200,
      co2Cylinder: ui.presetCo2Cylinder,
      weatherBalloon: ui.presetWeatherBalloon,
    };
    return map[id];
  };

  const refLabel = (id: ReferenceStateId) => {
    const map: Record<ReferenceStateId, string> = {
      stp_atm: ui.refStpAtm,
      stp_bar: ui.refStpBar,
      ntp: ui.refNtp,
      satp: ui.refSatp,
    };
    return map[id];
  };

  const idealSolveLabel = (s: IdealSolveFor) =>
    s === 'P' ? ui.solveP : s === 'V' ? ui.solveV : s === 'n' ? ui.solveN : ui.solveT;

  const combinedSolveLabel = (s: CombinedSolveFor) => {
    const map: Record<CombinedSolveFor, string> = {
      P1: ui.solveP1,
      V1: ui.solveV1,
      T1: ui.solveT1,
      P2: ui.solveP2,
      V2: ui.solveV2,
      T2: ui.solveT2,
    };
    return map[s];
  };

  // Interactive isotherm slider range for Ideal / VdW modes
  const activeVInUnit =
    mode === 'ideal' && idealResult.ok
      ? idealResult.data.volumeInUnit
      : mode === 'vdw' && vdwResult.ok
        ? fromCubicMeters(vdwResult.data.volumeM3, volumeUnit)
        : 22.414;
  const sliderMin = Math.max(0.05, Number((activeVInUnit * 0.25).toPrecision(2)));
  const sliderMax = Math.max(sliderMin + 1, Number((activeVInUnit * 2.5).toPrecision(2)));

  const currentError: GasLawErrorCode | null =
    mode === 'ideal'
      ? idealResult.ok
        ? null
        : idealResult.error
      : mode === 'vdw'
        ? vdwResult.ok
          ? null
          : vdwResult.error
        : combinedResult.ok
          ? null
          : combinedResult.error;

  return (
    <div className="stack" dir={dir}>
      {/* Mode selector bar */}
      <section className="panel stack">
        <div className="actions" role="group" aria-label={ui.modeGroupLabel}>
          {CALC_MODES.map((m) => (
            <button
              key={m}
              type="button"
              className={mode === m ? 'btn primary' : 'btn'}
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                setActivePreset(null);
              }}
            >
              {m === 'ideal' && <IconCalculator size={17} aria-hidden />}
              {m === 'vdw' && <IconTable size={17} aria-hidden />}
              {m === 'combined' && <IconArrowsExchange size={17} aria-hidden />}
              {modeLabel(m)}
            </button>
          ))}
        </div>

        {/* 4 Lab Presets */}
        <div className="stack">
          <span className="meta">{ui.presetsHeading}</span>
          <div className="actions" role="group" aria-label={ui.presetsHeading}>
            {LAB_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn"
                aria-pressed={activePreset === preset.id}
                onClick={() => applyPreset(preset.id)}
              >
                {presetLabel(preset.id)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main split workbench */}
      <div className="split">
        {/* LEFT PANEL: Inputs */}
        <section className="panel stack">
          <div className="row">
            <h2>{ui.inputsHeading}</h2>
            <button type="button" className="btn" onClick={resetAll}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>

          {/* Gas selector */}
          <label>
            {ui.gasLabel}
            <select value={gasId} onChange={(e) => setGasId(e.target.value as GasId)}>
              {GAS_IDS.map((id) => (
                <option key={id} value={id}>
                  {`${gasLabel(id, ui)} — ${GAS_BY_ID[id].molarMassGPerMol} g/mol`}
                </option>
              ))}
            </select>
            <span className="meta">{`${ui.molarMassLabel}: ${selectedGas.molarMassGPerMol} g/mol`}</span>
          </label>

          {/* MODE 1: IDEAL GAS LAW */}
          {mode === 'ideal' && (
            <div className="stack">
              <div className="stack">
                <span>{ui.solveForLabel}</span>
                <div className="actions" role="group" aria-label={ui.solveForLabel}>
                  {IDEAL_SOLVE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={solveFor === opt ? 'btn primary' : 'btn'}
                      aria-pressed={solveFor === opt}
                      onClick={() => {
                        setSolveFor(opt);
                        setActivePreset(null);
                      }}
                    >
                      {idealSolveLabel(opt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="stack">
                <span className="meta">{ui.refStatesLabel}</span>
                <div className="actions" role="group" aria-label={ui.refStatesLabel}>
                  {REFERENCE_STATES.map((ref) => (
                    <button
                      key={ref.id}
                      type="button"
                      className="btn"
                      onClick={() => applyReferenceState(ref.id)}
                    >
                      {refLabel(ref.id)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pressure */}
              <div className="pair">
                <label>
                  {ui.pressureLabel}
                  <input
                    type="number"
                    step="any"
                    disabled={solveFor === 'P'}
                    value={solveFor === 'P' && idealResult.ok ? fmtGasInput(idealResult.data.pressureInUnit) : pressure}
                    onChange={(e) => {
                      setPressure(e.target.value);
                      setActivePreset(null);
                    }}
                  />
                </label>
                <label>
                  {ui.pressureUnitLabel}
                  <select value={pressureUnit} onChange={(e) => setPressureUnit(e.target.value as PressureUnit)}>
                    {PRESSURE_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {PRESSURE_SYMBOLS[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Volume */}
              <div className="pair">
                <label>
                  {ui.volumeLabel}
                  <input
                    type="number"
                    step="any"
                    disabled={solveFor === 'V'}
                    value={solveFor === 'V' && idealResult.ok ? fmtGasInput(idealResult.data.volumeInUnit) : volume}
                    onChange={(e) => {
                      setVolume(e.target.value);
                      setActivePreset(null);
                    }}
                  />
                </label>
                <label>
                  {ui.volumeUnitLabel}
                  <select value={volumeUnit} onChange={(e) => setVolumeUnit(e.target.value as VolumeUnit)}>
                    {VOLUME_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {VOLUME_SYMBOLS[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Moles & Temperature */}
              <label>
                {ui.molesLabel}
                <input
                  type="number"
                  step="any"
                  disabled={solveFor === 'n'}
                  value={solveFor === 'n' && idealResult.ok ? fmtGasInput(idealResult.data.moles) : moles}
                  onChange={(e) => {
                    setMoles(e.target.value);
                    setActivePreset(null);
                  }}
                />
              </label>

              <div className="pair">
                <label>
                  {ui.temperatureLabel}
                  <input
                    type="number"
                    step="any"
                    disabled={solveFor === 'T'}
                    value={solveFor === 'T' && idealResult.ok ? fmtGasInput(idealResult.data.temperatureInUnit) : temperature}
                    onChange={(e) => {
                      setTemperature(e.target.value);
                      setActivePreset(null);
                    }}
                  />
                </label>
                <label>
                  {ui.temperatureUnitLabel}
                  <select value={temperatureUnit} onChange={(e) => setTemperatureUnit(e.target.value as TemperatureUnit)}>
                    {TEMPERATURE_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {TEMPERATURE_SYMBOLS[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* MODE 2: VAN DER WAALS */}
          {mode === 'vdw' && (
            <div className="stack">
              <label>
                {ui.molesLabel}
                <input
                  type="number"
                  step="any"
                  value={moles}
                  onChange={(e) => {
                    setMoles(e.target.value);
                    setActivePreset(null);
                  }}
                />
              </label>

              <div className="pair">
                <label>
                  {ui.volumeLabel}
                  <input
                    type="number"
                    step="any"
                    value={volume}
                    onChange={(e) => {
                      setVolume(e.target.value);
                      setActivePreset(null);
                    }}
                  />
                </label>
                <label>
                  {ui.volumeUnitLabel}
                  <select value={volumeUnit} onChange={(e) => setVolumeUnit(e.target.value as VolumeUnit)}>
                    {VOLUME_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {VOLUME_SYMBOLS[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pair">
                <label>
                  {ui.temperatureLabel}
                  <input
                    type="number"
                    step="any"
                    value={temperature}
                    onChange={(e) => {
                      setTemperature(e.target.value);
                      setActivePreset(null);
                    }}
                  />
                </label>
                <label>
                  {ui.temperatureUnitLabel}
                  <select value={temperatureUnit} onChange={(e) => setTemperatureUnit(e.target.value as TemperatureUnit)}>
                    {TEMPERATURE_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {TEMPERATURE_SYMBOLS[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                {ui.pressureUnitLabel}
                <select value={pressureUnit} onChange={(e) => setPressureUnit(e.target.value as PressureUnit)}>
                  {PRESSURE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {PRESSURE_SYMBOLS[u]}
                    </option>
                  ))}
                </select>
              </label>

              <div className="stat stack">
                <strong>{ui.vdwConstantsHeading}</strong>
                <div className="meta">
                  {`${ui.vdwConstALabel}: ${selectedGas.vdwA_L2Bar} L²·bar/mol² (${selectedGas.vdwA_SI.toFixed(4)} Pa·m⁶/mol²)`}
                </div>
                <div className="meta">
                  {`${ui.vdwConstBLabel}: ${selectedGas.vdwB_L} L/mol (${selectedGas.vdwB_SI.toExponential(3)} m³/mol)`}
                </div>
                <div className="meta">
                  {`${ui.vdwCriticalTempLabel}: ${selectedGas.criticalTempK} K (${(selectedGas.criticalTempK - 273.15).toFixed(1)} °C)`}
                </div>
              </div>
            </div>
          )}

          {/* MODE 3: COMBINED GAS LAW */}
          {mode === 'combined' && (
            <div className="stack">
              <div className="stack">
                <span>{ui.solveForLabel}</span>
                <div className="actions" role="group" aria-label={ui.solveForLabel}>
                  {COMBINED_SOLVE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={cSolveFor === opt ? 'btn primary' : 'btn'}
                      aria-pressed={cSolveFor === opt}
                      onClick={() => {
                        setCSolveFor(opt);
                        setActivePreset(null);
                      }}
                    >
                      {combinedSolveLabel(opt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pair">
                <label>
                  {ui.pressureUnitLabel}
                  <select value={cPUnit} onChange={(e) => setCPUnit(e.target.value as PressureUnit)}>
                    {PRESSURE_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {PRESSURE_SYMBOLS[u]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {ui.volumeUnitLabel}
                  <select value={cVUnit} onChange={(e) => setCVUnit(e.target.value as VolumeUnit)}>
                    {VOLUME_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {VOLUME_SYMBOLS[u]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                {ui.temperatureUnitLabel}
                <select value={cTUnit} onChange={(e) => setCTUnit(e.target.value as TemperatureUnit)}>
                  {TEMPERATURE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {TEMPERATURE_SYMBOLS[u]}
                    </option>
                  ))}
                </select>
              </label>

              <h3>{ui.state1Heading}</h3>
              <div className="pair">
                <label>
                  {`${ui.p1Label} (${PRESSURE_SYMBOLS[cPUnit]})`}
                  <input
                    type="number"
                    step="any"
                    disabled={cSolveFor === 'P1'}
                    value={cSolveFor === 'P1' && combinedResult.ok ? fmtGasInput(combinedResult.data.p1InUnit) : p1}
                    onChange={(e) => {
                      setP1(e.target.value);
                      setActivePreset(null);
                    }}
                  />
                </label>
                <label>
                  {`${ui.v1Label} (${VOLUME_SYMBOLS[cVUnit]})`}
                  <input
                    type="number"
                    step="any"
                    disabled={cSolveFor === 'V1'}
                    value={cSolveFor === 'V1' && combinedResult.ok ? fmtGasInput(combinedResult.data.v1InUnit) : v1}
                    onChange={(e) => {
                      setV1(e.target.value);
                      setActivePreset(null);
                    }}
                  />
                </label>
              </div>
              <label>
                {`${ui.t1Label} (${TEMPERATURE_SYMBOLS[cTUnit]})`}
                <input
                  type="number"
                  step="any"
                  disabled={cSolveFor === 'T1'}
                  value={cSolveFor === 'T1' && combinedResult.ok ? fmtGasInput(combinedResult.data.t1InUnit) : t1}
                  onChange={(e) => {
                    setT1(e.target.value);
                    setActivePreset(null);
                  }}
                />
              </label>

              <h3>{ui.state2Heading}</h3>
              <div className="pair">
                <label>
                  {`${ui.p2Label} (${PRESSURE_SYMBOLS[cPUnit]})`}
                  <input
                    type="number"
                    step="any"
                    disabled={cSolveFor === 'P2'}
                    value={cSolveFor === 'P2' && combinedResult.ok ? fmtGasInput(combinedResult.data.p2InUnit) : p2}
                    onChange={(e) => {
                      setP2(e.target.value);
                      setActivePreset(null);
                    }}
                  />
                </label>
                <label>
                  {`${ui.v2Label} (${VOLUME_SYMBOLS[cVUnit]})`}
                  <input
                    type="number"
                    step="any"
                    disabled={cSolveFor === 'V2'}
                    value={cSolveFor === 'V2' && combinedResult.ok ? fmtGasInput(combinedResult.data.v2InUnit) : v2}
                    onChange={(e) => {
                      setV2(e.target.value);
                      setActivePreset(null);
                    }}
                  />
                </label>
              </div>
              <label>
                {`${ui.t2Label} (${TEMPERATURE_SYMBOLS[cTUnit]})`}
                <input
                  type="number"
                  step="any"
                  disabled={cSolveFor === 'T2'}
                  value={cSolveFor === 'T2' && combinedResult.ok ? fmtGasInput(combinedResult.data.t2InUnit) : t2}
                  onChange={(e) => {
                    setT2(e.target.value);
                    setActivePreset(null);
                  }}
                />
              </label>
            </div>
          )}

          <p className="meta">
            <IconInfoCircle size={14} aria-hidden style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
            {ui.noteKelvinRequired}
          </p>
        </section>

        {/* RIGHT PANEL: Results, Metrics, Alerts */}
        <section className="panel stack">
          <div className="row">
            <h2>{ui.resultsHeading}</h2>
            <Copy text={solutionText} common={common}>
              {ui.copySolutionLabel}
            </Copy>
          </div>

          {currentError && (
            <div className="stat" role="alert" style={{ borderInlineStart: '4px solid #b91c1c' }}>
              <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
                <IconAlertTriangle size={18} aria-hidden color="#b91c1c" />
                <strong>{errorMessage(currentError, ui)}</strong>
              </div>
            </div>
          )}

          {/* IDEAL GAS RESULTS */}
          {mode === 'ideal' && idealResult.ok && (
            <div className="stack">
              <div className="stat stack">
                <span className="meta">{`${ui.solvedValueLabel} (${idealSolveLabel(idealResult.data.solveFor)})`}</span>
                <code className="output" dir="ltr" style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {idealResult.data.solveFor === 'P' &&
                    `${fmtVal(lang, idealResult.data.pressureInUnit, 5)} ${PRESSURE_SYMBOLS[pressureUnit]}`}
                  {idealResult.data.solveFor === 'V' &&
                    `${fmtVal(lang, idealResult.data.volumeInUnit, 5)} ${VOLUME_SYMBOLS[volumeUnit]}`}
                  {idealResult.data.solveFor === 'n' && `${fmtVal(lang, idealResult.data.moles, 5)} ${ui.unitMol}`}
                  {idealResult.data.solveFor === 'T' &&
                    `${fmtVal(lang, idealResult.data.temperatureInUnit, 5)} ${TEMPERATURE_SYMBOLS[temperatureUnit]}`}
                </code>
                <span className="meta" dir="ltr">
                  {`${ui.gasConstantLabel}: R = ${fmtVal(lang, idealResult.data.rInUnits, 6)} ${PRESSURE_SYMBOLS[pressureUnit]}·${VOLUME_SYMBOLS[volumeUnit]}/(mol·K)`}
                </span>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.massLabel}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, idealResult.data.massG, 5)} g`}
                  </strong>
                  <span className="meta">{`${fmtVal(lang, idealResult.data.massKg, 4)} kg`}</span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.densityLabel}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, idealResult.data.densityGPerL, 4)} g/L`}
                  </strong>
                  <span className="meta">{`${fmtVal(lang, idealResult.data.densityKgPerM3, 4)} kg/m³`}</span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.molarVolumeLabel}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, idealResult.data.molarVolumeLPerMol, 5)} L/mol`}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.rmsSpeedLabel}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, idealResult.data.rmsSpeedMs, 4)} m/s`}
                  </strong>
                </div>
              </div>

              {vdwResult.ok && (
                <div className="stat row" style={{ flexWrap: 'wrap', gap: 10 }}>
                  <div className="stack" style={{ gap: 2 }}>
                    <span className="meta">{ui.quickRealGasLabel}</span>
                    <strong style={{ color: regimeColor(vdwResult.data.regime), fontVariantNumeric: 'tabular-nums' }}>
                      {`${fmtFixed(lang, vdwResult.data.percentDeviation, 2)}% (Z = ${fmtVal(lang, vdwResult.data.compressibilityZ, 4)}) — ${regimeLabel(vdwResult.data.regime, ui)}`}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setVolume(fmtGasInput(idealResult.data.volumeInUnit));
                      setMoles(fmtGasInput(idealResult.data.moles));
                      setTemperature(fmtGasInput(idealResult.data.temperatureInUnit));
                      setMode('vdw');
                    }}
                  >
                    {ui.openVdwBtn}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* VAN DER WAALS RESULTS */}
          {mode === 'vdw' && vdwResult.ok && (
            <div className="stack">
              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.vdwIdealPLabel}</span>
                  <strong style={{ display: 'block', fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, fromPascals(vdwResult.data.idealPressurePa, pressureUnit), 5)} ${PRESSURE_SYMBOLS[pressureUnit]}`}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.vdwRealPLabel}</span>
                  <strong style={{ display: 'block', fontSize: '1.25rem', color: regimeColor(vdwResult.data.regime), fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, fromPascals(vdwResult.data.realPressurePa, pressureUnit), 5)} ${PRESSURE_SYMBOLS[pressureUnit]}`}
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.vdwDeviationLabel}</span>
                  <strong style={{ display: 'block', color: regimeColor(vdwResult.data.regime), fontVariantNumeric: 'tabular-nums' }}>
                    {`${vdwResult.data.percentDeviation > 0 ? '+' : ''}${fmtFixed(lang, vdwResult.data.percentDeviation, 2)}%`}
                  </strong>
                  <span className="meta">{regimeLabel(vdwResult.data.regime, ui)}</span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.vdwCompressibilityLabel}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {fmtVal(lang, vdwResult.data.compressibilityZ, 4)}
                  </strong>
                  <span className="meta">{formatPercent(lang, vdwResult.data.compressibilityZ)}</span>
                </div>
              </div>

              {vdwResult.data.regime === 'subcritical' && (
                <div className="stat" role="alert" style={{ borderInlineStart: '4px solid #b91c1c' }}>
                  <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
                    <IconAlertTriangle size={18} aria-hidden color="#b91c1c" />
                    <span>{ui.vdwSubcriticalNote}</span>
                  </div>
                </div>
              )}

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.vdwRepulsiveLabel}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, fromPascals(vdwResult.data.repulsiveTermPa, pressureUnit), 4)} ${PRESSURE_SYMBOLS[pressureUnit]}`}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.vdwAttractiveLabel}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`−${fmtVal(lang, fromPascals(vdwResult.data.attractiveTermPa, pressureUnit), 4)} ${PRESSURE_SYMBOLS[pressureUnit]}`}
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.vdwExcludedVolLabel}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, vdwResult.data.excludedVolumeL, 4)} L`}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.vdwFreeVolLabel}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, vdwResult.data.freeVolumeL, 4)} L`}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* COMBINED GAS LAW RESULTS */}
          {mode === 'combined' && combinedResult.ok && (
            <div className="stack">
              <div className="stat stack">
                <span className="meta">{`${ui.solvedValueLabel} (${combinedSolveLabel(combinedResult.data.solveFor)})`}</span>
                <code className="output" dir="ltr" style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {combinedResult.data.solveFor === 'P1' &&
                    `${fmtVal(lang, combinedResult.data.p1InUnit, 5)} ${PRESSURE_SYMBOLS[cPUnit]}`}
                  {combinedResult.data.solveFor === 'V1' &&
                    `${fmtVal(lang, combinedResult.data.v1InUnit, 5)} ${VOLUME_SYMBOLS[cVUnit]}`}
                  {combinedResult.data.solveFor === 'T1' &&
                    `${fmtVal(lang, combinedResult.data.t1InUnit, 5)} ${TEMPERATURE_SYMBOLS[cTUnit]}`}
                  {combinedResult.data.solveFor === 'P2' &&
                    `${fmtVal(lang, combinedResult.data.p2InUnit, 5)} ${PRESSURE_SYMBOLS[cPUnit]}`}
                  {combinedResult.data.solveFor === 'V2' &&
                    `${fmtVal(lang, combinedResult.data.v2InUnit, 5)} ${VOLUME_SYMBOLS[cVUnit]}`}
                  {combinedResult.data.solveFor === 'T2' &&
                    `${fmtVal(lang, combinedResult.data.t2InUnit, 5)} ${TEMPERATURE_SYMBOLS[cTUnit]}`}
                </code>
                <span className="meta">
                  {`${ui.combinedNamedLawLabel}: `}
                  <strong>{namedLawLabel(combinedResult.data.namedLaw, ui)}</strong>
                </span>
              </div>

              <h3>{ui.ratioHeading}</h3>
              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.ratioP}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, combinedResult.data.pressureRatio, 4)}×`}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.ratioV}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, combinedResult.data.volumeRatio, 4)}×`}
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.ratioT}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, combinedResult.data.tempRatio, 4)}×`}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.constantMolesLabel}</span>
                  <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                    {`${fmtVal(lang, combinedResult.data.moles, 4)} ${ui.unitMol}`}
                  </strong>
                  <span className="meta">{`${ui.constantMassLabel}: ${fmtVal(lang, combinedResult.data.massG, 4)} g`}</span>
                </div>
              </div>
            </div>
          )}

          {/* Step-by-step algebraic derivation */}
          {solutionText && (
            <div className="stack">
              <h3>{ui.stepsHeading}</h3>
              <pre className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                {solutionText}
              </pre>
            </div>
          )}
        </section>
      </div>

      {/* 2 CRISP SVG VISUALIZATIONS */}
      {((mode === 'ideal' && idealResult.ok) ||
        (mode === 'vdw' && vdwResult.ok) ||
        (mode === 'combined' && combinedResult.ok)) && (
        <section className="panel stack">
          <h2>{ui.visualsHeading}</h2>
          <div className="split">
            <div className="stack">
              <h3>{ui.isothermTitle}</h3>
              {mode === 'ideal' && idealResult.ok && (
                <>
                  <IsothermChartSvg
                    mode="ideal"
                    lang={lang}
                    ui={ui}
                    moles={idealResult.data.moles}
                    tempK={idealResult.data.temperatureK}
                    activeVM3={idealResult.data.volumeM3}
                    activePPa={idealResult.data.pressurePa}
                    pressureUnit={pressureUnit}
                    volumeUnit={volumeUnit}
                  />
                  <label className="range">
                    <span className="row">
                      <span>{ui.isothermHint}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {`${fmtVal(lang, idealResult.data.volumeInUnit, 4)} ${VOLUME_SYMBOLS[volumeUnit]}`}
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={sliderMin}
                      max={sliderMax}
                      step={Math.max(0.01, (sliderMax - sliderMin) / 100)}
                      value={Math.max(sliderMin, Math.min(sliderMax, idealResult.data.volumeInUnit))}
                      onChange={(e) => {
                        setVolume(e.target.value);
                        if (solveFor === 'V') setSolveFor('P');
                        setActivePreset(null);
                      }}
                    />
                  </label>
                </>
              )}

              {mode === 'vdw' && vdwResult.ok && (
                <>
                  <IsothermChartSvg
                    mode="vdw"
                    lang={lang}
                    ui={ui}
                    moles={vdwResult.data.moles}
                    tempK={vdwResult.data.temperatureK}
                    activeVM3={vdwResult.data.volumeM3}
                    activePPa={vdwResult.data.idealPressurePa}
                    pressureUnit={pressureUnit}
                    volumeUnit={volumeUnit}
                    vdwGas={vdwResult.data.gas}
                    vdwRealPPa={vdwResult.data.realPressurePa}
                  />
                  <label className="range">
                    <span className="row">
                      <span>{ui.isothermHint}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {`${fmtVal(lang, fromCubicMeters(vdwResult.data.volumeM3, volumeUnit), 4)} ${VOLUME_SYMBOLS[volumeUnit]}`}
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={Math.max(
                        fromCubicMeters(toCubicMeters(vdwResult.data.excludedVolumeL * 1.15, 'L'), volumeUnit),
                        sliderMin,
                      )}
                      max={sliderMax}
                      step={Math.max(0.01, (sliderMax - sliderMin) / 100)}
                      value={Math.max(sliderMin, Math.min(sliderMax, fromCubicMeters(vdwResult.data.volumeM3, volumeUnit)))}
                      onChange={(e) => {
                        setVolume(e.target.value);
                        setActivePreset(null);
                      }}
                    />
                  </label>
                </>
              )}

              {mode === 'combined' && combinedResult.ok && (
                <IsothermChartSvg
                  mode="combined"
                  lang={lang}
                  ui={ui}
                  moles={combinedResult.data.moles}
                  tempK={combinedResult.data.t2K}
                  activeVM3={combinedResult.data.v2M3}
                  activePPa={combinedResult.data.p2Pa}
                  pressureUnit={cPUnit}
                  volumeUnit={cVUnit}
                  state1={{
                    vM3: combinedResult.data.v1M3,
                    pPa: combinedResult.data.p1Pa,
                    tK: combinedResult.data.t1K,
                  }}
                  state2={{
                    vM3: combinedResult.data.v2M3,
                    pPa: combinedResult.data.p2Pa,
                    tK: combinedResult.data.t2K,
                  }}
                />
              )}
            </div>

            <div className="stack">
              <h3>{ui.cylinderTitle}</h3>
              {mode === 'ideal' && idealResult.ok && (
                <ParticleCylinderSvg
                  lang={lang}
                  ui={ui}
                  volumeL={idealResult.data.volumes.L}
                  tempK={idealResult.data.temperatureK}
                  moles={idealResult.data.moles}
                  pressureLabel={`${fmtVal(lang, idealResult.data.pressureInUnit, 4)} ${PRESSURE_SYMBOLS[pressureUnit]}`}
                  volumeUnit={volumeUnit}
                  temperatureUnit={temperatureUnit}
                />
              )}

              {mode === 'vdw' && vdwResult.ok && (
                <ParticleCylinderSvg
                  lang={lang}
                  ui={ui}
                  volumeL={vdwResult.data.volumeL}
                  tempK={vdwResult.data.temperatureK}
                  moles={vdwResult.data.moles}
                  pressureLabel={`${fmtVal(lang, fromPascals(vdwResult.data.realPressurePa, pressureUnit), 4)} ${PRESSURE_SYMBOLS[pressureUnit]}`}
                  volumeUnit={volumeUnit}
                  temperatureUnit={temperatureUnit}
                />
              )}

              {mode === 'combined' && combinedResult.ok && (
                <ParticleCylinderSvg
                  lang={lang}
                  ui={ui}
                  volumeL={fromCubicMeters(combinedResult.data.v2M3, 'L')}
                  tempK={combinedResult.data.t2K}
                  moles={combinedResult.data.moles}
                  pressureLabel={`${fmtVal(lang, combinedResult.data.p2InUnit, 4)} ${PRESSURE_SYMBOLS[cPUnit]}`}
                  volumeUnit={cVUnit}
                  temperatureUnit={cTUnit}
                  ghostVolumeL={fromCubicMeters(combinedResult.data.v1M3, 'L')}
                />
              )}
            </div>
          </div>
        </section>
      )}

      {/* CONVERTED EQUIVALENTS ACROSS ALL UNITS (Ideal mode) */}
      {mode === 'ideal' && idealResult.ok && (
        <section className="panel stack">
          <h2>{ui.conversionsHeading}</h2>
          <div className="split">
            <div className="stack">
              <h3>{ui.pressureUnitsHeading}</h3>
              <div className="table-scroll">
                <table>
                  <tbody>
                    {PRESSURE_UNITS.map((u) => (
                      <tr key={u}>
                        <th scope="row">{PRESSURE_SYMBOLS[u]}</th>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }} dir="ltr">
                          {fmtVal(lang, idealResult.data.pressures[u], 6)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stack">
              <h3>{ui.volumeUnitsHeading}</h3>
              <div className="table-scroll">
                <table>
                  <tbody>
                    {VOLUME_UNITS.map((u) => (
                      <tr key={u}>
                        <th scope="row">{VOLUME_SYMBOLS[u]}</th>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }} dir="ltr">
                          {fmtVal(lang, idealResult.data.volumes[u], 6)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3>{ui.temperatureUnitsHeading}</h3>
              <div className="table-scroll">
                <table>
                  <tbody>
                    {TEMPERATURE_UNITS.map((u) => (
                      <tr key={u}>
                        <th scope="row">{TEMPERATURE_SYMBOLS[u]}</th>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }} dir="ltr">
                          {fmtVal(lang, idealResult.data.temperatures[u], 5)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ALL 8 GASES VAN DER WAALS COMPARISON TABLE */}
      {mode === 'vdw' && vdwComparison.length > 0 && (
        <section className="panel stack">
          <h2>{ui.vdwCompareHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colGas}</th>
                  <th>{ui.colMolarMass}</th>
                  <th>{`${ui.colRealP} (${PRESSURE_SYMBOLS[pressureUnit]})`}</th>
                  <th>{ui.colDevPct}</th>
                  <th>{ui.colZ}</th>
                  <th>{ui.colRegime}</th>
                </tr>
              </thead>
              <tbody>
                {vdwComparison.map((row) => {
                  const isActive = row.gas.id === gasId;
                  return (
                    <tr
                      key={row.gas.id}
                      style={isActive ? { fontWeight: 700, background: 'rgba(15, 118, 110, 0.08)' } : undefined}
                      onClick={() => setGasId(row.gas.id)}
                    >
                      <td>{gasLabel(row.gas.id, ui)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{GASES.find((g) => g.id === row.gas.id)?.molarMassGPerMol}</td>
                      {row.ok ? (
                        <>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }} dir="ltr">
                            {fmtVal(lang, fromPascals(row.realPressurePa, pressureUnit), 5)}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums', color: regimeColor(row.regime) }} dir="ltr">
                            {`${row.percentDeviation > 0 ? '+' : ''}${fmtFixed(lang, row.percentDeviation, 2)}%`}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }} dir="ltr">
                            {fmtVal(lang, row.compressibilityZ, 4)}
                          </td>
                          <td style={{ color: regimeColor(row.regime) }}>{regimeLabel(row.regime, ui)}</td>
                        </>
                      ) : (
                        <td colSpan={4} style={{ color: '#b91c1c' }}>
                          {ui.colImpossible}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function fmtGasInput(val: number): string {
  if (!Number.isFinite(val)) return '';
  if (Math.abs(val) >= 1e6 || (val !== 0 && Math.abs(val) < 1e-4)) {
    return val.toExponential(4);
  }
  return String(Number(val.toPrecision(6)));
}
