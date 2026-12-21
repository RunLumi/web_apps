import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconCode,
  IconDownload,
  IconInfoCircle,
  IconPalette,
  IconRefresh,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BG_PRESET_ORDER,
  BG_PRESETS,
  BOUNDS,
  buildStyledSvgCard,
  buildTexDocument,
  computeCardLayout,
  countLatexStats,
  DEFAULT_PRESET_ID,
  DEFAULT_STYLE,
  getPresetById,
  insertAtCursor,
  isValidHexColor,
  LATEX_PRESETS,
  latexToReadableUnicode,
  lintLatex,
  normalizeHexColor,
  PRESET_CATEGORY_LABEL_KEYS,
  PRESET_CATEGORY_ORDER,
  sanitizeFilename,
  SYMBOL_GROUPS,
  validateOptions,
  wrapMarkdown,
  type BgPresetId,
  type ExportStyleOptions,
  type LintIssueCode,
  type PresetCategoryId,
  type SymbolGroupId,
  type SymbolItem,
} from './latexPresets';

type KatexRenderOptions = {
  displayMode?: boolean;
  throwOnError?: boolean;
  errorColor?: string;
  strict?: 'ignore' | 'warn' | 'error';
  trust?: boolean;
  output?: 'html' | 'mathml' | 'htmlAndMathml';
};

type KatexLike = {
  render: (expression: string, baseNode: HTMLElement, options?: KatexRenderOptions) => void;
};

type PreviewStatus = 'loading' | 'ready' | 'syntax-warn' | 'fallback';

const LINT_CODE_KEYS: Record<LintIssueCode, string> = {
  'unclosed-brace': 'lintUnclosedBrace',
  'extra-brace': 'lintExtraBrace',
  'unmatched-left': 'lintUnmatchedLeft',
  'unmatched-right': 'lintUnmatchedRight',
  'unclosed-env': 'lintUnclosedEnv',
  'mismatched-env': 'lintMismatchedEnv',
  'extra-end': 'lintExtraEnd',
  'odd-dollar': 'lintOddDollar',
};

const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), ' +
    'linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), ' +
    'linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), ' +
    'linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;

  const defaultPreset = useMemo(() => getPresetById(DEFAULT_PRESET_ID), []);
  const [activeCategory, setActiveCategory] = useState<'all' | PresetCategoryId>('all');
  const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);
  const [latex, setLatex] = useState<string>(defaultPreset.latex);
  const [style, setStyle] = useState<ExportStyleOptions>(DEFAULT_STYLE);
  const [textHexInput, setTextHexInput] = useState<string>(DEFAULT_STYLE.textColor);
  const [bgHexInput, setBgHexInput] = useState<string>(DEFAULT_STYLE.bgColor);
  const [filenameStem, setFilenameStem] = useState<string>('equation');
  const [activeSymGroup, setActiveSymGroup] = useState<SymbolGroupId>('structures');
  const [showMathml, setShowMathml] = useState<boolean>(false);

  const [katexEngine, setKatexEngine] = useState<KatexLike | null>(null);
  const [previewStatus, setPreviewStatus] = useState<PreviewStatus>('loading');
  const [mathml, setMathml] = useState<string>('');
  const [exportNotice, setExportNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const mod = (await import('katex')) as unknown as {
          default?: KatexLike;
        } & Partial<KatexLike>;
        const candidate =
          mod && typeof mod.render === 'function'
            ? (mod as KatexLike)
            : mod?.default && typeof mod.default.render === 'function'
              ? mod.default
              : null;
        if (!active) return;
        if (candidate) {
          setKatexEngine(candidate);
        } else {
          setPreviewStatus('fallback');
        }
      } catch {
        if (active) setPreviewStatus('fallback');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const visiblePresets = useMemo(
    () =>
      activeCategory === 'all'
        ? LATEX_PRESETS
        : LATEX_PRESETS.filter((preset) => preset.category === activeCategory),
    [activeCategory],
  );

  const activeGroupSpec = useMemo(
    () => SYMBOL_GROUPS.find((group) => group.id === activeSymGroup) ?? SYMBOL_GROUPS[0],
    [activeSymGroup],
  );

  const validationErrors = useMemo(() => validateOptions(latex, style), [latex, style]);
  const isValid = validationErrors.length === 0;
  const lintIssues = useMemo(() => lintLatex(latex), [latex]);
  const stats = useMemo(() => countLatexStats(latex), [latex]);
  const markdownSnippet = useMemo(
    () => (latex.trim() ? wrapMarkdown(latex, style.displayMode) : ''),
    [latex, style.displayMode],
  );
  const texDocument = useMemo(
    () => (latex.trim() ? buildTexDocument(latex, style.displayMode, ui.libraryHeading) : ''),
    [latex, style.displayMode, ui.libraryHeading],
  );
  const readableFallback = useMemo(() => latexToReadableUnicode(latex), [latex]);

  const effectiveTextColor = normalizeHexColor(style.textColor, DEFAULT_STYLE.textColor);
  const effectiveBgColor = normalizeHexColor(style.bgColor, DEFAULT_STYLE.bgColor);
  const isTransparent = style.bgPreset === 'transparent';
  const safeFileStem = sanitizeFilename(filenameStem);

  const cardLayout = useMemo(
    () =>
      computeCardLayout({
        latex: latex.trim(),
        displayMode: style.displayMode,
        scale: style.scale,
        padding: style.padding,
        textColor: effectiveTextColor,
        bgColor: effectiveBgColor,
        transparent: isTransparent,
        showCaption: style.showCaption,
        ariaLabel: ui.previewAria,
      }),
    [
      latex,
      style.displayMode,
      style.scale,
      style.padding,
      style.showCaption,
      effectiveTextColor,
      effectiveBgColor,
      isTransparent,
      ui.previewAria,
    ],
  );

  useEffect(() => {
    const container = previewContainerRef.current;
    if (!container) return;

    if (!latex.trim()) {
      container.replaceChildren();
      setMathml('');
      if (katexEngine) setPreviewStatus('ready');
      return;
    }

    if (!katexEngine) {
      setMathml('');
      return;
    }

    try {
      katexEngine.render(latex, container, {
        displayMode: style.displayMode,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
        output: 'mathml',
      });
      const hasErrorNode = Boolean(container.querySelector('.katex-error'));
      const mathEl = container.querySelector('math');
      setMathml(mathEl ? mathEl.outerHTML : '');
      setPreviewStatus(hasErrorNode ? 'syntax-warn' : 'ready');
    } catch {
      container.replaceChildren();
      setMathml('');
      setPreviewStatus('fallback');
    }
  }, [katexEngine, latex, style.displayMode]);

  useEffect(() => {
    if (!exportNotice) return;
    const id = setTimeout(() => setExportNotice(null), 3500);
    return () => clearTimeout(id);
  }, [exportNotice]);

  const applyPreset = (presetId: string) => {
    const preset = getPresetById(presetId);
    setActivePresetId(preset.id);
    setLatex(preset.latex);
    setStyle((prev) => ({ ...prev, displayMode: preset.displayMode }));
    setFilenameStem(preset.id);
    setExportNotice(null);
  };

  const resetDefaults = () => {
    setActiveCategory('all');
    setActivePresetId(defaultPreset.id);
    setLatex(defaultPreset.latex);
    setStyle(DEFAULT_STYLE);
    setTextHexInput(DEFAULT_STYLE.textColor);
    setBgHexInput(DEFAULT_STYLE.bgColor);
    setFilenameStem('equation');
    setExportNotice(null);
  };

  const selectBgPreset = (presetId: BgPresetId) => {
    const spec = BG_PRESETS[presetId];
    if (presetId === 'custom') {
      setStyle((prev) => ({ ...prev, bgPreset: 'custom' }));
      return;
    }
    setStyle((prev) => ({
      ...prev,
      bgPreset: presetId,
      textColor: spec.textColor,
      bgColor: spec.bgColor,
    }));
    setTextHexInput(spec.textColor);
    setBgHexInput(spec.bgColor);
  };

  const handleTextHexChange = (value: string) => {
    setTextHexInput(value);
    setStyle((prev) => ({ ...prev, bgPreset: 'custom', textColor: value }));
  };

  const handleBgHexChange = (value: string) => {
    setBgHexInput(value);
    setStyle((prev) => ({ ...prev, bgPreset: 'custom', bgColor: value }));
  };

  const handleInsertSymbol = (symbol: SymbolItem) => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : latex.length;
    const end = el ? el.selectionEnd : latex.length;
    const next = insertAtCursor(latex, start, end, symbol.snippet, symbol.cursorOffset);
    setActivePresetId('');
    setLatex(next.text);
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (!textareaRef.current) return;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(next.caret, next.caret);
      });
    }
  };

  const handleDownloadSvg = () => {
    if (!isValid) return;
    const svgText = buildStyledSvgCard({
      latex,
      displayMode: style.displayMode,
      scale: style.scale,
      padding: style.padding,
      textColor: effectiveTextColor,
      bgColor: effectiveBgColor,
      transparent: isTransparent,
      showCaption: style.showCaption,
      ariaLabel: ui.previewAria,
    });
    triggerBlobDownload(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }), `${safeFileStem}.svg`);
    setExportNotice({ kind: 'ok', text: ui.exportSvgSuccess });
  };

  const handleDownloadPng = () => {
    if (!isValid) return;
    try {
      const dpr = 2;
      const canvas = document.createElement('canvas');
      canvas.width = cardLayout.width * dpr;
      canvas.height = cardLayout.height * dpr;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setExportNotice({ kind: 'err', text: ui.exportPngFailed });
        return;
      }

      ctx.scale(dpr, dpr);
      if (!isTransparent) {
        const radius = Math.min(20, Math.max(8, Math.round(cardLayout.padding * 0.45)));
        drawRoundedRect(ctx, 0.5, 0.5, cardLayout.width - 1, cardLayout.height - 1, radius);
        ctx.fillStyle = effectiveBgColor;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = effectiveTextColor;
        ctx.globalAlpha = 0.14;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = effectiveTextColor;
      ctx.font = `${cardLayout.fontSize}px "Cambria Math", "STIX Two Math", "Latin Modern Math", "Times New Roman", Georgia, serif`;
      ctx.textAlign = style.displayMode ? 'center' : 'left';
      ctx.textBaseline = 'alphabetic';

      const anchorX = style.displayMode ? Math.round(cardLayout.width / 2) : cardLayout.padding;
      const startY = cardLayout.padding + Math.round(cardLayout.fontSize * 0.96);

      cardLayout.mathLines.forEach((line, idx) => {
        ctx.fillText(line, anchorX, startY + idx * cardLayout.lineHeight);
      });

      if (cardLayout.captionText) {
        ctx.globalAlpha = 0.58;
        ctx.font = `${cardLayout.captionFontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
        ctx.fillText(cardLayout.captionText, anchorX, cardLayout.height - cardLayout.padding);
        ctx.globalAlpha = 1;
      }

      canvas.toBlob((blob) => {
        if (!blob) {
          setExportNotice({ kind: 'err', text: ui.exportPngFailed });
          return;
        }
        triggerBlobDownload(blob, `${safeFileStem}.png`);
        setExportNotice({ kind: 'ok', text: ui.exportPngSuccess });
      }, 'image/png');
    } catch {
      setExportNotice({ kind: 'err', text: ui.exportPngFailed });
    }
  };

  const previewSurfaceStyle = useMemo(() => {
    const base = {
      padding: `${style.padding}px`,
      borderRadius: '0.75rem',
      border: `1px solid ${isTransparent ? BG_PRESETS.transparent.borderColor : 'rgba(125,125,125,0.28)'}`,
      color: effectiveTextColor,
      overflowX: 'auto' as const,
      minHeight: '148px',
      display: 'flex',
      flexDirection: 'column' as const,
      justifyContent: 'center',
      alignItems: style.displayMode ? 'center' : 'flex-start',
      direction: 'ltr' as const,
      maxWidth: '100%',
    };
    if (isTransparent) {
      return { ...base, ...CHECKERBOARD_STYLE };
    }
    return { ...base, backgroundColor: effectiveBgColor };
  }, [style.padding, style.displayMode, isTransparent, effectiveBgColor, effectiveTextColor]);

  const statusColor =
    previewStatus === 'ready'
      ? 'var(--ok, #16a34a)'
      : previewStatus === 'syntax-warn'
        ? 'var(--warn, #d97706)'
        : 'var(--muted, #64748b)';

  const statusText =
    previewStatus === 'ready'
      ? ui.statusReady
      : previewStatus === 'syntax-warn'
        ? ui.statusSyntaxWarn
        : previewStatus === 'fallback'
          ? ui.statusFallback
          : ui.statusLoading;

  return (
    <div className="stack" dir={dir}>
      {/* Preset Formula Library */}
      <section className="panel stack">
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.65rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconSparkles size={19} aria-hidden />
            {ui.libraryHeading}
          </h2>
          <div role="tablist" aria-label={ui.libraryHeading} className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'all'}
              className={`btn ${activeCategory === 'all' ? 'primary' : ''}`}
              onClick={() => setActiveCategory('all')}
            >
              {ui.catAll}
            </button>
            {PRESET_CATEGORY_ORDER.map((catId) => (
              <button
                key={catId}
                type="button"
                role="tab"
                aria-selected={activeCategory === catId}
                className={`btn ${activeCategory === catId ? 'primary' : ''}`}
                onClick={() => setActiveCategory(catId)}
              >
                {ui[PRESET_CATEGORY_LABEL_KEYS[catId]]}
              </button>
            ))}
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
          {visiblePresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`btn ${activePresetId === preset.id ? 'primary' : ''}`}
              aria-pressed={activePresetId === preset.id}
              onClick={() => applyPreset(preset.id)}
            >
              {ui[preset.labelKey]}
            </button>
          ))}
        </div>
      </section>

      {validationErrors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.fixErrorsTitle}</strong>
          </div>
          <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
            {validationErrors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Split Studio */}
      <div className="split">
        {/* Left: Editor & Quick Symbol Palette */}
        <div className="stack">
          <section className="panel stack">
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconCode size={19} aria-hidden />
                {ui.editorHeading}
              </h2>
              <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setActivePresetId('');
                    setLatex('');
                  }}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clearBtn}
                </button>
                <button type="button" className="btn" onClick={resetDefaults}>
                  <IconRefresh size={16} aria-hidden />
                  {ui.resetBtn}
                </button>
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="meta">{ui.modeLabel}</span>
              <div className="actions" style={{ gap: '0.35rem' }}>
                <button
                  type="button"
                  className={`btn ${style.displayMode ? 'primary' : ''}`}
                  aria-pressed={style.displayMode}
                  onClick={() => setStyle((prev) => ({ ...prev, displayMode: true }))}
                >
                  {ui.modeDisplay}
                </button>
                <button
                  type="button"
                  className={`btn ${!style.displayMode ? 'primary' : ''}`}
                  aria-pressed={!style.displayMode}
                  onClick={() => setStyle((prev) => ({ ...prev, displayMode: false }))}
                >
                  {ui.modeInline}
                </button>
              </div>
            </div>

            <label htmlFor={`${uid}-latex`} className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.latexLabel}</span>
              <textarea
                id={`${uid}-latex`}
                ref={textareaRef}
                dir="ltr"
                spellCheck={false}
                rows={5}
                value={latex}
                placeholder={ui.latexPlaceholder}
                onChange={(e) => {
                  setActivePresetId('');
                  setLatex(e.target.value);
                }}
                style={{
                  width: '100%',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                  fontSize: '0.95rem',
                  lineHeight: 1.5,
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                  resize: 'vertical',
                }}
              />
            </label>

            {/* Compact stats */}
            <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))' }}>
              <div className="stat">
                <span className="meta">{ui.statChars}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, stats.chars)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statLines}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, stats.lines)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statCommands}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, stats.commands)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statBraces}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, stats.braces)}
                </strong>
              </div>
            </div>

            {/* Live structural linter */}
            {lintIssues.length === 0 ? (
              <div
                className="row"
                style={{
                  gap: '0.45rem',
                  justifyContent: 'flex-start',
                  alignItems: 'center',
                  color: 'var(--ok, #16a34a)',
                  fontSize: '0.9rem',
                }}
              >
                <IconCircleCheck size={17} aria-hidden />
                <span>{ui.lintOk}</span>
              </div>
            ) : (
              <div
                role="status"
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.6rem',
                  border: '1px solid var(--warn, #d97706)',
                  fontSize: '0.9rem',
                }}
              >
                <div className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start', alignItems: 'center' }}>
                  <IconAlertTriangle size={17} aria-hidden />
                  <strong>{ui.lintIssuesHeading}</strong>
                </div>
                <ul style={{ margin: '0.4rem 0 0', paddingInlineStart: '1.25rem' }}>
                  {lintIssues.slice(0, 6).map((issue, idx) => (
                    <li key={`${issue.code}-${issue.line}-${issue.col}-${idx}`}>
                      <span>{ui[LINT_CODE_KEYS[issue.code]]}</span>{' '}
                      <code dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        ({ui.lintLineCol} {issue.line}, {ui.lintCol} {issue.col}: {issue.detail})
                      </code>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Quick Symbol Insertion Palette */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.25rem' }}>
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={19} aria-hidden />
                {ui.paletteHeading}
              </h2>
              <span className="meta">{ui.paletteHint}</span>
            </div>

            <div role="tablist" aria-label={ui.paletteHeading} className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
              {SYMBOL_GROUPS.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={activeSymGroup === group.id}
                  className={`btn ${activeSymGroup === group.id ? 'primary' : ''}`}
                  onClick={() => setActiveSymGroup(group.id)}
                >
                  {ui[group.labelKey]}
                </button>
              ))}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))',
                gap: '0.4rem',
              }}
            >
              {activeGroupSpec.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="btn"
                  title={item.snippet}
                  aria-label={item.snippet}
                  onClick={() => handleInsertSymbol(item)}
                  style={{
                    justifyContent: 'center',
                    fontFamily: "'Cambria Math', 'STIX Two Math', Georgia, serif",
                    fontSize: '0.98rem',
                    padding: '0.45rem 0.5rem',
                    direction: 'ltr',
                  }}
                >
                  {item.display}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Live KaTeX Preview, Theme & Exports */}
        <div className="stack">
          {/* Preview Stage */}
          <section className="panel stack">
            <div
              className="row"
              style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <h2 style={{ margin: 0 }}>{ui.previewHeading}</h2>
              <span
                className="meta"
                aria-live="polite"
                style={{ color: statusColor, fontWeight: 600 }}
              >
                {statusText}
              </span>
            </div>

            <div style={previewSurfaceStyle} aria-label={ui.previewAria}>
              <div
                ref={previewContainerRef}
                style={{
                  fontSize: `${Math.round(BOUNDS.baseFontSizePx * style.scale)}px`,
                  fontFamily: "'Cambria Math', 'STIX Two Math', 'Latin Modern Math', Georgia, serif",
                  lineHeight: 1.45,
                  direction: 'ltr',
                  display: katexEngine && previewStatus !== 'fallback' ? 'block' : 'none',
                  maxWidth: '100%',
                }}
              />

              {(!katexEngine || previewStatus === 'fallback') && latex.trim().length > 0 && (
                <pre
                  className="output"
                  dir="ltr"
                  style={{
                    margin: 0,
                    background: 'transparent',
                    border: 'none',
                    color: effectiveTextColor,
                    fontSize: `${Math.round(BOUNDS.baseFontSizePx * style.scale)}px`,
                    fontFamily: "'Cambria Math', 'STIX Two Math', Georgia, serif",
                    whiteSpace: 'pre-wrap',
                    textAlign: style.displayMode ? 'center' : 'left',
                    width: '100%',
                  }}
                >
                  {readableFallback}
                </pre>
              )}

              {style.showCaption && latex.trim().length > 0 && (
                <code
                  dir="ltr"
                  style={{
                    marginTop: '0.9rem',
                    fontSize: '0.78rem',
                    opacity: 0.62,
                    color: effectiveTextColor,
                    wordBreak: 'break-word',
                    textAlign: style.displayMode ? 'center' : 'left',
                  }}
                >
                  {latex.trim().replace(/\s+/g, ' ')}
                </code>
              )}
            </div>

            {previewStatus === 'fallback' && (
              <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
                <IconInfoCircle size={16} aria-hidden />
                <span className="meta">{ui.fallbackNotice}</span>
              </div>
            )}
          </section>

          {/* Styling & Export Controls */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconPalette size={19} aria-hidden />
              {ui.styleHeading}
            </h2>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.bgPresetLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {BG_PRESET_ORDER.map((presetId) => (
                  <button
                    key={presetId}
                    type="button"
                    className={`btn ${style.bgPreset === presetId ? 'primary' : ''}`}
                    aria-pressed={style.bgPreset === presetId}
                    onClick={() => selectBgPreset(presetId)}
                  >
                    {ui[BG_PRESETS[presetId].labelKey]}
                  </button>
                ))}
              </div>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-text-color`} className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.textColorLabel}</span>
                <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start' }}>
                  <input
                    type="color"
                    aria-label={ui.textColorLabel}
                    value={isValidHexColor(textHexInput) ? textHexInput : effectiveTextColor}
                    onChange={(e) => handleTextHexChange(e.target.value)}
                    style={{ width: '42px', height: '36px', padding: '2px', flexShrink: 0 }}
                  />
                  <input
                    id={`${uid}-text-color`}
                    type="text"
                    dir="ltr"
                    value={textHexInput}
                    onChange={(e) => handleTextHexChange(e.target.value)}
                    style={{ width: '100%', fontFamily: 'ui-monospace, monospace', direction: 'ltr' }}
                  />
                </div>
              </label>

              <label htmlFor={`${uid}-bg-color`} className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.bgColorLabel}</span>
                <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start' }}>
                  <input
                    type="color"
                    aria-label={ui.bgColorLabel}
                    disabled={isTransparent}
                    value={isValidHexColor(bgHexInput) ? bgHexInput : effectiveBgColor}
                    onChange={(e) => handleBgHexChange(e.target.value)}
                    style={{ width: '42px', height: '36px', padding: '2px', flexShrink: 0 }}
                  />
                  <input
                    id={`${uid}-bg-color`}
                    type="text"
                    dir="ltr"
                    disabled={isTransparent}
                    value={bgHexInput}
                    onChange={(e) => handleBgHexChange(e.target.value)}
                    style={{ width: '100%', fontFamily: 'ui-monospace, monospace', direction: 'ltr' }}
                  />
                </div>
              </label>
            </div>

            <div className="pair">
              <Range
                label={ui.scaleLabel}
                value={style.scale}
                min={BOUNDS.minScale}
                max={BOUNDS.maxScale}
                step={BOUNDS.scaleStep}
                unit="×"
                onChange={(v) => setStyle((prev) => ({ ...prev, scale: v }))}
              />
              <Range
                label={ui.paddingLabel}
                value={style.padding}
                min={BOUNDS.minPadding}
                max={BOUNDS.maxPadding}
                step={BOUNDS.paddingStep}
                unit={ui.paddingUnit}
                onChange={(v) => setStyle((prev) => ({ ...prev, padding: v }))}
              />
            </div>

            <div className="pair" style={{ alignItems: 'end' }}>
              <label
                className="row"
                style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center', cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={style.showCaption}
                  onChange={(e) => setStyle((prev) => ({ ...prev, showCaption: e.target.checked }))}
                />
                <span>{ui.showCaptionLabel}</span>
              </label>

              <label htmlFor={`${uid}-filename`} className="stack" style={{ gap: '0.25rem' }}>
                <span className="meta">{ui.filenameLabel}</span>
                <input
                  id={`${uid}-filename`}
                  type="text"
                  dir="ltr"
                  value={filenameStem}
                  placeholder={ui.filenamePlaceholder}
                  onChange={(e) => setFilenameStem(e.target.value)}
                  style={{ width: '100%', direction: 'ltr' }}
                />
              </label>
            </div>

            <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {ui.cardSizeLabel}:{' '}
              <strong dir="ltr">
                {cardLayout.width} × {cardLayout.height} px
              </strong>{' '}
              (PNG 2×:{' '}
              <strong dir="ltr">
                {cardLayout.width * 2} × {cardLayout.height * 2} px
              </strong>
              )
            </div>
          </section>

          {/* Exports & Snippets */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconDownload size={19} aria-hidden />
              {ui.exportsHeading}
            </h2>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <Copy text={latex} common={common}>
                {ui.copyLatexBtn}
              </Copy>
              <Copy text={markdownSnippet} common={common}>
                {ui.copyMarkdownBtn}
              </Copy>
              <Copy text={mathml} common={common}>
                {ui.copyMathmlBtn}
              </Copy>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <Download
                common={common}
                text={isValid ? texDocument : ''}
                name={`${safeFileStem}.tex`}
                type="text/x-tex"
              />
              <button
                type="button"
                className="btn primary"
                disabled={!isValid}
                onClick={handleDownloadSvg}
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadSvgBtn}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={!isValid}
                onClick={handleDownloadPng}
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadPngBtn}
              </button>
            </div>

            {exportNotice && (
              <div
                role={exportNotice.kind === 'err' ? 'alert' : 'status'}
                aria-live="polite"
                className="meta"
                style={{
                  color: exportNotice.kind === 'err' ? 'var(--bad, #dc2626)' : 'var(--ok, #16a34a)',
                  fontWeight: 600,
                }}
              >
                {exportNotice.text}
              </div>
            )}

            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.markdownPreviewLabel}</span>
              <pre
                className="output"
                dir="ltr"
                style={{ margin: 0, overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
              >
                {markdownSnippet}
              </pre>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <button
                type="button"
                className="btn"
                aria-expanded={showMathml}
                onClick={() => setShowMathml((prev) => !prev)}
                style={{ alignSelf: 'flex-start' }}
              >
                <IconCode size={16} aria-hidden />
                {showMathml ? ui.mathmlToggleHide : ui.mathmlToggleShow}
              </button>
              {showMathml && (
                <pre
                  className="output"
                  dir="ltr"
                  style={{
                    margin: 0,
                    maxHeight: '180px',
                    overflow: 'auto',
                    fontSize: '0.8rem',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {mathml || ui.mathmlUnavailable}
                </pre>
              )}
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.exportNote}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
