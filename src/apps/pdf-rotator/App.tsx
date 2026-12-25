import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconDownload,
  IconFileTypePdf,
  IconRestore,
  IconRotate2,
  IconRotateClockwise2,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { getLocale, type AppProps } from '../../lib/model';
import {
  applyBulkRotation,
  buildRotatedPdfFilename,
  computeRotationSummary,
  createInitialDeltas,
  formatSignedDelta,
  getEffectiveAngle,
  isLargePdfFile,
  resetAllDeltas,
  resetPageDelta,
  rotatePageDelta,
  type RangeParseError,
  type RotationAngle,
  type RotationTarget,
} from './rotate';
import {
  applyPdfRotations,
  getPdfPageInfo,
  PdfProcessingError,
  type PdfPageInfo,
} from './pdf';

const MAX_INTERACTIVE_CARDS = 120;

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

function mapRangeError(error: RangeParseError, ui: Record<string, string>, totalPages: number): string {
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
    default:
      return ui.errorRangeEmpty;
  }
}

export default function App({ lang, ui }: AppProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadSequenceRef = useRef(0);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<PdfPageInfo[]>([]);
  const [deltas, setDeltas] = useState<RotationAngle[]>([]);
  const [target, setTarget] = useState<RotationTarget>('all');
  const [rangeInput, setRangeInput] = useState('');
  const [rangeError, setRangeError] = useState('');
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const localeCode = getLocale(lang).code;
  const totalPages = pages.length;

  const existingRotations = useMemo(() => pages.map((page) => page.rotation), [pages]);

  const summary = useMemo(
    () => computeRotationSummary(existingRotations, deltas),
    [existingRotations, deltas],
  );

  const outputFilename = useMemo(
    () => (fileName ? buildRotatedPdfFilename(fileName) : ''),
    [fileName],
  );

  const visiblePages = useMemo(() => pages.slice(0, MAX_INTERACTIVE_CARDS), [pages]);

  const formattedSize = fileSize
    ? formatFileSize(fileSize, localeCode, {
        b: ui.unitBytes,
        kb: ui.unitKb,
        mb: ui.unitMb,
      })
    : '';

  const largeFile = fileSize > 0 && isLargePdfFile(fileSize);

  async function loadPdfFile(file: File) {
    const sequence = ++loadSequenceRef.current;
    setPdfError('');
    setRangeError('');
    setSuccessMessage('');

    if (!isLikelyPdfFile(file)) {
      setLoadingPdf(false);
      setPdfError(ui.errorNotPdf);
      return;
    }

    setLoadingPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const info = await getPdfPageInfo(bytes);
      // A newer selection or Remove file made this result stale, so drop it.
      if (sequence !== loadSequenceRef.current) return;

      setFileName(file.name);
      setFileSize(file.size);
      setPdfBytes(bytes);
      setPages(info.pages);
      setDeltas(createInitialDeltas(info.pageCount));
      setTarget('all');
      setRangeInput(info.pageCount === 1 ? '1' : `1-${info.pageCount}`);
    } catch (err) {
      if (sequence !== loadSequenceRef.current) return;
      setFileName('');
      setFileSize(0);
      setPdfBytes(null);
      setPages([]);
      setDeltas([]);
      setPdfError(mapPdfError(err, ui));
    } finally {
      if (sequence === loadSequenceRef.current) setLoadingPdf(false);
    }
  }

  function handleClearFile() {
    loadSequenceRef.current += 1;
    setLoadingPdf(false);
    setFileName('');
    setFileSize(0);
    setPdfBytes(null);
    setPages([]);
    setDeltas([]);
    setTarget('all');
    setRangeInput('');
    setRangeError('');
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

  function handleBulkRotate(angle: number) {
    if (totalPages < 1) return;
    setRangeError('');
    setSuccessMessage('');
    const result = applyBulkRotation(deltas, target, angle, rangeInput);
    if (!result.ok) {
      setRangeError(mapRangeError(result.error, ui, totalPages));
      return;
    }
    setDeltas(result.deltas);
  }

  function handleResetAll() {
    if (totalPages < 1) return;
    setRangeError('');
    setSuccessMessage('');
    setDeltas(resetAllDeltas(totalPages));
  }

  function handleSingleRotate(pageNumber: number, angle: number) {
    setSuccessMessage('');
    setDeltas((prev) => rotatePageDelta(prev, pageNumber, angle));
  }

  function handleSingleReset(pageNumber: number) {
    setSuccessMessage('');
    setDeltas((prev) => resetPageDelta(prev, pageNumber));
  }

  async function handleDownload() {
    if (!pdfBytes || summary.modifiedCount === 0 || saving) return;

    setPdfError('');
    setSuccessMessage('');
    setSaving(true);

    try {
      const outputBytes = await applyPdfRotations(pdfBytes, deltas);
      const blob = new Blob([outputBytes.slice()], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = outputFilename;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);

      setSuccessMessage(
        formatTemplate(ui.savedSuccess, {
          count: summary.modifiedCount,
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
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: dragging ? 'var(--accent, currentColor)' : undefined,
          }}
        >
          <label htmlFor="pdf-rotate-input" style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>

          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id="pdf-rotate-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            disabled={loadingPdf || saving}
            style={{ maxWidth: '100%' }}
          />

          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={loadingPdf || saving}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {loadingPdf ? ui.readingPdf : ui.chooseFile}
            </button>

            {pdfBytes && (
              <button
                type="button"
                className="btn"
                disabled={saving}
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
          <div className="panel stack">
            <strong style={{ fontSize: '0.95rem' }}>{ui.bulkTitle}</strong>

            <label htmlFor="rotate-target-select">
              {ui.targetLabel}
              <select
                id="rotate-target-select"
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value as RotationTarget);
                  setRangeError('');
                }}
              >
                <option value="all">{ui.targetAll}</option>
                <option value="odd">{ui.targetOdd}</option>
                <option value="even">{ui.targetEven}</option>
                <option value="range">{ui.targetRange}</option>
              </select>
            </label>

            {target === 'range' && (
              <label htmlFor="rotate-range-input">
                {ui.rangeLabel}
                <input
                  id="rotate-range-input"
                  type="text"
                  dir="ltr"
                  value={rangeInput}
                  placeholder={ui.rangePlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    setRangeInput(e.target.value);
                    setRangeError('');
                  }}
                />
              </label>
            )}

            {rangeError && <p role="alert" style={{ margin: 0 }}>{rangeError}</p>}

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className="btn"
                disabled={saving}
                onClick={() => handleBulkRotate(-90)}
              >
                <IconRotate2 size={18} aria-hidden />
                {ui.rotateLeft}
              </button>
              <button
                type="button"
                className="btn"
                disabled={saving}
                onClick={() => handleBulkRotate(90)}
              >
                <IconRotateClockwise2 size={18} aria-hidden />
                {ui.rotateRight}
              </button>
              <button
                type="button"
                className="btn"
                disabled={saving}
                onClick={() => handleBulkRotate(180)}
              >
                {ui.rotate180}
              </button>
              <button
                type="button"
                className="btn"
                disabled={saving || summary.modifiedCount === 0}
                onClick={handleResetAll}
              >
                <IconRestore size={18} aria-hidden />
                {ui.resetAll}
              </button>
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
                <span>{ui.statTotalPages}</span>
                <strong>{summary.totalPages}</strong>
              </div>
              <div className="stat">
                <span>{ui.statModifiedPages}</span>
                <strong>{summary.modifiedCount}</strong>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.outputFilenameLabel}</span>
              <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                {outputFilename}
              </code>
            </div>

            {successMessage && (
              <p className="meta" role="status" style={{ margin: 0 }}>
                {successMessage}
              </p>
            )}

            <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="btn primary"
                disabled={summary.modifiedCount === 0 || saving || loadingPdf}
                onClick={() => void handleDownload()}
              >
                <IconDownload size={18} aria-hidden />
                {saving ? ui.savingPdf : ui.downloadButton}
              </button>
              {summary.modifiedCount === 0 && (
                <span className="meta">{ui.noChangesHint}</span>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
                gap: '0.65rem',
                maxHeight: '28rem',
                overflowY: 'auto',
                paddingBlock: '0.15rem',
              }}
            >
              {visiblePages.map((page, index) => {
                const delta = deltas[index] ?? 0;
                const effective = getEffectiveAngle(page.rotation, delta);
                const changed = delta !== 0;
                const isLandscapeBase = page.width > page.height;
                const boxWidth = isLandscapeBase ? 44 : 32;
                const boxHeight = isLandscapeBase ? 32 : 44;

                return (
                  <div
                    key={page.pageNumber}
                    className="panel stack"
                    style={{
                      padding: '0.65rem',
                      gap: '0.45rem',
                      alignItems: 'center',
                      textAlign: 'center',
                      borderColor: changed ? 'var(--accent, currentColor)' : undefined,
                      minWidth: 0,
                    }}
                  >
                    <div
                      className="row"
                      style={{
                        width: '100%',
                        justifyContent: 'space-between',
                        gap: '0.25rem',
                        fontSize: '0.82rem',
                      }}
                    >
                      <strong>{formatTemplate(ui.pageLabel, { page: page.pageNumber })}</strong>
                      {changed && (
                        <span
                          dir="ltr"
                          style={{
                            fontWeight: 600,
                            fontSize: '0.75rem',
                            color: 'var(--accent, currentColor)',
                          }}
                        >
                          {formatSignedDelta(delta)}
                        </span>
                      )}
                    </div>

                    <div
                      aria-hidden="true"
                      style={{
                        width: '56px',
                        height: '56px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: `${boxWidth}px`,
                          height: `${boxHeight}px`,
                          border: changed
                            ? '2px solid var(--accent, currentColor)'
                            : '1.5px solid currentColor',
                          borderRadius: '3px',
                          transform: `rotate(${effective}deg)`,
                          transition: 'transform 180ms ease',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'flex-start',
                          alignItems: 'center',
                          padding: '4px 3px',
                          gap: '3px',
                          opacity: changed ? 1 : 0.72,
                          boxSizing: 'border-box',
                        }}
                      >
                        <span
                          style={{
                            width: '100%',
                            height: '4px',
                            borderRadius: '1px',
                            backgroundColor: changed ? 'var(--accent, currentColor)' : 'currentColor',
                          }}
                        />
                        <span
                          style={{
                            width: '75%',
                            height: '2px',
                            borderRadius: '1px',
                            backgroundColor: 'currentColor',
                            opacity: 0.45,
                          }}
                        />
                      </div>
                    </div>

                    <span className="meta" dir="ltr" style={{ fontSize: '0.78rem', margin: 0 }}>
                      {changed
                        ? formatTemplate(ui.pageAngleFlow, {
                            from: page.rotation,
                            to: effective,
                          })
                        : formatTemplate(ui.pageExistingLabel, { angle: effective })}
                    </span>

                    <div
                      className="actions"
                      style={{
                        width: '100%',
                        justifyContent: 'center',
                        gap: '0.3rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <button
                        type="button"
                        className="btn"
                        disabled={saving}
                        aria-label={formatTemplate(ui.pageRotateLeftAria, { page: page.pageNumber })}
                        onClick={() => handleSingleRotate(page.pageNumber, -90)}
                        style={{
                          paddingInline: '0.45rem',
                          paddingBlock: '0.25rem',
                          fontSize: '0.78rem',
                        }}
                      >
                        {ui.pageRotateLeft}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={saving}
                        aria-label={formatTemplate(ui.pageRotateRightAria, { page: page.pageNumber })}
                        onClick={() => handleSingleRotate(page.pageNumber, 90)}
                        style={{
                          paddingInline: '0.45rem',
                          paddingBlock: '0.25rem',
                          fontSize: '0.78rem',
                        }}
                      >
                        {ui.pageRotateRight}
                      </button>
                      {changed && (
                        <button
                          type="button"
                          className="btn"
                          disabled={saving}
                          aria-label={formatTemplate(ui.pageResetAria, { page: page.pageNumber })}
                          onClick={() => handleSingleReset(page.pageNumber)}
                          style={{
                            paddingInline: '0.45rem',
                            paddingBlock: '0.25rem',
                            fontSize: '0.75rem',
                          }}
                        >
                          {ui.pageReset}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {totalPages > MAX_INTERACTIVE_CARDS && (
              <p className="meta" style={{ margin: 0 }}>
                {formatTemplate(ui.cardCapNote, {
                  limit: MAX_INTERACTIVE_CARDS,
                  total: totalPages,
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
