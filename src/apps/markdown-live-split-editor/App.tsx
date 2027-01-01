import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconClipboard,
  IconCode,
  IconColumns,
  IconDownload,
  IconEdit,
  IconEye,
  IconFileText,
  IconHash,
  IconInfoCircle,
  IconListDetails,
  IconMaximize,
  IconMinimize,
  IconRefresh,
  IconTable,
  IconTrash,
  IconTypography,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCENT_HEX,
  ACCENT_IDS,
  applyToolbarAction,
  computeStats,
  DEFAULT_WORD_GOAL,
  exportStandaloneHtml,
  extractDocumentTitle,
  extractOutline,
  FONT_FAMILY_IDS,
  getLineCharOffset,
  getTemplateContent,
  inlineNodesToPlainText,
  isValidWordGoal,
  MAX_MARKDOWN_CHARS,
  MAX_WORD_GOAL,
  MIN_WORD_GOAL,
  parseMarkdown,
  PROSE_WIDTH_CSS,
  PROSE_WIDTH_IDS,
  renderBlocksToHtml,
  sanitizeFilename,
  TEMPLATE_IDS,
  toggleTaskCheckbox,
  validateUpload,
  VIEW_MODE_IDS,
  type AccentId,
  type BlockNode,
  type FontFamilyId,
  type InlineNode,
  type ListBlockNode,
  type ProseWidthId,
  type TemplateId,
  type ToolbarActionId,
  type ToolbarPlaceholders,
  type ViewModeId,
} from './editor';
// A linked file, not <style>: it is cached and a stricter style-src can't block it.
// ?url keeps these rules, including any print rules, off every other tool page.
import stylesheetUrl from './App.css?url&no-inline';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatNumber(lang: AppProps['lang'], value: number): string {
  return new Intl.NumberFormat(getLocale(lang).code).format(value);
}

function formatPercent(lang: AppProps['lang'], fraction: number): string {
  return new Intl.NumberFormat(getLocale(lang).code, {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.min(1, fraction)));
}

function triggerBlobDownload(data: string, filename: string, mimeType: string): void {
  const blob = new Blob([data], { type: mimeType + ';charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function getViewLabel(id: ViewModeId, ui: Record<string, string>): string {
  switch (id) {
    case 'split':
      return ui.viewSplit;
    case 'write':
      return ui.viewWrite;
    case 'preview':
      return ui.viewPreview;
  }
}

function getTemplateLabel(id: TemplateId, ui: Record<string, string>): string {
  switch (id) {
    case 'product_spec':
      return ui.templateProductSpec;
    case 'blog_article':
      return ui.templateBlogArticle;
    case 'daily_log':
      return ui.templateDailyLog;
    case 'blank':
      return ui.templateBlank;
  }
}

function getFontLabel(id: FontFamilyId, ui: Record<string, string>): string {
  switch (id) {
    case 'serif':
      return ui.fontSerif;
    case 'sans':
      return ui.fontSans;
    case 'mono':
      return ui.fontMono;
  }
}

function getWidthLabel(id: ProseWidthId, ui: Record<string, string>): string {
  switch (id) {
    case 'narrow':
      return ui.widthNarrow;
    case 'balanced':
      return ui.widthBalanced;
    case 'wide':
      return ui.widthWide;
  }
}

function getAccentLabel(id: AccentId, ui: Record<string, string>): string {
  switch (id) {
    case 'slate':
      return ui.accentSlate;
    case 'indigo':
      return ui.accentIndigo;
    case 'emerald':
      return ui.accentEmerald;
    case 'amber':
      return ui.accentAmber;
    case 'rose':
      return ui.accentRose;
  }
}

function getFontStack(font: FontFamilyId): string {
  switch (font) {
    case 'serif':
      return "Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Times New Roman', serif";
    case 'mono':
      return "'SFMono-Regular', ui-monospace, Consolas, 'Liberation Mono', Menlo, monospace";
    case 'sans':
      return "inherit";
  }
}

type BannerState = {
  kind: 'info' | 'error';
  text: string;
} | null;

function renderInlineNodes(
  nodes: readonly InlineNode[],
  ui: Record<string, string>,
  keyPrefix: string,
): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (node.type) {
      case 'text':
        return <span key={key}>{node.value}</span>;
      case 'strong':
        return <strong key={key}>{renderInlineNodes(node.children, ui, key)}</strong>;
      case 'em':
        return <em key={key}>{renderInlineNodes(node.children, ui, key)}</em>;
      case 'del':
        return <del key={key}>{renderInlineNodes(node.children, ui, key)}</del>;
      case 'code':
        return (
          <code key={key} className="mlse-inline-code" dir="ltr">
            {node.value}
          </code>
        );
      case 'link': {
        if (!node.safe) {
          return (
            <span key={key} className="mlse-unsafe-link" title={ui.unsafeLinkBadge}>
              {renderInlineNodes(node.children, ui, key)}
            </span>
          );
        }
        const isExternal = /^https?:/i.test(node.href);
        return (
          <a
            key={key}
            href={node.href}
            className="mlse-link"
            {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {renderInlineNodes(node.children, ui, key)}
          </a>
        );
      }
      case 'image':
        return (
          <span key={key} className="mlse-image-badge">
            <IconInfoCircle size={14} aria-hidden />
            {ui.imageBadgePrefix}: {node.alt || node.src}
          </span>
        );
    }
  });
}

function renderListBlock(
  list: ListBlockNode,
  ui: Record<string, string>,
  onToggleTask: (lineIndex: number) => void,
  keyPrefix: string,
): ReactNode {
  const Tag = list.ordered ? 'ol' : 'ul';
  const hasTasks = list.items.some((item) => item.task);
  return (
    <Tag
      key={keyPrefix}
      start={list.ordered && list.start !== 1 ? list.start : undefined}
      className={hasTasks ? 'mlse-task-list' : 'mlse-list'}
    >
      {list.items.map((item, idx) => {
        const itemKey = `${keyPrefix}-i-${idx}`;
        const plain = inlineNodesToPlainText(item.text);
        return (
          <li key={itemKey} className={item.task ? 'mlse-task-item' : undefined}>
            {item.task ? (
              <label className="mlse-task-label">
                <input
                  type="checkbox"
                  checked={item.checked}
                  aria-label={formatTemplate(ui.taskToggleAria, { task: plain })}
                  onChange={() => onToggleTask(item.sourceLine)}
                />
                <span className={item.checked ? 'mlse-task-done' : undefined}>
                  {renderInlineNodes(item.text, ui, itemKey)}
                </span>
              </label>
            ) : (
              <span>{renderInlineNodes(item.text, ui, itemKey)}</span>
            )}
            {item.children.map((child, cIdx) =>
              renderListBlock(child, ui, onToggleTask, `${itemKey}-c-${cIdx}`),
            )}
          </li>
        );
      })}
    </Tag>
  );
}

function renderBlockNodes(
  blocks: readonly BlockNode[],
  ui: Record<string, string>,
  onToggleTask: (lineIndex: number) => void,
  keyPrefix = 'b',
): ReactNode[] {
  return blocks.map((block, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (block.type) {
      case 'heading': {
        const content = renderInlineNodes(block.children, ui, key);
        const id = `mlse-h-${block.slug}`;
        const className = `mlse-heading mlse-h${block.level}`;
        switch (block.level) {
          case 1:
            return <h2 key={key} id={id} className={className}>{content}</h2>;
          case 2:
            return <h2 key={key} id={id} className={className}>{content}</h2>;
          case 3:
            return <h3 key={key} id={id} className={className}>{content}</h3>;
          case 4:
            return <h4 key={key} id={id} className={className}>{content}</h4>;
          case 5:
            return <h5 key={key} id={id} className={className}>{content}</h5>;
          case 6:
            return <h6 key={key} id={id} className={className}>{content}</h6>;
        }
      }
      case 'paragraph':
        return (
          <p key={key} className="mlse-paragraph">
            {renderInlineNodes(block.children, ui, key)}
          </p>
        );
      case 'hr':
        return <hr key={key} className="mlse-hr" />;
      case 'code':
        return (
          <div key={key} className="mlse-code-block" dir="ltr">
            <div className="mlse-code-header">
              <span>{block.lang || ui.codeFallbackLang}</span>
            </div>
            <pre dir="ltr">
              <code className="output" dir="ltr">
                {block.value}
              </code>
            </pre>
          </div>
        );
      case 'blockquote':
        return (
          <blockquote key={key} className="mlse-blockquote">
            {renderBlockNodes(block.blocks, ui, onToggleTask, `${key}-q`)}
          </blockquote>
        );
      case 'list':
        return renderListBlock(block, ui, onToggleTask, key);
      case 'table':
        return (
          <div key={key} className="table-scroll mlse-table-wrap">
            <table>
              <thead>
                <tr>
                  {block.headers.map((cell, cIdx) => (
                    <th
                      key={`${key}-th-${cIdx}`}
                      style={
                        block.alignments[cIdx]
                          ? { textAlign: block.alignments[cIdx] ?? undefined }
                          : undefined
                      }
                    >
                      {renderInlineNodes(cell, ui, `${key}-th-${cIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rIdx) => (
                  <tr key={`${key}-tr-${rIdx}`}>
                    {row.map((cell, cIdx) => (
                      <td
                        key={`${key}-td-${rIdx}-${cIdx}`}
                        style={
                          block.alignments[cIdx]
                            ? { textAlign: block.alignments[cIdx] ?? undefined }
                            : undefined
                        }
                      >
                        {renderInlineNodes(cell, ui, `${key}-td-${rIdx}-${cIdx}`)}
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
  const [activeTemplate, setActiveTemplate] = useState<TemplateId>('product_spec');
  const [source, setSource] = useState<string>(() => getTemplateContent('product_spec'));
  const [viewMode, setViewMode] = useState<ViewModeId>('split');
  const [fontFamily, setFontFamily] = useState<FontFamilyId>('serif');
  const [proseWidth, setProseWidth] = useState<ProseWidthId>('balanced');
  const [accent, setAccent] = useState<AccentId>('indigo');
  const [wordGoalInput, setWordGoalInput] = useState<string>(String(DEFAULT_WORD_GOAL));
  const [showComfort, setShowComfort] = useState<boolean>(false);
  const [showOutline, setShowOutline] = useState<boolean>(false);
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [banner, setBanner] = useState<BannerState>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!focusMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusMode]);

  const parsedGoal = Number(wordGoalInput);
  const wordGoalValid = wordGoalInput.trim() !== '' && isValidWordGoal(parsedGoal);
  const effectiveGoal = wordGoalValid ? Math.round(parsedGoal) : DEFAULT_WORD_GOAL;

  const isTooLong = source.length > MAX_MARKDOWN_CHARS;

  const blocks = useMemo(() => parseMarkdown(source), [source]);
  const outline = useMemo(() => extractOutline(blocks), [blocks]);
  const stats = useMemo(
    () => computeStats(source, blocks, effectiveGoal),
    [source, blocks, effectiveGoal],
  );
  const docTitle = useMemo(() => extractDocumentTitle(blocks), [blocks]);

  const exportedHtmlFragment = useMemo(
    () => renderBlocksToHtml(blocks, ui.imageBadgePrefix),
    [blocks, ui.imageBadgePrefix],
  );

  const exportedStandaloneHtml = useMemo(
    () =>
      exportStandaloneHtml(source, {
        title: docTitle || ui.exportHtmlTitleFallback,
        font: fontFamily,
        width: proseWidth,
        accent,
        langCode: getLocale(lang).code,
        imageLabelPrefix: ui.imageBadgePrefix,
      }),
    [source, docTitle, ui.exportHtmlTitleFallback, ui.imageBadgePrefix, fontFamily, proseWidth, accent, lang],
  );

  const placeholders: ToolbarPlaceholders = useMemo(
    () => ({
      bold: ui.phBold,
      italic: ui.phItalic,
      strike: ui.phStrike,
      code: ui.phCode,
      heading: ui.phHeading,
      quote: ui.phQuote,
      listItem: ui.phListItem,
      taskItem: ui.phTaskItem,
      codeBlock: ui.phCodeBlock,
      linkText: ui.phLinkText,
      tableHeader1: ui.phTableHeader1,
      tableHeader2: ui.phTableHeader2,
      tableHeader3: ui.phTableHeader3,
      tableCell: ui.phTableCell,
    }),
    [ui],
  );

  const handleTemplateChange = (id: TemplateId) => {
    setActiveTemplate(id);
    setSource(getTemplateContent(id));
    setBanner(null);
  };

  const handleToolbar = (action: ToolbarActionId) => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : source.length;
    const end = el ? el.selectionEnd : source.length;
    const result = applyToolbarAction(source, start, end, action, placeholders);
    setSource(result.text);
    if (viewMode === 'preview') {
      setViewMode('split');
    }
    requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (!target) return;
      target.focus();
      target.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  };

  const handleToggleTask = (lineIndex: number) => {
    setSource((prev) => toggleTaskCheckbox(prev, lineIndex));
  };

  const handleOutlineJump = (slug: string, sourceLine: number) => {
    const headingEl = previewRef.current?.querySelector(`#mlse-h-${CSS.escape(slug)}`);
    if (headingEl instanceof HTMLElement) {
      headingEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const ta = textareaRef.current;
    if (ta && viewMode !== 'preview') {
      const offset = getLineCharOffset(source, sourceLine);
      ta.focus();
      ta.setSelectionRange(offset, offset);
    }
  };

  const handleUploadChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const err = validateUpload(file.name, file.size);
    if (err === 'type') {
      setBanner({ kind: 'error', text: ui.errUploadType });
      return;
    }
    if (err === 'size') {
      setBanner({ kind: 'error', text: ui.errUploadSize });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setSource(text);
      setBanner({
        kind: 'info',
        text: formatTemplate(ui.uploadSuccess, { filename: file.name }),
      });
    };
    reader.onerror = () => {
      setBanner({ kind: 'error', text: ui.errUploadRead });
    };
    reader.readAsText(file);
  };

  const handleDownloadMd = () => {
    const filename = sanitizeFilename(docTitle, 'md', ui.fallbackDocTitle);
    triggerBlobDownload(source, filename, 'text/markdown');
    setBanner({
      kind: 'info',
      text: formatTemplate(ui.exportSuccess, { filename }),
    });
  };

  const handleDownloadHtml = () => {
    const filename = sanitizeFilename(docTitle, 'html', ui.fallbackDocTitle);
    triggerBlobDownload(exportedStandaloneHtml, filename, 'text/html');
    setBanner({
      kind: 'info',
      text: formatTemplate(ui.exportSuccess, { filename }),
    });
  };

  const previewStyle = useMemo(
    () =>
      ({
        '--mlse-accent': ACCENT_HEX[accent],
        '--mlse-prose-max': PROSE_WIDTH_CSS[proseWidth],
        '--mlse-preview-font': getFontStack(fontFamily),
      }) as CSSProperties,
    [accent, proseWidth, fontFamily],
  );

  const showEditor = viewMode === 'split' || viewMode === 'write';
  const showPreview = viewMode === 'split' || viewMode === 'preview';

  const toolbarButtons: Array<{
    id: ToolbarActionId;
    label: string;
    visual: ReactNode;
  }> = [
    { id: 'bold', label: ui.toolBold, visual: <strong aria-hidden>B</strong> },
    { id: 'italic', label: ui.toolItalic, visual: <em aria-hidden>I</em> },
    { id: 'strike', label: ui.toolStrike, visual: <del aria-hidden>S</del> },
    { id: 'code', label: ui.toolCode, visual: <IconCode size={16} aria-hidden /> },
    { id: 'h2', label: ui.toolH2, visual: <span className="mlse-tb-tag" aria-hidden>H2</span> },
    { id: 'h3', label: ui.toolH3, visual: <span className="mlse-tb-tag" aria-hidden>H3</span> },
    { id: 'quote', label: ui.toolQuote, visual: <span className="mlse-tb-tag" aria-hidden>❝</span> },
    { id: 'ul', label: ui.toolUl, visual: <IconListDetails size={16} aria-hidden /> },
    { id: 'task', label: ui.toolTask, visual: <IconCheck size={16} aria-hidden /> },
    { id: 'codeblock', label: ui.toolCodeBlock, visual: <IconFileText size={16} aria-hidden /> },
    { id: 'table', label: ui.toolTable, visual: <IconTable size={16} aria-hidden /> },
    { id: 'link', label: ui.toolLink, visual: <IconHash size={16} aria-hidden /> },
    { id: 'hr', label: ui.toolHr, visual: <span className="mlse-tb-tag" aria-hidden>—</span> },
  ];

  return (
    <div className={`stack mlse-root ${focusMode ? 'mlse-focus-mode' : ''}`} style={previewStyle}>
      <link rel="stylesheet" href={stylesheetUrl} />

      {/* Top Command Bar */}
      <div className="panel mlse-command-bar">
        <div className="mlse-segmented" role="group" aria-label={ui.viewModeLabel}>
          {VIEW_MODE_IDS.map((mode) => {
            const Icon =
              mode === 'split' ? IconColumns : mode === 'write' ? IconEdit : IconEye;
            return (
              <button
                key={mode}
                type="button"
                className="mlse-seg-btn"
                aria-pressed={viewMode === mode}
                onClick={() => setViewMode(mode)}
              >
                <Icon size={16} aria-hidden />
                <span>{getViewLabel(mode, ui)}</span>
              </button>
            );
          })}
        </div>

        <div className="mlse-controls-group">
          <select
            className="mlse-select"
            aria-label={ui.templateLabel}
            value={activeTemplate}
            onChange={(e) => handleTemplateChange(e.target.value as TemplateId)}
          >
            {TEMPLATE_IDS.map((tpl) => (
              <option key={tpl} value={tpl}>
                {getTemplateLabel(tpl, ui)}
              </option>
            ))}
          </select>

          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            className="mlse-hidden-input"
            onChange={handleUploadChange}
          />
          <button
            type="button"
            className="btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <IconUpload size={16} aria-hidden />
            {ui.uploadButton}
          </button>

          <button
            type="button"
            className="btn"
            aria-pressed={showOutline}
            onClick={() => setShowOutline((v) => !v)}
          >
            <IconListDetails size={16} aria-hidden />
            {ui.outlineToggle}
          </button>

          <button
            type="button"
            className="btn"
            aria-pressed={showComfort}
            onClick={() => setShowComfort((v) => !v)}
          >
            <IconAdjustments size={16} aria-hidden />
            {ui.comfortToggle}
          </button>

          <button
            type="button"
            className="btn"
            aria-pressed={focusMode}
            onClick={() => setFocusMode((v) => !v)}
          >
            {focusMode ? (
              <IconMinimize size={16} aria-hidden />
            ) : (
              <IconMaximize size={16} aria-hidden />
            )}
            {focusMode ? ui.fullscreenExit : ui.fullscreenEnter}
          </button>
        </div>
      </div>

      {/* Status / Error Alerts */}
      {banner && (
        <div
          className={`mlse-alert ${banner.kind === 'error' ? 'mlse-alert-error' : 'mlse-alert-info'}`}
          role={banner.kind === 'error' ? 'alert' : 'status'}
        >
          <span className="mlse-alert-body">
            {banner.kind === 'error' ? (
              <IconAlertTriangle size={17} aria-hidden />
            ) : (
              <IconInfoCircle size={17} aria-hidden />
            )}
            <span>{banner.text}</span>
          </span>
          <button
            type="button"
            className="mlse-icon-btn"
            aria-label={ui.dismissMessage}
            onClick={() => setBanner(null)}
          >
            <IconX size={16} aria-hidden />
          </button>
        </div>
      )}

      {isTooLong && (
        <div className="mlse-alert mlse-alert-error" role="alert">
          <span className="mlse-alert-body">
            <IconAlertTriangle size={17} aria-hidden />
            <span>{ui.errTooLong}</span>
          </span>
        </div>
      )}

      {/* Comfort / Typography & Word Goal Controls */}
      {showComfort && (
        <div className="panel stack">
          <div className="row">
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconTypography size={16} aria-hidden />
              {ui.comfortPanelTitle}
            </span>
          </div>
          <div className="mlse-comfort-grid">
            <div className="mlse-field">
              <span>{ui.fontLabel}</span>
              <div className="mlse-segmented" role="group" aria-label={ui.fontLabel}>
                {FONT_FAMILY_IDS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className="mlse-seg-btn"
                    aria-pressed={fontFamily === f}
                    onClick={() => setFontFamily(f)}
                  >
                    {getFontLabel(f, ui)}
                  </button>
                ))}
              </div>
            </div>

            <div className="mlse-field">
              <span>{ui.widthLabel}</span>
              <select
                className="mlse-select"
                aria-label={ui.widthLabel}
                value={proseWidth}
                onChange={(e) => setProseWidth(e.target.value as ProseWidthId)}
              >
                {PROSE_WIDTH_IDS.map((w) => (
                  <option key={w} value={w}>
                    {getWidthLabel(w, ui)}
                  </option>
                ))}
              </select>
            </div>

            <div className="mlse-field">
              <span>{ui.accentLabel}</span>
              <div className="mlse-swatches" role="group" aria-label={ui.accentLabel}>
                {ACCENT_IDS.map((acc) => (
                  <button
                    key={acc}
                    type="button"
                    className="mlse-swatch"
                    style={{ backgroundColor: ACCENT_HEX[acc] }}
                    aria-label={getAccentLabel(acc, ui)}
                    aria-pressed={accent === acc}
                    title={getAccentLabel(acc, ui)}
                    onClick={() => setAccent(acc)}
                  />
                ))}
              </div>
            </div>

            <label className="mlse-field">
              <span>{ui.wordGoalLabel}</span>
              <input
                type="number"
                className="mlse-input-number"
                min={MIN_WORD_GOAL}
                max={MAX_WORD_GOAL}
                step={50}
                value={wordGoalInput}
                placeholder={ui.wordGoalPlaceholder}
                onChange={(e) => setWordGoalInput(e.target.value)}
              />
            </label>
          </div>
          {!wordGoalValid && (
            <div className="mlse-alert mlse-alert-error" role="alert">
              <span className="mlse-alert-body">
                <IconAlertTriangle size={16} aria-hidden />
                <span>{ui.errWordGoal}</span>
              </span>
            </div>
          )}
        </div>
      )}

      {/* Document Outline Drawer */}
      {showOutline && (
        <div className="panel stack">
          <div className="row">
            <strong style={{ fontSize: '0.9rem' }}>{ui.outlineHeading}</strong>
            <button
              type="button"
              className="mlse-icon-btn"
              aria-label={ui.outlineClose}
              onClick={() => setShowOutline(false)}
            >
              <IconX size={16} aria-hidden />
            </button>
          </div>
          {outline.length === 0 ? (
            <p className="mlse-empty-msg">{ui.outlineEmpty}</p>
          ) : (
            <ul className="mlse-outline-list">
              {outline.map((item) => (
                <li
                  key={`${item.slug}-${item.sourceLine}`}
                  style={{ paddingInlineStart: `${(item.level - 1) * 0.9}rem` }}
                >
                  <button
                    type="button"
                    className="mlse-outline-btn"
                    aria-label={formatTemplate(ui.outlineJumpHint, { heading: item.text })}
                    onClick={() => handleOutlineJump(item.slug, item.sourceLine)}
                  >
                    <span className="mlse-outline-lvl">H{item.level}</span>
                    <span>{item.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Live Stats & Word Goal Progress Bar */}
      <div className="panel mlse-stats-strip" role="region" aria-label={ui.statsRegionLabel}>
        <div className="mlse-stat-items">
          <span className="mlse-stat-item">
            <strong>{formatNumber(lang, stats.words)}</strong>
            {ui.statWords}
          </span>
          <span className="mlse-stat-item">
            <strong>{formatNumber(lang, stats.chars)}</strong>
            {ui.statChars}
          </span>
          <span className="mlse-stat-item">
            <strong>{formatNumber(lang, stats.charsNoSpaces)}</strong>
            {ui.statCharsNoSpaces}
          </span>
          <span className="mlse-stat-item">
            <strong>{formatNumber(lang, stats.sentences)}</strong>
            {ui.statSentences}
          </span>
          <span className="mlse-stat-item">
            <strong>{formatNumber(lang, stats.paragraphs)}</strong>
            {ui.statParagraphs}
          </span>
          <span className="mlse-stat-item">
            <strong>{formatTemplate(ui.minutesValue, { min: formatNumber(lang, stats.readingMinutes) })}</strong>
            {ui.statReadTime}
          </span>
          <span className="mlse-stat-item">
            <strong>{formatTemplate(ui.minutesValue, { min: formatNumber(lang, stats.speakingMinutes) })}</strong>
            {ui.statSpeakTime}
          </span>
          {stats.tasksTotal > 0 && (
            <span className="mlse-stat-item">
              <strong>
                {formatNumber(lang, stats.tasksDone)}/{formatNumber(lang, stats.tasksTotal)}
              </strong>
              {ui.statTasks}
            </span>
          )}
        </div>

        <div className="mlse-goal-wrap">
          <div className="mlse-goal-meta">
            <span>
              {formatTemplate(ui.goalStatusText, {
                words: formatNumber(lang, stats.words),
                goal: formatNumber(lang, stats.goalTarget),
                percent: formatPercent(lang, stats.goalFraction),
              })}
            </span>
            {stats.goalReached && (
              <span className="mlse-goal-badge">{ui.goalReachedBadge}</span>
            )}
          </div>
          <div
            className="mlse-goal-track"
            role="progressbar"
            aria-label={ui.goalProgressLabel}
            aria-valuemin={0}
            aria-valuemax={stats.goalTarget}
            aria-valuenow={Math.min(stats.words, stats.goalTarget)}
          >
            <div
              className="mlse-goal-fill"
              style={{ width: `${Math.round(stats.goalFraction * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Formatting Toolbar */}
      {showEditor && (
        <div className="panel mlse-toolbar" role="toolbar" aria-label={ui.toolbarAria}>
          {toolbarButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              className="mlse-tb-btn"
              title={btn.label}
              aria-label={btn.label}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleToolbar(btn.id)}
            >
              {btn.visual}
            </button>
          ))}
        </div>
      )}

      {/* Main Writing Workspace */}
      <div
        className={`mlse-workspace ${
          viewMode === 'split'
            ? 'mlse-workspace-split'
            : viewMode === 'write'
              ? 'mlse-workspace-single mlse-workspace-write'
              : 'mlse-workspace-single'
        }`}
      >
        {showEditor && (
          <section className="panel mlse-pane" aria-label={ui.editorLabel}>
            <div className="mlse-pane-header">
              <span>{ui.editorLabel}</span>
              <div className="mlse-controls-group">
                <button
                  type="button"
                  className="mlse-icon-btn"
                  title={ui.resetSample}
                  aria-label={ui.resetSample}
                  onClick={() => handleTemplateChange(activeTemplate)}
                >
                  <IconRefresh size={15} aria-hidden />
                </button>
                <button
                  type="button"
                  className="mlse-icon-btn"
                  title={ui.clearEditor}
                  aria-label={ui.clearEditor}
                  onClick={() => {
                    setSource('');
                    setBanner(null);
                  }}
                >
                  <IconTrash size={15} aria-hidden />
                </button>
              </div>
            </div>
            <textarea
              ref={textareaRef}
              className="mlse-editor-area"
              aria-label={ui.editorLabel}
              placeholder={ui.editorPlaceholder}
              value={source}
              spellCheck
              onChange={(e) => setSource(e.target.value)}
            />
          </section>
        )}

        {showPreview && (
          <section
            className="panel mlse-pane"
            aria-label={ui.previewHeading}
          >
            <div className="mlse-pane-header">
              <span>{ui.previewHeading}</span>
              <span>{docTitle || ui.exportHtmlTitleFallback}</span>
            </div>
            <div ref={previewRef} className="mlse-preview-scroll">
              {blocks.length === 0 ? (
                <p className="mlse-empty-msg">{ui.previewEmpty}</p>
              ) : (
                <article className="mlse-prose">
                  {renderBlockNodes(blocks, ui, handleToggleTask)}
                </article>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Export Action Bar */}
      <div className="panel mlse-export-bar" role="region" aria-label={ui.exportBarLabel}>
        <div className="actions">
          <button
            type="button"
            className="btn primary"
            disabled={!source.trim() || isTooLong}
            onClick={handleDownloadMd}
          >
            <IconDownload size={17} aria-hidden />
            {ui.downloadMd}
          </button>

          <button
            type="button"
            className="btn"
            disabled={!source.trim() || isTooLong}
            onClick={handleDownloadHtml}
          >
            <IconDownload size={17} aria-hidden />
            {ui.downloadHtml}
          </button>
        </div>

        <div className="actions">
          <Copy text={source} common={common}>
            <IconClipboard size={16} aria-hidden />
            {ui.copyMarkdown}
          </Copy>
          <Copy text={exportedHtmlFragment} common={common}>
            <IconCode size={16} aria-hidden />
            {ui.copyHtml}
          </Copy>
        </div>
      </div>
    </div>
  );
}
