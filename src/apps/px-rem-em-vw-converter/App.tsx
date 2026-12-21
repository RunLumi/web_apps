import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconCode,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  BOUNDS,
  DEFAULT_CONTEXT,
  DEFAULT_SAMPLE_CSS,
  MATRIX_UNITS,
  ROOT_PRESETS,
  UNIT_SUFFIX,
  VIEWPORT_PRESETS,
  buildScaleCsv,
  buildScaleTable,
  calculateFluidClamp,
  computeClampAtViewport,
  convertAllUnits,
  convertCssBulk,
  findNearestTailwind,
  formatCssNumber,
  formatWithUnit,
  parseBoundedNumber,
  type BulkConvertOptions,
  type ClampResult,
  type ClampWarningCode,
  type ConversionContext,
  type CssUnit,
  type MatrixUnit,
  type ValidationErrorCode,
  type ValidationField,
} from './units';

type ActiveTab = 'matrix' | 'clamp' | 'bulk' | 'scale';

type ClampPreset = {
  id: string;
  labelKey: string;
  minSize: string;
  maxSize: string;
  minVp: string;
  maxVp: string;
};

const CLAMP_PRESETS: readonly ClampPreset[] = [
  { id: 'body', labelKey: 'clampPresetBody', minSize: '16', maxSize: '18', minVp: '375', maxVp: '1440' },
  { id: 'subhead', labelKey: 'clampPresetSubhead', minSize: '20', maxSize: '28', minVp: '375', maxVp: '1440' },
  { id: 'heading', labelKey: 'clampPresetHeading', minSize: '24', maxSize: '48', minVp: '375', maxVp: '1440' },
  { id: 'hero', labelKey: 'clampPresetHero', minSize: '32', maxSize: '72', minVp: '375', maxVp: '1440' },
  { id: 'badZoom', labelKey: 'clampPresetBadZoom', minSize: '16', maxSize: '64', minVp: '320', maxVp: '1440' },
];

const INITIAL_CONTEXT: ConversionContext = { ...DEFAULT_CONTEXT };
const INITIAL_BULK_OPTIONS: BulkConvertOptions = {
  skipOnePx: true,
  skipMediaQueries: true,
  skipShadows: true,
  skipBorderWidth: true,
};

function formatZoomFactor(lang: AppProps['lang'], factor: number): string {
  if (!Number.isFinite(factor)) return '—';
  try {
    return new Intl.NumberFormat(lang, {
      style: 'percent',
      maximumFractionDigits: 0,
    }).format(factor);
  } catch {
    return `${Math.round(factor * 100)}%`;
  }
}

function getFieldLabel(ui: Record<string, string>, field: ValidationField): string {
  switch (field) {
    case 'value':
      return ui.fieldValue;
    case 'rootPx':
      return ui.fieldRootPx;
    case 'parentPx':
      return ui.fieldParentPx;
    case 'viewportWidth':
      return ui.fieldViewportWidth;
    case 'viewportHeight':
      return ui.fieldViewportHeight;
    case 'minSize':
      return ui.fieldMinSize;
    case 'maxSize':
      return ui.fieldMaxSize;
    case 'minViewport':
      return ui.fieldMinViewport;
    case 'maxViewport':
      return ui.fieldMaxViewport;
  }
}

function getErrorMessage(
  ui: Record<string, string>,
  field: ValidationField,
  code: ValidationErrorCode,
): string {
  const fieldName = getFieldLabel(ui, field);
  switch (code) {
    case 'empty':
      return `${fieldName}: ${ui.errEmpty}`;
    case 'invalid_number':
      return `${fieldName}: ${ui.errInvalidNumber}`;
    case 'out_of_range':
      return `${fieldName}: ${ui.errOutOfRange}`;
    case 'invalid_viewport_range':
      return ui.errViewportRange;
  }
}

function getUnitLabel(ui: Record<string, string>, unit: MatrixUnit): string {
  switch (unit) {
    case 'px':
      return ui.unitLabelPx;
    case 'rem':
      return ui.unitLabelRem;
    case 'em':
      return ui.unitLabelEm;
    case 'vw':
      return ui.unitLabelVw;
    case 'vh':
      return ui.unitLabelVh;
    case 'pt':
      return ui.unitLabelPt;
    case 'pct':
      return ui.unitLabelPct;
  }
}

function getViewportLabel(ui: Record<string, string>, id: string): string {
  switch (id) {
    case 'mobile':
      return ui.vpMobile;
    case 'tablet':
      return ui.vpTablet;
    case 'laptop':
      return ui.vpLaptop;
    case 'desktop':
      return ui.vpDesktop;
    default:
      return ui.vpWide;
  }
}

function getWarningText(ui: Record<string, string>, code: ClampWarningCode): string {
  switch (code) {
    case 'ratio_over_2_5':
      return ui.wcagWarnRatio;
    case 'negative_intercept':
      return ui.wcagWarnIntercept;
    case 'zoom_500_under_2x':
      return ui.wcagWarnZoom500;
    case 'vw_dominant':
      return ui.wcagWarnVwDominant;
  }
}

function buildMatrixInputs(
  value: number,
  sourceUnit: MatrixUnit,
  ctx: ConversionContext,
): Record<MatrixUnit, string> {
  const matrix = convertAllUnits(value, sourceUnit, ctx);
  return {
    px: formatCssNumber(matrix.px, 4),
    rem: formatCssNumber(matrix.rem, 4),
    em: formatCssNumber(matrix.em, 4),
    vw: formatCssNumber(matrix.vw, 4),
    vh: formatCssNumber(matrix.vh, 4),
    pt: formatCssNumber(matrix.pt, 4),
    pct: formatCssNumber(matrix.pct, 2),
  };
}

function FluidCurveChart({ result, ariaLabel }: { result: ClampResult; ariaLabel: string }) {
  const width = 640;
  const height = 250;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 28;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const vpMin = 280;
  const vpMax = 2000;
  const yFloor = Math.max(0, Math.floor((result.lowPx * 0.85) / 4) * 4);
  const yCeil = Math.max(yFloor + 8, Math.ceil((result.highPx * 1.12) / 4) * 4);

  const mapX = (vp: number): number => padLeft + ((vp - vpMin) / (vpMax - vpMin)) * plotW;
  const mapY = (px: number): number => padTop + plotH - ((px - yFloor) / (yCeil - yFloor)) * plotH;

  const curveSamples = 80;
  const pathParts: string[] = [];
  for (let i = 0; i <= curveSamples; i++) {
    const vp = vpMin + ((vpMax - vpMin) * i) / curveSamples;
    const pt = computeClampAtViewport(
      vp,
      result.lowPx,
      result.highPx,
      result.yInterceptPx,
      result.slope,
      1,
    );
    const x = mapX(vp).toFixed(1);
    const y = mapY(pt.computedPx).toFixed(1);
    pathParts.push(`${i === 0 ? 'M' : 'L'}${x},${y}`);
  }
  const curvePath = pathParts.join(' ');

  const fluidStartX = mapX(Math.max(vpMin, result.minViewportPx));
  const fluidEndX = mapX(Math.min(vpMax, result.maxViewportPx));
  const fluidBandW = Math.max(0, fluidEndX - fluidStartX);

  const yTicks = 4;
  const yTickValues: number[] = [];
  for (let i = 0; i <= yTicks; i++) {
    yTickValues.push(yFloor + ((yCeil - yFloor) * i) / yTicks);
  }

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', maxWidth: '100%', height: 'auto', display: 'block' }}
    >
      <rect
        x={padLeft}
        y={padTop}
        width={plotW}
        height={plotH}
        rx={6}
        fill="rgba(148, 163, 184, 0.08)"
        stroke="rgba(148, 163, 184, 0.25)"
        strokeWidth={1}
      />

      {fluidBandW > 0 && (
        <rect
          x={fluidStartX}
          y={padTop}
          width={fluidBandW}
          height={plotH}
          fill="rgba(37, 99, 235, 0.09)"
        />
      )}

      {yTickValues.map((val) => {
        const y = mapY(val);
        return (
          <g key={val}>
            <line
              x1={padLeft}
              y1={y}
              x2={padLeft + plotW}
              y2={y}
              stroke="rgba(148, 163, 184, 0.28)"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              fill="currentColor"
              opacity={0.7}
            >
              {formatCssNumber(val, 0)}
            </text>
          </g>
        );
      })}

      <line
        x1={fluidStartX}
        y1={padTop}
        x2={fluidStartX}
        y2={padTop + plotH}
        stroke="rgba(37, 99, 235, 0.45)"
        strokeDasharray="4 3"
        strokeWidth={1}
      />
      <line
        x1={fluidEndX}
        y1={padTop}
        x2={fluidEndX}
        y2={padTop + plotH}
        stroke="rgba(37, 99, 235, 0.45)"
        strokeDasharray="4 3"
        strokeWidth={1}
      />

      <path
        d={curvePath}
        fill="none"
        stroke="var(--blue, #2563eb)"
        strokeWidth={2.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {result.points.map((pt, idx) => {
        const cx = mapX(pt.viewportPx);
        const cy = mapY(pt.computedPx);
        // Stagger close labels (320 vs 375) so numbers never overlap
        const isTightLeft = pt.viewportPx === 320;
        const labelY = isTightLeft ? cy + 16 : cy - 10;
        const xLabelY = idx === 0 ? height - 10 : idx === 1 ? height - 22 : height - 10;
        return (
          <g key={pt.viewportPx}>
            <circle
              cx={cx}
              cy={cy}
              r={4.2}
              fill={pt.clampedState === 'fluid' ? 'var(--blue, #2563eb)' : '#64748b'}
              stroke="#ffffff"
              strokeWidth={1.5}
            />
            <text
              x={cx}
              y={labelY}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill="currentColor"
            >
              {formatCssNumber(pt.computedPx, 1)}
            </text>
            <text
              x={cx}
              y={xLabelY}
              textAnchor="middle"
              fontSize="10"
              fill="currentColor"
              opacity={0.72}
            >
              {pt.viewportPx}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('matrix');

  // Shared CSS context inputs
  const [rootPxInput, setRootPxInput] = useState(String(INITIAL_CONTEXT.rootPx));
  const [parentPxInput, setParentPxInput] = useState(String(INITIAL_CONTEXT.parentPx));
  const [vpWidthInput, setVpWidthInput] = useState(String(INITIAL_CONTEXT.viewportWidth));
  const [vpHeightInput, setVpHeightInput] = useState(String(INITIAL_CONTEXT.viewportHeight));

  // Matrix state (driven by active source unit & numeric value)
  const [matrixInputs, setMatrixInputs] = useState<Record<MatrixUnit, string>>(() =>
    buildMatrixInputs(16, 'px', INITIAL_CONTEXT),
  );
  const [activeUnit, setActiveUnit] = useState<MatrixUnit>('px');
  const [activePx, setActivePx] = useState<number>(16);
  const [matrixError, setMatrixError] = useState<{ field: ValidationField; error: ValidationErrorCode } | null>(null);

  // Fluid clamp() state
  const [minSizeInput, setMinSizeInput] = useState('24');
  const [maxSizeInput, setMaxSizeInput] = useState('48');
  const [minVpInput, setMinVpInput] = useState('375');
  const [maxVpInput, setMaxVpInput] = useState('1440');

  // Bulk CSS state
  const [bulkInput, setBulkInput] = useState(DEFAULT_SAMPLE_CSS);
  const [bulkTargetUnit, setBulkTargetUnit] = useState<'rem' | 'em'>('rem');
  const [bulkOptions, setBulkOptions] = useState<BulkConvertOptions>(INITIAL_BULK_OPTIONS);

  // Parse context with bounds validation
  const parsedRoot = useMemo(
    () => parseBoundedNumber(rootPxInput, 'rootPx', BOUNDS.rootMin, BOUNDS.rootMax),
    [rootPxInput],
  );
  const parsedParent = useMemo(
    () => parseBoundedNumber(parentPxInput, 'parentPx', BOUNDS.parentMin, BOUNDS.parentMax),
    [parentPxInput],
  );
  const parsedVpW = useMemo(
    () => parseBoundedNumber(vpWidthInput, 'viewportWidth', BOUNDS.viewportMin, BOUNDS.viewportMax),
    [vpWidthInput],
  );
  const parsedVpH = useMemo(
    () => parseBoundedNumber(vpHeightInput, 'viewportHeight', BOUNDS.viewportMin, BOUNDS.viewportMax),
    [vpHeightInput],
  );

  const contextError = !parsedRoot.ok
    ? parsedRoot
    : !parsedParent.ok
      ? parsedParent
      : !parsedVpW.ok
        ? parsedVpW
        : !parsedVpH.ok
          ? parsedVpH
          : null;

  const ctx: ConversionContext = useMemo(
    () => ({
      rootPx: parsedRoot.ok ? parsedRoot.value : DEFAULT_CONTEXT.rootPx,
      parentPx: parsedParent.ok ? parsedParent.value : DEFAULT_CONTEXT.parentPx,
      viewportWidth: parsedVpW.ok ? parsedVpW.value : DEFAULT_CONTEXT.viewportWidth,
      viewportHeight: parsedVpH.ok ? parsedVpH.value : DEFAULT_CONTEXT.viewportHeight,
    }),
    [parsedRoot, parsedParent, parsedVpW, parsedVpH],
  );

  // Live full unit matrix (including physical print units cm/mm/in)
  const fullMatrix = useMemo(() => convertAllUnits(activePx, 'px', ctx), [activePx, ctx]);
  const tailwindMatch = useMemo(() => findNearestTailwind(activePx), [activePx]);

  // Fluid clamp calculation
  const clampParsed = useMemo(() => {
    if (!parsedRoot.ok) {
      return { ok: false as const, error: parsedRoot.error, field: parsedRoot.field };
    }
    const minS = parseBoundedNumber(minSizeInput, 'minSize', BOUNDS.clampSizeMin, BOUNDS.clampSizeMax);
    if (!minS.ok) return minS;
    const maxS = parseBoundedNumber(maxSizeInput, 'maxSize', BOUNDS.clampSizeMin, BOUNDS.clampSizeMax);
    if (!maxS.ok) return maxS;
    const minV = parseBoundedNumber(
      minVpInput,
      'minViewport',
      BOUNDS.clampViewportMin,
      BOUNDS.clampViewportMax,
    );
    if (!minV.ok) return minV;
    const maxV = parseBoundedNumber(
      maxVpInput,
      'maxViewport',
      BOUNDS.clampViewportMin,
      BOUNDS.clampViewportMax,
    );
    if (!maxV.ok) return maxV;
    return calculateFluidClamp({
      minSizePx: minS.value,
      maxSizePx: maxS.value,
      minViewportPx: minV.value,
      maxViewportPx: maxV.value,
      rootPx: parsedRoot.value,
    });
  }, [parsedRoot, minSizeInput, maxSizeInput, minVpInput, maxVpInput]);

  // Bulk CSS conversion
  const bulkBasePx = bulkTargetUnit === 'rem' ? ctx.rootPx : ctx.parentPx;
  const bulkResult = useMemo(
    () => convertCssBulk(bulkInput, bulkTargetUnit, bulkBasePx, bulkOptions),
    [bulkInput, bulkTargetUnit, bulkBasePx, bulkOptions],
  );

  // Quick reference scale & CSV
  const scaleRows = useMemo(() => buildScaleTable(ctx), [ctx]);
  const scaleCsv = useMemo(() => buildScaleCsv(scaleRows, ctx), [scaleRows, ctx]);

  function syncMatrixWithContext(nextCtx: ConversionContext) {
    setMatrixInputs(buildMatrixInputs(activePx, 'px', nextCtx));
  }

  function handleMatrixChange(unit: MatrixUnit, raw: string) {
    setActiveUnit(unit);
    setMatrixInputs((prev) => ({ ...prev, [unit]: raw }));
    const parsed = parseBoundedNumber(raw, 'value', BOUNDS.valueMin, BOUNDS.valueMax);
    if (!parsed.ok) {
      setMatrixError({ field: parsed.field, error: parsed.error });
      return;
    }
    setMatrixError(null);
    const nextMatrix = convertAllUnits(parsed.value, unit, ctx);
    setActivePx(nextMatrix.px);
    setMatrixInputs({
      px: unit === 'px' ? raw : formatCssNumber(nextMatrix.px, 4),
      rem: unit === 'rem' ? raw : formatCssNumber(nextMatrix.rem, 4),
      em: unit === 'em' ? raw : formatCssNumber(nextMatrix.em, 4),
      vw: unit === 'vw' ? raw : formatCssNumber(nextMatrix.vw, 4),
      vh: unit === 'vh' ? raw : formatCssNumber(nextMatrix.vh, 4),
      pt: unit === 'pt' ? raw : formatCssNumber(nextMatrix.pt, 4),
      pct: unit === 'pct' ? raw : formatCssNumber(nextMatrix.pct, 2),
    });
  }

  function handleRootChange(raw: string) {
    setRootPxInput(raw);
    const parsed = parseBoundedNumber(raw, 'rootPx', BOUNDS.rootMin, BOUNDS.rootMax);
    if (parsed.ok) {
      syncMatrixWithContext({ ...ctx, rootPx: parsed.value });
    }
  }

  function handleParentChange(raw: string) {
    setParentPxInput(raw);
    const parsed = parseBoundedNumber(raw, 'parentPx', BOUNDS.parentMin, BOUNDS.parentMax);
    if (parsed.ok) {
      syncMatrixWithContext({ ...ctx, parentPx: parsed.value });
    }
  }

  function handleVpWidthChange(raw: string) {
    setVpWidthInput(raw);
    const parsed = parseBoundedNumber(raw, 'viewportWidth', BOUNDS.viewportMin, BOUNDS.viewportMax);
    if (parsed.ok) {
      syncMatrixWithContext({ ...ctx, viewportWidth: parsed.value });
    }
  }

  function handleVpHeightChange(raw: string) {
    setVpHeightInput(raw);
    const parsed = parseBoundedNumber(raw, 'viewportHeight', BOUNDS.viewportMin, BOUNDS.viewportMax);
    if (parsed.ok) {
      syncMatrixWithContext({ ...ctx, viewportHeight: parsed.value });
    }
  }

  function applyRootPreset(rootVal: number) {
    setRootPxInput(String(rootVal));
    syncMatrixWithContext({ ...ctx, rootPx: rootVal });
  }

  function applyViewportPreset(width: number, height: number) {
    setVpWidthInput(String(width));
    setVpHeightInput(String(height));
    syncMatrixWithContext({ ...ctx, viewportWidth: width, viewportHeight: height });
  }

  function handleResetContext() {
    setRootPxInput(String(DEFAULT_CONTEXT.rootPx));
    setParentPxInput(String(DEFAULT_CONTEXT.parentPx));
    setVpWidthInput(String(DEFAULT_CONTEXT.viewportWidth));
    setVpHeightInput(String(DEFAULT_CONTEXT.viewportHeight));
    setActivePx(16);
    setActiveUnit('px');
    setMatrixError(null);
    setMatrixInputs(buildMatrixInputs(16, 'px', DEFAULT_CONTEXT));
  }

  function applyClampPreset(preset: ClampPreset) {
    setMinSizeInput(preset.minSize);
    setMaxSizeInput(preset.maxSize);
    setMinVpInput(preset.minVp);
    setMaxVpInput(preset.maxVp);
  }

  const physicalUnits: readonly { unit: CssUnit; label: string }[] = [
    { unit: 'in', label: ui.unitLabelIn },
    { unit: 'cm', label: ui.unitLabelCm },
    { unit: 'mm', label: ui.unitLabelMm },
  ];

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      {/* Shared CSS Context Panel */}
      <div className="panel stack" style={{ gap: '0.9rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong className="row" style={{ gap: '0.45rem' }}>
            <IconAdjustments size={18} aria-hidden />
            {ui.contextHeading}
          </strong>
          <button type="button" className="btn" onClick={handleResetContext}>
            <IconRefresh size={16} aria-hidden />
            {common.reset}
          </button>
        </div>

        <div className="pair" style={{ gap: '0.75rem' }}>
          <label>
            {ui.rootPxLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={rootPxInput}
              onChange={(e) => handleRootChange(e.target.value)}
            />
          </label>
          <label>
            {ui.parentPxLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={parentPxInput}
              onChange={(e) => handleParentChange(e.target.value)}
            />
          </label>
          <label>
            {ui.viewportWidthLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={vpWidthInput}
              onChange={(e) => handleVpWidthChange(e.target.value)}
            />
          </label>
          <label>
            {ui.viewportHeightLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={vpHeightInput}
              onChange={(e) => handleVpHeightChange(e.target.value)}
            />
          </label>
        </div>

        {contextError && (
          <p role="alert" className="meta" style={{ color: '#b91c1c' }}>
            {getErrorMessage(ui, contextError.field, contextError.error)}
          </p>
        )}

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.rootPresetsLabel}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {ROOT_PRESETS.map((val) => {
              const isSelected = ctx.rootPx === val && parsedRoot.ok;
              return (
                <button
                  key={val}
                  type="button"
                  className={isSelected ? 'btn primary' : 'btn'}
                  onClick={() => applyRootPreset(val)}
                >
                  {val === 10 ? ui.rootPreset625 : `${val}${ui.unitPx}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.viewportPresetsLabel}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {VIEWPORT_PRESETS.map((vp) => {
              const isSelected =
                ctx.viewportWidth === vp.width &&
                ctx.viewportHeight === vp.height &&
                parsedVpW.ok &&
                parsedVpH.ok;
              return (
                <button
                  key={vp.id}
                  type="button"
                  className={isSelected ? 'btn primary' : 'btn'}
                  onClick={() => applyViewportPreset(vp.width, vp.height)}
                >
                  {getViewportLabel(ui, vp.id)}{' '}
                  <span className="meta" dir="ltr" style={{ opacity: 0.85 }}>
                    {vp.width}
                    {ui.unitX}
                    {vp.height}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="actions" role="tablist" style={{ flexWrap: 'wrap' }}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'matrix'}
          className={activeTab === 'matrix' ? 'btn primary' : 'btn'}
          onClick={() => setActiveTab('matrix')}
        >
          <IconArrowsExchange size={17} aria-hidden />
          {ui.tabMatrix}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'clamp'}
          className={activeTab === 'clamp' ? 'btn primary' : 'btn'}
          onClick={() => setActiveTab('clamp')}
        >
          <IconSparkles size={17} aria-hidden />
          {ui.tabClamp}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bulk'}
          className={activeTab === 'bulk' ? 'btn primary' : 'btn'}
          onClick={() => setActiveTab('bulk')}
        >
          <IconCode size={17} aria-hidden />
          {ui.tabBulk}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'scale'}
          className={activeTab === 'scale' ? 'btn primary' : 'btn'}
          onClick={() => setActiveTab('scale')}
        >
          <IconTable size={17} aria-hidden />
          {ui.tabScale}
        </button>
      </div>

      {/* TAB 1: Bidirectional Unit Matrix */}
      {activeTab === 'matrix' && (
        <div className="split">
          <div className="panel stack">
            <div>
              <strong>{ui.matrixHeading}</strong>
              <p className="meta" style={{ marginTop: '0.2rem' }}>
                {ui.matrixHint}
              </p>
            </div>

            <div className="pair" style={{ gap: '0.75rem' }}>
              {MATRIX_UNITS.map((unit) => (
                <label key={unit}>
                  <span className="row" style={{ justifyContent: 'space-between', gap: '0.35rem' }}>
                    <span>{getUnitLabel(ui, unit)}</span>
                    <span className="meta" dir="ltr">
                      {UNIT_SUFFIX[unit]}
                    </span>
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={matrixInputs[unit]}
                    style={
                      activeUnit === unit
                        ? { borderColor: 'var(--blue, #2563eb)', fontWeight: 600 }
                        : undefined
                    }
                    onChange={(e) => handleMatrixChange(unit, e.target.value)}
                  />
                </label>
              ))}
            </div>

            {matrixError && (
              <p role="alert" className="meta" style={{ color: '#b91c1c' }}>
                {getErrorMessage(ui, matrixError.field, matrixError.error)}
              </p>
            )}
          </div>

          <div className="stack">
            <div className="panel stack">
              <strong>{ui.tailwindLabel}</strong>
              <div className="pair" style={{ gap: '0.75rem' }}>
                <div className="stat">
                  <span className="meta">{ui.scaleColTailwind}</span>
                  <strong dir="ltr">{tailwindMatch.token}</strong>
                  <span className="meta" dir="ltr">
                    {formatCssNumber(tailwindMatch.px, 2)}
                    {ui.unitPx} {ui.sepDot} {formatCssNumber(tailwindMatch.rem, 4)}
                    {ui.unitRem}
                  </span>
                </div>
                <div className="stat">
                  <span className="meta">{ui.colState}</span>
                  <strong>
                    {tailwindMatch.exact ? (
                      ui.tailwindExact
                    ) : (
                      <span dir="ltr">
                        {ui.tailwindOffsetPrefix}{' '}
                        {tailwindMatch.diffPx > 0 ? '+' : ''}
                        {formatCssNumber(tailwindMatch.diffPx, 2)}
                        {ui.unitPx}
                      </span>
                    )}
                  </strong>
                  <span className="meta" dir="ltr">
                    {formatWithUnit(activePx, 'px', 2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="panel stack">
              <strong>{ui.quickCopyHeading}</strong>
              <div className="stack" style={{ gap: '0.45rem' }}>
                {MATRIX_UNITS.filter((u) => u !== 'pct').map((unit) => {
                  const formatted = formatWithUnit(fullMatrix[unit], unit, 4);
                  return (
                    <div
                      key={unit}
                      className="row"
                      style={{ justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}
                    >
                      <code className="output" dir="ltr" style={{ flex: '1 1 140px' }}>
                        {formatted}
                      </code>
                      <Copy common={common} text={formatted}>
                        {ui.copyValue}
                      </Copy>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="panel stack">
              <strong>{ui.printUnitsHeading}</strong>
              <div className="pair" style={{ gap: '0.75rem' }}>
                {physicalUnits.map(({ unit, label }) => (
                  <div className="stat" key={unit}>
                    <span className="meta">{label}</span>
                    <strong dir="ltr">{formatWithUnit(fullMatrix[unit], unit, 4)}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Fluid CSS clamp() Generator */}
      {activeTab === 'clamp' && (
        <div className="stack" style={{ gap: '1.25rem' }}>
          <div className="split">
            <div className="panel stack">
              <div>
                <strong>{ui.clampHeading}</strong>
                <p className="meta" style={{ marginTop: '0.2rem' }}>
                  {ui.clampSubheading}
                </p>
              </div>

              <div className="pair" style={{ gap: '0.75rem' }}>
                <label>
                  {ui.clampMinSizeLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={minSizeInput}
                    onChange={(e) => setMinSizeInput(e.target.value)}
                  />
                </label>
                <label>
                  {ui.clampMaxSizeLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={maxSizeInput}
                    onChange={(e) => setMaxSizeInput(e.target.value)}
                  />
                </label>
                <label>
                  {ui.clampMinVpLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={minVpInput}
                    onChange={(e) => setMinVpInput(e.target.value)}
                  />
                </label>
                <label>
                  {ui.clampMaxVpLabel}
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={maxVpInput}
                    onChange={(e) => setMaxVpInput(e.target.value)}
                  />
                </label>
              </div>

              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.clampPresetsLabel}</span>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  {CLAMP_PRESETS.map((preset) => {
                    const isActive =
                      minSizeInput === preset.minSize &&
                      maxSizeInput === preset.maxSize &&
                      minVpInput === preset.minVp &&
                      maxVpInput === preset.maxVp;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={isActive ? 'btn primary' : 'btn'}
                        onClick={() => applyClampPreset(preset)}
                      >
                        {ui[preset.labelKey]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!clampParsed.ok && (
                <p role="alert" className="meta" style={{ color: '#b91c1c' }}>
                  {getErrorMessage(ui, clampParsed.field, clampParsed.error)}
                </p>
              )}
            </div>

            {clampParsed.ok && (
              <div className="stack">
                <div className="panel stack">
                  <span className="meta">{ui.clampOutputLabel}</span>
                  <code className="output" dir="ltr">
                    {clampParsed.value.clampCss}
                  </code>
                  <span className="meta">{ui.clampSnippetLabel}</span>
                  <code className="output" dir="ltr">
                    {clampParsed.value.cssPropertySnippet}
                  </code>
                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <Copy common={common} text={clampParsed.value.clampCss}>
                      {ui.clampCopyFunc}
                    </Copy>
                    <Copy common={common} text={clampParsed.value.cssPropertySnippet}>
                      {ui.clampCopyDecl}
                    </Copy>
                  </div>

                  {clampParsed.value.isShrinking && (
                    <p className="meta row" style={{ gap: '0.35rem' }}>
                      <IconInfoCircle size={16} aria-hidden />
                      {ui.clampShrinkingNote}
                    </p>
                  )}
                  {clampParsed.value.isStatic && (
                    <p className="meta row" style={{ gap: '0.35rem' }}>
                      <IconInfoCircle size={16} aria-hidden />
                      {ui.clampStaticNote}
                    </p>
                  )}

                  <div className="pair" style={{ gap: '0.75rem' }}>
                    <div className="stat">
                      <span className="meta">{ui.clampSlopeLabel}</span>
                      <strong dir="ltr">
                        {formatCssNumber(clampParsed.value.slopeVw, 4)}
                        {ui.unitVw}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.clampInterceptLabel}</span>
                      <strong dir="ltr">
                        {formatCssNumber(clampParsed.value.yInterceptRem, 4)}
                        {ui.unitRem}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.clampRatioLabel}</span>
                      <strong dir="ltr">
                        {Number.isFinite(clampParsed.value.ratio)
                          ? `${formatCssNumber(clampParsed.value.ratio, 2)}${ui.unitX}`
                          : '∞'}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="panel stack">
                  <div
                    className="row"
                    role="status"
                    style={{
                      gap: '0.45rem',
                      color: clampParsed.value.passesWcagZoom ? '#15803d' : '#b45309',
                    }}
                  >
                    {clampParsed.value.passesWcagZoom ? (
                      <IconCheck size={18} aria-hidden />
                    ) : (
                      <IconAlertTriangle size={18} aria-hidden />
                    )}
                    <strong>
                      {ui.wcagHeading} {ui.sepDot}{' '}
                      {clampParsed.value.passesWcagZoom ? ui.wcagPass : ui.wcagWarn}
                    </strong>
                  </div>

                  <div className="pair" style={{ gap: '0.75rem' }}>
                    <div className="stat">
                      <span className="meta">{ui.wcagRatioCheckLabel}</span>
                      <strong dir="ltr">
                        {formatZoomFactor(lang, clampParsed.value.zoom500At1440)}
                      </strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.wcagTextZoomLabel}</span>
                      <strong dir="ltr">
                        {formatZoomFactor(lang, clampParsed.value.textZoom200AtMid)}
                      </strong>
                    </div>
                  </div>

                  {clampParsed.value.warnings.length > 0 && (
                    <div className="stack" style={{ gap: '0.35rem' }}>
                      {clampParsed.value.warnings.map((code) => (
                        <p key={code} className="meta" style={{ color: '#b45309' }}>
                          {getWarningText(ui, code)}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {clampParsed.ok && (
            <div className="split">
              <div className="panel stack">
                <strong>{ui.clampCurveHeading}</strong>
                <FluidCurveChart result={clampParsed.value} ariaLabel={ui.clampCurveAria} />
              </div>

              <div className="panel stack">
                <strong>{ui.clampTableHeading}</strong>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colViewport}</th>
                        <th>{ui.colComputedPx}</th>
                        <th>{ui.colComputedRem}</th>
                        <th>{ui.colState}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clampParsed.value.points.map((pt) => (
                        <tr key={pt.viewportPx}>
                          <td dir="ltr">
                            {pt.viewportPx}
                            {ui.unitPx}
                          </td>
                          <td dir="ltr">
                            {formatCssNumber(pt.computedPx, 2)}
                            {ui.unitPx}
                          </td>
                          <td dir="ltr">
                            {formatCssNumber(pt.computedRem, 4)}
                            {ui.unitRem}
                          </td>
                          <td>
                            {pt.clampedState === 'min'
                              ? ui.stateMin
                              : pt.clampedState === 'max'
                                ? ui.stateMax
                                : ui.stateFluid}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Bulk CSS Converter */}
      {activeTab === 'bulk' && (
        <div className="stack" style={{ gap: '1.25rem' }}>
          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <strong>{ui.bulkHeading}</strong>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <label className="row" style={{ gap: '0.45rem' }}>
                  <span className="meta">{ui.bulkTargetUnitLabel}</span>
                  <select
                    value={bulkTargetUnit}
                    onChange={(e) => setBulkTargetUnit(e.target.value as 'rem' | 'em')}
                  >
                    <option value="rem">{ui.unitRem}</option>
                    <option value="em">{ui.unitEm}</option>
                  </select>
                </label>
                <span className="meta" dir="ltr">
                  {ui.bulkBaseNote} {formatCssNumber(bulkBasePx, 2)}
                  {ui.unitPx}
                </span>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.bulkSkipHeading}</span>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.9rem' }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={bulkOptions.skipOnePx}
                    onChange={(e) =>
                      setBulkOptions((prev) => ({ ...prev, skipOnePx: e.target.checked }))
                    }
                  />
                  {ui.bulkSkipOnePx}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={bulkOptions.skipMediaQueries}
                    onChange={(e) =>
                      setBulkOptions((prev) => ({ ...prev, skipMediaQueries: e.target.checked }))
                    }
                  />
                  {ui.bulkSkipMedia}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={bulkOptions.skipShadows}
                    onChange={(e) =>
                      setBulkOptions((prev) => ({ ...prev, skipShadows: e.target.checked }))
                    }
                  />
                  {ui.bulkSkipShadows}
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={bulkOptions.skipBorderWidth}
                    onChange={(e) =>
                      setBulkOptions((prev) => ({ ...prev, skipBorderWidth: e.target.checked }))
                    }
                  />
                  {ui.bulkSkipBorders}
                </label>
              </div>
            </div>

            <div className="pair" style={{ gap: '0.75rem' }}>
              <div className="stat">
                <span className="meta">{ui.bulkStatConverted}</span>
                <strong dir="ltr">{bulkResult.convertedCount}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.bulkStatSkipped}</span>
                <strong dir="ltr">{bulkResult.skippedCount}</strong>
                <span className="meta" dir="ltr">
                  {ui.bulkStatOnePx}: {bulkResult.skippedBreakdown.onePx} {ui.sepDot}{' '}
                  {ui.bulkStatBorder}: {bulkResult.skippedBreakdown.border} {ui.sepDot}{' '}
                  {ui.bulkStatShadow}: {bulkResult.skippedBreakdown.shadow} {ui.sepDot}{' '}
                  {ui.bulkStatMedia}: {bulkResult.skippedBreakdown.media}
                </span>
              </div>
            </div>
          </div>

          <div className="split">
            <div className="panel stack">
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <label htmlFor="bulk-css-input">
                  <strong>{ui.bulkInputLabel}</strong>
                </label>
                <div className="actions">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setBulkInput(DEFAULT_SAMPLE_CSS)}
                  >
                    <IconSparkles size={16} aria-hidden />
                    {ui.bulkLoadSample}
                  </button>
                  <button type="button" className="btn" onClick={() => setBulkInput('')}>
                    <IconX size={16} aria-hidden />
                    {ui.bulkClear}
                  </button>
                </div>
              </div>
              <textarea
                id="bulk-css-input"
                dir="ltr"
                rows={14}
                value={bulkInput}
                onChange={(e) => setBulkInput(e.target.value)}
                style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
              />
            </div>

            <div className="panel stack">
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{ui.bulkOutputLabel}</strong>
                <Copy common={common} text={bulkResult.output}>
                  {ui.bulkCopyCss}
                </Copy>
              </div>
              <pre
                dir="ltr"
                className="output"
                style={{
                  margin: 0,
                  minHeight: 260,
                  overflow: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {bulkResult.output}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Quick Reference Scale Table */}
      {activeTab === 'scale' && (
        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <strong>{ui.scaleHeading}</strong>
              <p className="meta" style={{ marginTop: '0.2rem' }}>
                {ui.scaleSubheading}
              </p>
            </div>
            <Download
              common={common}
              text={scaleCsv}
              name="px-rem-em-vw-scale.csv"
              type="text/csv"
            />
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.scaleColPx}</th>
                  <th>{ui.scaleColRem}</th>
                  <th>{ui.scaleColEm}</th>
                  <th>{ui.scaleColVw}</th>
                  <th>{ui.scaleColPt}</th>
                  <th>{ui.scaleColTailwind}</th>
                  <th>{ui.scaleColAction}</th>
                </tr>
              </thead>
              <tbody>
                {scaleRows.map((row) => {
                  const remText = formatWithUnit(row.rem, 'rem', 4);
                  return (
                    <tr key={row.px}>
                      <td dir="ltr">
                        <strong>
                          {row.px}
                          {ui.unitPx}
                        </strong>
                      </td>
                      <td dir="ltr">{remText}</td>
                      <td dir="ltr">{formatWithUnit(row.em, 'em', 4)}</td>
                      <td dir="ltr">{formatWithUnit(row.vw, 'vw', 4)}</td>
                      <td dir="ltr">{formatWithUnit(row.pt, 'pt', 2)}</td>
                      <td dir="ltr">
                        {row.tailwind.token}
                        {!row.tailwind.exact && (
                          <span className="meta">
                            {' '}
                            ({row.tailwind.diffPx > 0 ? '+' : ''}
                            {formatCssNumber(row.tailwind.diffPx, 1)}
                            {ui.unitPx})
                          </span>
                        )}
                      </td>
                      <td>
                        <Copy common={common} text={remText}>
                          {ui.scaleCopyRow}
                        </Copy>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
