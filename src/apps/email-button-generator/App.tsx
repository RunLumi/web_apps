import { useId, useMemo, useState, type CSSProperties } from 'react';
import { Copy, Download, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  FONT_STACKS,
  FONT_STACK_IDS,
  INITIAL_CONFIG,
  LIMITS,
  PRESETS,
  errorDescribes,
  evaluateContrast,
  generateEmailButton,
  invalidFields,
  normalizeHexColor,
  type Alignment,
  type ButtonConfig,
  type ContrastLevel,
  type ErrorCode,
  type ExportMode,
  type FontStackId,
  type FontWeight,
  type InputField,
  type PresetId,
  type WidthMode,
} from './button';

const ERROR_KEYS: Record<ErrorCode, string> = {
  emptyLabel: 'errorEmptyLabel',
  invalidUrl: 'errorInvalidUrl',
  invalidColor: 'errorInvalidColor',
  invalidBorderWidth: 'errorInvalidBorderWidth',
  invalidRadius: 'errorInvalidRadius',
  invalidFontSize: 'errorInvalidFontSize',
  invalidPadding: 'errorInvalidPadding',
  invalidWidth: 'errorInvalidWidth',
};

const FONT_LABELS: Record<FontStackId, string> = {
  arial: 'fontArial',
  helvetica: 'fontHelvetica',
  system: 'fontSystem',
  georgia: 'fontGeorgia',
  verdana: 'fontVerdana',
  tahoma: 'fontTahoma',
  courier: 'fontCourier',
};

const CONTRAST_LABELS: Record<ContrastLevel, string> = {
  aaa: 'contrastAAA',
  aa: 'contrastAA',
  aaLarge: 'contrastAALarge',
  fail: 'contrastFail',
};

const PRESET_IDS: readonly PresetId[] = ['primary', 'outline', 'pill'];

export default function App({ ui, common }: AppProps) {
  const [config, setConfig] = useState<ButtonConfig>(INITIAL_CONFIG);
  const [darkPreview, setDarkPreview] = useState(false);

  const result = useMemo(() => generateEmailButton(config), [config]);
  const errorId = useId();
  const invalid = invalidFields(config);
  const invalidProps = (field: InputField) =>
    invalid.includes(field)
      ? {
          'aria-invalid': true,
          'aria-describedby': !result.ok && errorDescribes(result.error, field) ? errorId : undefined,
        }
      : {};

  const bgNormalized = normalizeHexColor(config.bgColor);
  const textNormalized = normalizeHexColor(config.textColor);
  const borderNormalized = normalizeHexColor(config.borderColor);

  const previewContrast = useMemo(() => {
    if (result.ok) return result.metrics.contrast;
    if (bgNormalized && textNormalized) {
      return evaluateContrast(textNormalized, bgNormalized);
    }
    return null;
  }, [result, bgNormalized, textNormalized]);

  function update<K extends keyof ButtonConfig>(key: K, value: ButtonConfig[K]) {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }

  function applyPreset(id: PresetId) {
    setConfig({ ...PRESETS[id] });
  }

  const presetLabels: Record<PresetId, string> = {
    primary: ui.presetPrimary,
    outline: ui.presetOutline,
    pill: ui.presetPill,
  };

  const previewBg = darkPreview ? '#0f172a' : '#f1f5f9';
  const previewCardBg = darkPreview ? '#1e293b' : '#ffffff';
  const previewCardBorder = darkPreview ? '#334155' : '#cbd5e1';

  const safeBg = bgNormalized ?? '#2563eb';
  const safeText = textNormalized ?? '#ffffff';
  const safeBorder = borderNormalized ?? safeBg;
  const lineHeight = Math.round(config.fontSize * 1.2);

  const previewInnerTableStyle: CSSProperties = {
    borderCollapse: 'separate',
    ...(config.widthMode === 'full'
      ? { width: '100%' }
      : config.widthMode === 'fixed'
        ? { width: config.fixedWidth, maxWidth: '100%' }
        : {}),
  };

  const previewTdStyle: CSSProperties = {
    backgroundColor: safeBg,
    borderRadius: config.borderRadius > 0 ? config.borderRadius : undefined,
    border: config.borderWidth > 0 ? `${config.borderWidth}px solid ${safeBorder}` : undefined,
    textAlign: 'center',
  };

  const previewLinkStyle: CSSProperties = {
    display: config.widthMode === 'auto' ? 'inline-block' : 'block',
    width: config.widthMode === 'auto' ? undefined : '100%',
    boxSizing: 'border-box',
    padding: `${config.paddingY}px ${config.paddingX}px`,
    borderRadius: config.borderRadius > 0 ? config.borderRadius : undefined,
    fontFamily: FONT_STACKS[config.fontStack],
    fontSize: config.fontSize,
    fontWeight: config.fontWeight,
    lineHeight: `${lineHeight}px`,
    color: safeText,
    textDecoration: 'none',
    textAlign: 'center',
    cursor: 'default',
  };

  const badgeColors: Record<ContrastLevel, { bg: string; fg: string; border: string }> = {
    aaa: { bg: '#dcfce7', fg: '#166534', border: '#86efac' },
    aa: { bg: '#dbeafe', fg: '#1e40af', border: '#93c5fd' },
    aaLarge: { bg: '#fef9c3', fg: '#854d0e', border: '#fde047' },
    fail: { bg: '#fee2e2', fg: '#991b1b', border: '#fca5a5' },
  };

  return (
    <div className="split">
      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong>{ui.presets}</strong>
            <div className="actions">
              {PRESET_IDS.map((id) => (
                <button key={id} type="button" className="btn" onClick={() => applyPreset(id)}>
                  {presetLabels[id]}
                </button>
              ))}
              <button type="button" className="btn" onClick={() => setConfig({ ...INITIAL_CONFIG })}>
                {common.reset}
              </button>
            </div>
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.contentSection}</strong>
          <label>
            {ui.label}
            <input
              type="text"
              value={config.label}
              {...invalidProps('label')}
              maxLength={LIMITS.maxLabelLength}
              placeholder={ui.labelPlaceholder}
              onChange={(e) => update('label', e.target.value)}
            />
          </label>
          <label>
            {ui.url}
            <input
              type="text"
              dir="ltr"
              value={config.url}
              {...invalidProps('url')}
              maxLength={LIMITS.maxUrlLength}
              placeholder={ui.urlPlaceholder}
              onChange={(e) => update('url', e.target.value)}
            />
          </label>
          {!result.ok && (
            <p id={errorId} role="alert" style={{ color: '#b91c1c', margin: 0 }}>
              {ui[ERROR_KEYS[result.error]]}
            </p>
          )}
        </div>

        <div className="panel stack">
          <strong>{ui.colorsSection}</strong>
          <div className="pair">
            <div className="stack" style={{ gap: 6 }}>
              <span>{ui.bgColor}</span>
              <div className="row" style={{ gap: 8 }}>
                <input
                  type="color"
                  aria-label={ui.bgColor}
                  value={bgNormalized ?? '#2563eb'}
                  onChange={(e) => update('bgColor', e.target.value)}
                />
                <input
                  type="text"
                  dir="ltr"
                  aria-label={`${ui.bgColor} (${ui.hexCode})`}
                  value={config.bgColor}
                  {...invalidProps('bgColor')}
                  onChange={(e) => update('bgColor', e.target.value)}
                  style={{ minWidth: 0, flex: 1 }}
                />
              </div>
            </div>
            <div className="stack" style={{ gap: 6 }}>
              <span>{ui.textColor}</span>
              <div className="row" style={{ gap: 8 }}>
                <input
                  type="color"
                  aria-label={ui.textColor}
                  value={textNormalized ?? '#ffffff'}
                  onChange={(e) => update('textColor', e.target.value)}
                />
                <input
                  type="text"
                  dir="ltr"
                  aria-label={`${ui.textColor} (${ui.hexCode})`}
                  value={config.textColor}
                  {...invalidProps('textColor')}
                  onChange={(e) => update('textColor', e.target.value)}
                  style={{ minWidth: 0, flex: 1 }}
                />
              </div>
            </div>
          </div>

          <div className="pair">
            <div className="stack" style={{ gap: 6 }}>
              <span>{ui.borderColor}</span>
              <div className="row" style={{ gap: 8 }}>
                <input
                  type="color"
                  aria-label={ui.borderColor}
                  value={borderNormalized ?? '#2563eb'}
                  onChange={(e) => update('borderColor', e.target.value)}
                />
                <input
                  type="text"
                  dir="ltr"
                  aria-label={`${ui.borderColor} (${ui.hexCode})`}
                  value={config.borderColor}
                  {...invalidProps('borderColor')}
                  onChange={(e) => update('borderColor', e.target.value)}
                  style={{ minWidth: 0, flex: 1 }}
                />
              </div>
            </div>
            <Range
              label={ui.borderWidth}
              value={config.borderWidth}
              min={LIMITS.borderWidth[0]}
              max={LIMITS.borderWidth[1]}
              unit="px"
              onChange={(v) => update('borderWidth', v)}
            />
          </div>

          <Range
            label={ui.borderRadius}
            value={config.borderRadius}
            min={LIMITS.borderRadius[0]}
            max={LIMITS.borderRadius[1]}
            unit="px"
            onChange={(v) => update('borderRadius', v)}
          />
        </div>

        <div className="panel stack">
          <strong>{ui.typographySection}</strong>
          <div className="pair">
            <label>
              {ui.fontStack}
              <select
                value={config.fontStack}
                onChange={(e) => update('fontStack', e.target.value as FontStackId)}
              >
                {FONT_STACK_IDS.map((id) => (
                  <option key={id} value={id}>
                    {ui[FONT_LABELS[id]]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.fontWeight}
              <select
                value={config.fontWeight}
                onChange={(e) => update('fontWeight', e.target.value as FontWeight)}
              >
                <option value="normal">{ui.weightNormal}</option>
                <option value="bold">{ui.weightBold}</option>
              </select>
            </label>
          </div>
          <Range
            label={ui.fontSize}
            value={config.fontSize}
            min={LIMITS.fontSize[0]}
            max={LIMITS.fontSize[1]}
            unit="px"
            onChange={(v) => update('fontSize', v)}
          />
          <div className="pair">
            <Range
              label={ui.paddingX}
              value={config.paddingX}
              min={LIMITS.paddingX[0]}
              max={LIMITS.paddingX[1]}
              unit="px"
              onChange={(v) => update('paddingX', v)}
            />
            <Range
              label={ui.paddingY}
              value={config.paddingY}
              min={LIMITS.paddingY[0]}
              max={LIMITS.paddingY[1]}
              unit="px"
              onChange={(v) => update('paddingY', v)}
            />
          </div>
        </div>

        <div className="panel stack">
          <strong>{ui.layoutSection}</strong>
          <div className="pair">
            <label>
              {ui.widthMode}
              <select
                value={config.widthMode}
                onChange={(e) => update('widthMode', e.target.value as WidthMode)}
              >
                <option value="auto">{ui.widthAuto}</option>
                <option value="fixed">{ui.widthFixed}</option>
                <option value="full">{ui.widthFull}</option>
              </select>
            </label>
            <label>
              {ui.align}
              <select
                value={config.align}
                onChange={(e) => update('align', e.target.value as Alignment)}
              >
                <option value="left">{ui.alignLeft}</option>
                <option value="center">{ui.alignCenter}</option>
                <option value="right">{ui.alignRight}</option>
              </select>
            </label>
          </div>

          {config.widthMode === 'fixed' && (
            <Range
              label={ui.fixedWidth}
              value={config.fixedWidth}
              min={LIMITS.fixedWidth[0]}
              max={LIMITS.fixedWidth[1]}
              unit="px"
              onChange={(v) => update('fixedWidth', v)}
            />
          )}

          <label>
            {ui.exportMode}
            <select
              value={config.exportMode}
              onChange={(e) => update('exportMode', e.target.value as ExportMode)}
            >
              <option value="bulletproof">{ui.modeBulletproof}</option>
              <option value="table">{ui.modeTable}</option>
              <option value="border">{ui.modeBorder}</option>
            </select>
          </label>

          {config.exportMode === 'bulletproof' && (
            <label className="check">
              <input
                type="checkbox"
                checked={config.includeVml}
                onChange={(e) => update('includeVml', e.target.checked)}
              />
              {ui.includeVml}
            </label>
          )}
        </div>
      </div>

      <div className="stack">
        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong>{ui.preview}</strong>
            <div className="actions">
              <button
                type="button"
                className={darkPreview ? 'btn' : 'btn primary'}
                aria-pressed={!darkPreview}
                onClick={() => setDarkPreview(false)}
              >
                {ui.previewLight}
              </button>
              <button
                type="button"
                className={darkPreview ? 'btn primary' : 'btn'}
                aria-pressed={darkPreview}
                onClick={() => setDarkPreview(true)}
              >
                {ui.previewDark}
              </button>
            </div>
          </div>

          <div
            style={{
              backgroundColor: previewBg,
              padding: 20,
              borderRadius: 10,
              border: `1px solid ${previewCardBorder}`,
              overflowX: 'auto',
            }}
          >
            <div
              style={{
                backgroundColor: previewCardBg,
                padding: 24,
                borderRadius: 8,
                border: `1px solid ${previewCardBorder}`,
              }}
            >
              <table
                role="presentation"
                cellSpacing={0}
                cellPadding={0}
                border={0}
                width="100%"
                style={{ borderCollapse: 'collapse' }}
              >
                <tbody>
                  <tr>
                    <td align={config.align} style={{ padding: 0 }}>
                      <table
                        role="presentation"
                        cellSpacing={0}
                        cellPadding={0}
                        border={0}
                        style={previewInnerTableStyle}
                      >
                        <tbody>
                          <tr>
                            <td align="center" style={previewTdStyle}>
                              <a
                                href="#preview"
                                onClick={(e) => e.preventDefault()}
                                style={previewLinkStyle}
                              >
                                {config.label.trim() || ui.labelPlaceholder}
                              </a>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.previewHint}
          </p>
        </div>

        <div className="pair">
          <div className="stat">
            <span className="meta">{ui.contrastLabel}</span>
            <strong dir="ltr">{previewContrast ? previewContrast.formatted : '—'}</strong>
            {previewContrast && (
              <span
                style={{
                  display: 'inline-block',
                  marginTop: 4,
                  padding: '2px 8px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 600,
                  backgroundColor: badgeColors[previewContrast.level].bg,
                  color: badgeColors[previewContrast.level].fg,
                  border: `1px solid ${badgeColors[previewContrast.level].border}`,
                }}
              >
                {ui[CONTRAST_LABELS[previewContrast.level]]}
              </span>
            )}
          </div>
          <div className="stat">
            <span className="meta">{ui.metricsSize}</span>
            <strong dir="ltr">{result.ok ? `${result.metrics.buttonHeight}px` : '—'}</strong>
            <span className="meta" dir="ltr">
              {ui.metricsArc}: {result.ok ? `${result.metrics.arcSizePercent}%` : '—'}
            </span>
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong>{ui.htmlOutput}</strong>
            <div className="actions">
              <Copy common={common} text={result.ok ? result.html : ''}>
                {ui.copyHtml}
              </Copy>
              <Download
                common={common}
                text={result.ok ? result.html : ''}
                name="email-button.html"
                type="text/html"
              />
            </div>
          </div>

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              overflowX: 'auto',
              maxHeight: 360,
            }}
          >
            {result.ok ? result.html : ''}
          </pre>
        </div>
      </div>
    </div>
  );
}
