import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconArrowsExchange,
  IconArrowsShuffle,
  IconBookmark,
  IconCheck,
  IconCopy,
  IconFileDownload,
  IconFileText,
  IconFileTypePdf,
  IconHash,
  IconInfoCircle,
  IconPlus,
  IconRestore,
  IconShieldCheck,
  IconStack2,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { formatBytes, formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  computeMergePlan,
  createDefaultMergeConfig,
  createDemoQueueItems,
  duplicateItem,
  formatTemplate,
  getFileColor,
  isPdfFilename,
  MAX_FILE_BYTES,
  MAX_FILES,
  MAX_TOTAL_PAGES,
  MERGE_MODES,
  PAGE_SIZE_MODES,
  removeItem,
  reorderItems,
  reverseItems,
  sanitizeOutputBasename,
  sortItemsByName,
  type MergeConfig,
  type MergeMode,
  type PageRangeErrorCode,
  type PageSizeMode,
  type PdfQueueItem,
  type PlannedOutputPage,
} from './mergePlan';
import { buildMergedPdf, inspectPdfBytes, PdfInspectError } from './pdf';

const MAX_STRIP_PAGES = 60;
const STRIP_COLS = 8;

function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  const blob = new Blob([safeBytes], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function getMergeModeLabel(mode: MergeMode, ui: Record<string, string>): string {
  return mode === 'interleave' ? ui.modeInterleave : ui.modeAppend;
}

function getPageSizeLabel(mode: PageSizeMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'original':
      return ui.pageSizeOriginal;
    case 'letter':
      return ui.pageSizeLetter;
    case 'a4':
      return ui.pageSizeA4;
  }
}

function getRangeErrorLabel(
  code: PageRangeErrorCode,
  token: string | undefined,
  totalPages: number,
  ui: Record<string, string>,
): string {
  switch (code) {
    case 'range_too_long':
      return ui.errRangeTooLong;
    case 'page_out_of_range':
      return formatTemplate(ui.errRangeOutOfBounds, {
        token: token ?? '',
        total: totalPages,
      });
    case 'empty_selection':
      return ui.errRangeEmpty;
    case 'invalid_token':
    default:
      return formatTemplate(ui.errRangeInvalid, { token: token ?? '' });
  }
}

function formatOutputRange(
  start: number | null,
  end: number | null,
  ui: Record<string, string>,
): string {
  if (start === null || end === null) return ui.valueNone;
  if (start === end) return String(start);
  return `${start}\u2013${end}`;
}

function AssemblyStripSvg({
  pages,
  totalPages,
  highlightedFileId,
  lang,
  ui,
}: {
  pages: readonly PlannedOutputPage[];
  totalPages: number;
  highlightedFileId: string | null;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const dir = getLocale(lang).dir;
  const visiblePages = pages.slice(0, MAX_STRIP_PAGES);
  const hiddenCount = Math.max(0, totalPages - visiblePages.length);

  const cardW = 58;
  const cardH = 74;
  const gapX = 10;
  const gapY = 12;
  const padX = 10;
  const padY = 12;

  const cols = Math.max(1, Math.min(STRIP_COLS, visiblePages.length || 1));
  const rows = Math.max(1, Math.ceil(visiblePages.length / STRIP_COLS));
  const extraFooterH = hiddenCount > 0 ? 28 : 0;

  const viewW = padX * 2 + STRIP_COLS * cardW + (STRIP_COLS - 1) * gapX;
  const viewH = padY * 2 + rows * cardH + Math.max(0, rows - 1) * gapY + extraFooterH;

  const ariaLabel = formatTemplate(ui.stripSvgAria, {
    total: formatNumber(lang, totalPages),
    shown: formatNumber(lang, visiblePages.length),
  });

  const isRtl = dir === 'rtl';

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${viewW} ${viewH}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
      }}
    >
      {visiblePages.map((page, idx) => {
        const row = Math.floor(idx / STRIP_COLS);
        const colInRow = idx % STRIP_COLS;
        const visualCol = isRtl ? STRIP_COLS - 1 - colInRow : colInRow;
        const x = padX + visualCol * (cardW + gapX);
        const y = padY + row * (cardH + gapY);

        const isBlank = page.kind === 'blank';
        const color = isBlank ? '#94A3B8' : getFileColor(page.sourceColorIndex ?? 0);
        const isDimmed =
          highlightedFileId !== null &&
          (isBlank || page.sourceId !== highlightedFileId);
        const isHighlighted =
          highlightedFileId !== null && !isBlank && page.sourceId === highlightedFileId;

        const fileBadge =
          !isBlank && page.sourceOrderIndex !== undefined
            ? formatTemplate(ui.fileBadgeShort, { num: page.sourceOrderIndex + 1 })
            : '';
        const srcPageLabel =
          !isBlank && page.sourcePageNumber !== undefined
            ? formatTemplate(ui.sourcePageShort, { num: page.sourcePageNumber })
            : '';

        return (
          <g
            key={`${page.outputPageNumber}-${page.sourceId ?? 'blank'}-${idx}`}
            opacity={isDimmed ? 0.28 : 1}
          >
            {/* Subtle page shadow */}
            <rect
              x={x + 1.5}
              y={y + 2}
              width={cardW}
              height={cardH}
              rx={4}
              fill="rgba(15, 23, 42, 0.1)"
            />

            {/* Sheet body */}
            <rect
              x={x}
              y={y}
              width={cardW}
              height={cardH}
              rx={4}
              fill={isBlank ? '#F8FAFC' : '#FFFFFF'}
              stroke={isHighlighted ? color : isBlank ? '#94A3B8' : '#CBD5E1'}
              strokeWidth={isHighlighted ? 2.2 : 1.1}
              strokeDasharray={isBlank ? '4 3' : undefined}
            />

            {!isBlank && (
              <>
                {/* Source color top header band */}
                <rect x={x} y={y} width={cardW} height={16} rx={4} fill={color} />
                <rect x={x} y={y + 10} width={cardW} height={6} fill={color} />
                <text
                  x={x + cardW / 2}
                  y={y + 11.5}
                  textAnchor="middle"
                  fontSize={9}
                  fontWeight={700}
                  fill="#FFFFFF"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {fileBadge}
                </text>

                {/* Subtle content skeleton lines */}
                <rect x={x + 9} y={y + 25} width={cardW - 18} height={3} rx={1.5} fill={color} opacity={0.22} />
                <rect x={x + 9} y={y + 32} width={cardW - 24} height={2.5} rx={1.2} fill="#CBD5E1" />
                <rect x={x + 9} y={y + 38} width={cardW - 20} height={2.5} rx={1.2} fill="#CBD5E1" />

                {/* Source page reference */}
                <text
                  x={x + cardW / 2}
                  y={y + 53}
                  textAnchor="middle"
                  fontSize={9.5}
                  fontWeight={600}
                  fill={color}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {srcPageLabel}
                </text>
              </>
            )}

            {isBlank && (
              <>
                <line
                  x1={x + 12}
                  y1={y + 16}
                  x2={x + cardW - 12}
                  y2={y + cardH - 22}
                  stroke="#CBD5E1"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <text
                  x={x + cardW / 2}
                  y={y + 38}
                  textAnchor="middle"
                  fontSize={8.5}
                  fontWeight={600}
                  fill="#64748B"
                >
                  {ui.blankPageBadge}
                </text>
              </>
            )}

            {/* Final output page number pill */}
            <rect
              x={x + 12}
              y={y + cardH - 15}
              width={cardW - 24}
              height={11}
              rx={5.5}
              fill={isBlank ? '#E2E8F0' : '#F1F5F9'}
            />
            <text
              x={x + cardW / 2}
              y={y + cardH - 6.5}
              textAnchor="middle"
              fontSize={8.5}
              fontWeight={700}
              fill="#334155"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {page.outputPageNumber}
            </text>
          </g>
        );
      })}

      {/* Keep single-row layout visually anchored when fewer than STRIP_COLS pages exist */}
      {cols < STRIP_COLS && visiblePages.length === 0 && (
        <text
          x={viewW / 2}
          y={viewH / 2}
          textAnchor="middle"
          fontSize={12}
          fill="currentColor"
        >
          {ui.stripEmpty}
        </text>
      )}

      {hiddenCount > 0 && (
        <g>
          <rect
            x={padX}
            y={viewH - extraFooterH + 2}
            width={viewW - padX * 2}
            height={20}
            rx={6}
            fill="rgba(100, 116, 139, 0.12)"
          />
          <text
            x={viewW / 2}
            y={viewH - extraFooterH + 15.5}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={600}
            fill="currentColor"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {formatTemplate(ui.stripMorePages, {
              count: formatNumber(lang, hiddenCount),
            })}
          </text>
        </g>
      )}
    </svg>
  );
}

export default function App({ lang, ui }: AppProps) {
  const [items, setItems] = useState<PdfQueueItem[]>(() => createDemoQueueItems());
  const [config, setConfig] = useState<MergeConfig>(() => createDefaultMergeConfig());
  const [highlightedFileId, setHighlightedFileId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [isFileDragging, setIsFileDragging] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [isMerging, setIsMerging] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [lastExportBytes, setLastExportBytes] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileBytesRef = useRef<Map<string, Uint8Array>>(new Map());
  const seqRef = useRef<number>(1);
  const colorSeqRef = useRef<number>(3);

  const plan = useMemo(() => computeMergePlan(items, config), [items, config]);
  const sanitizedBasename = useMemo(
    () => sanitizeOutputBasename(config.outputFilename, ui.defaultFilename),
    [config.outputFilename, ui.defaultFilename],
  );
  const hasOnlyDemos = items.length > 0 && items.every((item) => item.isDemo);

  const updateConfig = <K extends keyof MergeConfig>(key: K, value: MergeConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setLastExportBytes(null);
  };

  const handleFilesAdded = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setErrorMsg('');
    setStatusMsg('');

    const availableSlots = MAX_FILES - items.length;
    if (availableSlots <= 0) {
      setErrorMsg(formatTemplate(ui.errorMaxFiles, { max: MAX_FILES }));
      return;
    }

    setIsImporting(true);
    const accepted: PdfQueueItem[] = [];
    const encryptedNames: string[] = [];
    let skippedType = 0;
    let skippedSize = 0;
    let skippedInvalid = 0;
    let skippedLimit = 0;

    try {
      for (const file of incoming) {
        if (accepted.length >= availableSlots) {
          skippedLimit += 1;
          continue;
        }

        const looksLikePdf =
          file.type === 'application/pdf' || isPdfFilename(file.name);
        if (!looksLikePdf) {
          skippedType += 1;
          continue;
        }

        if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
          skippedSize += 1;
          continue;
        }

        try {
          const buffer = await file.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          const { pageCount } = await inspectPdfBytes(bytes);
          const id = `pdf-${seqRef.current++}`;
          const colorIndex = colorSeqRef.current++;
          fileBytesRef.current.set(id, bytes);
          accepted.push({
            id,
            filename: file.name || `${id}.pdf`,
            pageCount,
            sizeBytes: bytes.byteLength,
            pageRange: '',
            isDemo: false,
            colorIndex,
          });
        } catch (err) {
          if (err instanceof PdfInspectError && err.code === 'encrypted') {
            encryptedNames.push(file.name || ui.unknownFilename);
          } else {
            skippedInvalid += 1;
          }
        }
      }

      if (accepted.length > 0) {
        setItems((prev) => [...prev, ...accepted]);
        setLastExportBytes(null);
        setStatusMsg(formatTemplate(ui.statusAddedFiles, { count: accepted.length }));
      }

      const errors: string[] = [];
      if (encryptedNames.length > 0) {
        errors.push(
          formatTemplate(ui.errorEncryptedFiles, {
            names: encryptedNames.slice(0, 3).join(', '),
          }),
        );
      }
      if (skippedType > 0) {
        errors.push(formatTemplate(ui.errorNotPdfFiles, { count: skippedType }));
      }
      if (skippedSize > 0) {
        errors.push(formatTemplate(ui.errorTooLargeFiles, { count: skippedSize }));
      }
      if (skippedInvalid > 0) {
        errors.push(formatTemplate(ui.errorInvalidPdfFiles, { count: skippedInvalid }));
      }
      if (skippedLimit > 0) {
        errors.push(
          formatTemplate(ui.errorLimitSkipped, { count: skippedLimit, max: MAX_FILES }),
        );
      }
      if (errors.length > 0) {
        setErrorMsg(errors.join(' '));
      }
    } finally {
      setIsImporting(false);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void handleFilesAdded(e.target.files);
      e.target.value = '';
    }
  };

  const handleDropzoneDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsFileDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleFilesAdded(e.dataTransfer.files);
    }
  };

  const handleMove = (from: number, to: number) => {
    setItems((prev) => reorderItems(prev, from, to));
    setLastExportBytes(null);
  };

  const handleRangeChange = (id: string, value: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, pageRange: value } : item)),
    );
    setLastExportBytes(null);
  };

  const handleDuplicate = (index: number) => {
    if (items.length >= MAX_FILES) {
      setErrorMsg(formatTemplate(ui.errorMaxFiles, { max: MAX_FILES }));
      return;
    }
    const source = items[index];
    const newId = `pdf-${seqRef.current++}`;
    const existingBytes = fileBytesRef.current.get(source.id);
    if (existingBytes) {
      fileBytesRef.current.set(newId, existingBytes);
    }
    setItems((prev) => duplicateItem(prev, index, newId));
    setLastExportBytes(null);
  };

  const handleRemove = (index: number) => {
    const removed = items[index];
    if (removed) {
      const stillUsed = items.some((it, i) => i !== index && it.id === removed.id);
      if (!stillUsed) {
        // Keep shared bytes only if another duplicated entry points to the same buffer key
        fileBytesRef.current.delete(removed.id);
      }
      if (highlightedFileId === removed.id) setHighlightedFileId(null);
    }
    setItems((prev) => removeItem(prev, index));
    setLastExportBytes(null);
  };

  const handleSort = (direction: 'asc' | 'desc') => {
    setItems((prev) => sortItemsByName(prev, direction));
    setLastExportBytes(null);
  };

  const handleReverse = () => {
    setItems((prev) => reverseItems(prev));
    setLastExportBytes(null);
  };

  const handleLoadDemos = () => {
    const nextDemos = createDemoQueueItems(`demo-${seqRef.current++}`);
    setItems(nextDemos);
    setHighlightedFileId(null);
    setLastExportBytes(null);
    setErrorMsg('');
    setStatusMsg(ui.statusDemosRestored);
  };

  const handleClearAll = () => {
    fileBytesRef.current.clear();
    setItems([]);
    setHighlightedFileId(null);
    setLastExportBytes(null);
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleMergeAndDownload = async () => {
    setErrorMsg('');
    setStatusMsg('');

    if (items.length === 0) {
      setErrorMsg(ui.errorNoFiles);
      return;
    }
    if (plan.hasRangeErrors) {
      setErrorMsg(ui.errorFixRanges);
      return;
    }
    if (plan.exceedsMaxPages) {
      setErrorMsg(formatTemplate(ui.errorMaxPages, { max: MAX_TOTAL_PAGES }));
      return;
    }
    if (plan.totalOutputPages === 0) {
      setErrorMsg(ui.errorNoFiles);
      return;
    }

    setIsMerging(true);
    try {
      const result = await buildMergedPdf(items, fileBytesRef.current, config, {
        creatorApp: ui.pdfCreatorName,
        pageNumberTemplate: ui.pageNumberFooterTemplate,
      });
      const filename = `${sanitizedBasename}.pdf`;
      triggerPdfDownload(result.bytes, filename);
      setLastExportBytes(result.bytes.byteLength);
      setStatusMsg(
        formatTemplate(ui.statusMerged, {
          pages: formatNumber(lang, result.pageCount),
          bookmarks: formatNumber(lang, result.bookmarkCount),
          size: formatBytes(lang, result.bytes.byteLength),
        }),
      );
    } catch {
      setErrorMsg(ui.errorMergeFailed);
    } finally {
      setIsMerging(false);
    }
  };

  const canMerge =
    items.length > 0 &&
    !plan.hasRangeErrors &&
    !plan.exceedsMaxPages &&
    plan.totalOutputPages > 0 &&
    !isMerging &&
    !isImporting;

  return (
    <div className="stack">
      {/* Top KPI summary strip */}
      <div
        className="pair"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}
      >
        <div className="panel stat">
          <span className="meta">{ui.statFilesLabel}</span>
          <strong>
            {formatNumber(lang, items.length)} / {formatNumber(lang, MAX_FILES)}
          </strong>
          <span className="meta">
            {formatTemplate(ui.statSourcePagesMeta, {
              count: formatNumber(lang, plan.totalSourcePages),
            })}
          </span>
        </div>
        <div className="panel stat">
          <span className="meta">{ui.statOutputPagesLabel}</span>
          <strong>{formatNumber(lang, plan.totalOutputPages)}</strong>
          <span className="meta">
            {plan.blankPagesAdded > 0
              ? formatTemplate(ui.statBlanksIncluded, {
                  count: formatNumber(lang, plan.blankPagesAdded),
                })
              : ui.statNoBlanks}
          </span>
        </div>
        <div className="panel stat">
          <span className="meta">{ui.statBookmarksLabel}</span>
          <strong>{formatNumber(lang, plan.outline.length)}</strong>
          <span className="meta">{getMergeModeLabel(config.mode, ui)}</span>
        </div>
        <div className="panel stat">
          <span className="meta">{ui.statEstSizeLabel}</span>
          <strong>
            {plan.totalOutputPages > 0
              ? `~${formatBytes(lang, plan.estimatedBytes)}`
              : ui.valueNone}
          </strong>
          <span className="meta">{getPageSizeLabel(config.pageSize, ui)}</span>
        </div>
      </div>

      {/* Privacy & demo note */}
      <div
        className="row"
        style={{
          gap: '0.5rem',
          alignItems: 'center',
          justifyContent: 'flex-start',
          flexWrap: 'wrap',
        }}
      >
        <IconShieldCheck size={18} aria-hidden style={{ flexShrink: 0 }} />
        <span className="meta">{ui.privacyNote}</span>
      </div>

      {/* Alerts / status */}
      {errorMsg && (
        <div
          className="panel"
          role="alert"
          style={{
            borderColor: '#DC2626',
            display: 'flex',
            gap: '0.6rem',
            alignItems: 'flex-start',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden style={{ color: '#DC2626', flexShrink: 0, marginTop: 2 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div
          className="panel"
          role="status"
          aria-live="polite"
          style={{
            borderColor: '#0F766E',
            display: 'flex',
            gap: '0.6rem',
            alignItems: 'center',
          }}
        >
          <IconCheck size={18} aria-hidden style={{ color: '#0F766E', flexShrink: 0 }} />
          <span>{statusMsg}</span>
        </div>
      )}

      {plan.exceedsMaxPages && (
        <div className="panel" role="alert" style={{ borderColor: '#DC2626' }}>
          {formatTemplate(ui.errorMaxPages, { max: MAX_TOTAL_PAGES })}
        </div>
      )}

      {/* Main split workspace */}
      <div className="split" style={{ alignItems: 'start' }}>
        {/* Left column: Upload + Reorderable Queue */}
        <div className="stack">
          {/* Drag-and-Drop Zone */}
          <div
            className="panel"
            onDragOver={(e) => {
              e.preventDefault();
              setIsFileDragging(true);
            }}
            onDragLeave={() => setIsFileDragging(false)}
            onDrop={handleDropzoneDrop}
            style={{
              borderStyle: 'dashed',
              borderWidth: '2px',
              borderColor: isFileDragging ? '#2563EB' : undefined,
              textAlign: 'center',
              paddingBlock: '1.25rem',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={handleFileInputChange}
              style={{ display: 'none' }}
              aria-label={ui.addFilesButton}
            />
            <div className="stack" style={{ gap: '0.5rem', alignItems: 'center' }}>
              <IconUpload size={26} aria-hidden />
              <strong>{ui.dropzoneTitle}</strong>
              <span className="meta">
                {formatTemplate(ui.dropzoneHint, { max: MAX_FILES })}
              </span>
              <div className="actions" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={isImporting || items.length >= MAX_FILES}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <IconPlus size={18} aria-hidden />
                  {isImporting ? ui.importingButton : ui.addFilesButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={isImporting}
                  onClick={handleLoadDemos}
                >
                  <IconRestore size={18} aria-hidden />
                  {ui.loadDemosButton}
                </button>
              </div>
            </div>
          </div>

          {/* Queue panel */}
          <div className="panel stack" style={{ gap: '0.75rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>
                {formatTemplate(ui.queueHeading, { count: items.length })}
              </strong>
              <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={items.length < 2}
                  onClick={() => handleSort('asc')}
                >
                  {ui.sortAscButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={items.length < 2}
                  onClick={() => handleSort('desc')}
                >
                  {ui.sortDescButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={items.length < 2}
                  onClick={handleReverse}
                >
                  <IconArrowsShuffle size={16} aria-hidden />
                  {ui.reverseButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={items.length === 0}
                  onClick={handleClearAll}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clearAllButton}
                </button>
              </div>
            </div>

            {hasOnlyDemos && (
              <div
                className="row"
                style={{
                  gap: '0.5rem',
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                }}
              >
                <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span className="meta">{ui.demoQueueNotice}</span>
              </div>
            )}

            {items.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>
                {ui.emptyQueueHint}
              </p>
            ) : (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <span className="meta">{ui.reorderHint}</span>
                {items.map((item, idx) => {
                  const summary = plan.files[idx];
                  const color = getFileColor(item.colorIndex);
                  const badge = formatTemplate(ui.fileBadgeShort, { num: idx + 1 });
                  const hasError = Boolean(summary?.rangeError);
                  const isDraggingRow = dragIndex === idx;
                  const isDropTarget = dropTargetIndex === idx && dragIndex !== idx;

                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragIndex !== null && dragIndex !== idx) {
                          setDropTargetIndex(idx);
                        }
                      }}
                      onDragLeave={() => {
                        if (dropTargetIndex === idx) setDropTargetIndex(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragIndex !== null && dragIndex !== idx) {
                          handleMove(dragIndex, idx);
                        }
                        setDragIndex(null);
                        setDropTargetIndex(null);
                      }}
                      onDragEnd={() => {
                        setDragIndex(null);
                        setDropTargetIndex(null);
                      }}
                      className="panel"
                      style={{
                        padding: '0.75rem',
                        borderInlineStart: `4px solid ${color}`,
                        borderColor: isDropTarget
                          ? '#2563EB'
                          : hasError
                            ? '#DC2626'
                            : undefined,
                        opacity: isDraggingRow ? 0.55 : 1,
                        cursor: 'grab',
                      }}
                    >
                      <div className="stack" style={{ gap: '0.5rem' }}>
                        {/* Header row: badge, filename, action buttons */}
                        <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.45rem',
                              minWidth: 0,
                              flex: '1 1 180px',
                            }}
                          >
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '0.12rem 0.42rem',
                                borderRadius: '999px',
                                backgroundColor: color,
                                color: '#FFFFFF',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                flexShrink: 0,
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {badge}
                            </span>
                            <IconFileTypePdf
                              size={16}
                              aria-hidden
                              style={{ flexShrink: 0, color }}
                            />
                            <strong
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                minWidth: 0,
                              }}
                              title={item.filename}
                            >
                              {item.filename}
                            </strong>
                          </div>

                          <div
                            className="actions"
                            style={{ gap: '0.25rem', flexShrink: 0 }}
                          >
                            <button
                              type="button"
                              className="btn"
                              aria-label={formatTemplate(ui.moveUpAria, {
                                name: item.filename,
                              })}
                              disabled={idx === 0}
                              onClick={() => handleMove(idx, idx - 1)}
                              style={{ padding: '0.3rem 0.45rem' }}
                            >
                              <IconArrowUp size={15} aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              aria-label={formatTemplate(ui.moveDownAria, {
                                name: item.filename,
                              })}
                              disabled={idx === items.length - 1}
                              onClick={() => handleMove(idx, idx + 1)}
                              style={{ padding: '0.3rem 0.45rem' }}
                            >
                              <IconArrowDown size={15} aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              aria-label={formatTemplate(ui.duplicateAria, {
                                name: item.filename,
                              })}
                              disabled={items.length >= MAX_FILES}
                              onClick={() => handleDuplicate(idx)}
                              style={{ padding: '0.3rem 0.45rem' }}
                            >
                              <IconCopy size={15} aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              aria-label={formatTemplate(ui.removeAria, {
                                name: item.filename,
                              })}
                              onClick={() => handleRemove(idx)}
                              style={{ padding: '0.3rem 0.45rem' }}
                            >
                              <IconTrash size={15} aria-hidden />
                            </button>
                          </div>
                        </div>

                        {/* Metadata & per-file page range input */}
                        <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatTemplate(ui.queueItemMeta, {
                              pages: formatNumber(lang, item.pageCount),
                              size: formatBytes(lang, item.sizeBytes),
                            })}
                            {item.isDemo ? ` \u00b7 ${ui.demoBadge}` : ''}
                          </span>
                          <span
                            className="meta"
                            style={{
                              fontWeight: 600,
                              color: hasError ? '#DC2626' : color,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {hasError
                              ? ui.selectedErrorShort
                              : formatTemplate(ui.selectedPagesShort, {
                                  selected: formatNumber(
                                    lang,
                                    summary?.selectedPages ?? 0,
                                  ),
                                  total: formatNumber(lang, item.pageCount),
                                })}
                          </span>
                        </div>

                        <label className="stack" style={{ gap: '0.25rem' }}>
                          <span className="meta">{ui.pageRangeLabel}</span>
                          <input
                            type="text"
                            value={item.pageRange}
                            placeholder={ui.pageRangePlaceholder}
                            aria-invalid={hasError}
                            onChange={(e) => handleRangeChange(item.id, e.target.value)}
                            dir="ltr"
                            style={{ width: '100%' }}
                          />
                        </label>

                        {hasError && summary?.rangeError && (
                          <span
                            role="alert"
                            className="meta"
                            style={{ color: '#DC2626', fontWeight: 600 }}
                          >
                            {getRangeErrorLabel(
                              summary.rangeError,
                              summary.rangeErrorToken,
                              item.pageCount,
                              ui,
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right column: Merge Options + Interactive Assembly Strip SVG */}
        <div className="stack">
          <div className="panel stack" style={{ gap: '0.85rem' }}>
            <div className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
              <IconStack2 size={18} aria-hidden />
              <strong>{ui.optionsHeading}</strong>
            </div>

            {/* Merge mode selector */}
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.mergeModeLabel}</span>
              <select
                value={config.mode}
                onChange={(e) => updateConfig('mode', e.target.value as MergeMode)}
              >
                {MERGE_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {getMergeModeLabel(mode, ui)}
                  </option>
                ))}
              </select>
            </label>

            {config.mode === 'interleave' && (
              <div className="stack" style={{ gap: '0.35rem' }}>
                <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={config.reverseSecondDoc}
                    onChange={(e) => updateConfig('reverseSecondDoc', e.target.checked)}
                  />
                  <span>
                    <IconArrowsExchange
                      size={15}
                      aria-hidden
                      style={{ verticalAlign: 'middle', marginInlineEnd: '0.3rem' }}
                    />
                    {ui.reverseSecondLabel}
                  </span>
                </label>
                {plan.interleaveNote === 'single_file' && (
                  <span className="meta">{ui.interleaveSingleNote}</span>
                )}
                {plan.interleaveNote === 'extra_files_appended' && (
                  <span className="meta">{ui.interleaveExtraNote}</span>
                )}
              </div>
            )}

            {/* Page size normalization */}
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.pageSizeLabel}</span>
              <select
                value={config.pageSize}
                onChange={(e) => updateConfig('pageSize', e.target.value as PageSizeMode)}
              >
                {PAGE_SIZE_MODES.map((sizeMode) => (
                  <option key={sizeMode} value={sizeMode}>
                    {getPageSizeLabel(sizeMode, ui)}
                  </option>
                ))}
              </select>
            </label>

            {/* Toggles */}
            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={config.addBlankBetweenFiles}
                onChange={(e) => updateConfig('addBlankBetweenFiles', e.target.checked)}
              />
              <span>{ui.blankBetweenLabel}</span>
            </label>

            <label className="row" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={config.addPageNumbers}
                onChange={(e) => updateConfig('addPageNumbers', e.target.checked)}
              />
              <span>
                <IconHash
                  size={15}
                  aria-hidden
                  style={{ verticalAlign: 'middle', marginInlineEnd: '0.25rem' }}
                />
                {ui.pageNumbersLabel}
              </span>
            </label>

            {/* Output filename */}
            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.outputFilenameLabel}</span>
              <input
                type="text"
                value={config.outputFilename}
                placeholder={ui.defaultFilename}
                onChange={(e) => updateConfig('outputFilename', e.target.value)}
                dir="ltr"
              />
              <span className="meta">
                {ui.outputPreviewLabel}{' '}
                <code className="output" dir="ltr">
                  {sanitizedBasename}.pdf
                </code>
              </span>
            </label>

            {/* Metadata fields */}
            <div className="stack" style={{ gap: '0.5rem' }}>
              <div className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
                <IconFileText size={16} aria-hidden />
                <span className="meta" style={{ fontWeight: 600 }}>
                  {ui.metadataHeading}
                </span>
              </div>
              <div className="pair">
                <label className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.metaTitleLabel}</span>
                  <input
                    type="text"
                    value={config.title}
                    placeholder={ui.metaTitlePlaceholder}
                    onChange={(e) => updateConfig('title', e.target.value)}
                  />
                </label>
                <label className="stack" style={{ gap: '0.2rem' }}>
                  <span className="meta">{ui.metaAuthorLabel}</span>
                  <input
                    type="text"
                    value={config.author}
                    placeholder={ui.metaAuthorPlaceholder}
                    onChange={(e) => updateConfig('author', e.target.value)}
                  />
                </label>
              </div>
              <label className="stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.metaSubjectLabel}</span>
                <input
                  type="text"
                  value={config.subject}
                  placeholder={ui.metaSubjectPlaceholder}
                  onChange={(e) => updateConfig('subject', e.target.value)}
                />
              </label>
            </div>

            {/* Export action */}
            <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!canMerge}
                onClick={handleMergeAndDownload}
              >
                <IconFileDownload size={18} aria-hidden />
                {isMerging ? ui.mergingButton : ui.mergeButton}
              </button>
              {lastExportBytes !== null && (
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.lastExportReadout, {
                    size: formatBytes(lang, lastExportBytes),
                  })}
                </span>
              )}
            </div>
          </div>

          {/* Interactive Assembly Strip SVG */}
          <div className="panel stack" style={{ gap: '0.65rem' }}>
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong>{ui.stripHeading}</strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatTemplate(ui.stripSummary, {
                  pages: formatNumber(lang, plan.totalOutputPages),
                })}
              </span>
            </div>

            {/* Color legend buttons to highlight a specific source file */}
            {plan.files.some((f) => f.selectedPages > 0) && (
              <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={highlightedFileId === null ? 'btn primary' : 'btn'}
                  onClick={() => setHighlightedFileId(null)}
                  style={{ padding: '0.22rem 0.55rem', fontSize: '0.78rem' }}
                >
                  {ui.legendAll}
                </button>
                {plan.files
                  .filter((f) => f.selectedPages > 0)
                  .map((file) => {
                    const color = getFileColor(file.colorIndex);
                    const active = highlightedFileId === file.id;
                    const badge = formatTemplate(ui.fileBadgeShort, {
                      num: file.orderIndex + 1,
                    });
                    return (
                      <button
                        key={file.id}
                        type="button"
                        className="btn"
                        aria-pressed={active}
                        onClick={() =>
                          setHighlightedFileId((prev) =>
                            prev === file.id ? null : file.id,
                          )
                        }
                        style={{
                          padding: '0.22rem 0.55rem',
                          fontSize: '0.78rem',
                          borderColor: active ? color : undefined,
                          boxShadow: active ? `0 0 0 1px ${color}` : undefined,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                        }}
                      >
                        <span
                          aria-hidden
                          style={{
                            width: 9,
                            height: 9,
                            borderRadius: '999px',
                            backgroundColor: color,
                            flexShrink: 0,
                          }}
                        />
                        <span>{badge}</span>
                      </button>
                    );
                  })}
              </div>
            )}

            <AssemblyStripSvg
              pages={plan.pages}
              totalPages={plan.totalOutputPages}
              highlightedFileId={highlightedFileId}
              lang={lang}
              ui={ui}
            />

            <span className="meta">{ui.stripLegendHint}</span>
          </div>
        </div>
      </div>

      {/* Bookmark / Outline plan table */}
      {plan.files.length > 0 && (
        <div className="panel stack" style={{ gap: '0.6rem' }}>
          <div className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
            <IconBookmark size={18} aria-hidden />
            <strong>{ui.outlineHeading}</strong>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colBadge}</th>
                  <th>{ui.colFilename}</th>
                  <th>{ui.colSelectedRange}</th>
                  <th>{ui.colOutputRange}</th>
                  <th>{ui.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {plan.files.map((file) => {
                  const color = getFileColor(file.colorIndex);
                  const badge = formatTemplate(ui.fileBadgeShort, {
                    num: file.orderIndex + 1,
                  });
                  const item = items[file.orderIndex];
                  const rangeLabel = file.isDefaultRange
                    ? ui.rangeAllLabel
                    : item?.pageRange.trim() || ui.rangeAllLabel;
                  return (
                    <tr key={file.id}>
                      <td>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.1rem 0.4rem',
                            borderRadius: '999px',
                            backgroundColor: color,
                            color: '#FFFFFF',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {badge}
                        </span>
                      </td>
                      <td>{file.filename}</td>
                      <td>
                        <code className="output" dir="ltr">
                          {rangeLabel}
                        </code>
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatOutputRange(file.startOutputPage, file.endOutputPage, ui)}
                      </td>
                      <td>
                        {file.rangeError
                          ? ui.statusRangeError
                          : formatTemplate(ui.statusBookmarkAt, {
                              page: formatNumber(lang, file.startOutputPage ?? 1),
                            })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
