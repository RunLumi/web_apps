import { useMemo, useState } from 'react';
import { IconAlertTriangle, IconRestore } from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  COLOR_PRESETS,
  DEFAULT_HEX,
  MAX_INPUT_LENGTH,
  evaluateContrast,
  formatColor,
  generateTintsAndShades,
  parseColor,
  rgbaToHex,
  type ColorErrorCode,
  type ColorPreset,
  type ContrastResult,
  type InputFormat,
  type ParsedColor,
  type RgbaColor,
  type WcagLevel,
} from './color';

const WHITE_BG: RgbaColor = { r: 255, g: 255, b: 255, a: 1 };
const BLACK_BG: RgbaColor = { r: 0, g: 0, b: 0, a: 1 };

const CHECKERBOARD_BG =
  'repeating-conic-gradient(#d1d5db 0% 25%, #f8fafc 0% 50%) 0 0 / 16px 16px';

function getErrorText(ui: Record<string, string>, code: ColorErrorCode): string {
  switch (code) {
    case 'empty':
      return ui.errEmpty;
    case 'tooLong':
      return ui.errTooLong;
    case 'invalidFormat':
      return ui.errInvalidFormat;
    case 'rgbOutOfRange':
      return ui.errRgbOutOfRange;
    case 'hslOutOfRange':
      return ui.errHslOutOfRange;
    case 'hsvOutOfRange':
      return ui.errHsvOutOfRange;
    case 'oklchOutOfRange':
      return ui.errOklchOutOfRange;
    case 'alphaOutOfRange':
      return ui.errAlphaOutOfRange;
  }
}

function getInputFormatLabel(ui: Record<string, string>, format: InputFormat): string {
  switch (format) {
    case 'hex':
      return ui.formatTagHex;
    case 'rgb':
      return ui.formatTagRgb;
    case 'hsl':
      return ui.formatTagHsl;
    case 'hsv':
      return ui.formatTagHsv;
    case 'oklch':
      return ui.formatTagOklch;
    case 'named':
      return ui.formatTagNamed;
  }
}

function getPresetLabel(ui: Record<string, string>, id: ColorPreset['id']): string {
  switch (id) {
    case 'indigo':
      return ui.presetIndigo;
    case 'emerald':
      return ui.presetEmerald;
    case 'amber':
      return ui.presetAmber;
    case 'rose':
      return ui.presetRose;
    case 'slate':
      return ui.presetSlate;
  }
}

function getWcagLevelLabel(ui: Record<string, string>, level: WcagLevel): string {
  switch (level) {
    case 'AAA':
      return ui.wcagLevelAaa;
    case 'AA':
      return ui.wcagLevelAa;
    case 'AA_LARGE':
      return ui.wcagLevelAaLarge;
    case 'FAIL':
      return ui.wcagLevelFail;
  }
}

function getBadgeColors(level: WcagLevel): { bg: string; fg: string; border: string } {
  switch (level) {
    case 'AAA':
      return { bg: '#dcfce7', fg: '#166534', border: '#86efac' };
    case 'AA':
      return { bg: '#dbeafe', fg: '#1e40af', border: '#93c5fd' };
    case 'AA_LARGE':
      return { bg: '#fef3c7', fg: '#92400e', border: '#fcd34d' };
    case 'FAIL':
      return { bg: '#fee2e2', fg: '#991b1b', border: '#fca5a5' };
  }
}

function ContrastCard({
  label,
  bgHex,
  fgCss,
  contrast,
  ui,
}: {
  label: string;
  bgHex: string;
  fgCss: string;
  contrast: ContrastResult;
  ui: Record<string, string>;
}) {
  const badgeStyle = getBadgeColors(contrast.level);
  const ratioText = `${contrast.ratio.toFixed(2)}${ui.ratioSuffix}`;
  return (
    <div className="stat" style={{ minWidth: 0, gap: '0.5rem' }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
        <span className="meta">{label}</span>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.15rem 0.5rem',
            borderRadius: '999px',
            fontSize: '0.75rem',
            fontWeight: 700,
            background: badgeStyle.bg,
            color: badgeStyle.fg,
            border: `1px solid ${badgeStyle.border}`,
          }}
        >
          {getWcagLevelLabel(ui, contrast.level)}
        </span>
      </div>

      <div
        className="row"
        style={{ gap: '0.65rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
      >
        <div
          aria-hidden="true"
          style={{
            width: '3rem',
            height: '2.25rem',
            borderRadius: '0.4rem',
            border: '1px solid var(--line, #cbd5e1)',
            background: bgHex,
            color: fgCss,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: '1.05rem',
            flexShrink: 0,
          }}
        >
          {ui.sampleText}
        </div>
        <strong dir="ltr" style={{ fontSize: '1.2rem' }}>
          {ratioText}
        </strong>
      </div>

      <div className="stack" style={{ gap: '0.2rem', fontSize: '0.8rem' }}>
        <span className="meta">
          {ui.wcagNormalLabel}: <strong>{contrast.aaNormal ? ui.wcagPass : ui.wcagFailShort}</strong>
        </span>
        <span className="meta">
          {ui.wcagLargeLabel}: <strong>{contrast.aaLarge ? ui.wcagPass : ui.wcagFailShort}</strong>
        </span>
      </div>
    </div>
  );
}

const INITIAL_PARSED: ParsedColor = (() => {
  const initial = parseColor(DEFAULT_HEX);
  if (!initial.ok) {
    return {
      rgba: { r: 79, g: 70, b: 229, a: 1 },
      inputFormat: 'hex',
      outOfGamut: false,
    };
  }
  return initial.value;
})();

export default function App({ ui, common }: AppProps) {
  const [input, setInput] = useState(DEFAULT_HEX);
  const [lastValid, setLastValid] = useState<ParsedColor>(INITIAL_PARSED);

  const parsedResult = useMemo(() => parseColor(input), [input]);

  const activeColor = parsedResult.ok ? parsedResult.value : lastValid;
  const formatted = useMemo(() => formatColor(activeColor.rgba), [activeColor.rgba]);
  const contrastWhite = useMemo(
    () => evaluateContrast(activeColor.rgba, WHITE_BG),
    [activeColor.rgba],
  );
  const contrastBlack = useMemo(
    () => evaluateContrast(activeColor.rgba, BLACK_BG),
    [activeColor.rgba],
  );
  const { tints, shades } = useMemo(
    () => generateTintsAndShades(activeColor.rgba),
    [activeColor.rgba],
  );

  const alphaPercent = Math.round(activeColor.rgba.a * 100);
  const hasAlpha = activeColor.rgba.a < 0.9995;

  function applyInput(next: string) {
    setInput(next);
    const res = parseColor(next);
    if (!res.ok) return;
    setLastValid(res.value);
  }

  function handlePickerChange(nextHex6: string) {
    const res = parseColor(nextHex6);
    if (!res.ok) return;
    const merged: RgbaColor = {
      ...res.value.rgba,
      a: activeColor.rgba.a,
    };
    const nextValue = rgbaToHex(merged, true);
    setInput(nextValue);
    setLastValid({
      rgba: merged,
      inputFormat: 'hex',
      outOfGamut: false,
    });
  }

  function handleAlphaChange(nextPercent: number) {
    const merged: RgbaColor = {
      ...activeColor.rgba,
      a: nextPercent / 100,
    };
    const nextValue = rgbaToHex(merged, true);
    setInput(nextValue);
    setLastValid({
      rgba: merged,
      inputFormat: 'hex',
      outOfGamut: false,
    });
  }

  function handleReset() {
    setInput(DEFAULT_HEX);
    setLastValid(INITIAL_PARSED);
  }

  const formatRows = [
    { key: 'hex', label: ui.formatHexLabel, value: formatted.hex },
    { key: 'rgb', label: ui.formatRgbLabel, value: formatted.rgb },
    { key: 'rgbModern', label: ui.formatRgbModernLabel, value: formatted.rgbModern },
    { key: 'hsl', label: ui.formatHslLabel, value: formatted.hsl },
    { key: 'hsv', label: ui.formatHsvLabel, value: formatted.hsv },
    { key: 'oklch', label: ui.formatOklchLabel, value: formatted.oklch },
    { key: 'cmyk', label: ui.formatCmykLabel, value: formatted.cmyk, note: ui.cmykDisclaimer },
  ];

  const sourceOklchText = activeColor.sourceOklch
    ? `oklch(${activeColor.sourceOklch.l.toFixed(3)} ${activeColor.sourceOklch.c.toFixed(3)} ${activeColor.sourceOklch.h.toFixed(1)}${activeColor.sourceOklch.a < 0.9995 ? ` / ${Number(activeColor.sourceOklch.a.toFixed(3))}` : ''})`
    : null;

  return (
    <div className="stack" style={{ gap: '1.25rem' }}>
      <div className="split">
        <div className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: '0.75rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 12rem', minWidth: 0 }}>
              {ui.inputLabel}
              <input
                type="text"
                dir="ltr"
                maxLength={MAX_INPUT_LENGTH + 20}
                value={input}
                placeholder={ui.inputPlaceholder}
                onChange={(e) => applyInput(e.target.value)}
                aria-invalid={!parsedResult.ok}
              />
            </label>

            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem',
                flex: '0 0 auto',
              }}
            >
              <span>{ui.pickerLabel}</span>
              <input
                type="color"
                aria-label={ui.pickerLabel}
                value={formatted.hex6}
                onChange={(e) => handlePickerChange(e.target.value)}
                style={{
                  width: '3.5rem',
                  height: '2.55rem',
                  padding: '0.15rem',
                  borderRadius: '0.45rem',
                  cursor: 'pointer',
                  background: 'transparent',
                }}
              />
            </label>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.inputHint}
          </p>

          {!parsedResult.ok && (
            <div role="alert" className="stack" style={{ gap: '0.2rem', color: '#b91c1c' }}>
              <strong>{getErrorText(ui, parsedResult.error)}</strong>
              <span className="meta" style={{ color: 'inherit', opacity: 0.9 }}>
                {ui.lastValidHint}
              </span>
            </div>
          )}

          <Range
            label={ui.alphaLabel}
            value={alphaPercent}
            min={0}
            max={100}
            step={1}
            unit={ui.unitPercent}
            onChange={handleAlphaChange}
          />

          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className="meta">
              {ui.detectedLabel}:{' '}
              <strong>
                {getInputFormatLabel(ui, activeColor.inputFormat)}
                {activeColor.matchedName ? (
                  <>
                    {' '}
                    (<span dir="ltr">{activeColor.matchedName}</span>)
                  </>
                ) : null}
              </strong>
            </span>

            <button type="button" className="btn" onClick={handleReset}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>

          <div className="stack" style={{ gap: '0.5rem' }}>
            <span className="meta">{ui.presetsHeading}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {COLOR_PRESETS.map((preset) => {
                const isActive =
                  formatted.hex6.toLowerCase() === preset.hex.toLowerCase() && !hasAlpha;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={isActive ? 'btn primary' : 'btn'}
                    onClick={() => applyInput(preset.hex)}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: '0.9rem',
                        height: '0.9rem',
                        borderRadius: '999px',
                        background: preset.hex,
                        border: '1px solid rgba(15, 23, 42, 0.2)',
                        flexShrink: 0,
                      }}
                    />
                    {getPresetLabel(ui, preset.id)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.previewHeading}</strong>
            <strong dir="ltr">{formatted.hex}</strong>
          </div>

          <div
            style={{
              position: 'relative',
              minHeight: '9.5rem',
              borderRadius: '0.75rem',
              overflow: 'hidden',
              border: '1px solid var(--line, #cbd5e1)',
              background: CHECKERBOARD_BG,
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background: formatted.cssSwatch,
              }}
            />
          </div>

          {activeColor.outOfGamut && (
            <div
              role="status"
              className="stack"
              style={{
                gap: '0.3rem',
                padding: '0.75rem',
                borderRadius: '0.5rem',
                border: '1px solid #f59e0b',
                background: '#fffbeb',
                color: '#92400e',
                fontSize: '0.88rem',
              }}
            >
              <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
                <IconAlertTriangle size={18} aria-hidden />
                <span>{ui.outOfGamutWarning}</span>
              </div>
              {sourceOklchText && (
                <span style={{ fontSize: '0.82rem' }}>
                  {ui.sourceOklchLabel}: <strong dir="ltr">{sourceOklchText}</strong>
                </span>
              )}
            </div>
          )}

          <div className="stack" style={{ gap: '0.5rem' }}>
            <strong>{ui.contrastHeading}</strong>
            <div className="pair" style={{ gap: '0.75rem' }}>
              <ContrastCard
                label={ui.vsWhiteLabel}
                bgHex="#ffffff"
                fgCss={formatted.cssSwatch}
                contrast={contrastWhite}
                ui={ui}
              />
              <ContrastCard
                label={ui.vsBlackLabel}
                bgHex="#000000"
                fgCss={formatted.cssSwatch}
                contrast={contrastBlack}
                ui={ui}
              />
            </div>
            {hasAlpha && <p className="meta" style={{ margin: 0 }}>{ui.contrastAlphaNote}</p>}
          </div>
        </div>
      </div>

      <div className="panel stack" style={{ minWidth: 0 }}>
        <strong>{ui.formatsHeading}</strong>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 16rem), 1fr))',
            gap: '0.75rem',
          }}
        >
          {formatRows.map((row) => (
            <div key={row.key} className="stat stack" style={{ gap: '0.45rem', minWidth: 0 }}>
              <span className="meta">{row.label}</span>
              <code
                className="output"
                dir="ltr"
                style={{ wordBreak: 'break-all', margin: 0 }}
              >
                {row.value}
              </code>
              {row.note && (
                <span className="meta" style={{ fontSize: '0.76rem' }}>
                  {row.note}
                </span>
              )}
              <div className="actions">
                <Copy common={common} text={row.value} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="panel stack" style={{ minWidth: 0 }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
          <strong>{ui.paletteHeading}</strong>
          <span className="meta">{ui.paletteHint}</span>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.tintsLabel}</span>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(4.2rem, 1fr))',
              gap: '0.5rem',
            }}
          >
            {tints.map((hex, index) => (
              <button
                key={`tint-${index}-${hex}`}
                type="button"
                className="btn"
                aria-label={`${ui.useSwatchPrefix} ${hex}`}
                onClick={() => applyInput(hex)}
                style={{
                  flexDirection: 'column',
                  alignItems: 'stretch',
                  padding: '0.25rem',
                  gap: '0.3rem',
                  height: 'auto',
                  minWidth: 0,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    display: 'block',
                    height: '2.4rem',
                    borderRadius: '0.35rem',
                    background: hex,
                    border: '1px solid rgba(15, 23, 42, 0.14)',
                  }}
                />
                <span
                  dir="ltr"
                  style={{
                    fontSize: '0.75rem',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    textAlign: 'center',
                  }}
                >
                  {hex}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.shadesLabel}</span>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(4.2rem, 1fr))',
              gap: '0.5rem',
            }}
          >
            {shades.map((hex, index) => (
              <button
                key={`shade-${index}-${hex}`}
                type="button"
                className="btn"
                aria-label={`${ui.useSwatchPrefix} ${hex}`}
                onClick={() => applyInput(hex)}
                style={{
                  flexDirection: 'column',
                  alignItems: 'stretch',
                  padding: '0.25rem',
                  gap: '0.3rem',
                  height: 'auto',
                  minWidth: 0,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    display: 'block',
                    height: '2.4rem',
                    borderRadius: '0.35rem',
                    background: hex,
                    border: '1px solid rgba(15, 23, 42, 0.14)',
                  }}
                />
                <span
                  dir="ltr"
                  style={{
                    fontSize: '0.75rem',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    textAlign: 'center',
                  }}
                >
                  {hex}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
