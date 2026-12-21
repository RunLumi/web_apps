import { useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconCode,
  IconContrast,
  IconEye,
  IconInfoCircle,
  IconPalette,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BOUNDS,
  DENSITY_SPECS,
  PALETTE_PRESETS,
  createDefaultConfig,
  generateOutput,
  getPalettePreset,
  isValidHexColor,
  isValidPrefix,
  normalizeHex6,
  sanitizePrefix,
  validateConfig,
  type AccordionIconStyle,
  type CodeTab,
  type ComponentMode,
  type ContentItem,
  type ContentPresetId,
  type GeneratorConfig,
  type IconPosition,
  type PaddingDensity,
  type PalettePreset,
  type PalettePresetId,
  type TabOrientation,
  type TabStyle,
  type TabWidth,
  type WcagLevel,
} from './generator';

const PALETTE_LABEL_KEYS: Record<PalettePresetId, string> = {
  'clean-light': 'paletteCleanLight',
  'slate-dark': 'paletteSlateDark',
  'warm-paper': 'paletteWarmPaper',
  'ocean-mint': 'paletteOceanMint',
};

const ICON_STYLE_OPTIONS: readonly { id: AccordionIconStyle; key: string }[] = [
  { id: 'chevron', key: 'iconChevron' },
  { id: 'plus-minus', key: 'iconPlusMinus' },
  { id: 'arrow', key: 'iconArrow' },
  { id: 'none', key: 'iconNone' },
];

const TAB_STYLE_OPTIONS: readonly { id: TabStyle; key: string }[] = [
  { id: 'pill', key: 'tabPill' },
  { id: 'underline', key: 'tabUnderline' },
  { id: 'segmented', key: 'tabSegmented' },
  { id: 'boxed', key: 'tabBoxed' },
];

const DENSITY_OPTIONS: readonly { id: PaddingDensity; key: string }[] = [
  { id: 'compact', key: 'densityCompact' },
  { id: 'comfortable', key: 'densityComfortable' },
  { id: 'spacious', key: 'densitySpacious' },
];

const CODE_TAB_OPTIONS: readonly { id: CodeTab; key: string }[] = [
  { id: 'html', key: 'codeTabHtml' },
  { id: 'css', key: 'codeTabCss' },
  { id: 'combined', key: 'codeTabCombined' },
];

const CONTENT_PRESET_OPTIONS: readonly { id: ContentPresetId; key: string }[] = [
  { id: 'saas-faq', key: 'presetSaasFaq' },
  { id: 'product-specs', key: 'presetProductSpecs' },
  { id: 'pricing-comparison', key: 'presetPricing' },
];

const WCAG_LABEL_KEYS: Record<WcagLevel, string> = {
  AAA: 'wcagLevelAAA',
  AA: 'wcagLevelAA',
  'AA Large': 'wcagLevelAALarge',
  Fail: 'wcagLevelFail',
};

function buildLocalizedPresetItems(ui: Record<string, string>, presetId: ContentPresetId): ContentItem[] {
  if (presetId === 'product-specs') {
    return [
      { id: 'spec-1', title: ui.specTitle1, body: ui.specBody1 },
      { id: 'spec-2', title: ui.specTitle2, body: ui.specBody2 },
      { id: 'spec-3', title: ui.specTitle3, body: ui.specBody3 },
    ];
  }
  if (presetId === 'pricing-comparison') {
    return [
      { id: 'price-1', title: ui.priceTitle1, body: ui.priceBody1 },
      { id: 'price-2', title: ui.priceTitle2, body: ui.priceBody2 },
      { id: 'price-3', title: ui.priceTitle3, body: ui.priceBody3 },
    ];
  }
  return [
    { id: 'faq-1', title: ui.faqTitle1, body: ui.faqBody1 },
    { id: 'faq-2', title: ui.faqTitle2, body: ui.faqBody2 },
    { id: 'faq-3', title: ui.faqTitle3, body: ui.faqBody3 },
  ];
}

function getWcagBadgeStyle(level: WcagLevel): CSSProperties {
  if (level === 'AAA' || level === 'AA') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      paddingBlock: 2,
      paddingInline: 8,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      background: 'rgba(16, 185, 129, 0.14)',
      color: '#047857',
      border: '1px solid rgba(16, 185, 129, 0.42)',
    };
  }
  if (level === 'AA Large') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      paddingBlock: 2,
      paddingInline: 8,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      background: 'rgba(245, 158, 11, 0.16)',
      color: '#92400e',
      border: '1px solid rgba(245, 158, 11, 0.45)',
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
    background: 'rgba(239, 68, 68, 0.14)',
    color: '#b91c1c',
    border: '1px solid rgba(239, 68, 68, 0.42)',
  };
}

function formatRatio(lang: AppProps['lang'], ratio: number): string {
  return `${formatNumber(lang, ratio, { minimumFractionDigits: 1, maximumFractionDigits: 2 })}:1`;
}

function renderBadgeIcon(level: WcagLevel) {
  if (level === 'AAA' || level === 'AA') {
    return <IconCheck size={13} aria-hidden />;
  }
  if (level === 'AA Large') {
    return <IconInfoCircle size={13} aria-hidden />;
  }
  return <IconX size={13} aria-hidden />;
}

export default function App({ lang, ui, common }: AppProps) {
  const [config, setConfig] = useState<GeneratorConfig>(() =>
    createDefaultConfig(buildLocalizedPresetItems(ui, 'saas-faq')),
  );
  const [prefixInput, setPrefixInput] = useState<string>('ui');
  const [accentInput, setAccentInput] = useState<string>(config.accent);
  const [surfaceInput, setSurfaceInput] = useState<string>(config.surface);
  const [borderInput, setBorderInput] = useState<string>(config.border);
  const [textInput, setTextInput] = useState<string>(config.text);
  const [activeContentPreset, setActiveContentPreset] = useState<ContentPresetId | null>('saas-faq');
  const [codeTab, setCodeTab] = useState<CodeTab>('html');

  // Live preview state (real native interactive elements)
  const [openAccordionIndices, setOpenAccordionIndices] = useState<number[]>([0]);
  const [activeTabIndex, setActiveTabIndex] = useState<number>(0);
  const [nextItemSeq, setNextItemSeq] = useState<number>(4);

  const output = useMemo(() => generateOutput(config), [config]);
  const errors = useMemo(() => validateConfig(config), [config]);

  const prefixValid = isValidPrefix(prefixInput);
  const accentValid = isValidHexColor(accentInput);
  const surfaceValid = isValidHexColor(surfaceInput);
  const borderValid = isValidHexColor(borderInput);
  const textValid = isValidHexColor(textInput);

  const activeCode =
    codeTab === 'html' ? output.html : codeTab === 'css' ? output.css : output.combined;

  const densitySpec = DENSITY_SPECS[config.density];
  const safePrefix = sanitizePrefix(config.prefix);
  const downloadHtmlName = `${safePrefix}-${config.mode}.html`;
  const downloadCssName = `${safePrefix}-${config.mode}.css`;
  const downloadCodeText = codeTab === 'css' ? output.css : output.combined;
  const downloadCodeName = codeTab === 'css' ? downloadCssName : downloadHtmlName;
  const downloadMime = codeTab === 'css' ? 'text/css' : 'text/html';

  const contrastAllPass =
    output.contrast.accentOnSurface.ratio >= 4.5 &&
    output.contrast.onAccent.ratio >= 4.5 &&
    output.contrast.bodyOnSurface.ratio >= 4.5;

  function updateConfig(patch: Partial<GeneratorConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
  }

  function applyPalette(preset: PalettePreset) {
    setAccentInput(preset.accent);
    setSurfaceInput(preset.surface);
    setBorderInput(preset.border);
    setTextInput(preset.text);
    updateConfig({
      paletteId: preset.id,
      accent: preset.accent,
      surface: preset.surface,
      surfaceAlt: preset.surfaceAlt,
      border: preset.border,
      text: preset.text,
      mutedText: preset.mutedText,
    });
  }

  function handleColorInput(
    field: 'accent' | 'surface' | 'border' | 'text',
    raw: string,
    setTextVal: (v: string) => void,
  ) {
    setTextVal(raw);
    if (isValidHexColor(raw)) {
      const normalized = normalizeHex6(raw, config[field]);
      const patch: Partial<GeneratorConfig> = { paletteId: 'custom', [field]: normalized };
      if (field === 'surface') {
        patch.surfaceAlt = normalized === '#0f172a' ? '#1e293b' : config.surfaceAlt;
      }
      updateConfig(patch);
    }
  }

  function handleColorPicker(
    field: 'accent' | 'surface' | 'border' | 'text',
    raw: string,
    setTextVal: (v: string) => void,
  ) {
    const normalized = normalizeHex6(raw, config[field]);
    setTextVal(normalized);
    updateConfig({ paletteId: 'custom', [field]: normalized });
  }

  function handlePrefixChange(raw: string) {
    setPrefixInput(raw);
    if (isValidPrefix(raw)) {
      updateConfig({ prefix: raw.trim() });
    }
  }

  function handleModeChange(mode: ComponentMode) {
    updateConfig({ mode });
  }

  function handleDefaultOpenChange(nextIndex: number) {
    updateConfig({ defaultOpenIndex: nextIndex });
    if (nextIndex >= 0 && nextIndex < config.items.length) {
      setOpenAccordionIndices([nextIndex]);
    } else {
      setOpenAccordionIndices([]);
    }
  }

  function handleToggleAccordionItem(index: number) {
    setOpenAccordionIndices((prev) => {
      const isOpen = prev.includes(index);
      if (config.exclusive) {
        return isOpen ? [] : [index];
      }
      return isOpen ? prev.filter((i) => i !== index) : [...prev, index];
    });
  }

  function handleLoadContentPreset(presetId: ContentPresetId) {
    const items = buildLocalizedPresetItems(ui, presetId);
    setActiveContentPreset(presetId);
    updateConfig({
      items,
      defaultOpenIndex: config.defaultOpenIndex >= items.length ? 0 : config.defaultOpenIndex,
    });
    setOpenAccordionIndices([0]);
    setActiveTabIndex(0);
  }

  function handleUpdateItem(index: number, patch: Partial<ContentItem>) {
    setActiveContentPreset(null);
    updateConfig({
      items: config.items.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    });
  }

  function handleAddItem() {
    if (config.items.length >= BOUNDS.maxItems) return;
    setActiveContentPreset(null);
    const id = `item-${nextItemSeq}`;
    setNextItemSeq((n) => n + 1);
    const nextItems: ContentItem[] = [
      ...config.items,
      {
        id,
        title: `${ui.defaultItemNewTitle} ${config.items.length + 1}`,
        body: ui.defaultItemNewBody,
      },
    ];
    updateConfig({ items: nextItems });
  }

  function handleRemoveItem(index: number) {
    if (config.items.length <= BOUNDS.minItems) return;
    setActiveContentPreset(null);
    const nextItems = config.items.filter((_, idx) => idx !== index);
    const nextDefault =
      config.defaultOpenIndex >= nextItems.length
        ? nextItems.length - 1
        : config.defaultOpenIndex === index
          ? -1
          : config.defaultOpenIndex > index
            ? config.defaultOpenIndex - 1
            : config.defaultOpenIndex;
    updateConfig({ items: nextItems, defaultOpenIndex: nextDefault });
    setActiveTabIndex((prev) => Math.min(prev, nextItems.length - 1));
    setOpenAccordionIndices((prev) =>
      prev
        .filter((idx) => idx !== index)
        .map((idx) => (idx > index ? idx - 1 : idx)),
    );
  }

  function handleMoveItem(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= config.items.length) return;
    setActiveContentPreset(null);
    const nextItems = [...config.items];
    const [moved] = nextItems.splice(index, 1);
    nextItems.splice(target, 0, moved);
    updateConfig({ items: nextItems });
    if (activeTabIndex === index) setActiveTabIndex(target);
    else if (activeTabIndex === target) setActiveTabIndex(index);
    setOpenAccordionIndices((prev) =>
      prev.map((idx) => (idx === index ? target : idx === target ? index : idx)),
    );
  }

  function handleResetAll() {
    const fresh = createDefaultConfig(buildLocalizedPresetItems(ui, 'saas-faq'));
    const palette = getPalettePreset('clean-light');
    setConfig(fresh);
    setPrefixInput(fresh.prefix);
    setAccentInput(palette.accent);
    setSurfaceInput(palette.surface);
    setBorderInput(palette.border);
    setTextInput(palette.text);
    setActiveContentPreset('saas-faq');
    setOpenAccordionIndices([0]);
    setActiveTabIndex(0);
    setCodeTab('html');
  }

  function renderPreviewIndicator(isOpen: boolean) {
    if (config.iconStyle === 'none') return null;
    if (config.iconStyle === 'plus-minus') {
      return (
        <span
          aria-hidden
          style={{
            flexShrink: 0,
            fontSize: '1.25em',
            lineHeight: 1,
            fontWeight: 500,
          }}
        >
          {isOpen ? '−' : '+'}
        </span>
      );
    }
    if (config.iconStyle === 'arrow') {
      return (
        <span
          aria-hidden
          style={{
            display: 'inline-block',
            flexShrink: 0,
            lineHeight: 1,
            transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
          }}
        >
          →
        </span>
      );
    }
    return (
      <span
        aria-hidden
        style={{
          display: 'inline-block',
          inlineSize: '0.55em',
          blockSize: '0.55em',
          flexShrink: 0,
          borderInlineEnd: '2px solid currentColor',
          borderBlockEnd: '2px solid currentColor',
          transform: isOpen ? 'rotate(225deg)' : 'rotate(45deg)',
          transition: 'transform 0.22s ease',
        }}
      />
    );
  }

  const onAccentHex = output.contrast.recommendedOnAccent;
  const previewBg = normalizeHex6(config.surfaceAlt, '#f4f6f8');
  const previewSurface = normalizeHex6(config.surface, '#ffffff');
  const previewBorder = normalizeHex6(config.border, '#d9e2ec');
  const previewText = normalizeHex6(config.text, '#102a43');
  const previewMuted = normalizeHex6(config.mutedText, '#486581');
  const previewAccent = normalizeHex6(config.accent, '#1d4ed8');
  const previewIsVertical = config.tabOrientation === 'vertical';

  return (
    <div className="stack">
      <div className="split">
        {/* LEFT COLUMN: Controls */}
        <div className="stack">
          {/* Component Mode Switcher */}
          <section className="panel stack" aria-label={ui.modeGroup}>
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <IconSparkles size={18} aria-hidden />
                {ui.modeGroup}
              </h2>
              <button type="button" className="btn" onClick={handleResetAll} style={{ minHeight: 38, paddingBlock: 6, paddingInline: 12 }}>
                <IconRefresh size={16} aria-hidden />
                {ui.resetAll}
              </button>
            </div>
            <div className="pair">
              <button
                type="button"
                className={config.mode === 'accordion' ? 'btn primary' : 'btn'}
                aria-pressed={config.mode === 'accordion'}
                onClick={() => handleModeChange('accordion')}
              >
                <IconChevronDown size={17} aria-hidden />
                {ui.modeAccordion}
              </button>
              <button
                type="button"
                className={config.mode === 'tabs' ? 'btn primary' : 'btn'}
                aria-pressed={config.mode === 'tabs'}
                onClick={() => handleModeChange('tabs')}
              >
                <IconCode size={17} aria-hidden />
                {ui.modeTabs}
              </button>
            </div>
          </section>

          {/* Component Behavior Settings */}
          <section className="panel stack" aria-label={ui.componentSettingsGroup}>
            <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.componentSettingsGroup}
            </h2>

            {config.mode === 'accordion' ? (
              <div className="stack">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={config.exclusive}
                    onChange={(e) => {
                      const nextExclusive = e.target.checked;
                      updateConfig({ exclusive: nextExclusive });
                      if (nextExclusive && openAccordionIndices.length > 1) {
                        setOpenAccordionIndices([openAccordionIndices[0]]);
                      }
                    }}
                  />
                  <span>{ui.exclusiveLabel}</span>
                </label>
                <p className="meta" style={{ margin: 0 }}>{ui.exclusiveHint}</p>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={config.smoothAnimation}
                    onChange={(e) => updateConfig({ smoothAnimation: e.target.checked })}
                  />
                  <span>{ui.smoothAnimLabel}</span>
                </label>

                <label>
                  {ui.defaultOpenLabel}
                  <select
                    value={config.defaultOpenIndex}
                    onChange={(e) => handleDefaultOpenChange(Number(e.target.value))}
                  >
                    <option value={-1}>{ui.defaultOpenNone}</option>
                    {config.items.map((item, idx) => (
                      <option key={item.id} value={idx}>
                        {ui.defaultOpenItemPrefix} {idx + 1}: {item.title || `#${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="pair">
                  <label>
                    {ui.iconStyleLabel}
                    <select
                      value={config.iconStyle}
                      onChange={(e) => updateConfig({ iconStyle: e.target.value as AccordionIconStyle })}
                    >
                      {ICON_STYLE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {ui[opt.key]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {ui.iconPositionLabel}
                    <select
                      value={config.iconPosition}
                      onChange={(e) => updateConfig({ iconPosition: e.target.value as IconPosition })}
                    >
                      <option value="end">{ui.positionEnd}</option>
                      <option value="start">{ui.positionStart}</option>
                    </select>
                  </label>
                </div>
              </div>
            ) : (
              <div className="stack">
                <div>
                  <span className="field-title" style={{ marginBottom: 8 }}>{ui.tabStyleLabel}</span>
                  <div className="pair">
                    {TAB_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={config.tabStyle === opt.id ? 'btn primary' : 'btn'}
                        aria-pressed={config.tabStyle === opt.id}
                        onClick={() => updateConfig({ tabStyle: opt.id })}
                        style={{ minHeight: 40 }}
                      >
                        {ui[opt.key]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pair">
                  <label>
                    {ui.tabOrientationLabel}
                    <select
                      value={config.tabOrientation}
                      onChange={(e) => updateConfig({ tabOrientation: e.target.value as TabOrientation })}
                    >
                      <option value="horizontal">{ui.orientationHorizontal}</option>
                      <option value="vertical">{ui.orientationVertical}</option>
                    </select>
                  </label>
                  <label>
                    {ui.tabWidthLabel}
                    <select
                      value={config.tabWidth}
                      onChange={(e) => updateConfig({ tabWidth: e.target.value as TabWidth })}
                      disabled={config.tabOrientation === 'vertical'}
                    >
                      <option value="auto">{ui.widthAuto}</option>
                      <option value="full">{ui.widthFull}</option>
                    </select>
                  </label>
                </div>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={config.fadeIn}
                    onChange={(e) => updateConfig({ fadeIn: e.target.checked })}
                  />
                  <span>{ui.fadeInLabel}</span>
                </label>
              </div>
            )}
          </section>

          {/* Design Tokens & Theme Controls */}
          <section className="panel stack" aria-label={ui.designGroup}>
            <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <IconPalette size={18} aria-hidden />
              {ui.designGroup}
            </h2>

            <div>
              <span className="field-title" style={{ marginBottom: 8 }}>{ui.paletteLabel}</span>
              <div className="pair">
                {PALETTE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="btn"
                    aria-pressed={config.paletteId === preset.id}
                    onClick={() => applyPalette(preset)}
                    style={{ justifyContent: 'flex-start', minHeight: 42 }}
                  >
                    <span
                      aria-hidden
                      style={{
                        inlineSize: 16,
                        blockSize: 16,
                        borderRadius: 999,
                        background: `linear-gradient(135deg, ${preset.accent} 50%, ${preset.surface} 50%)`,
                        border: `1px solid ${preset.border}`,
                        flexShrink: 0,
                      }}
                    />
                    <span>{ui[PALETTE_LABEL_KEYS[preset.id]]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pair">
              <label>
                {ui.accentLabel}
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <input
                    type="color"
                    aria-label={ui.accentLabel}
                    value={normalizeHex6(config.accent, '#1d4ed8')}
                    onChange={(e) => handleColorPicker('accent', e.target.value, setAccentInput)}
                    style={{ inlineSize: 44, blockSize: 40, flexShrink: 0 }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.accentHexLabel}
                    value={accentInput}
                    onChange={(e) => handleColorInput('accent', e.target.value, setAccentInput)}
                    aria-invalid={!accentValid}
                  />
                </div>
              </label>

              <label>
                {ui.surfaceLabel}
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <input
                    type="color"
                    aria-label={ui.surfaceLabel}
                    value={normalizeHex6(config.surface, '#ffffff')}
                    onChange={(e) => handleColorPicker('surface', e.target.value, setSurfaceInput)}
                    style={{ inlineSize: 44, blockSize: 40, flexShrink: 0 }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.surfaceHexLabel}
                    value={surfaceInput}
                    onChange={(e) => handleColorInput('surface', e.target.value, setSurfaceInput)}
                    aria-invalid={!surfaceValid}
                  />
                </div>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.borderLabel}
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <input
                    type="color"
                    aria-label={ui.borderLabel}
                    value={normalizeHex6(config.border, '#d9e2ec')}
                    onChange={(e) => handleColorPicker('border', e.target.value, setBorderInput)}
                    style={{ inlineSize: 44, blockSize: 40, flexShrink: 0 }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.borderHexLabel}
                    value={borderInput}
                    onChange={(e) => handleColorInput('border', e.target.value, setBorderInput)}
                    aria-invalid={!borderValid}
                  />
                </div>
              </label>

              <label>
                {ui.textLabel}
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <input
                    type="color"
                    aria-label={ui.textLabel}
                    value={normalizeHex6(config.text, '#102a43')}
                    onChange={(e) => handleColorPicker('text', e.target.value, setTextInput)}
                    style={{ inlineSize: 44, blockSize: 40, flexShrink: 0 }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    aria-label={ui.textHexLabel}
                    value={textInput}
                    onChange={(e) => handleColorInput('text', e.target.value, setTextInput)}
                    aria-invalid={!textValid}
                  />
                </div>
              </label>
            </div>

            {(!accentValid || !surfaceValid || !borderValid || !textValid) && (
              <p role="alert" style={{ margin: 0, fontSize: 13 }}>
                {ui.errorHexColor}
              </p>
            )}

            <div className="pair">
              <Range
                label={ui.radiusLabel}
                value={config.radius}
                min={BOUNDS.minRadius}
                max={BOUNDS.maxRadius}
                step={1}
                unit="px"
                onChange={(radius) => updateConfig({ radius })}
              />
              <Range
                label={ui.gapLabel}
                value={config.gap}
                min={BOUNDS.minGap}
                max={BOUNDS.maxGap}
                step={1}
                unit="px"
                onChange={(gap) => updateConfig({ gap })}
              />
            </div>

            <div className="pair">
              <Range
                label={ui.fontScaleLabel}
                value={Number(config.fontScale.toFixed(2))}
                min={BOUNDS.minFontScale}
                max={BOUNDS.maxFontScale}
                step={0.05}
                unit="rem"
                onChange={(fontScale) => updateConfig({ fontScale })}
              />
              <label>
                {ui.densityLabel}
                <select
                  value={config.density}
                  onChange={(e) => updateConfig({ density: e.target.value as PaddingDensity })}
                >
                  {DENSITY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {ui[opt.key]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              {ui.prefixLabel}
              <input
                type="text"
                dir="ltr"
                value={prefixInput}
                placeholder={ui.prefixPlaceholder}
                maxLength={BOUNDS.maxPrefixLength}
                onChange={(e) => handlePrefixChange(e.target.value)}
                aria-invalid={!prefixValid}
              />
            </label>
            {!prefixValid && (
              <p role="alert" style={{ margin: 0, fontSize: 13 }}>
                {ui.errorPrefix}
              </p>
            )}

            <label className="check">
              <input
                type="checkbox"
                checked={config.reducedMotion}
                onChange={(e) => updateConfig({ reducedMotion: e.target.checked })}
              />
              <span>{ui.reducedMotionLabel}</span>
            </label>
          </section>

          {/* Items Manager */}
          <section className="panel stack" aria-label={ui.itemsGroup}>
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <h2 className="field-title" style={{ margin: 0 }}>
                {ui.itemsGroup} ({config.items.length} / {BOUNDS.maxItems} {ui.itemsCountSuffix})
              </h2>
              <button
                type="button"
                className="btn"
                onClick={handleAddItem}
                disabled={config.items.length >= BOUNDS.maxItems}
                style={{ minHeight: 38, paddingBlock: 6, paddingInline: 12 }}
              >
                <IconPlus size={16} aria-hidden />
                {ui.addItem}
              </button>
            </div>

            <div>
              <span className="meta" style={{ display: 'block', marginBottom: 6 }}>{ui.contentPresetLabel}</span>
              <div className="actions" style={{ gap: 8, flexWrap: 'wrap' }}>
                {CONTENT_PRESET_OPTIONS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="btn"
                    aria-pressed={activeContentPreset === preset.id}
                    onClick={() => handleLoadContentPreset(preset.id)}
                    style={{ minHeight: 36, paddingBlock: 5, paddingInline: 11, fontSize: 13 }}
                  >
                    {ui[preset.key]}
                  </button>
                ))}
              </div>
            </div>

            {errors.some((err) => err.field === 'items') && (
              <p role="alert" style={{ margin: 0, fontSize: 13 }}>
                {ui.errorItemsBounds}
              </p>
            )}

            <div className="stack" style={{ gap: 12 }}>
              {config.items.map((item, idx) => (
                <div
                  key={item.id}
                  style={{
                    background: 'white',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span className="meta">#{idx + 1}</span>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.moveUp} ${idx + 1}`}
                        disabled={idx === 0}
                        onClick={() => handleMoveItem(idx, -1)}
                        style={{ minHeight: 32, minWidth: 32, padding: 4 }}
                      >
                        <IconArrowUp size={15} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.moveDown} ${idx + 1}`}
                        disabled={idx === config.items.length - 1}
                        onClick={() => handleMoveItem(idx, 1)}
                        style={{ minHeight: 32, minWidth: 32, padding: 4 }}
                      >
                        <IconArrowDown size={15} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeItem} ${idx + 1}`}
                        disabled={config.items.length <= BOUNDS.minItems}
                        onClick={() => handleRemoveItem(idx)}
                        style={{ minHeight: 32, minWidth: 32, padding: 4 }}
                      >
                        <IconTrash size={15} aria-hidden />
                      </button>
                    </div>
                  </div>
                  <label style={{ fontSize: 13 }}>
                    {ui.itemTitleLabel}
                    <input
                      type="text"
                      value={item.title}
                      maxLength={BOUNDS.maxTitleLength}
                      placeholder={ui.itemTitlePlaceholder}
                      onChange={(e) => handleUpdateItem(idx, { title: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13 }}>
                    {ui.itemBodyLabel}
                    <textarea
                      rows={2}
                      value={item.body}
                      maxLength={BOUNDS.maxBodyLength}
                      placeholder={ui.itemBodyPlaceholder}
                      onChange={(e) => handleUpdateItem(idx, { body: e.target.value })}
                      style={{ minHeight: 68 }}
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Live Preview, WCAG Check & Output Code */}
        <div className="stack">
          {/* Interactive Live Preview */}
          <section className="panel stack" aria-label={ui.previewGroup}>
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <IconEye size={18} aria-hidden />
                {ui.previewGroup}
              </h2>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className="meta" style={{ paddingBlock: 2, paddingInline: 8, background: 'white', border: '1px solid var(--border)', borderRadius: 999 }}>
                  {ui.previewZeroJsBadge}
                </span>
                <span className="meta" style={{ paddingBlock: 2, paddingInline: 8, background: 'white', border: '1px solid var(--border)', borderRadius: 999 }}>
                  {ui.previewRtlBadge}
                </span>
              </div>
            </div>
            <p className="meta" style={{ margin: 0 }}>{ui.previewHint}</p>

            <div
              style={{
                background: previewBg,
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: 20,
                overflow: 'hidden',
              }}
            >
              {config.mode === 'accordion' ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: config.gap,
                    color: previewText,
                    fontSize: `${config.fontScale.toFixed(2)}rem`,
                    lineHeight: 1.55,
                  }}
                >
                  {config.items.map((item, idx) => {
                    const isOpen = openAccordionIndices.includes(idx);
                    return (
                      <details
                        key={item.id}
                        open={isOpen}
                        style={{
                          background: previewSurface,
                          border: `1px solid ${isOpen ? previewAccent : previewBorder}`,
                          borderRadius: config.radius,
                          overflow: 'hidden',
                          transition: 'border-color 0.2s ease',
                        }}
                      >
                        <summary
                          onClick={(e) => {
                            e.preventDefault();
                            handleToggleAccordionItem(idx);
                          }}
                          style={{
                            listStyle: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent:
                              config.iconPosition === 'start' ? 'flex-start' : 'space-between',
                            gap: 12,
                            paddingBlock: densitySpec.padBlock,
                            paddingInline: densitySpec.padInline,
                            fontWeight: 600,
                            color: isOpen ? previewAccent : previewText,
                            cursor: 'pointer',
                            userSelect: 'none',
                          }}
                        >
                          {config.iconPosition === 'start' && renderPreviewIndicator(isOpen)}
                          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                            {item.title || `#${idx + 1}`}
                          </span>
                          {config.iconPosition === 'end' && renderPreviewIndicator(isOpen)}
                        </summary>
                        <div
                          style={{
                            paddingBlockStart: 0,
                            paddingBlockEnd: densitySpec.padBlock,
                            paddingInline: densitySpec.padInline,
                            color: previewMuted,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          <p style={{ margin: 0 }}>{item.body}</p>
                        </div>
                      </details>
                    );
                  })}
                </div>
              ) : (
                <div
                  style={{
                    position: 'relative',
                    color: previewText,
                    fontSize: `${config.fontScale.toFixed(2)}rem`,
                    lineHeight: 1.55,
                    display: previewIsVertical ? 'grid' : 'flex',
                    gridTemplateColumns: previewIsVertical
                      ? 'minmax(120px, 180px) minmax(0, 1fr)'
                      : undefined,
                    flexDirection: previewIsVertical ? undefined : 'column',
                    gap: config.tabStyle === 'boxed' && !previewIsVertical ? 0 : config.gap,
                    alignItems: previewIsVertical ? 'start' : undefined,
                  }}
                >
                  <div
                    role="tablist"
                    style={{
                      display: 'flex',
                      flexDirection: previewIsVertical ? 'column' : 'row',
                      flexWrap: previewIsVertical ? 'nowrap' : 'wrap',
                      gap: config.tabStyle === 'pill' ? 8 : 4,
                      padding: config.tabStyle === 'segmented' ? 4 : 0,
                      background:
                        config.tabStyle === 'segmented' ? previewBg : 'transparent',
                      border:
                        config.tabStyle === 'segmented'
                          ? `1px solid ${previewBorder}`
                          : undefined,
                      borderRadius:
                        config.tabStyle === 'segmented' ? config.radius : undefined,
                      borderBlockEnd:
                        config.tabStyle === 'underline' && !previewIsVertical
                          ? `1px solid ${previewBorder}`
                          : undefined,
                      borderInlineEnd:
                        config.tabStyle === 'underline' && previewIsVertical
                          ? `1px solid ${previewBorder}`
                          : undefined,
                      marginBlockEnd:
                        config.tabStyle === 'boxed' && !previewIsVertical ? -1 : 0,
                      marginInlineEnd:
                        config.tabStyle === 'boxed' && previewIsVertical ? -1 : 0,
                      position: 'relative',
                      zIndex: 1,
                    }}
                  >
                    {config.items.map((item, idx) => {
                      const active = idx === Math.min(activeTabIndex, config.items.length - 1);
                      const tabStyleObj: CSSProperties = {
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: previewIsVertical ? 'flex-start' : 'center',
                        paddingBlock: densitySpec.tabPadBlock,
                        paddingInline: densitySpec.tabPadInline,
                        fontWeight: active ? 650 : 550,
                        cursor: 'pointer',
                        userSelect: 'none',
                        flex: config.tabWidth === 'full' && !previewIsVertical ? '1 1 0' : undefined,
                        textAlign: config.tabWidth === 'full' && !previewIsVertical ? 'center' : undefined,
                        inlineSize: previewIsVertical ? '100%' : undefined,
                        transition: 'background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease',
                        overflowWrap: 'anywhere',
                      };

                      if (config.tabStyle === 'pill') {
                        tabStyleObj.borderRadius = 999;
                        tabStyleObj.background = active ? previewAccent : previewSurface;
                        tabStyleObj.color = active ? onAccentHex : previewMuted;
                        tabStyleObj.border = active ? `1px solid ${previewAccent}` : `1px solid ${previewBorder}`;
                      } else if (config.tabStyle === 'segmented') {
                        tabStyleObj.borderRadius = Math.max(0, config.radius - 3);
                        tabStyleObj.background = active ? previewSurface : 'transparent';
                        tabStyleObj.color = active ? previewText : previewMuted;
                        tabStyleObj.boxShadow = active
                          ? '0 1px 3px rgba(15, 23, 42, 0.16)'
                          : 'none';
                      } else if (config.tabStyle === 'underline') {
                        tabStyleObj.color = active ? previewAccent : previewMuted;
                        tabStyleObj.background = 'transparent';
                        if (previewIsVertical) {
                          tabStyleObj.borderInlineEnd = active
                            ? `2px solid ${previewAccent}`
                            : '2px solid transparent';
                          tabStyleObj.marginInlineEnd = -1;
                        } else {
                          tabStyleObj.borderBlockEnd = active
                            ? `2px solid ${previewAccent}`
                            : '2px solid transparent';
                          tabStyleObj.marginBlockEnd = -1;
                        }
                      } else {
                        tabStyleObj.border = active
                          ? `1px solid ${previewBorder}`
                          : '1px solid transparent';
                        tabStyleObj.background = active ? previewSurface : 'transparent';
                        tabStyleObj.color = active ? previewAccent : previewMuted;
                        if (previewIsVertical) {
                          tabStyleObj.borderInlineEndColor = active
                            ? previewSurface
                            : 'transparent';
                          tabStyleObj.borderStartStartRadius = config.radius;
                          tabStyleObj.borderEndStartRadius = config.radius;
                        } else {
                          tabStyleObj.borderBlockEndColor = active
                            ? previewSurface
                            : 'transparent';
                          tabStyleObj.borderStartStartRadius = config.radius;
                          tabStyleObj.borderStartEndRadius = config.radius;
                        }
                      }

                      return (
                        <label
                          key={item.id}
                          role="tab"
                          aria-selected={active}
                          style={tabStyleObj}
                        >
                          <input
                            type="radio"
                            name={`preview-tabs-${safePrefix}`}
                            checked={active}
                            onChange={() => setActiveTabIndex(idx)}
                            style={{
                              position: 'absolute',
                              inlineSize: 1,
                              blockSize: 1,
                              opacity: 0,
                              pointerEvents: 'none',
                              margin: 0,
                            }}
                          />
                          <span>{item.title || `#${idx + 1}`}</span>
                        </label>
                      );
                    })}
                  </div>

                  <div
                    role="tabpanel"
                    style={{
                      background: previewSurface,
                      border: `1px solid ${previewBorder}`,
                      borderRadius: config.radius,
                      paddingBlock: densitySpec.padBlock,
                      paddingInline: densitySpec.padInline,
                      color: previewMuted,
                      minInlineSize: 0,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    <p style={{ margin: 0 }}>
                      {config.items[Math.min(activeTabIndex, config.items.length - 1)]?.body}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* WCAG Contrast Indicator */}
          <section className="panel stack" aria-label={ui.contrastGroup}>
            <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <IconContrast size={18} aria-hidden />
              {ui.contrastGroup}
            </h2>
            <div className="table-scroll">
              <table>
                <tbody>
                  {[
                    { key: 'contrastAccentOnSurface', check: output.contrast.accentOnSurface },
                    { key: 'contrastOnAccent', check: output.contrast.onAccent },
                    { key: 'contrastBodyOnSurface', check: output.contrast.bodyOnSurface },
                  ].map(({ key, check }) => (
                    <tr key={key}>
                      <td>{ui[key]}</td>
                      <td>
                        <span
                          dir="ltr"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'var(--mono)', fontSize: 13 }}
                        >
                          <span
                            aria-hidden
                            style={{
                              inlineSize: 16,
                              blockSize: 16,
                              borderRadius: 4,
                              background: check.bg,
                              border: '1px solid var(--border)',
                              display: 'inline-grid',
                              placeItems: 'center',
                              color: check.fg,
                              fontSize: 10,
                              fontWeight: 700,
                            }}
                          >
                            A
                          </span>
                          {formatRatio(lang, check.ratio)}
                        </span>
                      </td>
                      <td style={{ textAlign: 'end' }}>
                        <span style={getWcagBadgeStyle(check.level)}>
                          {renderBadgeIcon(check.level)}
                          {ui[WCAG_LABEL_KEYS[check.level]]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {contrastAllPass ? ui.contrastPassNote : ui.contrastWarnNote}
            </p>
          </section>

          {/* Byte & Gzip Estimates */}
          <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))' }}>
            <div className="panel" style={{ padding: 14 }}>
              <span className="meta" style={{ display: 'block' }}>{ui.statHtmlSize}</span>
              <strong dir="ltr" style={{ fontSize: 19 }}>
                {formatNumber(lang, output.metrics.htmlBytes)} {ui.bytesUnit}
              </strong>
              <span className="meta" style={{ display: 'block', fontSize: 12 }}>
                {ui.statGzipPrefix}: ~{formatNumber(lang, output.metrics.htmlGzipBytes)} {ui.bytesUnit}
              </span>
            </div>
            <div className="panel" style={{ padding: 14 }}>
              <span className="meta" style={{ display: 'block' }}>{ui.statCssSize}</span>
              <strong dir="ltr" style={{ fontSize: 19 }}>
                {formatNumber(lang, output.metrics.cssBytes)} {ui.bytesUnit}
              </strong>
              <span className="meta" style={{ display: 'block', fontSize: 12 }}>
                {ui.statGzipPrefix}: ~{formatNumber(lang, output.metrics.cssGzipBytes)} {ui.bytesUnit}
              </span>
            </div>
            <div className="panel" style={{ padding: 14 }}>
              <span className="meta" style={{ display: 'block' }}>{ui.statCombinedSize}</span>
              <strong dir="ltr" style={{ fontSize: 19 }}>
                {formatNumber(lang, output.metrics.combinedBytes)} {ui.bytesUnit}
              </strong>
              <span className="meta" style={{ display: 'block', fontSize: 12 }}>
                {ui.statGzipPrefix}: ~{formatNumber(lang, output.metrics.combinedGzipBytes)} {ui.bytesUnit}
              </span>
            </div>
          </div>

          {/* Generated Code Tabs */}
          <section className="panel stack" aria-label={ui.outputGroup}>
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <h2 className="field-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <IconCode size={18} aria-hidden />
                {ui.outputGroup}
              </h2>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {CODE_TAB_OPTIONS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={codeTab === tab.id ? 'btn primary' : 'btn'}
                    aria-pressed={codeTab === tab.id}
                    onClick={() => setCodeTab(tab.id)}
                    style={{ minHeight: 38, paddingBlock: 6, paddingInline: 12 }}
                  >
                    {ui[tab.key]}
                  </button>
                ))}
              </div>
            </div>

            <pre
              className="output"
              dir="ltr"
              style={{ maxHeight: 380, overflow: 'auto', margin: 0, fontSize: 13 }}
            >
              <code>{activeCode}</code>
            </pre>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={activeCode} common={common}>
                {ui.copyCode}
              </Copy>
              <Download
                common={common}
                text={downloadCodeText}
                name={downloadCodeName}
                type={downloadMime}
              />
              {codeTab !== 'css' && (
                <Download
                  common={common}
                  text={output.css}
                  name={downloadCssName}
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
