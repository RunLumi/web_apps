import { useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconCircleCheck,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  analyzeSegment,
  buildSummaryText,
  clipLineToViewport,
  computeViewport,
  formatPlainDecimal,
  formatPointExact,
  formatRational,
  parseRational,
  parseSectionK,
  PRESET_ORDER,
  PRESETS,
  rToNumber,
  snapToGrid,
  type InputErrorCode,
  type PointN,
  type PointR,
  type PresetId,
  type SectionKind,
  type SegmentAnalysis,
  type Viewport,
} from './coordGeo';

type PlaceMode = 'none' | 'A' | 'B' | 'P';
type RoundingOption = 'auto' | '2' | '3' | '4' | '6';

const SVG_SIZE = 440;
const SVG_PAD = 34;
const PLOT_SIZE = SVG_SIZE - SVG_PAD * 2;

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'radical-demo': 'presetRadicalDemo',
  'classic-345': 'presetClassic345',
  'negative-slope': 'presetNegativeSlope',
  horizontal: 'presetHorizontal',
  vertical: 'presetVertical',
  'origin-diagonal': 'presetOriginDiagonal',
};

const ERROR_KEYS: Record<InputErrorCode, string> = {
  empty: 'errEmpty',
  invalid_number: 'errInvalidNumber',
  out_of_bounds: 'errOutOfBounds',
  too_many_decimals: 'errTooManyDecimals',
  division_by_zero: 'errDivisionByZero',
  invalid_ratio: 'errInvalidRatio',
};

const SECTION_KIND_KEYS: Record<SectionKind, string> = {
  internal: 'sectionInternal',
  midpoint: 'sectionMidpoint',
  atA: 'sectionAtA',
  atB: 'sectionAtB',
  externalA: 'sectionExternalA',
  externalB: 'sectionExternalB',
};

const LTR_NUM_STYLE = {
  direction: 'ltr' as const,
  unicodeBidi: 'isolate' as const,
  fontVariantNumeric: 'tabular-nums' as const,
};

function fmtNum(lang: AppProps['lang'], value: number, rounding: RoundingOption): string {
  if (!Number.isFinite(value)) return '—';
  const clean = Math.abs(value) < 1e-12 ? 0 : value;
  if (rounding === 'auto') {
    return formatNumber(lang, clean, { maximumFractionDigits: 4 });
  }
  const d = Number(rounding);
  return formatNumber(lang, clean, {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

function toSvgX(x: number, vp: Viewport): number {
  const span = vp.maxX - vp.minX || 1;
  return SVG_PAD + ((x - vp.minX) / span) * PLOT_SIZE;
}

function toSvgY(y: number, vp: Viewport): number {
  const span = vp.maxY - vp.minY || 1;
  return SVG_PAD + ((vp.maxY - y) / span) * PLOT_SIZE;
}

function fromClientToMath(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  vp: Viewport,
): PointN {
  const scale = Math.min(rect.width / SVG_SIZE, rect.height / SVG_SIZE) || 1;
  const offsetX = (rect.width - SVG_SIZE * scale) / 2;
  const offsetY = (rect.height - SVG_SIZE * scale) / 2;
  const svgX = (clientX - rect.left - offsetX) / scale;
  const svgY = (clientY - rect.top - offsetY) / scale;
  const x = vp.minX + ((svgX - SVG_PAD) / PLOT_SIZE) * (vp.maxX - vp.minX);
  const y = vp.maxY - ((svgY - SVG_PAD) / PLOT_SIZE) * (vp.maxY - vp.minY);
  return { x, y };
}

function buildGridTicks(minVal: number, maxVal: number, step: number): number[] {
  const ticks: number[] = [];
  if (step <= 0 || !Number.isFinite(step)) return ticks;
  const start = Math.ceil(minVal / step - 1e-9) * step;
  const limit = 30;
  let count = 0;
  for (let v = start; v <= maxVal + step * 1e-6 && count < limit; v += step) {
    const clean = Math.abs(v) < step * 1e-9 ? 0 : Number(v.toFixed(6));
    ticks.push(clean);
    count += 1;
  }
  return ticks;
}

function formatAxisTick(value: number): string {
  if (Math.abs(value) < 1e-9) return '0';
  return formatPlainDecimal(value, 2);
}

function slopeDisplayText(analysis: SegmentAnalysis, ui: Record<string, string>): string {
  if (analysis.slopeKind === 'vertical') return ui.slopeVertical;
  if (analysis.slopeKind === 'horizontal') return ui.slopeHorizontal;
  if (analysis.slopeKind === 'undefined') return ui.slopeUndefined;
  return analysis.slopeText;
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const initialPreset = PRESETS['radical-demo'];
  const [activePreset, setActivePreset] = useState<PresetId | null>('radical-demo');
  const [axRaw, setAxRaw] = useState(initialPreset.ax);
  const [ayRaw, setAyRaw] = useState(initialPreset.ay);
  const [bxRaw, setBxRaw] = useState(initialPreset.bx);
  const [byRaw, setByRaw] = useState(initialPreset.by);
  const [useTestPoint, setUseTestPoint] = useState(true);
  const [pxRaw, setPxRaw] = useState(initialPreset.px ?? '3');
  const [pyRaw, setPyRaw] = useState(initialPreset.py ?? '8');
  const [sectionKRaw, setSectionKRaw] = useState('0.5');
  const [rounding, setRounding] = useState<RoundingOption>('auto');

  const [placeMode, setPlaceMode] = useState<PlaceMode>('none');
  const [showRiseRun, setShowRiseRun] = useState(true);
  const [showPerp, setShowPerp] = useState(true);
  const [showIntercepts, setShowIntercepts] = useState(true);
  const [showExtendedLine, setShowExtendedLine] = useState(true);

  const parsed = useMemo(() => {
    const ax = parseRational(axRaw);
    const ay = parseRational(ayRaw);
    const bx = parseRational(bxRaw);
    const by = parseRational(byRaw);
    const k = parseSectionK(sectionKRaw);
    const px = useTestPoint ? parseRational(pxRaw) : null;
    const py = useTestPoint ? parseRational(pyRaw) : null;

    const errors: {
      ax?: InputErrorCode;
      ay?: InputErrorCode;
      bx?: InputErrorCode;
      by?: InputErrorCode;
      k?: InputErrorCode;
      px?: InputErrorCode;
      py?: InputErrorCode;
    } = {};

    if (!ax.ok) errors.ax = ax.error;
    if (!ay.ok) errors.ay = ay.error;
    if (!bx.ok) errors.bx = bx.error;
    if (!by.ok) errors.by = by.error;
    if (!k.ok) errors.k = k.error;
    if (useTestPoint && px && !px.ok) errors.px = px.error;
    if (useTestPoint && py && !py.ok) errors.py = py.error;

    if (!ax.ok || !ay.ok || !bx.ok || !by.ok) {
      return { errors, analysis: null as SegmentAnalysis | null };
    }

    const a: PointR = { x: ax.value, y: ay.value };
    const b: PointR = { x: bx.value, y: by.value };
    const kVal = k.ok ? k.value : { n: 1n, d: 2n };
    const testPt: PointR | null =
      useTestPoint && px && py && px.ok && py.ok ? { x: px.value, y: py.value } : null;

    return {
      errors,
      analysis: analyzeSegment(a, b, kVal, testPt),
    };
  }, [axRaw, ayRaw, bxRaw, byRaw, sectionKRaw, useTestPoint, pxRaw, pyRaw]);

  const analysis = parsed.analysis;
  const errors = parsed.errors;

  const viewport = useMemo<Viewport>(() => {
    if (!analysis) {
      return { minX: -5, maxX: 5, minY: -5, maxY: 5, step: 1 };
    }
    return computeViewport(analysis, {
      includeTestPoint: useTestPoint && Boolean(analysis.testPoint),
      includeIntercepts: showIntercepts,
    });
  }, [analysis, useTestPoint, showIntercepts]);

  const summaryText = useMemo(() => (analysis ? buildSummaryText(analysis) : ''), [analysis]);

  const gridX = useMemo(
    () => buildGridTicks(viewport.minX, viewport.maxX, viewport.step),
    [viewport.minX, viewport.maxX, viewport.step],
  );
  const gridY = useMemo(
    () => buildGridTicks(viewport.minY, viewport.maxY, viewport.step),
    [viewport.minY, viewport.maxY, viewport.step],
  );

  const extendedSeg = useMemo(
    () => (analysis && analysis.standardForm ? clipLineToViewport(analysis.standardForm, viewport) : null),
    [analysis, viewport],
  );

  const perpSeg = useMemo(
    () =>
      analysis && analysis.perpBisector
        ? clipLineToViewport(analysis.perpBisector.standardForm, viewport)
        : null,
    [analysis, viewport],
  );

  const applyPreset = (id: PresetId) => {
    const p = PRESETS[id];
    setActivePreset(id);
    setAxRaw(p.ax);
    setAyRaw(p.ay);
    setBxRaw(p.bx);
    setByRaw(p.by);
    if (p.px !== undefined && p.py !== undefined) {
      setPxRaw(p.px);
      setPyRaw(p.py);
    }
    setSectionKRaw('0.5');
  };

  const handleSwap = () => {
    setActivePreset(null);
    setAxRaw(bxRaw);
    setAyRaw(byRaw);
    setBxRaw(axRaw);
    setByRaw(ayRaw);
  };

  const handleReset = () => {
    applyPreset('radical-demo');
    setUseTestPoint(true);
    setPlaceMode('none');
    setRounding('auto');
    setShowRiseRun(true);
    setShowPerp(true);
    setShowIntercepts(true);
    setShowExtendedLine(true);
  };

  const placeAtPointer = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (placeMode === 'none') return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mathPt = fromClientToMath(e.clientX, e.clientY, rect, viewport);
    const sx = String(snapToGrid(mathPt.x, viewport.step));
    const sy = String(snapToGrid(mathPt.y, viewport.step));
    setActivePreset(null);
    if (placeMode === 'A') {
      setAxRaw(sx);
      setAyRaw(sy);
    } else if (placeMode === 'B') {
      setBxRaw(sx);
      setByRaw(sy);
    } else if (placeMode === 'P') {
      setUseTestPoint(true);
      setPxRaw(sx);
      setPyRaw(sy);
    }
  };

  const kSliderNum = useMemo(() => {
    const parsedK = parseSectionK(sectionKRaw);
    if (!parsedK.ok) return 0.5;
    return rToNumber(parsedK.value);
  }, [sectionKRaw]);

  const axisXSvg = toSvgX(0, viewport);
  const axisYSvg = toSvgY(0, viewport);
  const showYAxis = viewport.minX <= 0 && viewport.maxX >= 0;
  const showXAxis = viewport.minY <= 0 && viewport.maxY >= 0;

  return (
    <div className="stack" dir={dir}>
      {/* Preset Bar */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconSparkles size={17} aria-hidden="true" />
            {ui.presetsLabel}
          </strong>
          <label className="row" style={{ gap: '0.4rem', fontSize: '0.88rem' }}>
            <span>{ui.roundingLabel}</span>
            <select
              value={rounding}
              onChange={(e) => setRounding(e.target.value as RoundingOption)}
              aria-label={ui.roundingLabel}
            >
              <option value="auto">{ui.roundAuto}</option>
              <option value="2">{ui.round2}</option>
              <option value="3">{ui.round3}</option>
              <option value="4">{ui.round4}</option>
              <option value="6">{ui.round6}</option>
            </select>
          </label>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {PRESET_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={activePreset === id ? 'btn primary' : 'btn'}
              onClick={() => applyPreset(id)}
            >
              {ui[PRESET_LABEL_KEYS[id]]}
            </button>
          ))}
        </div>
      </section>

      {/* Main Split: Inputs left, Interactive Coordinate Plane right */}
      <div className="split">
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
              <IconCalculator size={18} aria-hidden="true" />
              {ui.pointsHeading}
            </h2>
            <div className="actions" style={{ gap: '0.4rem' }}>
              <button type="button" className="btn" onClick={handleSwap}>
                <IconArrowsExchange size={16} aria-hidden="true" />
                {ui.swapPointsBtn}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRefresh size={16} aria-hidden="true" />
                {ui.resetBtn}
              </button>
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.pointFormatHint}
          </p>

          {/* Point A */}
          <fieldset
            className="stack"
            style={{
              border: '1px solid var(--border, #d4d4d8)',
              borderRadius: '0.6rem',
              padding: '0.75rem',
              margin: 0,
            }}
          >
            <legend style={{ paddingInline: '0.35rem', fontWeight: 600 }}>
              <span
                style={{
                  display: 'inline-block',
                  width: 10,
                  height: 10,
                  borderRadius: '999px',
                  background: '#2563eb',
                  marginInlineEnd: '0.4rem',
                  verticalAlign: 'middle',
                }}
              />
              {ui.pointALabel}
            </legend>
            <div className="pair">
              <label htmlFor={`${uid}-ax`}>
                {ui.coordXLabel}
                <input
                  id={`${uid}-ax`}
                  type="text"
                  inputMode="text"
                  value={axRaw}
                  placeholder={ui.coordPlaceholder}
                  style={LTR_NUM_STYLE}
                  aria-invalid={Boolean(errors.ax)}
                  onChange={(e) => {
                    setActivePreset(null);
                    setAxRaw(e.target.value);
                  }}
                />
                {errors.ax && (
                  <span role="alert" style={{ color: '#dc2626', fontSize: '0.82rem' }}>
                    {ui[ERROR_KEYS[errors.ax]]}
                  </span>
                )}
              </label>
              <label htmlFor={`${uid}-ay`}>
                {ui.coordYLabel}
                <input
                  id={`${uid}-ay`}
                  type="text"
                  inputMode="text"
                  value={ayRaw}
                  placeholder={ui.coordPlaceholder}
                  style={LTR_NUM_STYLE}
                  aria-invalid={Boolean(errors.ay)}
                  onChange={(e) => {
                    setActivePreset(null);
                    setAyRaw(e.target.value);
                  }}
                />
                {errors.ay && (
                  <span role="alert" style={{ color: '#dc2626', fontSize: '0.82rem' }}>
                    {ui[ERROR_KEYS[errors.ay]]}
                  </span>
                )}
              </label>
            </div>
          </fieldset>

          {/* Point B */}
          <fieldset
            className="stack"
            style={{
              border: '1px solid var(--border, #d4d4d8)',
              borderRadius: '0.6rem',
              padding: '0.75rem',
              margin: 0,
            }}
          >
            <legend style={{ paddingInline: '0.35rem', fontWeight: 600 }}>
              <span
                style={{
                  display: 'inline-block',
                  width: 10,
                  height: 10,
                  borderRadius: '999px',
                  background: '#e11d48',
                  marginInlineEnd: '0.4rem',
                  verticalAlign: 'middle',
                }}
              />
              {ui.pointBLabel}
            </legend>
            <div className="pair">
              <label htmlFor={`${uid}-bx`}>
                {ui.coordXLabel}
                <input
                  id={`${uid}-bx`}
                  type="text"
                  inputMode="text"
                  value={bxRaw}
                  placeholder={ui.coordPlaceholder}
                  style={LTR_NUM_STYLE}
                  aria-invalid={Boolean(errors.bx)}
                  onChange={(e) => {
                    setActivePreset(null);
                    setBxRaw(e.target.value);
                  }}
                />
                {errors.bx && (
                  <span role="alert" style={{ color: '#dc2626', fontSize: '0.82rem' }}>
                    {ui[ERROR_KEYS[errors.bx]]}
                  </span>
                )}
              </label>
              <label htmlFor={`${uid}-by`}>
                {ui.coordYLabel}
                <input
                  id={`${uid}-by`}
                  type="text"
                  inputMode="text"
                  value={byRaw}
                  placeholder={ui.coordPlaceholder}
                  style={LTR_NUM_STYLE}
                  aria-invalid={Boolean(errors.by)}
                  onChange={(e) => {
                    setActivePreset(null);
                    setByRaw(e.target.value);
                  }}
                />
                {errors.by && (
                  <span role="alert" style={{ color: '#dc2626', fontSize: '0.82rem' }}>
                    {ui[ERROR_KEYS[errors.by]]}
                  </span>
                )}
              </label>
            </div>
          </fieldset>

          {/* Optional Test Point P */}
          <div
            className="stack"
            style={{
              border: '1px solid var(--border, #d4d4d8)',
              borderRadius: '0.6rem',
              padding: '0.75rem',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={useTestPoint}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setUseTestPoint(checked);
                  if (!checked && placeMode === 'P') setPlaceMode('none');
                }}
              />
              <span>{ui.toggleTestPoint}</span>
            </label>
            <p className="meta" style={{ margin: 0, fontSize: '0.84rem' }}>
              {ui.testPointHint}
            </p>
            {useTestPoint && (
              <div className="pair">
                <label htmlFor={`${uid}-px`}>
                  {ui.pointPLabel} ({ui.coordXLabel})
                  <input
                    id={`${uid}-px`}
                    type="text"
                    inputMode="text"
                    value={pxRaw}
                    placeholder={ui.coordPlaceholder}
                    style={LTR_NUM_STYLE}
                    aria-invalid={Boolean(errors.px)}
                    onChange={(e) => setPxRaw(e.target.value)}
                  />
                  {errors.px && (
                    <span role="alert" style={{ color: '#dc2626', fontSize: '0.82rem' }}>
                      {ui[ERROR_KEYS[errors.px]]}
                    </span>
                  )}
                </label>
                <label htmlFor={`${uid}-py`}>
                  {ui.pointPLabel} ({ui.coordYLabel})
                  <input
                    id={`${uid}-py`}
                    type="text"
                    inputMode="text"
                    value={pyRaw}
                    placeholder={ui.coordPlaceholder}
                    style={LTR_NUM_STYLE}
                    aria-invalid={Boolean(errors.py)}
                    onChange={(e) => setPyRaw(e.target.value)}
                  />
                  {errors.py && (
                    <span role="alert" style={{ color: '#dc2626', fontSize: '0.82rem' }}>
                      {ui[ERROR_KEYS[errors.py]]}
                    </span>
                  )}
                </label>
              </div>
            )}
          </div>

          {/* Section Ratio Control */}
          <div
            className="stack"
            style={{
              border: '1px solid var(--border, #d4d4d8)',
              borderRadius: '0.6rem',
              padding: '0.75rem',
            }}
          >
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <IconAdjustments size={16} aria-hidden="true" />
                {ui.sectionHeading}
              </strong>
              <button
                type="button"
                className="btn"
                style={{ padding: '0.2rem 0.55rem', fontSize: '0.82rem' }}
                onClick={() => setSectionKRaw('0.5')}
              >
                {ui.sectionSetMidpoint}
              </button>
            </div>
            <label className="range" htmlFor={`${uid}-k-slider`}>
              <span className="row">
                <span>{ui.sectionSliderLabel}</span>
                <strong style={LTR_NUM_STYLE}>k = {formatPlainDecimal(kSliderNum, 2)}</strong>
              </span>
              <input
                id={`${uid}-k-slider`}
                type="range"
                min={-1}
                max={2}
                step={0.05}
                value={kSliderNum}
                onChange={(e) => setSectionKRaw(e.target.value)}
              />
            </label>
            <div className="pair">
              <label htmlFor={`${uid}-k-input`}>
                k
                <input
                  id={`${uid}-k-input`}
                  type="text"
                  inputMode="text"
                  value={sectionKRaw}
                  style={LTR_NUM_STYLE}
                  aria-invalid={Boolean(errors.k)}
                  onChange={(e) => setSectionKRaw(e.target.value)}
                />
                {errors.k && (
                  <span role="alert" style={{ color: '#dc2626', fontSize: '0.82rem' }}>
                    {ui[ERROR_KEYS[errors.k]]}
                  </span>
                )}
              </label>
              {analysis && (
                <div className="stat" style={{ padding: '0.5rem 0.65rem' }}>
                  <span className="meta">{ui.sectionPointLabel}</span>
                  <strong style={LTR_NUM_STYLE}>{formatPointExact(analysis.sectionPoint)}</strong>
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {ui[SECTION_KIND_KEYS[analysis.sectionKind]]} · {ui.sectionRatioLabel}:{' '}
                    <span style={LTR_NUM_STYLE}>{analysis.sectionRatioText}</span>
                  </span>
                </div>
              )}
            </div>
            <p className="meta" style={{ margin: 0, fontSize: '0.8rem' }}>
              {ui.ratioNote}
            </p>
          </div>
        </section>

        {/* Interactive Cartesian Plane SVG */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            <h2 style={{ margin: 0 }}>{ui.planeHeading}</h2>
            <span className="meta" style={{ fontSize: '0.82rem' }}>
              {ui.placeModeLabel}
            </span>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {(['none', 'A', 'B', 'P'] as PlaceMode[]).map((mode) => {
              const label =
                mode === 'none'
                  ? ui.placeNone
                  : mode === 'A'
                    ? ui.placeA
                    : mode === 'B'
                      ? ui.placeB
                      : ui.placeP;
              return (
                <button
                  key={mode}
                  type="button"
                  className={placeMode === mode ? 'btn primary' : 'btn'}
                  style={{ padding: '0.3rem 0.65rem', fontSize: '0.85rem' }}
                  onClick={() => {
                    if (mode === 'P' && !useTestPoint) setUseTestPoint(true);
                    setPlaceMode(mode);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <p className="meta" style={{ margin: 0, fontSize: '0.82rem' }}>
            {ui.placeHint}
          </p>

          <div style={{ width: '100%', maxWidth: '520px', marginInline: 'auto' }}>
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              role="img"
              aria-label={ui.planeAria}
              style={{
                width: '100%',
                height: 'auto',
                display: 'block',
                borderRadius: '0.75rem',
                border: '1px solid var(--border, #d4d4d8)',
                background: 'var(--bg, #ffffff)',
                cursor: placeMode === 'none' ? 'default' : 'crosshair',
                touchAction: placeMode === 'none' ? 'auto' : 'none',
                direction: 'ltr',
              }}
              onPointerDown={(e) => {
                if (placeMode === 'none') return;
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                placeAtPointer(e);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current || placeMode === 'none') return;
                placeAtPointer(e);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
            >
              {/* Plot frame background */}
              <rect
                x={SVG_PAD}
                y={SVG_PAD}
                width={PLOT_SIZE}
                height={PLOT_SIZE}
                fill="#f8fafc"
                stroke="#cbd5e1"
                strokeWidth="1"
              />

              {/* Vertical gridlines */}
              {gridX.map((gx) => {
                const sx = toSvgX(gx, viewport);
                const isMajor = Math.abs(gx) < 1e-9;
                return (
                  <g key={`gx-${gx}`}>
                    <line
                      x1={sx}
                      y1={SVG_PAD}
                      x2={sx}
                      y2={SVG_PAD + PLOT_SIZE}
                      stroke={isMajor ? '#475569' : '#e2e8f0'}
                      strokeWidth={isMajor ? '1.6' : '1'}
                    />
                    <text
                      x={sx}
                      y={SVG_PAD + PLOT_SIZE + 14}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#64748b"
                      style={LTR_NUM_STYLE}
                    >
                      {formatAxisTick(gx)}
                    </text>
                  </g>
                );
              })}

              {/* Horizontal gridlines */}
              {gridY.map((gy) => {
                const sy = toSvgY(gy, viewport);
                const isMajor = Math.abs(gy) < 1e-9;
                return (
                  <g key={`gy-${gy}`}>
                    <line
                      x1={SVG_PAD}
                      y1={sy}
                      x2={SVG_PAD + PLOT_SIZE}
                      y2={sy}
                      stroke={isMajor ? '#475569' : '#e2e8f0'}
                      strokeWidth={isMajor ? '1.6' : '1'}
                    />
                    <text
                      x={SVG_PAD - 6}
                      y={sy + 3}
                      textAnchor="end"
                      fontSize="10"
                      fill="#64748b"
                      style={LTR_NUM_STYLE}
                    >
                      {formatAxisTick(gy)}
                    </text>
                  </g>
                );
              })}

              {/* Axis labels */}
              {showXAxis && (
                <text
                  x={SVG_PAD + PLOT_SIZE + 12}
                  y={axisYSvg + 4}
                  fontSize="11"
                  fontWeight="700"
                  fill="#334155"
                  style={LTR_NUM_STYLE}
                >
                  x
                </text>
              )}
              {showYAxis && (
                <text
                  x={axisXSvg}
                  y={SVG_PAD - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#334155"
                  style={LTR_NUM_STYLE}
                >
                  y
                </text>
              )}

              {/* Geometry overlays clipped inside plot box */}
              {analysis && (
                <g>
                  {/* Extended infinite line AB */}
                  {showExtendedLine && extendedSeg && !analysis.isCoincident && (
                    <line
                      x1={toSvgX(extendedSeg[0].x, viewport)}
                      y1={toSvgY(extendedSeg[0].y, viewport)}
                      x2={toSvgX(extendedSeg[1].x, viewport)}
                      y2={toSvgY(extendedSeg[1].y, viewport)}
                      stroke="#93c5fd"
                      strokeWidth="1.8"
                      strokeDasharray="6 5"
                    />
                  )}

                  {/* Perpendicular bisector */}
                  {showPerp && perpSeg && !analysis.isCoincident && (
                    <line
                      x1={toSvgX(perpSeg[0].x, viewport)}
                      y1={toSvgY(perpSeg[0].y, viewport)}
                      x2={toSvgX(perpSeg[1].x, viewport)}
                      y2={toSvgY(perpSeg[1].y, viewport)}
                      stroke="#7c3aed"
                      strokeWidth="1.8"
                      strokeDasharray="5 4"
                    />
                  )}

                  {/* Right-triangle rise/run dashed legs */}
                  {showRiseRun &&
                    !analysis.isCoincident &&
                    analysis.slopeKind === 'oblique' && (
                      <g>
                        <line
                          x1={toSvgX(analysis.aNum.x, viewport)}
                          y1={toSvgY(analysis.aNum.y, viewport)}
                          x2={toSvgX(analysis.bNum.x, viewport)}
                          y2={toSvgY(analysis.aNum.y, viewport)}
                          stroke="#d97706"
                          strokeWidth="1.8"
                          strokeDasharray="4 4"
                        />
                        <line
                          x1={toSvgX(analysis.bNum.x, viewport)}
                          y1={toSvgY(analysis.aNum.y, viewport)}
                          x2={toSvgX(analysis.bNum.x, viewport)}
                          y2={toSvgY(analysis.bNum.y, viewport)}
                          stroke="#0d9488"
                          strokeWidth="1.8"
                          strokeDasharray="4 4"
                        />
                        {/* Right-angle marker at (bx, ay) */}
                        <path
                          d={(() => {
                            const cx = toSvgX(analysis.bNum.x, viewport);
                            const cy = toSvgY(analysis.aNum.y, viewport);
                            const sx = analysis.dxNum >= 0 ? -8 : 8;
                            const sy = analysis.dyNum >= 0 ? -8 : 8;
                            return `M ${cx + sx} ${cy} L ${cx + sx} ${cy + sy} L ${cx} ${cy + sy}`;
                          })()}
                          fill="none"
                          stroke="#64748b"
                          strokeWidth="1.2"
                        />
                        <text
                          x={(toSvgX(analysis.aNum.x, viewport) + toSvgX(analysis.bNum.x, viewport)) / 2}
                          y={
                            toSvgY(analysis.aNum.y, viewport) +
                            (analysis.dyNum >= 0 ? 15 : -7)
                          }
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="600"
                          fill="#b45309"
                          style={LTR_NUM_STYLE}
                        >
                          {`Δx=${formatRational(analysis.dx)}`}
                        </text>
                        <text
                          x={
                            toSvgX(analysis.bNum.x, viewport) +
                            (analysis.dxNum >= 0 ? 6 : -6)
                          }
                          y={(toSvgY(analysis.aNum.y, viewport) + toSvgY(analysis.bNum.y, viewport)) / 2 + 3}
                          textAnchor={analysis.dxNum >= 0 ? 'start' : 'end'}
                          fontSize="10"
                          fontWeight="600"
                          fill="#0f766e"
                          style={LTR_NUM_STYLE}
                        >
                          {`Δy=${formatRational(analysis.dy)}`}
                        </text>
                      </g>
                    )}

                  {/* Segment AB */}
                  {!analysis.isCoincident && (
                    <line
                      x1={toSvgX(analysis.aNum.x, viewport)}
                      y1={toSvgY(analysis.aNum.y, viewport)}
                      x2={toSvgX(analysis.bNum.x, viewport)}
                      y2={toSvgY(analysis.bNum.y, viewport)}
                      stroke="#2563eb"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Intercepts */}
                  {showIntercepts && !analysis.isCoincident && (
                    <g>
                      {analysis.xIntercept.kind === 'point' &&
                        analysis.xIntercept.num >= viewport.minX &&
                        analysis.xIntercept.num <= viewport.maxX &&
                        viewport.minY <= 0 &&
                        viewport.maxY >= 0 && (
                          <circle
                            cx={toSvgX(analysis.xIntercept.num, viewport)}
                            cy={toSvgY(0, viewport)}
                            r="4"
                            fill="#ffffff"
                            stroke="#475569"
                            strokeWidth="2"
                          />
                        )}
                      {analysis.yIntercept.kind === 'point' &&
                        analysis.yIntercept.num >= viewport.minY &&
                        analysis.yIntercept.num <= viewport.maxY &&
                        viewport.minX <= 0 &&
                        viewport.maxX >= 0 && (
                          <circle
                            cx={toSvgX(0, viewport)}
                            cy={toSvgY(analysis.yIntercept.num, viewport)}
                            r="4"
                            fill="#ffffff"
                            stroke="#475569"
                            strokeWidth="2"
                          />
                        )}
                    </g>
                  )}

                  {/* Test Point P and Orthogonal Foot H */}
                  {useTestPoint && analysis.testPoint && (
                    <g>
                      <line
                        x1={toSvgX(analysis.testPoint.pointNum.x, viewport)}
                        y1={toSvgY(analysis.testPoint.pointNum.y, viewport)}
                        x2={toSvgX(analysis.testPoint.nearestOnLineNum.x, viewport)}
                        y2={toSvgY(analysis.testPoint.nearestOnLineNum.y, viewport)}
                        stroke="#059669"
                        strokeWidth="1.8"
                        strokeDasharray="3 3"
                      />
                      <circle
                        cx={toSvgX(analysis.testPoint.nearestOnLineNum.x, viewport)}
                        cy={toSvgY(analysis.testPoint.nearestOnLineNum.y, viewport)}
                        r="4.2"
                        fill="#ffffff"
                        stroke="#059669"
                        strokeWidth="2"
                      />
                      <text
                        x={toSvgX(analysis.testPoint.nearestOnLineNum.x, viewport) + 7}
                        y={toSvgY(analysis.testPoint.nearestOnLineNum.y, viewport) + 12}
                        fontSize="10.5"
                        fontWeight="700"
                        fill="#047857"
                        style={LTR_NUM_STYLE}
                      >
                        H
                      </text>
                      <circle
                        cx={toSvgX(analysis.testPoint.pointNum.x, viewport)}
                        cy={toSvgY(analysis.testPoint.pointNum.y, viewport)}
                        r="6"
                        fill="#059669"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                      <text
                        x={toSvgX(analysis.testPoint.pointNum.x, viewport) + 9}
                        y={toSvgY(analysis.testPoint.pointNum.y, viewport) - 6}
                        fontSize="11"
                        fontWeight="700"
                        fill="#065f46"
                        style={LTR_NUM_STYLE}
                      >
                        {`P${formatPointExact(analysis.testPoint.point)}`}
                      </text>
                    </g>
                  )}

                  {/* Section Point S (shown when distinct from midpoint) */}
                  {analysis.sectionKind !== 'midpoint' && !analysis.isCoincident && (
                    <g>
                      <rect
                        x={toSvgX(analysis.sectionPointNum.x, viewport) - 4.5}
                        y={toSvgY(analysis.sectionPointNum.y, viewport) - 4.5}
                        width="9"
                        height="9"
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth="1.6"
                      />
                      <text
                        x={toSvgX(analysis.sectionPointNum.x, viewport) + 8}
                        y={toSvgY(analysis.sectionPointNum.y, viewport) + 13}
                        fontSize="10.5"
                        fontWeight="700"
                        fill="#b45309"
                        style={LTR_NUM_STYLE}
                      >
                        S
                      </text>
                    </g>
                  )}

                  {/* Midpoint M */}
                  {!analysis.isCoincident && (
                    <g>
                      <circle
                        cx={toSvgX(analysis.midpointNum.x, viewport)}
                        cy={toSvgY(analysis.midpointNum.y, viewport)}
                        r="5"
                        fill="#7c3aed"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                      <text
                        x={toSvgX(analysis.midpointNum.x, viewport) + 8}
                        y={toSvgY(analysis.midpointNum.y, viewport) + 4}
                        fontSize="10.5"
                        fontWeight="700"
                        fill="#6d28d9"
                        style={LTR_NUM_STYLE}
                      >
                        {`M${formatPointExact(analysis.midpoint)}`}
                      </text>
                    </g>
                  )}

                  {/* Point A */}
                  <circle
                    cx={toSvgX(analysis.aNum.x, viewport)}
                    cy={toSvgY(analysis.aNum.y, viewport)}
                    r="6.5"
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={toSvgX(analysis.aNum.x, viewport) + 9}
                    y={toSvgY(analysis.aNum.y, viewport) - 7}
                    fontSize="11.5"
                    fontWeight="700"
                    fill="#1e40af"
                    style={LTR_NUM_STYLE}
                  >
                    {`A${formatPointExact(analysis.a)}`}
                  </text>

                  {/* Point B */}
                  <circle
                    cx={toSvgX(analysis.bNum.x, viewport)}
                    cy={toSvgY(analysis.bNum.y, viewport)}
                    r="6.5"
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={toSvgX(analysis.bNum.x, viewport) + 9}
                    y={toSvgY(analysis.bNum.y, viewport) - 7}
                    fontSize="11.5"
                    fontWeight="700"
                    fill="#9f1239"
                    style={LTR_NUM_STYLE}
                  >
                    {`B${formatPointExact(analysis.b)}`}
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* Layer toggles */}
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.86rem' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showRiseRun}
                onChange={(e) => setShowRiseRun(e.target.checked)}
              />
              {ui.layerRiseRun}
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showPerp}
                onChange={(e) => setShowPerp(e.target.checked)}
              />
              {ui.layerPerp}
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showIntercepts}
                onChange={(e) => setShowIntercepts(e.target.checked)}
              />
              {ui.layerIntercepts}
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showExtendedLine}
                onChange={(e) => setShowExtendedLine(e.target.checked)}
              />
              {ui.layerExtendedLine}
            </label>
          </div>

          {/* Legend */}
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.8rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 12, height: 3, background: '#2563eb', display: 'inline-block' }} />
              {ui.legendSegment}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '999px', background: '#7c3aed', display: 'inline-block' }} />
              {ui.legendMidpoint}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 8, height: 8, background: '#f59e0b', display: 'inline-block' }} />
              {ui.legendSection}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 12, height: 0, borderTop: '2px dashed #7c3aed', display: 'inline-block' }} />
              {ui.legendPerp}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: 12, height: 0, borderTop: '2px dashed #d97706', display: 'inline-block' }} />
              {ui.legendRiseRun}
            </span>
            {useTestPoint && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '999px', background: '#059669', display: 'inline-block' }} />
                {ui.legendTestPoint}
              </span>
            )}
          </div>
        </section>
      </div>

      {/* Coincident warning */}
      {analysis && analysis.isCoincident && (
        <div
          role="alert"
          className="panel row"
          style={{
            gap: '0.6rem',
            alignItems: 'flex-start',
            borderColor: '#d97706',
            background: '#fffbeb',
          }}
        >
          <IconAlertTriangle size={20} style={{ color: '#b45309', flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div className="stack" style={{ gap: '0.2rem' }}>
            <strong>{ui.coincidentTitle}</strong>
            <span style={{ fontSize: '0.92rem' }}>{ui.coincidentBody}</span>
          </div>
        </div>
      )}

      {/* Key Metrics */}
      {analysis && (
        <section className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.metricsHeading}</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.75rem',
            }}
          >
            {/* Slope */}
            <div className="stat">
              <span className="meta">{ui.slopeLabel}</span>
              <strong style={{ ...LTR_NUM_STYLE, fontSize: '1.25rem' }}>
                {slopeDisplayText(analysis, ui)}
              </strong>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {analysis.slopeNum !== null && analysis.slopeKind === 'oblique'
                  ? `${ui.statusDecimal}: `
                  : ''}
                {analysis.slopeNum !== null && analysis.slopeKind === 'oblique' && (
                  <span style={LTR_NUM_STYLE}>{fmtNum(lang, analysis.slopeNum, rounding)}</span>
                )}
                {analysis.slopeKind === 'oblique' && ' · '}
                {ui.deltaLabel}:{' '}
                <span style={LTR_NUM_STYLE}>
                  ({formatRational(analysis.dx)}, {formatRational(analysis.dy)})
                </span>
              </span>
            </div>

            {/* Inclination */}
            <div className="stat">
              <span className="meta">{ui.inclinationLabel}</span>
              <strong style={{ ...LTR_NUM_STYLE, fontSize: '1.25rem' }}>
                {analysis.inclinationDeg !== null
                  ? `${fmtNum(lang, analysis.inclinationDeg, rounding === 'auto' ? '2' : rounding)}°`
                  : '—'}
              </strong>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {analysis.inclinationRad !== null ? (
                  <>
                    <span style={LTR_NUM_STYLE}>
                      {fmtNum(lang, analysis.inclinationRad, rounding === 'auto' ? '4' : rounding)}
                    </span>{' '}
                    {ui.radiansUnit}
                    {analysis.pitchDeg !== null && analysis.slopeKind === 'oblique' && (
                      <>
                        {' · '}
                        {ui.pitchLabel}:{' '}
                        <span style={LTR_NUM_STYLE}>
                          {fmtNum(lang, analysis.pitchDeg, rounding === 'auto' ? '2' : rounding)}°
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  '—'
                )}
              </span>
            </div>

            {/* Euclidean Distance + Radical */}
            <div className="stat">
              <span className="meta">{ui.distanceLabel}</span>
              <strong style={{ ...LTR_NUM_STYLE, fontSize: '1.25rem' }}>
                {fmtNum(lang, analysis.distance, rounding)}
              </strong>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {ui.exactRadicalLabel}:{' '}
                <strong style={LTR_NUM_STYLE}>{analysis.distanceRadical.text}</strong>
                {!analysis.distanceRadical.isRational && (
                  <>
                    {' '}
                    ({ui.rawRadicalPrefix}{' '}
                    <span style={LTR_NUM_STYLE}>{analysis.distanceRadical.rawText}</span>)
                  </>
                )}
                {!analysis.distanceRadical.isExact && ` · ${ui.nonExactRadicalNote}`}
              </span>
            </div>

            {/* Midpoint */}
            <div className="stat">
              <span className="meta">{ui.midpointLabel}</span>
              <strong style={{ ...LTR_NUM_STYLE, fontSize: '1.25rem' }}>
                {formatPointExact(analysis.midpoint)}
              </strong>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {ui.midpointDecimalLabel}:{' '}
                <span style={LTR_NUM_STYLE}>
                  ({fmtNum(lang, analysis.midpointNum.x, rounding)},{' '}
                  {fmtNum(lang, analysis.midpointNum.y, rounding)})
                </span>
              </span>
            </div>

            {/* Manhattan */}
            <div className="stat">
              <span className="meta">{ui.manhattanLabel}</span>
              <strong style={{ ...LTR_NUM_STYLE, fontSize: '1.15rem' }}>
                {formatRational(analysis.manhattan)}
              </strong>
              <span className="meta" style={{ fontSize: '0.82rem', ...LTR_NUM_STYLE }}>
                |Δx| + |Δy| = {fmtNum(lang, analysis.manhattanNum, rounding)}
              </span>
            </div>

            {/* Chebyshev */}
            <div className="stat">
              <span className="meta">{ui.chebyshevLabel}</span>
              <strong style={{ ...LTR_NUM_STYLE, fontSize: '1.15rem' }}>
                {formatRational(analysis.chebyshev)}
              </strong>
              <span className="meta" style={{ fontSize: '0.82rem', ...LTR_NUM_STYLE }}>
                max(|Δx|, |Δy|) = {fmtNum(lang, analysis.chebyshevNum, rounding)}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Equations & Intercepts Table */}
      {analysis && !analysis.isCoincident && analysis.standardForm && analysis.perpBisector && (
        <section className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.equationsHeading}</h2>
          <div className="table-scroll">
            <table>
              <tbody>
                <tr>
                  <th scope="row">{ui.eqSlopeIntercept}</th>
                  <td>
                    <code className="output" dir="ltr" style={LTR_NUM_STYLE}>
                      {analysis.slopeInterceptEq}
                    </code>
                  </td>
                </tr>
                <tr>
                  <th scope="row">{ui.eqPointSlope}</th>
                  <td>
                    <code className="output" dir="ltr" style={LTR_NUM_STYLE}>
                      {analysis.pointSlopeEq}
                    </code>
                  </td>
                </tr>
                <tr>
                  <th scope="row">{ui.eqStandard}</th>
                  <td>
                    <code className="output" dir="ltr" style={LTR_NUM_STYLE}>
                      {analysis.standardForm.equation}
                    </code>
                  </td>
                </tr>
                <tr>
                  <th scope="row">{ui.eqXIntercept}</th>
                  <td>
                    {analysis.xIntercept.kind === 'point' ? (
                      <code className="output" dir="ltr" style={LTR_NUM_STYLE}>
                        {analysis.xIntercept.label}
                      </code>
                    ) : analysis.xIntercept.kind === 'all' ? (
                      ui.interceptAll
                    ) : (
                      ui.interceptNone
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row">{ui.eqYIntercept}</th>
                  <td>
                    {analysis.yIntercept.kind === 'point' ? (
                      <code className="output" dir="ltr" style={LTR_NUM_STYLE}>
                        {analysis.yIntercept.label}
                      </code>
                    ) : analysis.yIntercept.kind === 'all' ? (
                      ui.interceptAll
                    ) : (
                      ui.interceptNone
                    )}
                  </td>
                </tr>
                <tr>
                  <th scope="row">{ui.eqPerpSlope}</th>
                  <td>
                    <code className="output" dir="ltr" style={LTR_NUM_STYLE}>
                      {analysis.perpBisector.kind === 'vertical'
                        ? ui.slopeVertical
                        : analysis.perpBisector.slopeText}
                    </code>
                  </td>
                </tr>
                <tr>
                  <th scope="row">{ui.eqPerpBisector}</th>
                  <td>
                    <code className="output" dir="ltr" style={LTR_NUM_STYLE}>
                      {analysis.perpBisector.slopeInterceptEq}
                    </code>
                  </td>
                </tr>
                <tr>
                  <th scope="row">{ui.eqPerpStandard}</th>
                  <td>
                    <code className="output" dir="ltr" style={LTR_NUM_STYLE}>
                      {analysis.perpBisector.standardForm.equation}
                    </code>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Test Point Analysis */}
      {analysis && !analysis.isCoincident && useTestPoint && analysis.testPoint && (
        <section className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.testPointHeading}</h2>
          <div
            className="row"
            style={{
              justifyContent: 'flex-start',
              gap: '0.5rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '0.55rem',
              border: `1px solid ${analysis.testPoint.isCollinear ? '#16a34a' : '#2563eb'}`,
              background: analysis.testPoint.isCollinear ? '#f0fdf4' : '#eff6ff',
            }}
          >
            {analysis.testPoint.isCollinear ? (
              <IconCircleCheck size={19} style={{ color: '#15803d', flexShrink: 0 }} aria-hidden="true" />
            ) : (
              <IconInfoCircle size={19} style={{ color: '#1d4ed8', flexShrink: 0 }} aria-hidden="true" />
            )}
            <strong>
              {analysis.testPoint.isCollinear ? ui.collinearYes : ui.collinearNo}
            </strong>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.distToLineLabel}</span>
              <strong style={LTR_NUM_STYLE}>
                {fmtNum(lang, analysis.testPoint.distanceToLine, rounding)}
              </strong>
              {analysis.testPoint.distanceToLineRadical && (
                <span className="meta" style={{ fontSize: '0.82rem' }}>
                  {ui.statusExact}:{' '}
                  <strong style={LTR_NUM_STYLE}>
                    {analysis.testPoint.distanceToLineRadical.text}
                  </strong>
                </span>
              )}
            </div>

            <div className="stat">
              <span className="meta">{ui.distToSegmentLabel}</span>
              <strong style={LTR_NUM_STYLE}>
                {fmtNum(lang, analysis.testPoint.distanceToSegment, rounding)}
              </strong>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {analysis.testPoint.projectionOnSegment ? ui.projOnSegment : ui.projExtended}
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.nearestPointLabel}</span>
              <strong style={LTR_NUM_STYLE}>
                {formatPointExact(analysis.testPoint.nearestOnLine)}
              </strong>
              <span className="meta" style={{ fontSize: '0.82rem' }}>
                {ui.projectionTLabel}:{' '}
                <span style={LTR_NUM_STYLE}>
                  {formatRational(analysis.testPoint.projectionT)} (
                  {fmtNum(lang, analysis.testPoint.projectionTNum, rounding)})
                </span>
              </span>
            </div>

            <div className="stat">
              <span className="meta">{ui.sideLabel}</span>
              <strong>
                {analysis.testPoint.side === 'on'
                  ? ui.sideOn
                  : analysis.testPoint.side === 'left'
                    ? ui.sideLeft
                    : ui.sideRight}
              </strong>
            </div>
          </div>
        </section>
      )}

      {/* Step-by-Step Formula Derivations */}
      {analysis && !analysis.isCoincident && analysis.standardForm && analysis.perpBisector && (
        <section className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.stepsHeading}</h2>
          <div className="stack" style={{ gap: '0.65rem' }}>
            <div className="stat">
              <strong>{ui.stepDeltaTitle}</strong>
              <pre className="output" dir="ltr" style={{ ...LTR_NUM_STYLE, margin: 0, whiteSpace: 'pre-wrap' }}>
                {`Δx = x2 − x1 = ${formatRational(analysis.b.x)} − (${formatRational(analysis.a.x)}) = ${formatRational(analysis.dx)}\nΔy = y2 − y1 = ${formatRational(analysis.b.y)} − (${formatRational(analysis.a.y)}) = ${formatRational(analysis.dy)}`}
              </pre>
            </div>

            <div className="stat">
              <strong>{ui.stepSlopeTitle}</strong>
              <pre className="output" dir="ltr" style={{ ...LTR_NUM_STYLE, margin: 0, whiteSpace: 'pre-wrap' }}>
                {analysis.slopeKind === 'vertical'
                  ? `m = Δy / Δx = ${formatRational(analysis.dy)} / 0 → ∞\nθ = 90° (π/2 rad)`
                  : `m = Δy / Δx = ${formatRational(analysis.dy)} / ${formatRational(analysis.dx)} = ${analysis.slopeText}\nθ = ${formatPlainDecimal(analysis.inclinationDeg ?? 0, 2)}° (${formatPlainDecimal(analysis.inclinationRad ?? 0, 4)} rad)`}
              </pre>
              {analysis.slopeKind === 'vertical' && (
                <span className="meta" style={{ fontSize: '0.84rem' }}>{ui.stepSlopeVerticalNote}</span>
              )}
              {analysis.slopeKind === 'horizontal' && (
                <span className="meta" style={{ fontSize: '0.84rem' }}>{ui.stepSlopeHorizontalNote}</span>
              )}
            </div>

            <div className="stat">
              <strong>{ui.stepDistanceTitle}</strong>
              <pre className="output" dir="ltr" style={{ ...LTR_NUM_STYLE, margin: 0, whiteSpace: 'pre-wrap' }}>
                {`d² = (Δx)² + (Δy)² = (${formatRational(analysis.dx)})² + (${formatRational(analysis.dy)})² = ${formatRational(analysis.distanceSquared)}\nd = ${analysis.distanceRadical.rawText} = ${analysis.distanceRadical.text} ≈ ${formatPlainDecimal(analysis.distance, 4)}`}
              </pre>
            </div>

            <div className="stat">
              <strong>{ui.stepMidpointTitle}</strong>
              <pre className="output" dir="ltr" style={{ ...LTR_NUM_STYLE, margin: 0, whiteSpace: 'pre-wrap' }}>
                {`M = ((x1 + x2)/2, (y1 + y2)/2) = ${formatPointExact(analysis.midpoint)}\nS(k=${formatRational(analysis.sectionK)}) = A + k(B − A) = ${formatPointExact(analysis.sectionPoint)}  [${analysis.sectionRatioText}]`}
              </pre>
            </div>

            <div className="stat">
              <strong>{ui.stepEquationTitle}</strong>
              <pre className="output" dir="ltr" style={{ ...LTR_NUM_STYLE, margin: 0, whiteSpace: 'pre-wrap' }}>
                {`${analysis.pointSlopeEq}\n${analysis.slopeInterceptEq}\n${analysis.standardForm.equation}`}
              </pre>
            </div>

            <div className="stat">
              <strong>{ui.stepPerpTitle}</strong>
              <pre className="output" dir="ltr" style={{ ...LTR_NUM_STYLE, margin: 0, whiteSpace: 'pre-wrap' }}>
                {`M = ${formatPointExact(analysis.midpoint)},  m⊥ = ${analysis.perpBisector.slopeText}\n${analysis.perpBisector.slopeInterceptEq}\n${analysis.perpBisector.standardForm.equation}`}
              </pre>
              {analysis.slopeKind === 'vertical' && (
                <span className="meta" style={{ fontSize: '0.84rem' }}>{ui.stepPerpVerticalNote}</span>
              )}
              {analysis.slopeKind === 'horizontal' && (
                <span className="meta" style={{ fontSize: '0.84rem' }}>{ui.stepPerpHorizontalNote}</span>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Copyable Summary */}
      {analysis && (
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>{ui.summaryHeading}</h2>
            <Copy text={summaryText} common={common}>
              {ui.copySummaryBtn}
            </Copy>
          </div>
          <pre
            className="output"
            dir="ltr"
            style={{ ...LTR_NUM_STYLE, margin: 0, whiteSpace: 'pre-wrap', overflowX: 'auto' }}
          >
            {summaryText}
          </pre>
        </section>
      )}
    </div>
  );
}
