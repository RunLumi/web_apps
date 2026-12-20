import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  IconCheck,
  IconAlertTriangle,
  IconPhoto,
  IconRestore,
  IconSparkles,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BACKDROPS,
  DEFAULT_SOLID_BACKDROP,
  GLASS_BOUNDS,
  OUTPUT_TABS,
  PRESETS,
  TEXT_SWATCHES,
  TINT_SWATCHES,
  buildBackdropFilterValue,
  buildBoxShadowValue,
  buildGlassCss,
  buildGrainDataUri,
  buildOutputForTab,
  cloneGlassConfig,
  createDefaultPreset,
  evaluateReadability,
  formatDecimal,
  getBackdropById,
  getBackdropExtremes,
  getGlassStats,
  getRecommendedTextColor,
  hexToRgbaString,
  isValidHexColor,
  normalizeHex6,
  type BackdropId,
  type GlassConfig,
  type GlassPreset,
  type OutputTab,
  type PresetId,
  type WcagLevel,
} from './glass';

const MAX_FILE_BYTES = 15 * 1024 * 1024;

const OUTPUT_TAB_LABEL_KEYS: Record<OutputTab, string> = {
  css: 'tabCss',
  tailwind: 'tabTailwind',
  html: 'tabHtml',
};

const WCAG_LABEL_KEYS: Record<WcagLevel, string> = {
  AAA: 'wcagLevelAAA',
  AA: 'wcagLevelAA',
  'AA Large': 'wcagLevelAALarge',
  Fail: 'wcagLevelFail',
};

function getWcagBadgeColors(level: WcagLevel): { bg: string; fg: string; border: string } {
  if (level === 'AAA' || level === 'AA') {
    return {
      bg: 'rgba(16, 185, 129, 0.14)',
      fg: '#047857',
      border: 'rgba(16, 185, 129, 0.42)',
    };
  }
  if (level === 'AA Large') {
    return {
      bg: 'rgba(245, 158, 11, 0.16)',
      fg: '#b45309',
      border: 'rgba(245, 158, 11, 0.45)',
    };
  }
  return {
    bg: 'rgba(239, 68, 68, 0.14)',
    fg: '#b91c1c',
    border: 'rgba(239, 68, 68, 0.42)',
  };
}

function renderWcagIcon(level: WcagLevel) {
  if (level === 'AAA' || level === 'AA') {
    return <IconCheck size={14} aria-hidden />;
  }
  if (level === 'AA Large') {
    return <IconAlertTriangle size={14} aria-hidden />;
  }
  return <IconX size={14} aria-hidden />;
}

export default function App({ lang, ui, common }: AppProps) {
  const defaultPreset = createDefaultPreset();

  const [config, setConfig] = useState<GlassConfig>(() => cloneGlassConfig(defaultPreset.config));
  const [activePresetId, setActivePresetId] = useState<PresetId | null>(defaultPreset.id);
  const [backdropId, setBackdropId] = useState<BackdropId>(defaultPreset.recommendedBackdrop);
  const [solidBackdropHex, setSolidBackdropHex] = useState<string>(DEFAULT_SOLID_BACKDROP);
  const [solidBackdropInput, setSolidBackdropInput] = useState<string>(DEFAULT_SOLID_BACKDROP);

  const [tintInput, setTintInput] = useState<string>(defaultPreset.config.tintColor);
  const [borderInput, setBorderInput] = useState<string>(defaultPreset.config.borderColor);
  const [textInput, setTextInput] = useState<string>(defaultPreset.config.textColor);

  const [outputTab, setOutputTab] = useState<OutputTab>('css');
  const [includeFallback, setIncludeFallback] = useState<boolean>(true);

  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [mediaErrorKey, setMediaErrorKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (uploadedUrl) {
        URL.revokeObjectURL(uploadedUrl);
      }
    };
  }, [uploadedUrl]);

  const hasCustomImage = uploadedUrl !== null;
  const activeBackdrop = getBackdropById(backdropId);
  const extremes = getBackdropExtremes(backdropId, solidBackdropHex, hasCustomImage);
  const readability = evaluateReadability(config, extremes.light, extremes.dark);
  const stats = getGlassStats(config, readability, { includeFallback });

  const cssCode = buildGlassCss(config, { includeFallback });
  const outputCode = buildOutputForTab(config, outputTab, { includeFallback });

  const backdropFilterValue = buildBackdropFilterValue(config);
  const boxShadowValue = buildBoxShadowValue(config);
  const cardBgRgba = hexToRgbaString(config.tintColor, config.opacity);
  const cardBorderRgba = hexToRgbaString(config.borderColor, config.borderOpacity / 100);
  const grainLayerUri = config.grain ? buildGrainDataUri() : undefined;

  const tintValid = isValidHexColor(tintInput);
  const borderValid = isValidHexColor(borderInput);
  const textValid = isValidHexColor(textInput);
  const solidValid = isValidHexColor(solidBackdropInput);

  const cardTextHex = normalizeHex6(config.textColor, '#f8fafc');
  const isLightText =
    readability.worstRatio > 0
      ? (() => {
          const r = parseInt(cardTextHex.slice(1, 3), 16);
          const g = parseInt(cardTextHex.slice(3, 5), 16);
          const b = parseInt(cardTextHex.slice(5, 7), 16);
          return r * 0.299 + g * 0.587 + b * 0.114 > 140;
        })()
      : true;

  function updateConfig(patch: Partial<GlassConfig>) {
    setActivePresetId(null);
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  function applyPreset(preset: GlassPreset) {
    const next = cloneGlassConfig(preset.config);
    setActivePresetId(preset.id);
    setConfig(next);
    setTintInput(next.tintColor);
    setBorderInput(next.borderColor);
    setTextInput(next.textColor);
    if (!hasCustomImage) {
      setBackdropId(preset.recommendedBackdrop);
    }
  }

  function handleResetAll() {
    applyPreset(defaultPreset);
    setSolidBackdropHex(DEFAULT_SOLID_BACKDROP);
    setSolidBackdropInput(DEFAULT_SOLID_BACKDROP);
    setIncludeFallback(true);
    setMediaErrorKey(null);
  }

  function handleTintText(raw: string) {
    setTintInput(raw);
    if (isValidHexColor(raw)) {
      updateConfig({ tintColor: normalizeHex6(raw, config.tintColor) });
    }
  }

  function handleTintPicker(raw: string) {
    const hex = normalizeHex6(raw, config.tintColor);
    setTintInput(hex);
    updateConfig({ tintColor: hex });
  }

  function handleBorderText(raw: string) {
    setBorderInput(raw);
    if (isValidHexColor(raw)) {
      updateConfig({ borderColor: normalizeHex6(raw, config.borderColor) });
    }
  }

  function handleBorderPicker(raw: string) {
    const hex = normalizeHex6(raw, config.borderColor);
    setBorderInput(hex);
    updateConfig({ borderColor: hex });
  }

  function handleTextText(raw: string) {
    setTextInput(raw);
    if (isValidHexColor(raw)) {
      updateConfig({ textColor: normalizeHex6(raw, config.textColor) });
    }
  }

  function handleTextPicker(raw: string) {
    const hex = normalizeHex6(raw, config.textColor);
    setTextInput(hex);
    updateConfig({ textColor: hex });
  }

  function handleSolidText(raw: string) {
    setSolidBackdropInput(raw);
    if (isValidHexColor(raw)) {
      setSolidBackdropHex(normalizeHex6(raw, solidBackdropHex));
    }
  }

  function handleSolidPicker(raw: string) {
    const hex = normalizeHex6(raw, solidBackdropHex);
    setSolidBackdropHex(hex);
    setSolidBackdropInput(hex);
  }

  function handleAutoTextColor() {
    const recommended = getRecommendedTextColor(config, extremes.light, extremes.dark);
    setTextInput(recommended);
    updateConfig({ textColor: recommended });
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setMediaErrorKey('errorFileType');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setMediaErrorKey('errorFileSize');
      return;
    }

    setMediaErrorKey(null);
    const nextUrl = URL.createObjectURL(file);
    setUploadedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
  }

  function handleUseBuiltIn() {
    setMediaErrorKey(null);
    setUploadedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }

  const worstBadgeColors = getWcagBadgeColors(readability.worstLevel);
  const formattedWorstRatio = formatNumber(lang, readability.worstRatio, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const formattedLightRatio = formatNumber(lang, readability.ratioOnLight, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const formattedDarkRatio = formatNumber(lang, readability.ratioOnDark, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const wcagNoteKey = readability.aaPass
    ? 'wcagPassNote'
    : readability.aaLargePass
      ? 'wcagLargeNote'
      : 'wcagFailNote';

  return (
    <div className="split">
      {/* Left Column: Presets, Backdrop, Surface Controls */}
      <div className="stack">
        {/* 8 Curated Presets */}
        <div className="panel stack">
          <strong className="meta">{ui.presetsGroup}</strong>
          <div className="actions">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePresetId === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePresetId === preset.id}
                onClick={() => applyPreset(preset)}
              >
                {ui[preset.labelKey]}
              </button>
            ))}
          </div>
        </div>

        {/* Backdrop Scene Selector */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong className="meta">{ui.backdropGroup}</strong>
            <div className="actions">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={16} aria-hidden />
                {ui.uploadBackdrop}
              </button>
              {hasCustomImage && (
                <button type="button" className="btn" onClick={handleUseBuiltIn}>
                  <IconPhoto size={16} aria-hidden />
                  {ui.useBuiltInBackdrop}
                </button>
              )}
            </div>
          </div>

          <div className="actions">
            {BACKDROPS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={!hasCustomImage && backdropId === item.id ? 'btn primary' : 'btn'}
                aria-pressed={!hasCustomImage && backdropId === item.id}
                onClick={() => {
                  handleUseBuiltIn();
                  setBackdropId(item.id);
                }}
              >
                {ui[item.labelKey]}
              </button>
            ))}
          </div>

          {!hasCustomImage && backdropId === 'solid' && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="meta">{ui.solidBackdropColor}</span>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="color"
                  aria-label={ui.solidBackdropColor}
                  value={solidBackdropHex}
                  onChange={(e) => handleSolidPicker(e.target.value)}
                />
                <input
                  type="text"
                  dir="ltr"
                  aria-label={ui.solidBackdropColor}
                  aria-invalid={!solidValid}
                  value={solidBackdropInput}
                  onChange={(e) => handleSolidText(e.target.value)}
                  style={{ flex: 1, minWidth: 0, maxWidth: 180 }}
                />
              </div>
              {!solidValid && <p role="alert">{ui.errorHexColor}</p>}
            </div>
          )}

          {hasCustomImage && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.customBackdropActiveNote}
            </p>
          )}
          {mediaErrorKey && <p role="alert">{ui[mediaErrorKey]}</p>}
        </div>

        {/* Glass Surface Controls */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong className="meta">{ui.controlsGroup}</strong>
            <button type="button" className="btn" onClick={handleResetAll}>
              <IconRestore size={16} aria-hidden />
              {ui.resetAll}
            </button>
          </div>

          {/* Blur */}
          <label className="range">
            <span className="row">
              {ui.blurLabel}
              <strong dir="ltr">{formatDecimal(config.blur, 1)}px</strong>
            </span>
            <input
              type="range"
              aria-label={ui.blurLabel}
              min={GLASS_BOUNDS.blur.min}
              max={GLASS_BOUNDS.blur.max}
              step={GLASS_BOUNDS.blur.step}
              value={config.blur}
              onChange={(e) => updateConfig({ blur: Number(e.target.value) })}
            />
          </label>

          {/* Tint Opacity */}
          <label className="range">
            <span className="row">
              {ui.opacityLabel}
              <strong dir="ltr">{formatDecimal(config.opacity, 2)}</strong>
            </span>
            <input
              type="range"
              aria-label={ui.opacityLabel}
              min={GLASS_BOUNDS.opacity.min}
              max={GLASS_BOUNDS.opacity.max}
              step={GLASS_BOUNDS.opacity.step}
              value={config.opacity}
              onChange={(e) => updateConfig({ opacity: Number(e.target.value) })}
            />
          </label>

          {/* Saturation */}
          <label className="range">
            <span className="row">
              {ui.saturationLabel}
              <strong dir="ltr">{formatPercent(lang, config.saturation / 100)}</strong>
            </span>
            <input
              type="range"
              aria-label={ui.saturationLabel}
              min={GLASS_BOUNDS.saturation.min}
              max={GLASS_BOUNDS.saturation.max}
              step={GLASS_BOUNDS.saturation.step}
              value={config.saturation}
              onChange={(e) => updateConfig({ saturation: Number(e.target.value) })}
            />
          </label>

          {/* Glass Tint Color */}
          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.tintColorLabel}</span>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <input
                type="color"
                aria-label={ui.tintColorLabel}
                value={normalizeHex6(config.tintColor)}
                onChange={(e) => handleTintPicker(e.target.value)}
              />
              <input
                type="text"
                dir="ltr"
                aria-label={ui.tintHexLabel}
                aria-invalid={!tintValid}
                value={tintInput}
                onChange={(e) => handleTintText(e.target.value)}
                style={{ flex: 1, minWidth: 0, maxWidth: 160 }}
              />
            </div>
            <div className="actions" style={{ gap: 6 }}>
              {TINT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`${ui.tintColorLabel} ${hex}`}
                  onClick={() => handleTintPicker(hex)}
                  style={{
                    width: 24,
                    height: 24,
                    padding: 0,
                    borderRadius: 999,
                    cursor: 'pointer',
                    backgroundColor: hex,
                    border:
                      normalizeHex6(config.tintColor) === hex
                        ? '2px solid var(--accent, #2563eb)'
                        : '1px solid rgba(148, 163, 184, 0.55)',
                    boxShadow: 'inset 0 0 0 1px rgba(15, 23, 42, 0.08)',
                  }}
                />
              ))}
            </div>
            {!tintValid && <p role="alert">{ui.errorHexColor}</p>}
          </div>

          <hr
            style={{
              border: 0,
              borderTop: '1px solid var(--line, rgba(148, 163, 184, 0.25))',
              margin: '4px 0',
            }}
          />

          {/* Border & Radius */}
          <strong className="meta">{ui.borderGroup}</strong>

          <div className="pair">
            <label className="range">
              <span className="row">
                {ui.borderWidthLabel}
                <strong dir="ltr">{formatDecimal(config.borderWidth, 1)}px</strong>
              </span>
              <input
                type="range"
                aria-label={ui.borderWidthLabel}
                min={GLASS_BOUNDS.borderWidth.min}
                max={GLASS_BOUNDS.borderWidth.max}
                step={GLASS_BOUNDS.borderWidth.step}
                value={config.borderWidth}
                onChange={(e) => updateConfig({ borderWidth: Number(e.target.value) })}
              />
            </label>

            <label className="range">
              <span className="row">
                {ui.borderOpacityLabel}
                <strong dir="ltr">{formatPercent(lang, config.borderOpacity / 100)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.borderOpacityLabel}
                min={GLASS_BOUNDS.borderOpacity.min}
                max={GLASS_BOUNDS.borderOpacity.max}
                step={GLASS_BOUNDS.borderOpacity.step}
                value={config.borderOpacity}
                onChange={(e) => updateConfig({ borderOpacity: Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="pair">
            <div className="stack" style={{ gap: 6 }}>
              <span className="meta">{ui.borderColorLabel}</span>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="color"
                  aria-label={ui.borderColorLabel}
                  value={normalizeHex6(config.borderColor)}
                  onChange={(e) => handleBorderPicker(e.target.value)}
                />
                <input
                  type="text"
                  dir="ltr"
                  aria-label={ui.borderHexLabel}
                  aria-invalid={!borderValid}
                  value={borderInput}
                  onChange={(e) => handleBorderText(e.target.value)}
                  style={{ flex: 1, minWidth: 0, maxWidth: 130 }}
                />
              </div>
              {!borderValid && <p role="alert">{ui.errorHexColor}</p>}
            </div>

            <label className="range">
              <span className="row">
                {ui.radiusLabel}
                <strong dir="ltr">{formatDecimal(config.radius, 0)}px</strong>
              </span>
              <input
                type="range"
                aria-label={ui.radiusLabel}
                min={GLASS_BOUNDS.radius.min}
                max={GLASS_BOUNDS.radius.max}
                step={GLASS_BOUNDS.radius.step}
                value={config.radius}
                onChange={(e) => updateConfig({ radius: Number(e.target.value) })}
              />
            </label>
          </div>

          <hr
            style={{
              border: 0,
              borderTop: '1px solid var(--line, rgba(148, 163, 184, 0.25))',
              margin: '4px 0',
            }}
          />

          {/* Depth & Finish Toggles */}
          <strong className="meta">{ui.effectsGroup}</strong>
          <div className="stack" style={{ gap: 8 }}>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              <input
                type="checkbox"
                checked={config.shadow}
                onChange={(e) => updateConfig({ shadow: e.target.checked })}
              />
              <span>{ui.toggleShadow}</span>
            </label>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              <input
                type="checkbox"
                checked={config.specular}
                onChange={(e) => updateConfig({ specular: e.target.checked })}
              />
              <span>{ui.toggleSpecular}</span>
            </label>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              <input
                type="checkbox"
                checked={config.grain}
                onChange={(e) => updateConfig({ grain: e.target.checked })}
              />
              <span>{ui.toggleGrain}</span>
            </label>
          </div>

          {/* Card Text Color */}
          <div className="stack" style={{ gap: 6, marginTop: 4 }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span className="meta">{ui.textColorLabel}</span>
              <button type="button" className="btn" onClick={handleAutoTextColor}>
                <IconSparkles size={15} aria-hidden />
                {ui.autoTextButton}
              </button>
            </div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <input
                type="color"
                aria-label={ui.textColorLabel}
                value={cardTextHex}
                onChange={(e) => handleTextPicker(e.target.value)}
              />
              <input
                type="text"
                dir="ltr"
                aria-label={ui.textHexLabel}
                aria-invalid={!textValid}
                value={textInput}
                onChange={(e) => handleTextText(e.target.value)}
                style={{ flex: 1, minWidth: 0, maxWidth: 160 }}
              />
              <div className="actions" style={{ gap: 6 }}>
                {TEXT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`${ui.textColorLabel} ${hex}`}
                    onClick={() => handleTextPicker(hex)}
                    style={{
                      width: 24,
                      height: 24,
                      padding: 0,
                      borderRadius: 999,
                      cursor: 'pointer',
                      backgroundColor: hex,
                      border:
                        cardTextHex === hex
                          ? '2px solid var(--accent, #2563eb)'
                          : '1px solid rgba(148, 163, 184, 0.55)',
                    }}
                  />
                ))}
              </div>
            </div>
            {!textValid && <p role="alert">{ui.errorHexColor}</p>}
          </div>
        </div>
      </div>

      {/* Right Column: Live Stage, Stats, WCAG Check, Code Output */}
      <div className="stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <strong className="meta">{ui.previewGroup}</strong>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '3px 10px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 700,
              backgroundColor: worstBadgeColors.bg,
              color: worstBadgeColors.fg,
              border: `1px solid ${worstBadgeColors.border}`,
            }}
          >
            {renderWcagIcon(readability.worstLevel)}
            <span dir="ltr">{formattedWorstRatio}:1</span>
            <span>{ui[WCAG_LABEL_KEYS[readability.worstLevel]]}</span>
          </span>
        </div>

        {/* Live Interactive Preview Stage */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            minHeight: 330,
            padding: '36px 20px',
            borderRadius: 20,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            border: '1px solid var(--line, rgba(148, 163, 184, 0.3))',
            backgroundColor: hasCustomImage
              ? '#0f172a'
              : backdropId === 'solid'
                ? solidBackdropHex
                : activeBackdrop.backgroundColor,
            backgroundImage: hasCustomImage
              ? `url("${uploadedUrl}")`
              : backdropId === 'solid'
                ? 'none'
                : activeBackdrop.backgroundImage,
            backgroundSize: hasCustomImage ? 'cover' : activeBackdrop.backgroundSize ?? 'cover',
            backgroundPosition: 'center',
          }}
        >
          {/* Crisp floating backdrop accents so blur & saturation changes shine */}
          {!hasCustomImage && backdropId !== 'solid' && (
            <>
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: '12%',
                  insetInlineStart: '10%',
                  width: 128,
                  height: 128,
                  borderRadius: '50%',
                  background:
                    backdropId === 'sunset-silk'
                      ? 'linear-gradient(135deg, #fde047, #fb7185)'
                      : backdropId === 'geometric-light'
                        ? 'linear-gradient(135deg, #38bdf8, #818cf8)'
                        : 'linear-gradient(135deg, #38bdf8, #8b5cf6)',
                  opacity: backdropId === 'geometric-light' ? 0.72 : 0.85,
                  pointerEvents: 'none',
                }}
              />
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  bottom: '10%',
                  insetInlineEnd: '9%',
                  width: 148,
                  height: 148,
                  borderRadius: 32,
                  transform: 'rotate(24deg)',
                  background:
                    backdropId === 'sunset-silk'
                      ? 'linear-gradient(135deg, #fb923c, #be123c)'
                      : backdropId === 'geometric-light'
                        ? 'linear-gradient(135deg, #f472b6, #fbbf24)'
                        : 'linear-gradient(135deg, #14b8a6, #2563eb)',
                  opacity: backdropId === 'geometric-light' ? 0.65 : 0.8,
                  pointerEvents: 'none',
                }}
              />
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: '54%',
                  insetInlineStart: '22%',
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  border:
                    backdropId === 'geometric-light'
                      ? '4px solid rgba(15, 23, 42, 0.18)'
                      : '4px solid rgba(255, 255, 255, 0.45)',
                  pointerEvents: 'none',
                }}
              />
            </>
          )}

          {/* Realistic Floating Frosted Glass Card */}
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              width: '100%',
              maxWidth: 390,
              padding: 24,
              boxSizing: 'border-box',
              backgroundColor: cardBgRgba,
              backgroundImage: grainLayerUri,
              backdropFilter: backdropFilterValue === 'none' ? undefined : backdropFilterValue,
              WebkitBackdropFilter:
                backdropFilterValue === 'none' ? undefined : backdropFilterValue,
              border:
                config.borderWidth > 0 && config.borderOpacity > 0
                  ? `${formatDecimal(config.borderWidth, 1)}px solid ${cardBorderRgba}`
                  : 'none',
              borderRadius: config.radius,
              boxShadow: boxShadowValue === 'none' ? undefined : boxShadowValue,
              color: cardTextHex,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  padding: '4px 10px',
                  borderRadius: 999,
                  backgroundColor: isLightText
                    ? 'rgba(255, 255, 255, 0.16)'
                    : 'rgba(15, 23, 42, 0.08)',
                  border: isLightText
                    ? '1px solid rgba(255, 255, 255, 0.28)'
                    : '1px solid rgba(15, 23, 42, 0.14)',
                }}
              >
                {ui.cardBadge}
              </span>
              <span dir="ltr" style={{ fontSize: 12, fontWeight: 600, opacity: 0.85 }}>
                {formatDecimal(config.blur, 0)}px · {formatPercent(lang, config.saturation / 100)}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <strong style={{ fontSize: 22, lineHeight: 1.2, letterSpacing: '-0.02em' }}>
                {ui.cardTitle}
              </strong>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, opacity: 0.9 }}>
                {ui.cardBody}
              </p>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
                padding: '10px 12px',
                borderRadius: Math.max(8, Math.round(config.radius * 0.55)),
                backgroundColor: isLightText
                  ? 'rgba(255, 255, 255, 0.1)'
                  : 'rgba(15, 23, 42, 0.06)',
              }}
            >
              <span style={{ fontSize: 12, opacity: 0.85 }}>{ui.cardMetricLabel}</span>
              <strong style={{ fontSize: 12 }}>{ui.cardMetricValue}</strong>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '8px 14px',
                  borderRadius: Math.max(8, Math.round(config.radius * 0.5)),
                  fontSize: 13,
                  fontWeight: 600,
                  backgroundColor: isLightText ? '#ffffff' : '#0f172a',
                  color: isLightText ? '#0f172a' : '#f8fafc',
                }}
              >
                {ui.cardCta}
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '8px 14px',
                  borderRadius: Math.max(8, Math.round(config.radius * 0.5)),
                  fontSize: 13,
                  fontWeight: 600,
                  border: isLightText
                    ? '1px solid rgba(255, 255, 255, 0.35)'
                    : '1px solid rgba(15, 23, 42, 0.22)',
                }}
              >
                {ui.cardSecondaryAction}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Summary Stats */}
        <div className="pair">
          <div className="stat">
            <span>{ui.statBlurSat}</span>
            <strong dir="ltr">
              {formatDecimal(stats.blurPx, 0)}px / {formatPercent(lang, stats.saturationPercent / 100)}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statTintOpacity}</span>
            <strong dir="ltr">{formatPercent(lang, stats.opacityFraction)}</strong>
          </div>
          <div className="stat">
            <span>{ui.statContrast}</span>
            <strong dir="ltr">
              {formattedWorstRatio}:1 ({ui[WCAG_LABEL_KEYS[stats.worstLevel]]})
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statCssBytes}</span>
            <strong dir="ltr">
              {stats.cssBytes} {ui.bytesUnit}
            </strong>
          </div>
        </div>

        {/* WCAG 2.1 Readability Breakdown Panel */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong className="meta">{ui.readabilityGroup}</strong>
            <strong style={{ fontSize: 13 }}>
              {ui.wcagWorstLabel}: <span dir="ltr">{formattedWorstRatio}:1</span>
            </strong>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui[wcagNoteKey]}
          </p>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.wcagSurfaceCol}</th>
                  <th>{ui.wcagCompositedCol}</th>
                  <th>{ui.wcagContrastCol}</th>
                  <th>{ui.wcagStatusCol}</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    label: ui.wcagOnLightLabel,
                    extreme: readability.lightExtremeHex,
                    composited: readability.compositedOnLight,
                    ratio: formattedLightRatio,
                    level: readability.onLightLevel,
                  },
                  {
                    label: ui.wcagOnDarkLabel,
                    extreme: readability.darkExtremeHex,
                    composited: readability.compositedOnDark,
                    ratio: formattedDarkRatio,
                    level: readability.onDarkLevel,
                  },
                ].map((entry) => {
                  const badge = getWcagBadgeColors(entry.level);
                  return (
                    <tr key={entry.label}>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 4,
                              backgroundColor: entry.extreme,
                              border: '1px solid rgba(148, 163, 184, 0.5)',
                              flexShrink: 0,
                            }}
                          />
                          <span>{entry.label}</span>
                          <code dir="ltr">{entry.extreme}</code>
                        </span>
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span
                            aria-hidden="true"
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 4,
                              backgroundColor: entry.composited,
                              border: '1px solid rgba(148, 163, 184, 0.5)',
                              flexShrink: 0,
                            }}
                          />
                          <code dir="ltr">{entry.composited}</code>
                        </span>
                      </td>
                      <td dir="ltr">
                        <strong>{entry.ratio}:1</strong>
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '2px 8px',
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 700,
                            backgroundColor: badge.bg,
                            color: badge.fg,
                            border: `1px solid ${badge.border}`,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {renderWcagIcon(entry.level)}
                          {ui[WCAG_LABEL_KEYS[entry.level]]}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Generated Code Output Panel */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <strong className="meta">{ui.outputGroup}</strong>
            <div className="actions">
              {OUTPUT_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={outputTab === tab ? 'btn primary' : 'btn'}
                  aria-pressed={outputTab === tab}
                  onClick={() => setOutputTab(tab)}
                >
                  {ui[OUTPUT_TAB_LABEL_KEYS[tab]]}
                </button>
              ))}
            </div>
          </div>

          {outputTab !== 'tailwind' && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              <input
                type="checkbox"
                checked={includeFallback}
                onChange={(e) => setIncludeFallback(e.target.checked)}
              />
              <span>{ui.includeFallbackLabel}</span>
            </label>
          )}

          {outputTab === 'tailwind' && config.grain && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.grainTailwindNote}
            </p>
          )}

          <pre
            className="output"
            dir="ltr"
            style={{
              margin: 0,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              maxHeight: 280,
              overflowY: 'auto',
            }}
          >
            {outputCode}
          </pre>

          <div className="actions">
            <Copy common={common} text={outputCode}>
              {ui.copyCode}
            </Copy>
            <Download
              common={common}
              text={cssCode}
              name="glass-card.css"
              type="text/css"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
