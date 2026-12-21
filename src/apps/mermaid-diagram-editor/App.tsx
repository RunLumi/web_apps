import { useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconDownload,
  IconEye,
  IconInfoCircle,
  IconMaximize,
  IconPhoto,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  DEFAULT_ZOOM,
  EXPORT_SCALES,
  MAX_SOURCE_LENGTH,
  MAX_ZOOM,
  MERMAID_CURVES,
  MERMAID_LOOKS,
  MERMAID_SNIPPETS,
  MERMAID_TEMPLATES,
  MERMAID_THEMES,
  MIN_ZOOM,
  PREVIEW_BACKGROUNDS,
  ZOOM_STEP,
  analyzeMermaidSource,
  buildMermaidInitConfig,
  clampZoom,
  extractSvgDimensions,
  getTemplateById,
  getThemePreset,
  insertSnippetAtCursor,
  sanitizeSvgMarkup,
  slugifyFilename,
  wrapInMarkdown,
  type ExportScale,
  type MermaidCurve,
  type MermaidDiagramType,
  type MermaidHint,
  type MermaidLook,
  type MermaidSnippetId,
  type MermaidThemeId,
  type PreviewBackground,
  type TemplateCategory,
} from './mermaidHelpers';

type RenderStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';

type RenderResultState = {
  status: RenderStatus;
  rawSvg: string;
  previewUrl: string;
  width: number;
  height: number;
  errorMessage: string;
};

const INITIAL_RENDER_STATE: RenderResultState = {
  status: 'loading',
  rawSvg: '',
  previewUrl: '',
  width: 0,
  height: 0,
  errorMessage: '',
};

const DEFAULT_TEMPLATE_ID = 'cicd-pipeline';

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key)
      ? String(values[key])
      : '',
  );
}

function getCategoryLabel(
  category: TemplateCategory,
  ui: Record<string, string>,
): string {
  switch (category) {
    case 'flowchart':
      return ui.catFlowchart;
    case 'sequence':
      return ui.catSequence;
    case 'state':
      return ui.catState;
    case 'class':
      return ui.catClass;
    case 'er':
      return ui.catEr;
    case 'gantt':
      return ui.catGantt;
    case 'planning':
      return ui.catPlanning;
  }
}

function getDiagramTypeLabel(
  type: MermaidDiagramType,
  ui: Record<string, string>,
): string {
  switch (type) {
    case 'flowchart':
      return ui.typeFlowchart;
    case 'sequence':
      return ui.typeSequence;
    case 'state':
      return ui.typeState;
    case 'class':
      return ui.typeClass;
    case 'er':
      return ui.typeEr;
    case 'gantt':
      return ui.typeGantt;
    case 'pie':
      return ui.typePie;
    case 'mindmap':
      return ui.typeMindmap;
    case 'journey':
      return ui.typeJourney;
    case 'gitGraph':
      return ui.typeGitGraph;
    case 'unknown':
      return ui.typeUnknown;
  }
}

function getCurveLabel(
  curve: MermaidCurve,
  ui: Record<string, string>,
): string {
  switch (curve) {
    case 'basis':
      return ui.curveBasis;
    case 'linear':
      return ui.curveLinear;
    case 'cardinal':
      return ui.curveCardinal;
    case 'stepBefore':
      return ui.curveStepBefore;
    case 'stepAfter':
      return ui.curveStepAfter;
  }
}

function getLookLabel(look: MermaidLook, ui: Record<string, string>): string {
  return look === 'classic' ? ui.lookClassic : ui.lookHandDrawn;
}

function getBackdropLabel(
  bg: PreviewBackground,
  ui: Record<string, string>,
): string {
  switch (bg) {
    case 'transparent':
      return ui.bgTransparent;
    case 'light':
      return ui.bgLight;
    case 'dark':
      return ui.bgDark;
    case 'checkerboard':
      return ui.bgCheckerboard;
  }
}

function getComplexityLabel(
  complexity: 'simple' | 'moderate' | 'complex',
  ui: Record<string, string>,
): string {
  switch (complexity) {
    case 'simple':
      return ui.complexitySimple;
    case 'moderate':
      return ui.complexityModerate;
    case 'complex':
      return ui.complexityComplex;
  }
}

function getHintMessage(hint: MermaidHint, ui: Record<string, string>): string {
  const prefix =
    hint.line !== undefined
      ? fillTemplate(ui.hintLinePrefix, { line: hint.line })
      : '';
  const detail = hint.detail ?? '';
  switch (hint.code) {
    case 'emptySource':
      return ui.hintEmptySource;
    case 'sourceTooLarge':
      return fillTemplate(ui.hintSourceTooLarge, { detail });
    case 'securityDirective':
      return prefix + ui.hintSecurityDirective;
    case 'missingHeader':
      return prefix + fillTemplate(ui.hintMissingHeader, { detail });
    case 'possibleTypoGraph':
      return prefix + fillTemplate(ui.hintPossibleTypoGraph, { detail });
    case 'unclosedBracket':
      return prefix + ui.hintUnclosedBracket;
    case 'unclosedParen':
      return prefix + ui.hintUnclosedParen;
    case 'unclosedBrace':
      return prefix + ui.hintUnclosedBrace;
    case 'unclosedQuote':
      return prefix + ui.hintUnclosedQuote;
    case 'unclosedSubgraph':
      return fillTemplate(ui.hintUnclosedSubgraph, { detail });
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const link = document.createElement('a');
  const href = URL.createObjectURL(blob);
  link.href = href;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}

function getBackdropStyle(
  bg: PreviewBackground,
  themeId: MermaidThemeId,
): React.CSSProperties {
  const preset = getThemePreset(themeId);
  if (bg === 'light') {
    return { backgroundColor: preset.isDark ? '#ffffff' : preset.background };
  }
  if (bg === 'dark') {
    return { backgroundColor: preset.isDark ? preset.background : '#0f172a' };
  }
  if (bg === 'checkerboard') {
    return {
      backgroundColor: '#f8fafc',
      backgroundImage:
        'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), ' +
        'linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), ' +
        'linear-gradient(45deg, transparent 75%, #e2e8f0 75%), ' +
        'linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
      backgroundSize: '20px 20px',
      backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0',
    };
  }
  return { backgroundColor: 'transparent' };
}

function getExportBackgroundColor(
  bg: PreviewBackground,
  themeId: MermaidThemeId,
): string {
  const preset = getThemePreset(themeId);
  if (bg === 'light') return preset.isDark ? '#ffffff' : preset.background;
  if (bg === 'dark') return preset.isDark ? preset.background : '#0f172a';
  return 'transparent';
}

export default function App({ lang, ui, common }: AppProps) {
  const defaultTemplate = getTemplateById(DEFAULT_TEMPLATE_ID) ?? MERMAID_TEMPLATES[0];
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    defaultTemplate.id,
  );
  const [source, setSource] = useState<string>(defaultTemplate.source);
  const [themeId, setThemeId] = useState<MermaidThemeId>('lumiLight');
  const [curve, setCurve] = useState<MermaidCurve>('basis');
  const [look, setLook] = useState<MermaidLook>('classic');
  const [backdrop, setBackdrop] = useState<PreviewBackground>('light');
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);
  const [fitToView, setFitToView] = useState<boolean>(true);
  const [exportScale, setExportScale] = useState<ExportScale>(2);
  const [pngError, setPngError] = useState<string>('');
  const [renderState, setRenderState] = useState<RenderResultState>(
    INITIAL_RENDER_STATE,
  );

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const renderCounterRef = useRef<{ seq: number; objectUrl: string }>({
    seq: 0,
    objectUrl: '',
  });
  const dir = getLocale(lang).dir;

  const analysis = useMemo(() => analyzeMermaidSource(source), [source]);
  const markdownFence = useMemo(() => wrapInMarkdown(source), [source]);
  const activeTemplate = useMemo(
    () => getTemplateById(selectedTemplateId) ?? defaultTemplate,
    [selectedTemplateId, defaultTemplate],
  );
  const activeTheme = useMemo(() => getThemePreset(themeId), [themeId]);

  const exportBgColor = useMemo(
    () => getExportBackgroundColor(backdrop, themeId),
    [backdrop, themeId],
  );

  const exportSvg = useMemo(() => {
    if (!renderState.rawSvg) return '';
    return sanitizeSvgMarkup(renderState.rawSvg, {
      backgroundColor: exportBgColor,
    });
  }, [renderState.rawSvg, exportBgColor]);

  const baseFilename = useMemo(
    () =>
      fillTemplate(ui.filenameBase, {
        name: slugifyFilename(activeTemplate.id),
      }),
    [ui.filenameBase, activeTemplate.id],
  );

  useEffect(() => {
    return () => {
      if (renderCounterRef.current.objectUrl) {
        URL.revokeObjectURL(renderCounterRef.current.objectUrl);
        renderCounterRef.current.objectUrl = '';
      }
    };
  }, []);

  useEffect(() => {
    const trimmed = source.trim();
    const cancelBox = { cancelled: false };

    if (!trimmed) {
      if (renderCounterRef.current.objectUrl) {
        URL.revokeObjectURL(renderCounterRef.current.objectUrl);
        renderCounterRef.current.objectUrl = '';
      }
      setRenderState({
        status: 'empty',
        rawSvg: '',
        previewUrl: '',
        width: 0,
        height: 0,
        errorMessage: '',
      });
      return () => {
        cancelBox.cancelled = true;
      };
    }

    if (source.length > MAX_SOURCE_LENGTH) {
      setRenderState((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: fillTemplate(ui.hintSourceTooLarge, {
          detail: String(MAX_SOURCE_LENGTH),
        }),
      }));
      return () => {
        cancelBox.cancelled = true;
      };
    }

    setRenderState((prev) => ({
      ...prev,
      status: 'loading',
      errorMessage: '',
    }));

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const mod = await import('mermaid');
          if (cancelBox.cancelled) return;

          const mermaid = mod.default;
          mermaid.initialize(buildMermaidInitConfig(themeId, curve, look));

          renderCounterRef.current.seq += 1;
          const renderId = `lumi-mermaid-${renderCounterRef.current.seq}`;
          const rendered = await mermaid.render(renderId, trimmed);
          if (cancelBox.cancelled) return;

          const cleanSvg = sanitizeSvgMarkup(rendered.svg, {
            backgroundColor: 'transparent',
          });
          const dims = extractSvgDimensions(cleanSvg);
          const blob = new Blob([cleanSvg], {
            type: 'image/svg+xml;charset=utf-8',
          });
          const nextUrl = URL.createObjectURL(blob);

          if (renderCounterRef.current.objectUrl) {
            URL.revokeObjectURL(renderCounterRef.current.objectUrl);
          }
          renderCounterRef.current.objectUrl = nextUrl;

          setPngError('');
          setRenderState({
            status: 'ready',
            rawSvg: cleanSvg,
            previewUrl: nextUrl,
            width: dims.width,
            height: dims.height,
            errorMessage: '',
          });
        } catch (err) {
          if (cancelBox.cancelled) return;
          const message =
            err instanceof Error ? err.message : String(err ?? ui.statusError);
          setRenderState((prev) => ({
            ...prev,
            status: 'error',
            errorMessage: message.slice(0, 500),
          }));
        }
      })();
    }, 180);

    return () => {
      cancelBox.cancelled = true;
      clearTimeout(timer);
    };
  }, [source, themeId, curve, look, ui.hintSourceTooLarge, ui.statusError]);

  const handleSelectTemplate = (id: string) => {
    const found = getTemplateById(id);
    if (!found) return;
    setSelectedTemplateId(found.id);
    setSource(found.source);
    setPngError('');
  };

  const handleThemeChange = (nextTheme: MermaidThemeId) => {
    setThemeId(nextTheme);
    const preset = getThemePreset(nextTheme);
    setBackdrop((current) => {
      if (current === 'transparent' || current === 'checkerboard') return current;
      return preset.isDark ? 'dark' : 'light';
    });
  };

  const handleInsertSnippet = (snippetId: MermaidSnippetId) => {
    const snippet = MERMAID_SNIPPETS.find((item) => item.id === snippetId);
    if (!snippet) return;
    const el = textareaRef.current;
    const cursor = el ? el.selectionStart : undefined;
    const result = insertSnippetAtCursor(source, snippet.text, cursor);
    setSource(result.source);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(
          result.nextCursor,
          result.nextCursor,
        );
      }
    });
  };

  const handleZoomOut = () => {
    setFitToView(false);
    setZoom((z) => clampZoom(z - ZOOM_STEP));
  };

  const handleZoomIn = () => {
    setFitToView(false);
    setZoom((z) => clampZoom(z + ZOOM_STEP));
  };

  const handleFitView = () => {
    setFitToView(true);
    setZoom(DEFAULT_ZOOM);
  };

  const handleDownloadSvg = () => {
    if (!exportSvg) return;
    const blob = new Blob([exportSvg], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, `${baseFilename}.svg`);
  };

  const handleDownloadMmd = () => {
    if (!source.trim()) return;
    const blob = new Blob([source], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${baseFilename}.mmd`);
  };

  const handleDownloadPng = async () => {
    if (!exportSvg || renderState.width <= 0 || renderState.height <= 0) return;
    setPngError('');
    const svgBlob = new Blob([exportSvg], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const svgUrl = URL.createObjectURL(svgBlob);
    try {
      const img = new Image();
      img.decoding = 'async';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(ui.pngExportError));
        img.src = svgUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(renderState.width * exportScale));
      canvas.height = Math.max(1, Math.round(renderState.height * exportScale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setPngError(ui.pngExportError);
        return;
      }

      if (exportBgColor !== 'transparent') {
        ctx.fillStyle = exportBgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((blob) => resolve(blob), 'image/png'),
      );
      if (!pngBlob) {
        setPngError(ui.pngExportError);
        return;
      }
      triggerBlobDownload(pngBlob, `${baseFilename}-${exportScale}x.png`);
    } catch {
      setPngError(ui.pngExportError);
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  };

  const statusTone =
    renderState.status === 'ready'
      ? 'var(--ok, #15803d)'
      : renderState.status === 'error'
        ? 'var(--danger, #b91c1c)'
        : 'var(--muted)';

  const statusText =
    renderState.status === 'ready'
      ? ui.statusReady
      : renderState.status === 'loading'
        ? ui.statusLoading
        : renderState.status === 'empty'
          ? ui.statusEmpty
          : ui.statusError;

  const previewImgStyle: React.CSSProperties = fitToView
    ? {
        display: 'block',
        maxWidth: '100%',
        height: 'auto',
        marginInline: 'auto',
      }
    : {
        display: 'block',
        width: `${Math.max(120, Math.round((renderState.width || 600) * (zoom / 100)))}px`,
        maxWidth: 'none',
        height: 'auto',
        marginInline: 'auto',
      };

  const typeLabel = getDiagramTypeLabel(analysis.diagramType, ui);
  const nonEmptyHints = analysis.hints.filter((h) => h.code !== 'emptySource');

  return (
    <div className="stack" dir={dir}>
      <p className="meta" style={{ margin: 0 }}>
        <IconInfoCircle
          size={16}
          aria-hidden
          style={{ verticalAlign: '-3px', marginInlineEnd: '0.35rem' }}
        />
        {ui.privacyNote}
      </p>

      <div className="split" style={{ alignItems: 'start' }}>
        <section className="panel stack" aria-label={ui.editorLabel}>
          <div className="stack">
            <div className="row" style={{ justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconSparkles size={18} aria-hidden />
                {ui.templatesHeading}
              </strong>
              <div className="actions" style={{ margin: 0 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleSelectTemplate(activeTemplate.id)}
                >
                  <IconRefresh size={16} aria-hidden />
                  {ui.resetTemplate}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSource('')}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clearEditor}
                </button>
              </div>
            </div>

            <label>
              <span>{ui.templateLabel}</span>
              <select
                value={selectedTemplateId}
                onChange={(e) => handleSelectTemplate(e.target.value)}
              >
                {MERMAID_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {`${getCategoryLabel(tpl.category, ui)} — ${ui[tpl.labelKey]}`}
                  </option>
                ))}
              </select>
            </label>
            <p className="meta" style={{ margin: 0 }}>
              {ui[activeTemplate.descriptionKey]}
            </p>
          </div>

          <div className="stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.92rem' }}>
              <IconCode size={17} aria-hidden />
              {ui.snippetsHeading}
            </strong>
            <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
              {MERMAID_SNIPPETS.map((snippet) => (
                <button
                  key={snippet.id}
                  type="button"
                  className="btn"
                  onClick={() => handleInsertSnippet(snippet.id)}
                >
                  <IconPlus size={15} aria-hidden />
                  {ui[snippet.labelKey]}
                </button>
              ))}
            </div>
          </div>

          <label className="stack" style={{ gap: '0.4rem' }}>
            <span className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.editorLabel}</strong>
              <span className="meta">
                {`${formatNumber(lang, analysis.lineCount)} ${ui.statsLines} · ${formatNumber(lang, analysis.nodeCount)} ${ui.statsNodes} · ${formatNumber(lang, analysis.edgeCount)} ${ui.statsEdges}`}
              </span>
            </span>
            <textarea
              ref={textareaRef}
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder={ui.editorPlaceholder}
              spellCheck={false}
              rows={14}
              dir="ltr"
              className="output"
              style={{
                width: '100%',
                minHeight: '280px',
                fontFamily: 'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)',
                fontSize: '0.88rem',
                lineHeight: 1.5,
                resize: 'vertical',
              }}
            />
          </label>

          <div className="pair" style={{ gap: '0.6rem', flexWrap: 'wrap' }}>
            <div className="stat">
              <span>{ui.statsType}</span>
              <strong>{typeLabel}</strong>
            </div>
            <div className="stat">
              <span>{ui.statsLines}</span>
              <strong>{formatNumber(lang, analysis.lineCount)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statsNodes}</span>
              <strong>{formatNumber(lang, analysis.nodeCount)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statsEdges}</span>
              <strong>{formatNumber(lang, analysis.edgeCount)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statsSubgraphs}</span>
              <strong>{formatNumber(lang, analysis.subgraphCount)}</strong>
            </div>
            <div className="stat">
              <span>{ui.statsComplexity}</span>
              <strong>{getComplexityLabel(analysis.complexity, ui)}</strong>
            </div>
          </div>

          {nonEmptyHints.length > 0 && (
            <div className="stack" role="status" aria-live="polite" style={{ gap: '0.4rem' }}>
              <strong style={{ fontSize: '0.92rem' }}>{ui.hintsHeading}</strong>
              {nonEmptyHints.map((hint, idx) => (
                <div
                  key={`${hint.code}-${hint.line ?? idx}`}
                  className="meta"
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.45rem',
                    margin: 0,
                  }}
                >
                  {hint.severity === 'info' ? (
                    <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '2px' }} />
                  ) : (
                    <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '2px' }} />
                  )}
                  <span>{getHintMessage(hint, ui)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="stack" style={{ gap: '0.75rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.appearanceHeading}
            </strong>

            <div className="pair">
              <label>
                <span>{ui.themeLabel}</span>
                <select
                  value={themeId}
                  onChange={(e) =>
                    handleThemeChange(e.target.value as MermaidThemeId)
                  }
                >
                  {MERMAID_THEMES.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {ui[preset.labelKey]}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>{ui.curveLabel}</span>
                <select
                  value={curve}
                  onChange={(e) => setCurve(e.target.value as MermaidCurve)}
                >
                  {MERMAID_CURVES.map((item) => (
                    <option key={item} value={item}>
                      {getCurveLabel(item, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                <span>{ui.lookLabel}</span>
                <select
                  value={look}
                  onChange={(e) => setLook(e.target.value as MermaidLook)}
                >
                  {MERMAID_LOOKS.map((item) => (
                    <option key={item} value={item}>
                      {getLookLabel(item, ui)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>{ui.bgLabel}</span>
                <select
                  value={backdrop}
                  onChange={(e) =>
                    setBackdrop(e.target.value as PreviewBackground)
                  }
                >
                  {PREVIEW_BACKGROUNDS.map((item) => (
                    <option key={item} value={item}>
                      {getBackdropLabel(item, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </section>

        <section className="panel stack" aria-label={ui.previewHeading}>
          <div className="row" style={{ justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconEye size={18} aria-hidden />
              {ui.previewHeading}
            </strong>
            <span
              className="meta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                color: statusTone,
                margin: 0,
              }}
              aria-live="polite"
            >
              {renderState.status === 'ready' && <IconCheck size={15} aria-hidden />}
              {renderState.status === 'error' && <IconAlertTriangle size={15} aria-hidden />}
              {statusText}
            </span>
          </div>

          <div className="row" style={{ justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                aria-label={ui.zoomOut}
                onClick={handleZoomOut}
                disabled={zoom <= MIN_ZOOM && !fitToView}
              >
                <span aria-hidden style={{ fontWeight: 700, paddingInline: '0.2rem' }}>
                  −
                </span>
              </button>
              <span className="meta" style={{ minWidth: '3.2rem', textAlign: 'center', margin: 0 }}>
                {fillTemplate(ui.zoomValue, {
                  zoom: formatPercent(lang, zoom / 100),
                })}
              </span>
              <button
                type="button"
                className="btn"
                aria-label={ui.zoomIn}
                onClick={handleZoomIn}
                disabled={zoom >= MAX_ZOOM && !fitToView}
              >
                <IconPlus size={15} aria-hidden />
              </button>
              <button
                type="button"
                className={fitToView ? 'btn primary' : 'btn'}
                onClick={handleFitView}
              >
                <IconMaximize size={15} aria-hidden />
                {ui.zoomFit}
              </button>
            </div>

            {renderState.width > 0 && renderState.height > 0 && (
              <span className="meta" style={{ margin: 0 }}>
                {fillTemplate(ui.dimensionsLabel, {
                  width: formatNumber(lang, renderState.width),
                  height: formatNumber(lang, renderState.height),
                })}
              </span>
            )}
          </div>

          {!fitToView && (
            <Range
              label={ui.zoomLabel}
              value={zoom}
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={ZOOM_STEP}
              unit="%"
              onChange={(val) => {
                setFitToView(false);
                setZoom(clampZoom(val));
              }}
            />
          )}

          {renderState.status === 'error' && (
            <div
              role="alert"
              className="panel stack"
              style={{
                borderColor: 'var(--danger, #b91c1c)',
                gap: '0.45rem',
              }}
            >
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconAlertTriangle size={17} aria-hidden />
                {ui.fallbackTitle}
              </strong>
              <p className="meta" style={{ margin: 0 }}>
                {ui.fallbackSubtitle}
              </p>
              <pre
                className="output"
                dir="ltr"
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontSize: '0.82rem',
                }}
              >
                {renderState.errorMessage || ui.fallbackHint}
              </pre>
            </div>
          )}

          <div
            style={{
              ...getBackdropStyle(backdrop, themeId),
              border: '1px solid var(--border, rgba(148,163,184,0.35))',
              borderRadius: '0.75rem',
              padding: '1rem',
              minHeight: '300px',
              maxHeight: '640px',
              overflow: 'auto',
              display: 'flex',
              alignItems: renderState.previewUrl ? 'flex-start' : 'center',
              justifyContent: 'center',
            }}
          >
            {renderState.previewUrl ? (
              <img
                src={renderState.previewUrl}
                alt={fillTemplate(ui.previewAriaLabel, { type: typeLabel })}
                style={previewImgStyle}
              />
            ) : (
              <div className="stack" style={{ textAlign: 'center', maxWidth: '34ch', gap: '0.4rem' }}>
                <strong>
                  {renderState.status === 'empty'
                    ? ui.statusEmpty
                    : renderState.status === 'error'
                      ? ui.fallbackTitle
                      : ui.statusLoading}
                </strong>
                <p className="meta" style={{ margin: 0 }}>
                  {renderState.status === 'empty'
                    ? ui.hintEmptySource
                    : ui.fallbackHint}
                </p>
              </div>
            )}
          </div>

          <div className="stack" style={{ gap: '0.65rem' }}>
            <div className="row" style={{ justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconDownload size={18} aria-hidden />
                {ui.exportHeading}
              </strong>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                <span className="meta" style={{ margin: 0 }}>{ui.scaleLabel}</span>
                <select
                  value={exportScale}
                  onChange={(e) =>
                    setExportScale(Number(e.target.value) as ExportScale)
                  }
                >
                  {EXPORT_SCALES.map((scale) => (
                    <option key={scale} value={scale}>
                      {`${scale}×`}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="actions" style={{ margin: 0, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!exportSvg}
                onClick={handleDownloadSvg}
              >
                <IconDownload size={16} aria-hidden />
                {ui.downloadSvg}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!exportSvg}
                onClick={() => void handleDownloadPng()}
              >
                <IconPhoto size={16} aria-hidden />
                {ui.downloadPng}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!source.trim()}
                onClick={handleDownloadMmd}
              >
                <IconCode size={16} aria-hidden />
                {ui.downloadMmd}
              </button>
              <Copy text={source} common={common}>
                {ui.copySource}
              </Copy>
              <Copy text={markdownFence} common={common}>
                {ui.copyMarkdown}
              </Copy>
            </div>

            {pngError && (
              <p role="alert" className="meta" style={{ margin: 0, color: 'var(--danger, #b91c1c)' }}>
                {pngError}
              </p>
            )}

            <p className="meta" style={{ margin: 0 }}>
              {`${ui.themeLabel}: ${ui[activeTheme.labelKey]} · ${ui.statsChars}: ${formatNumber(lang, analysis.charCount)}`}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
