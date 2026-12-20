import { useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent } from 'react';
import {
  IconDownload,
  IconFileTypePdf,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildNumberedPdfFilename,
  DEFAULT_OPTIONS,
  isLargePdfFile,
  MAX_FONT_SIZE,
  MAX_MARGIN,
  MAX_START_NUMBER,
  MIN_FONT_SIZE,
  MIN_MARGIN,
  MIN_START_NUMBER,
  parseHexColor,
  planPageNumbers,
  POSITION_PRESETS,
  type LayoutError,
  type PageNumberFormat,
  type PageNumberOptions,
  type PageNumberPosition,
  type PageSize,
} from './layout';
import {
  applyPageNumbers,
  getPdfPageInfo,
  PdfProcessingError,
  type PdfPageInfo,
} from './pdf';

const SAMPLE_PAGE_SIZE: PageSize = { width: 612, height: 792 };
const SAMPLE_PAGE_COUNT = 10;
const SAMPLE_PAGES: PageSize[] = Array.from({ length: SAMPLE_PAGE_COUNT }, () => SAMPLE_PAGE_SIZE);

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

function mapLayoutError(error: LayoutError, ui: Record<string, string>): string {
  switch (error.code) {
    case 'invalidPosition':
      return ui.errorInvalidPosition;
    case 'invalidFormat':
      return ui.errorInvalidFormat;
    case 'invalidStartNumber':
      return formatTemplate(ui.errorInvalidStartNumber, {
        min: error.min ?? MIN_START_NUMBER,
        max: error.max ?? MAX_START_NUMBER,
      });
    case 'invalidFontSize':
      return formatTemplate(ui.errorInvalidFontSize, {
        min: error.min ?? MIN_FONT_SIZE,
        max: error.max ?? MAX_FONT_SIZE,
      });
    case 'invalidMargin':
      return formatTemplate(ui.errorInvalidMargin, {
        min: error.min ?? MIN_MARGIN,
        max: error.max ?? MAX_MARGIN,
      });
    case 'invalidColor':
      return ui.errorInvalidColor;
    case 'invalidRange':
      return formatTemplate(ui.errorInvalidRange, {
        min: error.min ?? 1,
        max: error.max ?? 1,
      });
    case 'noPagesSelected':
      return ui.errorNoPagesSelected;
    case 'invalidPageCount':
      return ui.errorInvalidPageCount;
    default:
      return ui.errorPdfFailed;
  }
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfProcessingError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
    if (err.code === 'invalidOptions' && err.layoutError) {
      return mapLayoutError(err.layoutError, ui);
    }
  }
  return ui.errorPdfFailed;
}

function positionLabel(position: PageNumberPosition, ui: Record<string, string>): string {
  switch (position) {
    case 'top-left':
      return ui.posTopLeft;
    case 'top-center':
      return ui.posTopCenter;
    case 'top-right':
      return ui.posTopRight;
    case 'bottom-left':
      return ui.posBottomLeft;
    case 'bottom-center':
      return ui.posBottomCenter;
    case 'bottom-right':
      return ui.posBottomRight;
  }
}

export default function App({ lang, ui }: AppProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<PdfPageInfo[]>([]);

  const [position, setPosition] = useState<PageNumberPosition>(DEFAULT_OPTIONS.position);
  const [format, setFormat] = useState<PageNumberFormat>(DEFAULT_OPTIONS.format);
  const [startNumberText, setStartNumberText] = useState(String(DEFAULT_OPTIONS.startNumber));
  const [fontSizeText, setFontSizeText] = useState(String(DEFAULT_OPTIONS.fontSize));
  const [marginText, setMarginText] = useState(String(DEFAULT_OPTIONS.marginPx));
  const [colorText, setColorText] = useState(DEFAULT_OPTIONS.colorHex);
  const [skipFirstPage, setSkipFirstPage] = useState(DEFAULT_OPTIONS.skipFirstPage);
  const [fromPageText, setFromPageText] = useState('1');
  const [toPageText, setToPageText] = useState(String(SAMPLE_PAGE_COUNT));

  const [loadingPdf, setLoadingPdf] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const localeCode = getLocale(lang).code;
  const hasPdf = Boolean(pdfBytes && pages.length > 0);
  const activePages: readonly PageSize[] = hasPdf ? pages : SAMPLE_PAGES;
  const activePageCount = activePages.length;

  const parsedOptions = useMemo<PageNumberOptions>(() => {
    const startNumber = startNumberText.trim() === '' ? Number.NaN : Number(startNumberText);
    const fontSize = fontSizeText.trim() === '' ? Number.NaN : Number(fontSizeText);
    const marginPx = marginText.trim() === '' ? Number.NaN : Number(marginText);
    const fromPage = fromPageText.trim() === '' ? Number.NaN : Number(fromPageText);
    const toPage = toPageText.trim() === '' ? Number.NaN : Number(toPageText);

    return {
      position,
      format,
      startNumber,
      skipFirstPage,
      fromPage,
      toPage,
      marginPx,
      fontSize,
      colorHex: colorText,
    };
  }, [position, format, startNumberText, fontSizeText, marginText, colorText, skipFirstPage, fromPageText, toPageText]);

  const planResult = useMemo(
    () => planPageNumbers(activePages, parsedOptions),
    [activePages, parsedOptions],
  );

  const outputFilename = useMemo(
    () => (fileName ? buildNumberedPdfFilename(fileName) : ''),
    [fileName],
  );

  const formattedSize = fileSize
    ? formatFileSize(fileSize, localeCode, {
        b: ui.unitBytes,
        kb: ui.unitKb,
        mb: ui.unitMb,
      })
    : '';

  const largeFile = fileSize > 0 && isLargePdfFile(fileSize);
  const colorPickerValue = parseHexColor(colorText) ? colorText.trim() : DEFAULT_OPTIONS.colorHex;
  const validationError = !planResult.ok ? mapLayoutError(planResult.error, ui) : '';

  const previewPlacement = planResult.ok ? planResult.value.placements[0] : null;
  const previewPageSize = previewPlacement ? activePages[previewPlacement.pageIndex] : SAMPLE_PAGE_SIZE;

  const coordFmt = useMemo(
    () => new Intl.NumberFormat(localeCode, { maximumFractionDigits: 1 }),
    [localeCode],
  );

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
      const info = await getPdfPageInfo(bytes);

      setFileName(file.name);
      setFileSize(file.size);
      setPdfBytes(bytes);
      setPages(info.pages);
      setFromPageText('1');
      setToPageText(String(info.pageCount));
    } catch (err) {
      setFileName('');
      setFileSize(0);
      setPdfBytes(null);
      setPages([]);
      setFromPageText('1');
      setToPageText(String(SAMPLE_PAGE_COUNT));
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingPdf(false);
    }
  }

  function handleClearFile() {
    setFileName('');
    setFileSize(0);
    setPdfBytes(null);
    setPages([]);
    setFromPageText('1');
    setToPageText(String(SAMPLE_PAGE_COUNT));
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

  async function handleDownload() {
    if (!pdfBytes || !planResult.ok || saving) return;

    setPdfError('');
    setSuccessMessage('');
    setSaving(true);

    try {
      const result = await applyPageNumbers(pdfBytes, planResult.value.options);
      const blob = new Blob([result.bytes.slice()], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = outputFilename;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);

      setSuccessMessage(
        formatTemplate(ui.savedSuccess, {
          count: result.numberedCount,
          filename: outputFilename,
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setSaving(false);
    }
  }

  const previewBoxStyle = useMemo<CSSProperties>(() => {
    const ratio =
      previewPageSize.height > 0 ? previewPageSize.width / previewPageSize.height : 612 / 792;
    const clampedRatio = Math.min(1.6, Math.max(0.6, ratio));
    return {
      position: 'relative',
      width: '100%',
      maxWidth: clampedRatio > 1 ? '260px' : '210px',
      aspectRatio: `${clampedRatio}`,
      border: '1.5px solid #94a3b8',
      borderRadius: '6px',
      marginInline: 'auto',
      overflow: 'hidden',
      boxSizing: 'border-box',
      background: '#ffffff',
      color: '#334155',
    };
  }, [previewPageSize]);

  const previewLabelStyle = useMemo<CSSProperties>(() => {
    if (!previewPlacement) return {};

    const pctX = previewPageSize.width > 0 ? (previewPlacement.marginPx / previewPageSize.width) * 100 : 4;
    const pctY = previewPageSize.height > 0 ? (previewPlacement.marginPx / previewPageSize.height) * 100 : 3;
    const isTop = previewPlacement.position.startsWith('top-');
    const isLeft = previewPlacement.position.endsWith('-left');
    const isRight = previewPlacement.position.endsWith('-right');
    const scaledFont = Math.min(16, Math.max(8, previewPlacement.fontSize * 0.85));

    return {
      position: 'absolute',
      top: isTop ? `${Math.min(40, Math.max(2, pctY))}%` : undefined,
      bottom: !isTop ? `${Math.min(40, Math.max(2, pctY))}%` : undefined,
      left: isLeft ? `${Math.min(35, Math.max(2, pctX))}%` : isRight ? undefined : '50%',
      right: isRight ? `${Math.min(35, Math.max(2, pctX))}%` : undefined,
      transform: !isLeft && !isRight ? 'translateX(-50%)' : undefined,
      color: previewPlacement.colorHex,
      fontSize: `${scaledFont}px`,
      lineHeight: 1.15,
      fontFamily: 'Helvetica, Arial, sans-serif',
      fontWeight: 500,
      whiteSpace: 'nowrap',
      padding: '1px 4px',
      borderRadius: '3px',
      border: '1px dashed currentColor',
      background: 'rgba(255, 255, 255, 0.82)',
    };
  }, [previewPlacement, previewPageSize]);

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
          <label htmlFor="pdf-number-input" style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>

          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id="pdf-number-input"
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

            {hasPdf && (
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

          {fileName && hasPdf && (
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

        <div className="panel stack">
          <strong style={{ fontSize: '0.95rem' }}>{ui.settingsTitle}</strong>

          <div className="stack" style={{ gap: '0.4rem' }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{ui.positionLabel}</span>
            <div
              role="group"
              aria-label={ui.positionLabel}
              dir="ltr"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '0.4rem',
              }}
            >
              {POSITION_PRESETS.map((preset) => {
                const active = position === preset;
                const label = positionLabel(preset, ui);
                return (
                  <button
                    key={preset}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => {
                      setPosition(preset);
                      setSuccessMessage('');
                    }}
                    style={{
                      paddingInline: '0.4rem',
                      paddingBlock: '0.45rem',
                      fontSize: '0.78rem',
                      justifyContent: 'center',
                      textAlign: 'center',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <label htmlFor="pdf-number-format">
            {ui.formatLabel}
            <select
              id="pdf-number-format"
              value={format}
              onChange={(e) => {
                setFormat(e.target.value as PageNumberFormat);
                setSuccessMessage('');
              }}
            >
              <option value="plain">{ui.formatPlain}</option>
              <option value="page-n">{ui.formatPageN}</option>
              <option value="n-of-total">{ui.formatNOfTotal}</option>
              <option value="page-n-of-total">{ui.formatPageNOfTotal}</option>
              <option value="roman-lower">{ui.formatRomanLower}</option>
              <option value="roman-upper">{ui.formatRomanUpper}</option>
            </select>
          </label>

          <div className="pair">
            <label htmlFor="pdf-start-number">
              {ui.startNumberLabel}
              <input
                id="pdf-start-number"
                type="number"
                dir="ltr"
                min={MIN_START_NUMBER}
                max={MAX_START_NUMBER}
                step={1}
                value={startNumberText}
                onChange={(e) => {
                  setStartNumberText(e.target.value);
                  setSuccessMessage('');
                }}
              />
            </label>

            <label htmlFor="pdf-font-size">
              {ui.fontSizeLabel}
              <input
                id="pdf-font-size"
                type="number"
                dir="ltr"
                min={MIN_FONT_SIZE}
                max={MAX_FONT_SIZE}
                step={1}
                value={fontSizeText}
                onChange={(e) => {
                  setFontSizeText(e.target.value);
                  setSuccessMessage('');
                }}
              />
            </label>
          </div>

          <div className="pair">
            <label htmlFor="pdf-margin">
              {ui.marginLabel}
              <input
                id="pdf-margin"
                type="number"
                dir="ltr"
                min={MIN_MARGIN}
                max={MAX_MARGIN}
                step={1}
                value={marginText}
                onChange={(e) => {
                  setMarginText(e.target.value);
                  setSuccessMessage('');
                }}
              />
            </label>

            <div className="stack" style={{ gap: '0.25rem' }}>
              <label htmlFor="pdf-color-hex">{ui.colorLabel}</label>
              <div className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
                <input
                  id="pdf-color-picker"
                  type="color"
                  aria-label={ui.colorLabel}
                  value={colorPickerValue}
                  onChange={(e) => {
                    setColorText(e.target.value);
                    setSuccessMessage('');
                  }}
                  style={{ width: '2.5rem', minWidth: '2.5rem', height: '2.35rem', padding: '2px' }}
                />
                <input
                  id="pdf-color-hex"
                  type="text"
                  dir="ltr"
                  value={colorText}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    setColorText(e.target.value);
                    setSuccessMessage('');
                  }}
                  style={{ minWidth: 0, flex: 1 }}
                />
              </div>
            </div>
          </div>

          <label
            htmlFor="pdf-skip-first"
            className="row"
            style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}
          >
            <input
              id="pdf-skip-first"
              type="checkbox"
              checked={skipFirstPage}
              onChange={(e) => {
                setSkipFirstPage(e.target.checked);
                setSuccessMessage('');
              }}
              style={{ width: 'auto', minHeight: 'auto', margin: 0 }}
            />
            <span>{ui.skipFirstPageLabel}</span>
          </label>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{ui.rangeTitle}</span>
            <div className="pair">
              <label htmlFor="pdf-from-page">
                {ui.fromPageLabel}
                <input
                  id="pdf-from-page"
                  type="number"
                  dir="ltr"
                  min={1}
                  max={activePageCount}
                  step={1}
                  value={fromPageText}
                  onChange={(e) => {
                    setFromPageText(e.target.value);
                    setSuccessMessage('');
                  }}
                />
              </label>

              <label htmlFor="pdf-to-page">
                {ui.toPageLabel}
                <input
                  id="pdf-to-page"
                  type="number"
                  dir="ltr"
                  min={1}
                  max={activePageCount}
                  step={1}
                  value={toPageText}
                  onChange={(e) => {
                    setToPageText(e.target.value);
                    setSuccessMessage('');
                  }}
                />
              </label>
            </div>
          </div>

          {validationError && (
            <p role="alert" style={{ margin: 0 }}>
              {validationError}
            </p>
          )}
        </div>
      </div>

      <div className="panel stack" aria-live="polite">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>{ui.previewTitle}</h2>
          <span className="meta" style={{ margin: 0 }}>
            {hasPdf ? ui.livePreviewBadge : ui.samplePreviewBadge}
          </span>
        </div>

        {pdfError && <p role="alert">{pdfError}</p>}

        <div
          dir="ltr"
          style={{
            padding: '1rem',
            borderRadius: '8px',
            background: 'var(--panel-subtle, rgba(148, 163, 184, 0.08))',
          }}
        >
          <div style={previewBoxStyle}>
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: '22% 14%',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                opacity: 0.22,
              }}
            >
              <span style={{ width: '65%', height: '8px', borderRadius: '3px', background: 'currentColor' }} />
              <span style={{ width: '100%', height: '5px', borderRadius: '2px', background: 'currentColor' }} />
              <span style={{ width: '92%', height: '5px', borderRadius: '2px', background: 'currentColor' }} />
              <span style={{ width: '96%', height: '5px', borderRadius: '2px', background: 'currentColor' }} />
              <span style={{ width: '78%', height: '5px', borderRadius: '2px', background: 'currentColor' }} />
              <span style={{ width: '100%', height: '5px', borderRadius: '2px', background: 'currentColor', marginTop: '8px' }} />
              <span style={{ width: '88%', height: '5px', borderRadius: '2px', background: 'currentColor' }} />
            </div>

            {previewPlacement && (
              <span style={previewLabelStyle}>{previewPlacement.label}</span>
            )}
          </div>
        </div>

        {skipFirstPage && (
          <p className="meta" style={{ margin: 0 }}>
            {ui.previewCoverNote}
          </p>
        )}

        {planResult.ok && (
          <>
            <div className="pair" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <div className="stat">
                <span>{ui.statTotalPages}</span>
                <strong>{planResult.value.totalPages}</strong>
              </div>
              <div className="stat">
                <span>{ui.statNumberedPages}</span>
                <strong>{planResult.value.numberedCount}</strong>
              </div>
              <div className="stat">
                <span>{ui.statSkippedPages}</span>
                <strong>{planResult.value.skippedCount}</strong>
              </div>
            </div>

            <div className="pair">
              <div className="stack" style={{ gap: '0.2rem', minWidth: 0 }}>
                <span className="meta">{ui.previewRangeLabel}</span>
                <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                  {formatTemplate(ui.firstLastLabel, {
                    first: planResult.value.firstLabel,
                    last: planResult.value.lastLabel,
                  })}
                </code>
              </div>

              {previewPlacement && (
                <div className="stack" style={{ gap: '0.2rem', minWidth: 0 }}>
                  <span className="meta">{ui.coordinatesLabel}</span>
                  <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                    {formatTemplate(ui.coordinatesValue, {
                      x: coordFmt.format(previewPlacement.x),
                      y: coordFmt.format(previewPlacement.y),
                    })}
                  </code>
                </div>
              )}
            </div>
          </>
        )}

        {outputFilename && (
          <div className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta">{ui.outputFilenameLabel}</span>
            <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
              {outputFilename}
            </code>
          </div>
        )}

        {successMessage && (
          <p className="meta" role="status" style={{ margin: 0 }}>
            {successMessage}
          </p>
        )}

        <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn primary"
            disabled={!hasPdf || !planResult.ok || saving || loadingPdf}
            onClick={() => void handleDownload()}
          >
            <IconDownload size={18} aria-hidden />
            {saving ? ui.savingPdf : ui.downloadButton}
          </button>

          {!hasPdf && <span className="meta">{ui.uploadPromptHint}</span>}
        </div>

        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </div>
    </div>
  );
}
