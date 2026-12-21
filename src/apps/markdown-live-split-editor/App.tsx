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
      <style>{`
        .mlse-root { min-width: 0; }
        .mlse-focus-mode {
          position: fixed;
          inset: 0;
          z-index: 60;
          background: var(--bg, #f8fafc);
          padding: 1rem;
          overflow: auto;
        }
        .mlse-command-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 0.65rem;
          align-items: center;
          justify-content: space-between;
        }
        .mlse-segmented {
          display: inline-flex;
          flex-wrap: wrap;
          border: 1px solid var(--line, #e2e8f0);
          border-radius: 10px;
          padding: 2px;
          background: var(--bg, rgba(15,23,42,0.03));
          gap: 2px;
        }
        .mlse-seg-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          border: none;
          background: transparent;
          color: var(--muted, #64748b);
          font: inherit;
          font-size: 0.85rem;
          font-weight: 500;
          padding: 0.38rem 0.7rem;
          border-radius: 8px;
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .mlse-seg-btn:hover { color: var(--ink, #0f172a); }
        .mlse-seg-btn[aria-pressed="true"] {
          background: var(--card, #ffffff);
          color: var(--ink, #0f172a);
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
        }
        .mlse-controls-group {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
          align-items: center;
        }
        .mlse-select {
          font: inherit;
          font-size: 0.85rem;
          padding: 0.4rem 0.65rem;
          border-radius: 8px;
          border: 1px solid var(--line, #cbd5e1);
          background: var(--card, #ffffff);
          color: var(--ink, #0f172a);
          max-width: 100%;
        }
        .mlse-stats-strip {
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem 1.25rem;
          align-items: center;
          justify-content: space-between;
          font-size: 0.82rem;
          color: var(--muted, #64748b);
          padding: 0.65rem 0.9rem;
        }
        .mlse-stat-items {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem 1rem;
          align-items: center;
        }
        .mlse-stat-item strong {
          color: var(--ink, #0f172a);
          font-variant-numeric: tabular-nums;
          margin-inline-end: 0.2rem;
        }
        .mlse-goal-wrap {
          display: flex;
          flex-direction: column;
          gap: 0.28rem;
          min-width: min(220px, 100%);
          flex: 0 1 260px;
        }
        .mlse-goal-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          font-size: 0.78rem;
        }
        .mlse-goal-track {
          height: 6px;
          border-radius: 999px;
          background: var(--line, #e2e8f0);
          overflow: hidden;
        }
        .mlse-goal-fill {
          height: 100%;
          border-radius: 999px;
          background: var(--mlse-accent, #4f46e5);
          transition: width 0.25s ease;
        }
        .mlse-goal-badge {
          color: var(--mlse-accent, #4f46e5);
          font-weight: 600;
        }
        .mlse-alert {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          padding: 0.65rem 0.9rem;
          border-radius: 10px;
          font-size: 0.88rem;
          border: 1px solid var(--line, #e2e8f0);
        }
        .mlse-alert-error {
          background: rgba(225, 29, 72, 0.08);
          border-color: rgba(225, 29, 72, 0.28);
          color: #be123c;
        }
        .mlse-alert-info {
          background: rgba(79, 70, 229, 0.07);
          border-color: rgba(79, 70, 229, 0.24);
          color: var(--ink, #0f172a);
        }
        .mlse-alert-body {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
        }
        .mlse-icon-btn {
          border: none;
          background: transparent;
          color: inherit;
          cursor: pointer;
          padding: 0.2rem;
          border-radius: 6px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .mlse-toolbar {
          display: flex;
          flex-wrap: wrap;
          gap: 0.25rem;
          align-items: center;
          padding: 0.45rem 0.6rem;
        }
        .mlse-tb-btn {
          min-width: 2rem;
          height: 2rem;
          padding: 0 0.45rem;
          border-radius: 7px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--ink, #0f172a);
          font: inherit;
          font-size: 0.86rem;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background 0.12s ease, border-color 0.12s ease;
        }
        .mlse-tb-btn:hover {
          background: var(--bg, rgba(15, 23, 42, 0.05));
          border-color: var(--line, #e2e8f0);
        }
        .mlse-tb-tag {
          font-size: 0.78rem;
          font-weight: 700;
          letter-spacing: -0.02em;
        }
        .mlse-comfort-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
          gap: 0.9rem;
          align-items: end;
        }
        .mlse-field {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
          font-size: 0.82rem;
          color: var(--muted, #64748b);
        }
        .mlse-input-number {
          font: inherit;
          font-size: 0.88rem;
          padding: 0.42rem 0.65rem;
          border-radius: 8px;
          border: 1px solid var(--line, #cbd5e1);
          background: var(--card, #ffffff);
          color: var(--ink, #0f172a);
          width: 100%;
          box-sizing: border-box;
        }
        .mlse-swatches {
          display: flex;
          gap: 0.45rem;
          align-items: center;
          flex-wrap: wrap;
        }
        .mlse-swatch {
          width: 1.65rem;
          height: 1.65rem;
          border-radius: 999px;
          border: 2px solid transparent;
          cursor: pointer;
          padding: 0;
          box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.15);
        }
        .mlse-swatch[aria-pressed="true"] {
          border-color: var(--ink, #0f172a);
          transform: scale(1.08);
        }
        .mlse-workspace {
          display: grid;
          gap: 1rem;
          align-items: stretch;
          min-width: 0;
        }
        .mlse-workspace-split {
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        }
        .mlse-workspace-single {
          grid-template-columns: minmax(0, 1fr);
        }
        @media (max-width: 860px) {
          .mlse-workspace-split {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        .mlse-pane {
          display: flex;
          flex-direction: column;
          min-width: 0;
          min-height: 440px;
          padding: 0;
          overflow: hidden;
        }
        .mlse-pane-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.55rem 0.9rem;
          border-bottom: 1px solid var(--line, #e2e8f0);
          font-size: 0.78rem;
          font-weight: 600;
          color: var(--muted, #64748b);
          letter-spacing: 0.02em;
        }
        .mlse-editor-area {
          flex: 1;
          width: 100%;
          min-height: 420px;
          border: none;
          resize: vertical;
          padding: 1.25rem;
          background: transparent;
          color: var(--ink, #0f172a);
          font-family: ui-monospace, 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
          font-size: 0.94rem;
          line-height: 1.72;
          outline: none;
          box-sizing: border-box;
        }
        .mlse-workspace-write .mlse-editor-area {
          max-width: var(--mlse-prose-max, 72ch);
          margin-inline: auto;
        }
        .mlse-preview-scroll {
          flex: 1;
          padding: 1.35rem 1.4rem;
          overflow-y: auto;
          max-height: 680px;
          min-width: 0;
        }
        .mlse-focus-mode .mlse-preview-scroll {
          max-height: calc(100vh - 280px);
        }
        .mlse-prose {
          max-width: var(--mlse-prose-max, 72ch);
          margin-inline: auto;
          font-family: var(--mlse-preview-font, inherit);
          line-height: 1.72;
          color: var(--ink, #0f172a);
          overflow-wrap: anywhere;
        }
        .mlse-prose .mlse-heading {
          margin-top: 1.6em;
          margin-bottom: 0.5em;
          line-height: 1.28;
          scroll-margin-top: 1rem;
        }
        .mlse-prose .mlse-h1 {
          margin-top: 0;
          font-size: 1.85rem;
          padding-bottom: 0.35rem;
          border-bottom: 2px solid var(--mlse-accent, #4f46e5);
        }
        .mlse-prose .mlse-h2 { font-size: 1.42rem; }
        .mlse-prose .mlse-h3 { font-size: 1.18rem; }
        .mlse-prose .mlse-h4,
        .mlse-prose .mlse-h5,
        .mlse-prose .mlse-h6 { font-size: 1.02rem; }
        .mlse-paragraph { margin: 0 0 1em; }
        .mlse-blockquote {
          margin: 1.1rem 0;
          padding: 0.55rem 1rem;
          border-inline-start: 3px solid var(--mlse-accent, #4f46e5);
          background: var(--bg, rgba(15, 23, 42, 0.03));
          color: var(--muted, #475569);
          border-radius: 0 8px 8px 0;
        }
        .mlse-blockquote > :last-child { margin-bottom: 0; }
        .mlse-inline-code {
          font-family: ui-monospace, 'SFMono-Regular', Consolas, monospace;
          font-size: 0.88em;
          padding: 0.12em 0.38em;
          border-radius: 5px;
          background: var(--bg, rgba(15, 23, 42, 0.06));
          border: 1px solid var(--line, #e2e8f0);
        }
        .mlse-code-block {
          margin: 1.1rem 0;
          border-radius: 10px;
          overflow: hidden;
          border: 1px solid var(--line, #e2e8f0);
        }
        .mlse-code-header {
          padding: 0.35rem 0.8rem;
          font-size: 0.74rem;
          font-family: ui-monospace, monospace;
          background: var(--bg, rgba(15, 23, 42, 0.06));
          color: var(--muted, #64748b);
          border-bottom: 1px solid var(--line, #e2e8f0);
        }
        .mlse-code-block pre {
          margin: 0;
          padding: 0.9rem 1rem;
          overflow-x: auto;
        }
        .mlse-link {
          color: var(--mlse-accent, #4f46e5);
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        .mlse-unsafe-link {
          text-decoration: line-through;
          color: var(--muted, #94a3b8);
        }
        .mlse-image-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.15rem 0.5rem;
          border-radius: 6px;
          border: 1px dashed var(--line, #cbd5e1);
          color: var(--muted, #64748b);
          font-size: 0.84em;
        }
        .mlse-list {
          margin: 0.5rem 0 1rem;
          padding-inline-start: 1.4rem;
        }
        .mlse-task-list {
          list-style: none;
          margin: 0.5rem 0 1rem;
          padding-inline-start: 0.2rem;
        }
        .mlse-task-item { margin: 0.35rem 0; }
        .mlse-task-label {
          display: inline-flex;
          align-items: baseline;
          gap: 0.55rem;
          cursor: pointer;
        }
        .mlse-task-label input[type="checkbox"] {
          accent-color: var(--mlse-accent, #4f46e5);
          width: 1rem;
          height: 1rem;
          cursor: pointer;
          flex-shrink: 0;
          transform: translateY(2px);
        }
        .mlse-task-done {
          text-decoration: line-through;
          color: var(--muted, #64748b);
        }
        .mlse-hr {
          border: none;
          border-top: 1px solid var(--line, #e2e8f0);
          margin: 1.75rem 0;
        }
        .mlse-table-wrap { margin: 1rem 0; }
        .mlse-outline-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 0.2rem;
        }
        .mlse-outline-btn {
          width: 100%;
          text-align: start;
          border: none;
          background: transparent;
          color: var(--ink, #0f172a);
          font: inherit;
          font-size: 0.86rem;
          padding: 0.38rem 0.6rem;
          border-radius: 7px;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }
        .mlse-outline-btn:hover {
          background: var(--bg, rgba(15, 23, 42, 0.05));
          color: var(--mlse-accent, #4f46e5);
        }
        .mlse-outline-lvl {
          font-size: 0.72rem;
          font-weight: 700;
          color: var(--muted, #64748b);
          font-family: ui-monospace, monospace;
          flex-shrink: 0;
        }
        .mlse-empty-msg {
          color: var(--muted, #64748b);
          font-style: italic;
          margin: 0;
        }
        .mlse-export-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 0.55rem;
          align-items: center;
          justify-content: space-between;
        }
        .mlse-hidden-input {
          display: none;
        }
      `}</style>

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
