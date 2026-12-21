import { useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCircleCheck,
  IconDownload,
  IconFileCode,
  IconFileTypePdf,
  IconInfoCircle,
  IconPrinter,
  IconRefresh,
  IconShieldCheck,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCENT_SWATCHES,
  buildPlainTextSummary,
  computeDocumentStats,
  computePageDimensionsPt,
  DEFAULT_EXPORT_OPTIONS,
  getSampleDocument,
  hasNonWinAnsi,
  isValidHexColor,
  MARGIN_PRESET_IDS,
  MAX_FILENAME_LENGTH,
  MAX_FONT_SCALE,
  MAX_FOOTER_LENGTH,
  MAX_HEADER_LENGTH,
  MAX_HTML_CHARS,
  MAX_MARGIN_MM,
  MAX_UPLOAD_BYTES,
  MIN_FONT_SCALE,
  MIN_MARGIN_MM,
  ORIENTATION_IDS,
  PAPER_SIZE_IDS,
  parseHtmlDocument,
  resolveMarginMm,
  SAMPLE_IDS,
  sanitizePdfFilename,
  THEME_CONFIGS,
  THEME_IDS,
  validateExportOptions,
  type BlockNode,
  type InlineRun,
  type MarginPresetId,
  type OrientationId,
  type PaperSizeId,
  type PrintExportOptions,
  type SampleId,
  type ThemeConfig,
  type ThemeId,
  type ValidationErrorCode,
} from './htmlDoc';
import { generatePrintPdf } from './pdf';

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function getThemeLabel(id: ThemeId, ui: Record<string, string>): string {
  switch (id) {
    case 'editorial_serif':
      return ui.themeEditorialSerif;
    case 'modern_sans':
      return ui.themeModernSans;
    case 'academic_clean':
      return ui.themeAcademicClean;
    case 'technical_spec':
      return ui.themeTechnicalSpec;
  }
}

function getMarginLabel(id: MarginPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'narrow':
      return ui.marginNarrow;
    case 'normal':
      return ui.marginNormal;
    case 'wide':
      return ui.marginWide;
    case 'custom':
      return ui.marginCustom;
  }
}

function getSampleLabel(id: SampleId, ui: Record<string, string>): string {
  switch (id) {
    case 'release_memo':
      return ui.sampleReleaseMemo;
    case 'quarterly_report':
      return ui.sampleQuarterlyReport;
    case 'api_quickstart':
      return ui.sampleApiQuickstart;
  }
}

function getSwatchLabel(id: string, ui: Record<string, string>): string {
  switch (id) {
    case 'slate_blue':
      return ui.swatchSlateBlue;
    case 'forest_teal':
      return ui.swatchForestTeal;
    case 'burgundy':
      return ui.swatchBurgundy;
    case 'bronze':
      return ui.swatchBronze;
    case 'charcoal':
      return ui.swatchCharcoal;
    case 'plum':
      return ui.swatchPlum;
    default:
      return id;
  }
}

function getErrorText(code: ValidationErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty_html':
      return ui.errEmptyHtml;
    case 'too_long':
      return ui.errTooLong;
    case 'margin_range':
      return ui.errMarginRange;
    case 'font_scale_range':
      return ui.errFontScaleRange;
    case 'accent_invalid':
      return ui.errAccentInvalid;
  }
}

function sampleFilename(id: SampleId): string {
  switch (id) {
    case 'release_memo':
      return 'product-release-memo.pdf';
    case 'quarterly_report':
      return 'q1-operational-summary.pdf';
    case 'api_quickstart':
      return 'api-quickstart-guide.pdf';
  }
}

function renderInlineRuns(
  runs: readonly InlineRun[],
  theme: ThemeConfig,
  accentHex: string,
  keyPrefix: string,
): ReactNode[] {
  return runs.map((run, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (run.type) {
      case 'text':
        return <span key={key}>{run.value}</span>;
      case 'bold':
        return <strong key={key}>{renderInlineRuns(run.children, theme, accentHex, key)}</strong>;
      case 'italic':
        return <em key={key}>{renderInlineRuns(run.children, theme, accentHex, key)}</em>;
      case 'code':
        return (
          <code
            key={key}
            style={{
              backgroundColor: theme.codeBgHex,
              border: `1px solid ${theme.codeBorderHex}`,
              color: theme.codeTextHex,
              borderRadius: '3px',
              padding: '0.06em 0.32em',
              fontSize: '0.88em',
              fontFamily: theme.monoCss,
              direction: 'ltr',
            }}
          >
            {run.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={run.href}
            rel="noopener noreferrer"
            style={{
              color: accentHex,
              textDecoration: 'underline',
              textUnderlineOffset: '2px',
            }}
          >
            {renderInlineRuns(run.children, theme, accentHex, key)}
          </a>
        );
    }
  });
}

function renderPreviewBlocks(
  blocks: readonly BlockNode[],
  theme: ThemeConfig,
  accentHex: string,
  codeFallbackLang: string,
  keyPrefix: string,
): ReactNode[] {
  return blocks.map((block, idx) => {
    const key = `${keyPrefix}-b-${idx}`;
    switch (block.type) {
      case 'heading': {
        const sizeMap: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
          1: '1.78em',
          2: '1.34em',
          3: '1.14em',
          4: '1.03em',
          5: '0.96em',
          6: '0.9em',
        };
        const isH1 = block.level === 1;
        const isH2 = block.level === 2;
        const barStyle = isH1 && theme.coverStyle === 'bar';
        const centeredStyle = isH1 && theme.coverStyle === 'centered';
        const ruleStyle = isH1 && theme.coverStyle === 'rule';
        return (
          <div
            key={key}
            role="heading"
            aria-level={block.level}
            style={{
              fontFamily: theme.headingCss,
              fontSize: sizeMap[block.level],
              fontWeight: 700,
              lineHeight: 1.24,
              color: isH1 || isH2 ? accentHex : theme.inkHex,
              marginTop: isH1 ? '0' : isH2 ? '1.15em' : '0.9em',
              marginBottom: isH1 ? '0.6em' : '0.45em',
              paddingInlineStart: barStyle ? '0.65em' : '0',
              borderInlineStart: barStyle ? `4px solid ${accentHex}` : 'none',
              textAlign: centeredStyle ? 'center' : 'start',
              paddingBottom: ruleStyle || (theme.headingUnderline && (isH1 || isH2)) ? '0.24em' : '0',
              borderBottom: ruleStyle
                ? `2px solid ${accentHex}`
                : theme.headingUnderline && isH1
                  ? `1.5px solid ${accentHex}`
                  : theme.headingUnderline && isH2
                    ? `1px solid ${theme.borderHex}`
                    : 'none',
              breakAfter: 'avoid',
            }}
          >
            {renderInlineRuns(block.children, theme, accentHex, key)}
          </div>
        );
      }

      case 'paragraph':
        return (
          <p
            key={key}
            style={{
              margin: '0 0 0.72em 0',
              color: theme.inkHex,
              overflowWrap: 'anywhere',
            }}
          >
            {renderInlineRuns(block.children, theme, accentHex, key)}
          </p>
        );

      case 'hr':
        return (
          <hr
            key={key}
            style={{
              border: 'none',
              borderTop: `1px solid ${theme.borderHex}`,
              margin: '1.05em 0',
            }}
          />
        );

      case 'list': {
        const listStyle = {
          margin: '0 0 0.8em 0',
          paddingInlineStart: '1.4em',
          color: theme.inkHex,
        };
        const items = block.items.map((item, liIdx) => (
          <li
            key={`${key}-li-${liIdx}`}
            style={{
              marginBottom: '0.28em',
              overflowWrap: 'anywhere',
            }}
          >
            {renderInlineRuns(item, theme, accentHex, `${key}-li-${liIdx}`)}
          </li>
        ));
        return block.ordered ? (
          <ol key={key} style={listStyle}>
            {items}
          </ol>
        ) : (
          <ul key={key} style={listStyle}>
            {items}
          </ul>
        );
      }

      case 'blockquote':
        return (
          <blockquote
            key={key}
            style={{
              margin: '0.75em 0',
              padding: '0.6em 0.9em',
              borderInlineStart: `3.5px solid ${accentHex}`,
              backgroundColor: theme.quoteBgHex,
              color: theme.mutedHex,
              fontStyle: 'italic',
              borderRadius: '0 4px 4px 0',
              breakInside: 'avoid',
            }}
          >
            {renderPreviewBlocks(block.blocks, theme, accentHex, codeFallbackLang, key)}
          </blockquote>
        );

      case 'code':
        return (
          <div
            key={key}
            style={{
              margin: '0.8em 0',
              borderRadius: '5px',
              border: `1px solid ${theme.codeBorderHex}`,
              borderInlineStart: `3px solid ${accentHex}`,
              backgroundColor: theme.codeBgHex,
              overflow: 'hidden',
              direction: 'ltr',
              breakInside: 'avoid',
            }}
          >
            <div
              style={{
                fontSize: '0.68em',
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: theme.mutedHex,
                padding: '0.32em 0.75em',
                borderBottom: `1px solid ${theme.codeBorderHex}`,
                fontFamily: theme.monoCss,
              }}
            >
              {(block.language || codeFallbackLang).toUpperCase()}
            </div>
            <pre
              style={{
                margin: 0,
                padding: '0.7em 0.85em',
                fontSize: '0.83em',
                lineHeight: 1.45,
                fontFamily: theme.monoCss,
                color: theme.codeTextHex,
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                direction: 'ltr',
              }}
            >
              {block.value}
            </pre>
          </div>
        );

      case 'table':
        return (
          <div
            key={key}
            className="table-scroll"
            style={{
              margin: '0.85em 0',
              breakInside: 'avoid',
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '0.88em',
                borderBottom: `2px solid ${accentHex}`,
              }}
            >
              {block.hasHeader && block.headers.length > 0 && (
                <thead>
                  <tr>
                    {block.headers.map((cell, ci) => (
                      <th
                        key={`${key}-th-${ci}`}
                        style={{
                          textAlign: 'start',
                          backgroundColor: accentHex,
                          color: '#ffffff',
                          padding: '0.45em 0.6em',
                          fontWeight: 700,
                          borderBottom: `1px solid ${accentHex}`,
                        }}
                      >
                        {renderInlineRuns(cell, theme, accentHex, `${key}-th-${ci}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {block.rows.map((row, ri) => (
                  <tr
                    key={`${key}-tr-${ri}`}
                    style={{
                      backgroundColor: ri % 2 === 1 ? theme.tableZebraHex : 'transparent',
                    }}
                  >
                    {row.map((cell, ci) => (
                      <td
                        key={`${key}-td-${ri}-${ci}`}
                        style={{
                          padding: '0.42em 0.6em',
                          borderBottom: `1px solid ${theme.borderHex}`,
                          color: theme.inkHex,
                          verticalAlign: 'top',
                        }}
                      >
                        {renderInlineRuns(cell, theme, accentHex, `${key}-td-${ri}-${ci}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  });
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeSample, setActiveSample] = useState<SampleId>('release_memo');
  const [htmlInput, setHtmlInput] = useState<string>(() => getSampleDocument('release_memo'));
  const [options, setOptions] = useState<PrintExportOptions>(DEFAULT_EXPORT_OPTIONS);
  const [exporting, setExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const parsedDoc = useMemo(() => parseHtmlDocument(htmlInput), [htmlInput]);
  const stats = useMemo(
    () => computeDocumentStats(parsedDoc, options),
    [parsedDoc, options],
  );
  const plainText = useMemo(
    () => buildPlainTextSummary(parsedDoc.blocks),
    [parsedDoc.blocks],
  );
  const validationErrors = useMemo(
    () => validateExportOptions(htmlInput, options),
    [htmlInput, options],
  );

  const hasUnicodeNotice = useMemo(() => {
    const check = `${plainText} ${options.headerTitle} ${options.footerNote}`;
    return hasNonWinAnsi(check);
  }, [plainText, options.headerTitle, options.footerNote]);

  const theme = THEME_CONFIGS[options.theme];
  const safeAccent = isValidHexColor(options.accentHex)
    ? options.accentHex.trim()
    : ACCENT_SWATCHES[0].hex;
  const marginMm = resolveMarginMm(options);
  const pageDims = computePageDimensionsPt(options.paperSize, options.orientation);
  const paperLabelShort = options.paperSize === 'a4' ? 'A4' : 'US Letter';
  const orientationLabel =
    options.orientation === 'portrait' ? ui.orientationPortrait : ui.orientationLandscape;

  const printCss = useMemo(() => {
    const pageKeyword = options.paperSize === 'a4' ? 'A4' : 'letter';
    const orientKeyword = options.orientation === 'landscape' ? 'landscape' : 'portrait';
    return `@media print {
  @page {
    size: ${pageKeyword} ${orientKeyword};
    margin: ${marginMm}mm;
  }
  body * {
    visibility: hidden !important;
  }
  .html-pdf-print-sheet,
  .html-pdf-print-sheet * {
    visibility: visible !important;
  }
  .html-pdf-print-sheet {
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    max-width: none !important;
    min-height: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    border: none !important;
    box-shadow: none !important;
    background: #ffffff !important;
  }
  .html-pdf-print-sheet thead {
    display: table-header-group;
  }
  .html-pdf-print-sheet tr,
  .html-pdf-print-sheet blockquote,
  .html-pdf-print-sheet pre {
    break-inside: avoid;
  }
}`;
  }, [options.paperSize, options.orientation, marginMm]);

  const updateOption = <K extends keyof PrintExportOptions>(
    key: K,
    value: PrintExportOptions[K],
  ) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const handleLoadSample = (id: SampleId) => {
    setActiveSample(id);
    setHtmlInput(getSampleDocument(id));
    setOptions((prev) => ({
      ...prev,
      filename: sampleFilename(id),
    }));
    setStatusMessage(null);
  };

  const handleUploadChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.html') && !lowerName.endsWith('.htm')) {
      setStatusMessage({ kind: 'error', text: ui.errUploadType });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setStatusMessage({ kind: 'error', text: ui.errUploadSize });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content) {
        setStatusMessage({ kind: 'error', text: ui.errUploadRead });
        return;
      }
      const baseName = file.name.replace(/\.(html|htm)$/i, '');
      setHtmlInput(content.slice(0, MAX_HTML_CHARS + 1));
      setOptions((prev) => ({
        ...prev,
        filename: sanitizePdfFilename(baseName),
      }));
      setStatusMessage({
        kind: 'success',
        text: fillTemplate(ui.uploadSuccess, { filename: file.name }),
      });
    };
    reader.onerror = () => {
      setStatusMessage({ kind: 'error', text: ui.errUploadRead });
    };
    reader.readAsText(file);
  };

  const handleExportPdf = async () => {
    if (validationErrors.length > 0 || exporting) return;
    setExporting(true);
    setStatusMessage(null);
    try {
      const result = await generatePrintPdf(htmlInput, options, {
        docTitleFallback: ui.docTitleFallback,
        pageLabel: ui.previewPageLabel,
        codeFallbackLang: ui.codeFallbackLang,
      });
      const filename = sanitizePdfFilename(options.filename);
      const safeBytes = new Uint8Array(result.bytes.slice());
      const blob = new Blob([safeBytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = filename;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
      setStatusMessage({
        kind: 'success',
        text: fillTemplate(ui.exportSuccess, {
          filename,
          pages: formatNumber(lang, result.pageCount),
        }),
      });
    } catch {
      setStatusMessage({ kind: 'error', text: ui.exportError });
    } finally {
      setExporting(false);
    }
  };

  const handleBrowserPrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const hasUnsafeStripped =
    stats.unsafeTagsStripped > 0 ||
    stats.eventHandlersStripped > 0 ||
    stats.unsafeUrlsStripped > 0;

  const previewPaddingPx = Math.max(18, Math.min(44, Math.round(marginMm * 1.15)));
  const previewFontPx = Math.round(
    (theme.baseFontPt * (Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, options.fontScalePercent)) / 100) * 1.24) * 10,
  ) / 10;

  const aspectRatioCss = `${Math.round(pageDims.widthMm)} / ${Math.round(pageDims.heightMm)}`;

  return (
    <div dir={dir} className="stack" style={{ gap: '1.25rem' }}>
      <style>{printCss}</style>

      {/* Top stats strip */}
      <div
        role="region"
        aria-label={ui.statsRegionLabel}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
          gap: '0.65rem',
        }}
      >
        <div className="panel" style={{ padding: '0.65rem 0.8rem' }}>
          <div className="meta">{ui.statWords}</div>
          <div className="stat" style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, stats.words)}
          </div>
        </div>
        <div className="panel" style={{ padding: '0.65rem 0.8rem' }}>
          <div className="meta">{ui.statChars}</div>
          <div className="stat" style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, stats.chars)}
          </div>
        </div>
        <div className="panel" style={{ padding: '0.65rem 0.8rem' }}>
          <div className="meta">{ui.statHeadings}</div>
          <div className="stat" style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, stats.headings)}
          </div>
        </div>
        <div className="panel" style={{ padding: '0.65rem 0.8rem' }}>
          <div className="meta">{ui.statTables}</div>
          <div className="stat" style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, stats.tables)}
          </div>
        </div>
        <div className="panel" style={{ padding: '0.65rem 0.8rem' }}>
          <div className="meta">{ui.statCodeBlocks}</div>
          <div className="stat" style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, stats.codeBlocks)}
          </div>
        </div>
        <div className="panel" style={{ padding: '0.65rem 0.8rem' }}>
          <div className="meta">{ui.statListItems}</div>
          <div className="stat" style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, stats.listItems)}
          </div>
        </div>
        <div className="panel" style={{ padding: '0.65rem 0.8rem' }}>
          <div className="meta">{ui.statLinks}</div>
          <div className="stat" style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, stats.links)}
          </div>
        </div>
        <div className="panel" style={{ padding: '0.65rem 0.8rem' }}>
          <div className="meta">{ui.statEstPages}</div>
          <div className="stat" style={{ fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
            {formatNumber(lang, stats.estimatedPages)}
          </div>
        </div>
      </div>

      {/* Main split workspace */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left column: HTML Input & Print Settings */}
        <div className="stack" style={{ gap: '1rem', minWidth: 0 }}>
          {/* Source & samples panel */}
          <section className="panel stack" style={{ gap: '0.85rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconFileCode size={18} aria-hidden="true" />
                {ui.sectionSource}
              </h2>
              <div className="actions" style={{ gap: '0.4rem' }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".html,.htm,text/html"
                  onChange={handleUploadChange}
                  style={{ display: 'none' }}
                  aria-label={ui.uploadButton}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconUpload size={16} aria-hidden="true" />
                  {ui.uploadButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleLoadSample(activeSample)}
                >
                  <IconRefresh size={16} aria-hidden="true" />
                  {ui.resetSample}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setHtmlInput('');
                    setStatusMessage(null);
                  }}
                >
                  <IconTrash size={16} aria-hidden="true" />
                  {ui.clearEditor}
                </button>
              </div>
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {SAMPLE_IDS.map((sampleId) => (
                <button
                  key={sampleId}
                  type="button"
                  className={activeSample === sampleId ? 'btn primary' : 'btn'}
                  onClick={() => handleLoadSample(sampleId)}
                >
                  {getSampleLabel(sampleId, ui)}
                </button>
              ))}
            </div>

            <label className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.editorLabel}</span>
              <textarea
                value={htmlInput}
                onChange={(e) => {
                  setHtmlInput(e.target.value);
                  if (statusMessage?.kind === 'error') setStatusMessage(null);
                }}
                placeholder={ui.editorPlaceholder}
                rows={12}
                spellCheck={false}
                style={{
                  width: '100%',
                  minHeight: '220px',
                  fontFamily: theme.monoCss,
                  fontSize: '0.82rem',
                  lineHeight: 1.5,
                  direction: 'ltr',
                  resize: 'vertical',
                }}
              />
            </label>

            {/* Sanitizer badge */}
            <div
              role="status"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.2rem',
                padding: '0.6rem 0.75rem',
                borderRadius: '8px',
                border: hasUnsafeStripped
                  ? '1px solid var(--accent, #b45309)'
                  : '1px solid var(--line, #cbd5e1)',
                background: hasUnsafeStripped
                  ? 'rgba(180, 83, 9, 0.08)'
                  : 'rgba(15, 118, 110, 0.08)',
                fontSize: '0.86rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                <IconShieldCheck size={17} aria-hidden="true" />
                {hasUnsafeStripped
                  ? fillTemplate(ui.sanitizerStripped, {
                      tags: formatNumber(lang, stats.unsafeTagsStripped),
                      handlers: formatNumber(lang, stats.eventHandlersStripped),
                      urls: formatNumber(lang, stats.unsafeUrlsStripped),
                    })
                  : ui.sanitizerClean}
              </div>
              {stats.unsafeTagsStripped > 0 && (
                <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {fillTemplate(ui.sanitizerBreakdown, {
                    script: formatNumber(lang, parsedDoc.sanitize.strippedScriptCount),
                    style: formatNumber(lang, parsedDoc.sanitize.strippedStyleCount),
                    iframe: formatNumber(lang, parsedDoc.sanitize.strippedIframeCount),
                    svg: formatNumber(lang, parsedDoc.sanitize.strippedSvgCount),
                    other: formatNumber(lang, parsedDoc.sanitize.strippedOtherCount),
                  })}
                </div>
              )}
            </div>

            {hasUnicodeNotice && (
              <div
                role="note"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.45rem',
                  padding: '0.6rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid var(--line, #cbd5e1)',
                  fontSize: '0.84rem',
                }}
              >
                <IconInfoCircle size={17} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                <span>{ui.unicodeNotice}</span>
              </div>
            )}
          </section>

          {/* Layout & Theme Settings */}
          <section className="panel stack" style={{ gap: '0.9rem' }}>
            <h2 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={18} aria-hidden="true" />
              {ui.sectionLayout}
            </h2>

            {/* Print Theme */}
            <label className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.themeLabel}</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))', gap: '0.4rem' }}>
                {THEME_IDS.map((themeId) => (
                  <button
                    key={themeId}
                    type="button"
                    className={options.theme === themeId ? 'btn primary' : 'btn'}
                    onClick={() => updateOption('theme', themeId)}
                    style={{ justifyContent: 'center' }}
                  >
                    {getThemeLabel(themeId, ui)}
                  </button>
                ))}
              </div>
            </label>

            {/* Accent swatches */}
            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.accentLabel}</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                {ACCENT_SWATCHES.map((swatch) => {
                  const active = safeAccent.toLowerCase() === swatch.hex.toLowerCase();
                  const label = getSwatchLabel(swatch.id, ui);
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      aria-label={label}
                      title={label}
                      aria-pressed={active}
                      onClick={() => updateOption('accentHex', swatch.hex)}
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '999px',
                        backgroundColor: swatch.hex,
                        border: active ? '2px solid #0f172a' : '2px solid transparent',
                        outline: active ? '2px solid #ffffff' : 'none',
                        outlineOffset: '-4px',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    />
                  );
                })}
                <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {safeAccent.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Paper & Orientation */}
            <div className="pair">
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.paperSizeLabel}</span>
                <select
                  value={options.paperSize}
                  onChange={(e) => updateOption('paperSize', e.target.value as PaperSizeId)}
                >
                  {PAPER_SIZE_IDS.map((pid) => (
                    <option key={pid} value={pid}>
                      {pid === 'a4' ? ui.paperA4 : ui.paperLetter}
                    </option>
                  ))}
                </select>
              </label>

              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.orientationLabel}</span>
                <select
                  value={options.orientation}
                  onChange={(e) => updateOption('orientation', e.target.value as OrientationId)}
                >
                  {ORIENTATION_IDS.map((oid) => (
                    <option key={oid} value={oid}>
                      {oid === 'portrait' ? ui.orientationPortrait : ui.orientationLandscape}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Margins */}
            <div className="pair">
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.marginLabel}</span>
                <select
                  value={options.marginPreset}
                  onChange={(e) => updateOption('marginPreset', e.target.value as MarginPresetId)}
                >
                  {MARGIN_PRESET_IDS.map((mid) => (
                    <option key={mid} value={mid}>
                      {getMarginLabel(mid, ui)}
                    </option>
                  ))}
                </select>
              </label>

              {options.marginPreset === 'custom' ? (
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.customMarginLabel}</span>
                  <input
                    type="number"
                    min={MIN_MARGIN_MM}
                    max={MAX_MARGIN_MM}
                    step={1}
                    value={options.customMarginMm}
                    onChange={(e) => updateOption('customMarginMm', Number(e.target.value))}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  />
                </label>
              ) : (
                <div className="stack" style={{ gap: '0.3rem', justifyContent: 'flex-end' }}>
                  <span className="meta">{ui.fontScaleLabel}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatPercent(lang, options.fontScalePercent / 100)}
                  </strong>
                </div>
              )}
            </div>

            <Range
              label={ui.fontScaleLabel}
              value={options.fontScalePercent}
              min={MIN_FONT_SCALE}
              max={MAX_FONT_SCALE}
              step={1}
              unit="%"
              onChange={(val) => updateOption('fontScalePercent', val)}
            />

            {/* Header & Footer */}
            <div className="pair">
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.headerTitleLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_HEADER_LENGTH}
                  value={options.headerTitle}
                  placeholder={ui.headerTitlePlaceholder}
                  onChange={(e) => updateOption('headerTitle', e.target.value)}
                />
              </label>
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.footerNoteLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_FOOTER_LENGTH}
                  value={options.footerNote}
                  placeholder={ui.footerNotePlaceholder}
                  onChange={(e) => updateOption('footerNote', e.target.value)}
                />
              </label>
            </div>

            <div className="pair" style={{ alignItems: 'end' }}>
              <label className="stack" style={{ gap: '0.3rem' }}>
                <span className="meta">{ui.filenameLabel}</span>
                <input
                  type="text"
                  maxLength={MAX_FILENAME_LENGTH}
                  value={options.filename}
                  placeholder={ui.filenamePlaceholder}
                  onChange={(e) => updateOption('filename', e.target.value)}
                  style={{ direction: 'ltr' }}
                />
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  minHeight: '40px',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={options.showPageNumbers}
                  onChange={(e) => updateOption('showPageNumbers', e.target.checked)}
                />
                <span>{ui.togglePageNumbers}</span>
              </label>
            </div>

            {/* Validation errors */}
            {validationErrors.length > 0 && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem',
                  padding: '0.65rem 0.8rem',
                  borderRadius: '8px',
                  border: '1px solid #b91c1c',
                  backgroundColor: 'rgba(185, 28, 28, 0.08)',
                  color: '#991b1b',
                  fontSize: '0.88rem',
                }}
              >
                {validationErrors.map((code) => (
                  <div key={code} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconAlertTriangle size={16} aria-hidden="true" />
                    <span>{getErrorText(code, ui)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Status message */}
            {statusMessage && (
              <div
                role={statusMessage.kind === 'error' ? 'alert' : 'status'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.6rem 0.8rem',
                  borderRadius: '8px',
                  border:
                    statusMessage.kind === 'error' ? '1px solid #b91c1c' : '1px solid #0f766e',
                  backgroundColor:
                    statusMessage.kind === 'error'
                      ? 'rgba(185, 28, 28, 0.08)'
                      : 'rgba(15, 118, 110, 0.08)',
                  fontSize: '0.88rem',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  {statusMessage.kind === 'error' ? (
                    <IconAlertTriangle size={16} aria-hidden="true" />
                  ) : (
                    <IconCircleCheck size={16} aria-hidden="true" />
                  )}
                  {statusMessage.text}
                </span>
                <button
                  type="button"
                  className="btn"
                  aria-label={ui.dismissLabel}
                  onClick={() => setStatusMessage(null)}
                  style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                >
                  ×
                </button>
              </div>
            )}

            {/* Export Actions */}
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn primary"
                disabled={validationErrors.length > 0 || exporting}
                onClick={handleExportPdf}
              >
                {exporting ? (
                  <IconFileTypePdf size={18} aria-hidden="true" />
                ) : (
                  <IconDownload size={18} aria-hidden="true" />
                )}
                {exporting ? ui.exportingPdfButton : ui.exportPdfButton}
              </button>

              <button
                type="button"
                className="btn"
                disabled={parsedDoc.blocks.length === 0}
                onClick={handleBrowserPrint}
              >
                <IconPrinter size={18} aria-hidden="true" />
                {ui.printPdfButton}
              </button>

              <Copy text={plainText} common={common}>
                {ui.copyTextButton}
              </Copy>
            </div>
          </section>
        </div>

        {/* Right column: Safe live A4/Letter preview */}
        <section className="panel stack" style={{ gap: '0.75rem', minWidth: 0 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconFileTypePdf size={18} aria-hidden="true" />
              {ui.previewHeading}
            </h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {fillTemplate(ui.previewMetaSheet, {
                paper: paperLabelShort,
                orientation: orientationLabel,
                margin: formatNumber(lang, marginMm),
                scale: formatNumber(lang, options.fontScalePercent),
              })}
            </span>
          </div>

          <div
            style={{
              backgroundColor: 'var(--bg-soft, #f1f5f9)',
              borderRadius: '10px',
              padding: '0.85rem',
              overflowX: 'auto',
              border: '1px solid var(--line, #cbd5e1)',
            }}
          >
            <article
              className="html-pdf-print-sheet"
              style={{
                backgroundColor: '#ffffff',
                color: theme.inkHex,
                border: `1px solid ${theme.borderHex}`,
                borderRadius: '3px',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
                padding: `${previewPaddingPx}px`,
                width: '100%',
                maxWidth: options.orientation === 'landscape' ? '760px' : '640px',
                margin: '0 auto',
                minHeight: '340px',
                aspectRatio: parsedDoc.blocks.length > 0 ? aspectRatioCss : undefined,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                fontFamily: theme.bodyCss,
                fontSize: `${previewFontPx}px`,
                lineHeight: theme.lineHeight,
                boxSizing: 'border-box',
              }}
            >
              <div>
                {options.headerTitle.trim() && (
                  <header
                    style={{
                      fontSize: '0.72em',
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      color: theme.mutedHex,
                      borderBottom: `1px solid ${theme.borderHex}`,
                      paddingBottom: '0.45em',
                      marginBottom: '1.1em',
                    }}
                  >
                    {options.headerTitle.trim()}
                  </header>
                )}

                {parsedDoc.blocks.length === 0 ? (
                  <div
                    style={{
                      padding: '2.5rem 1rem',
                      textAlign: 'center',
                      color: theme.mutedHex,
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: '0.35rem', color: theme.inkHex }}>
                      {ui.previewEmptyTitle}
                    </div>
                    <div>{ui.previewEmptyBody}</div>
                  </div>
                ) : (
                  <div>
                    {renderPreviewBlocks(
                      parsedDoc.blocks,
                      theme,
                      safeAccent,
                      ui.codeFallbackLang,
                      'preview',
                    )}
                  </div>
                )}
              </div>

              {(options.footerNote.trim() || options.showPageNumbers) && (
                <footer
                  style={{
                    marginTop: '1.6em',
                    paddingTop: '0.5em',
                    borderTop: `1px solid ${theme.borderHex}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    fontSize: '0.72em',
                    color: theme.mutedHex,
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontStyle: 'italic' }}>{options.footerNote.trim()}</span>
                  {options.showPageNumbers && (
                    <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                      {fillTemplate(ui.previewPageLabel, {
                        page: formatNumber(lang, 1),
                        total: formatNumber(lang, stats.estimatedPages),
                      })}
                    </span>
                  )}
                </footer>
              )}
            </article>
          </div>
        </section>
      </div>
    </div>
  );
}
