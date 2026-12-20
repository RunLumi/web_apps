import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconArrowBarToLeft,
  IconArrowBarToRight,
  IconArrowsLeftRight,
  IconArrowBackUp,
  IconChevronLeft,
  IconChevronRight,
  IconCopy,
  IconDownload,
  IconFileTypePdf,
  IconPlus,
  IconRestore,
  IconRotateClockwise2,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  applyCustomOrder,
  buildReorderedPdfFilename,
  computeReorderSummary,
  createInitialHistory,
  deletePageAt,
  duplicatePageAt,
  formatOrderExpression,
  getEffectiveRotation,
  getSamplePageSpec,
  isLargePdfFile,
  MAX_OUTPUT_PAGES,
  movePage,
  movePageFirst,
  movePageLast,
  oddThenEvenPages,
  parseCustomOrder,
  pushHistory,
  resetOriginalOrder,
  restoreDeletedPages,
  reversePages,
  rotatePageAt,
  undoHistory,
  type OrderParseError,
  type PageItem,
  type ReorderHistoryState,
  type SourcePageMeta,
} from './reorder';
import {
  createSampleSixPagePdf,
  exportReorderedPdf,
  getPdfPageInfo,
  PdfReorderError,
} from './pdf';

const MAX_INTERACTIVE_CARDS = 120;

const EMPTY_HISTORY: ReorderHistoryState = {
  items: [],
  past: [],
  nextUid: 1,
};

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatFileSize(
  bytes: number,
  localeCode: string,
  units: { b: string; kb: string; mb: string },
): string {
  const fmt = new Intl.NumberFormat(localeCode, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${fmt.format(bytes)} ${units.b}`;
  if (bytes < 1024 * 1024) return `${fmt.format(bytes / 1024)} ${units.kb}`;
  return `${fmt.format(bytes / (1024 * 1024))} ${units.mb}`;
}

function isLikelyPdfFile(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return type === 'application/pdf' || name.endsWith('.pdf');
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfReorderError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
  }
  return ui.errorPdfFailed;
}

function mapOrderError(
  error: OrderParseError,
  ui: Record<string, string>,
  totalPages: number,
): string {
  switch (error.code) {
    case 'empty':
      return ui.errorOrderEmpty;
    case 'invalidSyntax':
      return formatTemplate(ui.errorOrderSyntax, { token: error.token ?? '' });
    case 'outOfRange':
      return formatTemplate(ui.errorOrderOutOfRange, {
        page: error.page ?? error.token ?? '',
        total: error.totalPages ?? totalPages,
      });
    case 'tooManyPages':
      return formatTemplate(ui.errorOrderTooMany, {
        max: error.maxPages ?? MAX_OUTPUT_PAGES,
      });
    default:
      return ui.errorOrderEmpty;
  }
}

function getLocalizedSampleLabel(pageNumber: number, ui: Record<string, string>): string {
  switch (pageNumber) {
    case 1:
      return ui.sampleLabel1;
    case 2:
      return ui.sampleLabel2;
    case 3:
      return ui.sampleLabel3;
    case 4:
      return ui.sampleLabel4;
    case 5:
      return ui.sampleLabel5;
    case 6:
      return ui.sampleLabel6;
    default:
      return '';
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [isSamplePdf, setIsSamplePdf] = useState(false);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [sourcePages, setSourcePages] = useState<SourcePageMeta[]>([]);
  const [history, setHistory] = useState<ReorderHistoryState>(EMPTY_HISTORY);
  const [orderInput, setOrderInput] = useState('');
  const [orderError, setOrderError] = useState('');
  const [orderNotice, setOrderNotice] = useState('');
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [creatingSample, setCreatingSample] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fileDragging, setFileDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [pdfError, setPdfError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const localeCode = getLocale(lang).code;
  const originalCount = sourcePages.length;
  const items = history.items;
  const busy = loadingPdf || creatingSample || saving;

  const summary = useMemo(
    () => computeReorderSummary(items, originalCount),
    [items, originalCount],
  );

  const compactOrder = useMemo(() => formatOrderExpression(items), [items]);

  const outputFilename = useMemo(
    () => (fileName ? buildReorderedPdfFilename(fileName) : ''),
    [fileName],
  );

  const visibleItems = useMemo(() => items.slice(0, MAX_INTERACTIVE_CARDS), [items]);

  const formattedSize = fileSize
    ? formatFileSize(fileSize, localeCode, {
        b: ui.unitBytes,
        kb: ui.unitKb,
        mb: ui.unitMb,
      })
    : '';

  const largeFile = fileSize > 0 && isLargePdfFile(fileSize);

  function commitItems(nextItems: PageItem[], nextUid?: number, syncOrder = true) {
    setHistory((prev) => pushHistory(prev, nextItems, nextUid ?? prev.nextUid));
    if (syncOrder) {
      setOrderInput(formatOrderExpression(nextItems));
      setOrderError('');
    }
    setOrderNotice('');
    setStatusMessage('');
  }

  function applyLoadedDocument(
    bytes: Uint8Array,
    pages: SourcePageMeta[],
    name: string,
    size: number,
    sampleFlag: boolean,
  ) {
    const initial = createInitialHistory(pages);
    setFileName(name);
    setFileSize(size);
    setIsSamplePdf(sampleFlag);
    setPdfBytes(bytes);
    setSourcePages(pages);
    setHistory(initial);
    setOrderInput(formatOrderExpression(initial.items));
    setOrderError('');
    setOrderNotice('');
    setDragIndex(null);
    setDropTargetIndex(null);
    setPdfError('');
    setStatusMessage(sampleFlag ? ui.sampleLoaded : '');
  }

  async function loadPdfFile(file: File) {
    setPdfError('');
    setOrderError('');
    setOrderNotice('');
    setStatusMessage('');

    if (!isLikelyPdfFile(file)) {
      setPdfError(ui.errorNotPdf);
      return;
    }

    setLoadingPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const info = await getPdfPageInfo(bytes);
      applyLoadedDocument(bytes, info.pages, file.name, file.size, false);
    } catch (err) {
      setFileName('');
      setFileSize(0);
      setIsSamplePdf(false);
      setPdfBytes(null);
      setSourcePages([]);
      setHistory(EMPTY_HISTORY);
      setOrderInput('');
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingPdf(false);
    }
  }

  async function handleCreateSample() {
    setPdfError('');
    setOrderError('');
    setOrderNotice('');
    setStatusMessage('');
    setCreatingSample(true);

    try {
      const sample = await createSampleSixPagePdf();
      applyLoadedDocument(
        sample.bytes,
        sample.info.pages,
        sample.filename,
        sample.bytes.byteLength,
        true,
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setCreatingSample(false);
    }
  }

  function handleClearFile() {
    setFileName('');
    setFileSize(0);
    setIsSamplePdf(false);
    setPdfBytes(null);
    setSourcePages([]);
    setHistory(EMPTY_HISTORY);
    setOrderInput('');
    setOrderError('');
    setOrderNotice('');
    setDragIndex(null);
    setDropTargetIndex(null);
    setPdfError('');
    setStatusMessage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void loadPdfFile(file);
    }
  }

  function handleFileDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!fileDragging) setFileDragging(true);
  }

  function handleFileDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setFileDragging(false);
  }

  function handleFileDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setFileDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void loadPdfFile(file);
    }
  }

  function applyOrderExpression(raw: string, notify: boolean) {
    if (originalCount < 1) return;
    const res = parseCustomOrder(raw, originalCount, MAX_OUTPUT_PAGES);
    if (!res.ok) {
      setOrderError(mapOrderError(res.error, ui, originalCount));
      setOrderNotice('');
      return;
    }

    const currentSeq = items.map((item) => item.sourcePage);
    const sameOrder =
      currentSeq.length === res.pages.length &&
      currentSeq.every((page, idx) => page === res.pages[idx]);

    setOrderError('');
    if (sameOrder) {
      if (notify) {
        setOrderNotice(formatTemplate(ui.customOrderApplied, { count: res.pages.length }));
      }
      return;
    }

    const applied = applyCustomOrder(sourcePages, res.pages, history.nextUid);
    commitItems(applied.items, applied.nextUid, false);
    if (notify) {
      setOrderNotice(formatTemplate(ui.customOrderApplied, { count: applied.items.length }));
    }
  }

  function handleOrderInputChange(value: string) {
    setOrderInput(value);
    if (!value.trim()) {
      setOrderError(ui.errorOrderEmpty);
      setOrderNotice('');
      return;
    }
    applyOrderExpression(value, false);
  }

  function handleReverse() {
    if (items.length < 2) return;
    commitItems(reversePages(items));
  }

  function handleOddThenEven() {
    if (items.length < 3) return;
    commitItems(oddThenEvenPages(items));
  }

  function handleResetOrder() {
    if (originalCount < 1) return;
    commitItems(resetOriginalOrder(sourcePages));
  }

  function handleUndo() {
    if (history.past.length === 0) return;
    const restored = undoHistory(history);
    setHistory(restored);
    setOrderInput(formatOrderExpression(restored.items));
    setOrderError('');
    setOrderNotice('');
    setStatusMessage('');
  }

  function handleRestoreDeleted() {
    if (summary.deletedCount === 0) return;
    const restored = restoreDeletedPages(items, sourcePages, history.nextUid);
    if (restored.restoredCount > 0) {
      commitItems(restored.items, restored.nextUid);
    }
  }

  function handleMove(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= items.length) return;
    commitItems(movePage(items, fromIndex, toIndex));
  }

  function handleMoveFirst(index: number) {
    if (index <= 0) return;
    commitItems(movePageFirst(items, index));
  }

  function handleMoveLast(index: number) {
    if (index >= items.length - 1) return;
    commitItems(movePageLast(items, index));
  }

  function handleRotateCw(index: number) {
    commitItems(rotatePageAt(items, index, 90));
  }

  function handleDuplicate(index: number) {
    if (items.length >= MAX_OUTPUT_PAGES) {
      setOrderError(formatTemplate(ui.errorOrderTooMany, { max: MAX_OUTPUT_PAGES }));
      return;
    }
    const uid = `p-d-${history.nextUid}`;
    commitItems(duplicatePageAt(items, index, uid), history.nextUid + 1);
  }

  function handleDelete(index: number) {
    if (items.length <= 1) return;
    commitItems(deletePageAt(items, index));
  }

  function handleCardDragStart(event: DragEvent<HTMLDivElement>, index: number) {
    if (busy) {
      event.preventDefault();
      return;
    }
    setDragIndex(index);
    setDropTargetIndex(null);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
  }

  function handleCardDragOver(event: DragEvent<HTMLDivElement>, index: number) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragIndex !== null && dragIndex !== index && dropTargetIndex !== index) {
      setDropTargetIndex(index);
    }
  }

  function handleCardDragLeave(index: number) {
    if (dropTargetIndex === index) {
      setDropTargetIndex(null);
    }
  }

  function handleCardDrop(event: DragEvent<HTMLDivElement>, targetIndex: number) {
    event.preventDefault();
    event.stopPropagation();
    const rawFrom = event.dataTransfer.getData('text/plain');
    const parsedFrom = rawFrom !== '' ? Number.parseInt(rawFrom, 10) : NaN;
    const fromIndex = dragIndex !== null ? dragIndex : Number.isInteger(parsedFrom) ? parsedFrom : -1;

    setDragIndex(null);
    setDropTargetIndex(null);

    if (fromIndex >= 0 && fromIndex < items.length && fromIndex !== targetIndex) {
      commitItems(movePage(items, fromIndex, targetIndex));
    }
  }

  function handleCardDragEnd() {
    setDragIndex(null);
    setDropTargetIndex(null);
  }

  async function handleDownload() {
    if (!pdfBytes || items.length < 1 || saving) return;

    setPdfError('');
    setStatusMessage('');
    setSaving(true);

    try {
      const outputBytes = await exportReorderedPdf(pdfBytes, items);
      const blob = new Blob([outputBytes.slice()], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = outputFilename;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);

      setStatusMessage(
        formatTemplate(ui.savedSuccess, {
          count: items.length,
          filename: outputFilename,
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="split">
      <div className="stack">
        <div
          className="panel stack"
          onDragOver={handleFileDragOver}
          onDragLeave={handleFileDragLeave}
          onDrop={handleFileDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: fileDragging ? 'var(--accent, currentColor)' : undefined,
          }}
        >
          <label htmlFor="pdf-reorder-input" style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>

          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id="pdf-reorder-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            disabled={busy}
            style={{ maxWidth: '100%' }}
          />

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {loadingPdf ? ui.readingPdf : ui.chooseFile}
            </button>

            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void handleCreateSample()}
            >
              <IconPlus size={18} aria-hidden />
              {creatingSample ? ui.creatingSample : ui.createSample}
            </button>

            {pdfBytes && (
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={handleClearFile}
              >
                <IconTrash size={18} aria-hidden />
                {ui.removeFile}
              </button>
            )}
          </div>

          {fileName && originalCount > 0 && (
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontWeight: 600,
                  wordBreak: 'break-word',
                }}
              >
                <IconFileTypePdf size={18} aria-hidden />
                <span dir="ltr">{fileName}</span>
              </span>
              <span className="meta">{formattedSize}</span>
            </div>
          )}

          {largeFile && (
            <p className="meta" role="status" style={{ margin: 0 }}>
              {ui.largeFileWarning}
            </p>
          )}
        </div>

        {originalCount > 0 && (
          <div className="panel stack">
            <strong style={{ fontSize: '0.95rem' }}>{ui.bulkTitle}</strong>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className="btn"
                disabled={busy || items.length < 2}
                onClick={handleReverse}
              >
                <IconArrowsLeftRight size={18} aria-hidden />
                {ui.reverseOrder}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy || items.length < 3}
                onClick={handleOddThenEven}
              >
                {ui.oddThenEven}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy || history.past.length === 0}
                onClick={handleUndo}
              >
                <IconArrowBackUp size={18} aria-hidden />
                {ui.undo}
              </button>
              {summary.deletedCount > 0 && (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={handleRestoreDeleted}
                >
                  <IconRestore size={18} aria-hidden />
                  {formatTemplate(ui.restoreDeleted, { count: summary.deletedCount })}
                </button>
              )}
              <button
                type="button"
                className="btn"
                disabled={busy || !summary.hasChanges}
                onClick={handleResetOrder}
              >
                <IconRestore size={18} aria-hidden />
                {ui.resetOrder}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="custom-order-input" style={{ fontWeight: 600 }}>
                {ui.customOrderLabel}
              </label>
              <input
                id="custom-order-input"
                type="text"
                dir="ltr"
                value={orderInput}
                placeholder={ui.customOrderPlaceholder}
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
                onChange={(e) => handleOrderInputChange(e.target.value)}
              />
              <span className="meta">{ui.customOrderHint}</span>

              {orderError && (
                <p role="alert" style={{ margin: 0 }}>
                  {orderError}
                </p>
              )}

              {orderNotice && !orderError && (
                <p className="meta" role="status" style={{ margin: 0 }}>
                  {orderNotice}
                </p>
              )}

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => applyOrderExpression(orderInput, true)}
                >
                  {ui.applyOrder}
                </button>
                <Copy text={compactOrder} common={common}>
                  {ui.copyOrderLabel}
                </Copy>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="panel stack" aria-live="polite">
        <h2>{ui.previewTitle}</h2>

        {pdfError && <p role="alert">{pdfError}</p>}

        {!pdfBytes || originalCount < 1 ? (
          <p className="meta">{ui.emptyState}</p>
        ) : (
          <>
            <div className="pair">
              <div className="stat">
                <span>{ui.statOriginalPages}</span>
                <strong>{summary.originalCount}</strong>
              </div>
              <div className="stat">
                <span>{ui.statOutputPages}</span>
                <strong>{summary.outputCount}</strong>
              </div>
            </div>

            <div className="pair">
              <div className="stat">
                <span>{ui.statDeletedDuplicated}</span>
                <strong dir="ltr">
                  {summary.deletedCount} / {summary.duplicatedCount}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statRotatedPages}</span>
                <strong>{summary.rotatedCount}</strong>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.outputFilenameLabel}</span>
              <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                {outputFilename}
              </code>
            </div>

            {statusMessage && (
              <p className="meta" role="status" style={{ margin: 0 }}>
                {statusMessage}
              </p>
            )}

            <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!summary.hasChanges || items.length < 1 || busy}
                onClick={() => void handleDownload()}
              >
                <IconDownload size={18} aria-hidden />
                {saving ? ui.savingPdf : ui.downloadButton}
              </button>
              {!summary.hasChanges && <span className="meta">{ui.noChangesHint}</span>}
            </div>

            <p className="meta" style={{ margin: 0 }}>
              {ui.dragHint}
            </p>

            {items.length === 1 && (
              <p className="meta" style={{ margin: 0 }}>
                {ui.lastPageHint}
              </p>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(156px, 1fr))',
                gap: '0.65rem',
                maxHeight: '34rem',
                overflowY: 'auto',
                paddingBlock: '0.2rem',
              }}
            >
              {visibleItems.map((item, index) => {
                const pos = index + 1;
                const effectiveAngle = getEffectiveRotation(item.baseRotation, item.rotationDelta);
                const rotated = item.rotationDelta !== 0;
                const isDraggingCard = dragIndex === index;
                const isDropTarget = dropTargetIndex === index && dragIndex !== index;
                const sampleSpec = isSamplePdf ? getSamplePageSpec(item.sourcePage) : undefined;
                const sampleLabel = isSamplePdf ? getLocalizedSampleLabel(item.sourcePage, ui) : '';
                const isLandscape = item.width > item.height;
                const boxWidth = isLandscape ? 50 : 38;
                const boxHeight = isLandscape ? 38 : 50;

                return (
                  <div
                    key={item.uid}
                    draggable={!busy}
                    onDragStart={(e) => handleCardDragStart(e, index)}
                    onDragOver={(e) => handleCardDragOver(e, index)}
                    onDragLeave={() => handleCardDragLeave(index)}
                    onDrop={(e) => handleCardDrop(e, index)}
                    onDragEnd={handleCardDragEnd}
                    className="panel stack"
                    data-page-uid={item.uid}
                    data-source-page={item.sourcePage}
                    style={{
                      padding: '0.65rem',
                      gap: '0.45rem',
                      minWidth: 0,
                      cursor: busy ? 'default' : 'grab',
                      opacity: isDraggingCard ? 0.5 : 1,
                      borderWidth: isDropTarget ? '2px' : undefined,
                      borderStyle: isDropTarget ? 'dashed' : undefined,
                      borderColor: isDropTarget
                        ? 'var(--accent, currentColor)'
                        : sampleSpec
                          ? sampleSpec.accentHex
                          : rotated
                            ? 'var(--accent, currentColor)'
                            : undefined,
                      transition: 'opacity 140ms ease, border-color 140ms ease',
                    }}
                  >
                    <div
                      className="row"
                      style={{
                        width: '100%',
                        justifyContent: 'space-between',
                        gap: '0.3rem',
                        fontSize: '0.78rem',
                      }}
                    >
                      <span
                        dir="ltr"
                        style={{
                          fontWeight: 700,
                          color: sampleSpec ? sampleSpec.accentHex : 'var(--accent, currentColor)',
                        }}
                      >
                        {formatTemplate(ui.positionBadge, { pos })}
                      </span>

                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          fontWeight: 600,
                        }}
                      >
                        {formatTemplate(ui.sourcePageLabel, { page: item.sourcePage })}
                        {item.isDuplicate && (
                          <span
                            className="meta"
                            style={{
                              fontSize: '0.68rem',
                              border: '1px solid currentColor',
                              borderRadius: '999px',
                              paddingInline: '0.3rem',
                              lineHeight: 1.35,
                            }}
                          >
                            {ui.duplicateBadge}
                          </span>
                        )}
                      </span>
                    </div>

                    <div
                      aria-hidden="true"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '64px',
                      }}
                    >
                      <div
                        style={{
                          width: `${boxWidth}px`,
                          height: `${boxHeight}px`,
                          borderRadius: '4px',
                          border: `2px solid ${sampleSpec ? sampleSpec.accentHex : rotated ? 'var(--accent, currentColor)' : 'currentColor'}`,
                          backgroundColor: sampleSpec ? sampleSpec.bgHex : undefined,
                          color: sampleSpec ? sampleSpec.accentHex : undefined,
                          transform: `rotate(${effectiveAngle}deg)`,
                          transition: 'transform 180ms ease',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          position: 'relative',
                          boxSizing: 'border-box',
                          overflow: 'hidden',
                        }}
                      >
                        <span
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            height: '5px',
                            backgroundColor: sampleSpec
                              ? sampleSpec.accentHex
                              : rotated
                                ? 'var(--accent, currentColor)'
                                : 'currentColor',
                            opacity: sampleSpec || rotated ? 1 : 0.65,
                          }}
                        />
                        <span
                          style={{
                            fontWeight: 800,
                            fontSize: '1rem',
                            lineHeight: 1,
                            marginTop: '3px',
                          }}
                        >
                          {item.sourcePage}
                        </span>
                      </div>
                    </div>

                    <div
                      className="row"
                      style={{
                        width: '100%',
                        justifyContent: 'space-between',
                        gap: '0.25rem',
                        fontSize: '0.74rem',
                      }}
                    >
                      <span className="meta" style={{ margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {sampleLabel}
                      </span>
                      <span className="meta" dir="ltr" style={{ margin: 0, flexShrink: 0 }}>
                        {rotated
                          ? formatTemplate(ui.angleFlow, {
                              from: item.baseRotation,
                              to: effectiveAngle,
                            })
                          : formatTemplate(ui.angleLabel, { angle: effectiveAngle })}
                      </span>
                    </div>

                    <div
                      className="actions"
                      style={{
                        width: '100%',
                        justifyContent: 'center',
                        gap: '0.22rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <button
                        type="button"
                        className="btn"
                        disabled={busy || index === 0}
                        aria-label={formatTemplate(ui.moveFirstAria, {
                          page: item.sourcePage,
                          pos,
                        })}
                        title={ui.moveFirstShort}
                        onClick={() => handleMoveFirst(index)}
                        style={{ padding: '0.22rem 0.36rem', fontSize: '0.74rem' }}
                      >
                        <IconArrowBarToLeft size={14} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={busy || index === 0}
                        aria-label={formatTemplate(ui.moveLeftAria, {
                          page: item.sourcePage,
                          pos,
                        })}
                        title={ui.moveLeftShort}
                        onClick={() => handleMove(index, index - 1)}
                        style={{ padding: '0.22rem 0.36rem', fontSize: '0.74rem' }}
                      >
                        <IconChevronLeft size={14} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={busy || index === items.length - 1}
                        aria-label={formatTemplate(ui.moveRightAria, {
                          page: item.sourcePage,
                          pos,
                        })}
                        title={ui.moveRightShort}
                        onClick={() => handleMove(index, index + 1)}
                        style={{ padding: '0.22rem 0.36rem', fontSize: '0.74rem' }}
                      >
                        <IconChevronRight size={14} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={busy || index === items.length - 1}
                        aria-label={formatTemplate(ui.moveLastAria, {
                          page: item.sourcePage,
                          pos,
                        })}
                        title={ui.moveLastShort}
                        onClick={() => handleMoveLast(index)}
                        style={{ padding: '0.22rem 0.36rem', fontSize: '0.74rem' }}
                      >
                        <IconArrowBarToRight size={14} aria-hidden />
                      </button>
                    </div>

                    <div
                      className="actions"
                      style={{
                        width: '100%',
                        justifyContent: 'center',
                        gap: '0.22rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <button
                        type="button"
                        className="btn"
                        disabled={busy}
                        aria-label={formatTemplate(ui.rotateCwAria, {
                          page: item.sourcePage,
                          pos,
                        })}
                        title={ui.rotateCwShort}
                        onClick={() => handleRotateCw(index)}
                        style={{ padding: '0.22rem 0.42rem', fontSize: '0.74rem' }}
                      >
                        <IconRotateClockwise2 size={14} aria-hidden />
                        {ui.rotateCwShort}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={busy}
                        aria-label={formatTemplate(ui.duplicateAria, {
                          page: item.sourcePage,
                          pos,
                        })}
                        title={ui.duplicateShort}
                        onClick={() => handleDuplicate(index)}
                        style={{ padding: '0.22rem 0.42rem', fontSize: '0.74rem' }}
                      >
                        <IconCopy size={14} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={busy || items.length <= 1}
                        aria-label={formatTemplate(ui.deleteAria, {
                          page: item.sourcePage,
                          pos,
                        })}
                        title={ui.deleteShort}
                        onClick={() => handleDelete(index)}
                        style={{ padding: '0.22rem 0.42rem', fontSize: '0.74rem' }}
                      >
                        <IconTrash size={14} aria-hidden />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {items.length > MAX_INTERACTIVE_CARDS && (
              <p className="meta" style={{ margin: 0 }}>
                {formatTemplate(ui.cardCapNote, {
                  limit: MAX_INTERACTIVE_CARDS,
                  total: items.length,
                })}
              </p>
            )}
          </>
        )}

        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </div>
    </div>
  );
}
