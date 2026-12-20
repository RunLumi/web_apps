import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconFileTypePdf,
  IconPhoto,
  IconSparkles,
  IconTrash,
  IconTypography,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ANCHOR_POSITIONS,
  clamp,
  computeImageDrawSize,
  computeWatermarkPlacements,
  DEFAULT_PAGE_SIZE,
  detectImageFormat,
  estimateTextBox,
  expandWatermarkTokens,
  isLargePdfFile,
  MAX_DIAGONAL_ROTATION,
  MAX_FONT_SIZE,
  MAX_IMAGE_SCALE_PERCENT,
  MAX_LOGO_BYTES,
  MAX_MARGIN_PT,
  MAX_OPACITY_PERCENT,
  MAX_ROTATION,
  MAX_TILE_COUNT,
  MAX_TILE_GAP_PT,
  MAX_WATERMARK_TEXT_LENGTH,
  MIN_DIAGONAL_ROTATION,
  MIN_FONT_SIZE,
  MIN_IMAGE_SCALE_PERCENT,
  MIN_MARGIN_PT,
  MIN_OPACITY_PERCENT,
  MIN_ROTATION,
  MIN_TILE_COUNT,
  MIN_TILE_GAP_PT,
  parseHexColor,
  parsePageRange,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  summarizeWatermarkPlan,
  validateWatermarkText,
  type AnchorPosition,
  type PageDimensions,
  type PageRangeMode,
  type PlacementMode,
  type WatermarkLayoutOptions,
  type WatermarkMode,
} from './watermark';
import {
  applyWatermarkToPdf,
  generateSamplePdf,
  PdfProcessingError,
  readPdfSummary,
  SAMPLE_PDF_FILENAME,
  type PdfDocumentSummary,
} from './pdf';

interface LogoAsset {
  name: string;
  bytes: Uint8Array;
  format: 'png' | 'jpeg';
  width: number;
  height: number;
  previewUrl: string;
}

const DEMO_PAGES: readonly PageDimensions[] = [
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE,
];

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

function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.slice()], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfProcessingError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
    if (err.code === 'unsupportedImage') return ui.errorUnsupportedImage;
  }
  return ui.errorPdfFailed;
}

function anchorLabel(pos: AnchorPosition, ui: Record<string, string>): string {
  switch (pos) {
    case 'TL':
      return ui.anchorTL;
    case 'TC':
      return ui.anchorTC;
    case 'TR':
      return ui.anchorTR;
    case 'ML':
      return ui.anchorML;
    case 'MC':
      return ui.anchorMC;
    case 'MR':
      return ui.anchorMR;
    case 'BL':
      return ui.anchorBL;
    case 'BC':
      return ui.anchorBC;
    case 'BR':
      return ui.anchorBR;
  }
}

function anchorDotCoords(pos: AnchorPosition): { cx: number; cy: number } {
  const col = pos[1] === 'L' ? 6 : pos[1] === 'C' ? 12 : 18;
  const row = pos[0] === 'T' ? 6 : pos[0] === 'M' ? 12 : 18;
  return { cx: col, cy: row };
}

function placementLabel(mode: PlacementMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'diagonal':
      return ui.placementDiagonal;
    case 'center':
      return ui.placementCenter;
    case 'anchor':
      return ui.placementAnchor;
    case 'tiled':
      return ui.placementTiled;
  }
}

function loadImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      } else {
        reject(new Error('Invalid image dimensions'));
      }
    };
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = url;
  });
}

export default function App({ lang, ui }: AppProps) {
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState('');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfSummary, setPdfSummary] = useState<PdfDocumentSummary | null>(null);
  const [previewPage, setPreviewPage] = useState(1);

  const [mode, setMode] = useState<WatermarkMode>('text');
  const [text, setText] = useState<string>(ui.presetConfidential);
  const [fontSize, setFontSize] = useState(48);
  const [bold, setBold] = useState(true);
  const [colorHex, setColorHex] = useState('#dc2626');
  const [opacityPercent, setOpacityPercent] = useState(25);

  const [logo, setLogo] = useState<LogoAsset | null>(null);
  const [imageScalePercent, setImageScalePercent] = useState(35);

  const [placement, setPlacement] = useState<PlacementMode>('diagonal');
  const [anchor, setAnchor] = useState<AnchorPosition>('BR');
  const [rotationDeg, setRotationDeg] = useState(-45);
  const [marginPt, setMarginPt] = useState(36);
  const [tileRows, setTileRows] = useState(2);
  const [tileCols, setTileCols] = useState(3);
  const [tileGapX, setTileGapX] = useState(24);
  const [tileGapY, setTileGapY] = useState(24);

  const [pageRangeMode, setPageRangeMode] = useState<PageRangeMode>('all');
  const [customPageRange, setCustomPageRange] = useState('1-2');

  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [draggingPdf, setDraggingPdf] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [lastOutputSize, setLastOutputSize] = useState<number | null>(null);

  const localeCode = getLocale(lang).code;
  const sizeUnits = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  // Clean up object URL when logo changes or unmounts.
  useEffect(() => {
    const urlToRevoke = logo?.previewUrl;
    return () => {
      if (urlToRevoke) {
        URL.revokeObjectURL(urlToRevoke);
      }
    };
  }, [logo]);

  const activePages: readonly PageDimensions[] = pdfSummary ? pdfSummary.pages : DEMO_PAGES;
  const totalPages = activePages.length;
  const safePreviewPage = clamp(previewPage, 1, Math.max(1, totalPages));
  const currentPageDims: PageDimensions = activePages[safePreviewPage - 1] ?? DEFAULT_PAGE_SIZE;

  const colorResult = useMemo(() => parseHexColor(colorHex), [colorHex]);
  const validColorHex = colorResult.ok ? colorResult.hex : '#dc2626';

  const textValidation = useMemo(() => validateWatermarkText(text), [text]);

  const rangeResult = useMemo(
    () => parsePageRange(pageRangeMode, customPageRange, totalPages),
    [pageRangeMode, customPageRange, totalPages],
  );

  const targetPageSet = useMemo(() => {
    if (!rangeResult.ok) return new Set<number>();
    return new Set<number>(rangeResult.pages);
  }, [rangeResult]);

  const isCurrentPageTargeted = targetPageSet.has(safePreviewPage);

  const layoutOptions: WatermarkLayoutOptions = useMemo(
    () => ({
      placement,
      anchor,
      rotationDeg,
      marginPt,
      tileRows,
      tileCols,
      tileGapX,
      tileGapY,
    }),
    [placement, anchor, rotationDeg, marginPt, tileRows, tileCols, tileGapX, tileGapY],
  );

  const expandedPreviewText = useMemo(() => {
    const source = text.trim() ? text : ui.presetConfidential;
    return sanitizeWinAnsi(expandWatermarkTokens(source, safePreviewPage, totalPages));
  }, [text, ui.presetConfidential, safePreviewPage, totalPages]);

  const previewBox = useMemo(() => {
    if (mode === 'text') {
      return estimateTextBox(expandedPreviewText, fontSize, bold);
    }
    if (logo) {
      return computeImageDrawSize(logo.width, logo.height, currentPageDims, imageScalePercent);
    }
    return computeImageDrawSize(240, 100, currentPageDims, imageScalePercent);
  }, [mode, expandedPreviewText, fontSize, bold, logo, currentPageDims, imageScalePercent]);

  const previewPlacements = useMemo(
    () =>
      computeWatermarkPlacements(
        currentPageDims,
        previewBox.width,
        previewBox.height,
        layoutOptions,
      ),
    [currentPageDims, previewBox.width, previewBox.height, layoutOptions],
  );

  const planSummary = useMemo(
    () =>
      summarizeWatermarkPlan(
        totalPages,
        rangeResult.ok ? rangeResult.pages : [],
        placement,
        tileRows,
        tileCols,
      ),
    [totalPages, rangeResult, placement, tileRows, tileCols],
  );

  const outputFilename = useMemo(
    () => sanitizeOutputFilename(fileName || SAMPLE_PDF_FILENAME),
    [fileName],
  );

  const rangeErrorText = useMemo(() => {
    if (rangeResult.ok) return '';
    switch (rangeResult.reason) {
      case 'empty':
        return ui.errorRangeEmpty;
      case 'syntax':
        return ui.errorRangeSyntax;
      case 'outOfRange':
        return formatTemplate(ui.errorRangeOutOfRange, { total: totalPages });
      case 'reversed':
        return ui.errorRangeReversed;
    }
  }, [rangeResult, totalPages, ui]);

  const presets: readonly { label: string; value: string }[] = useMemo(
    () => [
      { label: ui.presetConfidential, value: ui.presetConfidential },
      { label: ui.presetDraft, value: ui.presetDraft },
      { label: ui.presetSample, value: ui.presetSample },
      { label: ui.presetDoNotCopy, value: ui.presetDoNotCopy },
      { label: ui.presetPageCounter, value: ui.presetPageCounter },
    ],
    [
      ui.presetConfidential,
      ui.presetDraft,
      ui.presetSample,
      ui.presetDoNotCopy,
      ui.presetPageCounter,
    ],
  );

  const rangeOptions: readonly { mode: PageRangeMode; label: string }[] = useMemo(
    () => [
      { mode: 'all', label: ui.rangeAll },
      { mode: 'odd', label: ui.rangeOdd },
      { mode: 'even', label: ui.rangeEven },
      { mode: 'first', label: ui.rangeFirst },
      { mode: 'skipFirst', label: ui.rangeSkipFirst },
      { mode: 'custom', label: ui.rangeCustom },
    ],
    [ui.rangeAll, ui.rangeOdd, ui.rangeEven, ui.rangeFirst, ui.rangeSkipFirst, ui.rangeCustom],
  );

  const largeFile = Boolean(pdfSummary && isLargePdfFile(pdfSummary.fileSize));
  const busy = loadingPdf || loadingSample || processing;

  function clearFeedback() {
    setErrorMessage('');
    setSuccessMessage('');
    setLastOutputSize(null);
  }

  async function loadPdfBytes(name: string, bytes: Uint8Array) {
    const summary = await readPdfSummary(bytes);
    setFileName(name);
    setPdfBytes(bytes);
    setPdfSummary(summary);
    setPreviewPage(1);
    clearFeedback();
  }

  async function handlePdfFileLoad(file: File) {
    clearFeedback();
    if (!isLikelyPdfFile(file)) {
      setErrorMessage(ui.errorNotPdf);
      return;
    }

    setLoadingPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      await loadPdfBytes(file.name, new Uint8Array(buffer));
    } catch (err) {
      setFileName('');
      setPdfBytes(null);
      setPdfSummary(null);
      setErrorMessage(mapPdfError(err, ui));
    } finally {
      setLoadingPdf(false);
    }
  }

  async function handleLoadSample() {
    clearFeedback();
    setLoadingSample(true);
    try {
      const sampleBytes = await generateSamplePdf();
      await loadPdfBytes(SAMPLE_PDF_FILENAME, sampleBytes);
    } catch (err) {
      setErrorMessage(mapPdfError(err, ui));
    } finally {
      setLoadingSample(false);
    }
  }

  function handleClearPdf() {
    setFileName('');
    setPdfBytes(null);
    setPdfSummary(null);
    setPreviewPage(1);
    clearFeedback();
    if (pdfInputRef.current) {
      pdfInputRef.current.value = '';
    }
  }

  function handlePdfInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void handlePdfFileLoad(file);
    }
  }

  function handlePdfDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!draggingPdf) setDraggingPdf(true);
  }

  function handlePdfDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDraggingPdf(false);
  }

  function handlePdfDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDraggingPdf(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handlePdfFileLoad(file);
    }
  }

  async function handleLogoChange(event: ChangeEvent<HTMLInputElement>) {
    clearFeedback();
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_LOGO_BYTES) {
      setErrorMessage(ui.errorLogoTooLarge);
      event.target.value = '';
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const format = detectImageFormat(bytes);
      if (!format) {
        setErrorMessage(ui.errorUnsupportedImage);
        event.target.value = '';
        return;
      }

      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const previewUrl = URL.createObjectURL(new Blob([bytes.slice()], { type: mime }));
      try {
        const dims = await loadImageDimensions(previewUrl);
        setLogo({
          name: file.name,
          bytes,
          format,
          width: dims.width,
          height: dims.height,
          previewUrl,
        });
      } catch {
        URL.revokeObjectURL(previewUrl);
        setErrorMessage(ui.errorUnsupportedImage);
        event.target.value = '';
      }
    } catch {
      setErrorMessage(ui.errorUnsupportedImage);
    }
  }

  function handleRemoveLogo() {
    setLogo(null);
    clearFeedback();
    if (logoInputRef.current) {
      logoInputRef.current.value = '';
    }
  }

  function handlePlacementChange(next: PlacementMode) {
    setPlacement(next);
    if (next === 'diagonal') {
      setRotationDeg((prev) =>
        clamp(prev === 0 ? -45 : prev, MIN_DIAGONAL_ROTATION, MAX_DIAGONAL_ROTATION),
      );
    } else if (next === 'center' || next === 'anchor') {
      setRotationDeg(0);
    } else if (next === 'tiled') {
      setRotationDeg(-30);
    }
    clearFeedback();
  }

  function handleInsertToken(token: '{page}' | '{total}') {
    setText((prev) => {
      const next = prev ? `${prev}${prev.endsWith(' ') ? '' : ' '}${token}` : token;
      return next.slice(0, MAX_WATERMARK_TEXT_LENGTH);
    });
    clearFeedback();
    textInputRef.current?.focus();
  }

  async function handleExportPdf() {
    clearFeedback();

    if (!pdfBytes || !pdfSummary) {
      setErrorMessage(ui.errorNoPdfLoaded);
      return;
    }

    if (mode === 'text') {
      if (!textValidation.ok) {
        setErrorMessage(
          textValidation.reason === 'empty'
            ? ui.errorTextEmpty
            : formatTemplate(ui.errorTextTooLong, { max: MAX_WATERMARK_TEXT_LENGTH }),
        );
        return;
      }
      if (!colorResult.ok) {
        setErrorMessage(ui.errorColorInvalid);
        return;
      }
    } else if (!logo) {
      setErrorMessage(ui.errorNoLogoLoaded);
      return;
    }

    if (!rangeResult.ok) {
      setErrorMessage(rangeErrorText);
      return;
    }
    if (rangeResult.pages.length === 0) {
      setErrorMessage(ui.errorNoPagesSelected);
      return;
    }

    setProcessing(true);
    try {
      const outBytes = await applyWatermarkToPdf(pdfBytes, {
        mode,
        text: textValidation.ok ? textValidation.value : text,
        fontSize,
        bold,
        colorHex: validColorHex,
        opacityPercent,
        imageBytes: logo ? logo.bytes : null,
        imageScalePercent,
        layout: layoutOptions,
        pageRangeMode,
        customPageRange,
      });

      setLastOutputSize(outBytes.byteLength);
      triggerPdfDownload(outBytes, outputFilename);
      setSuccessMessage(
        formatTemplate(ui.successMessage, {
          filename: outputFilename,
          targeted: planSummary.targetedPages,
          stamps: planSummary.totalStamps,
          size: formatFileSize(outBytes.byteLength, localeCode, sizeUnits),
        }),
      );
    } catch (err) {
      setErrorMessage(mapPdfError(err, ui));
    } finally {
      setProcessing(false);
    }
  }

  const rotationMin = placement === 'diagonal' ? MIN_DIAGONAL_ROTATION : MIN_ROTATION;
  const rotationMax = placement === 'diagonal' ? MAX_DIAGONAL_ROTATION : MAX_ROTATION;
  const idPrefix = 'pdf-wm';

  const mockMargin = Math.round(currentPageDims.width * 0.09);
  const mockContentW = Math.max(40, currentPageDims.width - mockMargin * 2);
  const mockLineRows = [0.22, 0.27, 0.32, 0.37, 0.48, 0.53, 0.58, 0.63, 0.74, 0.79];

  return (
    <div className="split">
      {/* LEFT COLUMN — CONTROLS */}
      <div className="stack">
        {/* Source PDF Upload */}
        <div
          className="panel stack"
          onDragOver={handlePdfDragOver}
          onDragLeave={handlePdfDragLeave}
          onDrop={handlePdfDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: draggingPdf ? 'var(--accent, currentColor)' : undefined,
          }}
        >
          <label htmlFor={`${idPrefix}-file`} style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={pdfInputRef}
            id={`${idPrefix}-file`}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handlePdfInputChange}
            disabled={busy}
            style={{ maxWidth: '100%' }}
          />

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => pdfInputRef.current?.click()}
            >
              <IconUpload size={18} aria-hidden />
              {loadingPdf ? ui.readingPdf : ui.chooseFile}
            </button>

            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void handleLoadSample()}
            >
              <IconSparkles size={18} aria-hidden />
              {loadingSample ? ui.loadingSample : ui.loadSample}
            </button>

            {pdfBytes && (
              <button type="button" className="btn" disabled={busy} onClick={handleClearPdf}>
                <IconTrash size={18} aria-hidden />
                {ui.removeFile}
              </button>
            )}
          </div>

          {fileName && pdfSummary && (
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
              <span className="meta">
                {formatFileSize(pdfSummary.fileSize, localeCode, sizeUnits)} ·{' '}
                {formatTemplate(ui.fileSummaryPages, { count: pdfSummary.pageCount })}
              </span>
            </div>
          )}

          {largeFile && (
            <p className="meta" role="status" style={{ margin: 0 }}>
              {ui.largeFileWarning}
            </p>
          )}
        </div>

        {/* Watermark Type & Styling */}
        <div className="panel stack">
          <strong>{ui.modeSectionTitle}</strong>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <button
              type="button"
              className={mode === 'text' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'text'}
              disabled={busy}
              onClick={() => {
                setMode('text');
                clearFeedback();
              }}
            >
              <IconTypography size={18} aria-hidden />
              {ui.modeText}
            </button>

            <button
              type="button"
              className={mode === 'image' ? 'btn primary' : 'btn'}
              aria-pressed={mode === 'image'}
              disabled={busy}
              onClick={() => {
                setMode('image');
                clearFeedback();
              }}
            >
              <IconPhoto size={18} aria-hidden />
              {ui.modeImage}
            </button>
          </div>

          {mode === 'text' ? (
            <div className="stack" style={{ gap: '0.65rem' }}>
              <label htmlFor={`${idPrefix}-text`}>
                {ui.textLabel}
                <input
                  ref={textInputRef}
                  id={`${idPrefix}-text`}
                  type="text"
                  value={text}
                  maxLength={MAX_WATERMARK_TEXT_LENGTH + 10}
                  placeholder={ui.textPlaceholder}
                  disabled={busy}
                  onChange={(e) => {
                    setText(e.target.value);
                    clearFeedback();
                  }}
                />
              </label>

              {!textValidation.ok && (
                <p role="alert" style={{ margin: 0, color: '#b91c1c', fontSize: '0.9rem' }}>
                  {textValidation.reason === 'empty'
                    ? ui.errorTextEmpty
                    : formatTemplate(ui.errorTextTooLong, { max: MAX_WATERMARK_TEXT_LENGTH })}
                </p>
              )}

              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.tokenHint}
                </span>
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => handleInsertToken('{page}')}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.85rem' }}
                >
                  {ui.tokenPage}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => handleInsertToken('{total}')}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.85rem' }}
                >
                  {ui.tokenTotal}
                </button>
              </div>

              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.presetsLabel}
                </span>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                  {presets.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      className={text === preset.value ? 'btn primary' : 'btn'}
                      aria-pressed={text === preset.value}
                      disabled={busy}
                      onClick={() => {
                        setText(preset.value);
                        clearFeedback();
                      }}
                      style={{ padding: '0.25rem 0.6rem', fontSize: '0.82rem' }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <Range
                label={ui.fontSizeLabel}
                value={fontSize}
                min={MIN_FONT_SIZE}
                max={MAX_FONT_SIZE}
                step={1}
                unit={` ${ui.unitPt}`}
                onChange={(val) => {
                  setFontSize(val);
                  clearFeedback();
                }}
              />

              <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={bold}
                  disabled={busy}
                  onChange={(e) => {
                    setBold(e.target.checked);
                    clearFeedback();
                  }}
                />
                <span>{ui.boldLabel}</span>
              </label>

              <div className="pair" style={{ alignItems: 'end' }}>
                <label htmlFor={`${idPrefix}-color-hex`}>
                  {ui.colorHexLabel}
                  <input
                    id={`${idPrefix}-color-hex`}
                    type="text"
                    value={colorHex}
                    dir="ltr"
                    disabled={busy}
                    onChange={(e) => {
                      setColorHex(e.target.value);
                      clearFeedback();
                    }}
                  />
                </label>

                <label htmlFor={`${idPrefix}-color-picker`}>
                  {ui.colorLabel}
                  <input
                    id={`${idPrefix}-color-picker`}
                    type="color"
                    aria-label={ui.colorPickerAria}
                    value={validColorHex}
                    disabled={busy}
                    onChange={(e) => {
                      setColorHex(e.target.value);
                      clearFeedback();
                    }}
                    style={{ height: '2.5rem', padding: '0.15rem', width: '100%' }}
                  />
                </label>
              </div>

              {!colorResult.ok && (
                <p role="alert" style={{ margin: 0, color: '#b91c1c', fontSize: '0.9rem' }}>
                  {ui.errorColorInvalid}
                </p>
              )}

              <p className="meta" style={{ margin: 0 }}>
                {ui.winAnsiNote}
              </p>
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.65rem' }}>
              <label htmlFor={`${idPrefix}-logo`} style={{ fontWeight: 600 }}>
                {ui.logoUploadLabel}
              </label>
              <p className="meta" style={{ margin: 0 }}>
                {ui.logoHint}
              </p>
              <input
                ref={logoInputRef}
                id={`${idPrefix}-logo`}
                type="file"
                accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                onChange={handleLogoChange}
                disabled={busy}
                style={{ maxWidth: '100%' }}
              />

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => logoInputRef.current?.click()}
                >
                  <IconPhoto size={18} aria-hidden />
                  {ui.chooseLogo}
                </button>
                {logo && (
                  <button type="button" className="btn" disabled={busy} onClick={handleRemoveLogo}>
                    <IconTrash size={18} aria-hidden />
                    {ui.removeLogo}
                  </button>
                )}
              </div>

              {logo ? (
                <div className="row" style={{ gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <img
                    src={logo.previewUrl}
                    alt={logo.name}
                    style={{
                      width: '56px',
                      height: '56px',
                      objectFit: 'contain',
                      border: '1px solid var(--border, #cbd5e1)',
                      borderRadius: '6px',
                      backgroundImage:
                        'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                      backgroundSize: '12px 12px',
                      backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                    }}
                  />
                  <span className="meta" style={{ margin: 0, wordBreak: 'break-word' }}>
                    {formatTemplate(ui.logoReadyLabel, {
                      name: logo.name,
                      width: logo.width,
                      height: logo.height,
                      format: logo.format.toUpperCase(),
                    })}
                  </span>
                </div>
              ) : (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.logoMissingHint}
                </p>
              )}

              <Range
                label={ui.logoScaleLabel}
                value={imageScalePercent}
                min={MIN_IMAGE_SCALE_PERCENT}
                max={MAX_IMAGE_SCALE_PERCENT}
                step={1}
                unit={ui.unitPercent}
                onChange={(val) => {
                  setImageScalePercent(val);
                  clearFeedback();
                }}
              />
            </div>
          )}

          <Range
            label={ui.opacityLabel}
            value={opacityPercent}
            min={MIN_OPACITY_PERCENT}
            max={MAX_OPACITY_PERCENT}
            step={1}
            unit={ui.unitPercent}
            onChange={(val) => {
              setOpacityPercent(val);
              clearFeedback();
            }}
          />
        </div>

        {/* Placement & Layout Engine */}
        <div className="panel stack">
          <strong>{ui.placementSectionTitle}</strong>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {(['diagonal', 'center', 'anchor', 'tiled'] as const).map((item) => (
              <button
                key={item}
                type="button"
                className={placement === item ? 'btn primary' : 'btn'}
                aria-pressed={placement === item}
                disabled={busy}
                onClick={() => handlePlacementChange(item)}
              >
                {placementLabel(item, ui)}
              </button>
            ))}
          </div>

          <Range
            label={ui.rotationLabel}
            value={clamp(rotationDeg, rotationMin, rotationMax)}
            min={rotationMin}
            max={rotationMax}
            step={1}
            unit={ui.unitDeg}
            onChange={(val) => {
              setRotationDeg(val);
              clearFeedback();
            }}
          />

          {placement === 'anchor' && (
            <div className="stack" style={{ gap: '0.5rem' }}>
              <span className="meta" style={{ margin: 0 }}>
                {ui.anchorGridLabel}
              </span>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: '0.4rem',
                  maxWidth: '210px',
                }}
              >
                {ANCHOR_POSITIONS.map((pos) => {
                  const dot = anchorDotCoords(pos);
                  const isActive = anchor === pos;
                  return (
                    <button
                      key={pos}
                      type="button"
                      className={isActive ? 'btn primary' : 'btn'}
                      aria-pressed={isActive}
                      aria-label={anchorLabel(pos, ui)}
                      title={anchorLabel(pos, ui)}
                      disabled={busy}
                      onClick={() => {
                        setAnchor(pos);
                        clearFeedback();
                      }}
                      style={{
                        display: 'inline-flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        padding: '0.45rem',
                      }}
                    >
                      <svg
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <rect
                          x="2"
                          y="2"
                          width="20"
                          height="20"
                          rx="3"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          opacity="0.45"
                        />
                        <circle cx={dot.cx} cy={dot.cy} r="3" fill="currentColor" />
                      </svg>
                    </button>
                  );
                })}
              </div>
              <span className="meta" style={{ margin: 0 }}>
                {anchorLabel(anchor, ui)}
              </span>
            </div>
          )}

          {placement === 'tiled' && (
            <div className="stack" style={{ gap: '0.55rem' }}>
              <div className="pair">
                <Range
                  label={ui.tileRowsLabel}
                  value={tileRows}
                  min={MIN_TILE_COUNT}
                  max={MAX_TILE_COUNT}
                  step={1}
                  onChange={(val) => {
                    setTileRows(val);
                    clearFeedback();
                  }}
                />
                <Range
                  label={ui.tileColsLabel}
                  value={tileCols}
                  min={MIN_TILE_COUNT}
                  max={MAX_TILE_COUNT}
                  step={1}
                  onChange={(val) => {
                    setTileCols(val);
                    clearFeedback();
                  }}
                />
              </div>
              <div className="pair">
                <Range
                  label={ui.tileGapXLabel}
                  value={tileGapX}
                  min={MIN_TILE_GAP_PT}
                  max={MAX_TILE_GAP_PT}
                  step={2}
                  unit={` ${ui.unitPt}`}
                  onChange={(val) => {
                    setTileGapX(val);
                    clearFeedback();
                  }}
                />
                <Range
                  label={ui.tileGapYLabel}
                  value={tileGapY}
                  min={MIN_TILE_GAP_PT}
                  max={MAX_TILE_GAP_PT}
                  step={2}
                  unit={` ${ui.unitPt}`}
                  onChange={(val) => {
                    setTileGapY(val);
                    clearFeedback();
                  }}
                />
              </div>
            </div>
          )}

          {(placement === 'anchor' || placement === 'tiled') && (
            <Range
              label={ui.marginLabel}
              value={marginPt}
              min={MIN_MARGIN_PT}
              max={MAX_MARGIN_PT}
              step={2}
              unit={` ${ui.unitPt}`}
              onChange={(val) => {
                setMarginPt(val);
                clearFeedback();
              }}
            />
          )}
        </div>

        {/* Page Range Targeting */}
        <div className="panel stack">
          <strong>{ui.rangeSectionTitle}</strong>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
            {rangeOptions.map((opt) => (
              <button
                key={opt.mode}
                type="button"
                className={pageRangeMode === opt.mode ? 'btn primary' : 'btn'}
                aria-pressed={pageRangeMode === opt.mode}
                disabled={busy}
                onClick={() => {
                  setPageRangeMode(opt.mode);
                  clearFeedback();
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {pageRangeMode === 'custom' && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor={`${idPrefix}-range`}>
                {ui.customRangeLabel}
                <input
                  id={`${idPrefix}-range`}
                  type="text"
                  dir="ltr"
                  value={customPageRange}
                  placeholder={ui.customRangePlaceholder}
                  disabled={busy}
                  onChange={(e) => {
                    setCustomPageRange(e.target.value);
                    clearFeedback();
                  }}
                />
              </label>
              <span className="meta" style={{ margin: 0 }}>
                {ui.customRangeHint}
              </span>
            </div>
          )}

          {!rangeResult.ok && (
            <p role="alert" style={{ margin: 0, color: '#b91c1c', fontSize: '0.9rem' }}>
              {rangeErrorText}
            </p>
          )}
        </div>

        {/* Export Action */}
        <div className="panel stack">
          <div className="stack" style={{ gap: '0.25rem' }}>
            <span className="meta">{ui.outputFilenameLabel}</span>
            <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
              {outputFilename}
            </code>
          </div>

          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() => void handleExportPdf()}
          >
            <IconDownload size={18} aria-hidden />
            {processing ? ui.processingPdf : ui.applyDownloadButton}
          </button>

          {errorMessage && (
            <p role="alert" style={{ margin: 0, color: '#b91c1c' }}>
              {errorMessage}
            </p>
          )}

          {successMessage && (
            <p role="status" style={{ margin: 0, color: '#15803d', fontWeight: 500 }}>
              {successMessage}
            </p>
          )}

          <p className="meta" style={{ margin: 0 }}>
            {ui.privacyNote}
          </p>
        </div>
      </div>

      {/* RIGHT COLUMN — LIVE SCALED SVG PREVIEW + SUMMARY */}
      <div className="stack">
        <div className="panel stack" aria-live="polite">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0 }}>{ui.previewTitle}</h2>
            <span
              className="meta"
              style={{
                margin: 0,
                fontWeight: 600,
                color: isCurrentPageTargeted ? '#15803d' : '#64748b',
              }}
            >
              {isCurrentPageTargeted ? ui.previewPageTargeted : ui.previewPageSkipped}
            </span>
          </div>

          {!pdfSummary && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.previewDemoNote}
            </p>
          )}

          {/* Page Navigation */}
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div className="actions" style={{ gap: '0.4rem' }}>
              <button
                type="button"
                className="btn"
                aria-label={ui.previewPrevPage}
                disabled={safePreviewPage <= 1}
                onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
              >
                <IconChevronLeft size={18} aria-hidden />
              </button>
              <span style={{ fontWeight: 600, alignSelf: 'center' }}>
                {formatTemplate(ui.previewPageLabel, {
                  current: safePreviewPage,
                  total: totalPages,
                })}
              </span>
              <button
                type="button"
                className="btn"
                aria-label={ui.previewNextPage}
                disabled={safePreviewPage >= totalPages}
                onClick={() => setPreviewPage((p) => Math.min(totalPages, p + 1))}
              >
                <IconChevronRight size={18} aria-hidden />
              </button>
            </div>
            <span className="meta" dir="ltr" style={{ margin: 0 }}>
              {formatTemplate(ui.previewDimensions, {
                width: Math.round(currentPageDims.width),
                height: Math.round(currentPageDims.height),
              })}
            </span>
          </div>

          {/* Scaled SVG Page Canvas */}
          <div
            dir="ltr"
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'center',
              padding: '0.75rem',
              borderRadius: '8px',
              background: 'rgba(148, 163, 184, 0.14)',
              overflow: 'hidden',
            }}
          >
            <svg
              role="img"
              aria-label={ui.previewAriaLabel}
              viewBox={`0 0 ${currentPageDims.width} ${currentPageDims.height}`}
              style={{
                width: '100%',
                maxWidth: '420px',
                height: 'auto',
                display: 'block',
                borderRadius: '4px',
                boxShadow: '0 6px 20px rgba(15, 23, 42, 0.14)',
                background: '#ffffff',
              }}
            >
              {/* Paper background */}
              <rect
                x="0"
                y="0"
                width={currentPageDims.width}
                height={currentPageDims.height}
                fill="#ffffff"
                stroke="#cbd5e1"
                strokeWidth="2"
              />

              {/* Subtle simulated page header & text lines */}
              <rect
                x="0"
                y="0"
                width={currentPageDims.width}
                height={currentPageDims.height * 0.105}
                fill="#1e293b"
                opacity="0.88"
              />
              <rect
                x={mockMargin}
                y={currentPageDims.height * 0.038}
                width={mockContentW * 0.56}
                height="16"
                rx="3"
                fill="#ffffff"
                opacity="0.8"
              />
              <rect
                x={mockMargin}
                y={currentPageDims.height * 0.068}
                width={mockContentW * 0.34}
                height="9"
                rx="2"
                fill="#cbd5e1"
                opacity="0.85"
              />

              {mockLineRows.map((ratio, idx) => (
                <rect
                  key={ratio}
                  x={mockMargin}
                  y={currentPageDims.height * ratio}
                  width={mockContentW * (idx % 4 === 3 ? 0.62 : idx % 2 === 0 ? 0.96 : 0.88)}
                  height="9"
                  rx="2"
                  fill="#e2e8f0"
                />
              ))}

              <line
                x1={mockMargin}
                y1={currentPageDims.height * 0.92}
                x2={currentPageDims.width - mockMargin}
                y2={currentPageDims.height * 0.92}
                stroke="#e2e8f0"
                strokeWidth="1.5"
              />

              {/* Margin guide for anchor & tiled modes */}
              {(placement === 'anchor' || placement === 'tiled') && (
                <rect
                  x={marginPt}
                  y={marginPt}
                  width={Math.max(0, currentPageDims.width - marginPt * 2)}
                  height={Math.max(0, currentPageDims.height - marginPt * 2)}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1.25"
                  strokeDasharray="6 5"
                  opacity="0.7"
                />
              )}

              {/* Watermark overlay instances on targeted pages */}
              {isCurrentPageTargeted &&
                previewPlacements.map((p, index) => {
                  const svgY = currentPageDims.height - p.centerY;
                  const transform = `rotate(${-p.rotationDeg} ${p.centerX} ${svgY})`;
                  const opacity = opacityPercent / 100;

                  if (mode === 'text') {
                    return (
                      <text
                        key={`${p.centerX}-${p.centerY}-${index}`}
                        x={p.centerX}
                        y={svgY}
                        fill={validColorHex}
                        fillOpacity={opacity}
                        fontSize={fontSize}
                        fontWeight={bold ? 700 : 400}
                        fontFamily="Helvetica, Arial, sans-serif"
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={transform}
                      >
                        {expandedPreviewText}
                      </text>
                    );
                  }

                  if (logo) {
                    return (
                      <image
                        key={`${p.centerX}-${p.centerY}-${index}`}
                        href={logo.previewUrl}
                        x={p.centerX - previewBox.width / 2}
                        y={svgY - previewBox.height / 2}
                        width={previewBox.width}
                        height={previewBox.height}
                        opacity={opacity}
                        preserveAspectRatio="xMidYMid meet"
                        transform={transform}
                      />
                    );
                  }

                  // Placeholder logo box before image upload
                  return (
                    <g key={`${p.centerX}-${p.centerY}-${index}`} transform={transform} opacity={opacity}>
                      <rect
                        x={p.centerX - previewBox.width / 2}
                        y={svgY - previewBox.height / 2}
                        width={previewBox.width}
                        height={previewBox.height}
                        rx="6"
                        fill="#e2e8f0"
                        stroke="#64748b"
                        strokeWidth="2"
                        strokeDasharray="6 4"
                      />
                      <circle cx={p.centerX} cy={svgY} r={Math.max(6, Math.min(previewBox.width, previewBox.height) * 0.22)} fill="#64748b" opacity="0.55" />
                    </g>
                  );
                })}

              {/* Subtle dim wash for skipped pages */}
              {!isCurrentPageTargeted && (
                <rect
                  x="0"
                  y="0"
                  width={currentPageDims.width}
                  height={currentPageDims.height}
                  fill="#94a3b8"
                  opacity="0.16"
                />
              )}
            </svg>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="panel stack">
          <h3 style={{ margin: 0 }}>{ui.summaryTitle}</h3>

          <div className="pair">
            <div className="stat">
              <span>{ui.statTargetedPages}</span>
              <strong dir="ltr">
                {formatTemplate(ui.statTargetedValue, {
                  targeted: planSummary.targetedPages,
                  total: totalPages,
                })}
              </strong>
              <span className="meta" style={{ margin: 0 }}>
                {formatTemplate(ui.statSkippedSub, { skipped: planSummary.skippedPages })}
              </span>
            </div>

            <div className="stat">
              <span>{ui.statTotalStamps}</span>
              <strong dir="ltr">{planSummary.totalStamps}</strong>
              <span className="meta" style={{ margin: 0 }}>
                {formatTemplate(ui.statPerPageSub, { perPage: planSummary.stampsPerPage })}
              </span>
            </div>
          </div>

          <div className="pair">
            <div className="stat">
              <span>{ui.statLayoutLabel}</span>
              <strong>{placementLabel(placement, ui)}</strong>
              <span className="meta" style={{ margin: 0 }} dir="ltr">
                {clamp(rotationDeg, rotationMin, rotationMax)}
                {ui.unitDeg} · {formatTemplate(ui.statOpacitySub, { opacity: opacityPercent })}
              </span>
            </div>

            <div className="stat">
              <span>{ui.statPdfSize}</span>
              <strong dir="ltr">
                {lastOutputSize !== null
                  ? formatFileSize(lastOutputSize, localeCode, sizeUnits)
                  : ui.statSizePending}
              </strong>
              {mode === 'text' && (
                <span className="meta" style={{ margin: 0 }} dir="ltr">
                  {ui.statColorSub}: {validColorHex}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
