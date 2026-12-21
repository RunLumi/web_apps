import { useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconEye,
  IconFileText,
  IconFileTypePdf,
  IconInfoCircle,
  IconListDetails,
  IconRefresh,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildPlainTextSummary,
  computeDocumentStats,
  DEFAULT_EXPORT_OPTIONS,
  extractDocumentTitle,
  extractToc,
  getPresetDocument,
  hasNonWinAnsi,
  MARGIN_PRESET_IDS,
  MARGIN_PRESETS,
  MAX_FILENAME_LENGTH,
  MAX_HEADER_LENGTH,
  MAX_LINE_HEIGHT,
  MAX_MARKDOWN_CHARS,
  MAX_UPLOAD_BYTES,
  MIN_FONT_SIZE,
  MIN_LINE_HEIGHT,
  PAPER_SIZE_IDS,
  PAPER_SPECS,
  parseMarkdown,
  PRESET_IDS,
  sanitizePdfFilename,
  THEME_CONFIGS,
  THEME_IDS,
  validateExportOptions,
  MAX_FONT_SIZE,
  type BlockNode,
  type ExportOptions,
  type InlineNode,
  type MarginPresetId,
  type PaperSizeId,
  type PresetId,
  type ThemeConfig,
  type ThemeId,
  type ValidationErrorCode,
} from './markdownPdf';
import { generateStyledPdf } from './pdf';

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

function triggerBlobDownload(data: BlobPart, filename: string, mimeType: string): void {
  const blob = new Blob([data], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function getThemeLabel(id: ThemeId, ui: Record<string, string>): string {
  switch (id) {
    case 'editorial_serif':
      return ui.themeEditorialSerif;
    case 'modern_sans':
      return ui.themeModernSans;
    case 'technical_docs':
      return ui.themeTechnicalDocs;
    case 'minimal_mono':
      return ui.themeMinimalMono;
    case 'warm_memo':
      return ui.themeWarmMemo;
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
  }
}

function getPresetLabel(id: PresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'technical_rfc':
      return ui.presetTechnicalRfc;
    case 'release_notes':
      return ui.presetReleaseNotes;
    case 'meeting_tasks':
      return ui.presetMeetingTasks;
    case 'academic_brief':
      return ui.presetAcademicBrief;
  }
}

function getErrorMessage(code: ValidationErrorCode, ui: Record<string, string>): string {
  switch (code) {
    case 'empty_markdown':
      return ui.errEmptyMarkdown;
    case 'too_long':
      return ui.errTooLong;
    case 'font_range':
      return ui.errFontRange;
    case 'line_height_range':
      return ui.errLineHeightRange;
  }
}

function renderInlineNodes(nodes: readonly InlineNode[], theme: ThemeConfig, keyPrefix: string): ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case 'text':
        return <span key={key}>{node.value}</span>;
      case 'strong':
        return <strong key={key}>{renderInlineNodes(node.children, theme, key)}</strong>;
      case 'em':
        return <em key={key}>{renderInlineNodes(node.children, theme, key)}</em>;
      case 'strike':
        return <del key={key}>{renderInlineNodes(node.children, theme, key)}</del>;
      case 'code':
        return (
          <code
            key={key}
            style={{
              backgroundColor: theme.codeBgHex,
              border: `1px solid ${theme.codeBorderHex}`,
              color: theme.codeTextHex,
              padding: '0.05em 0.3em',
              borderRadius: '3px',
              fontSize: '0.88em',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            }}
          >
            {node.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={node.href}
            target={node.href.startsWith('#') ? undefined : '_blank'}
            rel={node.href.startsWith('#') ? undefined : 'noopener noreferrer'}
            style={{
              color: theme.linkHex,
              textDecoration: 'underline',
              textUnderlineOffset: '2px',
            }}
          >
            {renderInlineNodes(node.text, theme, key)}
          </a>
        );
    }
  });
}

function renderBlockNodes(
  blocks: readonly BlockNode[],
  theme: ThemeConfig,
  skipFirstH1Index: number,
  ui: Record<string, string>,
  keyPrefix: string,
): ReactNode[] {
  const headingFontCss =
    theme.headingFont === 'serif'
      ? 'Georgia, "Times New Roman", Times, serif'
      : 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  return blocks.map((block, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (block.type === 'heading' && idx === skipFirstH1Index) {
      return null;
    }

    switch (block.type) {
      case 'heading': {
        const sizeEm: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
          1: '1.65em',
          2: '1.3em',
          3: '1.12em',
          4: '1.02em',
          5: '0.95em',
          6: '0.9em',
        };
        const showRule = theme.headingUnderline && (block.level === 1 || block.level === 2);
        return (
          <div
            key={key}
            role="heading"
            aria-level={Math.min(6, Math.max(2, block.level + 1))}
            style={{
              fontFamily: headingFontCss,
              fontSize: sizeEm[block.level],
              fontWeight: 700,
              lineHeight: 1.25,
              color: block.level <= 2 ? theme.accentDarkHex : theme.inkHex,
              marginTop: idx === 0 ? 0 : block.level <= 2 ? '1.15em' : '0.9em',
              marginBottom: '0.45em',
              paddingBottom: showRule ? '0.2em' : 0,
              borderBottom: showRule
                ? `${block.level === 1 ? '1.5px' : '1px'} solid ${block.level === 1 ? theme.accentHex : theme.borderHex}`
                : 'none',
            }}
          >
            {renderInlineNodes(block.children, theme, key)}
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
            }}
          >
            {renderInlineNodes(block.children, theme, key)}
          </p>
        );

      case 'hr':
        return (
          <hr
            key={key}
            style={{
              border: 0,
              borderTop: `1px solid ${theme.borderHex}`,
              margin: '1em 0',
            }}
          />
        );

      case 'code':
        return (
          <div
            key={key}
            style={{
              margin: '0.75em 0',
              borderRadius: '4px',
              overflow: 'hidden',
              backgroundColor: theme.codeBgHex,
              border: `1px solid ${theme.codeBorderHex}`,
              borderLeft: `3px solid ${theme.accentHex}`,
            }}
          >
            <div
              style={{
                padding: '0.22em 0.7em',
                fontSize: '0.68em',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: theme.mutedHex,
                borderBottom: `1px solid ${theme.codeBorderHex}`,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              }}
            >
              {block.lang || ui.codeFallbackLang}
            </div>
            <pre
              dir="ltr"
              style={{
                margin: 0,
                padding: '0.65em 0.75em',
                fontSize: '0.82em',
                lineHeight: 1.42,
                color: theme.codeTextHex,
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              }}
            >
              <code>{block.value}</code>
            </pre>
          </div>
        );

      case 'blockquote':
        return (
          <blockquote
            key={key}
            style={{
              margin: '0.75em 0',
              padding: '0.55em 0.85em',
              backgroundColor: theme.quoteBgHex,
              borderLeft: `3px solid ${theme.accentHex}`,
              color: theme.mutedHex,
              fontStyle: 'italic',
              fontSize: '0.96em',
            }}
          >
            {renderBlockNodes(block.blocks, theme, -1, ui, key)}
          </blockquote>
        );

      case 'list': {
        const ListTag = block.ordered ? 'ol' : 'ul';
        const hasTasks = block.items.some((item) => item.checked !== null);
        return (
          <ListTag
            key={key}
            start={block.ordered ? block.start : undefined}
            style={{
              margin: '0.35em 0 0.72em 0',
              paddingLeft: hasTasks ? '0.2em' : '1.45em',
              listStyleType: hasTasks ? 'none' : block.ordered ? 'decimal' : 'disc',
              color: theme.inkHex,
            }}
          >
            {block.items.map((item, itemIdx) => {
              const itemKey = `${key}-li-${itemIdx}`;
              return (
                <li
                  key={itemKey}
                  style={{
                    marginBottom: '0.28em',
                    color: item.checked ? theme.mutedHex : theme.inkHex,
                  }}
                >
                  {item.checked !== null ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '0.92em',
                        height: '0.92em',
                        marginRight: '0.45em',
                        borderRadius: '2px',
                        border: `1.5px solid ${item.checked ? theme.accentHex : theme.mutedHex}`,
                        backgroundColor: item.checked ? theme.accentHex : '#ffffff',
                        color: '#ffffff',
                        verticalAlign: 'middle',
                        transform: 'translateY(-1px)',
                      }}
                      aria-hidden="true"
                    >
                      {item.checked && <IconCheck size={10} stroke={3} aria-hidden />}
                    </span>
                  ) : null}
                  <span>{renderInlineNodes(item.children, theme, itemKey)}</span>
                  {item.subLists.length > 0 && renderBlockNodes(item.subLists, theme, -1, ui, itemKey)}
                </li>
              );
            })}
          </ListTag>
        );
      }

      case 'table':
        return (
          <div key={key} className="table-scroll" style={{ margin: '0.8em 0' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '0.86em',
                lineHeight: 1.35,
              }}
            >
              <thead>
                <tr>
                  {block.headers.map((cell, cIdx) => (
                    <th
                      key={`${key}-th-${cIdx}`}
                      style={{
                        backgroundColor: theme.tableHeaderBgHex,
                        color: theme.tableHeaderTextHex,
                        textAlign: block.alignments[cIdx] ?? 'left',
                        padding: '0.45em 0.55em',
                        fontWeight: 700,
                        borderBottom: `1.5px solid ${theme.accentHex}`,
                      }}
                    >
                      {renderInlineNodes(cell, theme, `${key}-th-${cIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rIdx) => (
                  <tr
                    key={`${key}-tr-${rIdx}`}
                    style={{
                      backgroundColor: rIdx % 2 === 1 ? theme.tableZebraHex : '#ffffff',
                    }}
                  >
                    {block.alignments.map((align, cIdx) => (
                      <td
                        key={`${key}-td-${rIdx}-${cIdx}`}
                        style={{
                          textAlign: align,
                          padding: '0.4em 0.55em',
                          borderBottom: `1px solid ${theme.borderHex}`,
                          color: theme.inkHex,
                        }}
                      >
                        {renderInlineNodes(row[cIdx] ?? [], theme, `${key}-td-${rIdx}-${cIdx}`)}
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
  const initialPreset = getPresetDocument('technical_rfc');
  const [markdown, setMarkdown] = useState<string>(initialPreset.markdown);
  const [options, setOptions] = useState<ExportOptions>({
    ...DEFAULT_EXPORT_OPTIONS,
    theme: initialPreset.defaultTheme,
    headerTitle: initialPreset.defaultHeaderTitle,
    filename: initialPreset.defaultFilename,
  });
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const localeCode = getLocale(lang).code;
  const intFmt = useMemo(() => new Intl.NumberFormat(localeCode), [localeCode]);

  const blocks = useMemo(() => parseMarkdown(markdown), [markdown]);
  const tocEntries = useMemo(() => extractToc(blocks, 3), [blocks]);
  const docTitle = useMemo(
    () => extractDocumentTitle(blocks, ui.docTitleFallback),
    [blocks, ui.docTitleFallback],
  );
  const stats = useMemo(
    () => computeDocumentStats(markdown, blocks, options),
    [markdown, blocks, options],
  );
  const validation = useMemo(
    () => validateExportOptions(markdown, options),
    [markdown, options],
  );
  const needsTransliteration = useMemo(() => hasNonWinAnsi(markdown), [markdown]);
  const theme = THEME_CONFIGS[options.theme];
  const paper = PAPER_SPECS[options.paperSize];
  const margin = MARGIN_PRESETS[options.margin];

  const firstH1Index = useMemo(
    () => (options.showCoverHeader ? blocks.findIndex((b) => b.type === 'heading' && b.level === 1) : -1),
    [blocks, options.showCoverHeader],
  );

  const plainTextSummary = useMemo(
    () =>
      buildPlainTextSummary(blocks, stats, options, {
        docTitleFallback: ui.docTitleFallback,
        wordsLabel: ui.statWords,
        readTimeLabel: ui.statReadTime,
        pagesLabel: ui.statEstPages,
        headingsLabel: ui.statHeadings,
        tocLabel: ui.tocHeading,
      }),
    [blocks, stats, options, ui],
  );

  const updateOption = <K extends keyof ExportOptions>(key: K, value: ExportOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
    setStatusMessage('');
    setErrorMessage('');
  };

  const applyPreset = (id: PresetId) => {
    const preset = getPresetDocument(id);
    setMarkdown(preset.markdown);
    setOptions((prev) => ({
      ...prev,
      theme: preset.defaultTheme,
      headerTitle: preset.defaultHeaderTitle,
      filename: preset.defaultFilename,
    }));
    setStatusMessage('');
    setErrorMessage('');
  };

  const handleClear = () => {
    setMarkdown('');
    setStatusMessage('');
    setErrorMessage('');
  };

  const handleUploadChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMessage(ui.errUploadSize);
      return;
    }
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.md') && !lowerName.endsWith('.markdown') && !lowerName.endsWith('.txt')) {
      setErrorMessage(ui.errUploadType);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) {
        setErrorMessage(ui.errEmptyMarkdown);
        return;
      }
      if (content.length > MAX_MARKDOWN_CHARS) {
        setErrorMessage(ui.errTooLong);
        return;
      }
      setMarkdown(content);
      const baseName = file.name.replace(/\.(md|markdown|txt)$/i, '');
      setOptions((prev) => ({
        ...prev,
        filename: sanitizePdfFilename(baseName),
      }));
      setErrorMessage('');
      setStatusMessage(formatTemplate(ui.uploadSuccess, { filename: file.name }));
    };
    reader.onerror = () => {
      setErrorMessage(ui.errUploadRead);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDownloadPdf = async () => {
    if (!validation.valid || isExporting) return;
    setIsExporting(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const result = await generateStyledPdf(markdown, options, stats, {
        docTitleFallback: ui.docTitleFallback,
        tocHeading: ui.tocHeading,
        footerNote: ui.pdfFooterNote,
        pageLabel: ui.pdfPageIndicator,
        wordsMeta: ui.coverWordsUnit,
        readTimeMeta: ui.coverReadUnit,
        codeFallbackLang: ui.codeFallbackLang,
      });
      const safeName = sanitizePdfFilename(options.filename);
      const pdfBuffer = result.bytes.slice().buffer as ArrayBuffer;
      triggerBlobDownload(pdfBuffer, safeName, 'application/pdf');
      setStatusMessage(
        formatTemplate(ui.pdfSuccess, {
          filename: safeName,
          pages: intFmt.format(result.pageCount),
          size: formatFileSize(result.bytes.byteLength, lang, {
            b: ui.unitBytes,
            kb: ui.unitKb,
            mb: ui.unitMb,
          }),
        }),
      );
    } catch {
      setErrorMessage(ui.pdfError);
    } finally {
      setIsExporting(false);
    }
  };

  const bodyFontCss =
    theme.bodyFont === 'serif'
      ? 'Georgia, "Times New Roman", Times, serif'
      : 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const headingFontCss =
    theme.headingFont === 'serif'
      ? 'Georgia, "Times New Roman", Times, serif'
      : 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  const safeFilenamePreview = sanitizePdfFilename(options.filename);

  return (
    <div className="stack">
      {/* Presets & file controls */}
      <div className="panel stack">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconFileText size={18} aria-hidden />
            {ui.sectionPresets}
          </strong>
          <div className="actions" style={{ margin: 0 }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              onChange={handleUploadChange}
              style={{ display: 'none' }}
              aria-label={ui.uploadButton}
            />
            <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
              <IconUpload size={17} aria-hidden />
              {ui.uploadButton}
            </button>
            <button type="button" className="btn" onClick={() => applyPreset('technical_rfc')}>
              <IconRefresh size={17} aria-hidden />
              {ui.resetSample}
            </button>
            <button type="button" className="btn" onClick={handleClear}>
              <IconTrash size={17} aria-hidden />
              {ui.clearEditor}
            </button>
          </div>
        </div>
        <div className="actions" style={{ margin: 0 }}>
          {PRESET_IDS.map((id) => (
            <button key={id} type="button" className="btn" onClick={() => applyPreset(id)}>
              {getPresetLabel(id, ui)}
            </button>
          ))}
        </div>
      </div>

      {/* Document stats bar */}
      <div className="meta" role="region" aria-label={ui.statsRegionLabel}>
        <div className="stat">
          <strong>{intFmt.format(stats.words)}</strong>
          <span>{ui.statWords}</span>
        </div>
        <div className="stat">
          <strong>{intFmt.format(stats.chars)}</strong>
          <span>{ui.statChars}</span>
        </div>
        <div className="stat">
          <strong>{formatTemplate(ui.readTimeValue, { min: intFmt.format(stats.readingTimeMinutes) })}</strong>
          <span>{ui.statReadTime}</span>
        </div>
        <div className="stat">
          <strong>{intFmt.format(stats.headings)}</strong>
          <span>{ui.statHeadings}</span>
        </div>
        <div className="stat">
          <strong>{intFmt.format(stats.tables)}</strong>
          <span>{ui.statTables}</span>
        </div>
        <div className="stat">
          <strong>{intFmt.format(stats.codeBlocks)}</strong>
          <span>{ui.statCodeBlocks}</span>
        </div>
        <div className="stat">
          <strong>{intFmt.format(stats.estimatedPages)}</strong>
          <span>{ui.statEstPages}</span>
        </div>
      </div>

      {/* Main split workspace: Editor & Settings | Live Paper Preview */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* LEFT COLUMN */}
        <div className="stack">
          <div className="panel stack">
            <label htmlFor="md-source-input" style={{ fontWeight: 600 }}>
              {ui.editorLabel}
            </label>
            <textarea
              id="md-source-input"
              dir="ltr"
              value={markdown}
              onChange={(e) => {
                setMarkdown(e.target.value);
                setStatusMessage('');
                setErrorMessage('');
              }}
              placeholder={ui.editorPlaceholder}
              rows={18}
              style={{
                width: '100%',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontSize: '0.88rem',
                lineHeight: 1.5,
                resize: 'vertical',
              }}
            />
            {needsTransliteration && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.5rem',
                  fontSize: '0.84rem',
                  padding: '0.55rem 0.7rem',
                  borderRadius: '6px',
                  border: '1px solid var(--border, #cbd5e1)',
                  backgroundColor: 'var(--bg-muted, #f8fafc)',
                }}
              >
                <IconInfoCircle size={17} style={{ flexShrink: 0, marginTop: '0.1rem' }} aria-hidden />
                <span>{ui.winAnsiNotice}</span>
              </div>
            )}
          </div>

          {/* Export settings panel */}
          <div className="panel stack">
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={18} aria-hidden />
              {ui.sectionSettings}
            </strong>

            <div className="pair">
              <label>
                {ui.themeLabel}
                <select
                  value={options.theme}
                  onChange={(e) => updateOption('theme', e.target.value as ThemeId)}
                >
                  {THEME_IDS.map((id) => (
                    <option key={id} value={id}>
                      {getThemeLabel(id, ui)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.paperSizeLabel}
                <select
                  value={options.paperSize}
                  onChange={(e) => updateOption('paperSize', e.target.value as PaperSizeId)}
                >
                  {PAPER_SIZE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {id === 'a4' ? ui.paperA4 : ui.paperLetter}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.marginLabel}
                <select
                  value={options.margin}
                  onChange={(e) => updateOption('margin', e.target.value as MarginPresetId)}
                >
                  {MARGIN_PRESET_IDS.map((id) => (
                    <option key={id} value={id}>
                      {getMarginLabel(id, ui)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.filenameLabel}
                <input
                  type="text"
                  dir="ltr"
                  maxLength={MAX_FILENAME_LENGTH}
                  value={options.filename}
                  placeholder={ui.filenamePlaceholder}
                  onChange={(e) => updateOption('filename', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <Range
                label={ui.fontSizeLabel}
                value={options.fontSizePt}
                min={MIN_FONT_SIZE}
                max={MAX_FONT_SIZE}
                step={0.5}
                unit=" pt"
                onChange={(v) => updateOption('fontSizePt', v)}
              />
              <Range
                label={ui.lineHeightLabel}
                value={options.lineHeight}
                min={MIN_LINE_HEIGHT}
                max={MAX_LINE_HEIGHT}
                step={0.05}
                onChange={(v) => updateOption('lineHeight', v)}
              />
            </div>

            <label>
              {ui.headerTitleLabel}
              <input
                type="text"
                maxLength={MAX_HEADER_LENGTH}
                value={options.headerTitle}
                placeholder={ui.headerTitlePlaceholder}
                onChange={(e) => updateOption('headerTitle', e.target.value)}
              />
            </label>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <label className="row" style={{ gap: '0.5rem', cursor: 'pointer', justifyContent: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={options.showCoverHeader}
                  onChange={(e) => updateOption('showCoverHeader', e.target.checked)}
                />
                <span>{ui.toggleCoverHeader}</span>
              </label>
              <label className="row" style={{ gap: '0.5rem', cursor: 'pointer', justifyContent: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={options.showToc}
                  onChange={(e) => updateOption('showToc', e.target.checked)}
                />
                <span>{ui.toggleToc}</span>
              </label>
              <label className="row" style={{ gap: '0.5rem', cursor: 'pointer', justifyContent: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={options.showPageNumbers}
                  onChange={(e) => updateOption('showPageNumbers', e.target.checked)}
                />
                <span>{ui.togglePageNumbers}</span>
              </label>
            </div>

            {/* Validation errors */}
            {!validation.valid && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.3rem',
                  padding: '0.65rem 0.8rem',
                  borderRadius: '6px',
                  border: '1px solid #dc2626',
                  backgroundColor: '#fef2f2',
                  color: '#991b1b',
                  fontSize: '0.88rem',
                }}
              >
                {validation.errors.map((err) => (
                  <div key={err.code} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconAlertTriangle size={16} aria-hidden />
                    <span>{getErrorMessage(err.code, ui)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Runtime error */}
            {errorMessage && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.65rem 0.8rem',
                  borderRadius: '6px',
                  border: '1px solid #dc2626',
                  backgroundColor: '#fef2f2',
                  color: '#991b1b',
                  fontSize: '0.88rem',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <IconAlertTriangle size={16} aria-hidden />
                  {errorMessage}
                </span>
                <button
                  type="button"
                  className="btn"
                  aria-label={ui.dismissLabel}
                  onClick={() => setErrorMessage('')}
                  style={{ padding: '0.2rem 0.45rem' }}
                >
                  <IconX size={15} aria-hidden />
                </button>
              </div>
            )}

            {/* Success notice */}
            {statusMessage && (
              <div
                role="status"
                aria-live="polite"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.65rem 0.8rem',
                  borderRadius: '6px',
                  border: '1px solid #16a34a',
                  backgroundColor: '#f0fdf4',
                  color: '#166534',
                  fontSize: '0.88rem',
                }}
              >
                <IconCheck size={16} aria-hidden />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Actions */}
            <div className="actions" style={{ margin: 0 }}>
              <button
                type="button"
                className="btn primary"
                disabled={!validation.valid || isExporting}
                onClick={handleDownloadPdf}
              >
                <IconFileTypePdf size={18} aria-hidden />
                {isExporting ? ui.generatingPdf : ui.downloadPdf}
              </button>
              <Copy text={plainTextSummary} common={common}>
                {ui.copySummary}
              </Copy>
            </div>
            <div style={{ fontSize: '0.8rem', opacity: 0.78 }}>
              <code className="output" dir="ltr" style={{ padding: '0.15rem 0.4rem', fontSize: '0.8rem' }}>
                {safeFilenamePreview}
              </code>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Live Styled Paper Preview */}
        <div className="panel stack" style={{ minWidth: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconEye size={18} aria-hidden />
              {ui.previewHeading}
            </strong>
            <span style={{ fontSize: '0.8rem', opacity: 0.75 }}>
              {options.paperSize === 'a4' ? ui.paperA4 : ui.paperLetter} · {getThemeLabel(options.theme, ui)}
            </span>
          </div>

          <div
            dir="ltr"
            style={{
              backgroundColor: '#e2e8f0',
              borderRadius: '8px',
              padding: '0.9rem',
              overflowX: 'auto',
            }}
          >
            <article
              aria-label={ui.previewPaperAria}
              style={{
                backgroundColor: '#ffffff',
                color: theme.inkHex,
                border: `1px solid ${theme.borderHex}`,
                boxShadow: '0 4px 18px rgba(15, 23, 42, 0.12)',
                borderRadius: '2px',
                minHeight: paper.id === 'a4' ? '520px' : '490px',
                padding: margin.previewPaddingPct,
                fontFamily: bodyFontCss,
                fontSize: `${Math.max(11, Math.round(options.fontSizePt * 1.25))}px`,
                lineHeight: options.lineHeight,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '1.25rem',
                minWidth: 0,
                wordBreak: 'break-word',
              }}
            >
              <div>
                {/* Running header preview when cover is off */}
                {!options.showCoverHeader && options.headerTitle.trim() && (
                  <div
                    style={{
                      fontSize: '0.68em',
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: theme.mutedHex,
                      borderBottom: `1px solid ${theme.borderHex}`,
                      paddingBottom: '0.35em',
                      marginBottom: '1em',
                    }}
                  >
                    {options.headerTitle}
                  </div>
                )}

                {/* Cover Header Block */}
                {options.showCoverHeader && blocks.length > 0 && (
                  <div
                    style={
                      theme.coverStyle === 'boxed'
                        ? {
                            backgroundColor: theme.surfaceTintHex,
                            border: `1px solid ${theme.borderHex}`,
                            borderTop: `4px solid ${theme.accentHex}`,
                            padding: '0.9em 1em',
                            marginBottom: '1.15em',
                          }
                        : theme.coverStyle === 'band'
                          ? {
                              borderLeft: `4.5px solid ${theme.accentHex}`,
                              borderBottom: `1px solid ${theme.borderHex}`,
                              padding: '0.2em 0 0.7em 0.9em',
                              marginBottom: '1.15em',
                            }
                          : {
                              borderTop: `2.5px solid ${theme.accentHex}`,
                              borderBottom: `1px solid ${theme.accentHex}`,
                              padding: '0.75em 0 0.65em 0',
                              marginBottom: '1.15em',
                            }
                    }
                  >
                    {options.headerTitle.trim() &&
                      options.headerTitle.trim().toLowerCase() !== docTitle.toLowerCase() && (
                        <div
                          style={{
                            fontSize: '0.68em',
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                            textTransform: 'uppercase',
                            color: theme.accentHex,
                            marginBottom: '0.25em',
                          }}
                        >
                          {options.headerTitle}
                        </div>
                      )}
                    <div
                      style={{
                        fontFamily: headingFontCss,
                        fontSize: '1.6em',
                        fontWeight: 700,
                        lineHeight: 1.2,
                        color: theme.accentDarkHex,
                        marginBottom: '0.3em',
                      }}
                    >
                      {docTitle}
                    </div>
                    <div
                      style={{
                        fontSize: '0.75em',
                        color: theme.mutedHex,
                        fontStyle: theme.coverStyle === 'rule' ? 'italic' : 'normal',
                      }}
                    >
                      {formatTemplate(ui.coverMetaPreview, {
                        words: intFmt.format(stats.words),
                        min: intFmt.format(stats.readingTimeMinutes),
                      })}
                    </div>
                  </div>
                )}

                {/* Auto TOC Preview */}
                {options.showToc && tocEntries.length > 0 && (
                  <nav
                    aria-label={ui.tocHeading}
                    style={{
                      backgroundColor: theme.surfaceTintHex,
                      border: `1px solid ${theme.borderHex}`,
                      padding: '0.65em 0.85em',
                      marginBottom: '1.15em',
                      fontSize: '0.84em',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35em',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        fontSize: '0.82em',
                        color: theme.accentHex,
                        borderBottom: `1px solid ${theme.borderHex}`,
                        paddingBottom: '0.28em',
                        marginBottom: '0.45em',
                      }}
                    >
                      <IconListDetails size={14} aria-hidden />
                      {ui.tocHeading}
                    </div>
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {tocEntries.slice(0, 12).map((entry) => (
                        <li
                          key={entry.id}
                          style={{
                            paddingLeft: `${(entry.level - 1) * 0.95}em`,
                            marginBottom: '0.18em',
                            color: entry.level === 1 ? theme.inkHex : theme.mutedHex,
                            fontWeight: entry.level === 1 ? 600 : 400,
                          }}
                        >
                          {entry.text}
                        </li>
                      ))}
                      {tocEntries.length > 12 && (
                        <li style={{ color: theme.mutedHex, fontStyle: 'italic', marginTop: '0.25em' }}>
                          {formatTemplate(ui.tocMoreEntries, {
                            count: intFmt.format(tocEntries.length - 12),
                          })}
                        </li>
                      )}
                    </ul>
                  </nav>
                )}

                {/* Document Body AST JSX */}
                {blocks.length > 0 ? (
                  <div>{renderBlockNodes(blocks, theme, firstH1Index, ui, 'doc')}</div>
                ) : (
                  <p style={{ color: theme.mutedHex, fontStyle: 'italic' }}>{ui.emptyPreviewMessage}</p>
                )}
              </div>

              {/* Paper Footer */}
              <footer
                style={{
                  borderTop: `1px solid ${theme.borderHex}`,
                  paddingTop: '0.45em',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.68em',
                  color: theme.mutedHex,
                }}
              >
                <span style={{ fontStyle: 'italic' }}>{ui.pdfFooterNote}</span>
                {options.showPageNumbers && (
                  <span style={{ whiteSpace: 'nowrap' }}>
                    {formatTemplate(ui.pdfPageIndicator, {
                      page: '1',
                      total: intFmt.format(Math.max(1, stats.estimatedPages)),
                    })}
                  </span>
                )}
              </footer>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}
