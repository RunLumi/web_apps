import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconCode,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconEye,
  IconFileText,
  IconListDetails,
  IconRefresh,
  IconTable,
  IconTypography,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BOUNDS,
  EXPORT_FORMAT_IDS,
  FONT_PAIRING_IDS,
  NAMING_PRESET_IDS,
  RATIO_PRESETS,
  computeScale,
  createDefaultConfig,
  generateExport,
  getFontPairing,
  getUtf8ByteLength,
  type ComputedScale,
  type ExportFormatId,
  type FontPairingId,
  type NamingPresetId,
  type PreviewModeId,
  type RatioPresetId,
  type ScaleStep,
  type TypeScaleConfig,
} from './typeScale';

const RATIO_LABEL_KEYS: Record<RatioPresetId, string> = {
  'minor-second': 'ratioMinorSecond',
  'major-second': 'ratioMajorSecond',
  'minor-third': 'ratioMinorThird',
  'major-third': 'ratioMajorThird',
  'perfect-fourth': 'ratioPerfectFourth',
  'augmented-fourth': 'ratioAugmentedFourth',
  'perfect-fifth': 'ratioPerfectFifth',
  'golden-ratio': 'ratioGoldenRatio',
  custom: 'ratioCustom',
};

const NAMING_LABEL_KEYS: Record<NamingPresetId, string> = {
  semantic: 'namingSemantic',
  tshirt: 'namingTshirt',
  numeric: 'namingNumeric',
};

const FONT_PAIRING_KEYS: Record<FontPairingId, string> = {
  editorial: 'fontEditorial',
  geometric: 'fontGeometric',
  humanist: 'fontHumanist',
  'neo-grotesque': 'fontNeoGrotesque',
  'mono-tech': 'fontMonoTech',
};

const EXPORT_TAB_KEYS: Record<ExportFormatId, string> = {
  css: 'exportCss',
  tailwind: 'exportTailwind',
  scss: 'exportScss',
  tokens: 'exportTokens',
};

const ALL_RATIO_OPTIONS: readonly RatioPresetId[] = [
  ...RATIO_PRESETS.map((r) => r.id),
  'custom',
];

function formatPx(lang: AppProps['lang'], val: number, unit: string): string {
  return `${formatNumber(lang, val, { maximumFractionDigits: Number.isInteger(val) ? 0 : 2 })}${unit}`;
}

function formatRem(lang: AppProps['lang'], val: number, unit: string): string {
  return `${formatNumber(lang, val, { maximumFractionDigits: 3 })}${unit}`;
}

function badgeStyle(tone: 'accent' | 'neutral'): CSSProperties {
  if (tone === 'accent') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      paddingBlock: 2,
      paddingInline: 8,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      background: 'rgba(37, 99, 235, 0.12)',
      color: '#1d4ed8',
      border: '1px solid rgba(37, 99, 235, 0.35)',
    };
  }
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    paddingBlock: 2,
    paddingInline: 8,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    background: 'rgba(100, 116, 139, 0.12)',
    color: 'inherit',
    border: '1px solid rgba(100, 116, 139, 0.3)',
  };
}

function findStepByRole(steps: readonly ScaleStep[], targetIndex: number): ScaleStep {
  return steps.find((s) => s.index === targetIndex) ?? steps[0];
}

function GrowthCurveChart({
  computed,
  fluidEnabled,
  ariaLabel,
  pxUnit,
  stepAxisLabel,
  lang,
}: {
  computed: ComputedScale;
  fluidEnabled: boolean;
  ariaLabel: string;
  pxUnit: string;
  stepAxisLabel: string;
  lang: AppProps['lang'];
}) {
  const width = 560;
  const height = 220;
  const padLeft = 52;
  const padRight = 22;
  const padTop = 18;
  const padBottom = 36;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const list = computed.stepsAscending;
  const maxVal = Math.max(24, Math.ceil(computed.maxPx / 10) * 10);
  const minVal = 0;

  const xAt = (idx: number): number => {
    if (list.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (list.length - 1)) * plotW;
  };
  const yAt = (px: number): number => {
    const ratio = (px - minVal) / (maxVal - minVal);
    return padTop + plotH - ratio * plotH;
  };

  const desktopPoints = list.map((s, i) => `${xAt(i).toFixed(1)},${yAt(s.desktopPx).toFixed(1)}`).join(' ');
  const mobilePoints = list.map((s, i) => `${xAt(i).toFixed(1)},${yAt(s.mobilePx).toFixed(1)}`).join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(minVal + (maxVal - minVal) * t));
  const baseIdx = list.findIndex((s) => s.isBase);

  return (
    <div style={{ width: '100%', overflow: 'hidden' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        {/* Horizontal grid lines */}
        {yTicks.map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeOpacity={tick === 0 ? 0.3 : 0.12}
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.72}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatNumber(lang, tick)}
                {pxUnit}
              </text>
            </g>
          );
        })}

        {/* Vertical guide at base step */}
        {baseIdx >= 0 && (
          <line
            x1={xAt(baseIdx)}
            y1={padTop}
            x2={xAt(baseIdx)}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeOpacity={0.22}
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        )}

        {/* Mobile curve */}
        {fluidEnabled && (
          <>
            <polyline
              fill="none"
              stroke="#0d9488"
              strokeWidth={2.5}
              strokeDasharray="6 4"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={mobilePoints}
            />
            {list.map((s, i) => (
              <circle
                key={`m-${s.index}`}
                cx={xAt(i)}
                cy={yAt(s.mobilePx)}
                r={s.isBase ? 4.5 : 3.5}
                fill="#0d9488"
              />
            ))}
          </>
        )}

        {/* Desktop curve */}
        <polyline
          fill="none"
          stroke="#2563eb"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={desktopPoints}
        />
        {list.map((s, i) => (
          <circle
            key={`d-${s.index}`}
            cx={xAt(i)}
            cy={yAt(s.desktopPx)}
            r={s.isBase ? 5 : 3.5}
            fill={s.isBase ? '#1d4ed8' : '#2563eb'}
            stroke="#ffffff"
            strokeWidth={1.5}
          />
        ))}

        {/* X-axis step labels */}
        {list.map((s, i) => (
          <text
            key={`x-${s.index}`}
            x={xAt(i)}
            y={height - 14}
            textAnchor="middle"
            fontSize={11}
            fill="currentColor"
            fillOpacity={s.isBase ? 1 : 0.72}
            fontWeight={s.isBase ? 700 : 400}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {s.name}
          </text>
        ))}

        <text
          x={padLeft + plotW / 2}
          y={height - 2}
          textAnchor="middle"
          fontSize={10}
          fill="currentColor"
          fillOpacity={0.55}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {stepAxisLabel}
        </text>
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<TypeScaleConfig>(() => createDefaultConfig());
  const [sampleText, setSampleText] = useState<string>(ui.defaultSampleText);
  const [previewMode, setPreviewMode] = useState<PreviewModeId>('waterfall');
  const [exportFormat, setExportFormat] = useState<ExportFormatId>('css');

  const computed = useMemo(() => computeScale(config), [config]);
  const pairing = useMemo(() => getFontPairing(config.fontPairing), [config.fontPairing]);
  const exportOutput = useMemo(
    () => generateExport(exportFormat, config, computed),
    [exportFormat, config, computed],
  );
  const exportBytes = useMemo(() => getUtf8ByteLength(exportOutput.code), [exportOutput.code]);

  const effectiveSample =
    sampleText.trim().length > 0 && sampleText.length <= BOUNDS.sampleTextMaxLen
      ? sampleText
      : ui.defaultSampleText;
  const sampleInvalid =
    sampleText.trim().length === 0 || sampleText.length > BOUNDS.sampleTextMaxLen;

  const bodyStep = findStepByRole(computed.steps, 0);
  const topStep = computed.steps[0];
  const h2Step = findStepByRole(computed.steps, Math.max(1, config.stepsAbove - 1));
  const leadStep = findStepByRole(computed.steps, Math.min(2, Math.max(1, config.stepsAbove - 2)));
  const captionStep = findStepByRole(computed.steps, config.stepsBelow > 0 ? -1 : 0);
  const pullQuoteStep = findStepByRole(computed.steps, Math.min(3, Math.max(1, config.stepsAbove - 2)));

  function updateConfig(patch: Partial<TypeScaleConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  function handleReset() {
    setConfig(createDefaultConfig());
    setSampleText(ui.defaultSampleText);
    setPreviewMode('waterfall');
    setExportFormat('css');
  }

  const fluidSummary = ui.fluidNote
    .replace('{min}', formatNumber(lang, config.minViewportPx))
    .replace('{max}', formatNumber(lang, config.maxViewportPx));

  const tabularStyle: CSSProperties = { fontVariantNumeric: 'tabular-nums' };

  return (
    <div className="split">
      {/* Left Column: Controls */}
      <div className="stack">
        {/* Scale & Ratio Controls */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.controlsGroup}
            </strong>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetAll}
            </button>
          </div>

          <label className="row" style={{ gap: 8, alignItems: 'center', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.fluidEnabled}
              onChange={(e) => updateConfig({ fluidEnabled: e.target.checked })}
            />
            <span>{ui.fluidToggleLabel}</span>
          </label>

          {/* Desktop Scale */}
          <div
            className="stack"
            style={{
              gap: 10,
              padding: 12,
              borderRadius: 10,
              border: '1px solid rgba(37, 99, 235, 0.28)',
              background: 'rgba(37, 99, 235, 0.04)',
            }}
          >
            <div className="row" style={{ gap: 6, alignItems: 'center', fontWeight: 600 }}>
              <IconDeviceDesktop size={17} aria-hidden />
              <span>{ui.desktopScaleTitle}</span>
              <span className="meta" style={{ marginInlineStart: 'auto', ...tabularStyle }}>
                {formatNumber(lang, computed.desktopRatio, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
              </span>
            </div>

            <Range
              label={ui.baseSizeLabel}
              value={config.desktopBasePx}
              min={BOUNDS.baseMinPx}
              max={BOUNDS.baseMaxPx}
              step={1}
              unit={ui.pxUnit}
              onChange={(val) => updateConfig({ desktopBasePx: val })}
            />

            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.ratioLabel}</span>
              <select
                value={config.desktopRatioPreset}
                onChange={(e) => {
                  const preset = e.target.value as RatioPresetId;
                  if (preset === 'custom') {
                    updateConfig({
                      desktopRatioPreset: preset,
                      desktopCustomRatio: computed.desktopRatio,
                    });
                  } else {
                    const found = RATIO_PRESETS.find((r) => r.id === preset);
                    updateConfig({
                      desktopRatioPreset: preset,
                      desktopCustomRatio: found ? found.ratio : config.desktopCustomRatio,
                    });
                  }
                }}
              >
                {ALL_RATIO_OPTIONS.map((id) => (
                  <option key={id} value={id}>
                    {ui[RATIO_LABEL_KEYS[id]]}
                  </option>
                ))}
              </select>
            </label>

            {config.desktopRatioPreset === 'custom' && (
              <Range
                label={ui.customRatioLabel}
                value={config.desktopCustomRatio}
                min={BOUNDS.ratioMin}
                max={BOUNDS.ratioMax}
                step={0.001}
                onChange={(val) => updateConfig({ desktopCustomRatio: val })}
              />
            )}

            {(computed.errors.desktopBasePx || computed.errors.desktopRatio) && (
              <span role="alert" className="meta" style={{ color: '#b91c1c' }}>
                {computed.errors.desktopBasePx ? ui.errorBaseRange : ui.errorRatioRange}
              </span>
            )}
          </div>

          {/* Mobile Scale (Fluid Mode) */}
          {config.fluidEnabled && (
            <div
              className="stack"
              style={{
                gap: 10,
                padding: 12,
                borderRadius: 10,
                border: '1px solid rgba(13, 148, 136, 0.32)',
                background: 'rgba(13, 148, 136, 0.04)',
              }}
            >
              <div className="row" style={{ gap: 6, alignItems: 'center', fontWeight: 600 }}>
                <IconDeviceMobile size={17} aria-hidden />
                <span>{ui.mobileScaleTitle}</span>
                <span className="meta" style={{ marginInlineStart: 'auto', ...tabularStyle }}>
                  {formatNumber(lang, computed.mobileRatio, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
                </span>
              </div>

              <Range
                label={ui.baseSizeLabel}
                value={config.mobileBasePx}
                min={BOUNDS.baseMinPx}
                max={BOUNDS.baseMaxPx}
                step={1}
                unit={ui.pxUnit}
                onChange={(val) => updateConfig({ mobileBasePx: val })}
              />

              <label className="stack" style={{ gap: 4 }}>
                <span className="meta">{ui.ratioLabel}</span>
                <select
                  value={config.mobileRatioPreset}
                  onChange={(e) => {
                    const preset = e.target.value as RatioPresetId;
                    if (preset === 'custom') {
                      updateConfig({
                        mobileRatioPreset: preset,
                        mobileCustomRatio: computed.mobileRatio,
                      });
                    } else {
                      const found = RATIO_PRESETS.find((r) => r.id === preset);
                      updateConfig({
                        mobileRatioPreset: preset,
                        mobileCustomRatio: found ? found.ratio : config.mobileCustomRatio,
                      });
                    }
                  }}
                >
                  {ALL_RATIO_OPTIONS.map((id) => (
                    <option key={id} value={id}>
                      {ui[RATIO_LABEL_KEYS[id]]}
                    </option>
                  ))}
                </select>
              </label>

              {config.mobileRatioPreset === 'custom' && (
                <Range
                  label={ui.customRatioLabel}
                  value={config.mobileCustomRatio}
                  min={BOUNDS.ratioMin}
                  max={BOUNDS.ratioMax}
                  step={0.001}
                  onChange={(val) => updateConfig({ mobileCustomRatio: val })}
                />
              )}

              <div className="pair">
                <label className="stack" style={{ gap: 4 }}>
                  <span className="meta">{ui.minViewportLabel}</span>
                  <input
                    type="number"
                    min={BOUNDS.minViewportMinPx}
                    max={BOUNDS.minViewportMaxPx}
                    step={10}
                    value={config.minViewportPx}
                    onChange={(e) => updateConfig({ minViewportPx: Number(e.target.value) })}
                    style={tabularStyle}
                  />
                </label>
                <label className="stack" style={{ gap: 4 }}>
                  <span className="meta">{ui.maxViewportLabel}</span>
                  <input
                    type="number"
                    min={BOUNDS.maxViewportMinPx}
                    max={BOUNDS.maxViewportMaxPx}
                    step={20}
                    value={config.maxViewportPx}
                    onChange={(e) => updateConfig({ maxViewportPx: Number(e.target.value) })}
                    style={tabularStyle}
                  />
                </label>
              </div>

              {(computed.errors.mobileBasePx ||
                computed.errors.mobileRatio ||
                computed.errors.minViewportPx ||
                computed.errors.maxViewportPx ||
                computed.errors.viewportOrder) && (
                <span role="alert" className="meta" style={{ color: '#b91c1c' }}>
                  {computed.errors.viewportOrder
                    ? ui.errorViewportOrder
                    : computed.errors.minViewportPx || computed.errors.maxViewportPx
                      ? ui.errorViewportRange
                      : computed.errors.mobileBasePx
                        ? ui.errorBaseRange
                        : ui.errorRatioRange}
                </span>
              )}
            </div>
          )}
        </section>

        {/* Steps & Naming */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconListDetails size={18} aria-hidden />
            {ui.stepsGroup}
          </strong>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.rootRemLabel}</span>
            <div className="pair">
              <button
                type="button"
                className={`btn${config.rootRemPx === 16 ? ' primary' : ''}`}
                onClick={() => updateConfig({ rootRemPx: 16 })}
              >
                {ui.rootRem16}
              </button>
              <button
                type="button"
                className={`btn${config.rootRemPx === 10 ? ' primary' : ''}`}
                onClick={() => updateConfig({ rootRemPx: 10 })}
              >
                {ui.rootRem10}
              </button>
            </div>
          </div>

          <Range
            label={ui.stepsAboveLabel}
            value={config.stepsAbove}
            min={BOUNDS.stepsAboveMin}
            max={BOUNDS.stepsAboveMax}
            step={1}
            onChange={(val) => updateConfig({ stepsAbove: val })}
          />

          <Range
            label={ui.stepsBelowLabel}
            value={config.stepsBelow}
            min={BOUNDS.stepsBelowMin}
            max={BOUNDS.stepsBelowMax}
            step={1}
            onChange={(val) => updateConfig({ stepsBelow: val })}
          />

          <label className="stack" style={{ gap: 4 }}>
            <span className="meta">{ui.namingLabel}</span>
            <select
              value={config.namingPreset}
              onChange={(e) => updateConfig({ namingPreset: e.target.value as NamingPresetId })}
            >
              {NAMING_PRESET_IDS.map((id) => (
                <option key={id} value={id}>
                  {ui[NAMING_LABEL_KEYS[id]]}
                </option>
              ))}
            </select>
          </label>

          <label className="row" style={{ gap: 8, alignItems: 'center', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.roundPx}
              onChange={(e) => updateConfig({ roundPx: e.target.checked })}
            />
            <span>{ui.roundPxLabel}</span>
          </label>

          {(computed.errors.stepsAbove || computed.errors.stepsBelow) && (
            <span role="alert" className="meta" style={{ color: '#b91c1c' }}>
              {ui.errorStepsRange}
            </span>
          )}
        </section>

        {/* Specimen & Font Stack */}
        <section className="panel stack">
          <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
            <IconTypography size={18} aria-hidden />
            {ui.previewControlsGroup}
          </strong>

          <label className="stack" style={{ gap: 4 }}>
            <span className="meta">{ui.fontPairingLabel}</span>
            <select
              value={config.fontPairing}
              onChange={(e) => updateConfig({ fontPairing: e.target.value as FontPairingId })}
            >
              {FONT_PAIRING_IDS.map((id) => (
                <option key={id} value={id}>
                  {ui[FONT_PAIRING_KEYS[id]]}
                </option>
              ))}
            </select>
          </label>

          <label className="stack" style={{ gap: 4 }}>
            <span className="meta">{ui.sampleTextLabel}</span>
            <input
              type="text"
              value={sampleText}
              placeholder={ui.sampleTextPlaceholder}
              maxLength={BOUNDS.sampleTextMaxLen}
              onChange={(e) => setSampleText(e.target.value)}
            />
            {sampleInvalid && (
              <span role="alert" className="meta" style={{ color: '#b91c1c' }}>
                {ui.errorSampleText}
              </span>
            )}
          </label>
        </section>
      </div>

      {/* Right Column: Stats, Growth Curve, Specimen Preview, Table & Export */}
      <div className="stack">
        {/* Summary Stats */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconActivity size={18} aria-hidden />
              {ui.statsGroup}
            </strong>
            <span style={badgeStyle(config.fluidEnabled ? 'accent' : 'neutral')}>
              {config.fluidEnabled ? ui.fluidBadgeOn : ui.fluidBadgeOff}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: 10,
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statSteps}</span>
              <strong style={tabularStyle}>{formatNumber(lang, computed.steps.length)}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statBody}</span>
              <strong style={tabularStyle}>
                {formatPx(lang, bodyStep.desktopPx, ui.pxUnit)}
              </strong>
              <span className="meta" style={tabularStyle}>
                {formatRem(lang, bodyStep.desktopRem, ui.remUnit)}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.statTop}</span>
              <strong style={tabularStyle}>
                {formatPx(lang, topStep.desktopPx, ui.pxUnit)}
              </strong>
              <span className="meta" style={tabularStyle}>
                {formatRem(lang, topStep.desktopRem, ui.remUnit)}
              </span>
            </div>
            <div className="stat">
              <span className="meta">{ui.statRange}</span>
              <strong style={tabularStyle}>
                {formatNumber(lang, computed.scaleRangeFactor, { maximumFractionDigits: 2 })}
                {ui.ratioMultiplierSuffix}
              </strong>
              <span className="meta" style={tabularStyle}>
                {formatPx(lang, computed.minPx, ui.pxUnit)}–{formatPx(lang, computed.maxPx, ui.pxUnit)}
              </span>
            </div>
          </div>
        </section>

        {/* Step Growth Curve SVG */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong>{ui.curveTitle}</strong>
            <div className="row" style={{ gap: 12, flexWrap: 'wrap', fontSize: 12 }}>
              <span className="row" style={{ gap: 6, alignItems: 'center' }}>
                <span
                  aria-hidden
                  style={{
                    width: 14,
                    height: 3,
                    borderRadius: 2,
                    background: '#2563eb',
                    display: 'inline-block',
                  }}
                />
                {ui.curveLegendDesktop}
              </span>
              {config.fluidEnabled && (
                <span className="row" style={{ gap: 6, alignItems: 'center' }}>
                  <span
                    aria-hidden
                    style={{
                      width: 14,
                      height: 0,
                      borderBlockStart: '2.5px dashed #0d9488',
                      display: 'inline-block',
                    }}
                  />
                  {ui.curveLegendMobile}
                </span>
              )}
            </div>
          </div>

          <GrowthCurveChart
            computed={computed}
            fluidEnabled={config.fluidEnabled}
            ariaLabel={ui.curveAriaLabel}
            pxUnit={ui.pxUnit}
            stepAxisLabel={ui.curveAxisStep}
            lang={lang}
          />

          <p className="meta" style={{ margin: 0 }}>
            {ui.curveCaption}
          </p>
        </section>

        {/* Live Specimen Preview */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconEye size={18} aria-hidden />
              {ui.previewGroup}
            </strong>
            <div className="actions" role="tablist" aria-label={ui.previewGroup}>
              <button
                type="button"
                role="tab"
                aria-selected={previewMode === 'waterfall'}
                className={`btn${previewMode === 'waterfall' ? ' primary' : ''}`}
                onClick={() => setPreviewMode('waterfall')}
              >
                <IconTypography size={16} aria-hidden />
                {ui.previewTabWaterfall}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={previewMode === 'article'}
                className={`btn${previewMode === 'article' ? ' primary' : ''}`}
                onClick={() => setPreviewMode('article')}
              >
                <IconFileText size={16} aria-hidden />
                {ui.previewTabArticle}
              </button>
            </div>
          </div>

          {previewMode === 'waterfall' ? (
            <div className="stack" style={{ gap: 0 }}>
              {computed.steps.map((step, idx) => (
                <div
                  key={step.index}
                  style={{
                    paddingBlock: 14,
                    borderBlockStart: idx === 0 ? 'none' : '1px solid rgba(100, 116, 139, 0.2)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    className="row"
                    style={{
                      gap: 8,
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      marginBlockEnd: 6,
                      fontSize: 12,
                    }}
                  >
                    <span style={badgeStyle(step.isBase ? 'accent' : 'neutral')}>{step.name}</span>
                    {step.isBase && <span className="meta">{ui.baseBadge}</span>}
                    <span className="meta" style={tabularStyle} dir="ltr">
                      {formatPx(lang, step.desktopPx, ui.pxUnit)} / {formatRem(lang, step.desktopRem, ui.remUnit)}
                    </span>
                    <span className="meta" style={tabularStyle}>
                      {ui.colLineHeight}:{' '}
                      <span dir="ltr">
                        {formatNumber(lang, step.lineHeight, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </span>
                    <span className="meta" style={tabularStyle}>
                      {ui.colTracking}:{' '}
                      <span dir="ltr">
                        {step.letterSpacingEm === 0
                          ? '0'
                          : `${formatNumber(lang, step.letterSpacingEm, { maximumFractionDigits: 3 })}${ui.emUnit}`}
                      </span>
                    </span>
                    <span className="meta" style={tabularStyle} dir="ltr">
                      {step.measureCh}
                      {ui.chUnit}
                    </span>
                  </div>
                  <div
                    style={{
                      fontFamily: step.index >= 1 ? pairing.displayStack : pairing.bodyStack,
                      fontSize: step.desktopPx,
                      lineHeight: step.lineHeight,
                      letterSpacing: `${step.letterSpacingEm}em`,
                      fontWeight: step.index >= 3 ? 700 : step.index >= 1 ? 600 : 400,
                      maxWidth: `${step.measureCh}ch`,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {effectiveSample}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <article
              className="stack"
              style={{
                gap: 16,
                padding: 20,
                borderRadius: 12,
                border: '1px solid rgba(100, 116, 139, 0.25)',
                overflow: 'hidden',
              }}
            >
              <p
                className="meta"
                style={{
                  margin: 0,
                  fontFamily: pairing.bodyStack,
                  fontSize: captionStep.desktopPx,
                  lineHeight: captionStep.lineHeight,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  fontWeight: 600,
                }}
              >
                {ui.articleEyebrow}
              </p>
              <div
                style={{
                  fontFamily: pairing.displayStack,
                  fontSize: topStep.desktopPx,
                  lineHeight: topStep.lineHeight,
                  letterSpacing: `${topStep.letterSpacingEm}em`,
                  fontWeight: 700,
                  maxWidth: `${topStep.measureCh}ch`,
                  overflowWrap: 'anywhere',
                }}
              >
                {ui.articleTitle}
              </div>
              <p
                style={{
                  margin: 0,
                  fontFamily: pairing.bodyStack,
                  fontSize: leadStep.desktopPx,
                  lineHeight: leadStep.lineHeight,
                  letterSpacing: `${leadStep.letterSpacingEm}em`,
                  maxWidth: `${leadStep.measureCh}ch`,
                  opacity: 0.85,
                }}
              >
                {ui.articleDeck}
              </p>
              <hr
                style={{
                  width: '100%',
                  border: 0,
                  borderBlockStart: '1px solid rgba(100, 116, 139, 0.24)',
                  margin: 0,
                }}
              />
              <div
                style={{
                  fontFamily: pairing.displayStack,
                  fontSize: h2Step.desktopPx,
                  lineHeight: h2Step.lineHeight,
                  letterSpacing: `${h2Step.letterSpacingEm}em`,
                  fontWeight: 700,
                  maxWidth: `${h2Step.measureCh}ch`,
                }}
              >
                {ui.articleSubhead}
              </div>
              <p
                style={{
                  margin: 0,
                  fontFamily: pairing.bodyStack,
                  fontSize: bodyStep.desktopPx,
                  lineHeight: bodyStep.lineHeight,
                  letterSpacing: `${bodyStep.letterSpacingEm}em`,
                  maxWidth: `${bodyStep.measureCh}ch`,
                }}
              >
                {ui.articleBodyOne}
              </p>
              <blockquote
                style={{
                  margin: 0,
                  paddingInlineStart: 16,
                  borderInlineStart: '3px solid #2563eb',
                  fontFamily: pairing.displayStack,
                  fontSize: pullQuoteStep.desktopPx,
                  lineHeight: pullQuoteStep.lineHeight,
                  letterSpacing: `${pullQuoteStep.letterSpacingEm}em`,
                  fontStyle: 'italic',
                  maxWidth: `${pullQuoteStep.measureCh}ch`,
                }}
              >
                {ui.articlePullQuote}
              </blockquote>
              <p
                style={{
                  margin: 0,
                  fontFamily: pairing.bodyStack,
                  fontSize: bodyStep.desktopPx,
                  lineHeight: bodyStep.lineHeight,
                  letterSpacing: `${bodyStep.letterSpacingEm}em`,
                  maxWidth: `${bodyStep.measureCh}ch`,
                }}
              >
                {ui.articleBodyTwo}
              </p>
              <p
                className="meta"
                style={{
                  margin: 0,
                  fontFamily: pairing.bodyStack,
                  fontSize: captionStep.desktopPx,
                  lineHeight: captionStep.lineHeight,
                  letterSpacing: `${captionStep.letterSpacingEm}em`,
                }}
              >
                {ui.articleCaption}
              </p>
            </article>
          )}
        </section>

        {/* Metrics Table */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconTable size={18} aria-hidden />
              {ui.tableGroup}
            </strong>
            {config.fluidEnabled && <span className="meta">{fluidSummary}</span>}
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colToken}</th>
                  <th>{ui.colDesktop}</th>
                  {config.fluidEnabled && <th>{ui.colMobile}</th>}
                  <th>{ui.colClamp}</th>
                  <th>{ui.colLineHeight}</th>
                  <th>{ui.colTracking}</th>
                  <th>{ui.colMeasure}</th>
                </tr>
              </thead>
              <tbody>
                {computed.steps.map((step) => (
                  <tr key={step.index}>
                    <td>
                      <code dir="ltr" style={{ fontWeight: step.isBase ? 700 : 500 }}>
                        {step.name}
                      </code>
                    </td>
                    <td style={tabularStyle} dir="ltr">
                      {formatPx(lang, step.desktopPx, ui.pxUnit)} ({formatRem(lang, step.desktopRem, ui.remUnit)})
                    </td>
                    {config.fluidEnabled && (
                      <td style={tabularStyle} dir="ltr">
                        {formatPx(lang, step.mobilePx, ui.pxUnit)} ({formatRem(lang, step.mobileRem, ui.remUnit)})
                      </td>
                    )}
                    <td>
                      <code dir="ltr" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                        {step.cssValue}
                      </code>
                    </td>
                    <td style={tabularStyle} dir="ltr">
                      {formatNumber(lang, step.lineHeight, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style={tabularStyle} dir="ltr">
                      {step.letterSpacingEm === 0
                        ? '0'
                        : `${formatNumber(lang, step.letterSpacingEm, { maximumFractionDigits: 3 })}${ui.emUnit}`}
                    </td>
                    <td style={tabularStyle} dir="ltr">
                      {step.measureCh}
                      {ui.chUnit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Export Panel */}
        <section className="panel stack">
          <div
            className="row"
            style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
          >
            <strong className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconCode size={18} aria-hidden />
              {ui.exportGroup}
            </strong>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={exportOutput.code} common={common} />
              <Download
                common={common}
                text={exportOutput.code}
                name={exportOutput.filename}
                type={exportOutput.mimeType}
              />
            </div>
          </div>

          <div className="actions" role="tablist" aria-label={ui.exportGroup} style={{ flexWrap: 'wrap' }}>
            {EXPORT_FORMAT_IDS.map((fmt) => (
              <button
                key={fmt}
                type="button"
                role="tab"
                aria-selected={exportFormat === fmt}
                className={`btn${exportFormat === fmt ? ' primary' : ''}`}
                onClick={() => setExportFormat(fmt)}
              >
                {ui[EXPORT_TAB_KEYS[fmt]]}
              </button>
            ))}
          </div>

          <div className="stat" style={{ maxWidth: 200 }}>
            <span className="meta">{ui.statExportBytes}</span>
            <strong style={tabularStyle}>
              {formatNumber(lang, exportBytes)} {ui.bytesUnit}
            </strong>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              maxHeight: 380,
              overflow: 'auto',
              whiteSpace: 'pre',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <code dir="ltr">{exportOutput.code}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
