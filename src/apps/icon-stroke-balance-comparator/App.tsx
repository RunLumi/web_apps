import { useMemo, useState, type ReactNode } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconEye,
  IconInfoCircle,
  IconLayoutGrid,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  DISPLAY_SIZES,
  LINE_CAPS,
  LINE_JOINS,
  MAX_CORNER_RADIUS,
  MAX_ICONS,
  MAX_SCALE,
  MAX_STROKE,
  MAX_TARGET_WEIGHT,
  MAX_VIEWBOX,
  MIN_CORNER_RADIUS,
  MIN_ICONS,
  MIN_SCALE,
  MIN_STROKE,
  MIN_TARGET_WEIGHT,
  MIN_VIEWBOX,
  SCENARIO_IDS,
  SHAPE_KINDS,
  ZOOM_FACTORS,
  analyzeIconSet,
  buildCssTokens,
  buildJsonReport,
  createScenario,
  getKeylineRects,
  parseSafeSvgPrimitives,
  type BalanceStatus,
  type BalanceWarning,
  type DisplaySize,
  type IconMetrics,
  type IconShapeKind,
  type IconSlot,
  type KeylineKind,
  type LineCap,
  type LineJoin,
  type ParseErrorCode,
  type SafePrimitive,
  type ScenarioId,
  type ValidationErrorCode,
  type ZoomFactor,
} from './balance';

const SCENARIO_KEYS: Record<ScenarioId, string> = {
  'mixed-libraries': 'scenarioMixedLibraries',
  'over-bolded-corner': 'scenarioOverBoldedCorner',
  'aspect-imbalance': 'scenarioAspectImbalance',
  'retina-vs-heavy': 'scenarioRetinaVsHeavy',
  'optical-keyline': 'scenarioOpticalKeyline',
  'custom-svg': 'scenarioCustomSvg',
};

const SHAPE_KEYS: Record<IconShapeKind, string> = {
  home: 'shapeHome',
  bell: 'shapeBell',
  search: 'shapeSearch',
  circle: 'shapeCircle',
  square: 'shapeSquare',
  'arrow-wide': 'shapeArrowWide',
  'phone-tall': 'shapePhoneTall',
  star: 'shapeStar',
  custom: 'shapeCustom',
};

const CAP_KEYS: Record<LineCap, string> = {
  round: 'capRound',
  butt: 'capButt',
  square: 'capSquare',
};

const JOIN_KEYS: Record<LineJoin, string> = {
  round: 'joinRound',
  miter: 'joinMiter',
  bevel: 'joinBevel',
};

const KEYLINE_KEYS: Record<KeylineKind, string> = {
  square: 'keylineSquare',
  circle: 'keylineCircle',
  'horizontal-rect': 'keylineHorizontal',
  'vertical-rect': 'keylineVertical',
};

const PARSE_ERROR_KEYS: Record<ParseErrorCode, string> = {
  empty: 'parseErrorEmpty',
  'too-long': 'parseErrorTooLong',
  'unsafe-content': 'parseErrorUnsafe',
  'no-primitives': 'parseErrorNoPrimitives',
};

const VALIDATION_ERROR_KEYS: Record<ValidationErrorCode, string> = {
  'icon-count': 'errorIconCount',
  'invalid-display-size': 'errorInvalidDisplaySize',
  'invalid-target-weight': 'errorInvalidTargetWeight',
  'invalid-viewbox': 'errorInvalidViewBox',
  'invalid-stroke': 'errorInvalidStroke',
  'invalid-scale': 'errorInvalidScale',
  'invalid-corner-radius': 'errorInvalidCornerRadius',
};

const STATUS_KEYS: Record<BalanceStatus, string> = {
  balanced: 'statusBalanced',
  'minor-drift': 'statusMinorDrift',
  'needs-fix': 'statusNeedsFix',
};

const WARNING_KEYS: Record<BalanceWarning['code'], string> = {
  'mixed-viewbox': 'warnMixedViewBox',
  'stroke-mismatch': 'warnStrokeMismatch',
  'target-tolerance': 'warnTargetTolerance',
  'mixed-linecap': 'warnMixedLineCap',
  'mixed-linejoin': 'warnMixedLineJoin',
  'non-integer-stroke': 'warnNonIntegerStroke',
  'ink-imbalance': 'warnInkImbalance',
  'aspect-imbalance': 'warnAspectImbalance',
  'corner-radius-mismatch': 'warnCornerRadiusMismatch',
  'optical-center-drift': 'warnOpticalCenterDrift',
};

function fmtNum(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function renderSafePrimitives(
  primitives: SafePrimitive[],
  strokeWidth: number,
  lineCap: LineCap,
  lineJoin: LineJoin,
): ReactNode[] {
  return primitives.map((p, idx) => {
    const commonProps = {
      fill: 'fill' in p && p.fill ? p.fill : 'none',
      stroke: p.stroke ?? 'currentColor',
      strokeWidth,
      strokeLinecap: lineCap,
      strokeLinejoin: lineJoin,
    };
    if (p.tag === 'path') {
      return <path key={idx} {...commonProps} d={p.d} />;
    }
    if (p.tag === 'circle') {
      return <circle key={idx} {...commonProps} cx={p.cx} cy={p.cy} r={p.r} />;
    }
    if (p.tag === 'ellipse') {
      return <ellipse key={idx} {...commonProps} cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} />;
    }
    if (p.tag === 'rect') {
      return (
        <rect
          key={idx}
          {...commonProps}
          x={p.x}
          y={p.y}
          width={p.width}
          height={p.height}
          rx={p.rx}
          ry={p.ry}
        />
      );
    }
    if (p.tag === 'line') {
      return (
        <line
          key={idx}
          stroke={p.stroke ?? 'currentColor'}
          strokeWidth={strokeWidth}
          strokeLinecap={lineCap}
          x1={p.x1}
          y1={p.y1}
          x2={p.x2}
          y2={p.y2}
        />
      );
    }
    if (p.tag === 'polyline') {
      return <polyline key={idx} {...commonProps} points={p.points} />;
    }
    return <polygon key={idx} {...commonProps} points={p.points} />;
  });
}

function statusColor(status: BalanceStatus): string {
  if (status === 'balanced') return 'var(--green, #15803d)';
  if (status === 'minor-drift') return 'var(--amber, #b45309)';
  return 'var(--red, #b91c1c)';
}

function warningColor(severity: BalanceWarning['severity']): string {
  if (severity === 'error') return 'var(--red, #b91c1c)';
  if (severity === 'warning') return 'var(--amber, #b45309)';
  return 'var(--blue, #2563eb)';
}

function formatWarningDetail(
  lang: AppProps['lang'],
  w: BalanceWarning,
  ui: Record<string, string>,
): string {
  if (w.detail) return w.detail;
  if (w.code === 'stroke-mismatch' && w.value !== undefined) {
    return `${fmtNum(lang, w.value, 2)} ${ui.pxUnit}`;
  }
  if (w.code === 'target-tolerance' && w.value !== undefined && w.secondaryValue !== undefined) {
    return `${w.value} (${fmtNum(lang, w.secondaryValue, 2)} ${ui.pxUnit})`;
  }
  if (w.code === 'ink-imbalance' && w.value !== undefined) {
    return `${fmtNum(lang, w.value, 2)}×`;
  }
  if (w.code === 'aspect-imbalance' && w.value !== undefined) {
    return `${fmtNum(lang, w.value, 2)}×`;
  }
  if (w.code === 'corner-radius-mismatch' && w.value !== undefined) {
    return `Δ ${fmtNum(lang, w.value, 2)} ${ui.pxUnit}`;
  }
  if (w.code === 'optical-center-drift' && w.value !== undefined) {
    return formatPercent(lang, w.value / 100);
  }
  if (w.code === 'non-integer-stroke' && w.value !== undefined) {
    return `${w.value}`;
  }
  return '';
}

export default function App({ lang, ui, common }: AppProps) {
  const initial = useMemo(() => createScenario('mixed-libraries'), []);
  const [scenario, setScenario] = useState<ScenarioId>('mixed-libraries');
  const [displaySize, setDisplaySize] = useState<DisplaySize>(initial.displaySize);
  const [targetWeight, setTargetWeight] = useState<number>(initial.targetWeightPx);
  const [icons, setIcons] = useState<IconSlot[]>(initial.icons);
  const [selectedId, setSelectedId] = useState<string>(initial.icons[0].id);
  const [zoom, setZoom] = useState<ZoomFactor>(8);
  const [previewNormalized, setPreviewNormalized] = useState<boolean>(false);
  const [showKeylines, setShowKeylines] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [reportTab, setReportTab] = useState<'css' | 'json'>('css');

  const result = useMemo(
    () => analyzeIconSet(icons, displaySize, targetWeight),
    [icons, displaySize, targetWeight],
  );

  const selectedIcon = useMemo(
    () => icons.find((i) => i.id === selectedId) ?? icons[0],
    [icons, selectedId],
  );

  const selectedMetrics: IconMetrics | undefined = useMemo(
    () => result.icons.find((i) => i.id === selectedIcon?.id) ?? result.icons[0],
    [result.icons, selectedIcon],
  );

  const cssTokens = useMemo(() => buildCssTokens(result), [result]);
  const jsonReport = useMemo(() => buildJsonReport(result), [result]);

  function loadScenario(nextId: ScenarioId) {
    const preset = createScenario(nextId);
    setScenario(nextId);
    setDisplaySize(preset.displaySize);
    setTargetWeight(preset.targetWeightPx);
    setIcons(preset.icons);
    setSelectedId(preset.icons[0].id);
    setPreviewNormalized(false);
  }

  function updateIcon(id: string, patch: Partial<IconSlot>) {
    setIcons((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function addIcon() {
    if (icons.length >= MAX_ICONS) return;
    const nextNum = icons.length + 1;
    const nextId = `icon-${Date.now()}-${nextNum}`;
    const cycleShapes: IconShapeKind[] = ['star', 'circle', 'square', 'arrow-wide', 'phone-tall', 'bell'];
    const shape = cycleShapes[(nextNum - 1) % cycleShapes.length];
    const nextIcon: IconSlot = {
      id: nextId,
      label: `${ui[SHAPE_KEYS[shape]]} ${nextNum}`,
      shape,
      viewBoxWidth: 24,
      viewBoxHeight: 24,
      declaredStroke: 1.5,
      lineCap: 'round',
      lineJoin: 'round',
      scaleFactor: 1,
      cornerRadius: 2,
      rawSvg: '',
    };
    setIcons((prev) => [...prev, nextIcon]);
    setSelectedId(nextId);
  }

  function removeIcon(id: string) {
    if (icons.length <= MIN_ICONS) return;
    const next = icons.filter((item) => item.id !== id);
    setIcons(next);
    if (selectedId === id) {
      setSelectedId(next[0].id);
    }
  }

  function applyFixToIcon(id: string) {
    const metric = result.icons.find((m) => m.id === id);
    if (!metric) return;
    updateIcon(id, { declaredStroke: metric.correctedStroke });
  }

  function applyAllFixes() {
    const map = new Map(result.icons.map((m) => [m.id, m.correctedStroke]));
    setIcons((prev) =>
      prev.map((item) => ({
        ...item,
        declaredStroke: map.get(item.id) ?? item.declaredStroke,
      })),
    );
  }

  function syncCustomSvg(slot: IconSlot) {
    const parsed = parseSafeSvgPrimitives(slot.rawSvg);
    const patch: Partial<IconSlot> = {};
    if (parsed.detectedViewBox) {
      patch.viewBoxWidth = parsed.detectedViewBox.w;
      patch.viewBoxHeight = parsed.detectedViewBox.h;
    }
    if (parsed.detectedStroke !== undefined) patch.declaredStroke = parsed.detectedStroke;
    if (parsed.detectedCap) patch.lineCap = parsed.detectedCap;
    if (parsed.detectedJoin) patch.lineJoin = parsed.detectedJoin;
    if (Object.keys(patch).length > 0) updateIcon(slot.id, patch);
  }

  // Balance chart geometry (viewBox 0 0 640 220, accessible via aria-label only)
  const chartMaxY = Math.max(
    targetWeight * 1.45,
    result.maxRenderedStrokePx * 1.25,
    2.5,
  );
  const chartW = 640;
  const chartH = 220;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const yPos = (val: number) => padT + plotH - (Math.min(chartMaxY, Math.max(0, val)) / chartMaxY) * plotH;
  const bandTop = yPos(result.toleranceMaxPx);
  const bandBottom = yPos(result.toleranceMinPx);
  const targetY = yPos(result.targetWeightPx);
  const slotStep = plotW / Math.max(1, result.icons.length);
  const barWidth = Math.min(48, Math.max(18, slotStep * 0.48));

  // Keyline loupe sizing (clamped cleanly for 320px viewports)
  const loupePx = Math.min(240, Math.max(144, displaySize * zoom));
  const loupeScaleFactor = zoom >= 8 ? 224 : 184;
  const loupeRenderSize = Math.min(loupeScaleFactor, loupePx);
  const loupeKeylines = selectedMetrics
    ? getKeylineRects(selectedMetrics.viewBoxWidth, selectedMetrics.viewBoxHeight)
    : undefined;

  return (
    <div className="stack">
      {/* Top Scenario & Display Controls */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
          <label style={{ flex: '1 1 220px', minWidth: 0 }}>
            {ui.scenarioLabel}
            <select
              value={scenario}
              onChange={(e) => loadScenario(e.target.value as ScenarioId)}
            >
              {SCENARIO_IDS.map((id) => (
                <option key={id} value={id}>
                  {ui[SCENARIO_KEYS[id]]}
                </option>
              ))}
            </select>
          </label>

          <label style={{ flex: '0 1 135px', minWidth: 0 }}>
            {ui.displaySize}
            <select
              value={displaySize}
              onChange={(e) => setDisplaySize(Number(e.target.value) as DisplaySize)}
            >
              {DISPLAY_SIZES.map((sz) => (
                <option key={sz} value={sz}>
                  {sz} {ui.pxUnit}
                </option>
              ))}
            </select>
          </label>

          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <Range
              label={ui.targetWeight}
              value={targetWeight}
              min={MIN_TARGET_WEIGHT}
              max={MAX_TARGET_WEIGHT}
              step={0.05}
              unit={` ${ui.pxUnit}`}
              onChange={setTargetWeight}
            />
          </div>
        </div>

        <div className="row" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div className="actions" style={{ flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className={previewNormalized ? 'btn' : 'btn primary'}
              onClick={() => setPreviewNormalized(false)}
            >
              <IconEye size={16} aria-hidden />
              {ui.previewOriginal}
            </button>
            <button
              type="button"
              className={previewNormalized ? 'btn primary' : 'btn'}
              onClick={() => setPreviewNormalized(true)}
            >
              <IconSparkles size={16} aria-hidden />
              {ui.previewNormalized}
            </button>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: 6, marginInlineStart: 'auto' }}>
            <button
              type="button"
              className="btn"
              onClick={applyAllFixes}
              disabled={result.icons.every((m) => Math.abs(m.declaredStroke - m.correctedStroke) < 0.01)}
            >
              <IconCheck size={16} aria-hidden />
              {ui.applyAllFixes}
            </button>
            <button
              type="button"
              className="btn"
              onClick={addIcon}
              disabled={icons.length >= MAX_ICONS}
            >
              <IconPlus size={16} aria-hidden />
              {ui.addIcon} ({icons.length}/{MAX_ICONS})
            </button>
            <button type="button" className="btn" onClick={() => loadScenario(scenario)}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetScenario}
            </button>
          </div>
        </div>

        {result.validationErrors.length > 0 && (
          <div role="alert" className="stack" style={{ gap: 4 }}>
            {result.validationErrors.map((code) => (
              <p key={code} style={{ color: 'var(--red, #b91c1c)', margin: 0 }}>
                {ui[VALIDATION_ERROR_KEYS[code]]}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Summary KPI Row */}
      <div
        className="pair"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: 12,
        }}
      >
        <div className="panel stat">
          <span className="meta">{ui.balanceScore}</span>
          <strong style={{ color: statusColor(result.status) }}>
            {result.balanceScore}/100
          </strong>
          <span className="meta" style={{ color: statusColor(result.status) }}>
            {ui[STATUS_KEYS[result.status]]}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.strokeSpread}</span>
          <strong>
            {fmtNum(lang, result.strokeSpreadPx, 2)} {ui.pxUnit}
          </strong>
          <span className="meta">
            {fmtNum(lang, result.minRenderedStrokePx, 2)}–{fmtNum(lang, result.maxRenderedStrokePx, 2)} {ui.pxUnit}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.avgStroke}</span>
          <strong>
            {fmtNum(lang, result.avgRenderedStrokePx, 2)} {ui.pxUnit}
          </strong>
          <span className="meta">
            {ui.targetLine}: {fmtNum(lang, result.targetWeightPx, 2)} {ui.pxUnit}
          </span>
        </div>

        <div className="panel stat">
          <span className="meta">{ui.inkRatio}</span>
          <strong>{fmtNum(lang, result.inkSpreadRatio, 2)}×</strong>
          <span className="meta">
            {ui.toleranceBand}: {fmtNum(lang, result.toleranceMinPx, 2)}–{fmtNum(lang, result.toleranceMaxPx, 2)}
          </span>
        </div>
      </div>

      {/* Side-by-Side Icon Comparison Strip */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
            <IconLayoutGrid size={18} aria-hidden />
            {ui.sideBySideHeading}
          </h2>
          <span className="meta">
            {displaySize} {ui.pxUnit} · {previewNormalized ? ui.previewNormalized : ui.previewOriginal}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))',
            gap: 10,
          }}
        >
          {result.icons.map((metric) => {
            const isSelected = metric.id === selectedIcon?.id;
            const activeStroke = previewNormalized ? metric.correctedStroke : metric.declaredStroke;
            const displayStroke = previewNormalized ? result.targetWeightPx : metric.renderedStrokePx;
            const badgeOk = previewNormalized || metric.withinTolerance;
            return (
              <button
                key={metric.id}
                type="button"
                onClick={() => setSelectedId(metric.id)}
                className="panel stack"
                style={{
                  textAlign: 'center',
                  alignItems: 'center',
                  gap: 6,
                  padding: 12,
                  cursor: 'pointer',
                  minWidth: 0,
                  border: isSelected ? '2px solid var(--blue, #2563eb)' : '1px solid var(--line, #d4d4d8)',
                  background: isSelected ? 'var(--tint, rgba(37,99,235,0.06))' : 'transparent',
                }}
              >
                <div
                  style={{
                    width: Math.max(48, displaySize + 16),
                    height: Math.max(48, displaySize + 16),
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: 8,
                    border: '1px dashed var(--line, #cbd5e1)',
                  }}
                >
                  <svg
                    width={displaySize}
                    height={displaySize}
                    viewBox={`0 0 ${metric.viewBoxWidth} ${metric.viewBoxHeight}`}
                    fill="none"
                    style={{
                      display: 'block',
                      transform: `scale(${metric.scaleFactor})`,
                      overflow: 'visible',
                    }}
                    aria-hidden="true"
                  >
                    {renderSafePrimitives(
                      metric.primitives,
                      activeStroke,
                      metric.lineCap,
                      metric.lineJoin,
                    )}
                  </svg>
                </div>

                <strong style={{ fontSize: 13, overflowWrap: 'anywhere' }}>{metric.label}</strong>
                <span className="meta" dir="ltr">
                  {metric.viewBoxWidth}×{metric.viewBoxHeight} · sw {fmtNum(lang, activeStroke, 2)}
                </span>
                <span
                  className="meta"
                  style={{
                    fontWeight: 600,
                    color: badgeOk ? 'var(--green, #15803d)' : 'var(--red, #b91c1c)',
                  }}
                  dir="ltr"
                >
                  {ui.renderedLabel}: {fmtNum(lang, displayStroke, 2)} {ui.pxUnit}
                </span>
              </button>
            );
          })}
        </div>
        <p className="meta" style={{ margin: 0 }}>
          {ui.loupeClickHint}
        </p>
      </div>

      {/* Main Split: Keyline Loupe + Balance Chart */}
      <div className="split">
        {/* Keyline Inspection Loupe */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconEye size={18} aria-hidden />
              {ui.loupeHeading}
            </h2>
            <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
              {ZOOM_FACTORS.map((z) => (
                <button
                  key={z}
                  type="button"
                  className={zoom === z ? 'btn primary' : 'btn'}
                  onClick={() => setZoom(z)}
                >
                  {z}
                  {ui.zoomSuffix}
                </button>
              ))}
            </div>
          </div>

          <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
            <label className="check">
              <input
                type="checkbox"
                checked={showKeylines}
                onChange={(e) => setShowKeylines(e.target.checked)}
              />
              {ui.showKeylines}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={showGrid}
                onChange={(e) => setShowGrid(e.target.checked)}
              />
              {ui.showGrid}
            </label>
          </div>

          {selectedMetrics && loupeKeylines && (
            <>
              <div
                style={{
                  display: 'grid',
                  placeItems: 'center',
                  padding: 16,
                  borderRadius: 10,
                  border: '1px solid var(--line, #d4d4d8)',
                  background: 'var(--surface, rgba(127,127,127,0.04))',
                }}
              >
                <svg
                  width={loupeRenderSize}
                  height={loupeRenderSize}
                  viewBox={`0 0 ${selectedMetrics.viewBoxWidth} ${selectedMetrics.viewBoxHeight}`}
                  role="img"
                  aria-label={selectedMetrics.label}
                  style={{ maxWidth: '100%', height: 'auto', display: 'block' }}
                >
                  {/* Pixel grid */}
                  {showGrid &&
                    Array.from({ length: selectedMetrics.viewBoxWidth + 1 }, (_, i) => (
                      <line
                        key={`gx-${i}`}
                        x1={i}
                        y1={0}
                        x2={i}
                        y2={selectedMetrics.viewBoxHeight}
                        stroke="currentColor"
                        strokeOpacity={i === selectedMetrics.viewBoxWidth / 2 ? 0.28 : 0.09}
                        strokeWidth={selectedMetrics.viewBoxWidth / 240}
                      />
                    ))}
                  {showGrid &&
                    Array.from({ length: selectedMetrics.viewBoxHeight + 1 }, (_, i) => (
                      <line
                        key={`gy-${i}`}
                        x1={0}
                        y1={i}
                        x2={selectedMetrics.viewBoxWidth}
                        y2={i}
                        stroke="currentColor"
                        strokeOpacity={i === selectedMetrics.viewBoxHeight / 2 ? 0.28 : 0.09}
                        strokeWidth={selectedMetrics.viewBoxHeight / 240}
                      />
                    ))}

                  {/* Keyline guide shapes */}
                  {showKeylines && (
                    <g fill="none" strokeWidth={selectedMetrics.viewBoxWidth / 160} strokeDasharray="0.6 0.5">
                      <rect
                        x={loupeKeylines.square.x}
                        y={loupeKeylines.square.y}
                        width={loupeKeylines.square.width}
                        height={loupeKeylines.square.height}
                        rx={loupeKeylines.square.rx}
                        stroke="#2563eb"
                        strokeOpacity={0.55}
                      />
                      <circle
                        cx={selectedMetrics.viewBoxWidth / 2}
                        cy={selectedMetrics.viewBoxHeight / 2}
                        r={loupeKeylines.circle.r}
                        stroke="#059669"
                        strokeOpacity={0.55}
                      />
                      <rect
                        x={loupeKeylines['horizontal-rect'].x}
                        y={loupeKeylines['horizontal-rect'].y}
                        width={loupeKeylines['horizontal-rect'].width}
                        height={loupeKeylines['horizontal-rect'].height}
                        rx={loupeKeylines['horizontal-rect'].rx}
                        stroke="#d97706"
                        strokeOpacity={0.45}
                      />
                      <rect
                        x={loupeKeylines['vertical-rect'].x}
                        y={loupeKeylines['vertical-rect'].y}
                        width={loupeKeylines['vertical-rect'].width}
                        height={loupeKeylines['vertical-rect'].height}
                        rx={loupeKeylines['vertical-rect'].rx}
                        stroke="#7c3aed"
                        strokeOpacity={0.45}
                      />
                    </g>
                  )}

                  {/* Active Icon Primitives */}
                  <g
                    fill="none"
                    transform={`translate(${selectedMetrics.viewBoxWidth / 2} ${selectedMetrics.viewBoxHeight / 2}) scale(${selectedMetrics.scaleFactor}) translate(${-selectedMetrics.viewBoxWidth / 2} ${-selectedMetrics.viewBoxHeight / 2})`}
                  >
                    {renderSafePrimitives(
                      selectedMetrics.primitives,
                      previewNormalized ? selectedMetrics.correctedStroke : selectedMetrics.declaredStroke,
                      selectedMetrics.lineCap,
                      selectedMetrics.lineJoin,
                    )}
                  </g>

                  {/* Geometric & Optical Center Markers */}
                  <circle
                    cx={selectedMetrics.geometricCenter.x}
                    cy={selectedMetrics.geometricCenter.y}
                    r={selectedMetrics.viewBoxWidth * 0.025}
                    fill="#2563eb"
                  />
                  <circle
                    cx={selectedMetrics.opticalCenter.x}
                    cy={selectedMetrics.opticalCenter.y}
                    r={selectedMetrics.viewBoxWidth * 0.028}
                    fill="#dc2626"
                    fillOpacity={0.85}
                  />
                </svg>
              </div>

              <div className="row" style={{ flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
                <span className="meta">
                  <span style={{ color: '#2563eb', fontWeight: 700 }}>●</span> {ui.geometricCenterLabel}:{' '}
                  <span dir="ltr">
                    ({fmtNum(lang, selectedMetrics.geometricCenter.x, 1)}, {fmtNum(lang, selectedMetrics.geometricCenter.y, 1)})
                  </span>
                </span>
                <span className="meta">
                  <span style={{ color: '#dc2626', fontWeight: 700 }}>●</span> {ui.opticalCenterLabel}:{' '}
                  <span dir="ltr">
                    ({fmtNum(lang, selectedMetrics.opticalCenter.x, 1)}, {fmtNum(lang, selectedMetrics.opticalCenter.y, 1)})
                  </span>
                </span>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.keylineLegend}
              </p>
            </>
          )}
        </div>

        {/* Interactive SVG Balance Chart */}
        <div className="panel stack">
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
            <IconInfoCircle size={18} aria-hidden />
            {ui.chartHeading}
          </h2>

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            role="img"
            aria-label={ui.chartAriaLabel}
            style={{ width: '100%', height: 'auto', display: 'block' }}
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const val = chartMaxY * t;
              const y = yPos(val);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.12}
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize={11}
                    fill="currentColor"
                    opacity={0.7}
                  >
                    {val.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* ±10% tolerance band */}
            <rect
              x={padL}
              y={bandTop}
              width={plotW}
              height={Math.max(2, bandBottom - bandTop)}
              fill="#10b981"
              fillOpacity={0.14}
            />

            {/* Target weight line */}
            <line
              x1={padL}
              y1={targetY}
              x2={chartW - padR}
              y2={targetY}
              stroke="#059669"
              strokeWidth={2}
              strokeDasharray="6 4"
            />

            {/* Bars for each icon */}
            {result.icons.map((metric, idx) => {
              const centerX = padL + slotStep * idx + slotStep / 2;
              const val = previewNormalized ? result.targetWeightPx : metric.renderedStrokePx;
              const topY = yPos(val);
              const barH = Math.max(2, padT + plotH - topY);
              const inBand = previewNormalized || metric.withinTolerance;
              const barColor = inBand ? '#2563eb' : '#dc2626';
              const shortLabel =
                metric.label.length > 12 ? metric.label.slice(0, 11) + '…' : metric.label;
              return (
                <g key={metric.id} onClick={() => setSelectedId(metric.id)} style={{ cursor: 'pointer' }}>
                  <rect
                    x={centerX - barWidth / 2}
                    y={topY}
                    width={barWidth}
                    height={barH}
                    rx={4}
                    fill={barColor}
                    fillOpacity={metric.id === selectedIcon?.id ? 0.95 : 0.7}
                  />
                  <text
                    x={centerX}
                    y={Math.max(12, topY - 6)}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={600}
                    fill="currentColor"
                  >
                    {val.toFixed(2)}
                  </text>
                  <text
                    x={centerX}
                    y={chartH - 18}
                    textAnchor="middle"
                    fontSize={11}
                    fill="currentColor"
                    opacity={0.85}
                  >
                    {shortLabel}
                  </text>
                  <text
                    x={centerX}
                    y={chartH - 5}
                    textAnchor="middle"
                    fontSize={10}
                    fill="currentColor"
                    opacity={0.6}
                  >
                    {metric.viewBoxWidth}px
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
            <span className="meta">
              <span style={{ color: '#059669', fontWeight: 700 }}>━━</span> {ui.legendTarget}:{' '}
              <span dir="ltr">
                {fmtNum(lang, result.targetWeightPx, 2)} {ui.pxUnit}
              </span>
            </span>
            <span className="meta">
              <span style={{ color: '#10b981', fontWeight: 700 }}>■</span> {ui.legendTolerance}:{' '}
              <span dir="ltr">
                {fmtNum(lang, result.toleranceMinPx, 2)}–{fmtNum(lang, result.toleranceMaxPx, 2)}
              </span>
            </span>
            <span className="meta">
              <span style={{ color: '#2563eb', fontWeight: 700 }}>■</span> {ui.inTolerance}
            </span>
            <span className="meta">
              <span style={{ color: '#dc2626', fontWeight: 700 }}>■</span> {ui.outTolerance}
            </span>
          </div>
        </div>
      </div>

      {/* Selected Icon Slot Editor */}
      {selectedIcon && selectedMetrics && (
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.slotEditorHeading}: {selectedIcon.label}
            </h2>
            <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                onClick={() => applyFixToIcon(selectedIcon.id)}
                disabled={Math.abs(selectedIcon.declaredStroke - selectedMetrics.correctedStroke) < 0.01}
              >
                <IconCheck size={16} aria-hidden />
                {ui.applyFix} ({fmtNum(lang, selectedMetrics.correctedStroke, 2)})
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => removeIcon(selectedIcon.id)}
                disabled={icons.length <= MIN_ICONS}
              >
                <IconTrash size={16} aria-hidden />
                {ui.removeIcon}
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
              gap: 10,
            }}
          >
            <label>
              {ui.iconLabel}
              <input
                type="text"
                value={selectedIcon.label}
                maxLength={32}
                onChange={(e) => updateIcon(selectedIcon.id, { label: e.target.value })}
              />
            </label>

            <label>
              {ui.shape}
              <select
                value={selectedIcon.shape}
                onChange={(e) => updateIcon(selectedIcon.id, { shape: e.target.value as IconShapeKind })}
              >
                {SHAPE_KINDS.map((sh) => (
                  <option key={sh} value={sh}>
                    {ui[SHAPE_KEYS[sh]]}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {ui.viewBoxWidth}
              <input
                type="number"
                min={MIN_VIEWBOX}
                max={MAX_VIEWBOX}
                step={1}
                value={selectedIcon.viewBoxWidth}
                onChange={(e) => updateIcon(selectedIcon.id, { viewBoxWidth: Number(e.target.value) })}
              />
            </label>

            <label>
              {ui.viewBoxHeight}
              <input
                type="number"
                min={MIN_VIEWBOX}
                max={MAX_VIEWBOX}
                step={1}
                value={selectedIcon.viewBoxHeight}
                onChange={(e) => updateIcon(selectedIcon.id, { viewBoxHeight: Number(e.target.value) })}
              />
            </label>

            <label>
              {ui.declaredStroke}
              <input
                type="number"
                min={MIN_STROKE}
                max={MAX_STROKE}
                step={0.05}
                value={selectedIcon.declaredStroke}
                onChange={(e) => updateIcon(selectedIcon.id, { declaredStroke: Number(e.target.value) })}
              />
            </label>

            <label>
              {ui.scaleFactor}
              <input
                type="number"
                min={MIN_SCALE}
                max={MAX_SCALE}
                step={0.05}
                value={selectedIcon.scaleFactor}
                onChange={(e) => updateIcon(selectedIcon.id, { scaleFactor: Number(e.target.value) })}
              />
            </label>

            <label>
              {ui.cornerRadius}
              <input
                type="number"
                min={MIN_CORNER_RADIUS}
                max={MAX_CORNER_RADIUS}
                step={0.5}
                value={selectedIcon.cornerRadius}
                onChange={(e) => updateIcon(selectedIcon.id, { cornerRadius: Number(e.target.value) })}
              />
            </label>

            <label>
              {ui.lineCap}
              <select
                value={selectedIcon.lineCap}
                onChange={(e) => updateIcon(selectedIcon.id, { lineCap: e.target.value as LineCap })}
              >
                {LINE_CAPS.map((cap) => (
                  <option key={cap} value={cap}>
                    {ui[CAP_KEYS[cap]]}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {ui.lineJoin}
              <select
                value={selectedIcon.lineJoin}
                onChange={(e) => updateIcon(selectedIcon.id, { lineJoin: e.target.value as LineJoin })}
              >
                {LINE_JOINS.map((join) => (
                  <option key={join} value={join}>
                    {ui[JOIN_KEYS[join]]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedIcon.shape === 'custom' && (
            <div className="stack" style={{ gap: 8 }}>
              <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                <label htmlFor="custom-svg-input">{ui.rawSvgLabel}</label>
                <button
                  type="button"
                  className="btn"
                  onClick={() => syncCustomSvg(selectedIcon)}
                >
                  <IconRefresh size={16} aria-hidden />
                  {ui.autoDetectSvg}
                </button>
              </div>
              <textarea
                id="custom-svg-input"
                dir="ltr"
                rows={5}
                value={selectedIcon.rawSvg}
                placeholder={ui.rawSvgPlaceholder}
                onChange={(e) => updateIcon(selectedIcon.id, { rawSvg: e.target.value })}
                style={{ fontFamily: 'monospace', fontSize: 13 }}
              />
              {selectedMetrics.parseError && (
                <p role="alert" style={{ color: 'var(--red, #b91c1c)', margin: 0 }}>
                  {ui[PARSE_ERROR_KEYS[selectedMetrics.parseError]]}
                </p>
              )}
              {selectedMetrics.strippedCount > 0 && !selectedMetrics.parseError && (
                <p className="meta" style={{ margin: 0, color: 'var(--amber, #b45309)' }}>
                  {ui.strippedHint}: {selectedMetrics.strippedCount}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* System Consistency Warnings */}
      <div className="panel stack">
        <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
          <IconAlertTriangle size={18} aria-hidden />
          {ui.warningsHeading} ({result.warnings.length})
        </h2>

        {result.warnings.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--green, #15803d)', display: 'flex', gap: 6, alignItems: 'center' }}>
            <IconCheck size={16} aria-hidden />
            {ui.noWarnings}
          </p>
        ) : (
          <ul className="stack" style={{ margin: 0, paddingInlineStart: 18, gap: 6 }}>
            {result.warnings.map((w, idx) => {
              const detail = formatWarningDetail(lang, w, ui);
              return (
                <li key={`${w.code}-${idx}`} style={{ color: warningColor(w.severity) }}>
                  <span>{ui[WARNING_KEYS[w.code]]}</span>
                  {detail && (
                    <strong dir="ltr" style={{ marginInlineStart: 6 }}>
                      ({detail})
                    </strong>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Detailed Audit Table */}
      <div className="panel stack">
        <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
          <IconTable size={18} aria-hidden />
          {ui.tableHeading}
        </h2>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colIcon}</th>
                <th>{ui.colViewBox}</th>
                <th>{ui.colDeclared}</th>
                <th>{ui.colRendered}</th>
                <th>{ui.colCorrected}</th>
                <th>{ui.colSnap}</th>
                <th>{ui.colInk}</th>
                <th>{ui.colFill}</th>
                <th>{ui.colAspect}</th>
                <th>{ui.colCenterOffset}</th>
                <th>{ui.colKeyline}</th>
                <th>{ui.colComplexity}</th>
                <th>{ui.colWeight}</th>
                <th>{ui.colStatus}</th>
              </tr>
            </thead>
            <tbody>
              {result.icons.map((m) => (
                <tr key={m.id}>
                  <td>{m.label}</td>
                  <td dir="ltr">
                    {m.viewBoxWidth}×{m.viewBoxHeight}
                  </td>
                  <td dir="ltr">{fmtNum(lang, m.declaredStroke, 2)}</td>
                  <td dir="ltr">
                    <strong>
                      {fmtNum(lang, m.renderedStrokePx, 2)} {ui.pxUnit}
                    </strong>
                    <div className="meta">
                      {m.isIntegerRendered
                        ? ui.gridFitInteger
                        : m.isHalfStepRendered
                          ? ui.gridFitHalf
                          : ui.gridFitFractional}
                    </div>
                  </td>
                  <td dir="ltr">{fmtNum(lang, m.correctedStroke, 2)}</td>
                  <td dir="ltr">{fmtNum(lang, m.correctedStrokeQuarterSnap, 2)}</td>
                  <td dir="ltr">{formatPercent(lang, m.inkDensity)}</td>
                  <td dir="ltr">{formatPercent(lang, m.bboxFillRatio)}</td>
                  <td dir="ltr">{fmtNum(lang, m.aspectRatio, 2)}</td>
                  <td dir="ltr">{formatPercent(lang, m.centerOffsetPct / 100)}</td>
                  <td>
                    {ui[KEYLINE_KEYS[m.keylineKind]]} ({m.keylineFitScore})
                  </td>
                  <td dir="ltr">{m.complexityScore}</td>
                  <td dir="ltr">{m.visualWeightIndex}</td>
                  <td
                    style={{
                      fontWeight: 600,
                      color: m.withinTolerance ? 'var(--green, #15803d)' : 'var(--red, #b91c1c)',
                    }}
                  >
                    {m.withinTolerance ? ui.inTolerance : ui.outTolerance}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Export CSS Tokens & JSON Audit Report */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
            <IconCode size={18} aria-hidden />
            {ui.tokensHeading}
          </h2>
          <div className="actions" style={{ gap: 6 }}>
            <button
              type="button"
              className={reportTab === 'css' ? 'btn primary' : 'btn'}
              onClick={() => setReportTab('css')}
            >
              {ui.cssTab}
            </button>
            <button
              type="button"
              className={reportTab === 'json' ? 'btn primary' : 'btn'}
              onClick={() => setReportTab('json')}
            >
              {ui.jsonTab}
            </button>
          </div>
        </div>

        <pre
          dir="ltr"
          className="output"
          style={{
            margin: 0,
            overflowX: 'auto',
            maxWidth: '100%',
            whiteSpace: 'pre',
            fontSize: 12.5,
          }}
        >
          {reportTab === 'css' ? cssTokens : jsonReport}
        </pre>

        <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
          <Copy common={common} text={cssTokens}>
            {ui.copyCss}
          </Copy>
          <Copy common={common} text={jsonReport}>
            {ui.copyJson}
          </Copy>
          <Download
            common={common}
            text={reportTab === 'css' ? cssTokens : jsonReport}
            name={reportTab === 'css' ? 'icon-stroke-tokens.css' : 'icon-balance-audit.json'}
            type={reportTab === 'css' ? 'text/css' : 'application/json'}
          />
        </div>
      </div>
    </div>
  );
}
