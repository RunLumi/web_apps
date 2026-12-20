import { useMemo, useState } from 'react';
import { IconAlertTriangle, IconArrowsExchange, IconCheck, IconRestore } from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  buildTypeScale,
  calculateClamp,
  CLAMP_PRESETS,
  convertSizeValue,
  CSS_PROPERTIES,
  DEFAULT_INPUT,
  evaluateAtViewport,
  formatNum,
  parseNumericField,
  type ClampOutput,
  type ClampPreset,
  type ClampZone,
  type CssProperty,
  type SizeUnit,
  type ValidationErrorCode,
  type ValidationField,
} from './clamp';

type FieldError = {
  code: ValidationErrorCode;
  field: ValidationField;
};

type ScaleDefaults = {
  baseMin: string;
  baseMax: string;
  minRatio: string;
  maxRatio: string;
};

const DEFAULT_SCALE: ScaleDefaults = {
  baseMin: '16',
  baseMax: '18',
  minRatio: '1.2',
  maxRatio: '1.25',
};

const DEFAULT_PREVIEW_VIEWPORT = 800;

function getFieldLabel(ui: Record<string, string>, field: ValidationField): string {
  switch (field) {
    case 'minSize':
      return ui.errFieldMinSize;
    case 'maxSize':
      return ui.errFieldMaxSize;
    case 'minViewport':
      return ui.errFieldMinViewport;
    case 'maxViewport':
      return ui.errFieldMaxViewport;
    case 'rootFontSize':
      return ui.errFieldRootFontSize;
  }
}

function getErrorMessage(ui: Record<string, string>, code: ValidationErrorCode): string {
  switch (code) {
    case 'empty':
      return ui.errEmpty;
    case 'invalid_number':
      return ui.errInvalidNumber;
    case 'negative_size':
      return ui.errNegativeSize;
    case 'size_too_large':
      return ui.errSizeTooLarge;
    case 'viewport_non_positive':
      return ui.errViewportNonPositive;
    case 'viewport_too_large':
      return ui.errViewportTooLarge;
    case 'viewport_order':
      return ui.errViewportOrder;
    case 'root_non_positive':
      return ui.errRootNonPositive;
    case 'root_too_large':
      return ui.errRootTooLarge;
  }
}

function getPropertyLabel(ui: Record<string, string>, property: CssProperty): string {
  switch (property) {
    case 'font-size':
      return ui.propFontSize;
    case 'padding':
      return ui.propPadding;
    case 'gap':
      return ui.propGap;
    case 'margin':
      return ui.propMargin;
    case 'width':
      return ui.propWidth;
    case 'value':
      return ui.propValue;
  }
}

function getZoneLabel(ui: Record<string, string>, zone: ClampZone): string {
  switch (zone) {
    case 'min':
      return ui.previewZoneMin;
    case 'fluid':
      return ui.previewZoneFluid;
    case 'max':
      return ui.previewZoneMax;
  }
}

function getPresetLabel(ui: Record<string, string>, key: ClampPreset['labelKey']): string {
  return ui[key];
}

function formatErrorText(ui: Record<string, string>, err: FieldError): string {
  return `${getFieldLabel(ui, err.field)} ${getErrorMessage(ui, err.code)}`;
}

function zoneBadgeStyle(zone: ClampZone): {
  display: 'inline-block';
  padding: string;
  borderRadius: number;
  fontSize: string;
  fontWeight: number;
  background: string;
  color: string;
  border: string;
} {
  if (zone === 'fluid') {
    return {
      display: 'inline-block',
      padding: '0.15rem 0.5rem',
      borderRadius: 999,
      fontSize: '0.8rem',
      fontWeight: 600,
      background: 'rgba(37, 99, 235, 0.12)',
      color: 'var(--blue, #1d4ed8)',
      border: '1px solid rgba(37, 99, 235, 0.3)',
    };
  }
  return {
    display: 'inline-block',
    padding: '0.15rem 0.5rem',
    borderRadius: 999,
    fontSize: '0.8rem',
    fontWeight: 600,
    background: 'rgba(100, 116, 139, 0.12)',
    color: 'var(--text, currentColor)',
    border: '1px solid rgba(100, 116, 139, 0.3)',
  };
}

function CurvePlot({
  calc,
  previewViewport,
  previewPx,
  ariaLabel,
  legendFluid,
  legendClamped,
  legendMarker,
  unitPx,
}: {
  calc: ClampOutput;
  previewViewport: number;
  previewPx: number;
  ariaLabel: string;
  legendFluid: string;
  legendClamped: string;
  legendMarker: string;
  unitPx: string;
}) {
  const width = 600;
  const height = 240;
  const padLeft = 56;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 36;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const vpSpan = Math.max(100, calc.maxViewport - calc.minViewport);
  const xMin = Math.max(
    0,
    Math.floor(Math.min(calc.minViewport - vpSpan * 0.25, previewViewport) / 10) * 10,
  );
  const xMax = Math.ceil(Math.max(calc.maxViewport + vpSpan * 0.25, previewViewport) / 10) * 10;
  const xDomain = Math.max(1, xMax - xMin);

  const valSpan = calc.upperPx - calc.lowerPx;
  const yPad = valSpan > 0 ? Math.max(2, valSpan * 0.22) : Math.max(4, calc.upperPx * 0.25 || 8);
  const yMin = Math.max(0, calc.lowerPx - yPad);
  const yMax = calc.upperPx + yPad;
  const yDomain = Math.max(1, yMax - yMin);

  const xOf = (vp: number) => padLeft + ((vp - xMin) / xDomain) * plotW;
  const yOf = (px: number) => padTop + plotH - ((px - yMin) / yDomain) * plotH;

  const xStart = xOf(xMin);
  const xEnd = xOf(xMax);
  const xMinVp = xOf(calc.minViewport);
  const xMaxVp = xOf(calc.maxViewport);
  const yStart = yOf(calc.minSizePx);
  const yEnd = yOf(calc.maxSizePx);
  const xCur = xOf(previewViewport);
  const yCur = yOf(previewPx);

  const yTicks = valSpan > 0 ? [calc.lowerPx, (calc.lowerPx + calc.upperPx) / 2, calc.upperPx] : [calc.lowerPx];
  const xTicks = [xMin, calc.minViewport, calc.maxViewport, xMax].filter(
    (v, idx, arr) => arr.indexOf(v) === idx,
  );

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        style={{
          width: '100%',
          maxWidth: '100%',
          height: 'auto',
          display: 'block',
          border: '1px solid var(--border, rgba(128, 128, 128, 0.25))',
          borderRadius: 8,
        }}
      >
        {/* Horizontal grid lines and Y labels */}
        {yTicks.map((tick, idx) => {
          const y = yOf(tick);
          return (
            <g key={`y-${idx}`}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.14}
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="currentColor"
                fillOpacity={0.75}
              >
                {formatNum(tick, 1)}
                {unitPx}
              </text>
            </g>
          );
        })}

        {/* Baseline axis */}
        <line
          x1={padLeft}
          y1={padTop + plotH}
          x2={width - padRight}
          y2={padTop + plotH}
          stroke="currentColor"
          strokeOpacity={0.35}
        />
        <line
          x1={padLeft}
          y1={padTop}
          x2={padLeft}
          y2={padTop + plotH}
          stroke="currentColor"
          strokeOpacity={0.35}
        />

        {/* X ticks */}
        {xTicks.map((tick) => {
          const x = xOf(tick);
          return (
            <g key={`x-${tick}`}>
              <line
                x1={x}
                y1={padTop + plotH}
                x2={x}
                y2={padTop + plotH + 5}
                stroke="currentColor"
                strokeOpacity={0.35}
              />
              <text
                x={x}
                y={padTop + plotH + 20}
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
                fillOpacity={0.75}
              >
                {tick}
                {unitPx}
              </text>
            </g>
          );
        })}

        {/* Clamped left segment */}
        <line
          x1={xStart}
          y1={yStart}
          x2={xMinVp}
          y2={yStart}
          stroke="currentColor"
          strokeOpacity={0.55}
          strokeWidth={2.5}
          strokeDasharray="6 4"
        />

        {/* Clamped right segment */}
        <line
          x1={xMaxVp}
          y1={yEnd}
          x2={xEnd}
          y2={yEnd}
          stroke="currentColor"
          strokeOpacity={0.55}
          strokeWidth={2.5}
          strokeDasharray="6 4"
        />

        {/* Fluid segment */}
        <line
          x1={xMinVp}
          y1={yStart}
          x2={xMaxVp}
          y2={yEnd}
          stroke="var(--blue, #2563eb)"
          strokeWidth={3}
        />

        {/* Endpoint dots */}
        <circle cx={xMinVp} cy={yStart} r={4} fill="var(--blue, #2563eb)" />
        <circle cx={xMaxVp} cy={yEnd} r={4} fill="var(--blue, #2563eb)" />

        {/* Preview viewport indicator */}
        <line
          x1={xCur}
          y1={padTop}
          x2={xCur}
          y2={padTop + plotH}
          stroke="#d97706"
          strokeWidth={1.5}
          strokeDasharray="4 4"
        />
        <circle cx={xCur} cy={yCur} r={6} fill="#d97706" stroke="#ffffff" strokeWidth={2} />
      </svg>

      <div
        className="row"
        style={{ gap: '1rem', flexWrap: 'wrap', fontSize: '0.85rem', justifyContent: 'flex-start' }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <span
            aria-hidden
            style={{
              width: 18,
              height: 3,
              background: 'var(--blue, #2563eb)',
              display: 'inline-block',
            }}
          />
          {legendFluid}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <span
            aria-hidden
            style={{
              width: 18,
              height: 0,
              borderTop: '2.5px dashed currentColor',
              opacity: 0.6,
              display: 'inline-block',
            }}
          />
          {legendClamped}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <span
            aria-hidden
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: '#d97706',
              display: 'inline-block',
            }}
          />
          {legendMarker}
        </span>
      </div>
    </div>
  );
}

export default function App({ ui, common }: AppProps) {
  const [unit, setUnit] = useState<SizeUnit>(DEFAULT_INPUT.unit);
  const [property, setProperty] = useState<CssProperty>(DEFAULT_INPUT.property);
  const [minSizeStr, setMinSizeStr] = useState(String(DEFAULT_INPUT.minSize));
  const [maxSizeStr, setMaxSizeStr] = useState(String(DEFAULT_INPUT.maxSize));
  const [minViewportStr, setMinViewportStr] = useState(String(DEFAULT_INPUT.minViewport));
  const [maxViewportStr, setMaxViewportStr] = useState(String(DEFAULT_INPUT.maxViewport));
  const [rootFontStr, setRootFontStr] = useState(String(DEFAULT_INPUT.rootFontSize));
  const [previewViewport, setPreviewViewport] = useState(DEFAULT_PREVIEW_VIEWPORT);

  const [scaleBaseMinStr, setScaleBaseMinStr] = useState(DEFAULT_SCALE.baseMin);
  const [scaleBaseMaxStr, setScaleBaseMaxStr] = useState(DEFAULT_SCALE.baseMax);
  const [scaleMinRatioStr, setScaleMinRatioStr] = useState(DEFAULT_SCALE.minRatio);
  const [scaleMaxRatioStr, setScaleMaxRatioStr] = useState(DEFAULT_SCALE.maxRatio);

  const calcResult = useMemo(() => {
    const rRoot = parseNumericField(rootFontStr, 'rootFontSize');
    if (!rRoot.ok) return rRoot;
    const rMinVp = parseNumericField(minViewportStr, 'minViewport');
    if (!rMinVp.ok) return rMinVp;
    const rMaxVp = parseNumericField(maxViewportStr, 'maxViewport');
    if (!rMaxVp.ok) return rMaxVp;
    const rMinSize = parseNumericField(minSizeStr, 'minSize');
    if (!rMinSize.ok) return rMinSize;
    const rMaxSize = parseNumericField(maxSizeStr, 'maxSize');
    if (!rMaxSize.ok) return rMaxSize;

    return calculateClamp({
      minSize: rMinSize.value,
      maxSize: rMaxSize.value,
      minViewport: rMinVp.value,
      maxViewport: rMaxVp.value,
      rootFontSize: rRoot.value,
      unit,
      property,
    });
  }, [rootFontStr, minViewportStr, maxViewportStr, minSizeStr, maxSizeStr, unit, property]);

  const calc = calcResult.ok ? calcResult.value : null;

  const sliderMin = useMemo(() => {
    if (!calc) return 240;
    return Math.max(100, Math.min(240, Math.floor(calc.minViewport * 0.5)));
  }, [calc]);

  const sliderMax = useMemo(() => {
    if (!calc) return 1920;
    return Math.max(1920, Math.ceil(calc.maxViewport * 1.25));
  }, [calc]);

  const clampedPreviewVp = Math.min(sliderMax, Math.max(sliderMin, previewViewport));

  const previewRow = useMemo(() => {
    if (!calc) return null;
    return evaluateAtViewport(calc, clampedPreviewVp);
  }, [calc, clampedPreviewVp]);

  const scaleState = useMemo(() => {
    if (!calc) {
      return { ok: false as const, message: '' };
    }
    const rBaseMin = parseNumericField(scaleBaseMinStr, 'minSize');
    if (!rBaseMin.ok) {
      return { ok: false as const, message: formatErrorText(ui, { code: rBaseMin.error, field: rBaseMin.field }) };
    }
    const rBaseMax = parseNumericField(scaleBaseMaxStr, 'maxSize');
    if (!rBaseMax.ok) {
      return { ok: false as const, message: formatErrorText(ui, { code: rBaseMax.error, field: rBaseMax.field }) };
    }
    const rMinRatio = parseNumericField(scaleMinRatioStr, 'minSize');
    if (!rMinRatio.ok) {
      return {
        ok: false as const,
        message: `${ui.scaleMinRatioLabel}: ${getErrorMessage(ui, rMinRatio.error)}`,
      };
    }
    const rMaxRatio = parseNumericField(scaleMaxRatioStr, 'maxSize');
    if (!rMaxRatio.ok) {
      return {
        ok: false as const,
        message: `${ui.scaleMaxRatioLabel}: ${getErrorMessage(ui, rMaxRatio.error)}`,
      };
    }
    if (rMinRatio.value <= 0) {
      return {
        ok: false as const,
        message: `${ui.scaleMinRatioLabel}: ${ui.errInvalidNumber}`,
      };
    }
    if (rMaxRatio.value <= 0) {
      return {
        ok: false as const,
        message: `${ui.scaleMaxRatioLabel}: ${ui.errInvalidNumber}`,
      };
    }
    const built = buildTypeScale({
      minViewport: calc.minViewport,
      maxViewport: calc.maxViewport,
      rootFontSize: calc.rootFontSize,
      baseMinPx: rBaseMin.value,
      baseMaxPx: rBaseMax.value,
      minRatio: rMinRatio.value,
      maxRatio: rMaxRatio.value,
    });
    if (!built.ok) {
      return { ok: false as const, message: formatErrorText(ui, { code: built.error, field: built.field }) };
    }
    return { ok: true as const, value: built.value };
  }, [calc, scaleBaseMinStr, scaleBaseMaxStr, scaleMinRatioStr, scaleMaxRatioStr, ui]);

  function handleUnitChange(nextUnit: SizeUnit) {
    if (nextUnit === unit) return;
    const rRoot = parseNumericField(rootFontStr, 'rootFontSize');
    const root = rRoot.ok && rRoot.value > 0 ? rRoot.value : DEFAULT_INPUT.rootFontSize;
    const rMin = parseNumericField(minSizeStr, 'minSize');
    if (rMin.ok) {
      setMinSizeStr(formatNum(convertSizeValue(rMin.value, unit, nextUnit, root), 4));
    }
    const rMax = parseNumericField(maxSizeStr, 'maxSize');
    if (rMax.ok) {
      setMaxSizeStr(formatNum(convertSizeValue(rMax.value, unit, nextUnit, root), 4));
    }
    setUnit(nextUnit);
  }

  function applyPreset(preset: ClampPreset) {
    const rRoot = parseNumericField(rootFontStr, 'rootFontSize');
    const root = rRoot.ok && rRoot.value > 0 ? rRoot.value : DEFAULT_INPUT.rootFontSize;
    setProperty(preset.property);
    setMinSizeStr(formatNum(convertSizeValue(preset.minSizePx, 'px', unit, root), 4));
    setMaxSizeStr(formatNum(convertSizeValue(preset.maxSizePx, 'px', unit, root), 4));
    setMinViewportStr(String(preset.minViewport));
    setMaxViewportStr(String(preset.maxViewport));
    setPreviewViewport(Math.round((preset.minViewport + preset.maxViewport) / 2));
  }

  function handleSwapSizes() {
    setMinSizeStr(maxSizeStr);
    setMaxSizeStr(minSizeStr);
  }

  function handleReset() {
    setUnit(DEFAULT_INPUT.unit);
    setProperty(DEFAULT_INPUT.property);
    setMinSizeStr(String(DEFAULT_INPUT.minSize));
    setMaxSizeStr(String(DEFAULT_INPUT.maxSize));
    setMinViewportStr(String(DEFAULT_INPUT.minViewport));
    setMaxViewportStr(String(DEFAULT_INPUT.maxViewport));
    setRootFontStr(String(DEFAULT_INPUT.rootFontSize));
    setPreviewViewport(DEFAULT_PREVIEW_VIEWPORT);
    setScaleBaseMinStr(DEFAULT_SCALE.baseMin);
    setScaleBaseMaxStr(DEFAULT_SCALE.baseMax);
    setScaleMinRatioStr(DEFAULT_SCALE.minRatio);
    setScaleMaxRatioStr(DEFAULT_SCALE.maxRatio);
  }

  const unitSuffix = unit === 'rem' ? ui.unitRem : ui.unitPx;
  const isBoxPreview =
    property === 'padding' || property === 'gap' || property === 'margin' || property === 'width';
  const safeBoxPx = previewRow ? Math.min(Math.max(previewRow.valuePx, 0), 160) : 0;
  const safeFontPx = previewRow ? Math.min(Math.max(previewRow.valuePx, 8), 112) : 16;

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="split">
        {/* Controls Panel */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="stack" style={{ gap: '0.5rem' }}>
            <strong className="meta">{ui.presetsHeading}</strong>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              {CLAMP_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn"
                  onClick={() => applyPreset(preset)}
                >
                  {getPresetLabel(ui, preset.labelKey)}
                </button>
              ))}
            </div>
          </div>

          <div className="pair">
            <label>
              {ui.propertyLabel}
              <select
                value={property}
                onChange={(e) => setProperty(e.target.value as CssProperty)}
              >
                {CSS_PROPERTIES.map((prop) => (
                  <option key={prop} value={prop}>
                    {getPropertyLabel(ui, prop)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {ui.unitLabel}
              <select
                value={unit}
                onChange={(e) => handleUnitChange(e.target.value as SizeUnit)}
              >
                <option value="px">{ui.unitPx}</option>
                <option value="rem">{ui.unitRem}</option>
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {`${ui.minSizeLabel} (${unitSuffix})`}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={minSizeStr}
                onChange={(e) => setMinSizeStr(e.target.value)}
              />
            </label>
            <label>
              {`${ui.maxSizeLabel} (${unitSuffix})`}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={maxSizeStr}
                onChange={(e) => setMaxSizeStr(e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.minViewportLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={minViewportStr}
                onChange={(e) => setMinViewportStr(e.target.value)}
              />
            </label>
            <label>
              {ui.maxViewportLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={maxViewportStr}
                onChange={(e) => setMaxViewportStr(e.target.value)}
              />
            </label>
          </div>

          <label>
            {ui.rootFontLabel}
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={rootFontStr}
              onChange={(e) => setRootFontStr(e.target.value)}
            />
          </label>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={handleSwapSizes}>
              <IconArrowsExchange size={18} aria-hidden />
              {ui.swapSizesLabel}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>

          {!calcResult.ok && (
            <p role="alert" style={{ color: '#b91c1c', fontWeight: 600, margin: 0 }}>
              {formatErrorText(ui, { code: calcResult.error, field: calcResult.field })}
            </p>
          )}
        </section>

        {/* Output Panel */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.outputHeading}</h2>

          {calc && (
            <>
              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.cssRuleLabel}</span>
                <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                  {calc.cssRule}
                </code>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <Copy common={common} text={calc.cssRule}>
                    {ui.copyCss}
                  </Copy>
                </div>
              </div>

              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.fallbackRuleLabel}</span>
                <code className="output" dir="ltr" style={{ overflowWrap: 'anywhere' }}>
                  {calc.fallbackRule}
                </code>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <Copy common={common} text={calc.fallbackRule}>
                    {ui.copyFallback}
                  </Copy>
                </div>
              </div>

              {calc.isInverted && (
                <p className="meta" role="status" style={{ margin: 0 }}>
                  {ui.invertedNotice}
                </p>
              )}

              {calc.isFlat && (
                <p className="meta" role="status" style={{ margin: 0 }}>
                  {ui.flatNotice}
                </p>
              )}

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                  gap: '0.75rem',
                }}
              >
                <div className="stat">
                  <span className="meta">{ui.slopeLabel}</span>
                  <strong dir="ltr">
                    {formatNum(calc.slopeVw, 4)}
                    {ui.unitVw}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.interceptLabel}</span>
                  <strong dir="ltr">
                    {formatNum(calc.interceptRem, 4)}
                    {ui.unitRem}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.boundsLabel}</span>
                  <strong dir="ltr">
                    {formatNum(calc.lowerRem, 4)} – {formatNum(calc.upperRem, 4)}
                    {ui.unitRem}
                  </strong>
                </div>
                <div className="stat">
                  <span className="meta">{ui.ratioLabel}</span>
                  <strong dir="ltr">
                    {Number.isFinite(calc.wcagRatio)
                      ? `${formatNum(calc.wcagRatio, 2)}${ui.unitX}`
                      : '∞'}
                  </strong>
                </div>
              </div>

              <div
                className="stack"
                style={{
                  gap: '0.35rem',
                  padding: '0.75rem',
                  borderRadius: 8,
                  border: calc.wcagPass
                    ? '1px solid rgba(22, 163, 74, 0.35)'
                    : '1px solid rgba(217, 119, 6, 0.45)',
                  background: calc.wcagPass
                    ? 'rgba(22, 163, 74, 0.08)'
                    : 'rgba(217, 119, 6, 0.08)',
                }}
              >
                <div
                  className="row"
                  style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}
                >
                  <strong>{ui.wcagHeading}</strong>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.15rem 0.55rem',
                      borderRadius: 999,
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      color: calc.wcagPass ? '#15803d' : '#b45309',
                      background: calc.wcagPass
                        ? 'rgba(22, 163, 74, 0.14)'
                        : 'rgba(217, 119, 6, 0.18)',
                    }}
                  >
                    {calc.wcagPass ? (
                      <IconCheck size={15} aria-hidden />
                    ) : (
                      <IconAlertTriangle size={15} aria-hidden />
                    )}
                    {calc.wcagPass ? ui.wcagPassBadge : ui.wcagWarnBadge}
                  </span>
                </div>
                <p className="meta" style={{ margin: 0 }}>
                  {calc.wcagPass
                    ? ui.wcagPassDetail
                    : Number.isFinite(calc.wcagRatio)
                      ? ui.wcagWarnDetail
                      : ui.wcagZeroWarnDetail}
                </p>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Live Preview + SVG Curve */}
      {calc && previewRow && (
        <div className="split">
          <section className="panel stack" style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.previewHeading}</h2>

            <Range
              label={ui.previewViewportLabel}
              value={clampedPreviewVp}
              min={sliderMin}
              max={sliderMax}
              step={1}
              unit={ui.unitPx}
              onChange={setPreviewViewport}
            />

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
              <div className="stat" style={{ minWidth: 0 }}>
                <span className="meta">{ui.previewSizeLabel}</span>
                <strong dir="ltr">
                  {formatNum(previewRow.valuePx, 2)}
                  {ui.unitPx} ({formatNum(previewRow.valueRem, 4)}
                  {ui.unitRem})
                </strong>
              </div>
              <span style={zoneBadgeStyle(previewRow.zone)}>
                {getZoneLabel(ui, previewRow.zone)}
              </span>
            </div>

            {isBoxPreview ? (
              <div className="stack" style={{ gap: '0.4rem' }}>
                <span className="meta">{ui.previewBoxLabel}</span>
                <div
                  style={{
                    border: '1px dashed currentColor',
                    borderRadius: 8,
                    padding: property === 'padding' ? `${Math.round(safeBoxPx)}px` : '0.75rem',
                    marginBlock: property === 'margin' ? `${Math.min(Math.round(safeBoxPx), 48)}px` : 0,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: property === 'gap' ? `${Math.min(Math.round(safeBoxPx), 64)}px` : '0.5rem',
                    }}
                  >
                    <div
                      style={{
                        background: 'rgba(37, 99, 235, 0.16)',
                        border: '1px solid rgba(37, 99, 235, 0.4)',
                        borderRadius: 6,
                        padding: '0.5rem 0.75rem',
                        width: property === 'width' ? `${Math.max(24, Math.round(safeBoxPx))}px` : 'auto',
                        maxWidth: '100%',
                        fontSize: '0.85rem',
                      }}
                    >
                      {formatNum(previewRow.valuePx, 2)}
                      {ui.unitPx}
                    </div>
                    {property === 'gap' && (
                      <div
                        style={{
                          background: 'rgba(37, 99, 235, 0.16)',
                          border: '1px solid rgba(37, 99, 235, 0.4)',
                          borderRadius: 6,
                          padding: '0.5rem 0.75rem',
                          fontSize: '0.85rem',
                        }}
                      >
                        {formatNum(previewRow.valueRem, 4)}
                        {ui.unitRem}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  border: '1px solid var(--border, rgba(128, 128, 128, 0.25))',
                  borderRadius: 8,
                  padding: '1rem',
                  minHeight: 120,
                  overflow: 'hidden',
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: `${safeFontPx}px`,
                    lineHeight: 1.25,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {ui.previewSampleText}
                </p>
              </div>
            )}
          </section>

          <section className="panel stack" style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.curveHeading}</h2>
            <CurvePlot
              calc={calc}
              previewViewport={clampedPreviewVp}
              previewPx={previewRow.valuePx}
              ariaLabel={ui.curveAriaLabel}
              legendFluid={ui.curveLegendFluid}
              legendClamped={ui.curveLegendClamped}
              legendMarker={ui.curveLegendMarker}
              unitPx={ui.unitPx}
            />
          </section>
        </div>
      )}

      {/* Viewport Evaluation Table */}
      {calc && (
        <section className="panel stack" style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.tableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colViewport}</th>
                  <th>{ui.colPx}</th>
                  <th>{ui.colRem}</th>
                  <th>{ui.colRaw}</th>
                  <th>{ui.colZone}</th>
                </tr>
              </thead>
              <tbody>
                {calc.rows.map((row) => (
                  <tr key={row.viewport}>
                    <td dir="ltr">
                      {row.viewport}
                      {ui.unitPx}
                    </td>
                    <td dir="ltr">
                      {formatNum(row.valuePx, 2)}
                      {ui.unitPx}
                    </td>
                    <td dir="ltr">
                      {formatNum(row.valueRem, 4)}
                      {ui.unitRem}
                    </td>
                    <td dir="ltr">
                      {formatNum(row.rawPx, 2)}
                      {ui.unitPx}
                    </td>
                    <td>
                      <span style={zoneBadgeStyle(row.zone)}>{getZoneLabel(ui, row.zone)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Fluid Type Scale Generator */}
      {calc && (
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.typeScaleHeading}</h2>
            <p className="meta" style={{ margin: 0 }}>
              {ui.typeScaleHint}
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <label>
              {ui.scaleBaseMinLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={scaleBaseMinStr}
                onChange={(e) => setScaleBaseMinStr(e.target.value)}
              />
            </label>
            <label>
              {ui.scaleBaseMaxLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={scaleBaseMaxStr}
                onChange={(e) => setScaleBaseMaxStr(e.target.value)}
              />
            </label>
            <label>
              {ui.scaleMinRatioLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={scaleMinRatioStr}
                onChange={(e) => setScaleMinRatioStr(e.target.value)}
              />
            </label>
            <label>
              {ui.scaleMaxRatioLabel}
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={scaleMaxRatioStr}
                onChange={(e) => setScaleMaxRatioStr(e.target.value)}
              />
            </label>
          </div>

          {!scaleState.ok ? (
            <p role="alert" style={{ color: '#b91c1c', fontWeight: 600, margin: 0 }}>
              {scaleState.message}
            </p>
          ) : (
            <>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colToken}</th>
                      <th>{ui.colRange}</th>
                      <th>{ui.colClamp}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scaleState.value.steps.map((step) => (
                      <tr key={step.token}>
                        <td dir="ltr">
                          <code>--text-{step.token}</code>
                        </td>
                        <td dir="ltr">
                          {formatNum(step.minPx, 2)} – {formatNum(step.maxPx, 2)}
                          {ui.unitPx}
                        </td>
                        <td dir="ltr">
                          <code style={{ overflowWrap: 'anywhere' }}>{step.clampValue}</code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <pre dir="ltr" style={{ margin: 0, overflowX: 'auto' }}>
                <code className="output" style={{ display: 'block', whiteSpace: 'pre' }}>
                  {scaleState.value.snippet}
                </code>
              </pre>

              <div className="actions">
                <Copy common={common} text={scaleState.value.snippet}>
                  {ui.copyScale}
                </Copy>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
