import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconCircleCheck,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildLadderCsv,
  buildLadderTsv,
  buildRatioLadder,
  compareRatios,
  divideByRatio,
  formatPlainDecimal,
  PRESET_ORDER,
  PRESETS,
  simplifyRatio,
  solveProportion,
  TERM_KEYS,
  type AlgebraStep,
  type AppMode,
  type DividerResult,
  type InputErrorCode,
  type PresetId,
  type ProportionSolvedResult,
  type ProportionVerifiedResult,
  type RoundingOption,
  type SolveStepKind,
  type TargetMode,
  type TermKey,
} from './proportion';

const PALETTE: readonly string[] = [
  '#2563eb',
  '#16a34a',
  '#d97706',
  '#9333ea',
  '#e11d48',
  '#0891b2',
  '#65a30d',
  '#c026d3',
  '#ea580c',
  '#4f46e5',
  '#0d9488',
  '#b45309',
];

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'screen-16-9': 'presetScreen169',
  'concrete-1-2-3': 'presetConcrete123',
  'map-1-50000': 'presetMap150k',
  'recipe-5-3': 'presetRecipe53',
  'profit-50-30-20': 'presetProfit503020',
};

const ERROR_KEYS: Record<InputErrorCode, string> = {
  empty: 'errEmpty',
  invalid_number: 'errInvalidNumber',
  out_of_bounds: 'errOutOfBounds',
  too_many_decimals: 'errTooManyDecimals',
  need_three_values: 'errNeedThreeValues',
  division_by_zero: 'errDivisionByZero',
  need_two_terms: 'errNeedTwoTerms',
  too_many_terms: 'errTooManyTerms',
  all_zero: 'errAllZero',
  negative_not_allowed: 'errNegativeNotAllowed',
  invalid_total: 'errInvalidTotal',
  invalid_factor: 'errInvalidFactor',
};

const STEP_LABEL_KEYS: Record<SolveStepKind, string> = {
  setup: 'stepSetup',
  cross_multiply: 'stepCrossMultiply',
  product: 'stepProduct',
  isolate: 'stepIsolate',
  verify: 'stepVerify',
  compare_products: 'stepCompareProducts',
};

const TERM_LABEL_KEYS: Record<TermKey, string> = {
  A: 'termALabel',
  B: 'termBLabel',
  C: 'termCLabel',
  D: 'termDLabel',
};

function fmtNum(lang: AppProps['lang'], value: number, rounding: RoundingOption): string {
  if (!Number.isFinite(value)) return '—';
  const normalized = Math.abs(value) < 1e-12 ? 0 : value;
  if (rounding === 'auto') {
    const abs = Math.abs(normalized);
    const maxFrac = abs >= 1000 ? 2 : abs >= 10 ? 4 : 6;
    return formatNumber(lang, normalized, { maximumFractionDigits: maxFrac });
  }
  const d = Number(rounding);
  return formatNumber(lang, normalized, {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

function fmtFixed(lang: AppProps['lang'], value: number, decimals: number): string {
  if (!Number.isFinite(value)) return '—';
  const normalized = Math.abs(value) < 1e-12 ? 0 : value;
  return formatNumber(lang, normalized, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtExactPct(lang: AppProps['lang'], fraction: number): string {
  if (!Number.isFinite(fraction)) return '—';
  const roundedWhole = Math.abs(fraction * 100 - Math.round(fraction * 100)) < 0.01;
  if (roundedWhole) return formatPercent(lang, fraction);
  return formatNumber(lang, fraction, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

function ProportionalCompareSvg({
  a,
  b,
  c,
  d,
  unknown,
  lang,
  rounding,
  ui,
}: {
  a: number;
  b: number;
  c: number;
  d: number;
  unknown: TermKey | null;
  lang: AppProps['lang'];
  rounding: RoundingOption;
  ui: Record<string, string>;
}) {
  const width = 560;
  const height = 132;
  const padX = 16;
  const barW = width - padX * 2;
  const barH = 26;

  const leftA = Math.abs(a);
  const leftB = Math.abs(b);
  const leftSum = leftA + leftB;
  const leftAW = leftSum > 0 ? (leftA / leftSum) * barW : barW / 2;
  const leftBW = leftSum > 0 ? (leftB / leftSum) * barW : barW / 2;

  const rightC = Math.abs(c);
  const rightD = Math.abs(d);
  const rightSum = rightC + rightD;
  const rightCW = rightSum > 0 ? (rightC / rightSum) * barW : barW / 2;
  const rightDW = rightSum > 0 ? (rightD / rightSum) * barW : barW / 2;

  const hasNeg = a < 0 || b < 0 || c < 0 || d < 0;

  return (
    <div className="stack" style={{ gap: '0.45rem' }}>
      <svg
        role="img"
        aria-label={ui.visualBarAria}
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', direction: 'ltr' }}
      >
        <text x={padX} y={18} fontSize={12} fontWeight={600} fill="currentColor" opacity={0.8}>
          {ui.visualBarLeft}
        </text>
        <text
          x={width - padX}
          y={18}
          fontSize={12}
          textAnchor="end"
          fill="currentColor"
          opacity={0.75}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`A=${fmtNum(lang, a, rounding)}  :  B=${fmtNum(lang, b, rounding)}`}
        </text>
        <rect x={padX} y={26} width={Math.max(2, leftAW)} height={barH} rx={6} fill={unknown === 'A' ? '#f59e0b' : '#2563eb'} />
        <rect x={padX + leftAW + 2} y={26} width={Math.max(2, leftBW - 2)} height={barH} rx={6} fill={unknown === 'B' ? '#f59e0b' : '#16a34a'} />
        {leftAW > 56 && (
          <text
            x={padX + leftAW / 2}
            y={43}
            fontSize={11}
            fontWeight={700}
            textAnchor="middle"
            fill="#ffffff"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {leftSum > 0 ? formatPercent(lang, leftA / leftSum) : '0%'}
          </text>
        )}
        {leftBW > 56 && (
          <text
            x={padX + leftAW + leftBW / 2}
            y={43}
            fontSize={11}
            fontWeight={700}
            textAnchor="middle"
            fill="#ffffff"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {leftSum > 0 ? formatPercent(lang, leftB / leftSum) : '0%'}
          </text>
        )}

        <text x={padX} y={84} fontSize={12} fontWeight={600} fill="currentColor" opacity={0.8}>
          {ui.visualBarRight}
        </text>
        <text
          x={width - padX}
          y={84}
          fontSize={12}
          textAnchor="end"
          fill="currentColor"
          opacity={0.75}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`C=${fmtNum(lang, c, rounding)}  :  D=${fmtNum(lang, d, rounding)}`}
        </text>
        <rect x={padX} y={92} width={Math.max(2, rightCW)} height={barH} rx={6} fill={unknown === 'C' ? '#f59e0b' : '#3b82f6'} />
        <rect x={padX + rightCW + 2} y={92} width={Math.max(2, rightDW - 2)} height={barH} rx={6} fill={unknown === 'D' ? '#f59e0b' : '#22c55e'} />
        {rightCW > 56 && (
          <text
            x={padX + rightCW / 2}
            y={109}
            fontSize={11}
            fontWeight={700}
            textAnchor="middle"
            fill="#ffffff"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {rightSum > 0 ? formatPercent(lang, rightC / rightSum) : '0%'}
          </text>
        )}
        {rightDW > 56 && (
          <text
            x={padX + rightCW + rightDW / 2}
            y={109}
            fontSize={11}
            fontWeight={700}
            textAnchor="middle"
            fill="#ffffff"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {rightSum > 0 ? formatPercent(lang, rightD / rightSum) : '0%'}
          </text>
        )}
      </svg>
      {hasNeg && <p className="meta" style={{ margin: 0 }}>{ui.visualBarNoteNeg}</p>}
    </div>
  );
}

function StackedShareSvg({
  segments,
  ariaLabel,
  lang,
}: {
  segments: Array<{ label: string; fraction: number; color: string }>;
  ariaLabel: string;
  lang: AppProps['lang'];
}) {
  const width = 560;
  const height = 40;
  const innerW = width;
  let cursor = 0;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 8, overflow: 'hidden', direction: 'ltr' }}
    >
      {segments.map((seg, i) => {
        const w = Math.max(0, seg.fraction * innerW);
        const x = cursor;
        cursor += w;
        return (
          <g key={`${seg.label}-${i}`}>
            <rect x={x} y={0} width={Math.max(i === segments.length - 1 ? innerW - x : w, 0)} height={height} fill={seg.color} />
            {w >= 54 && (
              <text
                x={x + w / 2}
                y={25}
                fontSize={12}
                fontWeight={700}
                textAnchor="middle"
                fill="#ffffff"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatPercent(lang, seg.fraction)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const baseId = useId();

  const [mode, setMode] = useState<AppMode>('solve');
  const [activePreset, setActivePreset] = useState<PresetId | null>('screen-16-9');
  const [rounding, setRounding] = useState<RoundingOption>('auto');

  // Mode 1: Proportion Solver
  const initPreset = PRESETS['screen-16-9'];
  const [propInputs, setPropInputs] = useState<Record<TermKey, string>>({
    A: initPreset.proportion.a,
    B: initPreset.proportion.b,
    C: initPreset.proportion.c,
    D: initPreset.proportion.d,
  });
  const [target, setTarget] = useState<TargetMode>(initPreset.proportion.target);

  // Mode 2: Simplify & Compare
  const [simplifyTerms, setSimplifyTerms] = useState<string[]>([...initPreset.simplify.terms]);
  const [quickPaste, setQuickPaste] = useState<string>('');
  const [compareInputs, setCompareInputs] = useState<Record<TermKey, string>>({
    A: initPreset.simplify.compareA,
    B: initPreset.simplify.compareB,
    C: initPreset.simplify.compareC,
    D: initPreset.simplify.compareD,
  });

  // Mode 3: Part-to-Whole Divider
  const [divideTotal, setDivideTotal] = useState<string>(initPreset.divide.total);
  const [divideDecimals, setDivideDecimals] = useState<number>(initPreset.divide.decimals);
  const [divideParts, setDivideParts] = useState<Array<{ label: string; valueRaw: string }>>(
    initPreset.divide.partValues.map((v, i) => ({
      label: initPreset.divide.partLabels[i] ?? String(i + 1),
      valueRaw: v,
    })),
  );

  // Mode 4: Ratio Ladder
  const [ladderTerms, setLadderTerms] = useState<string[]>([...initPreset.ladder.terms]);
  const [customFactor, setCustomFactor] = useState<string>(initPreset.ladder.customFactor);

  const applyPreset = (id: PresetId) => {
    const p = PRESETS[id];
    setActivePreset(id);
    setPropInputs({ A: p.proportion.a, B: p.proportion.b, C: p.proportion.c, D: p.proportion.d });
    setTarget(p.proportion.target);
    setSimplifyTerms([...p.simplify.terms]);
    setCompareInputs({
      A: p.simplify.compareA,
      B: p.simplify.compareB,
      C: p.simplify.compareC,
      D: p.simplify.compareD,
    });
    setDivideTotal(p.divide.total);
    setDivideDecimals(p.divide.decimals);
    setDivideParts(
      p.divide.partValues.map((v, i) => ({
        label: p.divide.partLabels[i] ?? String(i + 1),
        valueRaw: v,
      })),
    );
    setLadderTerms([...p.ladder.terms]);
    setCustomFactor(p.ladder.customFactor);
  };

  const resetAll = () => applyPreset('screen-16-9');

  const propResult = useMemo(
    () => solveProportion(propInputs, target, rounding),
    [propInputs, target, rounding],
  );

  const simplifyResult = useMemo(
    () => simplifyRatio(simplifyTerms, rounding),
    [simplifyTerms, rounding],
  );

  const compareResult = useMemo(
    () => compareRatios(compareInputs.A, compareInputs.B, compareInputs.C, compareInputs.D),
    [compareInputs],
  );

  const divideResult = useMemo(
    () => divideByRatio(divideTotal, divideParts, divideDecimals),
    [divideTotal, divideParts, divideDecimals],
  );

  const ladderResult = useMemo(
    () => buildRatioLadder(ladderTerms, customFactor, rounding),
    [ladderTerms, customFactor, rounding],
  );

  const errorText = (code: InputErrorCode): string => ui[ERROR_KEYS[code]] ?? ui.errInvalidNumber;

  const solveCopyText = useMemo(() => {
    if (!propResult.ok) return '';
    const d = propResult.data;
    if (d.kind === 'solved') {
      const ratioLine = `${fmtNum(lang, d.terms.A.num, rounding)} : ${fmtNum(lang, d.terms.B.num, rounding)} = ${fmtNum(lang, d.terms.C.num, rounding)} : ${fmtNum(lang, d.terms.D.num, rounding)}`;
      return `${d.unknown} = ${d.solvedFraction} (${fmtNum(lang, d.solvedNum, rounding)})\n${ratioLine}`;
    }
    const status = d.isEqual ? ui.verifiedTrue : ui.verifiedFalse;
    return `${status}\nAD = ${fmtNum(lang, d.adNum, rounding)}, BC = ${fmtNum(lang, d.bcNum, rounding)}`;
  }, [propResult, lang, rounding, ui]);

  const simplifyCopyText = useMemo(() => {
    if (!simplifyResult.ok) return '';
    return simplifyResult.data.simplifiedLabel;
  }, [simplifyResult]);

  const divideCopyText = useMemo(() => {
    if (!divideResult.ok) return '';
    const d: DividerResult = divideResult.data;
    const lines = d.shares.map(
      (s) => `${s.label}\t${formatPlainDecimal(s.weightNum, 'auto')}\t${s.roundedShare.toFixed(d.decimals)}\t${fmtExactPct(lang, s.fractionOfWhole)}`,
    );
    return lines.join('\n');
  }, [divideResult, lang]);

  const divideCsvText = useMemo(() => {
    if (!divideResult.ok) return '';
    const d: DividerResult = divideResult.data;
    const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
    const header = [ui.colLabel, ui.colWeight, ui.colExactShare, ui.colRoundedShare, ui.colAdjustment, ui.colShare]
      .map(esc)
      .join(',');
    const rows = d.shares.map((s) =>
      [
        s.label,
        formatPlainDecimal(s.weightNum, 'auto'),
        s.exactShare.toFixed(Math.max(d.decimals + 2, 4)),
        s.roundedShare.toFixed(d.decimals),
        s.adjustment.toFixed(d.decimals),
        (s.fractionOfWhole * 100).toFixed(2) + '%',
      ]
        .map(esc)
        .join(','),
    );
    return [header, ...rows].join('\n');
  }, [divideResult, ui]);

  const ladderTsvText = useMemo(() => {
    if (!ladderResult.ok) return '';
    return buildLadderTsv(ladderResult.data);
  }, [ladderResult]);

  const ladderCsvText = useMemo(() => {
    if (!ladderResult.ok) return '';
    return buildLadderCsv(ladderResult.data);
  }, [ladderResult]);

  const handleApplyPaste = () => {
    const tokens = quickPaste
      .split(/[:;,/\s]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (tokens.length >= BOUNDS.minTerms) {
      setSimplifyTerms(tokens.slice(0, BOUNDS.maxTerms));
      setActivePreset(null);
    }
  };

  const tabItems: Array<{ id: AppMode; label: string; Icon: typeof IconCalculator }> = [
    { id: 'solve', label: ui.tabSolve, Icon: IconCalculator },
    { id: 'simplify', label: ui.tabSimplify, Icon: IconAdjustments },
    { id: 'divide', label: ui.tabDivide, Icon: IconArrowsExchange },
    { id: 'ladder', label: ui.tabLadder, Icon: IconTable },
  ];

  const solvedData: ProportionSolvedResult | null =
    propResult.ok && propResult.data.kind === 'solved' ? propResult.data : null;
  const verifiedData: ProportionVerifiedResult | null =
    propResult.ok && propResult.data.kind === 'verified' ? propResult.data : null;

  return (
    <div className="stack" dir={dir} style={{ gap: '1rem' }}>
      {/* Top Presets & Rounding Bar */}
      <section className="panel stack" style={{ gap: '0.75rem' }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
            <IconSparkles size={17} aria-hidden />
            <span className="meta" style={{ fontWeight: 600 }}>{ui.presetsLabel}</span>
          </div>
          <div className="row" style={{ gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <label htmlFor={`${baseId}-rounding`} className="meta" style={{ margin: 0 }}>
              {ui.roundingLabel}
            </label>
            <select
              id={`${baseId}-rounding`}
              value={rounding}
              onChange={(e) => setRounding(e.target.value as RoundingOption)}
              style={{ width: 'auto', minWidth: '8.5rem' }}
            >
              <option value="auto">{ui.roundAuto}</option>
              <option value="0">{ui.round0}</option>
              <option value="1">{ui.round1}</option>
              <option value="2">{ui.round2}</option>
              <option value="3">{ui.round3}</option>
              <option value="4">{ui.round4}</option>
              <option value="6">{ui.round6}</option>
            </select>
            <button type="button" className="btn" onClick={resetAll}>
              <IconRefresh size={16} aria-hidden />
              {common.reset}
            </button>
          </div>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
          {PRESET_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={activePreset === id ? 'btn primary' : 'btn'}
              onClick={() => applyPreset(id)}
              style={{ fontSize: '0.86rem', padding: '0.38rem 0.72rem' }}
            >
              {ui[PRESET_LABEL_KEYS[id]]}
            </button>
          ))}
        </div>
      </section>

      {/* Mode Tabs */}
      <div
        role="tablist"
        aria-label={ui.modeTabsAria}
        className="actions"
        style={{ flexWrap: 'wrap', gap: '0.45rem' }}
      >
        {tabItems.map(({ id, label, Icon }) => {
          const selected = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              className={selected ? 'btn primary' : 'btn'}
              onClick={() => setMode(id)}
            >
              <Icon size={17} aria-hidden />
              {label}
            </button>
          );
        })}
      </div>

      {/* MODE 1: PROPORTION SOLVER */}
      {mode === 'solve' && (
        <div className="split">
          <section className="panel stack" style={{ gap: '0.85rem' }}>
            <div className="stack" style={{ gap: '0.25rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.solveCardTitle}</h2>
              <p className="meta" style={{ margin: 0 }}>{ui.solveHint}</p>
            </div>

            <label className="stack" style={{ gap: '0.25rem' }}>
              <span>{ui.targetLabel}</span>
              <select
                value={target}
                onChange={(e) => setTarget(e.target.value as TargetMode)}
              >
                <option value="auto">{ui.targetAuto}</option>
                <option value="A">{ui.targetA}</option>
                <option value="B">{ui.targetB}</option>
                <option value="C">{ui.targetC}</option>
                <option value="D">{ui.targetD}</option>
              </select>
            </label>

            <div className="pair" style={{ gap: '0.75rem' }}>
              {TERM_KEYS.map((key) => {
                const isForcedUnknown = target === key;
                const isSolvedUnknown = solvedData?.unknown === key;
                const isErrField = !propResult.ok && propResult.field === key;
                return (
                  <label key={key} className="stack" style={{ gap: '0.25rem' }}>
                    <span className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{ui[TERM_LABEL_KEYS[key]]}</strong>
                      {(isForcedUnknown || isSolvedUnknown) && (
                        <span className="meta" style={{ color: '#d97706', fontWeight: 700 }}>
                          {ui.unknownBadge}
                        </span>
                      )}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      disabled={isForcedUnknown}
                      value={isForcedUnknown ? '' : propInputs[key]}
                      placeholder={isForcedUnknown ? '?' : ui.termPlaceholder}
                      aria-invalid={isErrField ? true : undefined}
                      onChange={(e) => {
                        setActivePreset(null);
                        setPropInputs((prev) => ({ ...prev, [key]: e.target.value }));
                      }}
                      style={{
                        direction: 'ltr',
                        fontVariantNumeric: 'tabular-nums',
                        borderColor: isErrField ? '#dc2626' : isSolvedUnknown ? '#d97706' : undefined,
                      }}
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setActivePreset(null);
                        setTarget('auto');
                        setPropInputs((prev) => ({ ...prev, [key]: '' }));
                      }}
                      style={{ alignSelf: 'flex-start', fontSize: '0.78rem', padding: '0.2rem 0.55rem' }}
                    >
                      {ui.clearFieldBtn}
                    </button>
                  </label>
                );
              })}
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setActivePreset(null);
                  setPropInputs((prev) => ({ A: prev.C, B: prev.D, C: prev.A, D: prev.B }));
                }}
              >
                <IconArrowsExchange size={16} aria-hidden />
                {ui.swapRatiosBtn}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setActivePreset(null);
                  setPropInputs((prev) => ({ A: prev.B, B: prev.A, C: prev.D, D: prev.C }));
                }}
              >
                <IconRefresh size={16} aria-hidden />
                {ui.invertRatiosBtn}
              </button>
            </div>

            {!propResult.ok && (
              <div role="alert" className="panel row" style={{ gap: '0.55rem', borderColor: '#dc2626', color: '#dc2626' }}>
                <IconAlertTriangle size={18} aria-hidden />
                <span>{errorText(propResult.error)}</span>
              </div>
            )}
          </section>

          <section className="panel stack" style={{ gap: '0.9rem' }}>
            {solvedData && (
              <>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
                    {ui.solveResultTitle}: {solvedData.unknown}
                  </h2>
                  {solvedData.isExactInt && (
                    <span className="meta" style={{ color: '#16a34a', fontWeight: 700 }}>
                      {ui.exactIntegerTag}
                    </span>
                  )}
                </div>

                <div className="pair" style={{ gap: '0.65rem' }}>
                  <div className="stat">
                    <span className="meta">{ui.decimalValueLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.65rem' }}>
                      {fmtNum(lang, solvedData.solvedNum, rounding)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.exactFractionLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.45rem' }}>
                      {solvedData.solvedFraction}
                    </strong>
                  </div>
                </div>

                <div className="pair" style={{ gap: '0.65rem' }}>
                  <div className="stat">
                    <span className="meta">{ui.crossProductLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, solvedData.crossProductNum, rounding)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.scaleFactorLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {solvedData.scaleFactorNum !== null ? `×${fmtNum(lang, solvedData.scaleFactorNum, rounding)}` : ui.undefinedValue}
                    </strong>
                  </div>
                </div>

                <div className="stack" style={{ gap: '0.45rem' }}>
                  <h3 style={{ margin: 0, fontSize: '0.98rem' }}>{ui.algebraStepsTitle}</h3>
                  <ol className="stack" style={{ gap: '0.45rem', margin: 0, paddingInlineStart: '1.25rem' }}>
                    {solvedData.steps.map((step: AlgebraStep, idx: number) => (
                      <li key={`${step.kind}-${idx}`} className="stack" style={{ gap: '0.2rem' }}>
                        <span className="meta" style={{ fontWeight: 600 }}>
                          {ui[STEP_LABEL_KEYS[step.kind]]}
                        </span>
                        <code className="output" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', display: 'block' }}>
                          {step.equation}
                        </code>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="stack" style={{ gap: '0.4rem' }}>
                  <h3 style={{ margin: 0, fontSize: '0.98rem' }}>{ui.visualBarTitle}</h3>
                  <ProportionalCompareSvg
                    a={solvedData.terms.A.num}
                    b={solvedData.terms.B.num}
                    c={solvedData.terms.C.num}
                    d={solvedData.terms.D.num}
                    unknown={solvedData.unknown}
                    lang={lang}
                    rounding={rounding}
                    ui={ui}
                  />
                </div>

                <div className="actions">
                  <Copy text={solveCopyText} common={common}>
                    {ui.copySolveLabel}
                  </Copy>
                </div>
              </>
            )}

            {verifiedData && (
              <>
                <div className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
                  {verifiedData.isEqual ? (
                    <IconCircleCheck size={22} aria-hidden style={{ color: '#16a34a' }} />
                  ) : (
                    <IconAlertTriangle size={22} aria-hidden style={{ color: '#dc2626' }} />
                  )}
                  <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.verifyResultTitle}</h2>
                </div>

                <div
                  className="panel"
                  style={{
                    borderColor: verifiedData.isEqual ? '#16a34a' : '#dc2626',
                    color: verifiedData.isEqual ? '#15803d' : '#b91c1c',
                    fontWeight: 700,
                  }}
                >
                  {verifiedData.isEqual ? ui.verifiedTrue : ui.verifiedFalse}
                </div>

                <div className="pair" style={{ gap: '0.65rem' }}>
                  <div className="stat">
                    <span className="meta">{ui.crossProductADLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, verifiedData.adNum, rounding)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.crossProductBCLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, verifiedData.bcNum, rounding)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.crossDeltaLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, verifiedData.deltaNum, rounding)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.ratioDiffLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {verifiedData.ratioDiffPct !== null ? fmtExactPct(lang, verifiedData.ratioDiffPct) : ui.undefinedValue}
                    </strong>
                  </div>
                </div>

                <div className="pair" style={{ gap: '0.65rem' }}>
                  <div className="stat">
                    <span className="meta">{ui.ratioABLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {verifiedData.ratioABNum !== null ? fmtNum(lang, verifiedData.ratioABNum, rounding) : ui.undefinedValue}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.ratioCDLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {verifiedData.ratioCDNum !== null ? fmtNum(lang, verifiedData.ratioCDNum, rounding) : ui.undefinedValue}
                    </strong>
                  </div>
                </div>

                <ol className="stack" style={{ gap: '0.45rem', margin: 0, paddingInlineStart: '1.25rem' }}>
                  {verifiedData.steps.map((step: AlgebraStep, idx: number) => (
                    <li key={`${step.kind}-${idx}`} className="stack" style={{ gap: '0.2rem' }}>
                      <span className="meta" style={{ fontWeight: 600 }}>
                        {ui[STEP_LABEL_KEYS[step.kind]]}
                      </span>
                      <code className="output" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', display: 'block' }}>
                        {step.equation}
                      </code>
                    </li>
                  ))}
                </ol>

                <ProportionalCompareSvg
                  a={verifiedData.terms.A.num}
                  b={verifiedData.terms.B.num}
                  c={verifiedData.terms.C.num}
                  d={verifiedData.terms.D.num}
                  unknown={null}
                  lang={lang}
                  rounding={rounding}
                  ui={ui}
                />

                <div className="actions">
                  <Copy text={solveCopyText} common={common}>
                    {ui.copySolveLabel}
                  </Copy>
                </div>
              </>
            )}

            {!propResult.ok && (
              <div className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
                <IconInfoCircle size={18} aria-hidden />
                <span className="meta">{ui.solveHint}</span>
              </div>
            )}
          </section>
        </div>
      )}

      {/* MODE 2: SIMPLIFY & COMPARE */}
      {mode === 'simplify' && (
        <div className="stack" style={{ gap: '1rem' }}>
          <div className="split">
            <section className="panel stack" style={{ gap: '0.8rem' }}>
              <div className="stack" style={{ gap: '0.25rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.simplifyCardTitle}</h2>
                <p className="meta" style={{ margin: 0 }}>{ui.simplifyHint}</p>
              </div>

              <div className="stack" style={{ gap: '0.25rem' }}>
                <label htmlFor={`${baseId}-quickpaste`} className="meta">{ui.quickPasteLabel}</label>
                <div className="row" style={{ gap: '0.5rem' }}>
                  <input
                    id={`${baseId}-quickpaste`}
                    type="text"
                    value={quickPaste}
                    placeholder={ui.quickPastePlaceholder}
                    onChange={(e) => setQuickPaste(e.target.value)}
                    style={{ direction: 'ltr', flex: 1 }}
                  />
                  <button type="button" className="btn" onClick={handleApplyPaste}>
                    {ui.applyPasteBtn}
                  </button>
                </div>
              </div>

              <div className="stack" style={{ gap: '0.5rem' }}>
                {simplifyTerms.map((val, idx) => {
                  const isErr = !simplifyResult.ok && simplifyResult.index === idx;
                  return (
                    <div key={idx} className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
                      <span className="meta" style={{ minWidth: '4.2rem', fontWeight: 600 }}>
                        {ui.termIndexLabel} {idx + 1}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={val}
                        placeholder={ui.termPlaceholder}
                        aria-invalid={isErr ? true : undefined}
                        onChange={(e) => {
                          setActivePreset(null);
                          setSimplifyTerms((prev) => prev.map((t, i) => (i === idx ? e.target.value : t)));
                        }}
                        style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', flex: 1, borderColor: isErr ? '#dc2626' : undefined }}
                      />
                      {simplifyTerms.length > BOUNDS.minTerms && (
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.removeTermAria} ${idx + 1}`}
                          onClick={() => {
                            setActivePreset(null);
                            setSimplifyTerms((prev) => prev.filter((_, i) => i !== idx));
                          }}
                        >
                          <IconTrash size={16} aria-hidden />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {simplifyTerms.length < BOUNDS.maxTerms && (
                <button
                  type="button"
                  className="btn"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => {
                    setActivePreset(null);
                    setSimplifyTerms((prev) => [...prev, '1']);
                  }}
                >
                  <IconPlus size={16} aria-hidden />
                  {ui.addTermBtn}
                </button>
              )}

              {!simplifyResult.ok && (
                <div role="alert" className="panel row" style={{ gap: '0.55rem', borderColor: '#dc2626', color: '#dc2626' }}>
                  <IconAlertTriangle size={18} aria-hidden />
                  <span>{errorText(simplifyResult.error)}</span>
                </div>
              )}
            </section>

            <section className="panel stack" style={{ gap: '0.85rem' }}>
              {simplifyResult.ok && (
                <>
                  <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.simplifiedResultTitle}</h2>
                  <div className="stat">
                    <span className="meta">{ui.simplifiedResultTitle}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.65rem' }}>
                      {simplifyResult.data.simplifiedLabel}
                    </strong>
                  </div>

                  <div className="pair" style={{ gap: '0.65rem' }}>
                    <div className="stat">
                      <span className="meta">{ui.scaleMultiplierLabel}</span>
                      <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        ×{simplifyResult.data.scaleMultiplier.toString()}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.gcdValueLabel}</span>
                      <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {simplifyResult.data.gcdValue.toString()}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.unitFirstLabel}</span>
                      <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {simplifyResult.data.unitFirstLabel ?? ui.undefinedValue}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.unitLastLabel}</span>
                      <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {simplifyResult.data.unitLastLabel ?? ui.undefinedValue}
                      </strong>
                    </div>
                  </div>

                  {simplifyResult.data.compositionAvailable ? (
                    <div className="stack" style={{ gap: '0.4rem' }}>
                      <span className="meta" style={{ fontWeight: 600 }}>{ui.compositionTitle}</span>
                      <StackedShareSvg
                        ariaLabel={ui.compositionTitle}
                        lang={lang}
                        segments={simplifyResult.data.terms.map((t, i) => ({
                          label: `${ui.termIndexLabel} ${i + 1}`,
                          fraction: t.fractionOfWhole ?? 0,
                          color: PALETTE[i % PALETTE.length],
                        }))}
                      />
                    </div>
                  ) : (
                    <p className="meta" style={{ margin: 0 }}>{ui.compositionUnavailable}</p>
                  )}

                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.colPart}</th>
                          <th>{ui.colInput}</th>
                          <th>{ui.colScaled}</th>
                          <th>{ui.colSimplified}</th>
                          <th>{ui.colShare}</th>
                        </tr>
                      </thead>
                      <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {simplifyResult.data.terms.map((t, i) => (
                          <tr key={t.index}>
                            <td>
                              <span
                                aria-hidden="true"
                                style={{
                                  display: 'inline-block',
                                  width: 10,
                                  height: 10,
                                  borderRadius: 3,
                                  backgroundColor: PALETTE[i % PALETTE.length],
                                  marginInlineEnd: 6,
                                }}
                              />
                              {ui.termIndexLabel} {t.index + 1}
                            </td>
                            <td dir="ltr">{fmtNum(lang, t.originalNum, rounding)}</td>
                            <td dir="ltr">{t.scaledInt.toString()}</td>
                            <td dir="ltr"><strong>{t.simplifiedInt.toString()}</strong></td>
                            <td dir="ltr">{t.fractionOfWhole !== null ? fmtExactPct(lang, t.fractionOfWhole) : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="actions">
                    <Copy text={simplifyCopyText} common={common}>
                      {ui.copySimplifyLabel}
                    </Copy>
                  </div>
                </>
              )}
            </section>
          </div>

          {/* Side-by-side ratio comparison */}
          <section className="panel stack" style={{ gap: '0.8rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.compareCardTitle}</h2>
            <div className="pair" style={{ gap: '0.9rem' }}>
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta" style={{ fontWeight: 600 }}>{ui.compareLeftLabel} (A : B)</span>
                <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`${ui.compareLeftLabel} A`}
                    value={compareInputs.A}
                    onChange={(e) => setCompareInputs((p) => ({ ...p, A: e.target.value }))}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', flex: 1 }}
                  />
                  <strong>:</strong>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`${ui.compareLeftLabel} B`}
                    value={compareInputs.B}
                    onChange={(e) => setCompareInputs((p) => ({ ...p, B: e.target.value }))}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', flex: 1 }}
                  />
                </div>
              </div>
              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta" style={{ fontWeight: 600 }}>{ui.compareRightLabel} (C : D)</span>
                <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`${ui.compareRightLabel} C`}
                    value={compareInputs.C}
                    onChange={(e) => setCompareInputs((p) => ({ ...p, C: e.target.value }))}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', flex: 1 }}
                  />
                  <strong>:</strong>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`${ui.compareRightLabel} D`}
                    value={compareInputs.D}
                    onChange={(e) => setCompareInputs((p) => ({ ...p, D: e.target.value }))}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', flex: 1 }}
                  />
                </div>
              </div>
            </div>

            {!compareResult.ok ? (
              <div role="alert" className="panel row" style={{ gap: '0.5rem', borderColor: '#dc2626', color: '#dc2626' }}>
                <IconAlertTriangle size={18} aria-hidden />
                <span>{errorText(compareResult.error)}</span>
              </div>
            ) : (
              <div className="stack" style={{ gap: '0.65rem' }}>
                <div className="stat" style={{ textAlign: 'center' }}>
                  <span className="meta">{ui.compareResultTitle}</span>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.35rem' }}>
                    {`${compareResult.data.leftSimplified}  ${compareResult.data.operator}  ${compareResult.data.rightSimplified}`}
                  </strong>
                  <span className="meta">
                    {compareResult.data.operator === '='
                      ? ui.compareEqual
                      : compareResult.data.operator === '<'
                        ? ui.compareLess
                        : ui.compareGreater}
                  </span>
                </div>
                <div className="pair" style={{ gap: '0.6rem' }}>
                  <div className="stat">
                    <span className="meta">{ui.compareLeftDec}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, compareResult.data.leftNum, rounding)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.compareRightDec}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, compareResult.data.rightNum, rounding)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.compareCrossAD}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, compareResult.data.adNum, rounding)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.compareCrossBC}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, compareResult.data.bcNum, rounding)}
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* MODE 3: N-WAY PART-TO-WHOLE DIVIDER */}
      {mode === 'divide' && (
        <div className="split">
          <section className="panel stack" style={{ gap: '0.8rem' }}>
            <div className="stack" style={{ gap: '0.25rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.divideCardTitle}</h2>
              <p className="meta" style={{ margin: 0 }}>{ui.divideHint}</p>
            </div>

            <div className="pair" style={{ gap: '0.65rem' }}>
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.totalAmountLabel}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={divideTotal}
                  placeholder={ui.totalPlaceholder}
                  onChange={(e) => {
                    setActivePreset(null);
                    setDivideTotal(e.target.value);
                  }}
                  style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                />
              </label>
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.divideDecimalsLabel}</span>
                <select
                  value={divideDecimals}
                  onChange={(e) => setDivideDecimals(Number(e.target.value))}
                >
                  <option value={0}>{ui.round0}</option>
                  <option value={1}>{ui.round1}</option>
                  <option value={2}>{ui.round2}</option>
                  <option value={3}>{ui.round3}</option>
                  <option value={4}>{ui.round4}</option>
                </select>
              </label>
            </div>

            <div className="stack" style={{ gap: '0.5rem' }}>
              {divideParts.map((part, idx) => {
                const isErr = !divideResult.ok && divideResult.index === idx;
                return (
                  <div key={idx} className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        backgroundColor: PALETTE[idx % PALETTE.length],
                        flexShrink: 0,
                      }}
                    />
                    <input
                      type="text"
                      value={part.label}
                      placeholder={ui.partLabelPlaceholder}
                      aria-label={`${ui.partLabelPlaceholder} ${idx + 1}`}
                      onChange={(e) =>
                        setDivideParts((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, label: e.target.value } : p)),
                        )
                      }
                      style={{ flex: 1, minWidth: '4rem' }}
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      value={part.valueRaw}
                      placeholder={ui.partWeightPlaceholder}
                      aria-label={`${ui.partWeightPlaceholder} ${idx + 1}`}
                      aria-invalid={isErr ? true : undefined}
                      onChange={(e) => {
                        setActivePreset(null);
                        setDivideParts((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, valueRaw: e.target.value } : p)),
                        );
                      }}
                      style={{
                        direction: 'ltr',
                        fontVariantNumeric: 'tabular-nums',
                        width: '6.5rem',
                        borderColor: isErr ? '#dc2626' : undefined,
                      }}
                    />
                    {divideParts.length > BOUNDS.minTerms && (
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeTermAria} ${idx + 1}`}
                        onClick={() => {
                          setActivePreset(null);
                          setDivideParts((prev) => prev.filter((_, i) => i !== idx));
                        }}
                      >
                        <IconTrash size={16} aria-hidden />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {divideParts.length < BOUNDS.maxTerms && (
              <button
                type="button"
                className="btn"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => {
                  setActivePreset(null);
                  setDivideParts((prev) => [...prev, { label: String(prev.length + 1), valueRaw: '1' }]);
                }}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addPartBtn}
              </button>
            )}

            {!divideResult.ok && (
              <div role="alert" className="panel row" style={{ gap: '0.5rem', borderColor: '#dc2626', color: '#dc2626' }}>
                <IconAlertTriangle size={18} aria-hidden />
                <span>{errorText(divideResult.error)}</span>
              </div>
            )}
          </section>

          <section className="panel stack" style={{ gap: '0.85rem' }}>
            {divideResult.ok && (
              <>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.divideSummaryTitle}</h2>
                  <span
                    className="meta"
                    style={{
                      color: divideResult.data.reconciliationApplied ? '#d97706' : '#16a34a',
                      fontWeight: 700,
                    }}
                  >
                    {divideResult.data.reconciliationApplied ? ui.remainderBadge : ui.remainderExactBadge}
                  </span>
                </div>

                <div className="pair" style={{ gap: '0.65rem' }}>
                  <div className="stat">
                    <span className="meta">{ui.reconciledTotalLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.35rem' }}>
                      {fmtFixed(lang, divideResult.data.totalReconciled, divideResult.data.decimals)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.partsSumLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtNum(lang, divideResult.data.partsSumNum, rounding)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.unitValueLabel}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fmtFixed(lang, divideResult.data.unitValueNum, Math.min(4, divideResult.data.decimals + 2))}
                    </strong>
                  </div>
                </div>

                <div className="stack" style={{ gap: '0.35rem' }}>
                  <span className="meta" style={{ fontWeight: 600 }}>{ui.stackedBarTitle}</span>
                  <StackedShareSvg
                    ariaLabel={ui.stackedBarAria}
                    lang={lang}
                    segments={divideResult.data.shares.map((s, i) => ({
                      label: s.label,
                      fraction: s.fractionOfWhole,
                      color: PALETTE[i % PALETTE.length],
                    }))}
                  />
                </div>

                {divideResult.data.reconciliationApplied && (
                  <p className="meta" style={{ margin: 0 }}>{ui.remainderNote}</p>
                )}

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colLabel}</th>
                        <th>{ui.colWeight}</th>
                        <th>{ui.colExactShare}</th>
                        <th>{ui.colRoundedShare}</th>
                        <th>{ui.colAdjustment}</th>
                        <th>{ui.colShare}</th>
                      </tr>
                    </thead>
                    <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {divideResult.data.shares.map((s, i) => (
                        <tr key={s.index}>
                          <td>
                            <span
                              aria-hidden="true"
                              style={{
                                display: 'inline-block',
                                width: 10,
                                height: 10,
                                borderRadius: 3,
                                backgroundColor: PALETTE[i % PALETTE.length],
                                marginInlineEnd: 6,
                              }}
                            />
                            {s.label}
                          </td>
                          <td dir="ltr">{fmtNum(lang, s.weightNum, 'auto')}</td>
                          <td dir="ltr">{fmtFixed(lang, s.exactShare, Math.min(6, divideResult.data.decimals + 2))}</td>
                          <td dir="ltr"><strong>{fmtFixed(lang, s.roundedShare, divideResult.data.decimals)}</strong></td>
                          <td dir="ltr" style={{ color: s.remainderAdjusted ? '#d97706' : undefined }}>
                            {s.remainderAdjusted ? `+${fmtFixed(lang, s.adjustment, divideResult.data.decimals)}` : '—'}
                          </td>
                          <td dir="ltr">{fmtExactPct(lang, s.fractionOfWhole)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <Copy text={divideCopyText} common={common}>
                    {ui.copyDivideLabel}
                  </Copy>
                  <Download common={common} text={divideCsvText} name="ratio-split.csv" type="text/csv" />
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* MODE 4: EQUIVALENT RATIO LADDER */}
      {mode === 'ladder' && (
        <div className="stack" style={{ gap: '1rem' }}>
          <section className="panel stack" style={{ gap: '0.8rem' }}>
            <div className="stack" style={{ gap: '0.25rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.ladderCardTitle}</h2>
              <p className="meta" style={{ margin: 0 }}>{ui.ladderHint}</p>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>{ui.baseRatioLabel}</span>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                {ladderTerms.map((val, idx) => (
                  <div key={idx} className="row" style={{ gap: '0.3rem', alignItems: 'center' }}>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`${ui.termIndexLabel} ${idx + 1}`}
                      value={val}
                      onChange={(e) => {
                        setActivePreset(null);
                        setLadderTerms((prev) => prev.map((t, i) => (i === idx ? e.target.value : t)));
                      }}
                      style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums', width: '5.5rem' }}
                    />
                    {ladderTerms.length > BOUNDS.minTerms && (
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeTermAria} ${idx + 1}`}
                        onClick={() => {
                          setActivePreset(null);
                          setLadderTerms((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        style={{ padding: '0.35rem 0.45rem' }}
                      >
                        <IconTrash size={14} aria-hidden />
                      </button>
                    )}
                  </div>
                ))}
                {ladderTerms.length < BOUNDS.maxTerms && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setActivePreset(null);
                      setLadderTerms((prev) => [...prev, '1']);
                    }}
                  >
                    <IconPlus size={16} aria-hidden />
                    {ui.addTermBtn}
                  </button>
                )}
              </div>
            </div>

            <label className="stack" style={{ gap: '0.25rem', maxWidth: '16rem' }}>
              <span>{ui.customFactorLabel}</span>
              <input
                type="text"
                inputMode="decimal"
                value={customFactor}
                placeholder={ui.customFactorPlaceholder}
                onChange={(e) => setCustomFactor(e.target.value)}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
              />
            </label>

            {!ladderResult.ok && (
              <div role="alert" className="panel row" style={{ gap: '0.5rem', borderColor: '#dc2626', color: '#dc2626' }}>
                <IconAlertTriangle size={18} aria-hidden />
                <span>{errorText(ladderResult.error)}</span>
              </div>
            )}
          </section>

          {ladderResult.ok && (
            <section className="panel stack" style={{ gap: '0.8rem' }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
                  {ui.ladderTableTitle} ({ladderResult.data.baseLabel})
                </h2>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                  <Copy text={ladderTsvText} common={common}>
                    {ui.copyLadderLabel}
                  </Copy>
                  <Download common={common} text={ladderCsvText} name="ratio-ladder.csv" type="text/csv" />
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colFactor}</th>
                      {ladderResult.data.baseTerms.map((_, i) => (
                        <th key={i}>{`${ui.termIndexLabel} ${i + 1}`}</th>
                      ))}
                      <th>{ui.colSum}</th>
                      <th>{ui.colRatio}</th>
                    </tr>
                  </thead>
                  <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ladderResult.data.rows.map((row) => (
                      <tr
                        key={row.factorLabel}
                        style={row.isCustom ? { backgroundColor: 'rgba(37, 99, 235, 0.08)', fontWeight: 600 } : undefined}
                      >
                        <td dir="ltr">
                          {row.factorLabel}{' '}
                          {row.isCustom && (
                            <span className="meta" style={{ color: '#2563eb', fontWeight: 700 }}>
                              ({ui.customFactorTag})
                            </span>
                          )}
                        </td>
                        {row.terms.map((t, i) => (
                          <td key={i} dir="ltr">{t.formatted}</td>
                        ))}
                        <td dir="ltr">{fmtNum(lang, row.sum, rounding)}</td>
                        <td dir="ltr">
                          <code className="output" dir="ltr" style={{ padding: '0.12rem 0.35rem' }}>
                            {row.formattedRatio}
                          </code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
