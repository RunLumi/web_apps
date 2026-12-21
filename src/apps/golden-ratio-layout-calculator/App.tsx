import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconCode,
  IconColumns,
  IconEye,
  IconEyeOff,
  IconFlipHorizontal,
  IconFlipVertical,
  IconLayoutColumns,
  IconLayoutGrid,
  IconRefresh,
  IconSparkles,
  IconTypography,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  CONTAINER_PRESETS,
  DEFAULT_SCALE_INPUT,
  PHI,
  RATIO_PRESETS,
  buildGoldenSpiralGeometry,
  calculateLayoutSplits,
  exportTokens,
  generateModularScale,
  idealMajorSplitPct,
  resolveRatio,
  roundClean,
  toPx,
  validateLayoutInput,
  validateScaleInput,
  type ExportFormat,
  type LayoutColumns,
  type OrientationMode,
  type RatioId,
  type RoundingMode,
  type ScaleInput,
  type ScaleStep,
  type SemanticRole,
  type SpiralBox,
  type UnitId,
} from './goldenRatio';

const ROLE_LABEL_KEYS: Record<SemanticRole, string> = {
  micro: 'roleMicro',
  caption: 'roleCaption',
  body: 'roleBody',
  lead: 'roleLead',
  h4: 'roleH4',
  h3: 'roleH3',
  h2: 'roleH2',
  h1: 'roleH1',
  display: 'roleDisplay',
  hero: 'roleHero',
};

const ROUNDING_OPTIONS: readonly { id: RoundingMode; labelKey: string }[] = [
  { id: 'exact', labelKey: 'roundExact' },
  { id: 'half', labelKey: 'roundHalf' },
  { id: 'integer', labelKey: 'roundInteger' },
  { id: 'grid4', labelKey: 'roundGrid4' },
  { id: 'grid8', labelKey: 'roundGrid8' },
];

const UNIT_OPTIONS: readonly { id: UnitId; labelKey: string }[] = [
  { id: 'px', labelKey: 'unitPx' },
  { id: 'rem', labelKey: 'unitRem' },
  { id: 'pt', labelKey: 'unitPt' },
];

const EXPORT_OPTIONS: readonly { id: ExportFormat; labelKey: string; ext: string; mime: string }[] = [
  { id: 'css', labelKey: 'exportCss', ext: 'css', mime: 'text/css' },
  { id: 'tailwind', labelKey: 'exportTailwind', ext: 'css', mime: 'text/css' },
  { id: 'json', labelKey: 'exportJson', ext: 'json', mime: 'application/json' },
];

function fmtDec(lang: AppProps['lang'], value: number, maxDigits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  });
}

function fmtFixed(lang: AppProps['lang'], value: number, digits = 3): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtPctExact(lang: AppProps['lang'], pctValue: number): string {
  return formatNumber(lang, pctValue / 100, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function GoldenSpiralSvg({
  lang,
  depth,
  orientation,
  showSpiral,
  showGrid,
  showLabels,
  showProportions,
  selectedIndex,
  onSelectBox,
  ui,
}: {
  lang: AppProps['lang'];
  depth: number;
  orientation: OrientationMode;
  showSpiral: boolean;
  showGrid: boolean;
  showLabels: boolean;
  showProportions: boolean;
  selectedIndex: number;
  onSelectBox: (index: number) => void;
  ui: Record<string, string>;
}) {
  const geo = useMemo(
    () => buildGoldenSpiralGeometry(depth, orientation, 380),
    [depth, orientation],
  );
  const pad = 26;
  const vbW = geo.viewWidth + pad * 2;
  const vbH = geo.viewHeight + pad * 2;

  const isVertical = orientation === 'vertical';
  const majorStart = pad;
  const majorMid = pad + geo.majorLinePos;
  const majorEnd = pad + geo.viewWidth;
  const vMajorMid = pad + geo.majorLinePos;
  const vMajorEnd = pad + geo.viewHeight;

  return (
    <svg
      role="img"
      aria-label={ui.spiralAria}
      viewBox={`0 0 ${vbW} ${vbH}`}
      style={{
        width: '100%',
        height: 'auto',
        maxHeight: '420px',
        display: 'block',
        margin: '0 auto',
        direction: 'ltr',
      }}
    >
      <g transform={`translate(${pad}, ${pad})`}>
        <rect
          x={0}
          y={0}
          width={geo.viewWidth}
          height={geo.viewHeight}
          rx={6}
          fill="var(--surface-2, rgba(125,125,125,0.06))"
          stroke="currentColor"
          strokeOpacity={0.28}
          strokeWidth={1.5}
        />

        {geo.boxes.map((box: SpiralBox) => {
          const isSelected = box.index === selectedIndex;
          const canShowLabel = showLabels && box.size >= 24;
          const fontSize = Math.max(10, Math.min(28, box.size * 0.24));
          return (
            <g
              key={box.index}
              role="button"
              tabIndex={0}
              aria-label={`#${box.index}`}
              onClick={() => onSelectBox(box.index)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectBox(box.index);
                }
              }}
              style={{ cursor: 'pointer', outline: 'none' }}
            >
              <rect
                x={box.x}
                y={box.y}
                width={box.size}
                height={box.size}
                fill={box.color}
                fillOpacity={isSelected ? 0.26 : showGrid ? 0.09 : 0.02}
                stroke={showGrid || isSelected ? box.color : 'transparent'}
                strokeOpacity={isSelected ? 0.95 : 0.55}
                strokeWidth={isSelected ? 2.5 : 1.25}
              />
              {canShowLabel && (
                <>
                  <text
                    x={box.labelX}
                    y={box.labelY + fontSize * 0.28}
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity={isSelected ? 0.96 : 0.72}
                    fontSize={fontSize}
                    fontWeight={700}
                    style={{ fontVariantNumeric: 'tabular-nums', pointerEvents: 'none' }}
                  >
                    {box.fibonacciLabel}
                  </text>
                  {box.size >= 70 && (
                    <text
                      x={box.labelX}
                      y={box.labelY + fontSize * 0.28 + 16}
                      textAnchor="middle"
                      fill="currentColor"
                      fillOpacity={0.58}
                      fontSize={11}
                      style={{ fontVariantNumeric: 'tabular-nums', pointerEvents: 'none' }}
                    >
                      {fmtPctExact(lang, box.pctOfTotal)}
                    </text>
                  )}
                </>
              )}
            </g>
          );
        })}

        {showProportions && (
          <g style={{ pointerEvents: 'none' }}>
            {!isVertical ? (
              <line
                x1={geo.majorLinePos}
                y1={0}
                x2={geo.majorLinePos}
                y2={geo.viewHeight}
                stroke="#d97706"
                strokeWidth={1.75}
                strokeDasharray="6 4"
              />
            ) : (
              <line
                x1={0}
                y1={geo.majorLinePos}
                x2={geo.viewWidth}
                y2={geo.majorLinePos}
                stroke="#d97706"
                strokeWidth={1.75}
                strokeDasharray="6 4"
              />
            )}
          </g>
        )}

        {showSpiral && (
          <path
            d={geo.fullSpiralPath}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.92}
            strokeWidth={3}
            strokeLinecap="round"
            style={{ pointerEvents: 'none' }}
          />
        )}
      </g>

      {showProportions && !isVertical && (
        <g style={{ pointerEvents: 'none' }}>
          <line
            x1={majorStart}
            y1={12}
            x2={majorMid - 4}
            y2={12}
            stroke="#d97706"
            strokeWidth={1.5}
          />
          <text
            x={(majorStart + majorMid) / 2}
            y={10}
            textAnchor="middle"
            fill="#d97706"
            fontSize={11}
            fontWeight={600}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {orientation === 'mirror'
              ? formatPercent(lang, 1 - 1 / PHI)
              : formatPercent(lang, 1 / PHI)}
          </text>
          <line
            x1={majorMid + 4}
            y1={12}
            x2={majorEnd}
            y2={12}
            stroke="currentColor"
            strokeOpacity={0.45}
            strokeWidth={1.5}
          />
          <text
            x={(majorMid + majorEnd) / 2}
            y={10}
            textAnchor="middle"
            fill="currentColor"
            fillOpacity={0.72}
            fontSize={11}
            fontWeight={600}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {orientation === 'mirror'
              ? formatPercent(lang, 1 / PHI)
              : formatPercent(lang, 1 - 1 / PHI)}
          </text>
        </g>
      )}

      {showProportions && isVertical && (
        <g style={{ pointerEvents: 'none' }}>
          <text
            x={vbW - 6}
            y={(pad + vMajorMid) / 2}
            textAnchor="end"
            fill="#d97706"
            fontSize={11}
            fontWeight={600}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {formatPercent(lang, 1 / PHI)}
          </text>
          <text
            x={vbW - 6}
            y={(vMajorMid + vMajorEnd) / 2}
            textAnchor="end"
            fill="currentColor"
            fillOpacity={0.72}
            fontSize={11}
            fontWeight={600}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {formatPercent(lang, 1 - 1 / PHI)}
          </text>
        </g>
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();

  // Scale state
  const [ratioId, setRatioId] = useState<RatioId>(DEFAULT_SCALE_INPUT.ratioId);
  const [customRatio, setCustomRatio] = useState<number>(DEFAULT_SCALE_INPUT.customRatio);
  const [baseStr, setBaseStr] = useState<string>(String(DEFAULT_SCALE_INPUT.baseValue));
  const [unit, setUnit] = useState<UnitId>(DEFAULT_SCALE_INPUT.unit);
  const [rootStr, setRootStr] = useState<string>(String(DEFAULT_SCALE_INPUT.rootPx));
  const [rounding, setRounding] = useState<RoundingMode>(DEFAULT_SCALE_INPUT.rounding);
  const [stepsDown, setStepsDown] = useState<number>(DEFAULT_SCALE_INPUT.stepsDown);
  const [stepsUp, setStepsUp] = useState<number>(DEFAULT_SCALE_INPUT.stepsUp);

  // Spiral visualizer state
  const [spiralDepth, setSpiralDepth] = useState<number>(7);
  const [orientation, setOrientation] = useState<OrientationMode>('horizontal');
  const [showSpiral, setShowSpiral] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showProportions, setShowProportions] = useState<boolean>(true);
  const [selectedBoxIdx, setSelectedBoxIdx] = useState<number>(1);

  // Layout simulator state
  const [containerStr, setContainerStr] = useState<string>('1440');
  const [gutterStr, setGutterStr] = useState<string>('24');
  const [columnsMode, setColumnsMode] = useState<LayoutColumns>('two');
  const [majorSplitPct, setMajorSplitPct] = useState<number>(idealMajorSplitPct(PHI));

  // Export state
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css');

  const scaleInput: ScaleInput = useMemo(
    () => ({
      ratioId,
      customRatio,
      baseValue: parseFinite(baseStr),
      unit,
      rootPx: parseFinite(rootStr),
      rounding,
      stepsDown,
      stepsUp,
    }),
    [ratioId, customRatio, baseStr, unit, rootStr, rounding, stepsDown, stepsUp],
  );

  const activeRatio = useMemo(
    () => resolveRatio(ratioId, customRatio),
    [ratioId, customRatio],
  );

  const scaleErrors = useMemo(() => validateScaleInput(scaleInput), [scaleInput]);
  const containerWidth = parseFinite(containerStr);
  const gutterPx = parseFinite(gutterStr);
  const layoutErrors = useMemo(
    () => validateLayoutInput(containerWidth, gutterPx, majorSplitPct),
    [containerWidth, gutterPx, majorSplitPct],
  );

  const allErrors = [...scaleErrors, ...layoutErrors];

  const effectiveScale: ScaleStep[] = useMemo(() => {
    if (scaleErrors.length > 0) return generateModularScale(DEFAULT_SCALE_INPUT);
    return generateModularScale(scaleInput);
  }, [scaleErrors, scaleInput]);

  const effectiveBasePx = useMemo(() => {
    if (scaleErrors.length > 0) return DEFAULT_SCALE_INPUT.baseValue;
    return toPx(scaleInput.baseValue, scaleInput.unit, scaleInput.rootPx);
  }, [scaleErrors, scaleInput]);

  const effectiveRootPx = useMemo(() => {
    if (scaleErrors.length > 0) return DEFAULT_SCALE_INPUT.rootPx;
    return scaleInput.rootPx;
  }, [scaleErrors, scaleInput]);

  const layoutResult = useMemo(() => {
    const safeContainer = layoutErrors.includes('errContainerInvalid') ? 1440 : containerWidth;
    const safeGutter = layoutErrors.includes('errGutterInvalid') ? 24 : gutterPx;
    const safeSplit = layoutErrors.includes('errSplitInvalid') ? idealMajorSplitPct(activeRatio) : majorSplitPct;
    return calculateLayoutSplits(
      {
        containerWidth: safeContainer,
        gutterPx: safeGutter,
        columns: columnsMode,
        majorSplitPct: safeSplit,
        ratio: Number.isFinite(activeRatio) ? activeRatio : PHI,
        rounding,
      },
      effectiveBasePx,
      effectiveRootPx,
    );
  }, [activeRatio, columnsMode, containerWidth, effectiveBasePx, effectiveRootPx, gutterPx, layoutErrors, majorSplitPct, rounding]);

  const spiralGeo = useMemo(
    () => buildGoldenSpiralGeometry(spiralDepth, orientation, 380),
    [spiralDepth, orientation],
  );
  const activeBox =
    spiralGeo.boxes.find((b) => b.index === selectedBoxIdx) ?? spiralGeo.boxes[spiralGeo.boxes.length - 1];

  const exportedCode = useMemo(
    () => exportTokens(exportFormat, effectiveScale, scaleErrors.length === 0 ? scaleInput : DEFAULT_SCALE_INPUT, layoutResult),
    [exportFormat, effectiveScale, scaleErrors, scaleInput, layoutResult],
  );

  const exportMeta = EXPORT_OPTIONS.find((item) => item.id === exportFormat) ?? EXPORT_OPTIONS[0];
  const isGoldenExact = Math.abs(activeRatio - PHI) < 0.002;
  const idealSplit = idealMajorSplitPct(Number.isFinite(activeRatio) ? activeRatio : PHI);

  function handleSelectRatio(nextId: RatioId) {
    setRatioId(nextId);
    const nextVal = resolveRatio(nextId, customRatio);
    setMajorSplitPct(idealMajorSplitPct(nextVal));
  }

  function handleCustomRatioChange(nextVal: number) {
    setRatioId('custom');
    setCustomRatio(nextVal);
    setMajorSplitPct(idealMajorSplitPct(nextVal));
  }

  function handleUnitChange(nextUnit: UnitId) {
    const currentVal = parseFinite(baseStr);
    const currentRoot = parseFinite(rootStr);
    if (Number.isFinite(currentVal) && Number.isFinite(currentRoot) && currentRoot >= BOUNDS.minRootPx) {
      const px = toPx(currentVal, unit, currentRoot);
      const converted = nextUnit === 'rem' ? px / currentRoot : nextUnit === 'pt' ? px * 0.75 : px;
      setBaseStr(String(roundClean(converted, nextUnit === 'rem' ? 3 : 2)));
    }
    setUnit(nextUnit);
  }

  function handleReset() {
    setRatioId(DEFAULT_SCALE_INPUT.ratioId);
    setCustomRatio(DEFAULT_SCALE_INPUT.customRatio);
    setBaseStr(String(DEFAULT_SCALE_INPUT.baseValue));
    setUnit(DEFAULT_SCALE_INPUT.unit);
    setRootStr(String(DEFAULT_SCALE_INPUT.rootPx));
    setRounding(DEFAULT_SCALE_INPUT.rounding);
    setStepsDown(DEFAULT_SCALE_INPUT.stepsDown);
    setStepsUp(DEFAULT_SCALE_INPUT.stepsUp);
    setSpiralDepth(7);
    setOrientation('horizontal');
    setShowSpiral(true);
    setShowGrid(true);
    setShowLabels(true);
    setShowProportions(true);
    setSelectedBoxIdx(1);
    setContainerStr('1440');
    setGutterStr('24');
    setColumnsMode('two');
    setMajorSplitPct(idealMajorSplitPct(PHI));
    setExportFormat('css');
  }

  return (
    <div className="stack" dir={dir}>
      {allErrors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <strong>{ui.fixErrorsTitle}</strong>
          <ul style={{ margin: '0.4rem 0 0', paddingInlineStart: '1.25rem' }}>
            {allErrors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* 1. Harmonic Ratio & Base Controls */}
      <section className="panel stack" aria-label={ui.ratioHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconSparkles size={20} aria-hidden />
            {ui.ratioHeading}
          </h2>
          <button type="button" className="btn" onClick={handleReset}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>

        <div className="actions" role="group" aria-label={ui.ratioPresetAria} style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
          {RATIO_PRESETS.map((preset) => {
            const isActive = ratioId === preset.id;
            const displayVal = preset.id === 'custom' ? fmtFixed(lang, customRatio, 3) : fmtFixed(lang, preset.value, 3);
            return (
              <button
                key={preset.id}
                type="button"
                className={`btn ${isActive ? 'primary' : ''}`}
                aria-pressed={isActive}
                onClick={() => handleSelectRatio(preset.id)}
              >
                <span>{ui[preset.labelKey]}</span>
                <span className="meta" dir="ltr" style={{ opacity: isActive ? 0.9 : 0.72, fontVariantNumeric: 'tabular-nums' }}>
                  {displayVal}
                </span>
              </button>
            );
          })}
        </div>

        <div className="split">
          <div className="stack">
            <Range
              label={ui.customRatioSlider}
              value={roundClean(activeRatio, 3)}
              min={BOUNDS.minCustomRatio}
              max={BOUNDS.maxCustomRatio}
              step={0.001}
              onChange={handleCustomRatioChange}
            />
            <div className="pair">
              <div className="stat">
                <span className="meta">{ui.activeRatioStat}</span>
                <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {fmtFixed(lang, activeRatio, 6)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.majorMinorStat}</span>
                <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {fmtPctExact(lang, idealSplit)} / {fmtPctExact(lang, 100 - idealSplit)}
                </strong>
              </div>
            </div>
          </div>

          <div className="stack">
            <div className="pair">
              <label htmlFor={`${uid}-base`}>
                <span>{ui.baseValueLabel}</span>
                <input
                  id={`${uid}-base`}
                  type="number"
                  min={unit === 'rem' ? BOUNDS.minBaseRem : BOUNDS.minBasePx}
                  max={unit === 'rem' ? BOUNDS.maxBaseRem : BOUNDS.maxBasePx}
                  step={unit === 'rem' ? 0.125 : 1}
                  value={baseStr}
                  onChange={(e) => setBaseStr(e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-unit`}>
                <span>{ui.unitLabel}</span>
                <select
                  id={`${uid}-unit`}
                  value={unit}
                  onChange={(e) => handleUnitChange(e.target.value as UnitId)}
                >
                  {UNIT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {ui[opt.labelKey]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-root`}>
                <span>{ui.rootPxLabel}</span>
                <input
                  id={`${uid}-root`}
                  type="number"
                  min={BOUNDS.minRootPx}
                  max={BOUNDS.maxRootPx}
                  step={1}
                  value={rootStr}
                  onChange={(e) => setRootStr(e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-round`}>
                <span>{ui.roundingLabel}</span>
                <select
                  id={`${uid}-round`}
                  value={rounding}
                  onChange={(e) => setRounding(e.target.value as RoundingMode)}
                >
                  {ROUNDING_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {ui[opt.labelKey]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <Range
                label={ui.stepsDownLabel}
                value={stepsDown}
                min={BOUNDS.minStepsDown}
                max={BOUNDS.maxStepsDown}
                step={1}
                onChange={setStepsDown}
              />
              <Range
                label={ui.stepsUpLabel}
                value={stepsUp}
                min={BOUNDS.minStepsUp}
                max={BOUNDS.maxStepsUp}
                step={1}
                onChange={setStepsUp}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Golden Rectangle & Fibonacci Spiral */}
      <section className="panel stack" aria-label={ui.spiralHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconLayoutGrid size={20} aria-hidden />
            {ui.spiralHeading}
          </h2>
          <div className="actions" role="group" aria-label={ui.orientationLabel} style={{ gap: '0.4rem' }}>
            <button
              type="button"
              className={`btn ${orientation === 'horizontal' ? 'primary' : ''}`}
              aria-pressed={orientation === 'horizontal'}
              onClick={() => setOrientation('horizontal')}
            >
              <IconFlipHorizontal size={16} aria-hidden />
              {ui.orientHorizontal}
            </button>
            <button
              type="button"
              className={`btn ${orientation === 'vertical' ? 'primary' : ''}`}
              aria-pressed={orientation === 'vertical'}
              onClick={() => setOrientation('vertical')}
            >
              <IconFlipVertical size={16} aria-hidden />
              {ui.orientVertical}
            </button>
            <button
              type="button"
              className={`btn ${orientation === 'mirror' ? 'primary' : ''}`}
              aria-pressed={orientation === 'mirror'}
              onClick={() => setOrientation('mirror')}
            >
              <IconFlipHorizontal size={16} aria-hidden />
              {ui.orientMirror}
            </button>
          </div>
        </div>

        <div className="split" style={{ alignItems: 'start' }}>
          <div className="stack">
            <GoldenSpiralSvg
              lang={lang}
              depth={spiralDepth}
              orientation={orientation}
              showSpiral={showSpiral}
              showGrid={showGrid}
              showLabels={showLabels}
              showProportions={showProportions}
              selectedIndex={selectedBoxIdx}
              onSelectBox={setSelectedBoxIdx}
              ui={ui}
            />
            <p className="meta" style={{ margin: 0 }}>
              {isGoldenExact
                ? ui.spiralCompareExact.replace('{golden}', fmtFixed(lang, PHI, 3))
                : ui.spiralCompareNote
                    .replace('{golden}', fmtFixed(lang, PHI, 3))
                    .replace('{active}', fmtFixed(lang, activeRatio, 3))}
            </p>
          </div>

          <div className="stack">
            <Range
              label={ui.spiralDepthLabel}
              value={spiralDepth}
              min={BOUNDS.minDepth}
              max={BOUNDS.maxDepth}
              step={1}
              onChange={(val) => {
                setSpiralDepth(val);
                if (selectedBoxIdx > val) setSelectedBoxIdx(val);
              }}
            />

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className={`btn ${showSpiral ? 'primary' : ''}`}
                aria-pressed={showSpiral}
                onClick={() => setShowSpiral((v) => !v)}
              >
                {showSpiral ? <IconEye size={16} aria-hidden /> : <IconEyeOff size={16} aria-hidden />}
                {ui.toggleSpiral}
              </button>
              <button
                type="button"
                className={`btn ${showGrid ? 'primary' : ''}`}
                aria-pressed={showGrid}
                onClick={() => setShowGrid((v) => !v)}
              >
                {showGrid ? <IconEye size={16} aria-hidden /> : <IconEyeOff size={16} aria-hidden />}
                {ui.toggleGrid}
              </button>
              <button
                type="button"
                className={`btn ${showLabels ? 'primary' : ''}`}
                aria-pressed={showLabels}
                onClick={() => setShowLabels((v) => !v)}
              >
                {showLabels ? <IconEye size={16} aria-hidden /> : <IconEyeOff size={16} aria-hidden />}
                {ui.toggleLabels}
              </button>
              <button
                type="button"
                className={`btn ${showProportions ? 'primary' : ''}`}
                aria-pressed={showProportions}
                onClick={() => setShowProportions((v) => !v)}
              >
                {showProportions ? <IconEye size={16} aria-hidden /> : <IconEyeOff size={16} aria-hidden />}
                {ui.toggleProportions}
              </button>
            </div>

            <div className="pair">
              <div className="stat">
                <span className="meta">{ui.spiralStatBoxes}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{spiralGeo.boxes.length}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.spiralStatLastArea}</span>
                <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {fmtPctExact(lang, spiralGeo.boxes[spiralGeo.boxes.length - 1]?.pctOfTotal ?? 0)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.spiralStatRatio}</span>
                <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatPercent(lang, 1 / PHI)} / {formatPercent(lang, 1 - 1 / PHI)}
                </strong>
              </div>
            </div>

            {activeBox && (
              <div
                className="panel"
                style={{
                  padding: '0.75rem',
                  borderInlineStart: `4px solid ${activeBox.color}`,
                }}
              >
                <div className="meta">{ui.spiralInspectHint}</div>
                <strong style={{ display: 'block', marginTop: '0.25rem', fontVariantNumeric: 'tabular-nums' }}>
                  {ui.spiralBoxDetail
                    .replace('{index}', String(activeBox.index))
                    .replace('{fib}', String(activeBox.fibonacciLabel))
                    .replace('{scale}', fmtFixed(lang, activeBox.ratioFromStart, 3))
                    .replace('{area}', fmtDec(lang, activeBox.pctOfTotal, 2))}
                </strong>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Modular Scale Ladder */}
      <section className="panel stack" aria-label={ui.scaleHeading}>
        <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
          <IconTypography size={20} aria-hidden />
          {ui.scaleHeading}
        </h2>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colStep}</th>
                <th>{ui.colToken}</th>
                <th>{ui.colRole}</th>
                <th>{ui.colValue}</th>
                <th>{ui.colPxRem}</th>
                <th>{ui.colLineHeight}</th>
                <th>{ui.colPreview}</th>
              </tr>
            </thead>
            <tbody>
              {[...effectiveScale].reverse().map((row) => {
                const isBase = row.step === 0;
                const clampedPreviewPx = Math.max(10, Math.min(52, row.px));
                return (
                  <tr
                    key={row.step}
                    style={
                      isBase
                        ? { background: 'var(--accent-soft, rgba(37, 99, 235, 0.08))' }
                        : undefined
                    }
                  >
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: isBase ? 700 : 500 }}>
                      {row.step > 0 ? `+${row.step}` : row.step}
                    </td>
                    <td>
                      <code className="output" dir="ltr" style={{ fontSize: '0.8rem', padding: '0.15rem 0.35rem' }}>
                        {`--ratio-step-${row.token}`}
                      </code>
                    </td>
                    <td>{ui[ROLE_LABEL_KEYS[row.role]]}</td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                      {fmtDec(lang, row.displayValue, unit === 'rem' ? 3 : 2)}
                      {unit}
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                      {`${fmtDec(lang, row.px, 2)}px / ${fmtDec(lang, row.rem, 3)}rem`}
                    </td>
                    <td
                      dir="ltr"
                      title={`${ui.lhTight} / ${ui.lhBalanced} / ${ui.lhRelaxed}`}
                      style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
                    >
                      {`${fmtFixed(lang, row.lineHeightTight, 2)} / ${fmtFixed(lang, row.lineHeightBalanced, 2)} / ${fmtFixed(lang, row.lineHeightRelaxed, 2)}`}
                    </td>
                    <td
                      style={{
                        maxWidth: '280px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontSize: `${clampedPreviewPx}px`,
                        lineHeight: row.lineHeightTight,
                        letterSpacing: `${row.trackingEm}em`,
                        fontWeight: row.step >= 2 ? 700 : 400,
                      }}
                    >
                      {ui.previewSample}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Two-Column / Three-Column Split Layout Simulator */}
      <section className="panel stack" aria-label={ui.layoutHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconLayoutColumns size={20} aria-hidden />
            {ui.layoutHeading}
          </h2>
          <div className="actions" role="group" aria-label={ui.columnsModeLabel} style={{ gap: '0.4rem' }}>
            <button
              type="button"
              className={`btn ${columnsMode === 'two' ? 'primary' : ''}`}
              aria-pressed={columnsMode === 'two'}
              onClick={() => setColumnsMode('two')}
            >
              <IconLayoutColumns size={16} aria-hidden />
              {ui.twoColumns}
            </button>
            <button
              type="button"
              className={`btn ${columnsMode === 'three' ? 'primary' : ''}`}
              aria-pressed={columnsMode === 'three'}
              onClick={() => setColumnsMode('three')}
            >
              <IconColumns size={16} aria-hidden />
              {ui.threeColumns}
            </button>
          </div>
        </div>

        <div className="split">
          <div className="stack">
            <div className="pair">
              <label htmlFor={`${uid}-container`}>
                <span>{ui.containerWidthLabel}</span>
                <input
                  id={`${uid}-container`}
                  type="number"
                  min={BOUNDS.minContainerWidth}
                  max={BOUNDS.maxContainerWidth}
                  step={10}
                  value={containerStr}
                  onChange={(e) => setContainerStr(e.target.value)}
                />
              </label>
              <label htmlFor={`${uid}-gutter`}>
                <span>{ui.gutterLabel}</span>
                <input
                  id={`${uid}-gutter`}
                  type="number"
                  min={BOUNDS.minGutter}
                  max={BOUNDS.maxGutter}
                  step={4}
                  value={gutterStr}
                  onChange={(e) => setGutterStr(e.target.value)}
                />
              </label>
            </div>

            <div className="actions" role="group" aria-label={ui.containerPresetsAria} style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {CONTAINER_PRESETS.map((width) => (
                <button
                  key={width}
                  type="button"
                  className={`btn ${Number(containerStr) === width ? 'primary' : ''}`}
                  aria-pressed={Number(containerStr) === width}
                  onClick={() => setContainerStr(String(width))}
                >
                  {`${width}px`}
                </button>
              ))}
            </div>

            <div className="row" style={{ gap: '0.6rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 200px' }}>
                <Range
                  label={ui.splitSliderLabel}
                  value={roundClean(majorSplitPct, 1)}
                  min={BOUNDS.minSplitPct}
                  max={BOUNDS.maxSplitPct}
                  step={0.1}
                  unit="%"
                  onChange={setMajorSplitPct}
                />
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => setMajorSplitPct(idealSplit)}
              >
                <IconAdjustments size={16} aria-hidden />
                {ui.snapToRatio}
              </button>
            </div>

            <div className="stat">
              <span className="meta">{ui.innerWidthStat}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {`${layoutResult.innerWidthPx}px (${layoutResult.containerWidth}px − ${layoutResult.gutterTotalPx}px ${ui.gutterShort.toLowerCase()})`}
              </strong>
            </div>
          </div>

          <div className="stack">
            <div
              role="region"
              aria-label={ui.layoutPreviewAria}
              dir="ltr"
              style={{
                display: 'flex',
                gap: `${Math.max(4, Math.min(18, Math.round(layoutResult.gutterPx / 2)))}px`,
                padding: '0.75rem',
                borderRadius: '0.65rem',
                border: '1px solid var(--border, rgba(125,125,125,0.22))',
                background: 'var(--surface-2, rgba(125,125,125,0.05))',
                minHeight: '132px',
                alignItems: 'stretch',
              }}
            >
              {layoutResult.columns.map((col, idx) => {
                const labelKey =
                  col.id === 'main' ? 'colMain' : col.id === 'rail' ? 'colRail' : 'colAside';
                const colors = ['#2563eb', '#0f766e', '#7c3aed'];
                const accent = colors[idx % colors.length];
                return (
                  <div
                    key={col.id}
                    style={{
                      flex: `${col.pctOfInner} 1 0`,
                      minWidth: 0,
                      borderRadius: '0.45rem',
                      border: `2px solid ${accent}`,
                      background: `${accent}18`,
                      padding: '0.65rem 0.5rem',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      alignItems: 'center',
                      textAlign: 'center',
                      gap: '0.2rem',
                    }}
                  >
                    <span className="meta" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                      {ui[labelKey]}
                    </span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.95rem' }}>
                      {`${col.widthPx}px`}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.75rem' }}>
                      {fmtPctExact(lang, col.pctOfInner)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.cardPreviewHeading}
              </span>
              <div className="row" style={{ gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div
                  style={{
                    flex: '1 1 180px',
                    maxWidth: '240px',
                    aspectRatio: `${roundClean(activeRatio, 3)} / 1`,
                    borderRadius: '0.5rem',
                    border: '1px solid var(--border, rgba(125,125,125,0.3))',
                    background: 'rgba(37, 99, 235, 0.08)',
                    padding: '0.65rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <span className="meta" style={{ fontWeight: 600 }}>{ui.cardLandscape}</span>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.85rem' }}>
                    {`${ui.aspectLabel} ${layoutResult.cardPreview.ratioLabel}`}
                  </strong>
                </div>

                <div
                  style={{
                    width: '112px',
                    aspectRatio: `1 / ${roundClean(activeRatio, 3)}`,
                    borderRadius: '0.5rem',
                    border: '1px solid var(--border, rgba(125,125,125,0.3))',
                    background: 'rgba(15, 118, 110, 0.08)',
                    padding: '0.65rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <span className="meta" style={{ fontWeight: 600 }}>{ui.cardPortrait}</span>
                  <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.8rem' }}>
                    {`1:${fmtFixed(lang, activeRatio, 3)}`}
                  </strong>
                </div>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta" style={{ fontWeight: 600 }}>
                {ui.paddingRhythmHeading}
              </span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                {layoutResult.paddingRhythm.map((step) => (
                  <div
                    key={step.key}
                    className="stat"
                    style={{
                      padding: '0.4rem 0.6rem',
                      minWidth: '64px',
                      flex: '0 1 auto',
                    }}
                  >
                    <span className="meta" dir="ltr" style={{ fontSize: '0.72rem' }}>
                      {step.key}
                    </span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.85rem' }}>
                      {`${fmtDec(lang, step.px, 1)}px`}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Design Token Exporter */}
      <section className="panel stack" aria-label={ui.exportHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconCode size={20} aria-hidden />
            {ui.exportHeading}
          </h2>
          <div className="actions" role="tablist" aria-label={ui.exportTabsAria} style={{ gap: '0.4rem' }}>
            {EXPORT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={exportFormat === opt.id}
                className={`btn ${exportFormat === opt.id ? 'primary' : ''}`}
                onClick={() => setExportFormat(opt.id)}
              >
                {ui[opt.labelKey]}
              </button>
            ))}
          </div>
        </div>

        <pre
          dir="ltr"
          className="output"
          aria-label={ui.exportOutputAria}
          style={{
            margin: 0,
            padding: '0.9rem 1rem',
            overflowX: 'auto',
            maxHeight: '340px',
            fontSize: '0.82rem',
            lineHeight: 1.55,
          }}
        >
          <code>{exportedCode}</code>
        </pre>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <Copy text={exportedCode} common={common} />
          <Download
            common={common}
            text={exportedCode}
            name={`golden-ratio-tokens.${exportMeta.ext}`}
            type={exportMeta.mime}
          />
        </div>
      </section>
    </div>
  );
}
