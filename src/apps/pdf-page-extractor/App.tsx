import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { IconDownload, IconFileTypePdf, IconTrash, IconUpload } from '@tabler/icons-react';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildExtractedPdfFilename,
  formatPageRanges,
  isLargePdfFile,
  parsePageSelection,
  togglePageInSelection,
  type PageParseError,
} from './pages';
import { extractPdfPages, getPdfPageCount, PdfProcessingError } from './pdf';

const MAX_INTERACTIVE_CHIPS = 120;
const MAX_PREVIEW_ORDER_ITEMS = 40;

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
  if (err instanceof PdfProcessingError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
  }
  return ui.errorPdfFailed;
}

function mapRangeError(error: PageParseError, ui: Record<string, string>, totalPages: number): string {
  switch (error.code) {
    case 'empty':
      return ui.errorRangeEmpty;
    case 'invalidSyntax':
      return formatTemplate(ui.errorRangeSyntax, { token: error.token ?? '' });
    case 'outOfRange':
      return formatTemplate(ui.errorRangeOutOfRange, {
        page: error.page ?? error.token ?? '',
        total: error.totalPages ?? totalPages,
      });
    case 'emptySelection':
      return ui.errorRangeNoPages;
    case 'tooManyPages':
      return formatTemplate(ui.errorRangeTooMany, { max: error.maxPages ?? 10000 });
    default:
      return ui.errorRangeEmpty;
  }
}

export default function App({ lang, ui }: AppProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [rangeInput, setRangeInput] = useState('1');
  const [preserveOrder, setPreserveOrder] = useState(true);
  const [deduplicate, setDeduplicate] = useState(true);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const localeCode = getLocale(lang).code;

  const parseResult = useMemo(() => {
    if (totalPages < 1) return null;
    return parsePageSelection(rangeInput, totalPages, { preserveOrder, deduplicate });
  }, [rangeInput, totalPages, preserveOrder, deduplicate]);

  const selectedPages = parseResult && parseResult.ok ? parseResult.pages : [];
  const selectedSet = useMemo(() => new Set(selectedPages), [selectedPages]);
  const compactRange = useMemo(() => formatPageRanges(selectedPages), [selectedPages]);
  const outputFilename = useMemo(
    () => (fileName ? buildExtractedPdfFilename(fileName, compactRange) : ''),
    [fileName, compactRange],
  );

  const visibleChipCount = Math.min(totalPages, MAX_INTERACTIVE_CHIPS);
  const previewPagesSlice = selectedPages.slice(0, MAX_PREVIEW_ORDER_ITEMS);
  const hiddenPreviewCount = Math.max(0, selectedPages.length - previewPagesSlice.length);

  async function loadPdfFile(file: File) {
    setPdfError('');
    setSuccessMessage('');

    if (!isLikelyPdfFile(file)) {
      setPdfError(ui.errorNotPdf);
      return;
    }

    setLoadingPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const count = await getPdfPageCount(bytes);

      setFileName(file.name);
      setFileSize(file.size);
      setPdfBytes(bytes);
      setTotalPages(count);
      setRangeInput(count === 1 ? '1' : `1-${count}`);
    } catch (err) {
      setFileName('');
      setFileSize(0);
      setPdfBytes(null);
      setTotalPages(0);
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingPdf(false);
    }
  }

  function handleClearFile() {
    setFileName('');
    setFileSize(0);
    setPdfBytes(null);
    setTotalPages(0);
    setRangeInput('1');
    setPdfError('');
    setSuccessMessage('');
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

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!dragging) setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void loadPdfFile(file);
    }
  }

  function applyQuickExpression(expression: string) {
    setRangeInput(expression);
    setSuccessMessage('');
  }

  function handleChipToggle(page: number) {
    if (totalPages < 1) return;
    const base = parseResult && parseResult.ok ? parseResult.pages : [];
    const next = togglePageInSelection(base, page, totalPages, {
      preserveOrder,
      deduplicate,
    });
    setRangeInput(formatPageRanges(next));
    setSuccessMessage('');
  }

  async function handleExtract() {
    if (!pdfBytes || !parseResult || !parseResult.ok || extracting) return;

    setPdfError('');
    setSuccessMessage('');
    setExtracting(true);

    try {
      const outputBytes = await extractPdfPages(pdfBytes, parseResult.pages);
      const blob = new Blob([outputBytes.slice()], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = outputFilename;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);

      setSuccessMessage(
        formatTemplate(ui.extractedSuccess, {
          count: parseResult.pages.length,
          filename: outputFilename,
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setExtracting(false);
    }
  }

  const formattedSize = fileSize
    ? formatFileSize(fileSize, localeCode, {
        b: ui.unitBytes,
        kb: ui.unitKb,
        mb: ui.unitMb,
      })
    : '';

  const largeFile = fileSize > 0 && isLargePdfFile(fileSize);

  return (
    <div className="split">
      <div className="stack">
        <div
          className="panel stack"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: dragging ? 'var(--accent, currentColor)' : undefined,
          }}
        >
          <label htmlFor="pdf-file-input" style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>

          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id="pdf-file-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            disabled={loadingPdf || extracting}
            style={{ maxWidth: '100%' }}
          />

          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={loadingPdf || extracting}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {loadingPdf ? ui.readingPdf : ui.chooseFile}
            </button>

            {pdfBytes && (
              <button
                type="button"
                className="btn"
                disabled={extracting}
                onClick={handleClearFile}
              >
                <IconTrash size={18} aria-hidden />
                {ui.removeFile}
              </button>
            )}
          </div>

          {fileName && totalPages > 0 && (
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

        {totalPages > 0 && (
          <div className="stack">
            <label htmlFor="page-range-input">
              {ui.pageRangeLabel}
              <input
                id="page-range-input"
                type="text"
                dir="ltr"
                value={rangeInput}
                placeholder={ui.pageRangePlaceholder}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setRangeInput(e.target.value);
                  setSuccessMessage('');
                }}
              />
            </label>

            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.quickSelectLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => applyQuickExpression('all')}
                >
                  {ui.quickAll}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => applyQuickExpression('odd')}
                >
                  {ui.quickOdd}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => applyQuickExpression('even')}
                >
                  {ui.quickEven}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => applyQuickExpression('1')}
                >
                  {ui.quickFirst}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => applyQuickExpression(String(totalPages))}
                >
                  {ui.quickLast}
                </button>
              </div>
            </div>

            <label
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: '0.5rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={preserveOrder}
                onChange={(e) => {
                  setPreserveOrder(e.target.checked);
                  setSuccessMessage('');
                }}
              />
              <span>{ui.preserveOrder}</span>
            </label>

            <label
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: '0.5rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={deduplicate}
                onChange={(e) => {
                  setDeduplicate(e.target.checked);
                  setSuccessMessage('');
                }}
              />
              <span>{ui.removeDuplicates}</span>
            </label>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <span className="meta">{ui.pageChipsLabel}</span>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.35rem',
                  maxHeight: '14rem',
                  overflowY: 'auto',
                  paddingBlock: '0.15rem',
                }}
              >
                {Array.from({ length: visibleChipCount }, (_, idx) => {
                  const page = idx + 1;
                  const active = selectedSet.has(page);
                  return (
                    <button
                      key={page}
                      type="button"
                      className={active ? 'btn primary' : 'btn'}
                      aria-pressed={active}
                      aria-label={formatTemplate(ui.pageChipAria, { page })}
                      onClick={() => handleChipToggle(page)}
                      style={{
                        minWidth: '2.5rem',
                        paddingInline: '0.6rem',
                        paddingBlock: '0.35rem',
                        justifyContent: 'center',
                      }}
                    >
                      {page}
                    </button>
                  );
                })}
              </div>

              {totalPages > MAX_INTERACTIVE_CHIPS && (
                <p className="meta" style={{ margin: 0 }}>
                  {formatTemplate(ui.chipCapNote, {
                    limit: MAX_INTERACTIVE_CHIPS,
                    total: totalPages,
                  })}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="panel stack" aria-live="polite">
        <h2>{ui.previewTitle}</h2>

        {pdfError && <p role="alert">{pdfError}</p>}

        {!pdfBytes || totalPages < 1 ? (
          <p className="meta">{ui.emptyState}</p>
        ) : (
          <>
            <div className="pair">
              <div className="stat">
                <span>{ui.statSourcePages}</span>
                <strong>{totalPages}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSelectedPages}</span>
                <strong>{parseResult && parseResult.ok ? parseResult.pages.length : 0}</strong>
              </div>
            </div>

            {parseResult && !parseResult.ok && (
              <p role="alert">{mapRangeError(parseResult.error, ui, totalPages)}</p>
            )}

            {parseResult && parseResult.ok && (
              <>
                <div className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.compactRangeLabel}</span>
                  <code className="output" dir="ltr">
                    {compactRange}
                  </code>
                </div>

                <div className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.outputOrderLabel}</span>
                  <code className="output" dir="ltr" style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>
                    {previewPagesSlice.join(', ')}
                    {hiddenPreviewCount > 0 ? ` (${formatTemplate(ui.morePagesNote, { count: hiddenPreviewCount })})` : ''}
                  </code>
                </div>

                <div className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.outputFilenameLabel}</span>
                  <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                    {outputFilename}
                  </code>
                </div>
              </>
            )}

            {successMessage && (
              <p className="meta" role="status" style={{ margin: 0 }}>
                {successMessage}
              </p>
            )}

            <div className="actions">
              <button
                type="button"
                className="btn primary"
                disabled={!parseResult || !parseResult.ok || extracting || loadingPdf}
                onClick={() => void handleExtract()}
              >
                <IconDownload size={18} aria-hidden />
                {extracting ? ui.extracting : ui.extractAndDownload}
              </button>
            </div>
          </>
        )}

        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </div>
    </div>
  );
}
