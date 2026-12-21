import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconFileDownload,
  IconFileTypePdf,
  IconFlipHorizontal,
  IconInfoCircle,
  IconLink,
  IconRefresh,
  IconScissors,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  buildCroppedFilename,
  buildDocumentCropPreview,
  computePageCrop,
  convertMargins,
  formatCropSummaryText,
  fromPoints,
  getDisplayUnit,
  getPresetMargins,
  getStepForUnit,
  isLargePdfFile,
  resolveTargetPages,
  roundForUnit,
  type BoxMode,
  type CropComputation,
  type CropPresetId,
  type CropRangeError,
  type CropUnit,
  type DisplayUnit,
  type Margins,
  type PageBox,
  type PageScope,
} from './crop';
import {
  applyPdfMarginCrop,
  generateDemoWideMarginPdf,
  inspectPdfMargins,
  PdfProcessingError,
  type PageBoxInfo,
} from './pdf';

const MAX_BREAKDOWN_ROWS = 50;

const SAMPLE_PAGES: readonly PageBox[] = [
  { x: 0, y: 0, width: A4_WIDTH_PT, height: A4_HEIGHT_PT },
  { x: 0, y: 0, width: A4_WIDTH_PT, height: A4_HEIGHT_PT },
  { x: 0, y: 0, width: A4_WIDTH_PT, height: A4_HEIGHT_PT },
  { x: 0, y: 0, width: A4_WIDTH_PT, height: A4_HEIGHT_PT },
];

const UNIT_OPTIONS: readonly CropUnit[] = ['pt', 'mm', 'in', 'pct'];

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

function getUnitLabel(unit: CropUnit, ui: Record<string, string>): string {
  switch (unit) {
    case 'pt':
      return ui.unitPt;
    case 'mm':
      return ui.unitMm;
    case 'in':
      return ui.unitIn;
    case 'pct':
    default:
      return ui.unitPct;
  }
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfProcessingError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
  }
  return ui.errorPdfFailed;
}

function mapRangeError(
  error: CropRangeError,
  scope: PageScope,
  ui: Record<string, string>,
  totalPages: number,
): string {
  if (scope === 'even' && totalPages < 2) {
    return ui.errorNoEvenPages;
  }
  switch (error.code) {
    case 'emptyRange':
      return ui.errorEmptyRange;
    case 'invalidSyntax':
      return formatTemplate(ui.errorInvalidSyntax, { token: error.token ?? '' });
    case 'outOfRange':
    default:
      return formatTemplate(ui.errorOutOfRange, {
        page: error.page ?? 0,
        total: error.totalPages ?? totalPages,
      });
  }
}

function triggerBlobDownload(bytes: Uint8Array, filename: string, mimeType: string) {
  const safeBytes = new Uint8Array(bytes.slice());
  const blob = new Blob([safeBytes], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function fmtDimValue(pt: number, unit: DisplayUnit, lang: AppProps['lang']): string {
  const raw = roundForUnit(fromPoints(pt, unit, 1), unit);
  const digits = unit === 'in' ? 2 : 1;
  return formatNumber(lang, raw, {
    minimumFractionDigits: unit === 'pt' ? 1 : digits,
    maximumFractionDigits: digits,
  });
}

function PageBoxVisualizerSvg({
  computation,
  inScope,
  displayUnit,
  lang,
  ui,
}: {
  computation: CropComputation;
  inScope: boolean;
  displayUnit: DisplayUnit;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const vbW = 420;
  const vbH = 340;
  const padX = 56;
  const padY = 44;

  const origW = Math.max(1, computation.original.width);
  const origH = Math.max(1, computation.original.height);
  const scale = Math.min((vbW - padX * 2) / origW, (vbH - padY * 2) / origH);

  const pageW = origW * scale;
  const pageH = origH * scale;
  const pageX = (vbW - pageW) / 2;
  const pageY = (vbH - pageH) / 2;

  const tTop = inScope ? computation.trimPt.top * scale : 0;
  const tRight = inScope ? computation.trimPt.right * scale : 0;
  const tBottom = inScope ? computation.trimPt.bottom * scale : 0;
  const tLeft = inScope ? computation.trimPt.left * scale : 0;

  const cropX = pageX + tLeft;
  const cropY = pageY + tTop;
  const cropW = Math.max(4, pageW - tLeft - tRight);
  const cropH = Math.max(4, pageH - tTop - tBottom);

  const unitLabel = getUnitLabel(displayUnit, ui);
  const origWText = fmtDimValue(origW, displayUnit, lang);
  const origHText = fmtDimValue(origH, displayUnit, lang);
  const cropWText = fmtDimValue(inScope ? computation.cropped.width : origW, displayUnit, lang);
  const cropHText = fmtDimValue(inScope ? computation.cropped.height : origH, displayUnit, lang);

  const trimTopText = fmtDimValue(inScope ? computation.trimPt.top : 0, displayUnit, lang);
  const trimRightText = fmtDimValue(inScope ? computation.trimPt.right : 0, displayUnit, lang);
  const trimBottomText = fmtDimValue(inScope ? computation.trimPt.bottom : 0, displayUnit, lang);
  const trimLeftText = fmtDimValue(inScope ? computation.trimPt.left : 0, displayUnit, lang);

  const ariaLabel = formatTemplate(ui.svgAriaLabel, {
    origW: origWText,
    origH: origHText,
    cropW: cropWText,
    cropH: cropHText,
    unit: unitLabel,
  });

  const hasTrim = inScope && computation.isEffective;

  const lineCount = cropH > 90 ? 5 : cropH > 50 ? 3 : cropH > 26 ? 2 : 1;
  const lineWidths: number[] = [0.68, 0.92, 0.86, 0.78, 0.56];

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${vbW} ${vbH}`}
      style={{
        width: '100%',
        height: 'auto',
        maxHeight: '360px',
        display: 'block',
        direction: 'ltr',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {/* Subtle outer backdrop */}
      <rect x={0} y={0} width={vbW} height={vbH} rx={12} fill="#f8fafc" stroke="#e2e8f0" strokeWidth={1} />

      {/* Original MediaBox */}
      <rect
        x={pageX}
        y={pageY}
        width={pageW}
        height={pageH}
        rx={2}
        fill="#e2e8f0"
        fillOpacity={0.55}
        stroke="#64748b"
        strokeWidth={1.5}
      />

      {/* Coral-tinted trimmed margin zones */}
      {hasTrim && tTop > 0.5 && (
        <rect x={pageX} y={pageY} width={pageW} height={tTop} fill="#f43f5e" fillOpacity={0.22} />
      )}
      {hasTrim && tBottom > 0.5 && (
        <rect
          x={pageX}
          y={pageY + pageH - tBottom}
          width={pageW}
          height={tBottom}
          fill="#f43f5e"
          fillOpacity={0.22}
        />
      )}
      {hasTrim && tLeft > 0.5 && (
        <rect
          x={pageX}
          y={pageY + tTop}
          width={tLeft}
          height={Math.max(0, pageH - tTop - tBottom)}
          fill="#f43f5e"
          fillOpacity={0.28}
        />
      )}
      {hasTrim && tRight > 0.5 && (
        <rect
          x={pageX + pageW - tRight}
          y={pageY + tTop}
          width={tRight}
          height={Math.max(0, pageH - tTop - tBottom)}
          fill="#f43f5e"
          fillOpacity={0.28}
        />
      )}

      {/* Dashed trim border inside MediaBox */}
      {hasTrim && (
        <rect
          x={pageX + 0.75}
          y={pageY + 0.75}
          width={Math.max(0, pageW - 1.5)}
          height={Math.max(0, pageH - 1.5)}
          fill="none"
          stroke="#e11d48"
          strokeWidth={1}
          strokeDasharray="4 3"
        />
      )}

      {/* Resulting CropBox */}
      <rect
        x={cropX}
        y={cropY}
        width={cropW}
        height={cropH}
        fill="#ffffff"
        stroke={inScope ? '#059669' : '#64748b'}
        strokeWidth={2}
      />

      {/* Simulated content lines inside the CropBox */}
      {cropW > 32 &&
        cropH > 20 &&
        Array.from({ length: lineCount }, (_, idx) => {
          const innerPadX = Math.min(18, cropW * 0.12);
          const innerPadY = Math.min(20, cropH * 0.16);
          const usableW = Math.max(8, cropW - innerPadX * 2);
          const usableH = Math.max(6, cropH - innerPadY * 2);
          const stepY = lineCount > 1 ? usableH / (lineCount + 0.6) : 0;
          const ly = cropY + innerPadY + idx * stepY;
          const lw = usableW * (lineWidths[idx] ?? 0.7);
          return (
            <rect
              key={idx}
              x={cropX + innerPadX}
              y={ly}
              width={lw}
              height={idx === 0 ? 7 : 4.5}
              rx={2}
              fill={idx === 0 ? (inScope ? '#0f766e' : '#64748b') : '#cbd5e1'}
              fillOpacity={idx === 0 ? 0.7 : 0.9}
            />
          );
        })}

      {/* Original width & height callouts */}
      <text
        x={pageX + pageW / 2}
        y={pageY - 14}
        textAnchor="middle"
        fontSize={11}
        fontWeight={600}
        fill="#334155"
      >
        {`${origWText} × ${origHText} ${unitLabel}`}
      </text>

      {/* Active side trim callouts */}
      {hasTrim && computation.trimPt.top > 0.1 && (
        <text
          x={pageX + pageW / 2}
          y={pageY + Math.max(10, tTop / 2 + 3.5)}
          textAnchor="middle"
          fontSize={9.5}
          fontWeight={700}
          fill="#9f1239"
        >
          {`−${trimTopText}`}
        </text>
      )}
      {hasTrim && computation.trimPt.bottom > 0.1 && (
        <text
          x={pageX + pageW / 2}
          y={pageY + pageH - Math.max(4, tBottom / 2 - 3.5)}
          textAnchor="middle"
          fontSize={9.5}
          fontWeight={700}
          fill="#9f1239"
        >
          {`−${trimBottomText}`}
        </text>
      )}
      {hasTrim && computation.trimPt.left > 0.1 && (
        <text
          x={Math.max(8, pageX - 6)}
          y={pageY + pageH / 2 + 3.5}
          textAnchor="end"
          fontSize={9.5}
          fontWeight={700}
          fill="#9f1239"
        >
          {`−${trimLeftText}`}
        </text>
      )}
      {hasTrim && computation.trimPt.right > 0.1 && (
        <text
          x={Math.min(vbW - 8, pageX + pageW + 6)}
          y={pageY + pageH / 2 + 3.5}
          textAnchor="start"
          fontSize={9.5}
          fontWeight={700}
          fill="#9f1239"
        >
          {`−${trimRightText}`}
        </text>
      )}

      {/* Resulting CropBox dimensions footer label */}
      <text
        x={pageX + pageW / 2}
        y={pageY + pageH + 22}
        textAnchor="middle"
        fontSize={11}
        fontWeight={700}
        fill={inScope ? '#047857' : '#475569'}
      >
        {`${cropWText} × ${cropHText} ${unitLabel}`}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const localeCode = getLocale(lang).code;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfPages, setPdfPages] = useState<PageBoxInfo[]>([]);
  const [hasMixedSizes, setHasMixedSizes] = useState(false);

  const [unit, setUnit] = useState<CropUnit>('pt');
  const [margins, setMargins] = useState<Margins>({ top: 36, right: 36, bottom: 36, left: 36 });
  const [linkAll, setLinkAll] = useState(false);
  const [mirrorOddEven, setMirrorOddEven] = useState(false);

  const [scope, setScope] = useState<PageScope>('all');
  const [singlePageInput, setSinglePageInput] = useState(1);
  const [customRangeInput, setCustomRangeInput] = useState('1-2, 4');
  const [boxMode, setBoxMode] = useState<BoxMode>('cropOnly');

  const [previewPage, setPreviewPage] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState<'a4' | 'letter' | null>(null);
  const [cropping, setCropping] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const activeBoxes: readonly PageBox[] = useMemo(() => {
    if (pdfPages.length > 0) return pdfPages.map((p) => p.mediaBox);
    return SAMPLE_PAGES;
  }, [pdfPages]);

  const totalPages = activeBoxes.length;
  const clampedPreviewPage = Math.min(Math.max(1, previewPage), totalPages);
  const refBox = activeBoxes[clampedPreviewPage - 1] ?? SAMPLE_PAGES[0];

  const targetResult = useMemo(
    () => resolveTargetPages(scope, totalPages, singlePageInput, customRangeInput),
    [scope, totalPages, singlePageInput, customRangeInput],
  );

  const targetSet = useMemo(() => {
    if (!targetResult.ok) return new Set<number>();
    return new Set<number>(targetResult.pages);
  }, [targetResult]);

  const previewData = useMemo(
    () => buildDocumentCropPreview(activeBoxes, margins, unit, mirrorOddEven, targetSet),
    [activeBoxes, margins, unit, mirrorOddEven, targetSet],
  );

  const activeComputation = useMemo(
    () => computePageCrop(refBox, margins, unit, clampedPreviewPage, mirrorOddEven),
    [refBox, margins, unit, clampedPreviewPage, mirrorOddEven],
  );

  const activeInScope = targetSet.has(clampedPreviewPage);
  const displayUnit = getDisplayUnit(unit);
  const displayUnitLabel = getUnitLabel(displayUnit, ui);
  const inputUnitLabel = getUnitLabel(unit, ui);
  const inputStep = getStepForUnit(unit);

  const summaryText = useMemo(
    () =>
      formatCropSummaryText(
        fileName || ui.sampleDocLabel,
        boxMode,
        displayUnit,
        activeComputation,
        previewData.stats.affectedCount,
        previewData.stats.totalPages,
      ),
    [fileName, ui.sampleDocLabel, boxMode, displayUnit, activeComputation, previewData.stats],
  );

  const formattedFileSize = fileSize
    ? formatFileSize(fileSize, localeCode, {
        b: ui.unitBytes,
        kb: ui.unitKb,
        mb: ui.unitMb,
      })
    : '';

  const largeFile = fileSize > 0 && isLargePdfFile(fileSize);
  const busy = loadingPdf || loadingDemo !== null || cropping;

  const canExport = Boolean(pdfBytes) && targetResult.ok && !busy;

  function handleUnitChange(nextUnit: CropUnit) {
    if (nextUnit === unit) return;
    setMargins((prev) => convertMargins(prev, unit, nextUnit, refBox.width, refBox.height));
    setUnit(nextUnit);
    setStatusMessage('');
  }

  function handleMarginChange(side: keyof Margins, rawValue: string) {
    const parsed = Number(rawValue);
    const value = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    setStatusMessage('');
    if (linkAll) {
      setMargins({ top: value, right: value, bottom: value, left: value });
      return;
    }
    setMargins((prev) => ({ ...prev, [side]: value }));
  }

  function handleToggleLinkAll() {
    setLinkAll((prev) => {
      const next = !prev;
      if (next) {
        setMargins((m) => ({ top: m.top, right: m.top, bottom: m.top, left: m.top }));
      }
      return next;
    });
  }

  function handleApplyPreset(presetId: CropPresetId) {
    const preset = getPresetMargins(presetId, unit, refBox.width, refBox.height);
    setMargins(preset.margins);
    setMirrorOddEven(preset.mirrorOddEven);
    setLinkAll(presetId === 'uniformHalfIn' || presetId === 'reset');
    setStatusMessage('');
  }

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
      const inspection = await inspectPdfMargins(bytes);
      setFileName(file.name);
      setFileSize(file.size);
      setPdfBytes(bytes);
      setPdfPages(inspection.pages);
      setHasMixedSizes(inspection.hasMixedSizes);
      setPreviewPage(1);
      setSinglePageInput(1);
      setCustomRangeInput(inspection.pageCount >= 4 ? '1-2, 4' : `1-${inspection.pageCount}`);
    } catch (err) {
      setFileName('');
      setFileSize(0);
      setPdfBytes(null);
      setPdfPages([]);
      setHasMixedSizes(false);
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingPdf(false);
    }
  }

  async function handleLoadDemo(format: 'a4' | 'letter') {
    if (busy) return;
    setPdfError('');
    setStatusMessage('');
    setLoadingDemo(format);
    try {
      const demo = await generateDemoWideMarginPdf(format);
      const inspection = await inspectPdfMargins(demo.bytes);
      setFileName(demo.filename);
      setFileSize(demo.bytes.byteLength);
      setPdfBytes(demo.bytes);
      setPdfPages(inspection.pages);
      setHasMixedSizes(inspection.hasMixedSizes);
      setPreviewPage(1);
      setSinglePageInput(1);
      setCustomRangeInput('1-2, 4');
      setStatusMessage(
        formatTemplate(ui.demoLoadedStatus, {
          format: format === 'letter' ? ui.formatLetter : ui.formatA4,
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setLoadingDemo(null);
    }
  }

  function handleClearFile() {
    setFileName('');
    setFileSize(0);
    setPdfBytes(null);
    setPdfPages([]);
    setHasMixedSizes(false);
    setPreviewPage(1);
    setPdfError('');
    setStatusMessage('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleCropDownload() {
    if (!pdfBytes || !targetResult.ok || cropping) return;
    setPdfError('');
    setStatusMessage('');
    setCropping(true);
    try {
      const result = await applyPdfMarginCrop(pdfBytes, {
        margins,
        unit,
        mirrorOddEven,
        boxMode,
        targetPages: targetResult.pages,
      });
      const outName = buildCroppedFilename(fileName || 'document.pdf', boxMode);
      triggerBlobDownload(result.bytes, outName, 'application/pdf');
      const clampedNote =
        result.clampedCount > 0
          ? formatTemplate(ui.cropSuccessClamped, { clamped: result.clampedCount })
          : '';
      setStatusMessage(
        formatTemplate(ui.cropSuccess, {
          filename: outName,
          count: result.affectedCount,
          clampedNote,
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setCropping(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void loadPdfFile(file);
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
    if (file) void loadPdfFile(file);
  }

  const scopeOptions: ReadonlyArray<{ id: PageScope; label: string }> = [
    { id: 'all', label: ui.scopeAll },
    { id: 'odd', label: ui.scopeOdd },
    { id: 'even', label: ui.scopeEven },
    { id: 'single', label: ui.scopeSingle },
    { id: 'custom', label: ui.scopeCustom },
  ];

  const isMirroredPreview = activeComputation.mirrored && activeInScope;
  const shownRows = previewData.summaries.slice(0, MAX_BREAKDOWN_ROWS);

  return (
    <div className="split" dir={dir}>
      {/* Left column: Controls */}
      <div className="stack">
        {/* Source PDF Panel */}
        <section
          className="panel stack"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            borderStyle: 'dashed',
            borderWidth: '1.5px',
            borderColor: dragging ? 'var(--accent, #059669)' : undefined,
          }}
        >
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconFileTypePdf size={20} aria-hidden="true" />
              {ui.sourceSectionTitle}
            </h2>
            {pdfBytes && (
              <button type="button" className="btn" disabled={busy} onClick={handleClearFile}>
                <IconTrash size={16} aria-hidden="true" />
                {ui.removeFile}
              </button>
            )}
          </div>

          <label htmlFor="crop-file-input" style={{ fontWeight: 600 }}>
            {ui.uploadLabel}
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.dropHint}
          </p>

          <input
            ref={fileInputRef}
            id="crop-file-input"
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
              <IconUpload size={18} aria-hidden="true" />
              {loadingPdf ? ui.readingPdf : ui.chooseFile}
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void handleLoadDemo('a4')}
            >
              <IconSparkles size={18} aria-hidden="true" />
              {loadingDemo === 'a4' ? ui.generatingDemo : ui.loadDemoA4Btn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => void handleLoadDemo('letter')}
            >
              <IconSparkles size={16} aria-hidden="true" />
              {loadingDemo === 'letter' ? ui.generatingDemo : ui.loadDemoLetterBtn}
            </button>
          </div>

          {fileName && pdfPages.length > 0 && (
            <div
              className="stack"
              style={{
                gap: '0.35rem',
                paddingTop: '0.5rem',
                borderTop: '1px solid var(--border, rgba(148,163,184,0.3))',
              }}
            >
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong style={{ wordBreak: 'break-word' }}>
                  <span dir="ltr">{fileName}</span>
                </strong>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.fileMetaPages, { count: formatNumber(lang, pdfPages.length) })}
                </span>
              </div>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'flex-start' }}>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formattedFileSize}
                </span>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatTemplate(ui.dimsFormat, {
                    w: fmtDimValue(pdfPages[0].mediaBox.width, displayUnit, lang),
                    h: fmtDimValue(pdfPages[0].mediaBox.height, displayUnit, lang),
                    unit: displayUnitLabel,
                  })}
                </span>
                {hasMixedSizes && (
                  <span
                    className="meta"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontWeight: 600 }}
                  >
                    <IconInfoCircle size={15} aria-hidden="true" />
                    {ui.mixedSizesBadge}
                  </span>
                )}
              </div>
            </div>
          )}

          {largeFile && (
            <p className="meta" role="status" style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
              <IconAlertTriangle size={16} aria-hidden="true" />
              <span>{ui.largeFileWarning}</span>
            </p>
          )}

          {pdfError && (
            <p
              className="meta"
              role="alert"
              style={{
                margin: 0,
                color: '#b91c1c',
                display: 'flex',
                gap: '0.35rem',
                alignItems: 'center',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" />
              <span>{pdfError}</span>
            </p>
          )}
        </section>

        {/* Margins & Units Panel */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconScissors size={20} aria-hidden="true" />
              {ui.marginsSectionTitle}
            </h2>
            <button
              type="button"
              className="btn"
              onClick={() => handleApplyPreset('reset')}
            >
              <IconRefresh size={16} aria-hidden="true" />
              {ui.presetReset}
            </button>
          </div>

          {/* Unit Selector */}
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.unitLabel}</span>
            <div
              role="group"
              aria-label={ui.unitLabel}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: '0.4rem',
              }}
            >
              {UNIT_OPTIONS.map((u) => (
                <button
                  key={u}
                  type="button"
                  className={unit === u ? 'btn primary' : 'btn'}
                  aria-pressed={unit === u}
                  onClick={() => handleUnitChange(u)}
                  style={{ justifyContent: 'center' }}
                >
                  {getUnitLabel(u, ui)}
                </button>
              ))}
            </div>
          </div>

          {/* One-click presets */}
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.presetsLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <button type="button" className="btn" onClick={() => handleApplyPreset('academic')}>
                {ui.presetAcademic}
              </button>
              <button type="button" className="btn" onClick={() => handleApplyPreset('uniformHalfIn')}>
                {ui.presetUniform}
              </button>
              <button type="button" className="btn" onClick={() => handleApplyPreset('bookGutter')}>
                {ui.presetBookGutter}
              </button>
            </div>
          </div>

          {/* Link & Mirror toggles */}
          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className={linkAll ? 'btn primary' : 'btn'}
              aria-pressed={linkAll}
              onClick={handleToggleLinkAll}
            >
              <IconLink size={16} aria-hidden="true" />
              {ui.linkAllLabel}
            </button>
            <button
              type="button"
              className={mirrorOddEven ? 'btn primary' : 'btn'}
              aria-pressed={mirrorOddEven}
              onClick={() => {
                setMirrorOddEven((prev) => !prev);
                setStatusMessage('');
              }}
            >
              <IconFlipHorizontal size={16} aria-hidden="true" />
              {ui.mirrorOddEvenLabel}
            </button>
          </div>

          {mirrorOddEven && (
            <p className="meta" style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
              <IconInfoCircle size={15} aria-hidden="true" />
              <span>{ui.mirrorNote}</span>
            </p>
          )}

          {/* 4 Margin Side Inputs */}
          <div className="pair">
            <label htmlFor="margin-top">
              {`${ui.marginTop} (${inputUnitLabel})`}
              <input
                id="margin-top"
                type="number"
                min={0}
                step={inputStep}
                value={margins.top}
                onChange={(e) => handleMarginChange('top', e.target.value)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
            <label htmlFor="margin-bottom">
              {`${ui.marginBottom} (${inputUnitLabel})`}
              <input
                id="margin-bottom"
                type="number"
                min={0}
                step={inputStep}
                value={margins.bottom}
                onChange={(e) => handleMarginChange('bottom', e.target.value)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
            <label htmlFor="margin-left">
              {`${isMirroredPreview ? ui.marginLeftMirrored : ui.marginLeft} (${inputUnitLabel})`}
              <input
                id="margin-left"
                type="number"
                min={0}
                step={inputStep}
                value={margins.left}
                onChange={(e) => handleMarginChange('left', e.target.value)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
            <label htmlFor="margin-right">
              {`${isMirroredPreview ? ui.marginRightMirrored : ui.marginRight} (${inputUnitLabel})`}
              <input
                id="margin-right"
                type="number"
                min={0}
                step={inputStep}
                value={margins.right}
                onChange={(e) => handleMarginChange('right', e.target.value)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
          </div>
        </section>

        {/* Page Scope & Box Mode Panel */}
        <section className="panel stack">
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <IconAdjustments size={20} aria-hidden="true" />
            {ui.scopeSectionTitle}
          </h2>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.scopeLabel}</span>
            <div
              role="group"
              aria-label={ui.scopeLabel}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
                gap: '0.4rem',
              }}
            >
              {scopeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={scope === opt.id ? 'btn primary' : 'btn'}
                  aria-pressed={scope === opt.id}
                  onClick={() => {
                    setScope(opt.id);
                    setStatusMessage('');
                  }}
                  style={{ justifyContent: 'center' }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {scope === 'single' && (
            <label htmlFor="crop-single-page">
              {ui.singlePageLabel}
              <input
                id="crop-single-page"
                type="number"
                min={1}
                max={totalPages}
                step={1}
                value={singlePageInput}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setSinglePageInput(next);
                  if (Number.isInteger(next) && next >= 1 && next <= totalPages) {
                    setPreviewPage(next);
                  }
                  setStatusMessage('');
                }}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              />
            </label>
          )}

          {scope === 'custom' && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <label htmlFor="crop-custom-range">
                {ui.customRangeLabel}
                <input
                  id="crop-custom-range"
                  type="text"
                  dir="ltr"
                  value={customRangeInput}
                  placeholder={ui.customRangePlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    setCustomRangeInput(e.target.value);
                    setStatusMessage('');
                  }}
                />
              </label>
              <p className="meta" style={{ margin: 0 }}>
                {ui.customRangeHint}
              </p>
            </div>
          )}

          {!targetResult.ok && (
            <p
              className="meta"
              role="alert"
              style={{
                margin: 0,
                color: '#b91c1c',
                display: 'flex',
                gap: '0.35rem',
                alignItems: 'center',
                fontWeight: 600,
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" />
              <span>{mapRangeError(targetResult.error, scope, ui, totalPages)}</span>
            </p>
          )}

          {/* Box Mode */}
          <div className="stack" style={{ gap: '0.45rem' }}>
            <span className="meta">{ui.boxModeLabel}</span>
            <div className="pair">
              <button
                type="button"
                className={boxMode === 'cropOnly' ? 'btn primary' : 'btn'}
                aria-pressed={boxMode === 'cropOnly'}
                onClick={() => setBoxMode('cropOnly')}
                style={{
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  textAlign: 'start',
                  gap: '0.2rem',
                  padding: '0.65rem 0.75rem',
                  height: 'auto',
                }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  {boxMode === 'cropOnly' && <IconCheck size={15} aria-hidden="true" />}
                  {ui.boxModeCropOnlyTitle}
                </strong>
                <span style={{ fontSize: '0.82rem', fontWeight: 400, opacity: 0.9 }}>
                  {ui.boxModeCropOnlyDesc}
                </span>
              </button>

              <button
                type="button"
                className={boxMode === 'cropAndMedia' ? 'btn primary' : 'btn'}
                aria-pressed={boxMode === 'cropAndMedia'}
                onClick={() => setBoxMode('cropAndMedia')}
                style={{
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  textAlign: 'start',
                  gap: '0.2rem',
                  padding: '0.65rem 0.75rem',
                  height: 'auto',
                }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  {boxMode === 'cropAndMedia' && <IconCheck size={15} aria-hidden="true" />}
                  {ui.boxModeHardTrimTitle}
                </strong>
                <span style={{ fontSize: '0.82rem', fontWeight: 400, opacity: 0.9 }}>
                  {ui.boxModeHardTrimDesc}
                </span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Right column: Visualizer, Stats, Export & Breakdown */}
      <div className="stack">
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>{ui.visualizerSectionTitle}</h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {pdfPages.length > 0 ? fileName : ui.sampleDocLabel}
            </span>
          </div>

          {/* Page Preview Selector */}
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
            <span className="meta">{ui.previewPageLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
              {pdfPages.length > 0 ? (
                <>
                  <button
                    type="button"
                    className="btn"
                    disabled={clampedPreviewPage <= 1}
                    onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                  >
                    {ui.prevPageBtn}
                  </button>
                  <span
                    className="meta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '0 0.4rem',
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatTemplate(ui.scopeFractionFormat, {
                      affected: formatNumber(lang, clampedPreviewPage),
                      total: formatNumber(lang, totalPages),
                    })}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    disabled={clampedPreviewPage >= totalPages}
                    onClick={() => setPreviewPage((p) => Math.min(totalPages, p + 1))}
                  >
                    {ui.nextPageBtn}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className={clampedPreviewPage === 1 ? 'btn primary' : 'btn'}
                    aria-pressed={clampedPreviewPage === 1}
                    onClick={() => setPreviewPage(1)}
                  >
                    {ui.sampleOddBtn}
                  </button>
                  <button
                    type="button"
                    className={clampedPreviewPage === 2 ? 'btn primary' : 'btn'}
                    aria-pressed={clampedPreviewPage === 2}
                    onClick={() => setPreviewPage(2)}
                  >
                    {ui.sampleEvenBtn}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Badges */}
          {(isMirroredPreview || !activeInScope || (activeInScope && activeComputation.clamped)) && (
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              {isMirroredPreview && (
                <span className="meta" style={{ fontWeight: 600, color: '#0369a1' }}>
                  {ui.badgeMirrored}
                </span>
              )}
              {!activeInScope && (
                <span className="meta" style={{ fontWeight: 600, color: '#64748b' }}>
                  {ui.badgeUnscoped}
                </span>
              )}
              {activeInScope && activeComputation.clamped && (
                <span className="meta" style={{ fontWeight: 600, color: '#b45309' }}>
                  {ui.badgeClamped}
                </span>
              )}
            </div>
          )}

          {/* Interactive SVG */}
          <PageBoxVisualizerSvg
            computation={activeComputation}
            inScope={activeInScope}
            displayUnit={displayUnit}
            lang={lang}
            ui={ui}
          />

          {/* SVG Legend */}
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'flex-start' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 2,
                  background: '#e2e8f0',
                  border: '1px solid #64748b',
                  display: 'inline-block',
                }}
              />
              {ui.legendMediaBox}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 2,
                  background: 'rgba(244, 63, 94, 0.3)',
                  border: '1px dashed #e11d48',
                  display: 'inline-block',
                }}
              />
              {ui.legendTrimZone}
            </span>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 2,
                  background: '#ffffff',
                  border: '2px solid #059669',
                  display: 'inline-block',
                }}
              />
              {ui.legendCropBox}
            </span>
          </div>

          {activeInScope && activeComputation.clamped && (
            <p className="meta" role="status" style={{ margin: 0, color: '#b45309', display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
              <IconAlertTriangle size={16} aria-hidden="true" />
              <span>{ui.clampedWarning}</span>
            </p>
          )}

          {activeInScope && !activeComputation.isEffective && (
            <p className="meta" role="status" style={{ margin: 0, display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
              <IconInfoCircle size={16} aria-hidden="true" />
              <span>{ui.noCropNotice}</span>
            </p>
          )}

          {/* Key Dimension Stats */}
          <div className="pair">
            <div className="stat">
              <span className="meta">{ui.statBefore}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatTemplate(ui.dimsFormat, {
                  w: fmtDimValue(activeComputation.original.width, displayUnit, lang),
                  h: fmtDimValue(activeComputation.original.height, displayUnit, lang),
                  unit: displayUnitLabel,
                })}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statAfter}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatTemplate(ui.dimsFormat, {
                  w: fmtDimValue(
                    activeInScope ? activeComputation.cropped.width : activeComputation.original.width,
                    displayUnit,
                    lang,
                  ),
                  h: fmtDimValue(
                    activeInScope ? activeComputation.cropped.height : activeComputation.original.height,
                    displayUnit,
                    lang,
                  ),
                  unit: displayUnitLabel,
                })}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statAreaTrimmed}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatPercent(lang, activeInScope ? activeComputation.areaSavedFraction : 0)}
              </strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statPagesAffected}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatTemplate(ui.scopeFractionFormat, {
                  affected: formatNumber(lang, previewData.stats.affectedCount),
                  total: formatNumber(lang, previewData.stats.totalPages),
                })}
              </strong>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              disabled={!canExport}
              onClick={() => void handleCropDownload()}
            >
              <IconFileDownload size={18} aria-hidden="true" />
              {cropping ? ui.croppingProgress : ui.cropDownloadBtn}
            </button>
            <Copy text={summaryText} common={common}>
              {ui.copySummaryLabel}
            </Copy>
          </div>

          {!pdfBytes && (
            <p className="meta" style={{ margin: 0 }}>
              {ui.downloadDisabledNoFile}
            </p>
          )}

          {statusMessage && (
            <p
              className="meta"
              role="status"
              style={{
                margin: 0,
                color: '#047857',
                fontWeight: 600,
                display: 'flex',
                gap: '0.35rem',
                alignItems: 'center',
              }}
            >
              <IconCheck size={16} aria-hidden="true" />
              <span>{statusMessage}</span>
            </p>
          )}

          <p className="meta" style={{ margin: 0 }}>
            {ui.privacyNote}
          </p>
        </section>

        {/* Per-Page Breakdown Table */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>
              {formatTemplate(ui.breakdownTitle, { count: formatNumber(lang, previewData.stats.totalPages) })}
            </h2>
          </div>

          {previewData.summaries.length > MAX_BREAKDOWN_ROWS && (
            <p className="meta" style={{ margin: 0 }}>
              {formatTemplate(ui.breakdownCapNote, {
                shown: formatNumber(lang, MAX_BREAKDOWN_ROWS),
                total: formatNumber(lang, previewData.summaries.length),
              })}
            </p>
          )}

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colPage}</th>
                  <th>{ui.colStatus}</th>
                  <th>{ui.colBefore}</th>
                  <th>{ui.colAfter}</th>
                  <th>{ui.colTrim}</th>
                  <th>{ui.colSaved}</th>
                </tr>
              </thead>
              <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                {shownRows.map((row) => {
                  const statusLabel = !row.inScope
                    ? ui.statusSkipped
                    : row.clamped
                      ? ui.statusClamped
                      : row.mirrored
                        ? ui.statusMirrored
                        : ui.statusCropped;
                  const isActive = row.pageNumber === clampedPreviewPage;
                  return (
                    <tr
                      key={row.pageNumber}
                      onClick={() => setPreviewPage(row.pageNumber)}
                      style={{
                        cursor: 'pointer',
                        background: isActive ? 'rgba(5, 150, 105, 0.08)' : undefined,
                      }}
                    >
                      <td>
                        <strong>{formatNumber(lang, row.pageNumber)}</strong>
                      </td>
                      <td>{statusLabel}</td>
                      <td>
                        {formatTemplate(ui.dimsFormat, {
                          w: fmtDimValue(row.original.width, displayUnit, lang),
                          h: fmtDimValue(row.original.height, displayUnit, lang),
                          unit: displayUnitLabel,
                        })}
                      </td>
                      <td>
                        {formatTemplate(ui.dimsFormat, {
                          w: fmtDimValue(row.cropped.width, displayUnit, lang),
                          h: fmtDimValue(row.cropped.height, displayUnit, lang),
                          unit: displayUnitLabel,
                        })}
                      </td>
                      <td>
                        <code className="output" dir="ltr">
                          {formatTemplate(ui.trimTupleFormat, {
                            t: fmtDimValue(row.trimPt.top, displayUnit, lang),
                            r: fmtDimValue(row.trimPt.right, displayUnit, lang),
                            b: fmtDimValue(row.trimPt.bottom, displayUnit, lang),
                            l: fmtDimValue(row.trimPt.left, displayUnit, lang),
                          })}
                        </code>
                      </td>
                      <td>{formatPercent(lang, row.areaSavedFraction)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
