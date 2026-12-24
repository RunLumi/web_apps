import { useEffect, useId, useMemo, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  COLOR_PRESETS,
  DEFAULT_FORMAT,
  DEFAULT_HEX,
  DEFAULT_LOCK_BASE,
  DEFAULT_TOKEN_NAME,
  EXPORT_FORMATS,
  formatExport,
  generateShadeScale,
  getExportExtension,
  getExportMimeType,
  hasRepeatedShades,
  parseHex,
  sanitizeTokenName,
  type ExportFormat,
  type LockBaseMode,
  type PresetKey,
  type WcagGrade,
} from './shades';

export default function App({ ui, common }: AppProps) {
  const [hexInput, setHexInput] = useState(DEFAULT_HEX);
  const [validHex, setValidHex] = useState(DEFAULT_HEX);
  const [tokenInput, setTokenInput] = useState(DEFAULT_TOKEN_NAME);
  const [lockBase, setLockBase] = useState<LockBaseMode>(DEFAULT_LOCK_BASE);
  const [format, setFormat] = useState<ExportFormat>(DEFAULT_FORMAT);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);

  const hexErrorId = useId();
  const parsedHex = parseHex(hexInput);
  const isInvalidHex = parsedHex === null;
  const tokenSlug = useMemo(() => sanitizeTokenName(tokenInput), [tokenInput]);

  useEffect(() => {
    if (!copiedHex) return;
    const id = setTimeout(() => setCopiedHex(null), 1800);
    return () => clearTimeout(id);
  }, [copiedHex]);

  const swatches = useMemo(
    () => generateShadeScale(validHex, lockBase),
    [validHex, lockBase],
  );

  const swatchMap = useMemo(() => {
    const map = new Map(swatches.map((s) => [s.stop, s]));
    return map;
  }, [swatches]);

  const exportCode = useMemo(
    () => formatExport(swatches, tokenSlug, format),
    [swatches, tokenSlug, format],
  );

  const exportExt = getExportExtension(format);
  const exportMime = getExportMimeType(format);
  const exportFileName = `${tokenSlug}-shades.${exportExt}`;

  const presetLabels: Record<PresetKey, string> = {
    indigo: ui.presetIndigo,
    teal: ui.presetTeal,
    amber: ui.presetAmber,
    rose: ui.presetRose,
    slate: ui.presetSlate,
  };

  const formatLabels: Record<ExportFormat, string> = {
    'tailwind-v4': ui.formatTailwindV4,
    'tailwind-v3': ui.formatTailwindV3,
    'css-vars': ui.formatCssVars,
    oklch: ui.formatOklch,
    json: ui.formatJson,
  };

  const gradeLabels: Record<WcagGrade, string> = {
    AAA: ui.wcagAAA,
    AA: ui.wcagAA,
    large: ui.wcagLarge,
    fail: ui.wcagFail,
  };

  const gradeStyles = (grade: WcagGrade) => {
    if (grade === 'AAA') return { background: '#dcfce7', color: '#14532d', borderColor: '#86efac' };
    if (grade === 'AA') return { background: '#e0f2fe', color: '#0c4a6e', borderColor: '#7dd3fc' };
    if (grade === 'large') return { background: '#fef3c7', color: '#78350f', borderColor: '#fcd34d' };
    return { background: '#fee2e2', color: '#7f1d1d', borderColor: '#fca5a5' };
  };

  const handleHexTextChange = (raw: string) => {
    setHexInput(raw);
    const parsed = parseHex(raw);
    if (parsed) setValidHex(parsed);
  };

  const handlePickerChange = (raw: string) => {
    const parsed = parseHex(raw);
    if (!parsed) return;
    setHexInput(parsed);
    setValidHex(parsed);
  };

  const handleReset = () => {
    setHexInput(DEFAULT_HEX);
    setValidHex(DEFAULT_HEX);
    setTokenInput(DEFAULT_TOKEN_NAME);
    setLockBase(DEFAULT_LOCK_BASE);
    setFormat(DEFAULT_FORMAT);
    setCopiedHex(null);
    setCopyFailed(false);
  };

  const handleSwatchClick = async (hex: string) => {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
    } catch {
      setCopiedHex(null);
      setCopyFailed(true);
    }
  };

  const s50 = swatchMap.get(50)!;
  const s100 = swatchMap.get(100)!;
  const s200 = swatchMap.get(200)!;
  const s600 = swatchMap.get(600)!;
  const s700 = swatchMap.get(700)!;
  const s900 = swatchMap.get(900)!;

  return (
    <div className="stack">
      <div className="split">
        <div className="panel stack">
          <strong className="meta">{ui.controlsHeading}</strong>

          <div className="pair">
            <label>
              {ui.baseColor}
              <input
                type="color"
                value={validHex}
                onChange={(e) => handlePickerChange(e.target.value)}
                aria-label={ui.baseColor}
              />
            </label>
            <label>
              {ui.hexInput}
              <input
                type="text"
                dir="ltr"
                value={hexInput}
                placeholder={ui.hexPlaceholder}
                aria-invalid={isInvalidHex}
                aria-describedby={isInvalidHex ? hexErrorId : undefined}
                onChange={(e) => handleHexTextChange(e.target.value)}
                maxLength={16}
                spellCheck={false}
              />
            </label>
          </div>

          {isInvalidHex && (
            <p id={hexErrorId} role="alert" style={{ margin: 0 }}>
              {ui.invalidHex}
            </p>
          )}

          <label>
            {ui.tokenName}
            <input
              type="text"
              dir="ltr"
              value={tokenInput}
              placeholder={ui.tokenPlaceholder}
              onChange={(e) => setTokenInput(e.target.value)}
              maxLength={60}
              spellCheck={false}
            />
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.tokenPreview}: <code dir="ltr">--color-{tokenSlug}-*</code>
          </p>

          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta">{ui.presets}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {COLOR_PRESETS.map((preset) => {
                const active = validHex === preset.hex;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => {
                      setHexInput(preset.hex);
                      setValidHex(preset.hex);
                      setTokenInput(preset.tokenName);
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: 12,
                        height: 12,
                        borderRadius: '999px',
                        backgroundColor: preset.hex,
                        border: '1px solid rgba(0, 0, 0, 0.18)',
                        flexShrink: 0,
                      }}
                    />
                    {presetLabels[preset.key]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta">{ui.lockBaseLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={lockBase === 'nearest' ? 'btn primary' : 'btn'}
                aria-pressed={lockBase === 'nearest'}
                onClick={() => setLockBase('nearest')}
              >
                {ui.lockNearest}
              </button>
              <button
                type="button"
                className={lockBase === '500' ? 'btn primary' : 'btn'}
                aria-pressed={lockBase === '500'}
                onClick={() => setLockBase('500')}
              >
                {ui.lock500}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                {common.reset}
              </button>
            </div>
            {hasRepeatedShades(swatches) && (
              <p role="status" style={{ margin: 0 }}>
                {ui.repeatedShades}
              </p>
            )}
          </div>
        </div>

        <div className="panel stack">
          <strong className="meta">{ui.previewHeading}</strong>
          <div
            style={{
              backgroundColor: s50.hex,
              border: `1px solid ${s200.hex}`,
              borderRadius: '12px',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                flexWrap: 'wrap',
              }}
            >
              <strong style={{ color: s900.hex, fontSize: '1rem' }}>{ui.previewAlertTitle}</strong>
              <span
                style={{
                  backgroundColor: s100.hex,
                  color: s700.hex,
                  border: `1px solid ${s200.hex}`,
                  borderRadius: '999px',
                  padding: '0.15rem 0.65rem',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                }}
              >
                {ui.previewBadge}
              </span>
            </div>
            <p style={{ margin: 0, color: s900.hex, opacity: 0.9, lineHeight: 1.5 }}>
              {ui.previewAlertBody}
            </p>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                style={{
                  backgroundColor: s600.hex,
                  color: s600.bestInk,
                  border: `1px solid ${s700.hex}`,
                  borderRadius: '8px',
                  padding: '0.5rem 0.95rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {ui.previewButton}
              </button>
              <span
                dir="ltr"
                style={{
                  color: s700.hex,
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                50 · 200 · 600 · 700 · 900
              </span>
            </div>
          </div>
        </div>
      </div>

      <section className="panel stack" aria-label={ui.paletteHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong>{ui.paletteHeading}</strong>
          <span className="meta" aria-live="polite">
            {copiedHex ? (
              <>
                {ui.copiedNotice} <code dir="ltr">{copiedHex}</code>
              </>
            ) : (
              ui.paletteHint
            )}
          </span>
        </div>

        {copyFailed && (
          <p role="alert" style={{ margin: 0 }}>
            {ui.copyFailed}
          </p>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))',
            gap: '0.5rem',
          }}
        >
          {swatches.map((swatch) => (
            <button
              key={swatch.stop}
              type="button"
              onClick={() => handleSwatchClick(swatch.hex)}
              title={swatch.hex}
              style={{
                backgroundColor: swatch.hex,
                color: swatch.bestInk,
                border: swatch.isBase
                  ? `2px solid ${swatch.bestInk}`
                  : '1px solid rgba(15, 23, 42, 0.14)',
                borderRadius: '10px',
                padding: '0.7rem 0.5rem',
                minHeight: '86px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                textAlign: 'start',
                cursor: 'pointer',
                minWidth: 0,
                width: '100%',
              }}
            >
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  gap: '0.25rem',
                  flexWrap: 'wrap',
                }}
              >
                <strong dir="ltr" style={{ fontSize: '0.88rem' }}>
                  {swatch.stop}
                </strong>
                {swatch.isBase && (
                  <span
                    style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.08rem 0.35rem',
                      borderRadius: '999px',
                      border: `1px solid ${swatch.bestInk}`,
                      lineHeight: 1.25,
                    }}
                  >
                    {ui.baseBadge}
                  </span>
                )}
              </span>
              <span dir="ltr" style={{ fontSize: '0.76rem', fontFamily: 'monospace' }}>
                {swatch.hex}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel stack" aria-label={ui.exportHeading}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong>{ui.exportHeading}</strong>
          <div
            className="actions"
            role="group"
            aria-label={ui.exportHeading}
            style={{ flexWrap: 'wrap' }}
          >
            {EXPORT_FORMATS.map((fmt) => {
              const active = format === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  aria-pressed={active}
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => setFormat(fmt)}
                >
                  {formatLabels[fmt]}
                </button>
              );
            })}
          </div>
        </div>

        <pre className="output" dir="ltr" style={{ margin: 0, overflowX: 'auto' }}>
          {exportCode}
        </pre>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <Copy common={common} text={exportCode} />
          <Download common={common} text={exportCode} name={exportFileName} type={exportMime} />
        </div>
      </section>

      <section className="panel stack" aria-label={ui.contrastHeading}>
        <strong>{ui.contrastHeading}</strong>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colStop}</th>
                <th>{ui.colHex}</th>
                <th>{ui.colOklch}</th>
                <th>{ui.colHsl}</th>
                <th>{ui.colVsWhite}</th>
                <th>{ui.colVsBlack}</th>
              </tr>
            </thead>
            <tbody>
              {swatches.map((swatch) => {
                const whitePill = gradeStyles(swatch.wcagWhite);
                const blackPill = gradeStyles(swatch.wcagBlack);
                return (
                  <tr key={swatch.stop}>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: 16,
                            height: 16,
                            borderRadius: '4px',
                            backgroundColor: swatch.hex,
                            border: '1px solid rgba(15, 23, 42, 0.16)',
                            flexShrink: 0,
                          }}
                        />
                        <strong dir="ltr">{swatch.stop}</strong>
                        {swatch.isBase && (
                          <span className="meta" style={{ fontSize: '0.74rem' }}>
                            ({ui.baseBadge})
                          </span>
                        )}
                      </span>
                    </td>
                    <td>
                      <code dir="ltr">{swatch.hex}</code>
                    </td>
                    <td>
                      <code dir="ltr">{swatch.oklchText}</code>
                    </td>
                    <td>
                      <code dir="ltr">{swatch.hslText}</code>
                    </td>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span dir="ltr">{swatch.contrastWhite.toFixed(2)}:1</span>
                        <span
                          style={{
                            ...whitePill,
                            border: `1px solid ${whitePill.borderColor}`,
                            borderRadius: '999px',
                            padding: '0.08rem 0.45rem',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                          }}
                        >
                          {gradeLabels[swatch.wcagWhite]}
                        </span>
                      </span>
                    </td>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span dir="ltr">{swatch.contrastBlack.toFixed(2)}:1</span>
                        <span
                          style={{
                            ...blackPill,
                            border: `1px solid ${blackPill.borderColor}`,
                            borderRadius: '999px',
                            padding: '0.08rem 0.45rem',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                          }}
                        >
                          {gradeLabels[swatch.wcagBlack]}
                        </span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
