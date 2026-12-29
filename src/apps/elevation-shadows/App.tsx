import { useMemo, useState } from 'react';
import { IconMoon, IconRestore, IconSun } from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  DARK_HIGHLIGHT_CSS,
  DEFAULT_OPTIONS,
  ELEVATION_SYSTEMS,
  EXPORT_FORMATS,
  OPACITY_MAX,
  OPACITY_MIN,
  OPACITY_STEP,
  SYSTEM_IDS,
  TINT_PRESETS,
  exportScale,
  formatBoxShadowRule,
  formatLevelValue,
  formatMultiplier,
  getExportFileName,
  getTokenVarName,
  isValidHexColor,
  normalizeHex,
  type ElevationSystemId,
  type ExportFormat,
  type SurfaceMode,
} from './shadows';

export default function App({ lang, ui, common }: AppProps) {
  const [systemId, setSystemId] = useState<ElevationSystemId>('material');
  const [selectedToken, setSelectedToken] = useState<string>(
    ELEVATION_SYSTEMS.material.defaultLevel,
  );
  const [tintInput, setTintInput] = useState<string>(DEFAULT_OPTIONS.tint);
  const [validTint, setValidTint] = useState<string>(DEFAULT_OPTIONS.tint);
  const [opacity, setOpacity] = useState<number>(DEFAULT_OPTIONS.opacity);
  const [darkHighlight, setDarkHighlight] = useState<boolean>(DEFAULT_OPTIONS.darkHighlight);
  const [surface, setSurface] = useState<SurfaceMode>('light');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css');

  const systemLabels: Record<ElevationSystemId, string> = {
    material: ui.systemMaterial,
    ios: ui.systemIos,
    tailwind: ui.systemTailwind,
    minimal: ui.systemMinimal,
  };

  const tintPresetLabels: Record<(typeof TINT_PRESETS)[number]['id'], string> = {
    black: ui.tintBlack,
    slate: ui.tintSlate,
    indigo: ui.tintIndigo,
    midnight: ui.tintMidnight,
  };

  const formatLabels: Record<ExportFormat, string> = {
    css: ui.formatCss,
    tailwind: ui.formatTailwind,
    json: ui.formatJson,
  };

  const tintInvalid = !isValidHexColor(tintInput);

  const options = useMemo(
    () => ({
      tint: validTint,
      opacity,
      darkHighlight,
    }),
    [validTint, opacity, darkHighlight],
  );

  const system = ELEVATION_SYSTEMS[systemId];
  const selectedLevel =
    system.levels.find((lvl) => lvl.token === selectedToken) ??
    system.levels.find((lvl) => lvl.token === system.defaultLevel) ??
    system.levels[0];

  const selectedValue = useMemo(
    () => formatLevelValue(selectedLevel, options),
    [selectedLevel, options],
  );
  const selectedRule = useMemo(
    () => formatBoxShadowRule(selectedLevel, options),
    [selectedLevel, options],
  );
  const selectedVarName = getTokenVarName(systemId, selectedLevel.token);

  const exported = useMemo(
    () => exportScale(systemId, exportFormat, options),
    [systemId, exportFormat, options],
  );
  const exportFile = getExportFileName(systemId, exportFormat);

  function selectSystem(nextId: ElevationSystemId) {
    setSystemId(nextId);
    setSelectedToken(ELEVATION_SYSTEMS[nextId].defaultLevel);
  }

  function handleTintTextChange(value: string) {
    setTintInput(value);
    const normalized = normalizeHex(value);
    if (normalized) {
      setValidTint(normalized);
    }
  }

  function handleTintSelect(hex: string) {
    setTintInput(hex);
    setValidTint(hex);
  }

  function handleReset() {
    setTintInput(DEFAULT_OPTIONS.tint);
    setValidTint(DEFAULT_OPTIONS.tint);
    setOpacity(DEFAULT_OPTIONS.opacity);
    setDarkHighlight(DEFAULT_OPTIONS.darkHighlight);
    setSurface('light');
    setSelectedToken(ELEVATION_SYSTEMS[systemId].defaultLevel);
  }

  function formatLayerCount(count: number): string {
    if (count === 0) return ui.layerNone;
    return `${count} ${count === 1 ? ui.layerSingular : ui.layerPlural}`;
  }

  const isDarkSurface = surface === 'dark';
  const stageBg = isDarkSurface ? '#0b0f19' : '#f1f5f9';
  const stageBorder = isDarkSurface ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.08)';
  const cardBg = isDarkSurface ? '#141c2f' : '#ffffff';
  const cardText = isDarkSurface ? '#f1f5f9' : '#0f172a';
  const cardMuted = isDarkSurface ? '#94a3b8' : '#64748b';

  return (
    <div className="stack">
      <div className="panel stack">
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <div className="stack" style={{ gap: '0.4rem', minWidth: 0 }}>
            <span className="meta">{ui.systemLabel}</span>
            <div
              role="tablist"
              aria-label={ui.systemLabel}
              className="actions"
              style={{ margin: 0, flexWrap: 'wrap' }}
            >
              {SYSTEM_IDS.map((id) => {
                const active = id === systemId;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={active ? 'btn primary' : 'btn'}
                    onClick={() => selectSystem(id)}
                  >
                    {systemLabels[id]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta">{ui.surfaceLabel}</span>
            <div className="actions" style={{ margin: 0 }}>
              <button
                type="button"
                className={!isDarkSurface ? 'btn primary' : 'btn'}
                aria-pressed={!isDarkSurface}
                onClick={() => setSurface('light')}
              >
                <IconSun size={18} aria-hidden />
                {ui.surfaceLight}
              </button>
              <button
                type="button"
                className={isDarkSurface ? 'btn primary' : 'btn'}
                aria-pressed={isDarkSurface}
                onClick={() => setSurface('dark')}
              >
                <IconMoon size={18} aria-hidden />
                {ui.surfaceDark}
              </button>
            </div>
          </div>
        </div>

        <div className="pair" style={{ alignItems: 'start' }}>
          <div className="stack" style={{ gap: '0.6rem', minWidth: 0 }}>
            <span className="meta">{ui.tintLabel}</span>
            <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
              {TINT_PRESETS.map((preset) => {
                const active = validTint.toLowerCase() === preset.hex;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => handleTintSelect(preset.hex)}
                  >
                    <span
                      aria-hidden
                      style={{
                        display: 'inline-block',
                        width: 12,
                        height: 12,
                        borderRadius: '999px',
                        backgroundColor: preset.hex,
                        border: '1px solid rgba(255,255,255,0.45)',
                        flexShrink: 0,
                      }}
                    />
                    {tintPresetLabels[preset.id]}
                  </button>
                );
              })}
            </div>
            <div className="row" style={{ gap: '0.6rem', flexWrap: 'wrap', alignItems: 'end' }}>
              <label style={{ minWidth: 0 }}>
                {ui.tintHexLabel}
                <div className="row" style={{ gap: '0.5rem', flexWrap: 'nowrap' }}>
                  <input
                    type="color"
                    aria-label={ui.tintLabel}
                    value={validTint}
                    onChange={(e) => handleTintSelect(e.target.value)}
                    style={{ width: 44, height: 40, padding: 2, flexShrink: 0 }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.tintHexLabel}
                    value={tintInput}
                    aria-invalid={tintInvalid}
                    onChange={(e) => handleTintTextChange(e.target.value)}
                    style={{ maxWidth: 140 }}
                  />
                </div>
              </label>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRestore size={18} aria-hidden />
                {common.reset}
              </button>
            </div>
            {tintInvalid && (
              <p role="alert" style={{ margin: 0 }}>
                {ui.invalidTint}
              </p>
            )}
          </div>

          <div className="stack" style={{ gap: '0.75rem', minWidth: 0 }}>
            <Range
              label={ui.opacityLabel}
              value={opacity}
              min={OPACITY_MIN}
              max={OPACITY_MAX}
              step={OPACITY_STEP}
              unit="×"
              format={(value) => formatMultiplier(value, lang)}
              onChange={setOpacity}
            />
            <label className="check" style={{ alignItems: 'start' }}>
              <input
                type="checkbox"
                checked={darkHighlight}
                onChange={(e) => setDarkHighlight(e.target.checked)}
                style={{ marginTop: 3 }}
              />
              <span>
                <strong>{ui.darkHighlight}</strong>
                <span className="meta" style={{ display: 'block', marginTop: 2 }}>
                  {ui.darkHighlightHint}{' '}
                  <code dir="ltr" style={{ fontSize: '0.85em' }}>
                    {DARK_HIGHLIGHT_CSS}
                  </code>
                </span>
              </span>
            </label>
          </div>
        </div>
      </div>

      <div className="stack" style={{ gap: '0.6rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <strong style={{ fontSize: '1.05rem' }}>{ui.galleryTitle}</strong>
          <span className="meta">{ui.galleryHint}</span>
        </div>

        <div
          style={{
            backgroundColor: stageBg,
            border: `1px solid ${stageBorder}`,
            borderRadius: '14px',
            padding: '1.25rem',
            transition: 'background-color 180ms ease, border-color 180ms ease',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(124px, 1fr))',
              gap: '1.25rem',
            }}
          >
            {system.levels.map((level) => {
              const shadowValue = formatLevelValue(level, options);
              const isSelected = level.token === selectedLevel.token;
              return (
                <button
                  key={level.token}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedToken(level.token)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    minHeight: 108,
                    padding: '0.9rem',
                    borderRadius: '12px',
                    backgroundColor: cardBg,
                    color: cardText,
                    border: isSelected
                      ? '2px solid var(--blue, #3b82f6)'
                      : `1px solid ${isDarkSurface ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.05)'}`,
                    boxShadow: shadowValue,
                    cursor: 'pointer',
                    textAlign: 'start',
                    transition:
                      'box-shadow 180ms ease, border-color 140ms ease, background-color 180ms ease',
                  }}
                >
                  <strong
                    dir="ltr"
                    style={{ fontSize: '1.15rem', lineHeight: 1.2, color: cardText }}
                  >
                    {level.token}
                  </strong>
                  <span style={{ fontSize: '0.8rem', color: cardMuted }}>
                    {formatLayerCount(level.layers.length)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="split" style={{ alignItems: 'start' }}>
        <div className="panel stack" style={{ minWidth: 0 }}>
          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
          >
            <strong>{ui.inspectorTitle}</strong>
            <span className="meta" dir="ltr">
              {selectedVarName}
            </span>
          </div>

          <div
            style={{
              backgroundColor: stageBg,
              border: `1px solid ${stageBorder}`,
              borderRadius: '12px',
              padding: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: 260,
                padding: '1.1rem 1.25rem',
                borderRadius: '12px',
                backgroundColor: cardBg,
                color: cardText,
                boxShadow: selectedValue,
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <span style={{ color: cardMuted, fontSize: '0.85rem' }}>{ui.levelLabel}</span>
              <strong dir="ltr" style={{ fontSize: '1.3rem', color: cardText }}>
                {selectedLevel.token}
              </strong>
            </div>
          </div>

          <code
            className="output"
            dir="ltr"
            style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
          >
            {selectedRule}
          </code>

          <div className="actions">
            <Copy common={common} text={selectedRule}>
              {ui.copyRule}
            </Copy>
          </div>
        </div>

        <div className="panel stack" style={{ minWidth: 0 }}>
          <div
            className="row"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
          >
            <strong>{ui.exportTitle}</strong>
            <div
              role="tablist"
              aria-label={ui.exportTitle}
              className="actions"
              style={{ margin: 0, flexWrap: 'wrap' }}
            >
              {EXPORT_FORMATS.map((fmt) => {
                const active = fmt === exportFormat;
                return (
                  <button
                    key={fmt}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={active ? 'btn primary' : 'btn'}
                    onClick={() => setExportFormat(fmt)}
                  >
                    {formatLabels[fmt]}
                  </button>
                );
              })}
            </div>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              maxHeight: 340,
              overflow: 'auto',
              margin: 0,
              maxWidth: '100%',
            }}
          >
            {exported}
          </pre>

          <div className="actions">
            <Copy common={common} text={exported}>
              {ui.copyScale}
            </Copy>
            <Download
              common={common}
              text={exported}
              name={exportFile.name}
              type={exportFile.type}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
