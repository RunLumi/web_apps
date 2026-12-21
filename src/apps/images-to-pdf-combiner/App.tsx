import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconArrowsExchange,
  IconArrowsShuffle,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconEye,
  IconFileTypePdf,
  IconLayoutGrid,
  IconPhoto,
  IconPhotoUp,
  IconPlus,
  IconRestore,
  IconRotate2,
  IconRotateClockwise2,
  IconShieldCheck,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  BACKGROUND_IDS,
  COMPRESSION_MODES,
  computePdfLayout,
  createDefaultConfig,
  DPI_OPTIONS,
  duplicateItem,
  formatTemplate,
  GRID_MODES,
  inferMimeFromFilename,
  isSupportedImageMime,
  MARGIN_PRESET_IDS,
  MARGIN_PRESETS_PT,
  MAX_CUSTOM_MARGIN_PT,
  MAX_FILE_BYTES,
  MAX_IMAGES,
  MAX_JPEG_QUALITY,
  MIN_CUSTOM_MARGIN_PT,
  MIN_JPEG_QUALITY,
  ORIENTATION_IDS,
  PAGE_SIZE_IDS,
  removeItem,
  reorderItems,
  reverseItems,
  rotateAngle,
  sanitizeOutputBasename,
  SCALE_MODE_IDS,
  sortItemsByFilename,
  SUPPORTED_MIME_TYPES,
  validateConfig,
  type BackgroundId,
  type CompressionMode,
  type DpiOption,
  type GridMode,
  type LayoutWarningCode,
  type MarginPresetId,
  type OrientationId,
  type PageSizeId,
  type PdfLayoutConfig,
  type PlannedPage,
  type ScaleModeId,
} from './layout';
import {
  buildCombinedPdf,
  createDemoImages,
  decodeImageDimensions,
  type LoadedImageItem,
} from './pdf';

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

function revokeUnreferencedUrls(
  previous: readonly LoadedImageItem[],
  next: readonly LoadedImageItem[],
): void {
  const keep = new Set(next.map((item) => item.previewUrl));
  const seen = new Set<string>();
  for (const item of previous) {
    if (!keep.has(item.previewUrl) && !seen.has(item.previewUrl)) {
      seen.add(item.previewUrl);
      URL.revokeObjectURL(item.previewUrl);
    }
  }
}

function getPageSizeLabel(id: PageSizeId, ui: Record<string, string>): string {
  switch (id) {
    case 'fit':
      return ui.pageSizeFit;
    case 'letter':
      return ui.pageSizeLetter;
    case 'a4':
      return ui.pageSizeA4;
    case 'a5':
      return ui.pageSizeA5;
    case 'legal':
      return ui.pageSizeLegal;
    case 'slide16x9':
      return ui.pageSizeSlide16x9;
    case 'square8':
      return ui.pageSizeSquare8;
  }
}

function getOrientationLabel(id: OrientationId, ui: Record<string, string>): string {
  switch (id) {
    case 'auto':
      return ui.orientationAuto;
    case 'portrait':
      return ui.orientationPortrait;
    case 'landscape':
      return ui.orientationLandscape;
  }
}

function getScaleModeLabel(id: ScaleModeId, ui: Record<string, string>): string {
  switch (id) {
    case 'contain':
      return ui.scaleContain;
    case 'cover':
      return ui.scaleCover;
    case 'original':
      return ui.scaleOriginal;
  }
}

function getMarginLabel(id: MarginPresetId, ui: Record<string, string>): string {
  switch (id) {
    case 'none':
      return ui.marginNone;
    case 'narrow':
      return ui.marginNarrow;
    case 'standard':
      return ui.marginStandard;
    case 'wide':
      return ui.marginWide;
    case 'custom':
      return ui.marginCustom;
  }
}

function getBackgroundLabel(id: BackgroundId, ui: Record<string, string>): string {
  return id === 'dark' ? ui.bgDark : ui.bgWhite;
}

function getGridLabel(mode: GridMode, ui: Record<string, string>): string {
  switch (mode) {
    case 1:
      return ui.grid1Up;
    case 2:
      return ui.grid2Up;
    case 4:
      return ui.grid4Up;
  }
}

function getCompressionLabel(mode: CompressionMode, ui: Record<string, string>): string {
  return mode === 'jpeg' ? ui.compressionJpeg : ui.compressionOriginal;
}

function getWarningMessage(
  code: LayoutWarningCode,
  count: number,
  ui: Record<string, string>,
): string {
  switch (code) {
    case 'margin_clamped':
      return formatTemplate(ui.warnMarginClamped, { count });
    case 'low_dpi':
      return formatTemplate(ui.warnLowDpi, { count });
    case 'clipped_image':
      return formatTemplate(ui.warnClippedImage, { count });
    case 'format_converted':
      return formatTemplate(ui.warnFormatConverted, { count });
  }
}

function formatPt(lang: AppProps['lang'], value: number, unit: string): string {
  return `${formatNumber(lang, value, { maximumFractionDigits: 1 })} ${unit}`;
}

function PagePreviewSvg({
  page,
  totalPages,
  background,
  showCaptions,
  showPageNumbers,
  previewUrlMap,
  clipPrefix,
  lang,
  ui,
}: {
  page: PlannedPage;
  totalPages: number;
  background: BackgroundId;
  showCaptions: boolean;
  showPageNumbers: boolean;
  previewUrlMap: Map<string, string>;
  clipPrefix: string;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const viewSize = 440;
  const pad = 42;
  const avail = viewSize - pad * 2;
  const scale = Math.min(avail / page.pageWidthPt, avail / page.pageHeightPt);
  const drawPageW = page.pageWidthPt * scale;
  const drawPageH = page.pageHeightPt * scale;
  const ox = (viewSize - drawPageW) / 2;
  const oy = (viewSize - drawPageH) / 2;

  const isDark = background === 'dark';
  const pageFill = isDark ? '#111827' : '#ffffff';
  const frameStroke = isDark ? '#374151' : '#cbd5e1';
  const marginStroke = isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(100, 116, 139, 0.42)';
  const labelFill = 'currentColor';
  const footerTextFill = isDark ? '#e5e7eb' : '#374151';

  const widthLabel = formatPt(lang, page.pageWidthPt, ui.unitPt);
  const heightLabel = formatPt(lang, page.pageHeightPt, ui.unitPt);
  const pageCounterText = formatTemplate(ui.pageCounterTemplate, {
    current: page.pageNumber,
    total: totalPages,
  });

  const ariaLabel = formatTemplate(ui.previewSvgAria, {
    page: page.pageNumber,
    total: totalPages,
    width: formatNumber(lang, page.pageWidthPt, { maximumFractionDigits: 0 }),
    height: formatNumber(lang, page.pageHeightPt, { maximumFractionDigits: 0 }),
    count: page.placements.length,
  });

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      style={{
        width: '100%',
        maxWidth: '460px',
        height: 'auto',
        display: 'block',
        marginInline: 'auto',
      }}
    >
      <defs>
        {page.placements.map((placement, idx) => {
          const clipId = `${clipPrefix}-p${page.pageNumber}-i${idx}`;
          return (
            <clipPath key={clipId} id={clipId}>
              <rect
                x={ox + placement.clipRect.x * scale}
                y={oy + placement.clipRect.y * scale}
                width={Math.max(0, placement.clipRect.w * scale)}
                height={Math.max(0, placement.clipRect.h * scale)}
              />
            </clipPath>
          );
        })}
      </defs>

      {/* Subtle page drop shadow */}
      <rect
        x={ox + 4}
        y={oy + 6}
        width={drawPageW}
        height={drawPageH}
        rx={2}
        fill="rgba(15, 23, 42, 0.14)"
      />

      {/* Page sheet */}
      <rect
        x={ox}
        y={oy}
        width={drawPageW}
        height={drawPageH}
        rx={2}
        fill={pageFill}
        stroke={frameStroke}
        strokeWidth={1.2}
      />

      {/* Margin / printable guide */}
      {page.marginPt > 0 && (
        <rect
          x={ox + page.contentRect.x * scale}
          y={oy + page.contentRect.y * scale}
          width={Math.max(0, page.contentRect.w * scale)}
          height={Math.max(0, page.contentRect.h * scale)}
          fill="none"
          stroke={marginStroke}
          strokeWidth={0.9}
          strokeDasharray="4 3"
        />
      )}

      {/* Placed images */}
      {page.placements.map((placement, idx) => {
        const clipId = `${clipPrefix}-p${page.pageNumber}-i${idx}`;
        const url = previewUrlMap.get(placement.imageId);
        const cx = ox + (placement.drawRect.x + placement.drawRect.w / 2) * scale;
        const cy = oy + (placement.drawRect.y + placement.drawRect.h / 2) * scale;
        const effDrawW = placement.drawRect.w * scale;
        const effDrawH = placement.drawRect.h * scale;
        const isQuarterTurn = placement.rotation === 90 || placement.rotation === 270;
        const imgW = isQuarterTurn ? effDrawH : effDrawW;
        const imgH = isQuarterTurn ? effDrawW : effDrawH;

        return (
          <g key={`${placement.imageId}-${idx}`}>
            {/* Cell outline when packing multiple images */}
            {page.placements.length > 1 && (
              <rect
                x={ox + placement.cellRect.x * scale}
                y={oy + placement.cellRect.y * scale}
                width={placement.cellRect.w * scale}
                height={placement.cellRect.h * scale}
                fill="none"
                stroke={marginStroke}
                strokeWidth={0.6}
                strokeDasharray="2 2"
              />
            )}

            <g clipPath={`url(#${clipId})`}>
              {url && (
                <image
                  href={url}
                  x={cx - imgW / 2}
                  y={cy - imgH / 2}
                  width={Math.max(1, imgW)}
                  height={Math.max(1, imgH)}
                  preserveAspectRatio="none"
                  transform={`rotate(${placement.rotation} ${cx} ${cy})`}
                />
              )}
            </g>

            {/* Clipped warning outline */}
            {placement.isClipped && (
              <rect
                x={ox + placement.clipRect.x * scale}
                y={oy + placement.clipRect.y * scale}
                width={Math.max(0, placement.clipRect.w * scale)}
                height={Math.max(0, placement.clipRect.h * scale)}
                fill="none"
                stroke="#d97706"
                strokeWidth={1.1}
                strokeDasharray="3 2"
              />
            )}

            {/* Caption strip */}
            {showCaptions && placement.captionRect && (
              <text
                x={ox + (placement.captionRect.x + placement.captionRect.w / 2) * scale}
                y={oy + (placement.captionRect.y + placement.captionRect.h * 0.72) * scale}
                textAnchor="middle"
                fontSize={Math.max(7.5, Math.min(10.5, 8.5 * scale + 3))}
                fill={footerTextFill}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {placement.captionText.length > 26
                  ? `${placement.captionText.slice(0, 24)}…`
                  : placement.captionText}
              </text>
            )}
          </g>
        );
      })}

      {/* Footer page number */}
      {showPageNumbers && page.footerRect && (
        <g>
          {page.marginPt >= 12 && (
            <line
              x1={ox + page.footerRect.x * scale}
              x2={ox + (page.footerRect.x + page.footerRect.w) * scale}
              y1={oy + (page.footerRect.y + 1) * scale}
              y2={oy + (page.footerRect.y + 1) * scale}
              stroke={marginStroke}
              strokeWidth={0.7}
              strokeDasharray="2 3"
            />
          )}
          <text
            x={ox + (page.footerRect.x + page.footerRect.w / 2) * scale}
            y={oy + (page.footerRect.y + page.footerRect.h * 0.74) * scale}
            textAnchor="middle"
            fontSize={Math.max(8, Math.min(11, 8.5 * scale + 3.5))}
            fill={footerTextFill}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {pageCounterText}
          </text>
        </g>
      )}

      {/* Top width dimension line */}
      <g opacity={0.7}>
        <line
          x1={ox}
          x2={ox + drawPageW}
          y1={oy - 14}
          y2={oy - 14}
          stroke={labelFill}
          strokeWidth={0.8}
        />
        <line x1={ox} x2={ox} y1={oy - 18} y2={oy - 10} stroke={labelFill} strokeWidth={0.8} />
        <line
          x1={ox + drawPageW}
          x2={ox + drawPageW}
          y1={oy - 18}
          y2={oy - 10}
          stroke={labelFill}
          strokeWidth={0.8}
        />
        <text
          x={ox + drawPageW / 2}
          y={oy - 21}
          textAnchor="middle"
          fontSize={10.5}
          fill={labelFill}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {widthLabel}
        </text>
      </g>

      {/* Side height dimension line */}
      <g opacity={0.7}>
        <line
          x1={ox - 14}
          x2={ox - 14}
          y1={oy}
          y2={oy + drawPageH}
          stroke={labelFill}
          strokeWidth={0.8}
        />
        <line x1={ox - 18} x2={ox - 10} y1={oy} y2={oy} stroke={labelFill} strokeWidth={0.8} />
        <line
          x1={ox - 18}
          x2={ox - 10}
          y1={oy + drawPageH}
          y2={oy + drawPageH}
          stroke={labelFill}
          strokeWidth={0.8}
        />
        <text
          x={ox - 21}
          y={oy + drawPageH / 2}
          textAnchor="middle"
          fontSize={10.5}
          fill={labelFill}
          transform={`rotate(-90 ${ox - 21} ${oy + drawPageH / 2})`}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {heightLabel}
        </text>
      </g>

      {/* Bottom margin badge */}
      <text
        x={ox + drawPageW / 2}
        y={oy + drawPageH + 22}
        textAnchor="middle"
        fontSize={10}
        fill={labelFill}
        opacity={0.72}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatTemplate(ui.previewMarginReadout, {
          margin: formatNumber(lang, page.marginPt, { maximumFractionDigits: 1 }),
          grid: `${page.gridCols}×${page.gridRows}`,
        })}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [items, setItems] = useState<LoadedImageItem[]>([]);
  const [config, setConfig] = useState<PdfLayoutConfig>(() => createDefaultConfig());
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [isFileDragging, setIsFileDragging] = useState<boolean>(false);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [lastExportBytes, setLastExportBytes] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<LoadedImageItem[]>([]);
  const seqRef = useRef<number>(1);
  const rawClipPrefix = useId();
  const clipPrefix = rawClipPrefix.replace(/[^a-zA-Z0-9_-]/g, '');

  itemsRef.current = items;

  const replaceItems = (next: LoadedImageItem[]) => {
    revokeUnreferencedUrls(itemsRef.current, next);
    itemsRef.current = next;
    setItems(next);
  };

  useEffect(() => {
    let active = true;
    createDemoImages('demo')
      .then((demos) => {
        if (!active) {
          for (const d of demos) URL.revokeObjectURL(d.previewUrl);
          return;
        }
        itemsRef.current = demos;
        setItems(demos);
        setIsInitializing(false);
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg(ui.errorDemoInit);
        setIsInitializing(false);
      });

    return () => {
      active = false;
      revokeUnreferencedUrls(itemsRef.current, []);
    };
  }, [ui.errorDemoInit]);

  const plan = useMemo(() => computePdfLayout(items, config), [items, config]);
  const validationIssues = useMemo(() => validateConfig(config), [config]);

  useEffect(() => {
    if (plan.pages.length === 0) {
      setActivePageIndex(0);
    } else if (activePageIndex >= plan.pages.length) {
      setActivePageIndex(plan.pages.length - 1);
    }
  }, [plan.pages.length, activePageIndex]);

  const previewUrlMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) map.set(item.id, item.previewUrl);
    return map;
  }, [items]);

  const currentPage = plan.pages[activePageIndex] ?? null;

  const updateConfig = <K extends keyof PdfLayoutConfig>(key: K, value: PdfLayoutConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setLastExportBytes(null);
  };

  const handleFilesAdded = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;
    setErrorMsg('');
    setStatusMsg('');

    const availableSlots = MAX_IMAGES - itemsRef.current.length;
    if (availableSlots <= 0) {
      setErrorMsg(formatTemplate(ui.errorMaxImages, { max: MAX_IMAGES }));
      return;
    }

    const accepted: LoadedImageItem[] = [];
    let skippedUnsupported = 0;
    let skippedTooLarge = 0;
    let skippedDecode = 0;
    let skippedLimit = 0;

    for (const file of incoming) {
      if (accepted.length >= availableSlots) {
        skippedLimit += 1;
        continue;
      }

      const detectedMime = isSupportedImageMime(file.type)
        ? file.type.toLowerCase()
        : inferMimeFromFilename(file.name);

      if (!isSupportedImageMime(detectedMime)) {
        skippedUnsupported += 1;
        continue;
      }

      if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
        skippedTooLarge += 1;
        continue;
      }

      try {
        const buffer = await file.arrayBuffer();
        const rawBytes = new Uint8Array(buffer);
        const decoded = await decodeImageDimensions(rawBytes, detectedMime);
        const id = `img-${seqRef.current++}`;
        accepted.push({
          id,
          filename: file.name || `${id}.png`,
          mimeType: detectedMime,
          sizeBytes: rawBytes.byteLength,
          widthPx: decoded.widthPx,
          heightPx: decoded.heightPx,
          rotation: 0,
          previewUrl: decoded.previewUrl,
          rawBytes,
        });
      } catch {
        skippedDecode += 1;
      }
    }

    if (accepted.length > 0) {
      replaceItems([...itemsRef.current, ...accepted]);
      setLastExportBytes(null);
      setStatusMsg(formatTemplate(ui.statusAddedImages, { count: accepted.length }));
    }

    const notes: string[] = [];
    if (skippedUnsupported > 0) {
      notes.push(formatTemplate(ui.errorUnsupportedFiles, { count: skippedUnsupported }));
    }
    if (skippedTooLarge > 0) {
      notes.push(formatTemplate(ui.errorTooLargeFiles, { count: skippedTooLarge }));
    }
    if (skippedDecode > 0) {
      notes.push(formatTemplate(ui.errorDecodeFiles, { count: skippedDecode }));
    }
    if (skippedLimit > 0) {
      notes.push(formatTemplate(ui.errorLimitSkipped, { count: skippedLimit, max: MAX_IMAGES }));
    }
    if (notes.length > 0) {
      setErrorMsg(notes.join(' '));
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
    replaceItems(reorderItems(itemsRef.current, from, to));
    setLastExportBytes(null);
  };

  const handleRotate = (index: number, delta: 90 | -90) => {
    const next = itemsRef.current.map((item, i) =>
      i === index ? { ...item, rotation: rotateAngle(item.rotation, delta) } : item,
    );
    replaceItems(next);
    setLastExportBytes(null);
  };

  const handleDuplicate = (index: number) => {
    if (itemsRef.current.length >= MAX_IMAGES) {
      setErrorMsg(formatTemplate(ui.errorMaxImages, { max: MAX_IMAGES }));
      return;
    }
    const newId = `img-${seqRef.current++}`;
    replaceItems(duplicateItem(itemsRef.current, index, newId));
    setLastExportBytes(null);
  };

  const handleRemove = (index: number) => {
    replaceItems(removeItem(itemsRef.current, index));
    setLastExportBytes(null);
  };

  const handleReverse = () => {
    replaceItems(reverseItems(itemsRef.current));
    setLastExportBytes(null);
  };

  const handleSortByName = () => {
    replaceItems(sortItemsByFilename(itemsRef.current));
    setLastExportBytes(null);
  };

  const handleResetDemos = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const demos = await createDemoImages(`demo-${seqRef.current++}`);
      replaceItems(demos);
      setActivePageIndex(0);
      setLastExportBytes(null);
      setStatusMsg(ui.statusDemosRestored);
    } catch {
      setErrorMsg(ui.errorDemoInit);
    }
  };

  const handleClearAll = () => {
    replaceItems([]);
    setActivePageIndex(0);
    setLastExportBytes(null);
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleExportPdf = async () => {
    setErrorMsg('');
    setStatusMsg('');
    if (items.length === 0) {
      setErrorMsg(ui.errorNoImagesToExport);
      return;
    }
    if (validationIssues.length > 0) {
      setErrorMsg(ui.errorFixSettings);
      return;
    }

    setIsExporting(true);
    try {
      const result = await buildCombinedPdf(items, config, {
        creatorApp: ui.pdfCreatorName,
        pageCounterTemplate: ui.pageCounterTemplate,
      });
      const basename = sanitizeOutputBasename(config.title, ui.defaultFilename);
      triggerPdfDownload(result.bytes, `${basename}.pdf`);
      setLastExportBytes(result.bytes.byteLength);
      setStatusMsg(
        formatTemplate(ui.statusExported, {
          pages: result.pageCount,
          size: formatBytes(lang, result.bytes.byteLength),
        }),
      );
    } catch {
      setErrorMsg(ui.errorExportFailed);
    } finally {
      setIsExporting(false);
    }
  };

  const savingsDisplay =
    plan.estimatedSavingsBytes > 0
      ? formatTemplate(ui.statSavingsValue, {
          percent: formatPercent(lang, Math.max(0, plan.estimatedSavingsRatio)),
        })
      : ui.statSavingsNone;

  const hasMarginError = validationIssues.some((i) => i.code === 'margin_range');

  return (
    <div className="stack">
      {/* Top KPI summary strip */}
      <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <div className="panel stat">
          <span className="meta">{ui.statImagesLabel}</span>
          <strong>
            {formatNumber(lang, plan.totalImages)} / {formatNumber(lang, MAX_IMAGES)}
          </strong>
          <span className="meta">
            {formatBytes(lang, plan.originalTotalBytes)}
          </span>
        </div>
        <div className="panel stat">
          <span className="meta">{ui.statPagesLabel}</span>
          <strong>{formatNumber(lang, plan.totalPages)}</strong>
          <span className="meta">{getGridLabel(config.gridMode, ui)}</span>
        </div>
        <div className="panel stat">
          <span className="meta">{ui.statEstSizeLabel}</span>
          <strong>{formatBytes(lang, plan.estimatedBytes)}</strong>
          <span className="meta">{savingsDisplay}</span>
        </div>
        <div className="panel stat">
          <span className="meta">{ui.statModeLabel}</span>
          <strong>{getPageSizeLabel(config.pageSize, ui)}</strong>
          <span className="meta">{getCompressionLabel(config.compressionMode, ui)}</span>
        </div>
      </div>

      {/* Privacy notice */}
      <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <IconShieldCheck size={18} aria-hidden />
        <span className="meta">{ui.privacyNote}</span>
      </div>

      {/* Status & Error alerts */}
      {errorMsg && (
        <div
          className="panel row"
          role="alert"
          style={{
            gap: '0.6rem',
            alignItems: 'flex-start',
            borderColor: '#dc2626',
            color: '#b91c1c',
          }}
        >
          <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && !errorMsg && (
        <div
          className="panel row"
          role="status"
          aria-live="polite"
          style={{ gap: '0.6rem', alignItems: 'center', borderColor: '#16a34a' }}
        >
          <IconCheck size={18} aria-hidden style={{ flexShrink: 0, color: '#16a34a' }} />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Main workspace: Controls / Queue left, Live Preview / Export right */}
      <div className="split">
        {/* Left column: Upload, Queue & Settings */}
        <div className="stack">
          {/* Upload Dropzone */}
          <div
            className="panel stack"
            onDragOver={(e) => {
              e.preventDefault();
              setIsFileDragging(true);
            }}
            onDragLeave={() => setIsFileDragging(false)}
            onDrop={handleDropzoneDrop}
            style={{
              borderStyle: 'dashed',
              borderWidth: '2px',
              borderColor: isFileDragging ? 'var(--accent, #2563eb)' : undefined,
              textAlign: 'center',
              alignItems: 'center',
              padding: '1.25rem',
            }}
          >
            <IconPhotoUp size={28} aria-hidden />
            <strong>{ui.dropzoneTitle}</strong>
            <span className="meta">
              {formatTemplate(ui.dropzoneHint, { max: MAX_IMAGES })}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept={SUPPORTED_MIME_TYPES.join(',')}
              multiple
              aria-label={ui.addImagesButton}
              style={{ display: 'none' }}
              onChange={handleFileInputChange}
            />
            <div className="actions" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={18} aria-hidden />
                {ui.addImagesButton}
              </button>
              <button type="button" className="btn" onClick={() => void handleResetDemos()}>
                <IconRestore size={18} aria-hidden />
                {ui.loadDemosButton}
              </button>
            </div>
          </div>

          {/* Image Queue */}
          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                <IconPhoto size={18} aria-hidden />
                <strong>{formatTemplate(ui.queueHeading, { count: items.length })}</strong>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={items.length < 2}
                  onClick={handleReverse}
                >
                  <IconArrowsExchange size={16} aria-hidden />
                  {ui.reverseOrderButton}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={items.length < 2}
                  onClick={handleSortByName}
                >
                  <IconArrowsShuffle size={16} aria-hidden />
                  {ui.sortFilenameButton}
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

            {isInitializing ? (
              <p className="meta">{ui.loadingDemos}</p>
            ) : items.length === 0 ? (
              <p className="meta">{ui.emptyQueueHint}</p>
            ) : (
              <div className="stack" style={{ gap: '0.55rem' }}>
                <span className="meta">{ui.reorderDragHint}</span>
                {items.map((item, idx) => {
                  const isDragging = dragIndex === idx;
                  const isDropTarget = dropTargetIndex === idx && dragIndex !== idx;
                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => {
                        setDragIndex(idx);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', String(idx));
                      }}
                      onDragOver={(e) => {
                        if (dragIndex !== null) {
                          e.preventDefault();
                          setDropTargetIndex(idx);
                        }
                      }}
                      onDragLeave={() => {
                        if (dropTargetIndex === idx) setDropTargetIndex(null);
                      }}
                      onDrop={(e) => {
                        if (dragIndex !== null) {
                          e.preventDefault();
                          handleMove(dragIndex, idx);
                        }
                        setDragIndex(null);
                        setDropTargetIndex(null);
                      }}
                      onDragEnd={() => {
                        setDragIndex(null);
                        setDropTargetIndex(null);
                      }}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: '0.65rem',
                        padding: '0.55rem 0.65rem',
                        borderRadius: '8px',
                        border: isDropTarget
                          ? '2px solid var(--accent, #2563eb)'
                          : '1px solid var(--border, rgba(148, 163, 184, 0.3))',
                        opacity: isDragging ? 0.5 : 1,
                        cursor: 'grab',
                      }}
                    >
                      <span
                        className="meta"
                        style={{
                          minWidth: '1.5rem',
                          fontVariantNumeric: 'tabular-nums',
                          fontWeight: 600,
                        }}
                      >
                        {idx + 1}
                      </span>
                      <img
                        src={item.previewUrl}
                        alt={item.filename}
                        width={46}
                        height={46}
                        style={{
                          width: '46px',
                          height: '46px',
                          objectFit: 'cover',
                          borderRadius: '4px',
                          border: '1px solid rgba(148,163,184,0.3)',
                          transform: `rotate(${item.rotation}deg)`,
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ flex: '1 1 130px', minWidth: 0 }}>
                        <div
                          dir="ltr"
                          style={{
                            fontWeight: 600,
                            fontSize: '0.9rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {item.filename}
                        </div>
                        <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatTemplate(ui.queueItemMeta, {
                            width: formatNumber(lang, item.widthPx),
                            height: formatNumber(lang, item.heightPx),
                            size: formatBytes(lang, item.sizeBytes),
                            rot: item.rotation,
                          })}
                        </div>
                      </div>
                      <div className="actions" style={{ gap: '0.25rem' }}>
                        <button
                          type="button"
                          className="btn"
                          aria-label={formatTemplate(ui.moveUpAria, { name: item.filename })}
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, idx - 1)}
                          style={{ padding: '0.35rem 0.5rem' }}
                        >
                          <IconArrowUp size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          aria-label={formatTemplate(ui.moveDownAria, { name: item.filename })}
                          disabled={idx === items.length - 1}
                          onClick={() => handleMove(idx, idx + 1)}
                          style={{ padding: '0.35rem 0.5rem' }}
                        >
                          <IconArrowDown size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          aria-label={formatTemplate(ui.rotateCcwAria, { name: item.filename })}
                          onClick={() => handleRotate(idx, -90)}
                          style={{ padding: '0.35rem 0.5rem' }}
                        >
                          <IconRotate2 size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          aria-label={formatTemplate(ui.rotateCwAria, { name: item.filename })}
                          onClick={() => handleRotate(idx, 90)}
                          style={{ padding: '0.35rem 0.5rem' }}
                        >
                          <IconRotateClockwise2 size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          aria-label={formatTemplate(ui.duplicateAria, { name: item.filename })}
                          disabled={items.length >= MAX_IMAGES}
                          onClick={() => handleDuplicate(idx)}
                          style={{ padding: '0.35rem 0.5rem' }}
                        >
                          <IconPlus size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          aria-label={formatTemplate(ui.removeAria, { name: item.filename })}
                          onClick={() => handleRemove(idx)}
                          style={{ padding: '0.35rem 0.5rem' }}
                        >
                          <IconTrash size={15} aria-hidden />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Page Setup */}
          <div className="panel stack">
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconLayoutGrid size={18} aria-hidden />
              <strong>{ui.pageSetupHeading}</strong>
            </div>

            <div className="pair">
              <label>
                {ui.pageSizeLabel}
                <select
                  value={config.pageSize}
                  onChange={(e) => updateConfig('pageSize', e.target.value as PageSizeId)}
                >
                  {PAGE_SIZE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {getPageSizeLabel(id, ui)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.orientationLabel}
                <select
                  value={config.orientation}
                  onChange={(e) => updateConfig('orientation', e.target.value as OrientationId)}
                >
                  {ORIENTATION_IDS.map((id) => (
                    <option key={id} value={id}>
                      {getOrientationLabel(id, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.scaleModeLabel}
                <select
                  value={config.scaleMode}
                  onChange={(e) => updateConfig('scaleMode', e.target.value as ScaleModeId)}
                >
                  {SCALE_MODE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {getScaleModeLabel(id, ui)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.gridModeLabel}
                <select
                  value={String(config.gridMode)}
                  onChange={(e) => updateConfig('gridMode', Number(e.target.value) as GridMode)}
                >
                  {GRID_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {getGridLabel(mode, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.marginPresetLabel}
                <select
                  value={config.marginPreset}
                  onChange={(e) => {
                    const next = e.target.value as MarginPresetId;
                    updateConfig('marginPreset', next);
                    if (next !== 'custom') {
                      updateConfig('customMarginPt', MARGIN_PRESETS_PT[next]);
                    }
                  }}
                >
                  {MARGIN_PRESET_IDS.map((id) => (
                    <option key={id} value={id}>
                      {getMarginLabel(id, ui)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.backgroundLabel}
                <select
                  value={config.background}
                  onChange={(e) => updateConfig('background', e.target.value as BackgroundId)}
                >
                  {BACKGROUND_IDS.map((id) => (
                    <option key={id} value={id}>
                      {getBackgroundLabel(id, ui)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {config.marginPreset === 'custom' && (
              <label>
                {formatTemplate(ui.customMarginLabel, {
                  min: MIN_CUSTOM_MARGIN_PT,
                  max: MAX_CUSTOM_MARGIN_PT,
                })}
                <input
                  type="number"
                  min={MIN_CUSTOM_MARGIN_PT}
                  max={MAX_CUSTOM_MARGIN_PT}
                  step={1}
                  aria-invalid={hasMarginError}
                  value={config.customMarginPt}
                  onChange={(e) => updateConfig('customMarginPt', Number(e.target.value))}
                />
                {hasMarginError && (
                  <span className="meta" role="alert" style={{ color: '#b91c1c' }}>
                    {formatTemplate(ui.errorMarginRange, {
                      min: MIN_CUSTOM_MARGIN_PT,
                      max: MAX_CUSTOM_MARGIN_PT,
                    })}
                  </span>
                )}
              </label>
            )}

            <div className="pair">
              <label className="row" style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.showPageNumbers}
                  onChange={(e) => updateConfig('showPageNumbers', e.target.checked)}
                  style={{ width: 'auto' }}
                />
                <span>{ui.showPageNumbersLabel}</span>
              </label>
              <label className="row" style={{ gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={config.showCaptions}
                  onChange={(e) => updateConfig('showCaptions', e.target.checked)}
                  style={{ width: 'auto' }}
                />
                <span>{ui.showCaptionsLabel}</span>
              </label>
            </div>
          </div>

          {/* Compression & Metadata */}
          <div className="panel stack">
            <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
              <IconAdjustments size={18} aria-hidden />
              <strong>{ui.optimizerHeading}</strong>
            </div>

            <div className="pair">
              <label>
                {ui.compressionModeLabel}
                <select
                  value={config.compressionMode}
                  onChange={(e) =>
                    updateConfig('compressionMode', e.target.value as CompressionMode)
                  }
                >
                  {COMPRESSION_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {getCompressionLabel(mode, ui)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.maxDpiLabel}
                <select
                  value={String(config.maxDpi)}
                  onChange={(e) => updateConfig('maxDpi', Number(e.target.value) as DpiOption)}
                >
                  {DPI_OPTIONS.map((dpi) => (
                    <option key={dpi} value={dpi}>
                      {formatTemplate(ui.dpiOptionLabel, { dpi })}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {config.compressionMode === 'jpeg' && (
              <Range
                label={ui.jpegQualityLabel}
                value={config.jpegQuality}
                min={MIN_JPEG_QUALITY}
                max={MAX_JPEG_QUALITY}
                step={1}
                unit="%"
                onChange={(val) => updateConfig('jpegQuality', val)}
              />
            )}

            <p className="meta">{ui.optimizerHint}</p>

            <div className="pair">
              <label>
                {ui.metaTitleLabel}
                <input
                  type="text"
                  maxLength={120}
                  placeholder={ui.metaTitlePlaceholder}
                  value={config.title}
                  onChange={(e) => updateConfig('title', e.target.value)}
                />
              </label>

              <label>
                {ui.metaAuthorLabel}
                <input
                  type="text"
                  maxLength={120}
                  placeholder={ui.metaAuthorPlaceholder}
                  value={config.author}
                  onChange={(e) => updateConfig('author', e.target.value)}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Right column: Scaled Preview SVG & Export */}
        <div className="stack">
          <div className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
                <IconEye size={18} aria-hidden />
                <strong>{ui.previewHeading}</strong>
              </div>
              {plan.totalPages > 1 && (
                <div className="actions" style={{ gap: '0.35rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.prevPageAria}
                    disabled={activePageIndex === 0}
                    onClick={() => setActivePageIndex((prev) => Math.max(0, prev - 1))}
                    style={{ padding: '0.3rem 0.5rem' }}
                  >
                    <IconChevronLeft size={16} aria-hidden />
                  </button>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatTemplate(ui.pageCounterTemplate, {
                      current: activePageIndex + 1,
                      total: plan.totalPages,
                    })}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    aria-label={ui.nextPageAria}
                    disabled={activePageIndex >= plan.totalPages - 1}
                    onClick={() =>
                      setActivePageIndex((prev) => Math.min(plan.totalPages - 1, prev + 1))
                    }
                    style={{ padding: '0.3rem 0.5rem' }}
                  >
                    <IconChevronRight size={16} aria-hidden />
                  </button>
                </div>
              )}
            </div>

            {currentPage ? (
              <>
                <PagePreviewSvg
                  page={currentPage}
                  totalPages={plan.totalPages}
                  background={config.background}
                  showCaptions={config.showCaptions}
                  showPageNumbers={config.showPageNumbers}
                  previewUrlMap={previewUrlMap}
                  clipPrefix={clipPrefix}
                  lang={lang}
                  ui={ui}
                />

                {plan.totalPages > 1 && (
                  <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                    {plan.pages.map((p, idx) => (
                      <button
                        key={p.pageNumber}
                        type="button"
                        className={idx === activePageIndex ? 'btn primary' : 'btn'}
                        onClick={() => setActivePageIndex(idx)}
                        style={{ padding: '0.25rem 0.65rem', fontSize: '0.85rem' }}
                      >
                        {formatTemplate(ui.pageChipLabel, { num: p.pageNumber })}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="meta" style={{ textAlign: 'center', padding: '2rem 0' }}>
                {ui.previewEmpty}
              </p>
            )}

            {/* Layout warnings */}
            {plan.warnings.length > 0 && (
              <div className="stack" style={{ gap: '0.35rem' }}>
                {plan.warnings.map((w) => (
                  <div
                    key={w.code}
                    className="row"
                    style={{ gap: '0.45rem', alignItems: 'center', color: '#b45309' }}
                  >
                    <IconAlertTriangle size={15} aria-hidden style={{ flexShrink: 0 }} />
                    <span className="meta" style={{ color: 'inherit' }}>
                      {getWarningMessage(w.code, w.count, ui)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Export action */}
            <div className="actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn primary"
                disabled={items.length === 0 || isExporting || validationIssues.length > 0}
                onClick={() => void handleExportPdf()}
              >
                <IconFileTypePdf size={18} aria-hidden />
                {isExporting ? ui.exportingButton : ui.exportPdfButton}
              </button>

              {lastExportBytes !== null && (
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  <IconDownload size={14} aria-hidden style={{ verticalAlign: 'middle', marginInlineEnd: '0.25rem' }} />
                  {formatTemplate(ui.lastExportReadout, {
                    size: formatBytes(lang, lastExportBytes),
                  })}
                </span>
              )}
            </div>
          </div>

          {/* Geometry summary table */}
          {plan.pages.length > 0 && (
            <div className="panel stack">
              <strong>{ui.geometryHeading}</strong>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colIndex}</th>
                      <th>{ui.colFile}</th>
                      <th>{ui.colPage}</th>
                      <th>{ui.colRotation}</th>
                      <th>{ui.colPlacement}</th>
                      <th>{ui.colDpi}</th>
                      <th>{ui.colEstSize}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.pages.flatMap((page) =>
                      page.placements.map((placement) => (
                        <tr
                          key={`${page.pageNumber}-${placement.queueIndex}`}
                          style={{
                            cursor: 'pointer',
                            fontWeight: page.pageNumber - 1 === activePageIndex ? 600 : undefined,
                          }}
                          onClick={() => setActivePageIndex(page.pageNumber - 1)}
                        >
                          <td>{formatNumber(lang, placement.queueIndex + 1)}</td>
                          <td dir="ltr" style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {placement.filename}
                          </td>
                          <td>{formatNumber(lang, page.pageNumber)}</td>
                          <td>{placement.rotation}°</td>
                          <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatNumber(lang, placement.drawRect.w, { maximumFractionDigits: 1 })} ×{' '}
                            {formatNumber(lang, placement.drawRect.h, { maximumFractionDigits: 1 })}{' '}
                            {ui.unitPt}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatNumber(lang, placement.effectiveDpi)}
                          </td>
                          <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {formatBytes(lang, placement.estimatedImageBytes)}
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
              <div className="meta">
                {common.download}:{' '}
                <code className="output" dir="ltr">
                  {sanitizeOutputBasename(config.title, ui.defaultFilename)}.pdf
                </code>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
