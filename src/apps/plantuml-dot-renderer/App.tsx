import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCode,
  IconDownload,
  IconPalette,
  IconPhoto,
  IconRestore,
  IconSparkles,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  RANK_DIRS,
  TEMPLATES,
  THEMES,
  THEME_IDS,
  renderDiagramSvg,
  type AutonumberMode,
  type DetectedFormat,
  type DiagramFormat,
  type DirectionOverride,
  type RenderErrorCode,
  type ThemeId,
} from './diagramEngine';

const TEMPLATE_LABEL_KEYS: Record<string, string> = {
  'dot-microservices': 'tplDotMicroservices',
  'dot-compiler-ast': 'tplDotCompiler',
  'dot-state-machine': 'tplDotStateMachine',
  'dot-vpc-topology': 'tplDotVpc',
  'puml-oauth2': 'tplPumlOauth2',
  'puml-payment-webhook': 'tplPumlWebhook',
  'puml-cache-aside': 'tplPumlCache',
  'puml-incident-escalation': 'tplPumlIncident',
};

const THEME_LABEL_KEYS: Record<ThemeId, string> = {
  paper: 'themePaper',
  obsidian: 'themeObsidian',
  blueprint: 'themeBlueprint',
  solarized: 'themeSolarized',
};

const ERROR_KEYS: Record<RenderErrorCode, string> = {
  empty: 'errorEmpty',
  'too-large': 'errorTooLarge',
  'no-elements': 'errorNoElements',
  'limit-exceeded': 'errorLimitExceeded',
};

const BADGE_KEYS: Record<DetectedFormat, string> = {
  dot: 'detectedBadgeDot',
  'plantuml-sequence': 'detectedBadgeSequence',
  'plantuml-graph': 'detectedBadgeGraph',
};

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [source, setSource] = useState<string>(TEMPLATES[0].source);
  const [activeTemplateId, setActiveTemplateId] = useState<string>(TEMPLATES[0].id);
  const [format, setFormat] = useState<DiagramFormat>('auto');
  const [direction, setDirection] = useState<DirectionOverride>('auto');
  const [theme, setTheme] = useState<ThemeId>('paper');
  const [autonumber, setAutonumber] = useState<AutonumberMode>('auto');
  const [zoom, setZoom] = useState<number>(100);
  const [padding, setPadding] = useState<number>(38);
  const [fontScalePct, setFontScalePct] = useState<number>(100);
  const [showMarkup, setShowMarkup] = useState<boolean>(false);
  const [pngStatus, setPngStatus] = useState<'idle' | 'done' | 'error'>('idle');
  const [svgBlobUrl, setSvgBlobUrl] = useState<string>('');

  const result = useMemo(
    () =>
      renderDiagramSvg(source, {
        format,
        direction,
        theme,
        padding,
        fontScale: fontScalePct / 100,
        showAutonumber: autonumber,
      }),
    [source, format, direction, theme, padding, fontScalePct, autonumber],
  );

  // Manage Blob URL lifecycle safely for image-based SVG preview
  useEffect(() => {
    if (!result.ok) {
      setSvgBlobUrl('');
      return;
    }
    const blob = new Blob([result.svg], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    setSvgBlobUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [result]);

  useEffect(() => {
    if (pngStatus === 'idle') return;
    const id = setTimeout(() => setPngStatus('idle'), 2400);
    return () => clearTimeout(id);
  }, [pngStatus]);

  const handleTemplateSelect = (id: string): void => {
    const found = TEMPLATES.find((t) => t.id === id);
    if (!found) return;
    setActiveTemplateId(found.id);
    setSource(found.source);
    setFormat('auto');
    setDirection('auto');
  };

  const handleReset = (): void => {
    handleTemplateSelect(TEMPLATES[0].id);
    setTheme('paper');
    setAutonumber('auto');
    setZoom(100);
    setPadding(38);
    setFontScalePct(100);
  };

  const handleDownloadPng = (): void => {
    if (!result.ok || !svgBlobUrl) return;
    const scale = 2;
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(result.width * scale));
        canvas.height = Math.max(1, Math.round(result.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setPngStatus('error');
          return;
        }
        ctx.fillStyle = result.backgroundHex;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) {
            setPngStatus('error');
            return;
          }
          const a = document.createElement('a');
          const url = URL.createObjectURL(pngBlob);
          a.href = url;
          a.download = `${activeTemplateId || 'diagram'}.png`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 15000);
          setPngStatus('done');
        }, 'image/png');
      } catch {
        setPngStatus('error');
      }
    };
    img.onerror = () => {
      setPngStatus('error');
    };
    img.src = svgBlobUrl;
  };

  const isSequence = result.ok && result.stats.detectedFormat === 'plantuml-sequence';
  const ext = result.ok ? result.suggestedExtension : 'dot';
  const activeBg = result.ok ? result.backgroundHex : THEMES[theme].bg;
  const activeZoomWidth = result.ok ? Math.max(180, Math.round((result.width * zoom) / 100)) : 0;

  const badgeStyle: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    background: 'var(--accent-soft, rgba(59,130,246,0.14))',
    color: 'var(--accent, #2b4f8c)',
    whiteSpace: 'nowrap',
  };

  const previewFrameStyle: CSSProperties = {
    background: activeBg,
    borderRadius: 12,
    border: '1px solid var(--border, #d4d4d8)',
    overflow: 'auto',
    minHeight: 320,
    maxHeight: 620,
    padding: 16,
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
  };

  const templateBtnStyle = (selected: boolean): CSSProperties => ({
    fontSize: 12,
    padding: '6px 10px',
    borderRadius: 8,
    border: selected ? '1px solid var(--accent, #2b4f8c)' : '1px solid var(--border, #d4d4d8)',
    background: selected ? 'var(--accent-soft, rgba(43,79,140,0.12))' : 'transparent',
    fontWeight: selected ? 700 : 500,
    cursor: 'pointer',
    textAlign: 'start',
  });

  const codeEditorStyle: CSSProperties = {
    width: '100%',
    minHeight: 280,
    resize: 'vertical',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: 12.5,
    lineHeight: 1.5,
    padding: 12,
    borderRadius: 10,
    tabSize: 2,
  };

  const swatchDotStyle = (id: ThemeId): CSSProperties => ({
    width: 12,
    height: 12,
    borderRadius: '50%',
    display: 'inline-block',
    border: '1px solid rgba(100,116,139,0.5)',
    background: THEMES[id].bg,
    boxShadow: `inset 0 0 0 3px ${THEMES[id].accent}`,
  });

  return (
    <div className="stack" dir={dir}>
      {/* Template Gallery Bar */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <IconSparkles size={18} aria-hidden />
            {ui.templatesHeading}
          </strong>
          {result.ok && (
            <span style={badgeStyle} dir="ltr">
              <IconCode size={14} aria-hidden />
              {ui[BADGE_KEYS[result.stats.detectedFormat]]}
            </span>
          )}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
            gap: 8,
          }}
        >
          {TEMPLATES.map((tpl) => {
            const label = ui[TEMPLATE_LABEL_KEYS[tpl.id]] ?? tpl.id;
            const selected = activeTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                className="btn"
                style={templateBtnStyle(selected)}
                aria-pressed={selected}
                onClick={() => handleTemplateSelect(tpl.id)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split-Pane Studio */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left Pane: Source Editor & Controls */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <label htmlFor="puml-dot-source" style={{ fontWeight: 700 }}>
              {ui.sourceLabel}
            </label>
            <div className="actions" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSource('');
                  setActiveTemplateId('');
                }}
              >
                {ui.clearSource}
              </button>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRestore size={16} aria-hidden />
                {common.reset}
              </button>
            </div>
          </div>

          <textarea
            id="puml-dot-source"
            dir="ltr"
            spellCheck={false}
            value={source}
            placeholder={ui.sourcePlaceholder}
            style={codeEditorStyle}
            onChange={(e) => {
              setSource(e.target.value);
              setActiveTemplateId('');
            }}
          />

          <div className="pair" style={{ gap: 10 }}>
            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.formatLabel}</span>
              <select
                aria-label={ui.formatLabel}
                value={format}
                onChange={(e) => setFormat(e.target.value as DiagramFormat)}
              >
                <option value="auto">{ui.modeAuto}</option>
                <option value="dot">{ui.modeDot}</option>
                <option value="plantuml-sequence">{ui.modeSequence}</option>
                <option value="plantuml-graph">{ui.modeGraph}</option>
              </select>
            </label>

            <label className="stack" style={{ gap: 4 }}>
              <span className="meta">{ui.directionLabel}</span>
              <select
                aria-label={ui.directionLabel}
                value={direction}
                disabled={isSequence}
                onChange={(e) => setDirection(e.target.value as DirectionOverride)}
              >
                <option value="auto">{ui.directionAuto}</option>
                {RANK_DIRS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Theme Picker */}
          <div className="stack" style={{ gap: 6 }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconPalette size={15} aria-hidden />
              {ui.themeLabel}
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 6 }}>
              {THEME_IDS.map((id) => {
                const selected = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className="btn"
                    aria-pressed={selected}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      justifyContent: 'center',
                      fontSize: 12.5,
                      border: selected ? '1px solid var(--accent, #2b4f8c)' : undefined,
                      fontWeight: selected ? 700 : 500,
                    }}
                    onClick={() => setTheme(id)}
                  >
                    <span style={swatchDotStyle(id)} aria-hidden />
                    {ui[THEME_LABEL_KEYS[id]]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fine Tuning */}
          <div className="stack" style={{ gap: 8 }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconAdjustments size={15} aria-hidden />
              {ui.autonumberLabel}
            </span>
            <div className="actions" style={{ gap: 6, flexWrap: 'wrap' }}>
              {(['auto', 'on', 'off'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className="btn"
                  disabled={!isSequence}
                  aria-pressed={autonumber === mode}
                  style={{
                    fontSize: 12.5,
                    border: autonumber === mode && isSequence ? '1px solid var(--accent, #2b4f8c)' : undefined,
                    fontWeight: autonumber === mode && isSequence ? 700 : 500,
                  }}
                  onClick={() => setAutonumber(mode)}
                >
                  {mode === 'auto' ? ui.autonumberAuto : mode === 'on' ? ui.autonumberOn : ui.autonumberOff}
                </button>
              ))}
            </div>

            <Range label={ui.zoomLabel} value={zoom} min={50} max={250} step={5} unit="%" onChange={setZoom} />
            <div className="pair" style={{ gap: 10 }}>
              <Range label={ui.paddingLabel} value={padding} min={16} max={96} step={2} unit="px" onChange={setPadding} />
              <Range
                label={ui.fontScaleLabel}
                value={fontScalePct}
                min={75}
                max={150}
                step={5}
                unit="%"
                onChange={setFontScalePct}
              />
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.privacyNote}
          </p>
        </section>

        {/* Right Pane: Preview, Exports & Diagnostics */}
        <section className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong>{ui.previewHeading}</strong>
            {result.ok && (
              <span className="meta" dir="ltr">
                {formatNumber(lang, result.width)} × {formatNumber(lang, result.height)} px
              </span>
            )}
          </div>

          {!result.ok ? (
            <div
              role="alert"
              className="panel"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                borderColor: 'var(--danger, #dc2626)',
              }}
            >
              <IconAlertTriangle size={20} aria-hidden />
              <span>{ui[ERROR_KEYS[result.errorCode]]}</span>
            </div>
          ) : (
            <div style={previewFrameStyle}>
              {svgBlobUrl && (
                <img
                  src={svgBlobUrl}
                  alt={result.title || ui.previewAlt}
                  style={{
                    width: activeZoomWidth,
                    maxWidth: 'none',
                    height: 'auto',
                    display: 'block',
                  }}
                />
              )}
            </div>
          )}

          {/* Export Actions */}
          <div className="stack" style={{ gap: 8 }}>
            <span className="meta">{ui.exportHeading}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
              <Download
                common={common}
                text={result.ok ? result.svg : ''}
                name={`${activeTemplateId || 'diagram'}.svg`}
                type="image/svg+xml"
              />
              <button
                type="button"
                className="btn primary"
                disabled={!result.ok || !svgBlobUrl}
                onClick={handleDownloadPng}
              >
                {pngStatus === 'done' ? <IconCheck size={18} aria-hidden /> : <IconPhoto size={18} aria-hidden />}
                {ui.downloadPng}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!source.trim()}
                onClick={() => {
                  const blob = new Blob([source], { type: 'text/plain;charset=utf-8' });
                  const href = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = href;
                  a.download = `${activeTemplateId || 'diagram'}.${ext}`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(href), 15000);
                }}
              >
                <IconDownload size={18} aria-hidden />
                {ui.downloadSource} (.{ext})
              </button>
              <Copy text={source} common={common}>
                {ui.copySource}
              </Copy>
              <Copy text={result.ok ? result.svg : ''} common={common}>
                {ui.copySvg}
              </Copy>
            </div>
            {pngStatus === 'error' && (
              <div role="alert" className="meta" style={{ color: '#dc2626' }}>
                {ui.errorPngExport}
              </div>
            )}
            {pngStatus === 'done' && (
              <div aria-live="polite" className="meta">
                {ui.exportReady}
              </div>
            )}
          </div>

          {/* Live Diagnostics */}
          {result.ok && (
            <div className="stack" style={{ gap: 10 }}>
              <strong>{ui.diagnosticsHeading}</strong>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))',
                  gap: 8,
                }}
              >
                {isSequence ? (
                  <>
                    <div className="stat">
                      <span className="meta">{ui.statParticipants}</span>
                      <strong>{formatNumber(lang, result.stats.participantCount)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statMessages}</span>
                      <strong>{formatNumber(lang, result.stats.messageCount)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statFrames}</span>
                      <strong>{formatNumber(lang, result.stats.frameCount)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statNotes}</span>
                      <strong>{formatNumber(lang, result.stats.noteCount)}</strong>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="stat">
                      <span className="meta">{ui.statNodes}</span>
                      <strong>{formatNumber(lang, result.stats.nodeCount)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statEdges}</span>
                      <strong>{formatNumber(lang, result.stats.edgeCount)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statClusters}</span>
                      <strong>{formatNumber(lang, result.stats.clusterCount)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statLayers}</span>
                      <strong>{formatNumber(lang, result.stats.layerCount)}</strong>
                    </div>
                    <div className="stat">
                      <span className="meta">{ui.statCycles}</span>
                      <strong>{formatNumber(lang, result.stats.cycleCount)}</strong>
                    </div>
                  </>
                )}
                <div className="stat">
                  <span className="meta">{ui.statWarnings}</span>
                  <strong>{formatNumber(lang, result.stats.warnings.length)}</strong>
                </div>
              </div>

              {result.stats.warnings.length === 0 ? (
                <div className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <IconCheck size={15} aria-hidden />
                  {ui.noWarnings}
                </div>
              ) : (
                <ul
                  role="alert"
                  className="stack"
                  style={{
                    gap: 4,
                    margin: 0,
                    paddingInlineStart: 20,
                    fontSize: 12.5,
                  }}
                >
                  {result.stats.warnings.map((w, idx) => (
                    <li key={`${w.line}-${idx}`}>
                      <strong>
                        {ui.lineLabel} {w.line}:
                      </strong>{' '}
                      <span dir="ltr">{w.message}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div>
                <button type="button" className="btn" onClick={() => setShowMarkup((v) => !v)}>
                  <IconCode size={16} aria-hidden />
                  {showMarkup ? ui.svgMarkupHide : ui.svgMarkupToggle}
                </button>
              </div>
              {showMarkup && (
                <div className="stack" style={{ gap: 4 }}>
                  <span className="meta">{ui.svgMarkupLabel}</span>
                  <pre
                    dir="ltr"
                    className="output"
                    style={{
                      maxHeight: 220,
                      overflow: 'auto',
                      fontSize: 11.5,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-all',
                    }}
                  >
                    <code dir="ltr">{result.svg}</code>
                  </pre>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
