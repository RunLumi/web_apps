import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconEye,
  IconInfoCircle,
  IconRefresh,
  IconTable,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BOUNDS,
  TABLE_PRESETS,
  convertTableToCards,
  createDefaultConfig,
  getPresetById,
  isValidHexColor,
  isValidPrefix,
  normalizeHex6,
  sanitizePrefix,
  type CardStrategy,
  type CodeTab,
  type ConversionErrorCode,
  type ConverterConfig,
  type CssTriggerMode,
  type PresetId,
  type TableAdvisory,
} from './tableCards';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'saas-orders': 'presetSaasOrders',
  'team-directory': 'presetTeamDirectory',
  'pricing-matrix': 'presetPricingMatrix',
  'server-metrics': 'presetServerMetrics',
};

const STRATEGY_OPTIONS: readonly { id: CardStrategy; labelKey: string; descKey: string }[] = [
  { id: 'stacked', labelKey: 'strategyStacked', descKey: 'strategyStackedDesc' },
  { id: 'grid-kv', labelKey: 'strategyGridKv', descKey: 'strategyGridKvDesc' },
  { id: 'header-banner', labelKey: 'strategyHeaderBanner', descKey: 'strategyHeaderBannerDesc' },
];

const CODE_TABS: readonly { id: CodeTab; key: string }[] = [
  { id: 'html', key: 'tabHtml' },
  { id: 'css', key: 'tabCss' },
  { id: 'combined', key: 'tabCombined' },
];

const ERROR_KEYS: Record<ConversionErrorCode, string> = {
  'empty-input': 'errorEmptyInput',
  'input-too-large': 'errorInputTooLarge',
  'no-table-found': 'errorNoTableFound',
  'no-rows-found': 'errorNoRowsFound',
  'invalid-prefix': 'errorInvalidPrefix',
  'invalid-accent': 'errorInvalidAccent',
};

function formatByteStat(lang: AppProps['lang'], bytes: number, unit: string): string {
  return `${formatNumber(lang, bytes)} ${unit}`;
}

function getAdvisoryText(advisory: TableAdvisory, ui: Record<string, string>, preserveAria: boolean): string {
  switch (advisory.code) {
    case 'no-thead':
      return ui.advisoryNoThead;
    case 'no-caption':
      return ui.advisoryNoCaption;
    case 'colspan-detected':
      return `${ui.advisoryColspan} ${advisory.count ?? 1}${ui.advisoryCountClose}`;
    case 'rowspan-detected':
      return `${ui.advisoryRowspan} ${advisory.count ?? 1}${ui.advisoryCountClose}`;
    case 'stripped-dangerous':
      return `${ui.advisoryStripped} ${advisory.count ?? 1}${ui.advisoryCountClose}`;
    case 'header-count-mismatch':
      return ui.advisoryMismatch;
    case 'truncated-rows':
      return `${ui.advisoryTruncatedRows} ${advisory.count ?? BOUNDS.maxRows}`;
    case 'truncated-cols':
      return `${ui.advisoryTruncatedCols} ${advisory.count ?? BOUNDS.maxColumns}`;
    case 'aria-role-reminder':
      return preserveAria ? ui.advisoryAriaPreserved : ui.advisoryAriaReminder;
  }
}

function getAdvisoryTone(advisory: TableAdvisory, preserveAria: boolean): 'ok' | 'warn' | 'info' {
  if (advisory.code === 'aria-role-reminder') {
    return preserveAria ? 'ok' : 'warn';
  }
  if (advisory.code === 'stripped-dangerous' || advisory.code === 'colspan-detected' || advisory.code === 'rowspan-detected' || advisory.code === 'header-count-mismatch' || advisory.code === 'truncated-rows' || advisory.code === 'truncated-cols') {
    return 'warn';
  }
  return 'info';
}

function toneBadgeStyle(tone: 'ok' | 'warn' | 'info'): CSSProperties {
  if (tone === 'ok') {
    return {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 8,
      paddingBlock: 8,
      paddingInline: 12,
      borderRadius: 10,
      fontSize: 13,
      lineHeight: 1.45,
      background: 'rgba(16, 185, 129, 0.12)',
      border: '1px solid rgba(16, 185, 129, 0.35)',
      color: '#065f46',
    };
  }
  if (tone === 'warn') {
    return {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 8,
      paddingBlock: 8,
      paddingInline: 12,
      borderRadius: 10,
      fontSize: 13,
      lineHeight: 1.45,
      background: 'rgba(245, 158, 11, 0.14)',
      border: '1px solid rgba(245, 158, 11, 0.38)',
      color: '#92400e',
    };
  }
  return {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    paddingBlock: 8,
    paddingInline: 12,
    borderRadius: 10,
    fontSize: 13,
    lineHeight: 1.45,
    background: 'rgba(37, 99, 235, 0.08)',
    border: '1px solid rgba(37, 99, 235, 0.25)',
    color: '#1e3a8a',
  };
}

export default function App({ lang, ui, common }: AppProps) {
  const [sourceHtml, setSourceHtml] = useState<string>(() => getPresetById('saas-orders').html);
  const [activePreset, setActivePreset] = useState<PresetId | null>('saas-orders');
  const [config, setConfig] = useState<ConverterConfig>(() => createDefaultConfig());
  const [prefixInput, setPrefixInput] = useState<string>(BOUNDS.defaultPrefix);
  const [accentInput, setAccentInput] = useState<string>(BOUNDS.defaultAccent);
  const [previewWidth, setPreviewWidth] = useState<number>(BOUNDS.defaultPreviewWidth);
  const [codeTab, setCodeTab] = useState<CodeTab>('html');

  const result = useMemo(() => convertTableToCards(sourceHtml, config), [sourceHtml, config]);

  const prefixValid = isValidPrefix(prefixInput);
  const accentValid = isValidHexColor(accentInput);
  const safePrefix = sanitizePrefix(config.classPrefix);
  const previewAccent = normalizeHex6(config.accentColor, BOUNDS.defaultAccent);
  const isCardView = previewWidth <= config.breakpoint;

  const activeCode =
    codeTab === 'html' ? result.html : codeTab === 'css' ? result.css : result.combined;

  const htmlFileName = `${safePrefix}-table-cards.html`;
  const cssFileName = `${safePrefix}-table-cards.css`;
  const primaryDownloadText = codeTab === 'css' ? result.css : result.combined;
  const primaryDownloadName = codeTab === 'css' ? cssFileName : htmlFileName;
  const primaryDownloadType = codeTab === 'css' ? 'text/css' : 'text/html';

  function updateConfig(patch: Partial<ConverterConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  function handlePresetLoad(presetId: PresetId) {
    setSourceHtml(getPresetById(presetId).html);
    setActivePreset(presetId);
  }

  function handlePrefixChange(raw: string) {
    setPrefixInput(raw);
    if (isValidPrefix(raw)) {
      updateConfig({ classPrefix: raw.trim() });
    }
  }

  function handleAccentTextChange(raw: string) {
    setAccentInput(raw);
    if (isValidHexColor(raw)) {
      updateConfig({ accentColor: normalizeHex6(raw, config.accentColor) });
    }
  }

  function handleAccentPickerChange(raw: string) {
    const normalized = normalizeHex6(raw, config.accentColor);
    setAccentInput(normalized);
    updateConfig({ accentColor: normalized });
  }

  function handleResetAll() {
    const defaults = createDefaultConfig();
    setSourceHtml(getPresetById('saas-orders').html);
    setActivePreset('saas-orders');
    setConfig(defaults);
    setPrefixInput(defaults.classPrefix);
    setAccentInput(defaults.accentColor);
    setPreviewWidth(BOUNDS.defaultPreviewWidth);
    setCodeTab('html');
  }

  const parsed = result.parsed;
  const previewRows = parsed ? [...parsed.bodyRows, ...parsed.footRows] : [];

  const onlyAriaInfo =
    parsed !== null &&
    parsed.advisories.length === 1 &&
    parsed.advisories[0].code === 'aria-role-reminder' &&
    config.preserveAriaRoles;

  return (
    <div className="stack">
      <div className="split">
        {/* LEFT COLUMN: Source Table & Responsive Controls */}
        <div className="stack">
          <section className="panel stack" aria-label={ui.inputGroup}>
            <div
              className="row"
              style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}
            >
              <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <IconTable size={18} aria-hidden />
                {ui.inputGroup}
              </h2>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSourceHtml('');
                    setActivePreset(null);
                  }}
                  style={{ minHeight: 36, paddingBlock: 6, paddingInline: 12 }}
                >
                  <IconTrash size={15} aria-hidden />
                  {ui.clearInput}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={handleResetAll}
                  style={{ minHeight: 36, paddingBlock: 6, paddingInline: 12 }}
                >
                  <IconRefresh size={15} aria-hidden />
                  {ui.resetAll}
                </button>
              </div>
            </div>

            <div>
              <span className="field-title" style={{ marginBottom: 8 }}>
                {ui.presetLabel}
              </span>
              <div className="pair">
                {TABLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={activePreset === preset.id ? 'btn primary' : 'btn'}
                    aria-pressed={activePreset === preset.id}
                    onClick={() => handlePresetLoad(preset.id)}
                    style={{ minHeight: 40, justifyContent: 'center' }}
                  >
                    {ui[PRESET_LABEL_KEYS[preset.id]]}
                  </button>
                ))}
              </div>
            </div>

            <label>
              <span className="field-title" style={{ marginBottom: 6 }}>
                {ui.inputGroup}
              </span>
              <textarea
                dir="ltr"
                rows={10}
                spellCheck={false}
                maxLength={BOUNDS.maxInputLength}
                placeholder={ui.inputPlaceholder}
                value={sourceHtml}
                onChange={(e) => {
                  setSourceHtml(e.target.value);
                  setActivePreset(null);
                }}
                style={{ fontFamily: 'var(--mono)', fontSize: 12.5, lineHeight: 1.5 }}
              />
            </label>

            <p className="meta" style={{ margin: 0 }}>
              {ui.inputHelper}
            </p>

            {result.errors.length > 0 && (
              <div className="stack" style={{ gap: 6 }}>
                {result.errors.map((errCode) => (
                  <p
                    key={errCode}
                    role="alert"
                    style={{
                      margin: 0,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                      paddingBlock: 8,
                      paddingInline: 12,
                      borderRadius: 10,
                      background: 'rgba(239, 68, 68, 0.12)',
                      border: '1px solid rgba(239, 68, 68, 0.38)',
                      color: '#991b1b',
                      fontSize: 13,
                    }}
                  >
                    <IconX size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{ui[ERROR_KEYS[errCode]]}</span>
                  </p>
                ))}
              </div>
            )}
          </section>

          <section className="panel stack" aria-label={ui.settingsGroup}>
            <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.settingsGroup}
            </h2>

            <div className="stack" style={{ gap: 8 }}>
              <span className="field-title" style={{ margin: 0 }}>
                {ui.strategyLabel}
              </span>
              {STRATEGY_OPTIONS.map((opt) => {
                const selected = config.strategy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={selected ? 'btn primary' : 'btn'}
                    aria-pressed={selected}
                    onClick={() => updateConfig({ strategy: opt.id })}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      textAlign: 'start',
                      gap: 2,
                      paddingBlock: 10,
                      paddingInline: 14,
                    }}
                  >
                    <strong style={{ fontSize: 14 }}>{ui[opt.labelKey]}</strong>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 400,
                        opacity: selected ? 0.92 : 0.78,
                      }}
                    >
                      {ui[opt.descKey]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="stack" style={{ gap: 8 }}>
              <span className="field-title" style={{ margin: 0 }}>
                {ui.triggerLabel}
              </span>
              <div className="pair">
                {(['container', 'media'] as const).map((mode: CssTriggerMode) => (
                  <button
                    key={mode}
                    type="button"
                    className={config.triggerMode === mode ? 'btn primary' : 'btn'}
                    aria-pressed={config.triggerMode === mode}
                    onClick={() => updateConfig({ triggerMode: mode })}
                  >
                    {mode === 'container' ? ui.triggerContainer : ui.triggerMedia}
                  </button>
                ))}
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {config.triggerMode === 'container' ? ui.triggerContainerHint : ui.triggerMediaHint}
              </p>
            </div>

            <Range
              label={ui.breakpointLabel}
              value={config.breakpoint}
              min={BOUNDS.minBreakpoint}
              max={BOUNDS.maxBreakpoint}
              step={10}
              unit="px"
              onChange={(breakpoint) => updateConfig({ breakpoint })}
            />

            <div className="pair">
              <label>
                {ui.prefixLabel}
                <input
                  type="text"
                  dir="ltr"
                  value={prefixInput}
                  placeholder={ui.prefixPlaceholder}
                  maxLength={BOUNDS.maxPrefixLength}
                  aria-invalid={!prefixValid}
                  onChange={(e) => handlePrefixChange(e.target.value)}
                />
              </label>

              <label>
                {ui.accentLabel}
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <input
                    type="color"
                    aria-label={ui.accentLabel}
                    value={previewAccent}
                    onChange={(e) => handleAccentPickerChange(e.target.value)}
                    style={{ inlineSize: 44, blockSize: 40, flexShrink: 0 }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.accentHexLabel}
                    value={accentInput}
                    aria-invalid={!accentValid}
                    onChange={(e) => handleAccentTextChange(e.target.value)}
                  />
                </div>
              </label>
            </div>

            <div className="pair">
              <Range
                label={ui.borderWidthLabel}
                value={config.borderWidth}
                min={BOUNDS.minBorderWidth}
                max={BOUNDS.maxBorderWidth}
                step={1}
                unit="px"
                onChange={(borderWidth) => updateConfig({ borderWidth })}
              />
              <Range
                label={ui.radiusLabel}
                value={config.borderRadius}
                min={BOUNDS.minRadius}
                max={BOUNDS.maxRadius}
                step={1}
                unit="px"
                onChange={(borderRadius) => updateConfig({ borderRadius })}
              />
            </div>

            <div className="stack" style={{ gap: 8 }}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={config.logicalProperties}
                  onChange={(e) => updateConfig({ logicalProperties: e.target.checked })}
                />
                <span>{ui.logicalPropsLabel}</span>
              </label>

              <label className="check">
                <input
                  type="checkbox"
                  checked={config.preserveAriaRoles}
                  onChange={(e) => updateConfig({ preserveAriaRoles: e.target.checked })}
                />
                <span>{ui.ariaRolesLabel}</span>
              </label>

              <label className="check">
                <input
                  type="checkbox"
                  checked={config.zebraOnDesktop}
                  onChange={(e) => updateConfig({ zebraOnDesktop: e.target.checked })}
                />
                <span>{ui.zebraLabel}</span>
              </label>

              <label className="check">
                <input
                  type="checkbox"
                  checked={config.cardShadow}
                  onChange={(e) => updateConfig({ cardShadow: e.target.checked })}
                />
                <span>{ui.shadowLabel}</span>
              </label>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Live Viewport Simulator, Advisories, Code Output */}
        <div className="stack">
          <section className="panel stack" aria-label={ui.previewGroup}>
            <div
              className="row"
              style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}
            >
              <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <IconEye size={18} aria-hidden />
                {ui.previewGroup}
              </h2>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  paddingBlock: 4,
                  paddingInline: 10,
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 600,
                  background: isCardView ? 'rgba(29, 78, 216, 0.12)' : 'rgba(16, 185, 129, 0.14)',
                  color: isCardView ? '#1e40af' : '#065f46',
                  border: isCardView
                    ? '1px solid rgba(29, 78, 216, 0.35)'
                    : '1px solid rgba(16, 185, 129, 0.35)',
                }}
              >
                {isCardView ? <IconDeviceMobile size={14} aria-hidden /> : <IconDeviceDesktop size={14} aria-hidden />}
                {isCardView ? ui.modeCardBadge : ui.modeTableBadge}
              </span>
            </div>

            <Range
              label={ui.viewportWidthLabel}
              value={previewWidth}
              min={BOUNDS.minPreviewWidth}
              max={BOUNDS.maxPreviewWidth}
              step={10}
              unit="px"
              onChange={setPreviewWidth}
            />

            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={previewWidth === 360 ? 'btn primary' : 'btn'}
                onClick={() => setPreviewWidth(360)}
                style={{ minHeight: 36, paddingBlock: 6, paddingInline: 12 }}
              >
                <IconDeviceMobile size={15} aria-hidden />
                {ui.deviceMobile}
              </button>
              <button
                type="button"
                className={previewWidth === 560 ? 'btn primary' : 'btn'}
                onClick={() => setPreviewWidth(560)}
                style={{ minHeight: 36, paddingBlock: 6, paddingInline: 12 }}
              >
                {ui.deviceTablet}
              </button>
              <button
                type="button"
                className={previewWidth === 780 ? 'btn primary' : 'btn'}
                onClick={() => setPreviewWidth(780)}
                style={{ minHeight: 36, paddingBlock: 6, paddingInline: 12 }}
              >
                <IconDeviceDesktop size={15} aria-hidden />
                {ui.deviceDesktop}
              </button>
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.previewBreakpointNote} <strong dir="ltr">{config.breakpoint}px</strong> — {ui.previewAriaNote}
            </p>

            {/* Simulated resizable viewport stage */}
            <div
              style={{
                background: 'var(--bg-muted, rgba(148, 163, 184, 0.14))',
                border: '1px dashed var(--border)',
                borderRadius: 12,
                padding: 12,
                overflowX: 'auto',
              }}
            >
              <div
                style={{
                  inlineSize: `${previewWidth}px`,
                  maxInlineSize: '100%',
                  marginInline: 'auto',
                  transition: 'inline-size 160ms ease',
                }}
              >
                {!parsed || previewRows.length === 0 ? (
                  <p className="meta" style={{ margin: 0, textAlign: 'center', paddingBlock: 24 }}>
                    {ui.previewEmptyState}
                  </p>
                ) : isCardView ? (
                  <div
                    role={config.preserveAriaRoles ? 'table' : undefined}
                    aria-label={parsed.caption || ui.previewCaptionFallback}
                    style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
                  >
                    {parsed.caption && (
                      <div style={{ fontWeight: 700, fontSize: 15, textAlign: 'start' }}>
                        {parsed.caption}
                      </div>
                    )}
                    <div
                      role={config.preserveAriaRoles ? 'rowgroup' : undefined}
                      style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
                    >
                      {previewRows.map((row, rowIdx) => (
                        <div
                          key={`card-${rowIdx}`}
                          role={config.preserveAriaRoles ? 'row' : undefined}
                          style={{
                            background: '#ffffff',
                            color: '#0f172a',
                            border: `${config.borderWidth}px solid #d5dce6`,
                            borderInlineStart:
                              config.strategy === 'header-banner'
                                ? `${config.borderWidth}px solid #d5dce6`
                                : `4px solid ${previewAccent}`,
                            borderRadius: config.borderRadius,
                            overflow: 'hidden',
                            boxShadow: config.cardShadow ? '0 2px 8px rgba(15, 23, 42, 0.08)' : 'none',
                          }}
                        >
                          {row.cells.map((cell, cellIdx) => {
                            const colIndex = row.cells
                              .slice(0, cellIdx)
                              .reduce((sum, prevCell) => sum + prevCell.colspan, 0);
                            const label = parsed.headers[colIndex] ?? `${colIndex + 1}`;
                            const isBanner = config.strategy === 'header-banner' && cellIdx === 0;
                            const isLast = cellIdx === row.cells.length - 1;

                            if (isBanner) {
                              return (
                                <div
                                  key={`c-${rowIdx}-${cellIdx}`}
                                  role={config.preserveAriaRoles ? (cell.isHeader ? 'rowheader' : 'cell') : undefined}
                                  style={{
                                    paddingBlock: 10,
                                    paddingInline: 14,
                                    background: `color-mix(in srgb, ${previewAccent} 12%, #ffffff)`,
                                    borderBlockEnd: isLast ? 'none' : `${config.borderWidth}px solid #d5dce6`,
                                    textAlign: 'start',
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: 11,
                                      fontWeight: 700,
                                      textTransform: 'uppercase',
                                      letterSpacing: '0.04em',
                                      color: previewAccent,
                                      marginBlockEnd: 2,
                                    }}
                                  >
                                    {label}
                                  </div>
                                  <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', overflowWrap: 'anywhere' }}>
                                    {cell.text}
                                  </div>
                                </div>
                              );
                            }

                            if (config.strategy === 'grid-kv') {
                              return (
                                <div
                                  key={`c-${rowIdx}-${cellIdx}`}
                                  role={config.preserveAriaRoles ? (cell.isHeader ? 'rowheader' : 'cell') : undefined}
                                  style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'minmax(88px, 40%) minmax(0, 1fr)',
                                    gap: 10,
                                    alignItems: 'start',
                                    paddingBlock: 9,
                                    paddingInline: 14,
                                    borderBlockEnd: isLast ? 'none' : '1px solid #e2e8f0',
                                    fontSize: 13.5,
                                    textAlign: 'start',
                                  }}
                                >
                                  <span style={{ fontWeight: 600, color: '#475569', overflowWrap: 'anywhere' }}>
                                    {label}
                                  </span>
                                  <span style={{ color: '#0f172a', overflowWrap: 'anywhere' }}>
                                    {cell.text}
                                  </span>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={`c-${rowIdx}-${cellIdx}`}
                                role={config.preserveAriaRoles ? (cell.isHeader ? 'rowheader' : 'cell') : undefined}
                                style={{
                                  display: 'flex',
                                  alignItems: 'baseline',
                                  justifyContent: 'space-between',
                                  gap: 12,
                                  paddingBlock: 9,
                                  paddingInline: 14,
                                  borderBlockEnd: isLast ? 'none' : '1px solid #e2e8f0',
                                  fontSize: 13.5,
                                }}
                              >
                                <span style={{ fontWeight: 600, color: '#475569', textAlign: 'start', flexShrink: 0 }}>
                                  {label}
                                </span>
                                <span style={{ color: '#0f172a', textAlign: 'end', overflowWrap: 'anywhere' }}>
                                  {cell.text}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table
                      style={{
                        inlineSize: '100%',
                        borderCollapse: 'collapse',
                        background: '#ffffff',
                        color: '#0f172a',
                        border: `${config.borderWidth}px solid #d5dce6`,
                        borderRadius: config.borderRadius,
                        overflow: 'hidden',
                        fontSize: 13.5,
                      }}
                    >
                      {parsed.caption && (
                        <caption style={{ textAlign: 'start', fontWeight: 700, marginBlockEnd: 8, color: 'inherit' }}>
                          {parsed.caption}
                        </caption>
                      )}
                      <thead>
                        <tr>
                          {parsed.headers.map((header, idx) => (
                            <th
                              key={`th-${idx}`}
                              scope="col"
                              style={{
                                textAlign: 'start',
                                fontWeight: 600,
                                paddingBlock: 10,
                                paddingInline: 12,
                                background: `color-mix(in srgb, ${previewAccent} 10%, #ffffff)`,
                                borderBlockEnd: `${config.borderWidth}px solid #d5dce6`,
                                color: '#0f172a',
                              }}
                            >
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {previewRows.map((row, rowIdx) => (
                          <tr
                            key={`tr-${rowIdx}`}
                            style={{
                              background: config.zebraOnDesktop && rowIdx % 2 === 1 ? '#f8fafc' : '#ffffff',
                            }}
                          >
                            {row.cells.map((cell, cellIdx) => {
                              const Tag = cell.isHeader ? 'th' : 'td';
                              return (
                                <Tag
                                  key={`td-${rowIdx}-${cellIdx}`}
                                  colSpan={cell.colspan > 1 ? cell.colspan : undefined}
                                  rowSpan={cell.rowspan > 1 ? cell.rowspan : undefined}
                                  style={{
                                    textAlign: 'start',
                                    paddingBlock: 10,
                                    paddingInline: 12,
                                    borderBlockEnd:
                                      rowIdx === previewRows.length - 1 ? 'none' : '1px solid #e2e8f0',
                                    color: '#0f172a',
                                    fontWeight: cell.isHeader ? 600 : 400,
                                  }}
                                >
                                  {cell.text}
                                </Tag>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Metrics Summary */}
          <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))' }}>
            <div className="panel" style={{ padding: 12 }}>
              <span className="meta" style={{ display: 'block', fontSize: 12 }}>
                {ui.statsRows} / {ui.statsCols}
              </span>
              <strong dir="ltr" style={{ fontSize: 18 }}>
                {formatNumber(lang, result.metrics.rowCount)} × {formatNumber(lang, result.metrics.columnCount)}
              </strong>
            </div>
            <div className="panel" style={{ padding: 12 }}>
              <span className="meta" style={{ display: 'block', fontSize: 12 }}>
                {ui.statsLabels}
              </span>
              <strong dir="ltr" style={{ fontSize: 18 }}>
                {formatNumber(lang, result.metrics.injectedLabels)}
              </strong>
            </div>
            <div className="panel" style={{ padding: 12 }}>
              <span className="meta" style={{ display: 'block', fontSize: 12 }}>
                {ui.statsHtmlBytes}
              </span>
              <strong dir="ltr" style={{ fontSize: 18 }}>
                {formatByteStat(lang, result.metrics.htmlBytes, ui.bytesUnit)}
              </strong>
            </div>
            <div className="panel" style={{ padding: 12 }}>
              <span className="meta" style={{ display: 'block', fontSize: 12 }}>
                {ui.statsCssBytes}
              </span>
              <strong dir="ltr" style={{ fontSize: 18 }}>
                {formatByteStat(lang, result.metrics.cssBytes, ui.bytesUnit)}
              </strong>
            </div>
          </div>

          {/* Parser & Accessibility Advisories */}
          {parsed && parsed.tableFound && (
            <section className="panel stack" aria-label={ui.advisoriesGroup}>
              <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <IconInfoCircle size={18} aria-hidden />
                {ui.advisoriesGroup}
              </h2>
              {onlyAriaInfo && (
                <div style={toneBadgeStyle('ok')}>
                  <IconCheck size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{ui.advisoryAllGood}</span>
                </div>
              )}
              <div className="stack" style={{ gap: 8 }}>
                {parsed.advisories.map((advisory, idx) => {
                  const tone = getAdvisoryTone(advisory, config.preserveAriaRoles);
                  const Icon = tone === 'ok' ? IconCheck : tone === 'warn' ? IconAlertTriangle : IconInfoCircle;
                  return (
                    <div key={`${advisory.code}-${idx}`} style={toneBadgeStyle(tone)}>
                      <Icon size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{getAdvisoryText(advisory, ui, config.preserveAriaRoles)}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Code Output Tabs */}
          <section className="panel stack" aria-label={ui.outputGroup}>
            <div
              className="row"
              style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}
            >
              <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <IconCode size={18} aria-hidden />
                {ui.outputGroup}
              </h2>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {CODE_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={codeTab === tab.id ? 'btn primary' : 'btn'}
                    aria-pressed={codeTab === tab.id}
                    onClick={() => setCodeTab(tab.id)}
                    style={{ minHeight: 36, paddingBlock: 6, paddingInline: 12 }}
                  >
                    {ui[tab.key]}
                  </button>
                ))}
              </div>
            </div>

            <pre
              className="output"
              dir="ltr"
              style={{ maxHeight: 380, overflow: 'auto', margin: 0, fontSize: 12.5 }}
            >
              <code>{activeCode}</code>
            </pre>

            <div className="meta" style={{ fontSize: 12 }}>
              {ui.statsCombinedBytes}:{' '}
              <strong dir="ltr">{formatByteStat(lang, result.metrics.combinedBytes, ui.bytesUnit)}</strong>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={activeCode} common={common}>
                {ui.copyCode}
              </Copy>
              <Download
                common={common}
                text={primaryDownloadText}
                name={primaryDownloadName}
                type={primaryDownloadType}
              />
              {codeTab !== 'css' && (
                <Download
                  common={common}
                  text={result.css}
                  name={cssFileName}
                  type="text/css"
                />
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
