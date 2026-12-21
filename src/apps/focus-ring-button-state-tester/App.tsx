import { useId, useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconContrast,
  IconEye,
  IconFocusCentered,
  IconKeyboard,
  IconMoon,
  IconPalette,
  IconRefresh,
  IconShieldCheck,
  IconShieldExclamation,
  IconSparkles,
  IconSun,
  IconWand,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  auditStyle,
  BOUNDS,
  buildAuditReportJson,
  buildCssSnippet,
  DEFAULT_CONFIG,
  normalizeHex,
  PRESET_ORDER,
  PRESETS,
  relativeLuminance,
  RING_STYLES,
  validateConfig,
  type AreaCheck,
  type BackdropId,
  type ButtonStateId,
  type ContrastCheck,
  type PresetId,
  type RingStyle,
  type StyleConfig,
} from './focusAudit';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'high-contrast-cobalt': 'presetCobalt',
  'emerald-dark-mode': 'presetEmerald',
  'brutalist-black-yellow': 'presetBrutalist',
  'warm-terracotta': 'presetTerracotta',
  'subtle-slate': 'presetSlate',
};

const RING_STYLE_KEYS: Record<RingStyle, string> = {
  solid: 'ringStyleSolid',
  dashed: 'ringStyleDashed',
  'double-halo': 'ringStyleDoubleHalo',
};

const BACKDROP_LABEL_KEYS: Record<BackdropId, string> = {
  white: 'backdropWhite',
  'light-gray': 'backdropLightGray',
  'dark-slate': 'backdropDarkSlate',
  'true-black': 'backdropTrueBlack',
};

const CHECK_LABEL_KEYS: Record<ContrastCheck['id'], string> = {
  textVsFill: 'checkTextVsFill',
  borderVsPage: 'checkBorderVsPage',
  ringVsPage: 'checkRingVsPage',
  ringVsFill: 'checkRingVsFill',
};

const STATE_LABEL_KEYS: Record<ButtonStateId, string> = {
  default: 'stateDefault',
  hover: 'stateHover',
  focus: 'stateFocus',
  active: 'stateActive',
  disabled: 'stateDisabled',
};

const NOTE_KEYS: Record<NonNullable<ContrastCheck['noteKey']>, string> = {
  largeTextActive: 'noteLargeText',
  normalTextActive: 'noteNormalText',
  borderZeroFallback: 'noteBorderZeroFallback',
  offsetSeparated: 'noteOffsetSeparated',
  doubleHaloTouch: 'noteDoubleHaloTouch',
};

function fmtRatio(lang: AppProps['lang'], ratio: number): string {
  return (
    formatNumber(lang, ratio, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ':1'
  );
}

function fmtDec(lang: AppProps['lang'], value: number, digits = 1): string {
  return formatNumber(lang, value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function buildFocusRingStyle(config: StyleConfig): CSSProperties {
  const ringColor = normalizeHex(config.ringColor) ?? config.ringColor;
  const haloColor = normalizeHex(config.haloColor) ?? config.haloColor;
  if (config.ringStyle === 'double-halo') {
    const innerSpread = Math.max(2, config.ringOffset > 0 ? config.ringOffset : 2);
    return {
      outline: 'none',
      boxShadow: `0 0 0 ${innerSpread}px ${haloColor}, 0 0 0 ${innerSpread + config.ringWidth}px ${ringColor}`,
    };
  }
  const styleKeyword = config.ringStyle === 'dashed' ? 'dashed' : 'solid';
  return {
    outline: `${config.ringWidth}px ${styleKeyword} ${ringColor}`,
    outlineOffset: `${config.ringOffset}px`,
  };
}

function buildButtonBaseStyle(config: StyleConfig): CSSProperties {
  const bg = normalizeHex(config.buttonBg) ?? config.buttonBg;
  const text = normalizeHex(config.buttonText) ?? config.buttonText;
  const border = normalizeHex(config.borderColor) ?? config.borderColor;
  return {
    backgroundColor: bg,
    color: text,
    border: `${config.borderWidth}px solid ${config.borderWidth > 0 ? border : 'transparent'}`,
    borderRadius: `${config.borderRadius}px`,
    padding: `${config.padY}px ${config.padX}px`,
    fontSize: `${config.fontSize}px`,
    fontWeight: config.fontWeight,
    lineHeight: 1.25,
    fontFamily: 'inherit',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'background-color 140ms ease, transform 80ms ease, box-shadow 120ms ease',
  };
}

function ColorField({
  id,
  label,
  value,
  hexAriaLabel,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  hexAriaLabel: string;
  onChange: (next: string) => void;
}) {
  const safePickerHex = normalizeHex(value) ?? '#000000';
  return (
    <div className="stack" style={{ gap: '0.3rem' }}>
      <label htmlFor={id} className="meta" style={{ fontWeight: 600 }}>
        {label}
      </label>
      <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
        <input
          type="color"
          aria-label={label}
          value={safePickerHex}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          style={{
            width: '2.5rem',
            height: '2.35rem',
            padding: '2px',
            borderRadius: '0.45rem',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        />
        <input
          id={id}
          type="text"
          dir="ltr"
          aria-label={hexAriaLabel}
          value={value}
          maxLength={7}
          onChange={(e) => onChange(e.target.value)}
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            textTransform: 'uppercase',
            minWidth: 0,
            flex: 1,
          }}
        />
      </div>
    </div>
  );
}

function FocusAreaGaugeSvg({
  lang,
  area,
  ui,
}: {
  lang: AppProps['lang'];
  area: AreaCheck;
  ui: Record<string, string>;
}) {
  const width = 520;
  const height = 112;
  const padX = 18;
  const barW = width - padX * 2;
  const barY = 44;
  const barH = 26;

  const scaleMax = Math.max(area.minRequiredArea * 1.6, area.effectiveArea * 1.15, 100);
  const reqX = padX + (area.minRequiredArea / scaleMax) * barW;
  const effW = Math.min(barW, Math.max(2, (area.effectiveArea / scaleMax) * barW));
  const rawW = Math.min(barW, Math.max(2, (area.actualArea / scaleMax) * barW));

  const fillColor = area.passesArea ? '#16a34a' : '#dc2626';

  return (
    <svg
      role="img"
      aria-label={ui.areaChartAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%' }}
    >
      <text
        x={padX}
        y={22}
        fill="currentColor"
        fontSize={12}
        fontWeight={600}
      >
        {ui.areaChartTitle}
      </text>
      <text
        x={width - padX}
        y={22}
        textAnchor="end"
        fill={fillColor}
        fontSize={12}
        fontWeight={700}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {`${fmtDec(lang, area.effectiveArea, 0)} / ${fmtDec(lang, area.minRequiredArea, 0)} px² (${fmtDec(lang, area.areaRatio, 2)}×)`}
      </text>

      {/* Track */}
      <rect
        x={padX}
        y={barY}
        width={barW}
        height={barH}
        rx={7}
        fill="currentColor"
        fillOpacity={0.1}
      />

      {/* Un-dashed raw outline area ghost bar when dashed */}
      {area.dashFactor < 1 && (
        <rect
          x={padX}
          y={barY}
          width={rawW}
          height={barH}
          rx={7}
          fill={fillColor}
          fillOpacity={0.22}
        />
      )}

      {/* Effective lit indicator area */}
      <rect
        x={padX}
        y={barY}
        width={effW}
        height={barH}
        rx={7}
        fill={fillColor}
        fillOpacity={0.9}
      />

      {/* Required 2px perimeter minimum marker */}
      <line
        x1={reqX}
        y1={barY - 6}
        x2={reqX}
        y2={barY + barH + 8}
        stroke="currentColor"
        strokeWidth={2.5}
        strokeDasharray="3 2"
      />
      <text
        x={Math.min(width - padX - 4, Math.max(padX + 4, reqX))}
        y={barY + barH + 25}
        textAnchor={reqX > width * 0.72 ? 'end' : reqX < width * 0.25 ? 'start' : 'middle'}
        fill="currentColor"
        fillOpacity={0.78}
        fontSize={10.5}
        fontWeight={600}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {`${ui.areaMinimumMarker}: ${fmtDec(lang, area.minRequiredArea, 0)} px²`}
      </text>
    </svg>
  );
}

function StatusBadge({
  status,
  label,
}: {
  status: 'pass' | 'fail' | 'info';
  label: string;
}) {
  const palette: Record<'pass' | 'fail' | 'info', { bg: string; fg: string; border: string }> = {
    pass: { bg: 'rgba(22, 163, 74, 0.14)', fg: '#15803d', border: 'rgba(22, 163, 74, 0.38)' },
    fail: { bg: 'rgba(220, 38, 38, 0.13)', fg: '#b91c1c', border: 'rgba(220, 38, 38, 0.38)' },
    info: { bg: 'rgba(37, 99, 235, 0.12)', fg: '#1d4ed8', border: 'rgba(37, 99, 235, 0.32)' },
  };
  const colors = palette[status];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.28rem',
        padding: '0.18rem 0.52rem',
        borderRadius: '999px',
        fontSize: '0.78rem',
        fontWeight: 700,
        backgroundColor: colors.bg,
        color: colors.fg,
        border: `1px solid ${colors.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {status === 'pass' ? (
        <IconCheck size={13} aria-hidden />
      ) : status === 'fail' ? (
        <IconAlertTriangle size={13} aria-hidden />
      ) : (
        <IconEye size={13} aria-hidden />
      )}
      {label}
    </span>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();

  const [activePreset, setActivePreset] = useState<PresetId | null>('high-contrast-cobalt');
  const [config, setConfig] = useState<StyleConfig>(() => ({ ...DEFAULT_CONFIG }));
  const [exportTab, setExportTab] = useState<'css' | 'json'>('css');
  const [focusedElement, setFocusedElement] = useState<'none' | 'button' | 'link' | 'input'>('none');
  const [focusWasVisible, setFocusWasVisible] = useState<boolean>(false);
  const [clickCount, setClickCount] = useState<number>(0);

  const errors = useMemo(() => validateConfig(config), [config]);
  const audit = useMemo(() => (errors.length === 0 ? auditStyle(config) : null), [config, errors]);

  const cssSnippet = useMemo(
    () => (audit ? buildCssSnippet(config, audit) : ''),
    [audit, config],
  );
  const jsonReport = useMemo(
    () => (audit ? buildAuditReportJson(config, audit) : ''),
    [audit, config],
  );

  function updateField<K extends keyof StyleConfig>(key: K, value: StyleConfig[K]) {
    setActivePreset(null);
    setConfig((prev) => ({ ...prev, [key]: value }));
  }

  function applyPreset(presetId: PresetId) {
    setActivePreset(presetId);
    setConfig({ ...PRESETS[presetId].config });
  }

  function applyAllSuggestions() {
    if (!audit) return;
    setActivePreset(null);
    setConfig((prev) => ({
      ...prev,
      buttonText: audit.suggestions.buttonText ?? prev.buttonText,
      borderColor: audit.suggestions.borderColor ?? prev.borderColor,
      ringColor: audit.suggestions.ringColor ?? prev.ringColor,
    }));
  }

  function applySingleSuggestion(field: 'buttonText' | 'borderColor' | 'ringColor', color: string) {
    setActivePreset(null);
    setConfig((prev) => ({ ...prev, [field]: color }));
  }

  function handleFocusEvent(
    el: 'button' | 'link' | 'input',
    target: EventTarget & HTMLElement,
  ) {
    setFocusedElement(el);
    let visible = true;
    try {
      visible = target.matches(':focus-visible');
    } catch {
      visible = true;
    }
    setFocusWasVisible(visible);
  }

  const hasAnySuggestion = Boolean(
    audit &&
      (audit.suggestions.buttonText ||
        audit.suggestions.borderColor ||
        audit.suggestions.ringColor),
  );

  const buttonBase = useMemo(() => buildButtonBaseStyle(config), [config]);
  const focusRingStyle = useMemo(() => buildFocusRingStyle(config), [config]);
  const safePageBg = normalizeHex(config.pageBg) ?? '#F8FAFC';

  const checkList: ContrastCheck[] = audit
    ? [audit.textVsFill, audit.borderVsPage, audit.ringVsPage, audit.ringVsFill]
    : [];

  return (
    <div className="stack" dir={dir}>
      {/* Preset & Reset Toolbar */}
      <section className="panel stack" aria-label={ui.presetsAria}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
            <IconSparkles size={16} aria-hidden />
            {ui.presetsLabel}
          </span>
          <button type="button" className="btn" onClick={() => applyPreset('high-contrast-cobalt')}>
            <IconRefresh size={16} aria-hidden />
            {common.reset}
          </button>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          {PRESET_ORDER.map((presetId) => {
            const preset = PRESETS[presetId];
            const isSelected = activePreset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                className={`btn ${isSelected ? 'primary' : ''}`}
                aria-pressed={isSelected}
                onClick={() => applyPreset(presetId)}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '0.7rem',
                    height: '0.7rem',
                    borderRadius: '999px',
                    backgroundColor: preset.config.buttonBg,
                    border: `2px solid ${preset.config.ringColor}`,
                    flexShrink: 0,
                  }}
                />
                {ui[PRESET_LABEL_KEYS[presetId]]}
              </button>
            );
          })}
        </div>
      </section>

      {/* Validation Alert */}
      {errors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: '#dc2626' }}>
          <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.validationTitle}</strong>
          </div>
          <ul style={{ margin: '0.45rem 0 0', paddingInlineStart: '1.25rem' }}>
            {errors.map((key) => (
              <li key={key}>{ui[key]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Summary KPI Strip */}
      {audit && (
        <section className="panel stack" aria-label={ui.summaryAria}>
          <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            <div className="stat">
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                {audit.overallPass ? (
                  <IconShieldCheck size={16} aria-hidden />
                ) : (
                  <IconShieldExclamation size={16} aria-hidden />
                )}
                {ui.kpiScore}
              </span>
              <strong dir="ltr">{`${audit.passedCoreCount}/${audit.totalCoreCount}`}</strong>
              <StatusBadge
                status={audit.overallPass ? 'pass' : 'fail'}
                label={audit.overallPass ? ui.statusPass : ui.statusFail}
              />
            </div>

            <div className="stat">
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconContrast size={16} aria-hidden />
                {ui.kpiTextContrast}
              </span>
              <strong dir="ltr">{fmtRatio(lang, audit.textVsFill.ratio)}</strong>
              <StatusBadge
                status={audit.wcagAaTextPass ? 'pass' : 'fail'}
                label={
                  audit.wcagAaaTextPass
                    ? ui.levelAaaPass
                    : audit.wcagAaTextPass
                      ? ui.levelAaPass
                      : ui.levelFail
                }
              />
            </div>

            <div className="stat">
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <IconFocusCentered size={16} aria-hidden />
                {ui.kpiFocus2413}
              </span>
              <strong dir="ltr">{`${fmtDec(lang, audit.area.areaRatio, 2)}×`}</strong>
              <StatusBadge
                status={audit.wcag2413Pass ? 'pass' : 'fail'}
                label={audit.wcag2413Pass ? ui.statusPass : ui.statusFail}
              />
            </div>

            <div className="stat">
              <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                {audit.failingBackdropCount === 0 ? (
                  <IconSun size={16} aria-hidden />
                ) : (
                  <IconMoon size={16} aria-hidden />
                )}
                {ui.kpiBackdrops}
              </span>
              <strong dir="ltr">{`${4 - audit.failingBackdropCount}/4`}</strong>
              <StatusBadge
                status={audit.failingBackdropCount === 0 ? 'pass' : 'fail'}
                label={
                  audit.failingBackdropCount === 0
                    ? ui.allSurfacesPass
                    : ui.someSurfacesFail.replace('{count}', String(audit.failingBackdropCount))
                }
              />
            </div>
          </div>

          {hasAnySuggestion && (
            <div
              className="row"
              style={{
                flexWrap: 'wrap',
                gap: '0.6rem',
                padding: '0.65rem 0.85rem',
                borderRadius: '0.6rem',
                border: '1px solid rgba(37, 99, 235, 0.3)',
                backgroundColor: 'rgba(37, 99, 235, 0.08)',
                alignItems: 'center',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem' }}>
                <IconWand size={17} aria-hidden />
                {ui.autoFixBanner}
              </span>
              <button type="button" className="btn primary" onClick={applyAllSuggestions}>
                <IconWand size={16} aria-hidden />
                {ui.applyAllFixes}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Main Split: Controls + Live Sandbox */}
      <div className="split">
        {/* Left: Style & Geometry Controls */}
        <section className="panel stack" aria-label={ui.controlsHeading}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.15rem' }}>
            <IconPalette size={19} aria-hidden />
            {ui.controlsHeading}
          </h2>

          <div className="pair">
            <ColorField
              id={`${uid}-page-bg`}
              label={ui.labelPageBg}
              value={config.pageBg}
              hexAriaLabel={`${ui.labelPageBg} ${ui.hexInputSuffix}`}
              onChange={(v) => updateField('pageBg', v)}
            />
            <ColorField
              id={`${uid}-btn-bg`}
              label={ui.labelButtonBg}
              value={config.buttonBg}
              hexAriaLabel={`${ui.labelButtonBg} ${ui.hexInputSuffix}`}
              onChange={(v) => updateField('buttonBg', v)}
            />
            <ColorField
              id={`${uid}-btn-text`}
              label={ui.labelButtonText}
              value={config.buttonText}
              hexAriaLabel={`${ui.labelButtonText} ${ui.hexInputSuffix}`}
              onChange={(v) => updateField('buttonText', v)}
            />
            <ColorField
              id={`${uid}-border-color`}
              label={ui.labelBorderColor}
              value={config.borderColor}
              hexAriaLabel={`${ui.labelBorderColor} ${ui.hexInputSuffix}`}
              onChange={(v) => updateField('borderColor', v)}
            />
            <ColorField
              id={`${uid}-ring-color`}
              label={ui.labelRingColor}
              value={config.ringColor}
              hexAriaLabel={`${ui.labelRingColor} ${ui.hexInputSuffix}`}
              onChange={(v) => updateField('ringColor', v)}
            />
            {config.ringStyle === 'double-halo' && (
              <ColorField
                id={`${uid}-halo-color`}
                label={ui.labelHaloColor}
                value={config.haloColor}
                hexAriaLabel={`${ui.labelHaloColor} ${ui.hexInputSuffix}`}
                onChange={(v) => updateField('haloColor', v)}
              />
            )}
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta" style={{ fontWeight: 600 }}>
              {ui.labelRingStyle}
            </span>
            <div className="actions" role="group" aria-label={ui.labelRingStyle} style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {RING_STYLES.map((styleId) => (
                <button
                  key={styleId}
                  type="button"
                  className={`btn ${config.ringStyle === styleId ? 'primary' : ''}`}
                  aria-pressed={config.ringStyle === styleId}
                  onClick={() => updateField('ringStyle', styleId)}
                >
                  {ui[RING_STYLE_KEYS[styleId]]}
                </button>
              ))}
            </div>
          </div>

          <h3 style={{ margin: '0.35rem 0 0', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '1rem' }}>
            <IconAdjustments size={17} aria-hidden />
            {ui.geometryHeading}
          </h3>

          <div className="stack" style={{ gap: '0.65rem' }}>
            <Range
              label={ui.labelRingWidth}
              value={config.ringWidth}
              min={BOUNDS.minRingWidth}
              max={BOUNDS.maxRingWidth}
              step={1}
              unit="px"
              onChange={(v) => updateField('ringWidth', v)}
            />
            <Range
              label={ui.labelRingOffset}
              value={config.ringOffset}
              min={BOUNDS.minRingOffset}
              max={BOUNDS.maxRingOffset}
              step={1}
              unit="px"
              onChange={(v) => updateField('ringOffset', v)}
            />
            <Range
              label={ui.labelBorderWidth}
              value={config.borderWidth}
              min={BOUNDS.minBorderWidth}
              max={BOUNDS.maxBorderWidth}
              step={1}
              unit="px"
              onChange={(v) => updateField('borderWidth', v)}
            />
            <Range
              label={ui.labelBorderRadius}
              value={config.borderRadius}
              min={BOUNDS.minBorderRadius}
              max={BOUNDS.maxBorderRadius}
              step={1}
              unit="px"
              onChange={(v) => updateField('borderRadius', v)}
            />
            <div className="pair">
              <Range
                label={ui.labelPadX}
                value={config.padX}
                min={BOUNDS.minPadX}
                max={BOUNDS.maxPadX}
                step={1}
                unit="px"
                onChange={(v) => updateField('padX', v)}
              />
              <Range
                label={ui.labelPadY}
                value={config.padY}
                min={BOUNDS.minPadY}
                max={BOUNDS.maxPadY}
                step={1}
                unit="px"
                onChange={(v) => updateField('padY', v)}
              />
            </div>
            <div className="pair">
              <Range
                label={ui.labelFontSize}
                value={config.fontSize}
                min={BOUNDS.minFontSize}
                max={BOUNDS.maxFontSize}
                step={1}
                unit="px"
                onChange={(v) => updateField('fontSize', v)}
              />
              <Range
                label={ui.labelFontWeight}
                value={config.fontWeight}
                min={BOUNDS.minFontWeight}
                max={BOUNDS.maxFontWeight}
                step={100}
                onChange={(v) => updateField('fontWeight', v)}
              />
            </div>
          </div>
        </section>

        {/* Right: Live 5-State Matrix & Interactive Keyboard Playground */}
        <div className="stack">
          <section className="panel stack" aria-label={ui.statesHeading}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.15rem' }}>
              <IconEye size={19} aria-hidden />
              {ui.statesHeading}
            </h2>

            <div
              style={{
                backgroundColor: safePageBg,
                borderRadius: '0.75rem',
                padding: '1.35rem 1rem',
                border: '1px solid rgba(125,125,125,0.28)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                gap: '1.25rem 0.9rem',
                alignItems: 'center',
                justifyItems: 'center',
              }}
            >
              {(['default', 'hover', 'focus', 'active', 'disabled'] as readonly ButtonStateId[]).map(
                (stateId) => {
                  const stateStyle: CSSProperties = { ...buttonBase };
                  if (audit && stateId === 'hover') {
                    stateStyle.backgroundColor = audit.states.hoverBg;
                  } else if (stateId === 'focus') {
                    Object.assign(stateStyle, focusRingStyle);
                  } else if (audit && stateId === 'active') {
                    stateStyle.backgroundColor = audit.states.activeBg;
                    stateStyle.transform = 'translateY(1px)';
                  } else if (stateId === 'disabled') {
                    stateStyle.opacity = 0.45;
                    stateStyle.cursor = 'not-allowed';
                  }

                  const useLightLabel = relativeLuminance(safePageBg) < 0.3;

                  return (
                    <div
                      key={stateId}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.65rem',
                      }}
                    >
                      <button
                        type="button"
                        disabled={stateId === 'disabled'}
                        tabIndex={-1}
                        aria-hidden="true"
                        style={stateStyle}
                      >
                        {ui.sampleButtonLabel}
                      </button>
                      <span
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          color: useLightLabel ? '#E2E8F0' : '#334155',
                          letterSpacing: '0.01em',
                        }}
                      >
                        {ui[STATE_LABEL_KEYS[stateId]]}
                      </span>
                    </div>
                  );
                },
              )}
            </div>

            {audit && (
              <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))' }}>
                <div className="stat">
                  <span className="meta">{ui.metricHoverShift}</span>
                  <strong dir="ltr">{fmtRatio(lang, audit.states.hoverDeltaRatio)}</strong>
                  <StatusBadge
                    status={audit.states.hoverPasses ? 'pass' : 'fail'}
                    label={audit.states.hoverPasses ? ui.hoverShiftOk : ui.hoverShiftWeak}
                  />
                </div>
                <div className="stat">
                  <span className="meta">{ui.metricDisabledContrast}</span>
                  <strong dir="ltr">{fmtRatio(lang, audit.states.disabledVsDefaultRatio)}</strong>
                  <StatusBadge
                    status={audit.states.disabledDistinguishable ? 'pass' : 'fail'}
                    label={audit.states.disabledDistinguishable ? ui.disabledClear : ui.disabledSubtle}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Interactive Tab-Key Playground */}
          <section className="panel stack" aria-label={ui.playgroundHeading}>
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.1rem' }}>
                <IconKeyboard size={19} aria-hidden />
                {ui.playgroundHeading}
              </h2>
              <span className="meta" aria-live="polite">
                {focusedElement === 'none'
                  ? ui.focusStatusIdle
                  : focusWasVisible
                    ? ui.focusStatusVisible.replace('{target}', ui[`target_${focusedElement}`])
                    : ui.focusStatusPointer.replace('{target}', ui[`target_${focusedElement}`])}
              </span>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.playgroundHint}
            </p>

            <div
              style={{
                backgroundColor: safePageBg,
                borderRadius: '0.75rem',
                padding: '1.25rem 1rem',
                border: '1px solid rgba(125,125,125,0.28)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '1rem',
                alignItems: 'center',
                justifyContent: 'space-around',
              }}
            >
              <button
                type="button"
                style={{
                  ...buttonBase,
                  ...(focusedElement === 'button' ? focusRingStyle : {}),
                }}
                onFocus={(e) => handleFocusEvent('button', e.currentTarget)}
                onBlur={() => setFocusedElement('none')}
                onClick={() => setClickCount((c) => c + 1)}
              >
                {clickCount > 0
                  ? `${ui.playgroundBtn} (${clickCount})`
                  : ui.playgroundBtn}
              </button>

              <a
                href="#playground-preview"
                onClick={(e) => e.preventDefault()}
                onFocus={(e) => handleFocusEvent('link', e.currentTarget)}
                onBlur={() => setFocusedElement('none')}
                style={{
                  color:
                    relativeLuminance(safePageBg) < 0.3
                      ? (normalizeHex(config.ringColor) ?? '#E2E8F0')
                      : (normalizeHex(config.buttonBg) ?? config.buttonBg),
                  fontSize: `${config.fontSize}px`,
                  fontWeight: 600,
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                  padding: '0.3rem 0.5rem',
                  borderRadius: `${Math.min(config.borderRadius, 8)}px`,
                  ...(focusedElement === 'link' ? focusRingStyle : {}),
                }}
              >
                {ui.playgroundLink}
              </a>

              <input
                type="text"
                aria-label={ui.playgroundInputLabel}
                placeholder={ui.playgroundInputPlaceholder}
                onFocus={(e) => handleFocusEvent('input', e.currentTarget)}
                onBlur={() => setFocusedElement('none')}
                style={{
                  fontSize: `${config.fontSize}px`,
                  padding: `${Math.max(6, config.padY - 2)}px ${Math.max(10, config.padX - 6)}px`,
                  borderRadius: `${config.borderRadius}px`,
                  border: `${Math.max(1, config.borderWidth)}px solid ${normalizeHex(config.borderColor) ?? '#94A3B8'}`,
                  backgroundColor: '#FFFFFF',
                  color: '#0F172A',
                  minWidth: '150px',
                  maxWidth: '210px',
                  ...(focusedElement === 'input' ? focusRingStyle : {}),
                }}
              />
            </div>
          </section>
        </div>
      </div>

      {/* WCAG Contrast & Area Audit Matrix */}
      {audit && (
        <section className="panel stack" aria-label={ui.auditHeading}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.15rem' }}>
            <IconShieldCheck size={19} aria-hidden />
            {ui.auditHeading}
          </h2>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colCheck}</th>
                  <th>{ui.colCriterion}</th>
                  <th>{ui.colColors}</th>
                  <th>{ui.colRatio}</th>
                  <th>{ui.colThreshold}</th>
                  <th>{ui.colStatus}</th>
                  <th>{ui.colAutoFix}</th>
                </tr>
              </thead>
              <tbody>
                {checkList.map((chk) => {
                  const fixTarget: 'buttonText' | 'borderColor' | 'ringColor' | null =
                    chk.id === 'textVsFill'
                      ? 'buttonText'
                      : chk.id === 'borderVsPage'
                        ? 'borderColor'
                        : chk.id === 'ringVsPage' || chk.id === 'ringVsFill'
                          ? 'ringColor'
                          : null;

                  return (
                    <tr key={chk.id}>
                      <td>
                        <div className="stack" style={{ gap: '0.15rem' }}>
                          <strong>{ui[CHECK_LABEL_KEYS[chk.id]]}</strong>
                          {chk.noteKey && (
                            <span className="meta" style={{ fontSize: '0.78rem' }}>
                              {ui[NOTE_KEYS[chk.noteKey]]}
                            </span>
                          )}
                        </div>
                      </td>
                      <td dir="ltr" style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {chk.sc}
                      </td>
                      <td>
                        <div className="row" dir="ltr" style={{ gap: '0.35rem', alignItems: 'center', justifyContent: 'flex-start' }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: '1rem',
                              height: '1rem',
                              borderRadius: '0.25rem',
                              backgroundColor: chk.foreground,
                              border: '1px solid rgba(125,125,125,0.4)',
                              display: 'inline-block',
                            }}
                          />
                          <code className="output" style={{ padding: '0.05rem 0.25rem', fontSize: '0.78rem' }}>
                            {chk.foreground}
                          </code>
                          <span aria-hidden="true">/</span>
                          <span
                            aria-hidden="true"
                            style={{
                              width: '1rem',
                              height: '1rem',
                              borderRadius: '0.25rem',
                              backgroundColor: chk.background,
                              border: '1px solid rgba(125,125,125,0.4)',
                              display: 'inline-block',
                            }}
                          />
                          <code className="output" style={{ padding: '0.05rem 0.25rem', fontSize: '0.78rem' }}>
                            {chk.background}
                          </code>
                        </div>
                      </td>
                      <td dir="ltr" style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {fmtRatio(lang, chk.ratio)}
                      </td>
                      <td dir="ltr" style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                        {`≥ ${fmtRatio(lang, chk.required)}`}
                      </td>
                      <td>
                        <StatusBadge
                          status={chk.status}
                          label={
                            chk.status === 'pass'
                              ? ui.statusPass
                              : chk.status === 'fail'
                                ? ui.statusFail
                                : ui.statusInfo
                          }
                        />
                      </td>
                      <td>
                        {chk.status === 'fail' && chk.suggestion && fixTarget ? (
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '0.28rem 0.55rem', fontSize: '0.82rem' }}
                            onClick={() => applySingleSuggestion(fixTarget, chk.suggestion!)}
                          >
                            <span
                              aria-hidden="true"
                              style={{
                                width: '0.78rem',
                                height: '0.78rem',
                                borderRadius: '0.2rem',
                                backgroundColor: chk.suggestion,
                                border: '1px solid rgba(0,0,0,0.35)',
                              }}
                            />
                            <span dir="ltr">{chk.suggestion}</span>
                          </button>
                        ) : (
                          <span className="meta">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* SC 2.4.13 Area Bar Gauge */}
          <div
            className="stack"
            style={{
              gap: '0.5rem',
              padding: '0.85rem',
              borderRadius: '0.65rem',
              border: '1px solid rgba(125,125,125,0.22)',
            }}
          >
            <FocusAreaGaugeSvg lang={lang} area={audit.area} ui={ui} />
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.84rem', justifyContent: 'space-between' }}
            >
              <span className="meta">
                {ui.areaMetaDims
                  .replace('{w}', fmtDec(lang, audit.area.componentWidth, 0))
                  .replace('{h}', fmtDec(lang, audit.area.componentHeight, 0))
                  .replace('{p}', fmtDec(lang, audit.area.componentPerimeter, 1))
                  .replace('{dash}', formatPercent(lang, audit.area.dashFactor))}
              </span>
              <StatusBadge
                status={audit.area.passesThickness ? 'pass' : 'fail'}
                label={audit.area.passesThickness ? ui.thicknessOk : ui.thicknessThin}
              />
            </div>
          </div>
        </section>
      )}

      {/* Dual-Surface & Light/Dark Backdrop Checker */}
      {audit && (
        <section className="panel stack" aria-label={ui.backdropsHeading}>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.15rem' }}>
            <IconSun size={19} aria-hidden />
            {ui.backdropsHeading}
          </h2>
          <p className="meta" style={{ margin: 0 }}>
            {ui.backdropsHint}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.9rem',
            }}
          >
            {audit.backdrops.map((bd) => {
              const isDarkSurface = bd.id === 'dark-slate' || bd.id === 'true-black';
              const textColor = isDarkSurface ? '#F1F5F9' : '#0F172A';
              const subColor = isDarkSurface ? '#CBD5E1' : '#475569';
              return (
                <div
                  key={bd.id}
                  style={{
                    backgroundColor: bd.surfaceHex,
                    borderRadius: '0.75rem',
                    padding: '1rem',
                    border: bd.passes ? '1px solid rgba(22,163,74,0.45)' : '1px solid rgba(220,38,38,0.55)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem',
                    alignItems: 'center',
                    textAlign: 'center',
                  }}
                >
                  <div className="row" style={{ width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: textColor }}>
                      {ui[BACKDROP_LABEL_KEYS[bd.id]]}
                    </span>
                    <code
                      dir="ltr"
                      style={{
                        fontSize: '0.74rem',
                        color: subColor,
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      }}
                    >
                      {bd.surfaceHex}
                    </code>
                  </div>

                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    style={{
                      ...buttonBase,
                      ...focusRingStyle,
                      padding: `${Math.min(config.padY, 10)}px ${Math.min(config.padX, 18)}px`,
                      fontSize: `${Math.min(config.fontSize, 15)}px`,
                    }}
                  >
                    {ui.sampleButtonLabel}
                  </button>

                  <div className="stack" style={{ gap: '0.2rem', alignItems: 'center' }}>
                    <span
                      dir="ltr"
                      style={{
                        fontSize: '0.92rem',
                        fontWeight: 700,
                        color: textColor,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {fmtRatio(lang, bd.effectiveRatio)}
                    </span>
                    {bd.haloRatio !== null && (
                      <span style={{ fontSize: '0.74rem', color: subColor }}>
                        {ui.ringAloneLabel.replace('{ratio}', fmtRatio(lang, bd.ringRatio))}
                      </span>
                    )}
                    <StatusBadge
                      status={bd.passes ? 'pass' : 'fail'}
                      label={bd.passes ? ui.statusPass : ui.statusFail}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Export CSS & JSON Panel */}
      {audit && (
        <section className="panel stack" aria-label={ui.exportHeading}>
          <div
            className="row"
            style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.15rem' }}>
              <IconCode size={19} aria-hidden />
              {ui.exportHeading}
            </h2>

            <div className="actions" role="tablist" aria-label={ui.exportTabsAria}>
              <button
                type="button"
                role="tab"
                aria-selected={exportTab === 'css'}
                className={`btn ${exportTab === 'css' ? 'primary' : ''}`}
                onClick={() => setExportTab('css')}
              >
                {ui.tabCss}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={exportTab === 'json'}
                className={`btn ${exportTab === 'json' ? 'primary' : ''}`}
                onClick={() => setExportTab('json')}
              >
                {ui.tabJson}
              </button>
            </div>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              padding: '0.9rem 1rem',
              borderRadius: '0.6rem',
              overflowX: 'auto',
              fontSize: '0.84rem',
              lineHeight: 1.5,
              maxHeight: '340px',
            }}
          >
            <code dir="ltr">{exportTab === 'css' ? cssSnippet : jsonReport}</code>
          </pre>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.55rem' }}>
            <Copy text={exportTab === 'css' ? cssSnippet : jsonReport} common={common} />
            <Download
              common={common}
              text={exportTab === 'css' ? cssSnippet : jsonReport}
              name={exportTab === 'css' ? 'focus-ring-button.css' : 'focus-ring-audit.json'}
              type={exportTab === 'css' ? 'text/css' : 'application/json'}
            />
          </div>
        </section>
      )}
    </div>
  );
}
