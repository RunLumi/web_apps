import { useMemo, useState } from 'react';
import {
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconFileTypePdf,
  IconFileText,
  IconRestore,
  IconTrash,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildCornellLayout,
  clamp,
  computeLineBaselineYs,
  DEFAULT_CORNELL_CONFIG,
  getTotalRulingCount,
  INK_THEME_IDS,
  INK_THEMES,
  MAX_COURSE_LENGTH,
  MAX_CUE_TEXT_LENGTH,
  MAX_CUE_WIDTH_PCT,
  MAX_DATE_LENGTH,
  MAX_LINE_SPACING_MM,
  MAX_MARGIN_MM,
  MAX_NOTES_TEXT_LENGTH,
  MAX_PAGES,
  MAX_SUMMARY_HEIGHT_PCT,
  MAX_SUMMARY_TEXT_LENGTH,
  MAX_TOPIC_LENGTH,
  MIN_CUE_WIDTH_PCT,
  MIN_LINE_SPACING_MM,
  MIN_MARGIN_MM,
  MIN_PAGES,
  MIN_SUMMARY_HEIGHT_PCT,
  paginateEditorNotes,
  PAPER_SIZE_IDS,
  round2,
  RULING_STYLE_IDS,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  TEXT_PAD_X_PT,
  validateCornellConfig,
  type CornellConfig,
  type InkThemeId,
  type PaperSizeId,
  type RulingMarks,
  type RulingStyleId,
  type ZoneGeometry,
} from './cornell';
import { generateCornellPdf } from './pdf';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatFileSize(
  bytes: number,
  lang: AppProps['lang'],
  units: { b: string; kb: string; mb: string },
): string {
  const fmt = new Intl.NumberFormat(getLocale(lang).code, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${fmt.format(bytes)} ${units.b}`;
  if (bytes < 1024 * 1024) return `${fmt.format(bytes / 1024)} ${units.kb}`;
  return `${fmt.format(bytes / (1024 * 1024))} ${units.mb}`;
}

function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function paperLabel(id: PaperSizeId, ui: Record<string, string>): string {
  switch (id) {
    case 'a4':
      return ui.paperA4;
    case 'letter':
      return ui.paperLetter;
    case 'a5':
      return ui.paperA5;
  }
}

function rulingLabel(id: RulingStyleId, ui: Record<string, string>): string {
  switch (id) {
    case 'lined':
      return ui.rulingLined;
    case 'dot':
      return ui.rulingDot;
    case 'grid':
      return ui.rulingGrid;
    case 'blank':
      return ui.rulingBlank;
  }
}

function inkThemeLabel(id: InkThemeId, ui: Record<string, string>): string {
  switch (id) {
    case 'charcoal':
      return ui.inkCharcoal;
    case 'blueprint':
      return ui.inkBlueprint;
    case 'sepia':
      return ui.inkSepia;
    case 'grayscale':
      return ui.inkGrayscale;
  }
}

function SvgZoneRuling({
  zoneId,
  zone,
  ruling,
  rulingStyle,
  lineSpacingPt,
  ruleHex,
}: {
  zoneId: string;
  zone: ZoneGeometry;
  ruling: RulingMarks;
  rulingStyle: RulingStyleId;
  lineSpacingPt: number;
  ruleHex: string;
}) {
  if (rulingStyle === 'blank') return null;

  if (rulingStyle === 'lined') {
    return (
      <g>
        {ruling.horizontalYs.map((y, idx) => (
          <line
            key={`${zoneId}-h-${idx}`}
            x1={zone.inner.x}
            y1={y}
            x2={zone.inner.x + zone.inner.width}
            y2={y}
            stroke={ruleHex}
            strokeWidth={0.45}
          />
        ))}
      </g>
    );
  }

  if (rulingStyle === 'grid') {
    return (
      <g>
        {ruling.horizontalYs.map((y, idx) => (
          <line
            key={`${zoneId}-gh-${idx}`}
            x1={zone.inner.x}
            y1={y}
            x2={zone.inner.x + zone.inner.width}
            y2={y}
            stroke={ruleHex}
            strokeWidth={0.4}
          />
        ))}
        {ruling.verticalXs.map((x, idx) => (
          <line
            key={`${zoneId}-gv-${idx}`}
            x1={x}
            y1={zone.inner.y}
            x2={x}
            y2={zone.inner.y + zone.inner.height}
            stroke={ruleHex}
            strokeWidth={0.4}
          />
        ))}
      </g>
    );
  }

  if (ruling.dotXs.length === 0 || ruling.dotYs.length === 0) return null;
  const patternId = `cornell-dot-${zoneId}`;
  const firstX = ruling.dotXs[0];
  const lastX = ruling.dotXs[ruling.dotXs.length - 1];
  const firstY = ruling.dotYs[0];
  const lastY = ruling.dotYs[ruling.dotYs.length - 1];
  const half = lineSpacingPt / 2;

  return (
    <g>
      <defs>
        <pattern
          id={patternId}
          width={lineSpacingPt}
          height={lineSpacingPt}
          x={firstX - half}
          y={firstY - half}
          patternUnits="userSpaceOnUse"
        >
          <circle cx={half} cy={half} r={0.72} fill={ruleHex} />
        </pattern>
      </defs>
      <rect
        x={firstX - 1.5}
        y={firstY - 1.5}
        width={lastX - firstX + 3}
        height={lastY - firstY + 3}
        fill={`url(#${patternId})`}
      />
    </g>
  );
}

function SvgZoneText({
  zoneId,
  zone,
  lines,
  lineSpacingPt,
  fontSizePt,
  textHex,
  bold = false,
}: {
  zoneId: string;
  zone: ZoneGeometry;
  lines: string[];
  lineSpacingPt: number;
  fontSizePt: number;
  textHex: string;
  bold?: boolean;
}) {
  if (lines.length === 0) return null;
  const baselines = computeLineBaselineYs(zone.inner, lineSpacingPt, lines.length);

  return (
    <g
      fill={textHex}
      fontFamily="Helvetica, Arial, sans-serif"
      fontSize={fontSizePt}
      fontWeight={bold ? '700' : '400'}
    >
      {lines.map((line, idx) => {
        if (!line) return null;
        const baseY = baselines[idx];
        if (baseY > zone.inner.y + zone.inner.height - 1) return null;
        return (
          <text key={`${zoneId}-t-${idx}`} x={zone.inner.x + TEXT_PAD_X_PT} y={baseY}>
            {line}
          </text>
        );
      })}
    </g>
  );
}

export default function App({ lang, ui }: AppProps) {
  const [config, setConfig] = useState<CornellConfig>({ ...DEFAULT_CORNELL_CONFIG });
  const [previewPage, setPreviewPage] = useState(1);
  const [showGuides, setShowGuides] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const safe = useMemo(() => validateCornellConfig(config), [config]);
  const layout = useMemo(() => buildCornellLayout(config), [config]);
  const theme = INK_THEMES[config.inkTheme];

  const pagination = useMemo(
    () => (config.mode === 'editor' ? paginateEditorNotes(config, layout) : null),
    [config, layout],
  );

  const totalPages = pagination ? pagination.pageCount : safe.pageCount;
  const safePreviewPage = clamp(previewPage, 1, totalPages);
  const activePageContent = pagination ? pagination.pages[safePreviewPage - 1] ?? null : null;

  const outputFilename = useMemo(
    () => sanitizeOutputFilename(config.topic, config.paper, config.mode),
    [config.topic, config.paper, config.mode],
  );

  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const totalRulings = getTotalRulingCount(layout);

  function updateConfig<K extends keyof CornellConfig>(key: K, value: CornellConfig[K]) {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setErrorMessage('');
    setSuccessMessage('');
  }

  function handleLoadSample() {
    setConfig((prev) => ({
      ...prev,
      mode: 'editor',
      showHeader: true,
      course: ui.sampleCourse,
      date: ui.sampleDate,
      topic: ui.sampleTopic,
      cueText: ui.sampleCue,
      notesText: ui.sampleNotes,
      summaryText: ui.sampleSummary,
    }));
    setPreviewPage(1);
    setErrorMessage('');
    setSuccessMessage('');
  }

  function handleClearNotes() {
    setConfig((prev) => ({
      ...prev,
      course: '',
      date: '',
      topic: '',
      cueText: '',
      notesText: '',
      summaryText: '',
    }));
    setPreviewPage(1);
    setErrorMessage('');
    setSuccessMessage('');
  }

  function handleReset() {
    setConfig({ ...DEFAULT_CORNELL_CONFIG });
    setPreviewPage(1);
    setErrorMessage('');
    setSuccessMessage('');
  }

  async function handleDownloadPdf() {
    setErrorMessage('');
    setSuccessMessage('');
    setExporting(true);
    try {
      const result = await generateCornellPdf(config, {
        courseLabel: ui.headerCourse,
        dateLabel: ui.headerDate,
        topicLabel: ui.headerTopic,
        cueLabel: ui.zoneCue,
        notesLabel: ui.zoneNotes,
        summaryLabel: ui.zoneSummary,
        pageLabel: ui.pageIndicator,
      });
      triggerPdfDownload(result.bytes, outputFilename);
      setSuccessMessage(
        formatTemplate(ui.successPdf, {
          filename: outputFilename,
          pages: result.pageCount,
          size: formatFileSize(result.bytes.byteLength, lang, sizeUnits),
        }),
      );
    } catch {
      setErrorMessage(ui.errorPdf);
    } finally {
      setExporting(false);
    }
  }

  const courseSafe = sanitizeWinAnsi(config.course.trim());
  const dateSafe = sanitizeWinAnsi(config.date.trim());
  const topicSafe = sanitizeWinAnsi(config.topic.trim());
  const idPrefix = 'cornell-notes';

  return (
    <div className="split">
      {/* LEFT COLUMN — CONTROLS & EDITOR */}
      <div className="stack">
        {/* Dual Mode Switcher */}
        <section className="panel stack" aria-label={ui.modeLabel}>
          <strong>{ui.modeLabel}</strong>
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <button
              type="button"
              className={config.mode === 'template' ? 'btn primary' : 'btn'}
              aria-pressed={config.mode === 'template'}
              disabled={exporting}
              onClick={() => {
                updateConfig('mode', 'template');
                setPreviewPage(1);
              }}
            >
              {ui.modeTemplate}
            </button>
            <button
              type="button"
              className={config.mode === 'editor' ? 'btn primary' : 'btn'}
              aria-pressed={config.mode === 'editor'}
              disabled={exporting}
              onClick={() => {
                updateConfig('mode', 'editor');
                setPreviewPage(1);
              }}
            >
              {ui.modeEditor}
            </button>
          </div>
        </section>

        {/* Typed Notes Editor Panel */}
        {config.mode === 'editor' && (
          <section className="panel stack" aria-label={ui.sectionContent}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.sectionContent}</strong>
              <div className="actions" style={{ gap: '0.35rem' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={exporting}
                  onClick={handleLoadSample}
                  style={{ fontSize: '0.82rem', padding: '0.32rem 0.6rem' }}
                >
                  <IconFileText size={15} aria-hidden />
                  {ui.loadSample}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={exporting}
                  onClick={handleClearNotes}
                  style={{ fontSize: '0.82rem', padding: '0.32rem 0.6rem' }}
                >
                  <IconTrash size={15} aria-hidden />
                  {ui.clearNotes}
                </button>
              </div>
            </div>

            <div className="pair">
              <label htmlFor={`${idPrefix}-course`}>
                {ui.headerCourse}
                <input
                  id={`${idPrefix}-course`}
                  type="text"
                  maxLength={MAX_COURSE_LENGTH}
                  value={config.course}
                  placeholder={ui.coursePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateConfig('course', e.target.value)}
                />
              </label>

              <label htmlFor={`${idPrefix}-date`}>
                {ui.headerDate}
                <input
                  id={`${idPrefix}-date`}
                  type="text"
                  maxLength={MAX_DATE_LENGTH}
                  value={config.date}
                  placeholder={ui.datePlaceholder}
                  disabled={exporting}
                  onChange={(e) => updateConfig('date', e.target.value)}
                />
              </label>
            </div>

            <label htmlFor={`${idPrefix}-topic`}>
              {ui.headerTopic}
              <input
                id={`${idPrefix}-topic`}
                type="text"
                maxLength={MAX_TOPIC_LENGTH}
                value={config.topic}
                placeholder={ui.topicPlaceholder}
                disabled={exporting}
                onChange={(e) => updateConfig('topic', e.target.value)}
              />
            </label>

            <label htmlFor={`${idPrefix}-cue`}>
              {ui.cueTextLabel}
              <textarea
                id={`${idPrefix}-cue`}
                rows={4}
                maxLength={MAX_CUE_TEXT_LENGTH}
                value={config.cueText}
                placeholder={ui.cueTextPlaceholder}
                disabled={exporting}
                onChange={(e) => updateConfig('cueText', e.target.value)}
              />
            </label>

            <label htmlFor={`${idPrefix}-notes`}>
              {ui.notesTextLabel}
              <textarea
                id={`${idPrefix}-notes`}
                rows={6}
                maxLength={MAX_NOTES_TEXT_LENGTH}
                value={config.notesText}
                placeholder={ui.notesTextPlaceholder}
                disabled={exporting}
                onChange={(e) => updateConfig('notesText', e.target.value)}
              />
            </label>

            <label htmlFor={`${idPrefix}-summary`}>
              {ui.summaryTextLabel}
              <textarea
                id={`${idPrefix}-summary`}
                rows={3}
                maxLength={MAX_SUMMARY_TEXT_LENGTH}
                value={config.summaryText}
                placeholder={ui.summaryTextPlaceholder}
                disabled={exporting}
                onChange={(e) => updateConfig('summaryText', e.target.value)}
              />
            </label>

            <p className="meta" style={{ margin: 0 }}>
              {ui.winAnsiNote}
            </p>

            {pagination && pagination.truncated && (
              <p role="alert" style={{ margin: 0, color: '#b91c1c', fontSize: '0.88rem' }}>
                {formatTemplate(ui.truncatedWarning, {
                  maxPages: MAX_PAGES,
                  summaryLines: pagination.summaryLinesCapacity,
                })}
              </p>
            )}
          </section>
        )}

        {/* Print-Shop Layout Controls */}
        <section className="panel stack" aria-label={ui.sectionLayout}>
          <strong>{ui.sectionLayout}</strong>

          <div className="pair">
            <label htmlFor={`${idPrefix}-paper`}>
              {ui.paperLabel}
              <select
                id={`${idPrefix}-paper`}
                value={config.paper}
                disabled={exporting}
                onChange={(e) => updateConfig('paper', e.target.value as PaperSizeId)}
              >
                {PAPER_SIZE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {paperLabel(id, ui)}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor={`${idPrefix}-ruling`}>
              {ui.rulingLabel}
              <select
                id={`${idPrefix}-ruling`}
                value={config.ruling}
                disabled={exporting}
                onChange={(e) => updateConfig('ruling', e.target.value as RulingStyleId)}
              >
                {RULING_STYLE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {rulingLabel(id, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <Range
            label={ui.cueWidthLabel}
            value={safe.cueWidthPct}
            min={MIN_CUE_WIDTH_PCT}
            max={MAX_CUE_WIDTH_PCT}
            step={1}
            unit={ui.unitPct}
            onChange={(v) => updateConfig('cueWidthPct', v)}
          />

          <Range
            label={ui.summaryHeightLabel}
            value={safe.summaryHeightPct}
            min={MIN_SUMMARY_HEIGHT_PCT}
            max={MAX_SUMMARY_HEIGHT_PCT}
            step={1}
            unit={ui.unitPct}
            onChange={(v) => updateConfig('summaryHeightPct', v)}
          />

          <Range
            label={ui.lineSpacingLabel}
            value={safe.lineSpacingMm}
            min={MIN_LINE_SPACING_MM}
            max={MAX_LINE_SPACING_MM}
            step={0.5}
            unit={ui.unitMm}
            onChange={(v) => updateConfig('lineSpacingMm', v)}
          />

          {config.mode === 'template' && (
            <Range
              label={ui.pageCountLabel}
              value={safe.pageCount}
              min={MIN_PAGES}
              max={MAX_PAGES}
              step={1}
              onChange={(v) => {
                updateConfig('pageCount', v);
                setPreviewPage((prev) => clamp(prev, 1, v));
              }}
            />
          )}
        </section>

        {/* Ink Theme & Toggles */}
        <section className="panel stack" aria-label={ui.sectionAppearance}>
          <strong>{ui.sectionAppearance}</strong>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span className="meta" style={{ margin: 0 }}>
              {ui.inkThemeLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {INK_THEME_IDS.map((id) => {
                const spec = INK_THEMES[id];
                const active = config.inkTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    disabled={exporting}
                    onClick={() => updateConfig('inkTheme', id)}
                    style={{ fontSize: '0.82rem', padding: '0.35rem 0.6rem', gap: '0.4rem' }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        background: spec.primaryHex,
                        border: '1px solid rgba(255,255,255,0.65)',
                        display: 'inline-block',
                        flexShrink: 0,
                      }}
                    />
                    {inkThemeLabel(id, ui)}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <input
              type="checkbox"
              checked={config.showHeader}
              disabled={exporting}
              onChange={(e) => updateConfig('showHeader', e.target.checked)}
            />
            <span>{ui.showHeaderLabel}</span>
          </label>

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <input
              type="checkbox"
              checked={config.showSectionLabels}
              disabled={exporting}
              onChange={(e) => updateConfig('showSectionLabels', e.target.checked)}
            />
            <span>{ui.showSectionLabelsLabel}</span>
          </label>

          <label className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <input
              type="checkbox"
              checked={config.showPageNumbers}
              disabled={exporting}
              onChange={(e) => updateConfig('showPageNumbers', e.target.checked)}
            />
            <span>{ui.showPageNumbersLabel}</span>
          </label>
        </section>

        {/* Page Margins */}
        <section className="panel stack" aria-label={ui.sectionMargins}>
          <strong>{ui.sectionMargins}</strong>
          <div className="pair">
            <Range
              label={ui.marginTopLabel}
              value={safe.marginTopMm}
              min={MIN_MARGIN_MM}
              max={MAX_MARGIN_MM}
              step={1}
              unit={ui.unitMm}
              onChange={(v) => updateConfig('marginTopMm', v)}
            />
            <Range
              label={ui.marginBottomLabel}
              value={safe.marginBottomMm}
              min={MIN_MARGIN_MM}
              max={MAX_MARGIN_MM}
              step={1}
              unit={ui.unitMm}
              onChange={(v) => updateConfig('marginBottomMm', v)}
            />
          </div>
          <Range
            label={ui.marginSideLabel}
            value={safe.marginSideMm}
            min={MIN_MARGIN_MM}
            max={MAX_MARGIN_MM}
            step={1}
            unit={ui.unitMm}
            onChange={(v) => updateConfig('marginSideMm', v)}
          />
        </section>

        {/* Export Actions */}
        <div className="panel stack">
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn primary"
              disabled={exporting}
              onClick={() => void handleDownloadPdf()}
            >
              <IconDownload size={18} aria-hidden />
              {exporting ? ui.generatingPdf : ui.downloadPdf}
            </button>
            <button
              type="button"
              className="btn"
              disabled={exporting}
              onClick={handleReset}
            >
              <IconRestore size={18} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>

          {errorMessage && (
            <p role="alert" style={{ margin: 0, color: '#b91c1c', fontSize: '0.9rem' }}>
              {errorMessage}
            </p>
          )}

          {successMessage && (
            <p role="status" style={{ margin: 0, fontSize: '0.9rem' }}>
              <IconFileTypePdf
                size={16}
                aria-hidden
                style={{ verticalAlign: '-3px', marginInlineEnd: '0.35rem' }}
              />
              {successMessage}
            </p>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN — LIVE SCALED VECTOR SVG PREVIEW & SPECS */}
      <div className="stack">
        <section className="panel stack" aria-label={ui.previewHeading}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{ui.previewHeading}</strong>
            <label
              className="row"
              style={{ gap: '0.35rem', fontSize: '0.84rem', justifyContent: 'flex-start' }}
            >
              <input
                type="checkbox"
                checked={showGuides}
                onChange={(e) => setShowGuides(e.target.checked)}
              />
              <span>{ui.guideToggleLabel}</span>
            </label>
          </div>

          {totalPages > 1 && (
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn"
                disabled={safePreviewPage <= 1}
                onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
              >
                <IconChevronLeft size={16} aria-hidden />
                {ui.prevPage}
              </button>
              <span className="meta" style={{ margin: 0 }}>
                {formatTemplate(ui.pageIndicator, {
                  page: safePreviewPage,
                  total: totalPages,
                })}
              </span>
              <button
                type="button"
                className="btn"
                disabled={safePreviewPage >= totalPages}
                onClick={() => setPreviewPage((p) => Math.min(totalPages, p + 1))}
              >
                {ui.nextPage}
                <IconChevronRight size={16} aria-hidden />
              </button>
            </div>
          )}

          {/* Live Vector SVG Page Preview */}
          <div
            style={{
              background: 'var(--bg-muted, rgba(148, 163, 184, 0.14))',
              borderRadius: '10px',
              padding: '0.85rem',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              overflow: 'hidden',
            }}
          >
            <svg
              role="img"
              aria-label={formatTemplate(ui.previewAria, {
                page: safePreviewPage,
                total: totalPages,
              })}
              viewBox={`0 0 ${layout.pageWidth} ${layout.pageHeight}`}
              style={{
                width: '100%',
                maxWidth: '480px',
                height: 'auto',
                display: 'block',
                background: '#ffffff',
                borderRadius: '4px',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.16)',
              }}
            >
              {/* Paper background */}
              <rect
                x={0}
                y={0}
                width={layout.pageWidth}
                height={layout.pageHeight}
                fill="#ffffff"
              />

              {/* Preview-only outer margin guide */}
              {showGuides && (
                <rect
                  x={layout.contentLeft}
                  y={layout.marginTopPt}
                  width={layout.contentWidth}
                  height={Math.max(
                    10,
                    layout.pageHeight - layout.marginTopPt - layout.marginBottomPt,
                  )}
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth={0.7}
                  strokeDasharray="4 4"
                  strokeOpacity={0.38}
                />
              )}

              {/* Header block (Course / Date / Topic) */}
              {layout.header && (
                <g>
                  <rect
                    x={layout.header.box.x}
                    y={layout.header.box.y}
                    width={layout.header.box.width}
                    height={layout.header.box.height}
                    fill="none"
                    stroke={theme.primaryHex}
                    strokeWidth={0.9}
                  />
                  <line
                    x1={layout.header.box.x}
                    y1={layout.header.rowSplitY}
                    x2={layout.header.box.x + layout.header.box.width}
                    y2={layout.header.rowSplitY}
                    stroke={theme.primaryHex}
                    strokeWidth={0.65}
                  />
                  <line
                    x1={layout.header.dateSplitX}
                    y1={layout.header.box.y}
                    x2={layout.header.dateSplitX}
                    y2={layout.header.rowSplitY}
                    stroke={theme.primaryHex}
                    strokeWidth={0.65}
                  />

                  <g
                    fill={theme.subtleHex}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontWeight="700"
                    fontSize={6.2}
                  >
                    <text x={layout.header.courseBox.x + 6} y={layout.header.courseBox.y + 8.5}>
                      {ui.headerCourse.toUpperCase()}
                    </text>
                    <text x={layout.header.dateBox.x + 6} y={layout.header.dateBox.y + 8.5}>
                      {ui.headerDate.toUpperCase()}
                    </text>
                    <text x={layout.header.topicBox.x + 6} y={layout.header.topicBox.y + 8.5}>
                      {ui.headerTopic.toUpperCase()}
                    </text>
                  </g>

                  {config.mode === 'editor' && (
                    <g fill={theme.textHex} fontFamily="Helvetica, Arial, sans-serif">
                      {courseSafe && (
                        <text
                          x={layout.header.courseBox.x + 6}
                          y={layout.header.courseBox.y + layout.header.courseBox.height - 6}
                          fontSize={config.paper === 'a5' ? 9 : 10}
                        >
                          {courseSafe}
                        </text>
                      )}
                      {dateSafe && (
                        <text
                          x={layout.header.dateBox.x + 6}
                          y={layout.header.dateBox.y + layout.header.dateBox.height - 6}
                          fontSize={config.paper === 'a5' ? 9 : 10}
                        >
                          {dateSafe}
                        </text>
                      )}
                      {topicSafe && (
                        <text
                          x={layout.header.topicBox.x + 6}
                          y={layout.header.topicBox.y + layout.header.topicBox.height - 6}
                          fontSize={config.paper === 'a5' ? 9 : 10}
                          fontWeight="700"
                        >
                          {topicSafe}
                        </text>
                      )}
                    </g>
                  )}
                </g>
              )}

              {/* Label header bars */}
              {layout.cue.labelBar && (
                <g>
                  <rect
                    x={layout.cue.labelBar.x}
                    y={layout.cue.labelBar.y}
                    width={layout.cue.labelBar.width}
                    height={layout.cue.labelBar.height}
                    fill={theme.tintHex}
                  />
                  <line
                    x1={layout.cue.labelBar.x}
                    y1={layout.cue.labelBar.y + layout.cue.labelBar.height}
                    x2={layout.cue.labelBar.x + layout.cue.labelBar.width}
                    y2={layout.cue.labelBar.y + layout.cue.labelBar.height}
                    stroke={theme.primaryHex}
                    strokeWidth={0.6}
                  />
                  <text
                    x={layout.cue.labelBar.x + TEXT_PAD_X_PT}
                    y={layout.cue.labelBar.y + layout.cue.labelBar.height - 4.8}
                    fill={theme.subtleHex}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontWeight="700"
                    fontSize={7.2}
                  >
                    {ui.zoneCue.toUpperCase()}
                  </text>
                </g>
              )}

              {layout.notes.labelBar && (
                <g>
                  <rect
                    x={layout.notes.labelBar.x}
                    y={layout.notes.labelBar.y}
                    width={layout.notes.labelBar.width}
                    height={layout.notes.labelBar.height}
                    fill={theme.tintHex}
                  />
                  <line
                    x1={layout.notes.labelBar.x}
                    y1={layout.notes.labelBar.y + layout.notes.labelBar.height}
                    x2={layout.notes.labelBar.x + layout.notes.labelBar.width}
                    y2={layout.notes.labelBar.y + layout.notes.labelBar.height}
                    stroke={theme.primaryHex}
                    strokeWidth={0.6}
                  />
                  <text
                    x={layout.notes.labelBar.x + TEXT_PAD_X_PT}
                    y={layout.notes.labelBar.y + layout.notes.labelBar.height - 4.8}
                    fill={theme.subtleHex}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontWeight="700"
                    fontSize={7.2}
                  >
                    {ui.zoneNotes.toUpperCase()}
                  </text>
                </g>
              )}

              {layout.summary.labelBar && (
                <g>
                  <rect
                    x={layout.summary.labelBar.x}
                    y={layout.summary.labelBar.y}
                    width={layout.summary.labelBar.width}
                    height={layout.summary.labelBar.height}
                    fill={theme.tintHex}
                  />
                  <line
                    x1={layout.summary.labelBar.x}
                    y1={layout.summary.labelBar.y + layout.summary.labelBar.height}
                    x2={layout.summary.labelBar.x + layout.summary.labelBar.width}
                    y2={layout.summary.labelBar.y + layout.summary.labelBar.height}
                    stroke={theme.primaryHex}
                    strokeWidth={0.6}
                  />
                  <text
                    x={layout.summary.labelBar.x + TEXT_PAD_X_PT}
                    y={layout.summary.labelBar.y + layout.summary.labelBar.height - 4.8}
                    fill={theme.subtleHex}
                    fontFamily="Helvetica, Arial, sans-serif"
                    fontWeight="700"
                    fontSize={7.2}
                  >
                    {ui.zoneSummary.toUpperCase()}
                  </text>
                </g>
              )}

              {/* Rulings */}
              <SvgZoneRuling
                zoneId="cue"
                zone={layout.cue}
                ruling={layout.cueRuling}
                rulingStyle={config.ruling}
                lineSpacingPt={layout.lineSpacingPt}
                ruleHex={theme.ruleHex}
              />
              <SvgZoneRuling
                zoneId="notes"
                zone={layout.notes}
                ruling={layout.notesRuling}
                rulingStyle={config.ruling}
                lineSpacingPt={layout.lineSpacingPt}
                ruleHex={theme.ruleHex}
              />
              <SvgZoneRuling
                zoneId="summary"
                zone={layout.summary}
                ruling={layout.summaryRuling}
                rulingStyle={config.ruling}
                lineSpacingPt={layout.lineSpacingPt}
                ruleHex={theme.ruleHex}
              />

              {/* Typed notes content */}
              {activePageContent && (
                <g>
                  <SvgZoneText
                    zoneId="cue"
                    zone={layout.cue}
                    lines={activePageContent.cueLines}
                    lineSpacingPt={layout.lineSpacingPt}
                    fontSizePt={layout.textFontSizePt}
                    textHex={theme.textHex}
                    bold
                  />
                  <SvgZoneText
                    zoneId="notes"
                    zone={layout.notes}
                    lines={activePageContent.notesLines}
                    lineSpacingPt={layout.lineSpacingPt}
                    fontSizePt={layout.textFontSizePt}
                    textHex={theme.textHex}
                  />
                  <SvgZoneText
                    zoneId="summary"
                    zone={layout.summary}
                    lines={activePageContent.summaryLines}
                    lineSpacingPt={layout.lineSpacingPt}
                    fontSizePt={layout.textFontSizePt}
                    textHex={theme.textHex}
                  />
                </g>
              )}

              {/* Outer frame & main structural dividers */}
              <rect
                x={layout.body.x}
                y={layout.body.y}
                width={layout.body.width}
                height={layout.body.height}
                fill="none"
                stroke={theme.primaryHex}
                strokeWidth={1.0}
              />
              <line
                x1={layout.notes.box.x}
                y1={layout.body.y}
                x2={layout.notes.box.x}
                y2={layout.summary.box.y}
                stroke={theme.primaryHex}
                strokeWidth={0.9}
              />
              <line
                x1={layout.body.x}
                y1={layout.summary.box.y}
                x2={layout.body.x + layout.body.width}
                y2={layout.summary.box.y}
                stroke={theme.primaryHex}
                strokeWidth={0.9}
              />

              {/* Footer page number */}
              {layout.footerY !== null && (
                <text
                  x={layout.pageWidth / 2}
                  y={layout.footerY}
                  textAnchor="middle"
                  fill={theme.subtleHex}
                  fontFamily="Helvetica, Arial, sans-serif"
                  fontSize={8}
                >
                  {formatTemplate(ui.pageIndicator, {
                    page: safePreviewPage,
                    total: totalPages,
                  })}
                </text>
              )}
            </svg>
          </div>
        </section>

        {/* Geometry & Spec Summary */}
        <section className="panel stack">
          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statPageSize}</span>
              <strong dir="ltr">{`${layout.pageWidth} × ${layout.pageHeight} pt`}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statColumns}</span>
              <strong dir="ltr">{`${round2(layout.cueWidth)} / ${round2(layout.notesWidth)} pt`}</strong>
            </div>
          </div>
          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statHeights}</span>
              <strong dir="ltr">{`${round2(layout.mainHeight)} / ${round2(layout.summaryHeight)} pt`}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statLines}</span>
              <strong>{totalRulings}</strong>
            </div>
          </div>
          <div className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta" style={{ margin: 0 }}>
              {ui.statFilename}
            </span>
            <code className="output" dir="ltr">
              {outputFilename}
            </code>
          </div>
        </section>
      </div>
    </div>
  );
}
