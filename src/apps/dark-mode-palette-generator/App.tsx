import { useMemo, useState, type ChangeEvent } from 'react';
import { IconRotate, IconSun, IconMoon, IconAlertTriangle, IconCheck } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BRAND_PRESETS,
  CHROMA_MAX,
  CHROMA_MIN,
  DEFAULT_BRAND_COLORS,
  DEFAULT_OPTIONS,
  ELEVATION_MAX,
  ELEVATION_MIN,
  STRATEGIES,
  TARGETS,
  buildExportOutput,
  formatOklchCss,
  generateDarkPalette,
  normalizeHex,
  type BrandColors,
  type ColorField,
  type ContrastTargetId,
  type DarkStrategyId,
  type ExportTabId,
  type PresetId,
} from './palette';

const COLOR_FIELDS: readonly ColorField[] = [
  'primary',
  'secondary',
  'accent',
  'background',
  'surface',
  'text',
];

const EXPORT_TABS: readonly ExportTabId[] = ['css', 'tailwind', 'json'];

function strategyLabel(id: DarkStrategyId, ui: Record<string, string>): string {
  switch (id) {
    case 'oled':
      return ui.strategyOled;
    case 'charcoal':
      return ui.strategyCharcoal;
    case 'brand-slate':
      return ui.strategyBrandSlate;
    case 'sepia':
      return ui.strategySepia;
  }
}

function presetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'editorial-indigo':
      return ui.presetEditorialIndigo;
    case 'forest-emerald':
      return ui.presetForestEmerald;
    case 'terracotta-craft':
      return ui.presetTerracottaCraft;
    case 'ocean-teal':
      return ui.presetOceanTeal;
  }
}

function fieldLabel(field: ColorField, ui: Record<string, string>): string {
  switch (field) {
    case 'primary':
      return ui.fieldPrimary;
    case 'secondary':
      return ui.fieldSecondary;
    case 'accent':
      return ui.fieldAccent;
    case 'background':
      return ui.fieldBackground;
    case 'surface':
      return ui.fieldSurface;
    case 'text':
      return ui.fieldText;
  }
}

function exportTabLabel(tab: ExportTabId, ui: Record<string, string>): string {
  switch (tab) {
    case 'css':
      return ui.exportTabCss;
    case 'tailwind':
      return ui.exportTabTailwind;
    case 'json':
      return ui.exportTabJson;
  }
}

function exportFileName(tab: ExportTabId): string {
  switch (tab) {
    case 'css':
      return 'dark-theme-tokens.css';
    case 'tailwind':
      return 'tailwind-dark-theme.js';
    case 'json':
      return 'design-tokens-dark.json';
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [colors, setColors] = useState<BrandColors>(DEFAULT_BRAND_COLORS);
  const [hexDrafts, setHexDrafts] = useState<BrandColors>(DEFAULT_BRAND_COLORS);
  const [strategy, setStrategy] = useState<DarkStrategyId>(DEFAULT_OPTIONS.strategy);
  const [target, setTarget] = useState<ContrastTargetId>(DEFAULT_OPTIONS.target);
  const [chromaRetention, setChromaRetention] = useState<number>(DEFAULT_OPTIONS.chromaRetention);
  const [elevationScale, setElevationScale] = useState<number>(DEFAULT_OPTIONS.elevationScale);
  const [exportTab, setExportTab] = useState<ExportTabId>('css');

  const paletteResult = useMemo(
    () =>
      generateDarkPalette(colors, {
        strategy,
        target,
        chromaRetention,
        elevationScale,
      }),
    [colors, strategy, target, chromaRetention, elevationScale],
  );

  const invalidFields = useMemo(() => {
    const map: Partial<Record<ColorField, boolean>> = {};
    for (const field of COLOR_FIELDS) {
      map[field] = !normalizeHex(hexDrafts[field]).ok;
    }
    return map;
  }, [hexDrafts]);

  const handleHexChange = (field: ColorField, value: string): void => {
    setHexDrafts((prev) => ({ ...prev, [field]: value }));
    const parsed = normalizeHex(value);
    if (parsed.ok) {
      setColors((prev) => ({ ...prev, [field]: parsed.value }));
    }
  };

  const handlePickerChange = (field: ColorField, e: ChangeEvent<HTMLInputElement>): void => {
    const next = e.target.value.toLowerCase();
    setColors((prev) => ({ ...prev, [field]: next }));
    setHexDrafts((prev) => ({ ...prev, [field]: next }));
  };

  const applyPreset = (presetColors: BrandColors): void => {
    setColors(presetColors);
    setHexDrafts(presetColors);
  };

  const handleReset = (): void => {
    setColors(DEFAULT_BRAND_COLORS);
    setHexDrafts(DEFAULT_BRAND_COLORS);
    setStrategy(DEFAULT_OPTIONS.strategy);
    setTarget(DEFAULT_OPTIONS.target);
    setChromaRetention(DEFAULT_OPTIONS.chromaRetention);
    setElevationScale(DEFAULT_OPTIONS.elevationScale);
    setExportTab('css');
  };

  const exportCode = useMemo(() => {
    if (!paletteResult.ok) return '';
    return buildExportOutput(exportTab, paletteResult.value);
  }, [exportTab, paletteResult]);

  const passedCount = paletteResult.ok
    ? paletteResult.value.checks.filter((c) => c.pass).length
    : 0;
  const totalChecks = paletteResult.ok ? paletteResult.value.checks.length : 0;

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}>
          <strong>{ui.presetsHeading}</strong>
          <button type="button" className="btn" onClick={handleReset}>
            <IconRotate size={16} aria-hidden />
            {ui.resetBtn}
          </button>
        </div>
        <div className="chips">
          {BRAND_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="btn"
              onClick={() => applyPreset(preset.colors)}
            >
              <span
                aria-hidden
                style={{
                  display: 'inline-block',
                  width: '0.85rem',
                  height: '0.85rem',
                  borderRadius: '999px',
                  background: preset.colors.primary,
                  marginInlineEnd: '0.4rem',
                  verticalAlign: 'middle',
                }}
              />
              {presetLabel(preset.id, ui)}
            </button>
          ))}
        </div>

        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem' }}>
          {COLOR_FIELDS.map((field) => {
            const invalid = Boolean(invalidFields[field]);
            return (
              <div key={field} className="stack" style={{ gap: '0.3rem' }}>
                <label htmlFor={`color-hex-${field}`}>{fieldLabel(field, ui)}</label>
                <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
                  <input
                    type="color"
                    aria-label={fieldLabel(field, ui)}
                    value={colors[field]}
                    onChange={(e) => handlePickerChange(field, e)}
                    style={{ width: '2.5rem', height: '2.25rem', padding: '0.1rem', cursor: 'pointer' }}
                  />
                  <input
                    id={`color-hex-${field}`}
                    type="text"
                    dir="ltr"
                    spellCheck={false}
                    value={hexDrafts[field]}
                    onChange={(e) => handleHexChange(field, e.target.value)}
                    aria-invalid={invalid}
                    style={{ flex: 1, minWidth: 0, fontFamily: 'var(--mono)' }}
                  />
                </div>
                {invalid && (
                  <span className="meta" role="alert">
                    {ui.invalidHexMsg}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="stack" style={{ gap: '0.5rem' }}>
          <strong>{ui.strategyHeading}</strong>
          <div className="chips">
            {STRATEGIES.map((id) => (
              <button
                key={id}
                type="button"
                className={strategy === id ? 'btn primary' : 'btn'}
                aria-pressed={strategy === id}
                onClick={() => setStrategy(id)}
              >
                {strategyLabel(id, ui)}
              </button>
            ))}
          </div>
        </div>

        <div className="pair" style={{ alignItems: 'end' }}>
          <div className="stack" style={{ gap: '0.35rem' }}>
            <strong>{ui.targetHeading}</strong>
            <div className="chips">
              {TARGETS.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={target === t ? 'btn primary' : 'btn'}
                  aria-pressed={target === t}
                  onClick={() => setTarget(t)}
                >
                  {t === 'aa' ? ui.targetAa : ui.targetAaa}
                </button>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="chroma-retention">
              {ui.chromaLabel}:{' '}
              <strong dir="ltr">
                {formatNumber(lang, chromaRetention, { style: 'percent', maximumFractionDigits: 0 })}
              </strong>
            </label>
            <input
              id="chroma-retention"
              type="range"
              min={CHROMA_MIN}
              max={CHROMA_MAX}
              step={0.02}
              value={chromaRetention}
              onChange={(e) => setChromaRetention(Number(e.target.value))}
            />
          </div>

          <div className="stack" style={{ gap: '0.25rem' }}>
            <label htmlFor="elevation-scale">
              {ui.elevationLabel}:{' '}
              <strong dir="ltr">
                {formatNumber(lang, elevationScale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×
              </strong>
            </label>
            <input
              id="elevation-scale"
              type="range"
              min={ELEVATION_MIN}
              max={ELEVATION_MAX}
              step={0.05}
              value={elevationScale}
              onChange={(e) => setElevationScale(Number(e.target.value))}
            />
          </div>
        </div>
      </div>

      {!paletteResult.ok ? (
        <div className="panel" role="alert">
          <p>{ui.invalidHexMsg}</p>
        </div>
      ) : (
        <>
          <div className="pair">
            <div className="stat">
              <span>{ui.statPairsPassing}</span>
              <strong dir="ltr">
                {passedCount} / {totalChecks}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statLowestRatio}</span>
              <strong dir="ltr">
                {formatNumber(lang, paletteResult.value.minRatio, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
                :1
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statPrimaryShift}</span>
              <strong dir="ltr">{paletteResult.value.dark.primary}</strong>
            </div>
            <div className="stat">
              <span>{ui.statSurfaceBase}</span>
              <strong dir="ltr">{paletteResult.value.dark.surface0}</strong>
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.previewHeading}</h2>
            <div
              className="grid"
              style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}
            >
              <div
                style={{
                  background: paletteResult.value.light.background,
                  color: paletteResult.value.light.textPrimary,
                  border: `1px solid ${paletteResult.value.light.borderSubtle}`,
                  borderRadius: 'var(--radius)',
                  padding: '1rem',
                  display: 'grid',
                  gap: '0.75rem',
                }}
              >
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}>
                    <IconSun size={16} aria-hidden />
                    {ui.previewLightLabel}
                  </span>
                  <span
                    style={{
                      background: paletteResult.value.light.primarySoft,
                      color: paletteResult.value.light.primarySoftFg,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                    }}
                  >
                    {ui.previewBadge}
                  </span>
                </div>
                <div
                  style={{
                    background: paletteResult.value.light.surface,
                    border: `1px solid ${paletteResult.value.light.borderSubtle}`,
                    borderRadius: 'var(--radius)',
                    padding: '0.85rem',
                    display: 'grid',
                    gap: '0.5rem',
                  }}
                >
                  <strong style={{ color: paletteResult.value.light.textPrimary }}>{ui.previewCardTitle}</strong>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: paletteResult.value.light.textSecondary }}>
                    {ui.previewCardBody}
                  </p>
                  <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        background: paletteResult.value.light.primary,
                        color: paletteResult.value.light.primaryOn,
                        padding: '0.4rem 0.75rem',
                        borderRadius: '0.4rem',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                      }}
                    >
                      {ui.previewPrimaryBtn}
                    </span>
                    <span
                      style={{
                        background: paletteResult.value.light.secondary,
                        color: paletteResult.value.light.secondaryOn,
                        padding: '0.4rem 0.75rem',
                        borderRadius: '0.4rem',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                      }}
                    >
                      {ui.previewSecondaryBtn}
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    background: paletteResult.value.light.successBg,
                    border: `1px solid ${paletteResult.value.light.successBorder}`,
                    color: paletteResult.value.light.successText,
                    borderRadius: '0.4rem',
                    padding: '0.45rem 0.65rem',
                    fontSize: '0.82rem',
                  }}
                >
                  {ui.previewAlertOk}
                </div>
              </div>

              <div
                style={{
                  background: paletteResult.value.dark.surface0,
                  color: paletteResult.value.dark.textPrimary,
                  border: `1px solid ${paletteResult.value.dark.borderSubtle}`,
                  borderRadius: 'var(--radius)',
                  padding: '1rem',
                  display: 'grid',
                  gap: '0.75rem',
                }}
              >
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}>
                    <IconMoon size={16} aria-hidden />
                    {ui.previewDarkLabel}
                  </span>
                  <span
                    style={{
                      background: paletteResult.value.dark.primarySoft,
                      color: paletteResult.value.dark.primarySoftFg,
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                    }}
                  >
                    {ui.previewBadge}
                  </span>
                </div>
                <div
                  style={{
                    background: paletteResult.value.dark.surface1,
                    border: `1px solid ${paletteResult.value.dark.borderSubtle}`,
                    borderRadius: 'var(--radius)',
                    padding: '0.85rem',
                    display: 'grid',
                    gap: '0.5rem',
                  }}
                >
                  <strong style={{ color: paletteResult.value.dark.textPrimary }}>{ui.previewCardTitle}</strong>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: paletteResult.value.dark.textSecondary }}>
                    {ui.previewCardBody}
                  </p>
                  <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        background: paletteResult.value.dark.primary,
                        color: paletteResult.value.dark.primaryOn,
                        padding: '0.4rem 0.75rem',
                        borderRadius: '0.4rem',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                      }}
                    >
                      {ui.previewPrimaryBtn}
                    </span>
                    <span
                      style={{
                        background: paletteResult.value.dark.secondary,
                        color: paletteResult.value.dark.secondaryOn,
                        padding: '0.4rem 0.75rem',
                        borderRadius: '0.4rem',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                      }}
                    >
                      {ui.previewSecondaryBtn}
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    background: paletteResult.value.dark.successBg,
                    border: `1px solid ${paletteResult.value.dark.successBorder}`,
                    color: paletteResult.value.dark.successText,
                    borderRadius: '0.4rem',
                    padding: '0.45rem 0.65rem',
                    fontSize: '0.82rem',
                  }}
                >
                  {ui.previewAlertOk}
                </div>
              </div>
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.ladderHeading}</h2>
            <div
              className="grid"
              style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.6rem' }}
            >
              {paletteResult.value.surfaces.map((step) => (
                <div
                  key={step.token}
                  style={{
                    background: step.hex,
                    color: paletteResult.value.dark.textPrimary,
                    border: `1px solid ${paletteResult.value.dark.borderStrong}`,
                    borderRadius: 'var(--radius)',
                    padding: '0.75rem',
                    display: 'grid',
                    gap: '0.2rem',
                  }}
                >
                  <strong style={{ fontSize: '0.85rem' }}>{step.token}</strong>
                  <code dir="ltr" style={{ fontSize: '0.8rem' }}>{step.hex}</code>
                  <span style={{ fontSize: '0.72rem', color: paletteResult.value.dark.textMuted }} dir="ltr">
                    {formatOklchCss(step.oklch)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="panel stack">
            <h2>{ui.contrastHeading}</h2>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>{ui.colPair}</th>
                    <th>{ui.colForeground}</th>
                    <th>{ui.colBackground}</th>
                    <th>{ui.colRatio}</th>
                    <th>{ui.colStatus}</th>
                  </tr>
                </thead>
                <tbody>
                  {paletteResult.value.checks.map((chk) => (
                    <tr key={chk.id}>
                      <td>{ui[`check_${chk.id}`] ?? chk.id}</td>
                      <td>
                        <span
                          aria-hidden
                          style={{
                            display: 'inline-block',
                            width: '0.85rem',
                            height: '0.85rem',
                            borderRadius: '3px',
                            background: chk.fg,
                            border: '1px solid var(--border)',
                            marginInlineEnd: '0.35rem',
                            verticalAlign: 'middle',
                          }}
                        />
                        <code dir="ltr">{chk.fg}</code>
                      </td>
                      <td>
                        <span
                          aria-hidden
                          style={{
                            display: 'inline-block',
                            width: '0.85rem',
                            height: '0.85rem',
                            borderRadius: '3px',
                            background: chk.bg,
                            border: '1px solid var(--border)',
                            marginInlineEnd: '0.35rem',
                            verticalAlign: 'middle',
                          }}
                        />
                        <code dir="ltr">{chk.bg}</code>
                      </td>
                      <td dir="ltr">
                        {formatNumber(lang, chk.ratio, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                        :1
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            fontWeight: 600,
                          }}
                        >
                          {chk.pass ? (
                            <IconCheck size={14} aria-hidden />
                          ) : (
                            <IconAlertTriangle size={14} aria-hidden />
                          )}
                          {chk.grade}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.exportHeading}</h2>
              <div className="chips">
                {EXPORT_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    className={exportTab === tab ? 'btn primary' : 'btn'}
                    aria-pressed={exportTab === tab}
                    onClick={() => setExportTab(tab)}
                  >
                    {exportTabLabel(tab, ui)}
                  </button>
                ))}
              </div>
            </div>
            <pre dir="ltr" style={{ maxHeight: '20rem', overflow: 'auto' }}>
              <code>{exportCode}</code>
            </pre>
            <div className="actions">
              <Copy common={common} text={exportCode} />
              <Download common={common} text={exportCode} name={exportFileName(exportTab)} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
