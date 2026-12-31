import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconDownload,
  IconFilePlus,
  IconFileTypePdf,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import { getLocale, type AppProps, type LocaleId } from '../../lib/model';
import {
  ALIGNMENT_MODES,
  buildResizedPdfFilename,
  DEFAULT_OPTIONS,
  FIT_MODES,
  formatDimensionsPt,
  fromPoints,
  isLargePdfFile,
  MAX_CUSTOM_PT,
  MIN_CUSTOM_PT,
  ORIENTATION_MODES,
  PAPER_PRESET_IDS,
  planPdfResize,
  SAMPLE_MULTI_SIZE_PAGES,
  toPoints,
  UNIT_IDS,
  type AlignmentMode,
  type FitMode,
  type OrientationMode,
  type PageResizePlan,
  type PageSize,
  type PaperPresetId,
  type ResizeError,
  type ResizeOptions,
  type SizeUnit,
} from './resize';
import {
  createSampleMultiSizePdf,
  getPdfPageInfo,
  PdfResizeError,
  resizePdfDocument,
  type PdfPageInfo,
} from './pdf';

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

function formatFileSize(
  bytes: number,
  lang: LocaleId,
  units: { b: string; kb: string; mb: string },
): string {
  if (bytes < 1024) {
    return `${formatNumber(lang, bytes, { maximumFractionDigits: 0 })} ${units.b}`;
  }
  if (bytes < 1024 * 1024) {
    return `${formatNumber(lang, bytes / 1024, { maximumFractionDigits: 1 })} ${units.kb}`;
  }
  return `${formatNumber(lang, bytes / (1024 * 1024), { maximumFractionDigits: 1 })} ${units.mb}`;
}

function formatDimValue(value: number, lang: LocaleId, unit: SizeUnit): string {
  const maxFrac = unit === 'in' ? 2 : 1;
  return formatNumber(lang, value, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFrac,
  });
}

function formatPct(ratio: number, lang: LocaleId): string {
  return formatNumber(lang, ratio, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function isLikelyPdfFile(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return type === 'application/pdf' || name.endsWith('.pdf');
}

function unitLabel(unit: SizeUnit, ui: Record<string, string>): string {
  switch (unit) {
    case 'mm':
      return ui.unitMm;
    case 'in':
      return ui.unitIn;
    case 'pt':
      return ui.unitPt;
  }
}

function presetLabel(preset: PaperPresetId, ui: Record<string, string>): string {
  switch (preset) {
    case 'a4':
      return ui.presetA4;
    case 'letter':
      return ui.presetLetter;
    case 'legal':
      return ui.presetLegal;
    case 'a3':
      return ui.presetA3;
    case 'a5':
      return ui.presetA5;
    case 'tabloid':
      return ui.presetTabloid;
    case 'b5':
      return ui.presetB5;
    case 'custom':
      return ui.presetCustom;
  }
}

function orientationModeLabel(mode: OrientationMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'auto':
      return ui.orientationAuto;
    case 'portrait':
      return ui.orientationPortrait;
    case 'landscape':
      return ui.orientationLandscape;
  }
}

function fitModeLabel(mode: FitMode, ui: Record<string, string>): string {
  switch (mode) {
    case 'contain':
      return ui.fitContain;
    case 'cover':
      return ui.fitCover;
    case 'stretch':
      return ui.fitStretch;
    case 'center':
      return ui.fitCenter;
  }
}

function alignmentLabel(alignment: AlignmentMode, ui: Record<string, string>): string {
  switch (alignment) {
    case 'center':
      return ui.alignmentCenter;
    case 'top-left':
      return ui.alignmentTopLeft;
  }
}

function pageOrientationLabel(
  orientation: 'portrait' | 'landscape' | 'square',
  ui: Record<string, string>,
): string {
  switch (orientation) {
    case 'portrait':
      return ui.orientPortrait;
    case 'landscape':
      return ui.orientLandscape;
    case 'square':
      return ui.orientSquare;
  }
}

function fitStatusLabel(page: PageResizePlan, ui: Record<string, string>): string {
  if (page.aspectDistorted) return ui.statusStretched;
  if (page.clipped && page.padded) return ui.statusPaddedClipped;
  if (page.clipped) return ui.statusClipped;
  if (page.padded) return ui.statusPadded;
  return ui.statusExact;
}

function mapResizeError(
  error: ResizeError,
  marginUnit: SizeUnit,
  ui: Record<string, string>,
  lang: LocaleId,
): string {
  switch (error.code) {
    case 'invalidPreset':
      return ui.errorInvalidPreset;
    case 'invalidUnit':
      return ui.errorInvalidUnit;
    case 'invalidOrientation':
      return ui.errorInvalidOrientation;
    case 'invalidFitMode':
      return ui.errorInvalidFitMode;
    case 'invalidAlignment':
      return ui.errorInvalidAlignment;
    case 'invalidCustomSize':
      return formatTemplate(ui.errorInvalidCustomSize, {
        min: error.min ?? MIN_CUSTOM_PT,
        max: error.max ?? MAX_CUSTOM_PT,
      });
    case 'invalidMargin':
      return ui.errorInvalidMargin;
    case 'marginTooLarge':
      return formatTemplate(ui.errorMarginTooLarge, {
        max: formatNumber(lang, error.max ?? 0, { maximumFractionDigits: 1 }),
        unit: unitLabel(marginUnit, ui),
      });
    case 'invalidPageCount':
      return ui.errorInvalidPageCount;
    case 'invalidPageDimensions':
      return ui.errorInvalidPageDimensions;
    default:
      return ui.errorPdfFailed;
  }
}

function mapPdfError(
  err: unknown,
  marginUnit: SizeUnit,
  ui: Record<string, string>,
  lang: LocaleId,
): string {
  if (err instanceof PdfResizeError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
    if (err.code === 'invalidOptions' && err.resizeError) {
      return mapResizeError(err.resizeError, marginUnit, ui, lang);
    }
  }
  return ui.errorPdfFailed;
}

function PageFitPreviewSvg({
  plan,
  whiteBackground,
  ariaLabel,
}: {
  plan: PageResizePlan;
  whiteBackground: boolean;
  ariaLabel: string;
}) {
  // Logical SVG canvas (before | arrow | after) rendered strictly LTR for geometry consistency.
  const boxSize = 112;
  const maxDim = Math.max(
    plan.sourceWidthPt,
    plan.sourceHeightPt,
    plan.targetWidthPt,
    plan.targetHeightPt,
    plan.drawWidthPt,
    plan.drawHeightPt,
    1,
  );
  const scale = (boxSize - 16) / maxDim;

  const leftCenterX = 76;
  const rightCenterX = 244;
  const centerY = 72;

  const srcW = Math.max(2, plan.sourceWidthPt * scale);
  const srcH = Math.max(2, plan.sourceHeightPt * scale);
  const srcX = leftCenterX - srcW / 2;
  const srcY = centerY - srcH / 2;

  const tgtW = Math.max(2, plan.targetWidthPt * scale);
  const tgtH = Math.max(2, plan.targetHeightPt * scale);
  const tgtX = rightCenterX - tgtW / 2;
  const tgtY = centerY - tgtH / 2;

  // Convert PDF bottom-left origin coordinates to SVG top-left origin inside the target sheet.
  const areaX = tgtX + plan.areaX * scale;
  const areaY = tgtY + (plan.targetHeightPt - plan.areaY - plan.areaHeightPt) * scale;
  const areaW = Math.max(0, plan.areaWidthPt * scale);
  const areaH = Math.max(0, plan.areaHeightPt * scale);

  const drawX = tgtX + plan.x * scale;
  const drawY = tgtY + (plan.targetHeightPt - plan.y - plan.drawHeightPt) * scale;
  const drawW = Math.max(1, plan.drawWidthPt * scale);
  const drawH = Math.max(1, plan.drawHeightPt * scale);

  const hasMargin = plan.areaX > 0.01 || plan.areaY > 0.01;
  const clipId = `pdf-resizer-clip-${plan.pageNumber}`;
  const patId = `pdf-resizer-checker-${plan.pageNumber}`;

  return (
    <svg
      viewBox="0 0 320 144"
      role="img"
      aria-label={ariaLabel}
      style={{
        display: 'block',
        width: '100%',
        maxWidth: '460px',
        height: 'auto',
        marginInline: 'auto',
        direction: 'ltr',
        overflow: 'visible',
      }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={hasMargin ? areaX : tgtX}
            y={hasMargin ? areaY : tgtY}
            width={hasMargin ? areaW : tgtW}
            height={hasMargin ? areaH : tgtH}
          />
        </clipPath>
        <pattern id={patId} width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#f8fafc" />
          <rect width="4" height="4" fill="#e2e8f0" />
          <rect x="4" y="4" width="4" height="4" fill="#e2e8f0" />
        </pattern>
      </defs>

      {/* Left: Original source page */}
      <rect
        x={srcX}
        y={srcY}
        width={srcW}
        height={srcH}
        rx={2}
        fill="rgba(59, 130, 246, 0.14)"
        stroke="#2563eb"
        strokeWidth={1.5}
      />
      <line
        x1={srcX + 4}
        y1={srcY + 4}
        x2={srcX + srcW - 4}
        y2={srcY + srcH - 4}
        stroke="#2563eb"
        strokeOpacity={0.3}
        strokeWidth={1}
      />
      <line
        x1={srcX + srcW - 4}
        y1={srcY + 4}
        x2={srcX + 4}
        y2={srcY + srcH - 4}
        stroke="#2563eb"
        strokeOpacity={0.3}
        strokeWidth={1}
      />

      {/* Direction arrow */}
      <line x1={146} y1={centerY} x2={172} y2={centerY} stroke="#64748b" strokeWidth={2} />
      <polyline
        points={`166,${centerY - 5} 173,${centerY} 166,${centerY + 5}`}
        fill="none"
        stroke="#64748b"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Right: Target sheet background */}
      <rect
        x={tgtX}
        y={tgtY}
        width={tgtW}
        height={tgtH}
        rx={2}
        fill={whiteBackground ? '#ffffff' : `url(#${patId})`}
        stroke="#475569"
        strokeWidth={1.5}
      />

      {/* Cropped overflow ghost (outside printable box / target page) */}
      {plan.clipped && (
        <rect
          x={drawX}
          y={drawY}
          width={drawW}
          height={drawH}
          fill="rgba(220, 38, 38, 0.12)"
          stroke="#dc2626"
          strokeWidth={1.1}
          strokeDasharray="3 2"
        />
      )}

      {/* Clipped visible embedded content */}
      <g clipPath={`url(#${clipId})`}>
        <rect
          x={drawX}
          y={drawY}
          width={drawW}
          height={drawH}
          fill="rgba(59, 130, 246, 0.22)"
          stroke="#2563eb"
          strokeWidth={1.25}
        />
        <line
          x1={drawX}
          y1={drawY}
          x2={drawX + drawW}
          y2={drawY + drawH}
          stroke="#2563eb"
          strokeOpacity={0.32}
          strokeWidth={1}
        />
        <line
          x1={drawX + drawW}
          y1={drawY}
          x2={drawX}
          y2={drawY + drawH}
          stroke="#2563eb"
          strokeOpacity={0.32}
          strokeWidth={1}
        />
      </g>

      {/* Printable area margin guide */}
      {hasMargin && (
        <rect
          x={areaX}
          y={areaY}
          width={areaW}
          height={areaH}
          fill="none"
          stroke="#0f766e"
          strokeWidth={1}
          strokeDasharray="3 2"
        />
      )}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<PdfPageInfo[]>([]);

  const [preset, setPreset] = useState<PaperPresetId>(DEFAULT_OPTIONS.preset);
  const [customWidthText, setCustomWidthText] = useState(String(DEFAULT_OPTIONS.customWidth));
  const [customHeightText, setCustomHeightText] = useState(String(DEFAULT_OPTIONS.customHeight));
  const [customUnit, setCustomUnit] = useState<SizeUnit>(DEFAULT_OPTIONS.customUnit);
  const [orientation, setOrientation] = useState<OrientationMode>(DEFAULT_OPTIONS.orientation);
  const [fitMode, setFitMode] = useState<FitMode>(DEFAULT_OPTIONS.fitMode);
  const [marginText, setMarginText] = useState(String(DEFAULT_OPTIONS.marginValue));
  const [marginUnit, setMarginUnit] = useState<SizeUnit>(DEFAULT_OPTIONS.marginUnit);
  const [alignment, setAlignment] = useState<AlignmentMode>(DEFAULT_OPTIONS.alignment);
  const [whiteBackground, setWhiteBackground] = useState<boolean>(DEFAULT_OPTIONS.whiteBackground);
  const [displayUnit, setDisplayUnit] = useState<SizeUnit>('mm');
  const [selectedPageIndex, setSelectedPageIndex] = useState(0);

  const [loadingPdf, setLoadingPdf] = useState(false);
  const [creatingSample, setCreatingSample] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const localeCode = getLocale(lang).code;
  const hasPdf = Boolean(pdfBytes && pages.length > 0);
  const activePages: readonly PageSize[] = hasPdf ? pages : SAMPLE_MULTI_SIZE_PAGES;

  const parsedOptions = useMemo<ResizeOptions>(() => {
    const customWidth = customWidthText.trim() === '' ? Number.NaN : Number(customWidthText);
    const customHeight = customHeightText.trim() === '' ? Number.NaN : Number(customHeightText);
    const marginValue = marginText.trim() === '' ? Number.NaN : Number(marginText);

    return {
      preset,
      customWidth,
      customHeight,
      customUnit,
      orientation,
      fitMode,
      marginValue,
      marginUnit,
      alignment,
      whiteBackground,
    };
  }, [
    preset,
    customWidthText,
    customHeightText,
    customUnit,
    orientation,
    fitMode,
    marginText,
    marginUnit,
    alignment,
    whiteBackground,
  ]);

  const planResult = useMemo(
    () => planPdfResize(activePages, parsedOptions),
    [activePages, parsedOptions],
  );

  const outputFilename = useMemo(
    () => (fileName ? buildResizedPdfFilename(fileName, preset) : ''),
    [fileName, preset],
  );

  const formattedSize = fileSize
    ? formatFileSize(fileSize, lang, {
        b: ui.unitBytes,
        kb: ui.unitKb,
        mb: ui.unitMb,
      })
    : '';

  const largeFile = fileSize > 0 && isLargePdfFile(fileSize);
  const validationError = !planResult.ok ? mapResizeError(planResult.error, marginUnit, ui, lang) : '';

  const safeSelectedIndex = planResult.ok
    ? Math.min(Math.max(0, selectedPageIndex), planResult.value.pages.length - 1)
    : 0;
  const activePagePlan = planResult.ok ? planResult.value.pages[safeSelectedIndex] : null;

  const summaryText = useMemo(() => {
    if (!planResult.ok) return '';
    const u = unitLabel(displayUnit, ui);
    const lines = planResult.value.pages.map((p) => {
      const src = formatDimensionsPt(p.sourceWidthPt, p.sourceHeightPt, displayUnit);
      const dst = formatDimensionsPt(p.targetWidthPt, p.targetHeightPt, displayUnit);
      const scaleStr = p.aspectDistorted
        ? formatTemplate(ui.scalePair, {
            sx: formatPct(p.scaleX, lang),
            sy: formatPct(p.scaleY, lang),
          })
        : formatPct(p.scaleX, lang);

      return formatTemplate(ui.summaryPageLine, {
        page: p.pageNumber,
        srcW: formatDimValue(src.width, lang, displayUnit),
        srcH: formatDimValue(src.height, lang, displayUnit),
        dstW: formatDimValue(dst.width, lang, displayUnit),
        dstH: formatDimValue(dst.height, lang, displayUnit),
        unit: u,
        orientation: pageOrientationLabel(p.targetOrientation, ui),
        scale: scaleStr,
        x: formatNumber(lang, p.x, { maximumFractionDigits: 1 }),
        y: formatNumber(lang, p.y, { maximumFractionDigits: 1 }),
      });
    });

    return [ui.summaryHeader, ...lines].join('\n');
  }, [planResult, displayUnit, lang, ui]);

  async function loadPdfFile(file: File) {
    setPdfError('');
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

      setFileName(file.name);
      setFileSize(file.size);
      setPdfBytes(bytes);
      setPages(info.pages);
      setSelectedPageIndex(0);
    } catch (err) {
      setFileName('');
      setFileSize(0);
      setPdfBytes(null);
      setPages([]);
      setSelectedPageIndex(0);
      setPdfError(mapPdfError(err, marginUnit, ui, lang));
    } finally {
      setLoadingPdf(false);
    }
  }

  async function handleCreateSample() {
    setPdfError('');
    setStatusMessage('');
    setCreatingSample(true);
    try {
      const sample = await createSampleMultiSizePdf();
      setFileName(sample.filename);
      setFileSize(sample.bytes.byteLength);
      setPdfBytes(sample.bytes);
      setPages(sample.info.pages);
      setSelectedPageIndex(0);
      setStatusMessage(
        formatTemplate(ui.sampleLoaded, {
          filename: sample.filename,
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, marginUnit, ui, lang));
    } finally {
      setCreatingSample(false);
    }
  }

  function handleClearFile() {
    setFileName('');
    setFileSize(0);
    setPdfBytes(null);
    setPages([]);
    setSelectedPageIndex(0);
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
    setStatusMessage('');
    setSaving(true);

    try {
      const result = await resizePdfDocument(pdfBytes, planResult.value.options);
      const blob = new Blob([result.bytes.slice()], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = outputFilename;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);

      setStatusMessage(
        formatTemplate(ui.savedSuccess, {
          count: result.plan.totalPages,
          filename: outputFilename,
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, marginUnit, ui, lang));
    } finally {
      setSaving(false);
    }
  }

  const busy = loadingPdf || creatingSample || saving;
  const activeUnitText = unitLabel(displayUnit, ui);

  return (
    <div className="split" data-locale={localeCode}>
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
          <label htmlFor="pdf-resizer-input" style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>

          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id="pdf-resizer-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            disabled={busy}
            style={{ maxWidth: '100%' }}
          />

          <div className="actions" style={{ flexWrap: 'wrap' }}>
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
              className="btn"
              disabled={busy}
              onClick={() => void handleCreateSample()}
            >
              <IconFilePlus size={18} aria-hidden />
              {creatingSample ? ui.creatingSample : ui.createSampleButton}
            </button>

            {hasPdf && (
              <button type="button" className="btn" disabled={busy} onClick={handleClearFile}>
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

          <label htmlFor="pdf-resizer-preset">
            {ui.presetLabel}
            <select
              id="pdf-resizer-preset"
              value={preset}
              onChange={(e) => {
                setPreset(e.target.value as PaperPresetId);
                setStatusMessage('');
              }}
            >
              {PAPER_PRESET_IDS.map((id) => (
                <option key={id} value={id}>
                  {presetLabel(id, ui)}
                </option>
              ))}
            </select>
          </label>

          {preset === 'custom' && (
            <div className="stack" style={{ gap: '0.5rem' }}>
              <div className="pair">
                <label htmlFor="pdf-custom-width">
                  {ui.customWidthLabel}
                  <input
                    id="pdf-custom-width"
                    type="number"
                    dir="ltr"
                    min={0.5}
                    step="any"
                    value={customWidthText}
                    onChange={(e) => {
                      setCustomWidthText(e.target.value);
                      setStatusMessage('');
                    }}
                  />
                </label>

                <label htmlFor="pdf-custom-height">
                  {ui.customHeightLabel}
                  <input
                    id="pdf-custom-height"
                    type="number"
                    dir="ltr"
                    min={0.5}
                    step="any"
                    value={customHeightText}
                    onChange={(e) => {
                      setCustomHeightText(e.target.value);
                      setStatusMessage('');
                    }}
                  />
                </label>
              </div>

              <label htmlFor="pdf-custom-unit">
                {ui.unitLabel}
                <select
                  id="pdf-custom-unit"
                  value={customUnit}
                  onChange={(e) => {
                    const nextUnit = e.target.value as SizeUnit;
                    const currentW = Number(customWidthText);
                    const currentH = Number(customHeightText);
                    if (Number.isFinite(currentW) && currentW > 0) {
                      const ptW = toPoints(currentW, customUnit);
                      setCustomWidthText(
                        String(Math.round(fromPoints(ptW, nextUnit) * 100) / 100),
                      );
                    }
                    if (Number.isFinite(currentH) && currentH > 0) {
                      const ptH = toPoints(currentH, customUnit);
                      setCustomHeightText(
                        String(Math.round(fromPoints(ptH, nextUnit) * 100) / 100),
                      );
                    }
                    setCustomUnit(nextUnit);
                    setStatusMessage('');
                  }}
                >
                  {UNIT_IDS.map((u) => (
                    <option key={u} value={u}>
                      {unitLabel(u, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div className="pair">
            <label htmlFor="pdf-resizer-orientation">
              {ui.orientationLabel}
              <select
                id="pdf-resizer-orientation"
                value={orientation}
                onChange={(e) => {
                  setOrientation(e.target.value as OrientationMode);
                  setStatusMessage('');
                }}
              >
                {ORIENTATION_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {orientationModeLabel(mode, ui)}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="pdf-resizer-alignment">
              {ui.alignmentLabel}
              <select
                id="pdf-resizer-alignment"
                value={alignment}
                onChange={(e) => {
                  setAlignment(e.target.value as AlignmentMode);
                  setStatusMessage('');
                }}
              >
                {ALIGNMENT_MODES.map((align) => (
                  <option key={align} value={align}>
                    {alignmentLabel(align, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label htmlFor="pdf-resizer-fit">
            {ui.fitModeLabel}
            <select
              id="pdf-resizer-fit"
              value={fitMode}
              onChange={(e) => {
                setFitMode(e.target.value as FitMode);
                setStatusMessage('');
              }}
            >
              {FIT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {fitModeLabel(mode, ui)}
                </option>
              ))}
            </select>
          </label>

          <div className="pair">
            <label htmlFor="pdf-resizer-margin">
              {ui.marginLabel}
              <input
                id="pdf-resizer-margin"
                type="number"
                dir="ltr"
                min={0}
                step="any"
                value={marginText}
                onChange={(e) => {
                  setMarginText(e.target.value);
                  setStatusMessage('');
                }}
              />
            </label>

            <label htmlFor="pdf-resizer-margin-unit">
              {ui.marginUnitLabel}
              <select
                id="pdf-resizer-margin-unit"
                value={marginUnit}
                onChange={(e) => {
                  setMarginUnit(e.target.value as SizeUnit);
                  setStatusMessage('');
                }}
              >
                {UNIT_IDS.map((u) => (
                  <option key={u} value={u}>
                    {unitLabel(u, ui)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label
            htmlFor="pdf-resizer-white-bg"
            className="row"
            style={{ justifyContent: 'flex-start', gap: '0.5rem', cursor: 'pointer' }}
          >
            <input
              id="pdf-resizer-white-bg"
              type="checkbox"
              checked={whiteBackground}
              onChange={(e) => {
                setWhiteBackground(e.target.checked);
                setStatusMessage('');
              }}
              style={{ width: 'auto', minHeight: 'auto', margin: 0 }}
            />
            <span>{ui.whiteBackgroundLabel}</span>
          </label>

          <p className="meta" style={{ margin: 0 }}>
            {whiteBackground ? ui.backgroundNoteWhite : ui.backgroundNoteTransparent}
          </p>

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

        {planResult.ok && activePagePlan && (
          <>
            <div className="pair">
              <label htmlFor="pdf-resizer-preview-page">
                {ui.previewPageLabel}
                <select
                  id="pdf-resizer-preview-page"
                  value={safeSelectedIndex}
                  onChange={(e) => setSelectedPageIndex(Number(e.target.value))}
                >
                  {planResult.value.pages.map((p, idx) => {
                    const src = formatDimensionsPt(p.sourceWidthPt, p.sourceHeightPt, displayUnit);
                    return (
                      <option key={p.pageNumber} value={idx}>
                        {formatTemplate(ui.pageOptionLabel, {
                          n: p.pageNumber,
                          w: formatDimValue(src.width, lang, displayUnit),
                          h: formatDimValue(src.height, lang, displayUnit),
                          unit: activeUnitText,
                        })}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label htmlFor="pdf-resizer-display-unit">
                {ui.displayUnitLabel}
                <select
                  id="pdf-resizer-display-unit"
                  value={displayUnit}
                  onChange={(e) => setDisplayUnit(e.target.value as SizeUnit)}
                >
                  {UNIT_IDS.map((u) => (
                    <option key={u} value={u}>
                      {unitLabel(u, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div
              dir="ltr"
              className="stack"
              style={{
                padding: '0.85rem',
                borderRadius: '8px',
                background: 'var(--panel-subtle, rgba(148, 163, 184, 0.08))',
                gap: '0.45rem',
              }}
            >
              <PageFitPreviewSvg
                plan={activePagePlan}
                whiteBackground={whiteBackground}
                ariaLabel={ui.svgPreviewAria}
              />
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  textAlign: 'center',
                  fontSize: '0.8rem',
                  gap: '0.5rem',
                }}
              >
                <span className="meta" style={{ margin: 0 }}>
                  {ui.previewBeforeLabel}:{' '}
                  {formatTemplate(ui.dimPair, {
                    w: formatDimValue(
                      fromPoints(activePagePlan.sourceWidthPt, displayUnit),
                      lang,
                      displayUnit,
                    ),
                    h: formatDimValue(
                      fromPoints(activePagePlan.sourceHeightPt, displayUnit),
                      lang,
                      displayUnit,
                    ),
                    unit: activeUnitText,
                  })}
                </span>
                <span className="meta" style={{ margin: 0 }}>
                  {ui.previewAfterLabel}:{' '}
                  {formatTemplate(ui.dimPair, {
                    w: formatDimValue(
                      fromPoints(activePagePlan.targetWidthPt, displayUnit),
                      lang,
                      displayUnit,
                    ),
                    h: formatDimValue(
                      fromPoints(activePagePlan.targetHeightPt, displayUnit),
                      lang,
                      displayUnit,
                    ),
                    unit: activeUnitText,
                  })}
                </span>
              </div>
              <div
                className="row"
                style={{
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: '0.75rem',
                  fontSize: '0.75rem',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '2px',
                      background: 'rgba(59, 130, 246, 0.25)',
                      border: '1px solid #2563eb',
                      display: 'inline-block',
                    }}
                  />
                  <span>{ui.previewLegendSource}</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '2px',
                      border: '1px dashed #0f766e',
                      display: 'inline-block',
                    }}
                  />
                  <span>{ui.previewLegendMargin}</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '2px',
                      background: 'rgba(220, 38, 38, 0.14)',
                      border: '1px dashed #dc2626',
                      display: 'inline-block',
                    }}
                  />
                  <span>{ui.previewLegendCrop}</span>
                </span>
              </div>
            </div>

            <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))' }}>
              <div className="stat">
                <span>{ui.statTotalPages}</span>
                <strong>{formatNumber(lang, planResult.value.totalPages)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statTargetSize}</span>
                <strong dir="ltr" style={{ fontSize: '0.95rem' }}>
                  {formatTemplate(ui.dimPair, {
                    w: formatDimValue(
                      fromPoints(activePagePlan.targetWidthPt, displayUnit),
                      lang,
                      displayUnit,
                    ),
                    h: formatDimValue(
                      fromPoints(activePagePlan.targetHeightPt, displayUnit),
                      lang,
                      displayUnit,
                    ),
                    unit: activeUnitText,
                  })}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statScale}</span>
                <strong dir="ltr" style={{ fontSize: '0.95rem' }}>
                  {activePagePlan.aspectDistorted
                    ? formatTemplate(ui.scalePair, {
                        sx: formatPct(activePagePlan.scaleX, lang),
                        sy: formatPct(activePagePlan.scaleY, lang),
                      })
                    : formatPct(activePagePlan.scaleX, lang)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statClipped}</span>
                <strong>{formatNumber(lang, planResult.value.clippedCount)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statPadded}</span>
                <strong>{formatNumber(lang, planResult.value.paddedCount)}</strong>
              </div>
              <div className="stat">
                <span>{ui.statDistorted}</span>
                <strong>{formatNumber(lang, planResult.value.distortedCount)}</strong>
              </div>
            </div>

            <div className="pair">
              <div className="stack" style={{ gap: '0.2rem', minWidth: 0 }}>
                <span className="meta">{ui.offsetLabel}</span>
                <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                  {formatTemplate(ui.offsetValue, {
                    x: formatNumber(lang, activePagePlan.x, { maximumFractionDigits: 1 }),
                    y: formatNumber(lang, activePagePlan.y, { maximumFractionDigits: 1 }),
                  })}
                </code>
              </div>

              {outputFilename && (
                <div className="stack" style={{ gap: '0.2rem', minWidth: 0 }}>
                  <span className="meta">{ui.outputFilenameLabel}</span>
                  <code className="output" dir="ltr" style={{ wordBreak: 'break-word' }}>
                    {outputFilename}
                  </code>
                </div>
              )}
            </div>

            <div className="stack" style={{ gap: '0.25rem' }}>
              {activePagePlan.clipped && (
                <p className="meta" style={{ margin: 0 }}>
                  {formatTemplate(ui.cropNote, {
                    h: `${formatDimValue(fromPoints(activePagePlan.cropHorizontalPt, displayUnit), lang, displayUnit)} ${activeUnitText}`,
                    v: `${formatDimValue(fromPoints(activePagePlan.cropVerticalPt, displayUnit), lang, displayUnit)} ${activeUnitText}`,
                  })}
                </p>
              )}
              {activePagePlan.padded && (
                <p className="meta" style={{ margin: 0 }}>
                  {formatTemplate(ui.paddingNote, {
                    h: `${formatDimValue(fromPoints(activePagePlan.padHorizontalPt, displayUnit), lang, displayUnit)} ${activeUnitText}`,
                    v: `${formatDimValue(fromPoints(activePagePlan.padVerticalPt, displayUnit), lang, displayUnit)} ${activeUnitText}`,
                  })}
                </p>
              )}
              {activePagePlan.aspectDistorted && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.distortionNote}
                </p>
              )}
              {!activePagePlan.clipped && !activePagePlan.padded && !activePagePlan.aspectDistorted && (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.exactFitNote}
                </p>
              )}
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <strong style={{ fontSize: '0.9rem' }}>{ui.tableTitle}</strong>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colPage}</th>
                      <th>{ui.colOriginal}</th>
                      <th>{ui.colTarget}</th>
                      <th>{ui.colOrientation}</th>
                      <th>{ui.colScale}</th>
                      <th>{ui.colStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {planResult.value.pages.map((p, idx) => {
                      const src = formatDimensionsPt(p.sourceWidthPt, p.sourceHeightPt, displayUnit);
                      const dst = formatDimensionsPt(p.targetWidthPt, p.targetHeightPt, displayUnit);
                      const isSelected = idx === safeSelectedIndex;
                      return (
                        <tr
                          key={p.pageNumber}
                          onClick={() => setSelectedPageIndex(idx)}
                          style={{
                            cursor: 'pointer',
                            background: isSelected
                              ? 'var(--panel-subtle, rgba(59, 130, 246, 0.08))'
                              : undefined,
                          }}
                        >
                          <td>{formatNumber(lang, p.pageNumber)}</td>
                          <td dir="ltr">
                            {formatTemplate(ui.dimPair, {
                              w: formatDimValue(src.width, lang, displayUnit),
                              h: formatDimValue(src.height, lang, displayUnit),
                              unit: activeUnitText,
                            })}
                          </td>
                          <td dir="ltr">
                            {formatTemplate(ui.dimPair, {
                              w: formatDimValue(dst.width, lang, displayUnit),
                              h: formatDimValue(dst.height, lang, displayUnit),
                              unit: activeUnitText,
                            })}
                          </td>
                          <td>{pageOrientationLabel(p.targetOrientation, ui)}</td>
                          <td dir="ltr">
                            {p.aspectDistorted
                              ? formatTemplate(ui.scalePair, {
                                  sx: formatPct(p.scaleX, lang),
                                  sy: formatPct(p.scaleY, lang),
                                })
                              : formatPct(p.scaleX, lang)}
                          </td>
                          <td>{fitStatusLabel(p, ui)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {statusMessage && (
          <p className="meta" role="status" style={{ margin: 0 }}>
            {statusMessage}
          </p>
        )}

        <div className="actions" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn primary"
            disabled={!hasPdf || !planResult.ok || busy}
            onClick={() => void handleDownload()}
          >
            <IconDownload size={18} aria-hidden />
            {saving ? ui.savingPdf : ui.downloadButton}
          </button>

          <Copy text={summaryText} common={common}>
            {ui.copySummaryButton}
          </Copy>

          {!hasPdf && <span className="meta">{ui.uploadPromptHint}</span>}
        </div>

        <p className="meta" style={{ margin: 0 }}>
          {ui.privacyNote}
        </p>
      </div>
    </div>
  );
}
