import { useMemo, useState } from 'react';
import {
  IconActivity,
  IconAlertTriangle,
  IconCalculator,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
  IconRestore,
  IconWaveSine,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DEFAULT_PLANNER_INPUT,
  DEFAULT_ZTEST_INPUT,
  MAX_DAILY_VISITORS,
  MAX_VARIANTS,
  MAX_VISITORS,
  MIN_VARIANTS,
  PRESETS,
  buildCsv,
  formatPValueExact,
  normalPdf,
  sampleSizePerVariant,
  zTestTwoProportions,
  type ConfidenceOption,
  type MdeMode,
  type PowerOption,
  type PresetId,
  type TailMode,
  type ZTestResult,
} from './stats';

type WorkbenchMode = 'analyze' | 'plan';
type SplitChoice = '50' | '20' | 'custom';

type AnalyzeFormState = {
  controlVisitors: string;
  controlConversions: string;
  variantVisitors: string;
  variantConversions: string;
  confidenceLevel: ConfidenceOption;
  tails: TailMode;
  splitChoice: SplitChoice;
  customVariantSharePct: string;
};

type PlannerFormState = {
  baselineRatePct: string;
  mdeMode: MdeMode;
  mdeValueInput: string;
  confidenceLevel: ConfidenceOption;
  power: PowerOption;
  tails: TailMode;
  splitChoice: SplitChoice;
  customVariantSharePct: string;
  dailyVisitors: string;
  variantsCount: number;
  bonferroni: boolean;
};

const CONFIDENCE_OPTIONS: readonly ConfidenceOption[] = [0.9, 0.95, 0.99];
const POWER_OPTIONS: readonly PowerOption[] = [0.8, 0.85, 0.9, 0.95];
const VARIANT_COUNTS: readonly number[] = [2, 3, 4, 5, 6];

function initialAnalyzeForm(): AnalyzeFormState {
  return {
    controlVisitors: String(DEFAULT_ZTEST_INPUT.controlVisitors),
    controlConversions: String(DEFAULT_ZTEST_INPUT.controlConversions),
    variantVisitors: String(DEFAULT_ZTEST_INPUT.variantVisitors),
    variantConversions: String(DEFAULT_ZTEST_INPUT.variantConversions),
    confidenceLevel: 0.95,
    tails: DEFAULT_ZTEST_INPUT.tails,
    splitChoice: '50',
    customVariantSharePct: '50',
  };
}

function initialPlannerForm(): PlannerFormState {
  return {
    baselineRatePct: String(DEFAULT_PLANNER_INPUT.baselineRate * 100),
    mdeMode: DEFAULT_PLANNER_INPUT.mdeMode,
    mdeValueInput: String(DEFAULT_PLANNER_INPUT.mdeValue * 100),
    confidenceLevel: 0.95,
    power: 0.8,
    tails: DEFAULT_PLANNER_INPUT.tails,
    splitChoice: '50',
    customVariantSharePct: '50',
    dailyVisitors: String(DEFAULT_PLANNER_INPUT.dailyVisitors),
    variantsCount: DEFAULT_PLANNER_INPUT.variantsCount,
    bonferroni: DEFAULT_PLANNER_INPUT.bonferroni,
  };
}

function parseNum(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function resolveVariantShare(choice: SplitChoice, customPctRaw: string): number {
  if (choice === '50') return 0.5;
  if (choice === '20') return 0.2;
  const pct = parseNum(customPctRaw);
  return Number.isFinite(pct) ? pct / 100 : Number.NaN;
}

function fmtPct(lang: AppProps['lang'], fraction: number, digits = 2): string {
  return `${formatNumber(lang, fraction * 100, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

function fmtSignedPct(lang: AppProps['lang'], fraction: number, digits = 2): string {
  const scaled = fraction * 100;
  const sign = scaled > 0 ? '+' : '';
  return `${sign}${formatNumber(lang, scaled, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`;
}

function fmtSignedPp(
  lang: AppProps['lang'],
  fraction: number,
  ppUnit: string,
  digits = 2,
): string {
  const scaled = fraction * 100;
  const sign = scaled > 0 ? '+' : '';
  return `${sign}${formatNumber(lang, scaled, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ${ppUnit}`;
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function fmtDec(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function BellCurveChart({
  lang,
  result,
  ui,
}: {
  lang: AppProps['lang'];
  result: ZTestResult;
  ui: AppProps['ui'];
}) {
  const width = 640;
  const height = 228;
  const padL = 24;
  const padR = 24;
  const padT = 30;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const baseY = padT + plotH;

  const sdA = Math.max(result.seA, result.sePooled * 0.5, 1e-6);
  const sdB = Math.max(result.seB, result.sePooled * 0.5, 1e-6);
  const spanSd = Math.max(sdA, sdB, result.sePooled);
  const xMin = Math.max(0, Math.min(result.rateA, result.rateB) - 3.8 * spanSd);
  const xMax = Math.min(1, Math.max(result.rateA, result.rateB) + 3.8 * spanSd);
  const safeRange = Math.max(xMax - xMin, 1e-6);

  const toX = (val: number) => padL + ((val - xMin) / safeRange) * plotW;

  const peakA = normalPdf(0) / sdA;
  const peakB = normalPdf(0) / sdB;
  const yMax = Math.max(peakA, peakB) * 1.15;
  const toY = (density: number) => baseY - (density / yMax) * plotH;

  const samples = 140;
  const ptsA: Array<{ x: number; y: number; val: number }> = [];
  const ptsB: Array<{ x: number; y: number; val: number }> = [];

  for (let i = 0; i <= samples; i += 1) {
    const val = xMin + (i / samples) * safeRange;
    const dA = normalPdf((val - result.rateA) / sdA) / sdA;
    const dB = normalPdf((val - result.rateB) / sdB) / sdB;
    ptsA.push({ x: toX(val), y: toY(dA), val });
    ptsB.push({ x: toX(val), y: toY(dB), val });
  }

  const linePath = (pts: ReadonlyArray<{ x: number; y: number }>) =>
    pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');

  const areaPath = (pts: ReadonlyArray<{ x: number; y: number }>) =>
    pts.length < 2
      ? ''
      : `${linePath(pts)} L${pts[pts.length - 1].x.toFixed(1)},${baseY.toFixed(1)} L${pts[0].x.toFixed(1)},${baseY.toFixed(1)} Z`;

  const upperCrit = result.criticalUpperRateB;
  const lowerCrit = result.criticalLowerRateB;
  const critUpperPts = ptsA.filter((p) => p.val >= upperCrit);
  const critLowerPts = lowerCrit !== null ? ptsA.filter((p) => p.val <= lowerCrit) : [];

  const tickCount = 5;
  const ticks = Array.from({ length: tickCount }, (_, i) => xMin + (i / (tickCount - 1)) * safeRange);

  const markerAX = toX(result.rateA);
  const markerBX = toX(result.rateB);
  const tooClose = Math.abs(markerAX - markerBX) < 62;
  const labelAY = tooClose ? 13 : 18;
  const labelBY = tooClose ? 25 : 18;

  const variantStroke =
    result.outcome === 'winner_a'
      ? '#dc2626'
      : '#10b981';
  const variantFill =
    result.outcome === 'winner_a'
      ? 'rgba(220, 38, 38, 0.18)'
      : 'rgba(16, 185, 129, 0.20)';

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <h3 style={{ margin: 0, fontSize: '0.95rem' }}>{ui.bellChartTitle}</h3>
      <div style={{ width: '100%', overflow: 'hidden' }}>
        <svg
          role="img"
          aria-label={ui.bellChartAria}
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          {/* Baseline grid */}
          <line
            x1={padL}
            y1={baseY}
            x2={width - padR}
            y2={baseY}
            stroke="currentColor"
            strokeOpacity={0.28}
            strokeWidth={1}
          />
          {ticks.map((t, idx) => {
            const tx = toX(t);
            return (
              <g key={idx}>
                <line
                  x1={tx}
                  y1={padT}
                  x2={tx}
                  y2={baseY + 4}
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeWidth={1}
                />
                <text
                  x={tx}
                  y={height - 10}
                  textAnchor="middle"
                  fill="currentColor"
                  opacity={0.72}
                  fontSize={11}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {fmtPct(lang, t, 2)}
                </text>
              </g>
            );
          })}

          {/* Shaded critical rejection regions under H0 */}
          {critUpperPts.length >= 2 && (
            <path d={areaPath(critUpperPts)} fill="rgba(239, 68, 68, 0.26)" />
          )}
          {critLowerPts.length >= 2 && (
            <path d={areaPath(critLowerPts)} fill="rgba(239, 68, 68, 0.26)" />
          )}

          {/* Control A curve */}
          <path d={areaPath(ptsA)} fill="rgba(59, 130, 246, 0.16)" />
          <path d={linePath(ptsA)} fill="none" stroke="#3b82f6" strokeWidth={2.2} />

          {/* Variant B curve */}
          <path d={areaPath(ptsB)} fill={variantFill} />
          <path d={linePath(ptsB)} fill="none" stroke={variantStroke} strokeWidth={2.2} />

          {/* Critical threshold lines */}
          {upperCrit >= xMin && upperCrit <= xMax && (
            <line
              x1={toX(upperCrit)}
              y1={padT + 4}
              x2={toX(upperCrit)}
              y2={baseY}
              stroke="#ef4444"
              strokeWidth={1.25}
              strokeDasharray="3 3"
            />
          )}
          {lowerCrit !== null && lowerCrit >= xMin && lowerCrit <= xMax && (
            <line
              x1={toX(lowerCrit)}
              y1={padT + 4}
              x2={toX(lowerCrit)}
              y2={baseY}
              stroke="#ef4444"
              strokeWidth={1.25}
              strokeDasharray="3 3"
            />
          )}

          {/* Peak vertical markers */}
          <line
            x1={markerAX}
            y1={padT}
            x2={markerAX}
            y2={baseY}
            stroke="#3b82f6"
            strokeWidth={1.2}
            strokeDasharray="4 3"
            strokeOpacity={0.85}
          />
          <line
            x1={markerBX}
            y1={padT}
            x2={markerBX}
            y2={baseY}
            stroke={variantStroke}
            strokeWidth={1.2}
            strokeDasharray="4 3"
            strokeOpacity={0.85}
          />

          <text
            x={Math.min(Math.max(markerAX, padL + 36), width - padR - 36)}
            y={labelAY}
            textAnchor="middle"
            fill="#3b82f6"
            fontSize={11.5}
            fontWeight={700}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {`A: ${fmtPct(lang, result.rateA, 2)}`}
          </text>
          <text
            x={Math.min(Math.max(markerBX, padL + 36), width - padR - 36)}
            y={labelBY}
            textAnchor="middle"
            fill={variantStroke}
            fontSize={11.5}
            fontWeight={700}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {`B: ${fmtPct(lang, result.rateB, 2)}`}
          </text>
        </svg>
      </div>
      <div
        className="actions meta"
        style={{ gap: '0.85rem', fontSize: '0.8rem', flexWrap: 'wrap' }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              background: '#3b82f6',
              display: 'inline-block',
            }}
          />
          {ui.bellLegendA}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              background: variantStroke,
              display: 'inline-block',
            }}
          />
          {ui.bellLegendB}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            aria-hidden
            style={{
              width: 10,
              height: 10,
              borderRadius: 2,
              background: 'rgba(239, 68, 68, 0.45)',
              display: 'inline-block',
            }}
          />
          {ui.bellLegendCritical}
        </span>
      </div>
    </div>
  );
}

function ForestPlotChart({
  lang,
  result,
  ui,
}: {
  lang: AppProps['lang'];
  result: ZTestResult;
  ui: AppProps['ui'];
}) {
  const width = 640;
  const height = 224;
  const labelW = 104;
  const padR = 26;
  const plotX = labelW;
  const plotW = width - labelW - padR;

  // Sub-axis 1: Wilson CIs for Control A and Variant B
  const rMinRaw = Math.min(result.wilsonA.lower, result.wilsonB.lower);
  const rMaxRaw = Math.max(result.wilsonA.upper, result.wilsonB.upper);
  const rPad = Math.max((rMaxRaw - rMinRaw) * 0.2, 0.002);
  const rMin = Math.max(0, rMinRaw - rPad);
  const rMax = Math.min(1, rMaxRaw + rPad);
  const rSpan = Math.max(rMax - rMin, 1e-6);
  const toRateX = (val: number) => plotX + ((val - rMin) / rSpan) * plotW;

  // Sub-axis 2: Difference CI (B - A) vs zero line
  const dMinRaw = Math.min(0, result.diffInterval.lower);
  const dMaxRaw = Math.max(0, result.diffInterval.upper);
  const dPad = Math.max((dMaxRaw - dMinRaw) * 0.2, 0.002);
  const dMin = dMinRaw - dPad;
  const dMax = dMaxRaw + dPad;
  const dSpan = Math.max(dMax - dMin, 1e-6);
  const toDiffX = (val: number) => plotX + ((val - dMin) / dSpan) * plotW;

  const zeroX = toDiffX(0);
  const diffColor =
    result.diffInterval.lower > 0
      ? '#10b981'
      : result.diffInterval.upper < 0
        ? '#dc2626'
        : '#64748b';

  const rateTicks = [rMin, (rMin + rMax) / 2, rMax];
  const diffTicks = [dMin, 0, dMax];

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <h3 style={{ margin: 0, fontSize: '0.95rem' }}>{ui.forestChartTitle}</h3>
      <div style={{ width: '100%', overflow: 'hidden' }}>
        <svg
          role="img"
          aria-label={ui.forestChartAria}
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          {/* Upper panel title */}
          <text
            x={plotX}
            y={18}
            fill="currentColor"
            opacity={0.75}
            fontSize={11}
            fontWeight={600}
          >
            {ui.forestSubRates}
          </text>

          {/* Upper axis baseline */}
          <line
            x1={plotX}
            y1={88}
            x2={width - padR}
            y2={88}
            stroke="currentColor"
            strokeOpacity={0.22}
            strokeWidth={1}
          />
          {rateTicks.map((t, idx) => (
            <text
              key={idx}
              x={toRateX(t)}
              y={104}
              textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'}
              fill="currentColor"
              opacity={0.68}
              fontSize={10.5}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtPct(lang, t, 2)}
            </text>
          ))}

          {/* Control A row */}
          <text x={labelW - 10} y={47} textAnchor="end" fill="currentColor" fontSize={12}>
            {ui.forestLabelA}
          </text>
          <line
            x1={toRateX(result.wilsonA.lower)}
            y1={43}
            x2={toRateX(result.wilsonA.upper)}
            y2={43}
            stroke="#3b82f6"
            strokeWidth={3.2}
            strokeLinecap="round"
          />
          <line
            x1={toRateX(result.wilsonA.lower)}
            y1={36}
            x2={toRateX(result.wilsonA.lower)}
            y2={50}
            stroke="#3b82f6"
            strokeWidth={2}
          />
          <line
            x1={toRateX(result.wilsonA.upper)}
            y1={36}
            x2={toRateX(result.wilsonA.upper)}
            y2={50}
            stroke="#3b82f6"
            strokeWidth={2}
          />
          <circle cx={toRateX(result.wilsonA.point)} cy={43} r={5} fill="#3b82f6" />

          {/* Variant B row */}
          <text x={labelW - 10} y={73} textAnchor="end" fill="currentColor" fontSize={12}>
            {ui.forestLabelB}
          </text>
          <line
            x1={toRateX(result.wilsonB.lower)}
            y1={69}
            x2={toRateX(result.wilsonB.upper)}
            y2={69}
            stroke="#10b981"
            strokeWidth={3.2}
            strokeLinecap="round"
          />
          <line
            x1={toRateX(result.wilsonB.lower)}
            y1={62}
            x2={toRateX(result.wilsonB.lower)}
            y2={76}
            stroke="#10b981"
            strokeWidth={2}
          />
          <line
            x1={toRateX(result.wilsonB.upper)}
            y1={62}
            x2={toRateX(result.wilsonB.upper)}
            y2={76}
            stroke="#10b981"
            strokeWidth={2}
          />
          <circle cx={toRateX(result.wilsonB.point)} cy={69} r={5} fill="#10b981" />

          {/* Lower panel title */}
          <text
            x={plotX}
            y={134}
            fill="currentColor"
            opacity={0.75}
            fontSize={11}
            fontWeight={600}
          >
            {ui.forestSubLift}
          </text>

          {/* Zero reference line */}
          <line
            x1={zeroX}
            y1={144}
            x2={zeroX}
            y2={192}
            stroke="currentColor"
            strokeOpacity={0.55}
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />

          {/* Lower axis baseline */}
          <line
            x1={plotX}
            y1={192}
            x2={width - padR}
            y2={192}
            stroke="currentColor"
            strokeOpacity={0.22}
            strokeWidth={1}
          />
          {diffTicks.map((t, idx) => (
            <text
              key={idx}
              x={toDiffX(t)}
              y={210}
              textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'}
              fill="currentColor"
              opacity={idx === 1 ? 0.9 : 0.68}
              fontSize={10.5}
              fontWeight={idx === 1 ? 600 : 400}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {idx === 1 ? ui.forestZeroLine : fmtSignedPp(lang, t, ui.ppUnit, 2)}
            </text>
          ))}

          {/* Diff CI bar */}
          <text x={labelW - 10} y={172} textAnchor="end" fill="currentColor" fontSize={12}>
            {ui.forestLabelDiff}
          </text>
          <line
            x1={toDiffX(result.diffInterval.lower)}
            y1={168}
            x2={toDiffX(result.diffInterval.upper)}
            y2={168}
            stroke={diffColor}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <line
            x1={toDiffX(result.diffInterval.lower)}
            y1={159}
            x2={toDiffX(result.diffInterval.lower)}
            y2={177}
            stroke={diffColor}
            strokeWidth={2.2}
          />
          <line
            x1={toDiffX(result.diffInterval.upper)}
            y1={159}
            x2={toDiffX(result.diffInterval.upper)}
            y2={177}
            stroke={diffColor}
            strokeWidth={2.2}
          />
          <circle cx={toDiffX(result.diffInterval.point)} cy={168} r={5.5} fill={diffColor} />
        </svg>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<WorkbenchMode>('analyze');
  const [activePreset, setActivePreset] = useState<PresetId | null>('clearWinner');
  const [analyzeForm, setAnalyzeForm] = useState<AnalyzeFormState>(initialAnalyzeForm);
  const [plannerForm, setPlannerForm] = useState<PlannerFormState>(initialPlannerForm);

  const presetLabels: Record<PresetId, string> = {
    clearWinner: ui.presetClearWinner,
    inconclusiveHero: ui.presetInconclusiveHero,
    srmTrafficBug: ui.presetSrmTrafficBug,
    subtlePricing: ui.presetSubtlePricing,
  };

  const applyPreset = (id: PresetId) => {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setActivePreset(id);
    setAnalyzeForm({
      controlVisitors: String(preset.controlVisitors),
      controlConversions: String(preset.controlConversions),
      variantVisitors: String(preset.variantVisitors),
      variantConversions: String(preset.variantConversions),
      confidenceLevel: preset.confidenceLevel,
      tails: preset.tails,
      splitChoice: preset.expectedVariantShare === 0.5 ? '50' : preset.expectedVariantShare === 0.2 ? '20' : 'custom',
      customVariantSharePct: String(Math.round(preset.expectedVariantShare * 1000) / 10),
    });
  };

  const analyzeResult = useMemo(() => {
    const expectedVariantShare = resolveVariantShare(
      analyzeForm.splitChoice,
      analyzeForm.customVariantSharePct,
    );
    return zTestTwoProportions({
      controlVisitors: parseNum(analyzeForm.controlVisitors),
      controlConversions: parseNum(analyzeForm.controlConversions),
      variantVisitors: parseNum(analyzeForm.variantVisitors),
      variantConversions: parseNum(analyzeForm.variantConversions),
      confidenceLevel: analyzeForm.confidenceLevel,
      tails: analyzeForm.tails,
      expectedVariantShare,
    });
  }, [analyzeForm]);

  const plannerResult = useMemo(() => {
    const baselineRate = parseNum(plannerForm.baselineRatePct) / 100;
    const mdeValue = parseNum(plannerForm.mdeValueInput) / 100;
    const variantShare = resolveVariantShare(
      plannerForm.splitChoice,
      plannerForm.customVariantSharePct,
    );
    return sampleSizePerVariant({
      baselineRate,
      mdeMode: plannerForm.mdeMode,
      mdeValue,
      confidenceLevel: plannerForm.confidenceLevel,
      power: plannerForm.power,
      tails: plannerForm.tails,
      variantShare,
      dailyVisitors: parseNum(plannerForm.dailyVisitors),
      variantsCount: plannerForm.variantsCount,
      bonferroni: plannerForm.bonferroni,
    });
  }, [plannerForm]);

  const powerMatrix = useMemo(() => {
    if (!plannerResult) return [];
    const baselineRate = parseNum(plannerForm.baselineRatePct) / 100;
    const mdeValue = parseNum(plannerForm.mdeValueInput) / 100;
    const variantShare = resolveVariantShare(
      plannerForm.splitChoice,
      plannerForm.customVariantSharePct,
    );
    return POWER_OPTIONS.map((pwr) => ({
      pwr,
      res: sampleSizePerVariant({
        baselineRate,
        mdeMode: plannerForm.mdeMode,
        mdeValue,
        confidenceLevel: plannerForm.confidenceLevel,
        power: pwr,
        tails: plannerForm.tails,
        variantShare,
        dailyVisitors: parseNum(plannerForm.dailyVisitors),
        variantsCount: plannerForm.variantsCount,
        bonferroni: plannerForm.bonferroni,
      }),
    })).filter((entry): entry is { pwr: PowerOption; res: NonNullable<typeof entry.res> } => entry.res !== null);
  }, [plannerForm, plannerResult]);

  const analyzeReadout = useMemo(() => {
    if (!analyzeResult) return '';
    const r = analyzeResult;
    const verdictText =
      r.outcome === 'winner_b'
        ? ui.verdictWinnerB
        : r.outcome === 'winner_a'
          ? ui.verdictWinnerA
          : ui.verdictInconclusive;
    const lines = [
      ui.readoutTitle,
      verdictText,
      `${ui.colControl}: ${fmtInt(lang, r.controlConversions)} / ${fmtInt(lang, r.controlVisitors)} (${fmtPct(lang, r.rateA, 2)})`,
      `${ui.colVariant}: ${fmtInt(lang, r.variantConversions)} / ${fmtInt(lang, r.variantVisitors)} (${fmtPct(lang, r.rateB, 2)})`,
      `${ui.statAbsLift}: ${fmtSignedPp(lang, r.absoluteLift, ui.ppUnit, 2)}`,
      `${ui.statRelLift}: ${r.relativeLift !== null ? fmtSignedPct(lang, r.relativeLift, 2) : ui.naValue}`,
      `${ui.statZScore}: ${fmtDec(lang, r.zScore, 4)}`,
      `${ui.statPValue}: ${formatPValueExact(r.pValue)}`,
      `${ui.statPower}: ${fmtPct(lang, r.achievedPower, 1)}`,
      `${ui.statBayesian}: ${fmtPct(lang, r.bayesian.probBBeatsA, 2)}`,
      `${ui.statExpectedLossB}: ${fmtPct(lang, r.bayesian.expectedLossB, 4)}`,
      `${ui.srmChiLabel}: ${fmtDec(lang, r.srm.chiSquared, 2)} (p = ${r.srm.pValue < 0.0001 ? r.srm.pValue.toExponential(2) : fmtDec(lang, r.srm.pValue, 3)})`,
    ];
    if (r.srm.isMismatch) lines.push(ui.verdictSrmCaution);
    return lines.join('\n');
  }, [analyzeResult, lang, ui]);

  const analyzeCsv = useMemo(() => {
    if (!analyzeResult) return '';
    const r = analyzeResult;
    return buildCsv([
      [ui.csvSectionLabel, ui.csvMetricCol, ui.csvValueCol],
      [ui.csvSummarySection, ui.confidenceLabel, formatPercent(lang, r.confidenceLevel)],
      [ui.csvSummarySection, ui.tailsLabel, r.tails === 'two-sided' ? ui.tailsTwoSided : ui.tailsOneSided],
      [ui.csvSummarySection, `${ui.colControl} - ${ui.visitorsLabel}`, r.controlVisitors],
      [ui.csvSummarySection, `${ui.colControl} - ${ui.conversionsLabel}`, r.controlConversions],
      [ui.csvSummarySection, `${ui.colControl} - ${ui.rowConversionRate}`, `${(r.rateA * 100).toFixed(4)}%`],
      [ui.csvSummarySection, `${ui.colControl} - ${ui.rowWilsonCi}`, `[${(r.wilsonA.lower * 100).toFixed(2)}%, ${(r.wilsonA.upper * 100).toFixed(2)}%]`],
      [ui.csvSummarySection, `${ui.colVariant} - ${ui.visitorsLabel}`, r.variantVisitors],
      [ui.csvSummarySection, `${ui.colVariant} - ${ui.conversionsLabel}`, r.variantConversions],
      [ui.csvSummarySection, `${ui.colVariant} - ${ui.rowConversionRate}`, `${(r.rateB * 100).toFixed(4)}%`],
      [ui.csvSummarySection, `${ui.colVariant} - ${ui.rowWilsonCi}`, `[${(r.wilsonB.lower * 100).toFixed(2)}%, ${(r.wilsonB.upper * 100).toFixed(2)}%]`],
      [ui.csvSummarySection, ui.statAbsLift, `${(r.absoluteLift * 100).toFixed(4)} ${ui.ppUnit}`],
      [ui.csvSummarySection, ui.statRelLift, r.relativeLift !== null ? `${(r.relativeLift * 100).toFixed(4)}%` : ui.naValue],
      [ui.csvSummarySection, ui.rowDiffCi, `[${(r.diffInterval.lower * 100).toFixed(3)} ${ui.ppUnit}, ${(r.diffInterval.upper * 100).toFixed(3)} ${ui.ppUnit}]`],
      [ui.csvSummarySection, ui.statZScore, r.zScore.toFixed(6)],
      [ui.csvSummarySection, ui.statPValue, r.pValue < 0.0001 ? r.pValue.toExponential(4) : r.pValue.toFixed(6)],
      [ui.csvSummarySection, ui.statPower, `${(r.achievedPower * 100).toFixed(2)}%`],
      [ui.csvSummarySection, ui.statBayesian, `${(r.bayesian.probBBeatsA * 100).toFixed(4)}%`],
      [ui.csvSummarySection, ui.statExpectedLossB, `${(r.bayesian.expectedLossB * 100).toFixed(6)} ${ui.ppUnit}`],
      [ui.csvSummarySection, ui.srmChiLabel, r.srm.chiSquared.toFixed(4)],
      [ui.csvSummarySection, `${ui.srmChiLabel} p`, r.srm.pValue < 0.0001 ? r.srm.pValue.toExponential(4) : r.srm.pValue.toFixed(6)],
    ]);
  }, [analyzeResult, lang, ui]);

  const plannerReadout = useMemo(() => {
    if (!plannerResult) return '';
    const p = plannerResult;
    const weekWord = p.estimatedWeeks === 1 ? ui.planWeekSingular : ui.planWeekPlural;
    return [
      ui.plannerReadoutTitle,
      `${ui.baselineRateLabel}: ${fmtPct(lang, p.baselineRate, 2)}`,
      `${ui.planTargetRate}: ${fmtPct(lang, p.targetRate, 2)} (${fmtSignedPct(lang, p.relativeMde, 2)} / ${fmtSignedPp(lang, p.absoluteMde, ui.ppUnit, 2)})`,
      `${ui.confidenceLabel}: ${formatPercent(lang, p.confidenceLevel)} | ${ui.powerLabel}: ${formatPercent(lang, p.power)}`,
      `${ui.planStatControl}: ${fmtInt(lang, p.controlVisitors)}`,
      `${ui.planStatTreatment}: ${fmtInt(lang, p.visitorsPerVariant)}`,
      `${ui.planStatTotal}: ${fmtInt(lang, p.totalSampleSize)}`,
      `${ui.planStatWeeks}: ${fmtInt(lang, p.estimatedWeeks)} ${weekWord} (${fmtInt(lang, p.recommendedDaysFullWeeks)} ${ui.planDaysUnit})`,
    ].join('\n');
  }, [lang, plannerResult, ui]);

  const plannerCsv = useMemo(() => {
    if (!plannerResult) return '';
    const p = plannerResult;
    return buildCsv([
      [ui.csvSectionLabel, ui.csvMetricCol, ui.csvValueCol],
      [ui.csvPlannerSection, ui.baselineRateLabel, `${(p.baselineRate * 100).toFixed(4)}%`],
      [ui.csvPlannerSection, ui.planTargetRate, `${(p.targetRate * 100).toFixed(4)}%`],
      [ui.csvPlannerSection, ui.planMdeSummary, `${(p.relativeMde * 100).toFixed(2)}% / ${(p.absoluteMde * 100).toFixed(3)} ${ui.ppUnit}`],
      [ui.csvPlannerSection, ui.confidenceLabel, formatPercent(lang, p.confidenceLevel)],
      [ui.csvPlannerSection, ui.planAdjustedAlpha, p.alphaAdjusted.toFixed(6)],
      [ui.csvPlannerSection, ui.powerLabel, formatPercent(lang, p.power)],
      [ui.csvPlannerSection, ui.variantsCountLabel, p.variantsCount],
      [ui.csvPlannerSection, ui.planStatControl, p.controlVisitors],
      [ui.csvPlannerSection, ui.planStatTreatment, p.visitorsPerVariant],
      [ui.csvPlannerSection, ui.planStatTotal, p.totalSampleSize],
      [ui.csvPlannerSection, ui.dailyVisitorsLabel, p.dailyVisitors],
      [ui.csvPlannerSection, ui.planDaysRaw, p.estimatedDays],
      [ui.csvPlannerSection, ui.planStatWeeks, p.estimatedWeeks],
      [ui.csvPlannerSection, `${ui.planStatWeeks} (${ui.planDaysUnit})`, p.recommendedDaysFullWeeks],
    ]);
  }, [lang, plannerResult, ui]);

  const srmBannerColor =
    analyzeResult?.srm.severity === 'critical'
      ? { bg: 'rgba(220, 38, 38, 0.12)', border: '#dc2626', fg: '#b91c1c' }
      : analyzeResult?.srm.severity === 'warning'
        ? { bg: 'rgba(217, 119, 6, 0.12)', border: '#d97706', fg: '#b45309' }
        : { bg: 'rgba(16, 185, 129, 0.10)', border: '#10b981', fg: '#047857' };

  const verdictStyle =
    analyzeResult?.outcome === 'winner_b'
      ? { bg: 'rgba(16, 185, 129, 0.12)', border: '#10b981' }
      : analyzeResult?.outcome === 'winner_a'
        ? { bg: 'rgba(220, 38, 38, 0.12)', border: '#dc2626' }
        : { bg: 'rgba(100, 116, 139, 0.12)', border: '#64748b' };

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      {/* Mode Switcher */}
      <div className="actions" role="group" aria-label={ui.modeGroupLabel}>
        <button
          type="button"
          className={mode === 'analyze' ? 'btn primary' : 'btn'}
          aria-pressed={mode === 'analyze'}
          onClick={() => setMode('analyze')}
        >
          <IconWaveSine size={18} aria-hidden />
          {ui.modeAnalyze}
        </button>
        <button
          type="button"
          className={mode === 'plan' ? 'btn primary' : 'btn'}
          aria-pressed={mode === 'plan'}
          onClick={() => setMode('plan')}
        >
          <IconCalculator size={18} aria-hidden />
          {ui.modePlan}
        </button>
      </div>

      {mode === 'analyze' ? (
        <div className="split">
          {/* Left: Inputs */}
          <div className="stack">
            <h2>{ui.inputsHeading}</h2>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.presetsLabel}</span>
              <div className="actions" role="group" aria-label={ui.presetsLabel}>
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="btn"
                    aria-pressed={activePreset === preset.id}
                    onClick={() => applyPreset(preset.id)}
                  >
                    {presetLabels[preset.id]}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <h3 style={{ margin: 0 }}>{ui.controlHeading}</h3>
              <div className="pair">
                <label>
                  {`${ui.controlHeading} — ${ui.visitorsLabel}`}
                  <input
                    type="number"
                    min={1}
                    max={MAX_VISITORS}
                    step={1}
                    value={analyzeForm.controlVisitors}
                    onChange={(e) => {
                      setActivePreset(null);
                      setAnalyzeForm((prev) => ({
                        ...prev,
                        controlVisitors: e.target.value,
                      }));
                    }}
                  />
                </label>
                <label>
                  {`${ui.controlHeading} — ${ui.conversionsLabel}`}
                  <input
                    type="number"
                    min={0}
                    max={MAX_VISITORS}
                    step={1}
                    value={analyzeForm.controlConversions}
                    onChange={(e) => {
                      setActivePreset(null);
                      setAnalyzeForm((prev) => ({
                        ...prev,
                        controlConversions: e.target.value,
                      }));
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="panel stack" style={{ gap: '0.75rem' }}>
              <h3 style={{ margin: 0 }}>{ui.variantHeading}</h3>
              <div className="pair">
                <label>
                  {`${ui.variantHeading} — ${ui.visitorsLabel}`}
                  <input
                    type="number"
                    min={1}
                    max={MAX_VISITORS}
                    step={1}
                    value={analyzeForm.variantVisitors}
                    onChange={(e) => {
                      setActivePreset(null);
                      setAnalyzeForm((prev) => ({
                        ...prev,
                        variantVisitors: e.target.value,
                      }));
                    }}
                  />
                </label>
                <label>
                  {`${ui.variantHeading} — ${ui.conversionsLabel}`}
                  <input
                    type="number"
                    min={0}
                    max={MAX_VISITORS}
                    step={1}
                    value={analyzeForm.variantConversions}
                    onChange={(e) => {
                      setActivePreset(null);
                      setAnalyzeForm((prev) => ({
                        ...prev,
                        variantConversions: e.target.value,
                      }));
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.confidenceLabel}
                <select
                  value={analyzeForm.confidenceLevel}
                  onChange={(e) => {
                    setActivePreset(null);
                    setAnalyzeForm((prev) => ({
                      ...prev,
                      confidenceLevel: Number(e.target.value) as ConfidenceOption,
                    }));
                  }}
                >
                  {CONFIDENCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {formatPercent(lang, opt)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.tailsLabel}
                <select
                  value={analyzeForm.tails}
                  onChange={(e) => {
                    setActivePreset(null);
                    setAnalyzeForm((prev) => ({
                      ...prev,
                      tails: e.target.value as TailMode,
                    }));
                  }}
                >
                  <option value="two-sided">{ui.tailsTwoSided}</option>
                  <option value="one-sided">{ui.tailsOneSided}</option>
                </select>
              </label>
            </div>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <label htmlFor="analyze-split-select">{ui.expectedSplitLabel}</label>
              <div className="pair">
                <select
                  id="analyze-split-select"
                  value={analyzeForm.splitChoice}
                  onChange={(e) => {
                    setActivePreset(null);
                    setAnalyzeForm((prev) => ({
                      ...prev,
                      splitChoice: e.target.value as SplitChoice,
                    }));
                  }}
                >
                  <option value="50">{ui.split5050}</option>
                  <option value="20">{ui.split8020}</option>
                  <option value="custom">{ui.splitCustom}</option>
                </select>
                {analyzeForm.splitChoice === 'custom' && (
                  <label>
                    {ui.customVariantShareLabel}
                    <input
                      type="number"
                      min={1}
                      max={99}
                      step="any"
                      value={analyzeForm.customVariantSharePct}
                      onChange={(e) => {
                        setActivePreset(null);
                        setAnalyzeForm((prev) => ({
                          ...prev,
                          customVariantSharePct: e.target.value,
                        }));
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setActivePreset('clearWinner');
                  setAnalyzeForm(initialAnalyzeForm());
                }}
              >
                <IconRestore size={18} aria-hidden />
                {ui.resetDefaults}
              </button>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.privacyNote}
            </p>
          </div>

          {/* Right: Statistical Readout */}
          <div className="panel stack" style={{ gap: '1rem' }}>
            <h2>{ui.resultsHeading}</h2>

            {analyzeResult ? (
              <div className="stack" aria-live="polite" style={{ gap: '1rem' }}>
                {/* Verdict Banner */}
                <div
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: '0.6rem',
                    background: verdictStyle.bg,
                    borderInlineStart: `4px solid ${verdictStyle.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.25rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
                    {analyzeResult.outcome === 'winner_b' ? (
                      <IconCircleCheck size={20} aria-hidden />
                    ) : analyzeResult.outcome === 'winner_a' ? (
                      <IconAlertTriangle size={20} aria-hidden />
                    ) : (
                      <IconInfoCircle size={20} aria-hidden />
                    )}
                    <span>
                      {analyzeResult.outcome === 'winner_b'
                        ? ui.verdictWinnerB
                        : analyzeResult.outcome === 'winner_a'
                          ? ui.verdictWinnerA
                          : ui.verdictInconclusive}
                    </span>
                  </div>
                  <span className="meta">
                    {`${analyzeResult.isSignificant ? ui.significantLabel : ui.notSignificantLabel} ${formatPercent(lang, analyzeResult.confidenceLevel)} (${ui.alphaPrefix} ${fmtDec(lang, analyzeResult.alpha, 2)})`}
                  </span>
                  {analyzeResult.srm.isMismatch && (
                    <strong style={{ fontSize: '0.85rem' }}>{ui.verdictSrmCaution}</strong>
                  )}
                </div>

                {/* SRM Health Banner */}
                <div
                  role={analyzeResult.srm.isMismatch ? 'alert' : 'status'}
                  style={{
                    padding: '0.7rem 0.9rem',
                    borderRadius: '0.55rem',
                    background: srmBannerColor.bg,
                    border: `1px solid ${srmBannerColor.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.2rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                    {analyzeResult.srm.severity === 'ok' ? (
                      <IconCircleCheck size={17} aria-hidden />
                    ) : (
                      <IconAlertTriangle size={17} aria-hidden />
                    )}
                    <span>
                      {analyzeResult.srm.severity === 'critical'
                        ? ui.srmCriticalTitle
                        : analyzeResult.srm.severity === 'warning'
                          ? ui.srmWarningTitle
                          : ui.srmOkTitle}
                    </span>
                  </div>
                  <span className="meta" dir="ltr">
                    {`${ui.srmDetailPrefix}: ${fmtPct(lang, analyzeResult.srm.actualControlShare, 1)} / ${fmtPct(lang, analyzeResult.srm.actualVariantShare, 1)} (${ui.srmExpectedPrefix} ${fmtPct(lang, analyzeResult.srm.expectedControlShare, 0)} / ${fmtPct(lang, analyzeResult.srm.expectedVariantShare, 0)}) · ${ui.srmChiLabel} = ${fmtDec(lang, analyzeResult.srm.chiSquared, 2)} · p = ${analyzeResult.srm.pValue < 0.0001 ? analyzeResult.srm.pValue.toExponential(2) : fmtDec(lang, analyzeResult.srm.pValue, 3)}`}
                  </span>
                </div>

                {/* Primary KPI Grid */}
                <div className="pair">
                  <div className="stack" style={{ gap: '0.15rem' }}>
                    <span className="meta">{ui.statRelLift}</span>
                    <span className="stat" dir="ltr">
                      {analyzeResult.relativeLift !== null
                        ? fmtSignedPct(lang, analyzeResult.relativeLift, 2)
                        : ui.naValue}
                    </span>
                    <span className="meta" dir="ltr">
                      {`${ui.statAbsLift}: ${fmtSignedPp(lang, analyzeResult.absoluteLift, ui.ppUnit, 2)}`}
                    </span>
                  </div>
                  <div className="stack" style={{ gap: '0.15rem' }}>
                    <span className="meta">{ui.statBayesian}</span>
                    <span className="stat" dir="ltr">
                      {fmtPct(lang, analyzeResult.bayesian.probBBeatsA, 2)}
                    </span>
                    <span className="meta" dir="ltr">
                      {`${ui.statExpectedLossB}: ${fmtPct(lang, analyzeResult.bayesian.expectedLossB, 4)}`}
                    </span>
                  </div>
                </div>

                <div className="pair">
                  <div className="row">
                    <span>{ui.statPValue}</span>
                    <strong dir="ltr">{formatPValueExact(analyzeResult.pValue)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.statZScore}</span>
                    <strong dir="ltr">{fmtDec(lang, analyzeResult.zScore, 4)}</strong>
                  </div>
                </div>

                <div className="pair">
                  <div className="row">
                    <span>{ui.statPower}</span>
                    <strong dir="ltr">{fmtPct(lang, analyzeResult.achievedPower, 1)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.statExpectedLossA}</span>
                    <strong dir="ltr">{fmtPct(lang, analyzeResult.bayesian.expectedLossA, 4)}</strong>
                  </div>
                </div>

                {/* Crisp SVG Visualizations */}
                <div className="stack" style={{ gap: '1rem' }}>
                  <div className="row" style={{ alignItems: 'center' }}>
                    <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <IconActivity size={18} aria-hidden />
                      {ui.chartsHeading}
                    </h3>
                  </div>
                  <BellCurveChart lang={lang} result={analyzeResult} ui={ui} />
                  <ForestPlotChart lang={lang} result={analyzeResult} ui={ui} />
                </div>

                {/* Detailed Table */}
                <div className="stack" style={{ gap: '0.5rem' }}>
                  <h3 style={{ margin: 0 }}>{ui.metricsTableHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colMetric}</th>
                          <th>{ui.colControl}</th>
                          <th>{ui.colVariant}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>{ui.rowConversionRate}</td>
                          <td dir="ltr">{fmtPct(lang, analyzeResult.rateA, 2)}</td>
                          <td dir="ltr">{fmtPct(lang, analyzeResult.rateB, 2)}</td>
                        </tr>
                        <tr>
                          <td>{`${ui.rowWilsonCi} (${formatPercent(lang, analyzeResult.confidenceLevel)})`}</td>
                          <td dir="ltr">
                            {`[${fmtPct(lang, analyzeResult.wilsonA.lower, 2)}, ${fmtPct(lang, analyzeResult.wilsonA.upper, 2)}]`}
                          </td>
                          <td dir="ltr">
                            {`[${fmtPct(lang, analyzeResult.wilsonB.lower, 2)}, ${fmtPct(lang, analyzeResult.wilsonB.upper, 2)}]`}
                          </td>
                        </tr>
                        <tr>
                          <td>{ui.rowStandardError}</td>
                          <td dir="ltr">{fmtPct(lang, analyzeResult.seA, 3)}</td>
                          <td dir="ltr">{fmtPct(lang, analyzeResult.seB, 3)}</td>
                        </tr>
                        <tr>
                          <td>{ui.rowProbBeats}</td>
                          <td dir="ltr">{fmtPct(lang, analyzeResult.bayesian.probABeatsB, 2)}</td>
                          <td dir="ltr">{fmtPct(lang, analyzeResult.bayesian.probBBeatsA, 2)}</td>
                        </tr>
                        <tr>
                          <td>{ui.rowExpectedLoss}</td>
                          <td dir="ltr">{fmtPct(lang, analyzeResult.bayesian.expectedLossA, 4)}</td>
                          <td dir="ltr">{fmtPct(lang, analyzeResult.bayesian.expectedLossB, 4)}</td>
                        </tr>
                        <tr>
                          <td>{ui.rowTrafficShare}</td>
                          <td dir="ltr">{fmtPct(lang, analyzeResult.srm.actualControlShare, 2)}</td>
                          <td dir="ltr">{fmtPct(lang, analyzeResult.srm.actualVariantShare, 2)}</td>
                        </tr>
                        <tr>
                          <td>{ui.rowDiffCi}</td>
                          <td colSpan={2} dir="ltr">
                            {`[${fmtSignedPp(lang, analyzeResult.diffInterval.lower, ui.ppUnit, 2)}, ${fmtSignedPp(lang, analyzeResult.diffInterval.upper, ui.ppUnit, 2)}]`}
                          </td>
                        </tr>
                        <tr>
                          <td>{ui.rowRelLiftCi}</td>
                          <td colSpan={2} dir="ltr">
                            {analyzeResult.relativeLiftInterval
                              ? `[${fmtSignedPct(lang, analyzeResult.relativeLiftInterval.lower, 2)}, ${fmtSignedPct(lang, analyzeResult.relativeLiftInterval.upper, 2)}]`
                              : ui.naValue}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Export Actions */}
                <div className="actions">
                  <Copy common={common} text={analyzeReadout}>
                    {ui.copyReadoutLabel}
                  </Copy>
                  <Download
                    common={common}
                    text={analyzeCsv}
                    name="ab-test-report.csv"
                    type="text/csv"
                  />
                </div>
              </div>
            ) : (
              <p role="alert">{ui.errorAnalyzeInvalid}</p>
            )}
          </div>
        </div>
      ) : (
        /* Sample Size & Duration Planner Mode */
        <div className="split">
          <div className="stack">
            <h2>{ui.plannerInputsHeading}</h2>

            <div className="pair">
              <label>
                {ui.baselineRateLabel}
                <input
                  type="number"
                  min={0.01}
                  max={99.99}
                  step="any"
                  value={plannerForm.baselineRatePct}
                  onChange={(e) =>
                    setPlannerForm((prev) => ({ ...prev, baselineRatePct: e.target.value }))
                  }
                />
              </label>
              <label>
                {ui.mdeModeLabel}
                <select
                  value={plannerForm.mdeMode}
                  onChange={(e) =>
                    setPlannerForm((prev) => ({
                      ...prev,
                      mdeMode: e.target.value as MdeMode,
                      mdeValueInput: e.target.value === 'relative' ? '15' : '0.6',
                    }))
                  }
                >
                  <option value="relative">{ui.mdeRelative}</option>
                  <option value="absolute">{ui.mdeAbsolute}</option>
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {plannerForm.mdeMode === 'relative'
                  ? ui.mdeRelativeValueLabel
                  : ui.mdeAbsoluteValueLabel}
                <input
                  type="number"
                  min={0.01}
                  max={plannerForm.mdeMode === 'relative' ? 500 : 99}
                  step="any"
                  value={plannerForm.mdeValueInput}
                  onChange={(e) =>
                    setPlannerForm((prev) => ({ ...prev, mdeValueInput: e.target.value }))
                  }
                />
              </label>
              <label>
                {ui.dailyVisitorsLabel}
                <input
                  type="number"
                  min={1}
                  max={MAX_DAILY_VISITORS}
                  step={1}
                  value={plannerForm.dailyVisitors}
                  onChange={(e) =>
                    setPlannerForm((prev) => ({ ...prev, dailyVisitors: e.target.value }))
                  }
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.confidenceLabel}
                <select
                  value={plannerForm.confidenceLevel}
                  onChange={(e) =>
                    setPlannerForm((prev) => ({
                      ...prev,
                      confidenceLevel: Number(e.target.value) as ConfidenceOption,
                    }))
                  }
                >
                  {CONFIDENCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {formatPercent(lang, opt)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.powerLabel}
                <select
                  value={plannerForm.power}
                  onChange={(e) =>
                    setPlannerForm((prev) => ({
                      ...prev,
                      power: Number(e.target.value) as PowerOption,
                    }))
                  }
                >
                  {POWER_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {formatPercent(lang, opt)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.tailsLabel}
                <select
                  value={plannerForm.tails}
                  onChange={(e) =>
                    setPlannerForm((prev) => ({ ...prev, tails: e.target.value as TailMode }))
                  }
                >
                  <option value="two-sided">{ui.tailsTwoSided}</option>
                  <option value="one-sided">{ui.tailsOneSided}</option>
                </select>
              </label>
              <label>
                {ui.variantsCountLabel}
                <select
                  value={plannerForm.variantsCount}
                  onChange={(e) => {
                    const next = Math.min(
                      MAX_VARIANTS,
                      Math.max(MIN_VARIANTS, Number(e.target.value)),
                    );
                    setPlannerForm((prev) => ({
                      ...prev,
                      variantsCount: next,
                      bonferroni: next > 2 ? prev.bonferroni : false,
                    }));
                  }}
                >
                  {VARIANT_COUNTS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.expectedSplitLabel}
                <select
                  value={plannerForm.splitChoice}
                  onChange={(e) =>
                    setPlannerForm((prev) => ({
                      ...prev,
                      splitChoice: e.target.value as SplitChoice,
                    }))
                  }
                >
                  <option value="50">{ui.split5050}</option>
                  <option value="20">{ui.split8020}</option>
                  <option value="custom">{ui.splitCustom}</option>
                </select>
              </label>
              {plannerForm.splitChoice === 'custom' && (
                <label>
                  {ui.customVariantShareLabel}
                  <input
                    type="number"
                    min={5}
                    max={95}
                    step="any"
                    value={plannerForm.customVariantSharePct}
                    onChange={(e) =>
                      setPlannerForm((prev) => ({
                        ...prev,
                        customVariantSharePct: e.target.value,
                      }))
                    }
                  />
                </label>
              )}
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <label className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
                <span>{ui.bonferroniLabel}</span>
                <input
                  type="checkbox"
                  checked={plannerForm.bonferroni && plannerForm.variantsCount > 2}
                  disabled={plannerForm.variantsCount <= 2}
                  onChange={(e) =>
                    setPlannerForm((prev) => ({ ...prev, bonferroni: e.target.checked }))
                  }
                />
              </label>
              <span className="meta">
                {plannerForm.variantsCount > 2 ? ui.bonferroniHint : ui.bonferroniInactiveNote}
              </span>
            </div>

            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => setPlannerForm(initialPlannerForm())}
              >
                <IconRestore size={18} aria-hidden />
                {ui.resetDefaults}
              </button>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.privacyNote}
            </p>
          </div>

          <div className="panel stack" style={{ gap: '1rem' }}>
            <h2>{ui.plannerResultsHeading}</h2>

            {plannerResult ? (
              <div className="stack" aria-live="polite" style={{ gap: '1rem' }}>
                <div className="pair">
                  <div className="stack" style={{ gap: '0.15rem' }}>
                    <span className="meta">
                      {plannerResult.controlVisitors === plannerResult.visitorsPerVariant
                        ? ui.planStatPerVariant
                        : ui.planStatTreatment}
                    </span>
                    <span className="stat" dir="ltr">
                      {fmtInt(lang, plannerResult.visitorsPerVariant)}
                    </span>
                    {plannerResult.controlVisitors !== plannerResult.visitorsPerVariant && (
                      <span className="meta" dir="ltr">
                        {`${ui.planStatControl}: ${fmtInt(lang, plannerResult.controlVisitors)}`}
                      </span>
                    )}
                  </div>
                  <div className="stack" style={{ gap: '0.15rem' }}>
                    <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <IconClock size={16} aria-hidden />
                      {ui.planStatWeeks}
                    </span>
                    <span className="stat" dir="ltr">
                      {`${fmtInt(lang, plannerResult.estimatedWeeks)} ${plannerResult.estimatedWeeks === 1 ? ui.planWeekSingular : ui.planWeekPlural}`}
                    </span>
                    <span className="meta" dir="ltr">
                      {`${fmtInt(lang, plannerResult.recommendedDaysFullWeeks)} ${ui.planDaysUnit} (${fmtDec(lang, plannerResult.estimatedDaysExact, 1)} ${ui.planExactDays})`}
                    </span>
                  </div>
                </div>

                <p className="meta" style={{ margin: 0 }}>
                  {ui.planFullWeekNote}
                </p>

                <div className="stack" style={{ gap: '0.45rem' }}>
                  <div className="row">
                    <span>{ui.planStatTotal}</span>
                    <strong dir="ltr">{fmtInt(lang, plannerResult.totalSampleSize)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.planTargetRate}</span>
                    <strong dir="ltr">{fmtPct(lang, plannerResult.targetRate, 2)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.planMdeSummary}</span>
                    <strong dir="ltr">
                      {`${fmtSignedPct(lang, plannerResult.relativeMde, 2)} (${fmtSignedPp(lang, plannerResult.absoluteMde, ui.ppUnit, 2)})`}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.planAdjustedAlpha}</span>
                    <strong dir="ltr">
                      {`${fmtDec(lang, plannerResult.alphaAdjusted, 4)}${plannerResult.bonferroniApplied ? ` · ${ui.bonferroniAppliedBadge}` : ''}`}
                    </strong>
                  </div>
                </div>

                <div className="stack" style={{ gap: '0.5rem' }}>
                  <h3 style={{ margin: 0 }}>{ui.powerMatrixHeading}</h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colPower}</th>
                          <th>{ui.colPerVariant}</th>
                          <th>{ui.colTotalSample}</th>
                          <th>{ui.colDuration}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {powerMatrix.map(({ pwr, res }) => {
                          const wLabel = res.estimatedWeeks === 1 ? ui.planWeekSingular : ui.planWeekPlural;
                          return (
                            <tr
                              key={pwr}
                              style={
                                pwr === plannerForm.power
                                  ? { fontWeight: 700, background: 'rgba(59, 130, 246, 0.10)' }
                                  : undefined
                              }
                            >
                              <td dir="ltr">{formatPercent(lang, pwr)}</td>
                              <td dir="ltr">{fmtInt(lang, res.visitorsPerVariant)}</td>
                              <td dir="ltr">{fmtInt(lang, res.totalSampleSize)}</td>
                              <td dir="ltr">
                                {`${fmtInt(lang, res.estimatedWeeks)} ${wLabel} (${fmtInt(lang, res.recommendedDaysFullWeeks)} ${ui.planDaysUnit})`}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="actions">
                  <Copy common={common} text={plannerReadout}>
                    {ui.copyReadoutLabel}
                  </Copy>
                  <Download
                    common={common}
                    text={plannerCsv}
                    name="ab-test-sample-size-plan.csv"
                    type="text/csv"
                  />
                </div>
              </div>
            ) : (
              <p role="alert">{ui.errorPlannerInvalid}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
