import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowBackUp,
  IconCalendar,
  IconCheck,
  IconCircleCheck,
  IconEdit,
  IconEraser,
  IconFileDownload,
  IconFileTypePdf,
  IconInfoCircle,
  IconPlus,
  IconSparkles,
  IconTrash,
  IconTypography,
  IconUpload,
} from '@tabler/icons-react';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  DEFAULT_DEMO_FILENAME,
  DEMO_AGREEMENT_GUIDES,
  INK_COLORS,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES_WARN,
  MAX_STAMP_ITEMS,
  MAX_STAMP_SCALE,
  MAX_STROKE_WIDTH,
  MIN_STAMP_SCALE,
  MIN_STROKE_WIDTH,
  SIGNATURE_FONT_STYLES,
  addStampItem,
  buildSignedOutputFilename,
  clamp,
  clampNormalizedPoint,
  clampStampScale,
  clampStrokeWidth,
  computeInitialsFromName,
  countStampsByKind,
  createStampItem,
  detectNonWinAnsiChars,
  filterStampsByPage,
  findDemoGuideForKind,
  fitImageAspectRatio,
  formatCoordPair,
  formatIsoDate,
  normalizedToPdfRect,
  nudgeStampItem,
  removeStampItem,
  roundTo,
  sanitizeOutputFilename,
  updateStampItem,
  type DemoFieldGuide,
  type InkColor,
  type PageSize,
  type SignatureFontStyle,
  type SignatureMode,
  type SignatureSlot,
  type StampItem,
  type StampKind,
} from './signPlacement';
import {
  PdfProcessingError,
  applyStampsToPdf,
  generateDemoAgreementPdf,
  inspectPdfPages,
  type RasterizedTextAsset,
} from './pdf';

type StrokePoint = { x: number; y: number };
type InkStroke = { points: StrokePoint[]; color: string; width: number };

type SignatureAsset = {
  pngBytes: Uint8Array;
  dataUrl: string;
  width: number;
  height: number;
  aspectRatio: number;
};

type LoadedPdfState = {
  bytes: Uint8Array;
  filename: string;
  pages: PageSize[];
  isDemo: boolean;
  hasSignatures: boolean;
  sizeBytes: number;
};

type DragState = {
  stampId: string;
  offsetXPct: number;
  offsetYPct: number;
};

const DRAW_CANVAS_W = 640;
const DRAW_CANVAS_H = 220;
const DEFAULT_A4_PAGE: PageSize = { widthPt: A4_WIDTH_PT, heightPt: A4_HEIGHT_PT };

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

function isAllowedImageFile(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (type === 'image/png' || type === 'image/jpeg' || type === 'image/webp') return true;
  return name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.webp');
}

function mapPdfError(err: unknown, ui: Record<string, string>): string {
  if (err instanceof PdfProcessingError) {
    if (err.code === 'encrypted') return ui.errorEncrypted;
    if (err.code === 'corrupt') return ui.errorCorrupt;
    if (err.code === 'invalidImage') return ui.errorInvalidImage;
    if (err.code === 'unsupportedChars') return ui.errorUnsupportedChars;
  }
  return ui.errorPdfFailed;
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

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function trimTransparentCanvas(source: HTMLCanvasElement, padding = 14): HTMLCanvasElement {
  const ctx = source.getContext('2d');
  if (!ctx) return source;
  const { width, height } = source;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 8) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return source;

  const cropX = Math.max(0, minX - padding);
  const cropY = Math.max(0, minY - padding);
  const cropW = Math.min(width - cropX, maxX - minX + 1 + padding * 2);
  const cropH = Math.min(height - cropY, maxY - minY + 1 + padding * 2);

  const trimmed = document.createElement('canvas');
  trimmed.width = Math.max(24, cropW);
  trimmed.height = Math.max(24, cropH);
  const tCtx = trimmed.getContext('2d');
  if (!tCtx) return source;
  tCtx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  return trimmed;
}

function canvasToSignatureAsset(canvas: HTMLCanvasElement): SignatureAsset {
  const trimmed = trimTransparentCanvas(canvas, 14);
  const dataUrl = trimmed.toDataURL('image/png');
  const pngBytes = dataUrlToUint8Array(dataUrl);
  return {
    pngBytes,
    dataUrl,
    width: trimmed.width,
    height: trimmed.height,
    aspectRatio: fitImageAspectRatio(trimmed.width, trimmed.height),
  };
}

function drawSmoothStroke(ctx: CanvasRenderingContext2D, stroke: InkStroke) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, stroke.width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i += 1) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

function renderTypedSignatureCanvas(
  text: string,
  styleId: SignatureFontStyle,
  color: string,
): HTMLCanvasElement {
  const style = SIGNATURE_FONT_STYLES.find((s) => s.id === styleId) ?? SIGNATURE_FONT_STYLES[0];
  const baseFontSize = Math.round(78 * style.sizeFactor);
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  const fontSpec = `${style.fontStyle} ${style.fontWeight} ${baseFontSize}px ${style.fontFamily}`;

  let textW = 360;
  if (mCtx) {
    mCtx.font = fontSpec;
    textW = Math.ceil(mCtx.measureText(text).width);
  }

  const canvas = document.createElement('canvas');
  canvas.width = clamp(textW + 96, 260, 1400);
  canvas.height = 176;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = fontSpec;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4);
  return canvas;
}

async function rasterizeUnicodeText(
  text: string,
  color: string,
  fontSizePt: number,
): Promise<RasterizedTextAsset | null> {
  const scale = 3.5;
  const pxSize = Math.max(24, Math.round(fontSizePt * scale));
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  const fontSpec = `400 ${pxSize}px system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;

  if (!mCtx) return null;
  mCtx.font = fontSpec;
  const textWidth = Math.ceil(mCtx.measureText(text).width);
  const padX = Math.round(pxSize * 0.35);
  const padY = Math.round(pxSize * 0.3);

  const canvas = document.createElement('canvas');
  canvas.width = clamp(textWidth + padX * 2, 48, 2200);
  canvas.height = Math.round(pxSize + padY * 2);

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = fontSpec;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const dataUrl = canvas.toDataURL('image/png');
  return {
    pngBytes: dataUrlToUint8Array(dataUrl),
    width: canvas.width,
    height: canvas.height,
  };
}

function getStampKindLabel(kind: StampKind, ui: Record<string, string>): string {
  switch (kind) {
    case 'signature':
      return ui.kindSignature;
    case 'initials':
      return ui.kindInitials;
    case 'text':
      return ui.kindText;
    case 'date':
      return ui.kindDate;
    case 'check':
    default:
      return ui.kindCheck;
  }
}

function getStyleLabel(styleId: SignatureFontStyle, ui: Record<string, string>): string {
  switch (styleId) {
    case 'script':
      return ui.styleScript;
    case 'calligraphy':
      return ui.styleCalligraphy;
    case 'serifItalic':
      return ui.styleSerifItalic;
    case 'editorial':
    default:
      return ui.styleEditorial;
  }
}

function getInkLabel(color: InkColor, ui: Record<string, string>): string {
  if (color === '#1d4ed8') return ui.inkColorBlue;
  if (color === '#15803d') return ui.inkColorGreen;
  return ui.inkColorNavy;
}

function getGuideLabel(key: DemoFieldGuide['key'], ui: Record<string, string>): string {
  switch (key) {
    case 'check':
      return ui.guideLabelCheck;
    case 'name':
      return ui.guideLabelName;
    case 'date':
      return ui.guideLabelDate;
    case 'signature':
      return ui.guideLabelSignature;
    case 'initials':
    default:
      return ui.guideLabelInitials;
  }
}

export default function App({ lang, ui }: AppProps) {
  const locale = getLocale(lang);
  const isRtl = locale.dir === 'rtl';

  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const pageSvgRef = useRef<SVGSVGElement | null>(null);
  const activeStrokeRef = useRef<InkStroke | null>(null);
  const stampCounterRef = useRef(1);

  // Signature Studio state
  const [sigMode, setSigMode] = useState<SignatureMode>('draw');
  const [activeSlot, setActiveSlot] = useState<SignatureSlot>('signature');
  const [inkColor, setInkColor] = useState<InkColor>(INK_COLORS[0]);
  const [strokeWidth, setStrokeWidth] = useState<number>(3.2);
  const [strokes, setStrokes] = useState<InkStroke[]>([]);
  const [typedText, setTypedText] = useState<string>('');
  const [fontStyle, setFontStyle] = useState<SignatureFontStyle>('script');
  const [studioStatus, setStudioStatus] = useState<string>('');
  const [studioError, setStudioError] = useState<string>('');

  const [signatureAsset, setSignatureAsset] = useState<SignatureAsset | null>(null);
  const [initialsAsset, setInitialsAsset] = useState<SignatureAsset | null>(null);

  // Source PDF state
  const [loadedPdf, setLoadedPdf] = useState<LoadedPdfState | null>(null);
  const [pdfLoading, setPdfLoading] = useState<boolean>(false);
  const [demoLoading, setDemoLoading] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string>('');
  const [pdfStatus, setPdfStatus] = useState<string>('');
  const [isDragOverPdf, setIsDragOverPdf] = useState<boolean>(false);

  // Placement & Visualizer state
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [placementKind, setPlacementKind] = useState<StampKind>('signature');
  const [stamps, setStamps] = useState<StampItem[]>([]);
  const [selectedStampId, setSelectedStampId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  // Export state
  const [outputFilename, setOutputFilename] = useState<string>('');
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string>('');
  const [exportStatus, setExportStatus] = useState<string>('');
  const [signedSizeBytes, setSignedSizeBytes] = useState<number | null>(null);

  const units = useMemo(
    () => ({ b: ui.unitBytes, kb: ui.unitKb, mb: ui.unitMb }),
    [ui.unitBytes, ui.unitKb, ui.unitMb],
  );

  const currentPages = loadedPdf?.pages ?? [DEFAULT_A4_PAGE];
  const safePageIndex = clamp(activePageIndex, 0, Math.max(0, currentPages.length - 1));
  const activePageSize = currentPages[safePageIndex] ?? DEFAULT_A4_PAGE;

  const pageStamps = useMemo(
    () => filterStampsByPage(stamps, safePageIndex),
    [stamps, safePageIndex],
  );
  const selectedStamp = useMemo(
    () => stamps.find((item) => item.id === selectedStampId) ?? null,
    [stamps, selectedStampId],
  );
  const stampCounts = useMemo(() => countStampsByKind(stamps), [stamps]);
  const showDemoGuides = Boolean(loadedPdf?.isDemo && safePageIndex === 0);

  const hasSignatureStamp = stampCounts.signature > 0;
  const hasMissingSignatureAsset = hasSignatureStamp && !signatureAsset;

  const resolvedOutputName = useMemo(
    () =>
      sanitizeOutputFilename(
        outputFilename || buildSignedOutputFilename(loadedPdf?.filename ?? DEFAULT_DEMO_FILENAME),
      ),
    [outputFilename, loadedPdf?.filename],
  );

  // Repaint Draw Canvas whenever strokes change
  const repaintDrawCanvas = useCallback((nextStrokes: readonly InkStroke[], liveStroke?: InkStroke | null) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, DRAW_CANVAS_W, DRAW_CANVAS_H);
    for (const stroke of nextStrokes) {
      drawSmoothStroke(ctx, stroke);
    }
    if (liveStroke) {
      drawSmoothStroke(ctx, liveStroke);
    }
  }, []);

  useEffect(() => {
    if (sigMode === 'draw') {
      repaintDrawCanvas(strokes, activeStrokeRef.current);
    }
  }, [sigMode, strokes, repaintDrawCanvas]);

  // Helper to store asset into Signature or Initials slot
  const commitAssetToSlot = useCallback(
    (slot: SignatureSlot, asset: SignatureAsset, statusMsg: string) => {
      if (slot === 'signature') {
        setSignatureAsset(asset);
        setStamps((prev) =>
          prev.map((item) =>
            item.kind === 'signature' ? { ...item, aspectRatio: asset.aspectRatio } : item,
          ),
        );
      } else {
        setInitialsAsset(asset);
        setStamps((prev) =>
          prev.map((item) =>
            item.kind === 'initials' ? { ...item, aspectRatio: asset.aspectRatio } : item,
          ),
        );
      }
      setStudioError('');
      setStudioStatus(statusMsg);
    },
    [],
  );

  // Pointer coordinates on drawing canvas
  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = DRAW_CANVAS_W / Math.max(1, rect.width);
    const scaleY = DRAW_CANVAS_H / Math.max(1, rect.height);
    return {
      x: clamp((e.clientX - rect.left) * scaleX, 0, DRAW_CANVAS_W),
      y: clamp((e.clientY - rect.top) * scaleY, 0, DRAW_CANVAS_H),
    };
  };

  const handleDrawPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    const stroke: InkStroke = {
      points: [pt],
      color: inkColor,
      width: strokeWidth,
    };
    activeStrokeRef.current = stroke;
    repaintDrawCanvas(strokes, stroke);
    setStudioError('');
  };

  const handleDrawPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const current = activeStrokeRef.current;
    if (!current) return;
    const pt = getCanvasPoint(e);
    const updated: InkStroke = {
      ...current,
      points: [...current.points, pt],
    };
    activeStrokeRef.current = updated;
    repaintDrawCanvas(strokes, updated);
  };

  const handleDrawPointerEnd = () => {
    const current = activeStrokeRef.current;
    if (!current) return;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, current]);
  };

  const handleUndoStroke = () => {
    setStrokes((prev) => prev.slice(0, -1));
    setStudioError('');
  };

  const handleClearDraw = () => {
    activeStrokeRef.current = null;
    setStrokes([]);
    repaintDrawCanvas([], null);
    setStudioError('');
    setStudioStatus('');
  };

  const handleSaveDrawnAsset = (slot: SignatureSlot) => {
    if (strokes.length === 0) {
      setStudioError(ui.drawEmptyError);
      setStudioStatus('');
      return;
    }
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const asset = canvasToSignatureAsset(canvas);
    const slotLabel = slot === 'signature' ? ui.slotSignature : ui.slotInitials;
    commitAssetToSlot(
      slot,
      asset,
      formatTemplate(ui.drawSavedStatus, {
        slot: slotLabel,
        width: asset.width,
        height: asset.height,
      }),
    );
  };

  const handleSaveTypedAsset = (slot: SignatureSlot) => {
    const cleaned = typedText.trim();
    if (!cleaned) {
      setStudioError(ui.typeEmptyError);
      setStudioStatus('');
      return;
    }
    const canvas = renderTypedSignatureCanvas(cleaned, fontStyle, inkColor);
    const asset = canvasToSignatureAsset(canvas);
    const slotLabel = slot === 'signature' ? ui.slotSignature : ui.slotInitials;
    commitAssetToSlot(
      slot,
      asset,
      formatTemplate(ui.typeSavedStatus, {
        slot: slotLabel,
        width: asset.width,
        height: asset.height,
      }),
    );
  };

  const handleUploadImageFile = async (file: File) => {
    setStudioError('');
    setStudioStatus('');

    if (!isAllowedImageFile(file)) {
      setStudioError(ui.uploadInvalidTypeError);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setStudioError(ui.uploadTooLargeError);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode'));
        el.src = objectUrl;
      });

      const maxDim = 960;
      const ratio = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
      let targetW = img.naturalWidth || 320;
      let targetH = img.naturalHeight || 120;
      if (targetW > maxDim || targetH > maxDim) {
        if (targetW >= targetH) {
          targetW = maxDim;
          targetH = Math.max(16, Math.round(maxDim / ratio));
        } else {
          targetH = maxDim;
          targetW = Math.max(16, Math.round(maxDim * ratio));
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setStudioError(ui.uploadReadError);
        return;
      }
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const asset = canvasToSignatureAsset(canvas);
      const slotLabel = activeSlot === 'signature' ? ui.slotSignature : ui.slotInitials;
      commitAssetToSlot(
        activeSlot,
        asset,
        formatTemplate(ui.uploadSavedStatus, {
          slot: slotLabel,
          width: asset.width,
          height: asset.height,
          size: formatFileSize(file.size, locale.code, units),
        }),
      );
    } catch {
      setStudioError(ui.uploadReadError);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const handleImageInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await handleUploadImageFile(file);
  };

  // Source PDF loading
  const handleLoadPdfFile = async (file: File) => {
    setPdfError('');
    setPdfStatus('');
    setExportError('');
    setExportStatus('');
    setSignedSizeBytes(null);

    if (!isLikelyPdfFile(file)) {
      setPdfError(ui.errorNotPdf);
      return;
    }

    setPdfLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const info = await inspectPdfPages(bytes);
      setLoadedPdf({
        bytes,
        filename: file.name,
        pages: info.pages.length > 0 ? info.pages : [DEFAULT_A4_PAGE],
        isDemo: false,
        hasSignatures: info.hasSignatures,
        sizeBytes: bytes.byteLength,
      });
      setActivePageIndex(0);
      setOutputFilename(buildSignedOutputFilename(file.name));
      setPdfStatus(
        formatTemplate(ui.pdfLoadedStatus, {
          filename: file.name,
          pages: formatNumber(lang, info.pageCount),
        }),
      );
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setPdfLoading(false);
    }
  };

  const handlePdfInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await handleLoadPdfFile(file);
  };

  const handlePdfDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverPdf(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await handleLoadPdfFile(file);
  };

  const handleLoadDemoAgreement = async () => {
    setPdfError('');
    setPdfStatus('');
    setExportError('');
    setExportStatus('');
    setSignedSizeBytes(null);
    setDemoLoading(true);
    try {
      const demo = await generateDemoAgreementPdf();
      setLoadedPdf({
        bytes: demo.bytes,
        filename: demo.filename,
        pages: demo.pages,
        isDemo: true,
        hasSignatures: false,
        sizeBytes: demo.bytes.byteLength,
      });
      setActivePageIndex(0);
      setOutputFilename(buildSignedOutputFilename(demo.filename));
      setPdfStatus(formatTemplate(ui.demoLoadedStatus, { filename: demo.filename }));
    } catch (err) {
      setPdfError(mapPdfError(err, ui));
    } finally {
      setDemoLoading(false);
    }
  };

  const handleRemovePdf = () => {
    setLoadedPdf(null);
    setPdfError('');
    setPdfStatus('');
    setExportError('');
    setExportStatus('');
    setSignedSizeBytes(null);
    setActivePageIndex(0);
    setOutputFilename('');
  };

  // Stamp placement helpers
  const nextStampId = () => {
    const id = `stamp-${stampCounterRef.current}`;
    stampCounterRef.current += 1;
    return id;
  };

  const addStampAt = (kind: StampKind, xPct: number, yPct: number) => {
    if (stamps.length >= MAX_STAMP_ITEMS) {
      setExportError(formatTemplate(ui.stampLimitReached, { max: MAX_STAMP_ITEMS }));
      return;
    }

    const activeAsset = kind === 'signature' ? signatureAsset : kind === 'initials' ? initialsAsset : null;
    const defaultText =
      kind === 'date'
        ? formatIsoDate()
        : kind === 'text'
          ? typedText.trim() || ui.stampTextPlaceholder
          : undefined;

    const item = createStampItem(kind, safePageIndex, nextStampId(), {
      xPct,
      yPct,
      color: inkColor,
      text: defaultText,
      aspectRatio: activeAsset?.aspectRatio,
    });

    setStamps((prev) => addStampItem(prev, item));
    setSelectedStampId(item.id);
    setExportError('');
  };

  const handleQuickAddStamp = (kind: StampKind) => {
    setPlacementKind(kind);
    const guide = showDemoGuides ? findDemoGuideForKind(kind) : undefined;
    if (guide) {
      addStampAt(kind, guide.xPct, guide.yPct);
      return;
    }
    const offset = (stamps.length % 5) * 0.04;
    addStampAt(kind, clamp(0.5 + offset - 0.08, 0.15, 0.85), clamp(0.5 + offset - 0.08, 0.15, 0.85));
  };

  const handleAutoFillDemoSlots = () => {
    const today = formatIsoDate();
    const signerName = typedText.trim() || '';
    const nextList: StampItem[] = [];

    for (const guide of DEMO_AGREEMENT_GUIDES) {
      if (guide.kind === 'signature' && !signatureAsset) continue;
      if (guide.kind === 'initials' && !initialsAsset && !signatureAsset) continue;
      const asset =
        guide.kind === 'signature'
          ? signatureAsset
          : guide.kind === 'initials'
            ? (initialsAsset ?? signatureAsset)
            : null;
      const textVal =
        guide.kind === 'date'
          ? today
          : guide.kind === 'text'
            ? signerName || computeInitialsFromName(ui.guideLabelName) || ui.guideLabelName
            : undefined;

      nextList.push(
        createStampItem(guide.kind, 0, nextStampId(), {
          xPct: guide.xPct,
          yPct: guide.yPct,
          color: inkColor,
          text: textVal,
          aspectRatio: asset?.aspectRatio,
        }),
      );
    }

    if (nextList.length > 0) {
      setStamps(nextList);
      setSelectedStampId(nextList[0].id);
      setActivePageIndex(0);
      setExportError('');
    }
  };

  const getNormalizedSvgPoint = (clientX: number, clientY: number) => {
    const svg = pageSvgRef.current;
    if (!svg) return { xPct: 0.5, yPct: 0.5 };
    const rect = svg.getBoundingClientRect();
    return clampNormalizedPoint(
      (clientX - rect.left) / Math.max(1, rect.width),
      (clientY - rect.top) / Math.max(1, rect.height),
    );
  };

  const handleSvgPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.target !== e.currentTarget) {
      const targetEl = e.target as Element;
      const isBg = targetEl.getAttribute('data-role') === 'page-bg';
      const guideKey = targetEl.getAttribute('data-guide-kind') as StampKind | null;
      if (guideKey) {
        const guide = DEMO_AGREEMENT_GUIDES.find((g) => g.kind === guideKey);
        if (guide) {
          addStampAt(guide.kind, guide.xPct, guide.yPct);
        }
        return;
      }
      if (!isBg) return;
    }
    const norm = getNormalizedSvgPoint(e.clientX, e.clientY);
    addStampAt(placementKind, norm.xPct, norm.yPct);
  };

  const handleStampPointerDown = (e: ReactPointerEvent<SVGGElement>, stamp: StampItem) => {
    e.stopPropagation();
    const norm = getNormalizedSvgPoint(e.clientX, e.clientY);
    setSelectedStampId(stamp.id);
    setDragState({
      stampId: stamp.id,
      offsetXPct: stamp.xPct - norm.xPct,
      offsetYPct: stamp.yPct - norm.yPct,
    });
    pageSvgRef.current?.setPointerCapture(e.pointerId);
  };

  const handleSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const norm = getNormalizedSvgPoint(e.clientX, e.clientY);
    const nextPt = clampNormalizedPoint(
      norm.xPct + dragState.offsetXPct,
      norm.yPct + dragState.offsetYPct,
    );
    setStamps((prev) =>
      updateStampItem(prev, dragState.stampId, {
        xPct: nextPt.xPct,
        yPct: nextPt.yPct,
      }),
    );
  };

  const handleSvgPointerUp = () => {
    if (dragState) setDragState(null);
  };

  // Export signed PDF
  const handleExportSignedPdf = async () => {
    if (!loadedPdf || stamps.length === 0) return;
    setExportError('');
    setExportStatus('');

    if (hasMissingSignatureAsset) {
      setExportError(ui.missingSigAlert);
      return;
    }

    setExporting(true);
    try {
      const result = await applyStampsToPdf(loadedPdf.bytes, stamps, {
        signatureBytes: signatureAsset?.pngBytes,
        signatureMime: 'image/png',
        initialsBytes: initialsAsset?.pngBytes,
        initialsMime: 'image/png',
        textRasterizer: rasterizeUnicodeText,
      });

      setSignedSizeBytes(result.afterBytes);
      triggerBlobDownload(result.bytes, resolvedOutputName, 'application/pdf');
      const mainMsg = formatTemplate(ui.exportSuccessStatus, {
        filename: resolvedOutputName,
        count: formatNumber(lang, result.appliedCount),
      });
      const skipMsg =
        result.skippedCount > 0
          ? ` ${formatTemplate(ui.exportSkippedNote, { count: formatNumber(lang, result.skippedCount) })}`
          : '';
      setExportStatus(mainMsg + skipMsg);
    } catch (err) {
      setExportError(mapPdfError(err, ui));
    } finally {
      setExporting(false);
    }
  };

  const selectedPdfRect = useMemo(() => {
    if (!selectedStamp) return null;
    const targetSize = currentPages[selectedStamp.pageIndex] ?? DEFAULT_A4_PAGE;
    return normalizedToPdfRect(selectedStamp, targetSize);
  }, [selectedStamp, currentPages]);

  const activeStyleSpec =
    SIGNATURE_FONT_STYLES.find((s) => s.id === fontStyle) ?? SIGNATURE_FONT_STYLES[0];

  const canExport = Boolean(loadedPdf && stamps.length > 0 && !exporting);

  const selectedSizeLabel = loadedPdf
    ? formatFileSize(loadedPdf.sizeBytes, locale.code, units)
    : ui.emptyDash;
  const signedSizeLabel =
    signedSizeBytes !== null
      ? formatFileSize(signedSizeBytes, locale.code, units)
      : ui.sizePending;

  return (
    <div className="stack" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Legal Honesty Banner */}
      <div
        className="panel"
        style={{
          borderInlineStart: '4px solid var(--accent, #1d4ed8)',
          background: 'var(--surface-alt, rgba(29, 78, 216, 0.05))',
        }}
      >
        <div className="row" style={{ gap: '0.6rem', alignItems: 'flex-start', justifyContent: 'flex-start' }}>
          <IconInfoCircle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
          <div className="stack" style={{ gap: '0.25rem' }}>
            <strong>{ui.legalNoteTitle}</strong>
            <span className="meta">{ui.legalNoteBody}</span>
          </div>
        </div>
      </div>

      {/* Main Responsive Split Studio */}
      <div className="split">
        {/* LEFT COLUMN: Signature Studio + Source PDF + Stamp Adder */}
        <div className="stack">
          {/* 1. Signature Studio */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconEdit size={18} aria-hidden />
                  {ui.studioTitle}
                </h2>
                <p className="meta" style={{ margin: '0.2rem 0 0' }}>
                  {ui.studioSubtitle}
                </p>
              </div>
            </div>

            {/* Active target slot selector (Signature vs Initials) */}
            <div className="pair" style={{ gap: '0.5rem' }}>
              <button
                type="button"
                className={activeSlot === 'signature' ? 'btn primary' : 'btn'}
                onClick={() => setActiveSlot('signature')}
              >
                {signatureAsset ? <IconCircleCheck size={16} aria-hidden /> : <IconEdit size={16} aria-hidden />}
                <span>
                  {ui.slotSignature} — {signatureAsset ? ui.slotReady : ui.slotEmpty}
                </span>
              </button>
              <button
                type="button"
                className={activeSlot === 'initials' ? 'btn primary' : 'btn'}
                onClick={() => setActiveSlot('initials')}
              >
                {initialsAsset ? <IconCircleCheck size={16} aria-hidden /> : <IconEdit size={16} aria-hidden />}
                <span>
                  {ui.slotInitials} — {initialsAsset ? ui.slotReady : ui.slotEmpty}
                </span>
              </button>
            </div>

            {/* Saved Signature / Initials mini previews */}
            {(signatureAsset || initialsAsset) && (
              <div className="pair" style={{ gap: '0.5rem' }}>
                <div
                  className="stat"
                  style={{
                    minHeight: '3.2rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                  }}
                >
                  <span className="meta">{ui.slotSignature}</span>
                  {signatureAsset ? (
                    <img
                      src={signatureAsset.dataUrl}
                      alt={ui.slotSignature}
                      style={{ maxHeight: '28px', maxWidth: '120px', objectFit: 'contain' }}
                    />
                  ) : (
                    <span className="meta">{ui.slotEmpty}</span>
                  )}
                </div>
                <div
                  className="stat"
                  style={{
                    minHeight: '3.2rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                  }}
                >
                  <span className="meta">{ui.slotInitials}</span>
                  {initialsAsset ? (
                    <img
                      src={initialsAsset.dataUrl}
                      alt={ui.slotInitials}
                      style={{ maxHeight: '28px', maxWidth: '80px', objectFit: 'contain' }}
                    />
                  ) : (
                    <span className="meta">{ui.slotEmpty}</span>
                  )}
                </div>
              </div>
            )}

            {/* Mode Tabs: Draw / Type / Upload */}
            <div className="actions" role="tablist" aria-label={ui.studioTitle} style={{ gap: '0.4rem' }}>
              <button
                type="button"
                role="tab"
                aria-selected={sigMode === 'draw'}
                className={sigMode === 'draw' ? 'btn primary' : 'btn'}
                onClick={() => {
                  setSigMode('draw');
                  setStudioError('');
                }}
              >
                <IconEdit size={16} aria-hidden />
                {ui.tabDraw}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sigMode === 'type'}
                className={sigMode === 'type' ? 'btn primary' : 'btn'}
                onClick={() => {
                  setSigMode('type');
                  setStudioError('');
                }}
              >
                <IconTypography size={16} aria-hidden />
                {ui.tabType}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sigMode === 'upload'}
                className={sigMode === 'upload' ? 'btn primary' : 'btn'}
                onClick={() => {
                  setSigMode('upload');
                  setStudioError('');
                }}
              >
                <IconUpload size={16} aria-hidden />
                {ui.tabUpload}
              </button>
            </div>

            {/* Ink color swatches (shared by Draw & Type) */}
            {sigMode !== 'upload' && (
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                <span className="meta">{ui.inkColorLabel}</span>
                <div className="actions" style={{ gap: '0.45rem' }}>
                  {INK_COLORS.map((swatch) => {
                    const selected = inkColor === swatch;
                    return (
                      <button
                        key={swatch}
                        type="button"
                        aria-label={getInkLabel(swatch, ui)}
                        aria-pressed={selected}
                        onClick={() => setInkColor(swatch)}
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '999px',
                          border: selected ? '3px solid var(--accent, #2563eb)' : '2px solid rgba(100,116,139,0.45)',
                          backgroundColor: swatch,
                          cursor: 'pointer',
                          padding: 0,
                          boxShadow: selected ? '0 0 0 2px #fff inset' : 'none',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 1: DRAW */}
            {sigMode === 'draw' && (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <label className="range">
                  <span className="row">
                    <span>{ui.strokeWidthLabel}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, strokeWidth, { maximumFractionDigits: 1 })} px
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={MIN_STROKE_WIDTH}
                    max={MAX_STROKE_WIDTH}
                    step={0.1}
                    value={strokeWidth}
                    aria-label={ui.strokeWidthLabel}
                    onChange={(e) => setStrokeWidth(clampStrokeWidth(Number(e.target.value)))}
                  />
                </label>

                <div
                  style={{
                    border: '1.5px dashed rgba(100, 116, 139, 0.5)',
                    borderRadius: '10px',
                    backgroundColor: '#ffffff',
                    overflow: 'hidden',
                    position: 'relative',
                  }}
                >
                  <canvas
                    ref={drawCanvasRef}
                    width={DRAW_CANVAS_W}
                    height={DRAW_CANVAS_H}
                    aria-label={ui.drawPadAria}
                    onPointerDown={handleDrawPointerDown}
                    onPointerMove={handleDrawPointerMove}
                    onPointerUp={handleDrawPointerEnd}
                    onPointerCancel={handleDrawPointerEnd}
                    style={{
                      width: '100%',
                      height: '150px',
                      display: 'block',
                      touchAction: 'none',
                      cursor: 'crosshair',
                    }}
                  />
                </div>
                <span className="meta">{ui.drawPadHint}</span>

                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={handleUndoStroke}
                    disabled={strokes.length === 0}
                  >
                    <IconArrowBackUp size={16} aria-hidden />
                    {ui.drawUndo}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={handleClearDraw}
                    disabled={strokes.length === 0}
                  >
                    <IconEraser size={16} aria-hidden />
                    {ui.drawClear}
                  </button>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => handleSaveDrawnAsset(activeSlot)}
                  >
                    <IconCheck size={16} aria-hidden />
                    {activeSlot === 'signature' ? ui.applySignatureBtn : ui.applyInitialsBtn}
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: TYPE */}
            {sigMode === 'type' && (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <label className="stack" style={{ gap: '0.3rem' }}>
                  <span className="meta">{ui.typeTextLabel}</span>
                  <input
                    type="text"
                    value={typedText}
                    placeholder={ui.typeTextPlaceholder}
                    onChange={(e) => {
                      setTypedText(e.target.value);
                      setStudioError('');
                    }}
                    maxLength={80}
                  />
                </label>

                <div className="stack" style={{ gap: '0.35rem' }}>
                  <span className="meta">{ui.typeStyleLabel}</span>
                  <div className="pair" style={{ gap: '0.45rem' }}>
                    {SIGNATURE_FONT_STYLES.map((styleSpec) => {
                      const active = styleSpec.id === fontStyle;
                      return (
                        <button
                          key={styleSpec.id}
                          type="button"
                          aria-pressed={active}
                          className={active ? 'btn primary' : 'btn'}
                          onClick={() => setFontStyle(styleSpec.id)}
                          style={{
                            justifyContent: 'flex-start',
                            padding: '0.55rem 0.7rem',
                            textAlign: 'start',
                          }}
                        >
                          <span style={{ fontSize: '0.82rem' }}>{getStyleLabel(styleSpec.id, ui)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live typography preview */}
                <div
                  aria-label={ui.typePreviewAria}
                  style={{
                    minHeight: '92px',
                    borderRadius: '10px',
                    border: '1.5px dashed rgba(100, 116, 139, 0.45)',
                    backgroundColor: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0.75rem 1rem',
                    overflow: 'hidden',
                  }}
                >
                  <span
                    style={{
                      fontFamily: activeStyleSpec.fontFamily,
                      fontStyle: activeStyleSpec.fontStyle,
                      fontWeight: activeStyleSpec.fontWeight,
                      fontSize: `clamp(1.6rem, 4vw, ${roundTo(2.4 * activeStyleSpec.sizeFactor, 2)}rem)`,
                      color: inkColor,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      maxWidth: '100%',
                    }}
                  >
                    {typedText.trim() || ui.typeTextPlaceholder}
                  </span>
                </div>

                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => handleSaveTypedAsset(activeSlot)}
                  >
                    <IconCheck size={16} aria-hidden />
                    {activeSlot === 'signature' ? ui.applySignatureBtn : ui.applyInitialsBtn}
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: UPLOAD */}
            {sigMode === 'upload' && (
              <div className="stack" style={{ gap: '0.6rem' }}>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageInputChange}
                  style={{ display: 'none' }}
                />
                <div
                  style={{
                    border: '1.5px dashed rgba(100, 116, 139, 0.5)',
                    borderRadius: '10px',
                    padding: '1.1rem',
                    textAlign: 'center',
                  }}
                  className="stack"
                >
                  <strong>{ui.uploadLabel}</strong>
                  <span className="meta">{ui.uploadHint}</span>
                  <div>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => imageInputRef.current?.click()}
                    >
                      <IconUpload size={16} aria-hidden />
                      {ui.chooseImageBtn}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {studioError && (
              <div role="alert" className="row" style={{ gap: '0.45rem', color: '#b91c1c', justifyContent: 'flex-start' }}>
                <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{studioError}</span>
              </div>
            )}
            {studioStatus && !studioError && (
              <div role="status" className="row" style={{ gap: '0.45rem', color: '#15803d', justifyContent: 'flex-start' }}>
                <IconCircleCheck size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{studioStatus}</span>
              </div>
            )}
          </section>

          {/* 2. Source PDF Document */}
          <section className="panel stack">
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconFileTypePdf size={18} aria-hidden />
              {ui.sourceSectionTitle}
            </h2>

            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handlePdfInputChange}
              style={{ display: 'none' }}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOverPdf(true);
              }}
              onDragLeave={() => setIsDragOverPdf(false)}
              onDrop={handlePdfDrop}
              style={{
                border: isDragOverPdf
                  ? '2px solid var(--accent, #2563eb)'
                  : '1.5px dashed rgba(100, 116, 139, 0.5)',
                borderRadius: '10px',
                padding: '1rem',
                backgroundColor: isDragOverPdf ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
              }}
              className="stack"
            >
              <div>
                <strong>{loadedPdf ? loadedPdf.filename : ui.pdfDropLabel}</strong>
                <p className="meta" style={{ margin: '0.2rem 0 0' }}>
                  {loadedPdf
                    ? `${formatTemplate(ui.metaPages, { count: formatNumber(lang, loadedPdf.pages.length) })} · ${selectedSizeLabel} · ${formatTemplate(
                        ui.metaDimensions,
                        {
                          w: formatNumber(lang, Math.round(activePageSize.widthPt)),
                          h: formatNumber(lang, Math.round(activePageSize.heightPt)),
                        },
                      )}`
                    : ui.pdfDropHint}
                </p>
              </div>

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={pdfLoading || demoLoading}
                  onClick={() => pdfInputRef.current?.click()}
                >
                  <IconUpload size={16} aria-hidden />
                  {pdfLoading ? ui.readingPdf : ui.choosePdfBtn}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={pdfLoading || demoLoading}
                  onClick={handleLoadDemoAgreement}
                >
                  <IconSparkles size={16} aria-hidden />
                  {demoLoading ? ui.generatingDemo : ui.loadDemoBtn}
                </button>
                {loadedPdf && (
                  <button type="button" className="btn" onClick={handleRemovePdf}>
                    <IconTrash size={16} aria-hidden />
                    {ui.removePdfBtn}
                  </button>
                )}
              </div>
            </div>

            {loadedPdf && loadedPdf.sizeBytes >= MAX_PDF_BYTES_WARN && (
              <div role="alert" className="row" style={{ gap: '0.45rem', color: '#b45309', justifyContent: 'flex-start' }}>
                <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{ui.largeFileWarning}</span>
              </div>
            )}

            {loadedPdf?.hasSignatures && (
              <div
                role="alert"
                className="panel"
                style={{
                  borderColor: 'rgba(217, 119, 6, 0.5)',
                  background: 'rgba(245, 158, 11, 0.08)',
                }}
              >
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <strong>{ui.existingSigWarningTitle}</strong>
                  <span className="meta">{ui.existingSigWarningBody}</span>
                </div>
              </div>
            )}

            {pdfError && (
              <div role="alert" className="row" style={{ gap: '0.45rem', color: '#b91c1c', justifyContent: 'flex-start' }}>
                <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{pdfError}</span>
              </div>
            )}
            {pdfStatus && !pdfError && (
              <div role="status" className="row" style={{ gap: '0.45rem', color: '#15803d', justifyContent: 'flex-start' }}>
                <IconCircleCheck size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{pdfStatus}</span>
              </div>
            )}
          </section>

          {/* 3. Add & Configure Stamps */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconPlus size={18} aria-hidden />
                {ui.addSectionTitle}
              </h2>
              {showDemoGuides && (
                <button type="button" className="btn" onClick={handleAutoFillDemoSlots}>
                  <IconSparkles size={15} aria-hidden />
                  {ui.quickFillDemoBtn}
                </button>
              )}
            </div>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {(
                [
                  { kind: 'signature', label: ui.kindSignature, icon: IconEdit },
                  { kind: 'initials', label: ui.kindInitials, icon: IconEdit },
                  { kind: 'text', label: ui.kindText, icon: IconTypography },
                  { kind: 'date', label: ui.kindDate, icon: IconCalendar },
                  { kind: 'check', label: ui.kindCheck, icon: IconCheck },
                ] as const
              ).map(({ kind, label, icon: Icon }) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={placementKind === kind}
                  className={placementKind === kind ? 'btn primary' : 'btn'}
                  onClick={() => handleQuickAddStamp(kind)}
                >
                  <Icon size={15} aria-hidden />
                  {label}
                </button>
              ))}
            </div>

            {/* Active Stamp Inspector */}
            <div className="stack" style={{ borderTop: '1px solid rgba(100,116,139,0.22)', paddingTop: '0.75rem', gap: '0.6rem' }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <IconAdjustments size={16} aria-hidden />
                  {ui.activeStampTitle}
                </strong>
                {selectedStamp && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setStamps((prev) => removeStampItem(prev, selectedStamp.id));
                      setSelectedStampId(null);
                    }}
                  >
                    <IconTrash size={15} aria-hidden />
                    {ui.deleteStampBtn}
                  </button>
                )}
              </div>

              {!selectedStamp ? (
                <p className="meta" style={{ margin: 0 }}>
                  {ui.noStampSelected}
                </p>
              ) : (
                <div className="stack" style={{ gap: '0.55rem' }}>
                  {(selectedStamp.kind === 'text' || selectedStamp.kind === 'date') && (
                    <label className="stack" style={{ gap: '0.25rem' }}>
                      <span className="meta">
                        {selectedStamp.kind === 'date' ? ui.stampDateLabel : ui.stampTextLabel}
                      </span>
                      <input
                        type={selectedStamp.kind === 'date' ? 'date' : 'text'}
                        value={selectedStamp.text ?? ''}
                        placeholder={ui.stampTextPlaceholder}
                        onChange={(e) =>
                          setStamps((prev) =>
                            updateStampItem(prev, selectedStamp.id, { text: e.target.value }),
                          )
                        }
                      />
                      {selectedStamp.text && detectNonWinAnsiChars(selectedStamp.text) && (
                        <span className="meta" style={{ color: '#0369a1' }}>
                          {ui.nonWinAnsiHint}
                        </span>
                      )}
                    </label>
                  )}

                  <label className="range">
                    <span className="row">
                      <span>{ui.stampScaleLabel}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, selectedStamp.scale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={MIN_STAMP_SCALE}
                      max={MAX_STAMP_SCALE}
                      step={0.05}
                      value={selectedStamp.scale}
                      aria-label={ui.stampScaleLabel}
                      onChange={(e) =>
                        setStamps((prev) =>
                          updateStampItem(prev, selectedStamp.id, {
                            scale: clampStampScale(Number(e.target.value)),
                          }),
                        )
                      }
                    />
                  </label>

                  <div className="pair" style={{ gap: '0.6rem' }}>
                    <label className="range">
                      <span className="row">
                        <span>{ui.stampPosXLabel}</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatPercent(lang, selectedStamp.xPct)}
                        </strong>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(selectedStamp.xPct * 100)}
                        aria-label={ui.stampPosXLabel}
                        onChange={(e) =>
                          setStamps((prev) =>
                            updateStampItem(prev, selectedStamp.id, {
                              xPct: Number(e.target.value) / 100,
                            }),
                          )
                        }
                      />
                    </label>
                    <label className="range">
                      <span className="row">
                        <span>{ui.stampPosYLabel}</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatPercent(lang, selectedStamp.yPct)}
                        </strong>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(selectedStamp.yPct * 100)}
                        aria-label={ui.stampPosYLabel}
                        onChange={(e) =>
                          setStamps((prev) =>
                            updateStampItem(prev, selectedStamp.id, {
                              yPct: Number(e.target.value) / 100,
                            }),
                          )
                        }
                      />
                    </label>
                  </div>

                  {/* Quick Nudge buttons */}
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setStamps((prev) => nudgeStampItem(prev, selectedStamp.id, 0, -0.02))}
                    >
                      {ui.nudgeUp}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setStamps((prev) => nudgeStampItem(prev, selectedStamp.id, 0, 0.02))}
                    >
                      {ui.nudgeDown}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setStamps((prev) => nudgeStampItem(prev, selectedStamp.id, -0.02, 0))}
                    >
                      {ui.nudgeLeft}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setStamps((prev) => nudgeStampItem(prev, selectedStamp.id, 0.02, 0))}
                    >
                      {ui.nudgeRight}
                    </button>
                  </div>

                  {selectedPdfRect && (
                    <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {formatTemplate(ui.stampPagePdfCoords, {
                        x: formatNumber(lang, selectedPdfRect.x, { maximumFractionDigits: 1 }),
                        y: formatNumber(lang, selectedPdfRect.y, { maximumFractionDigits: 1 }),
                        w: formatNumber(lang, selectedPdfRect.width, { maximumFractionDigits: 1 }),
                        h: formatNumber(lang, selectedPdfRect.height, { maximumFractionDigits: 1 }),
                      })}
                    </span>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Interactive Page Coordinate Visualizer + Export */}
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{ui.visualizerTitle}</h2>
                <p className="meta" style={{ margin: '0.15rem 0 0' }}>
                  {loadedPdf ? ui.visualizerHint : ui.visualizerNoPdfHint}
                </p>
              </div>
              {currentPages.length > 1 && (
                <div className="actions" style={{ gap: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn"
                    disabled={safePageIndex <= 0}
                    onClick={() => setActivePageIndex((prev) => Math.max(0, prev - 1))}
                  >
                    {ui.prevPageBtn}
                  </button>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums', padding: '0 0.35rem' }}>
                    {ui.pageLabel} {formatNumber(lang, safePageIndex + 1)} / {formatNumber(lang, currentPages.length)}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    disabled={safePageIndex >= currentPages.length - 1}
                    onClick={() => setActivePageIndex((prev) => Math.min(currentPages.length - 1, prev + 1))}
                  >
                    {ui.nextPageBtn}
                  </button>
                </div>
              )}
            </div>

            {/* Interactive SVG Page Coordinate Canvas */}
            <div
              style={{
                borderRadius: '10px',
                border: '1px solid rgba(100, 116, 139, 0.35)',
                background: 'rgba(148, 163, 184, 0.14)',
                padding: '0.75rem',
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <svg
                ref={pageSvgRef}
                role="img"
                aria-label={formatTemplate(ui.visualizerAriaLabel, {
                  page: safePageIndex + 1,
                  total: currentPages.length,
                })}
                viewBox={`0 0 ${activePageSize.widthPt} ${activePageSize.heightPt}`}
                onPointerDown={handleSvgPointerDown}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerCancel={handleSvgPointerUp}
                style={{
                  width: '100%',
                  maxWidth: '490px',
                  height: 'auto',
                  display: 'block',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 10px 26px rgba(15, 23, 42, 0.12)',
                  borderRadius: '4px',
                  cursor: dragState ? 'grabbing' : 'crosshair',
                  touchAction: 'none',
                  direction: 'ltr',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {/* Page background */}
                <rect
                  data-role="page-bg"
                  x={0}
                  y={0}
                  width={activePageSize.widthPt}
                  height={activePageSize.heightPt}
                  fill="#ffffff"
                />

                {/* Subtle ruled margin frame */}
                <rect
                  x={36}
                  y={36}
                  width={Math.max(40, activePageSize.widthPt - 72)}
                  height={Math.max(40, activePageSize.heightPt - 72)}
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth={1}
                  strokeDasharray="6 4"
                  pointerEvents="none"
                />

                {/* Page header bar skeleton so empty pages feel tangible */}
                <rect
                  x={56}
                  y={56}
                  width={Math.min(180, activePageSize.widthPt * 0.35)}
                  height={10}
                  rx={3}
                  fill={showDemoGuides ? '#0f57a3' : '#cbd5e1'}
                  pointerEvents="none"
                />
                {!showDemoGuides && (
                  <>
                    <rect x={56} y={84} width={activePageSize.widthPt - 112} height={6} rx={3} fill="#e2e8f0" pointerEvents="none" />
                    <rect x={56} y={102} width={(activePageSize.widthPt - 112) * 0.85} height={6} rx={3} fill="#e2e8f0" pointerEvents="none" />
                    <rect x={56} y={120} width={(activePageSize.widthPt - 112) * 0.92} height={6} rx={3} fill="#e2e8f0" pointerEvents="none" />
                  </>
                )}

                {/* Subtle Demo Agreement guide slots */}
                {showDemoGuides &&
                  DEMO_AGREEMENT_GUIDES.map((guide) => {
                    const gW = guide.widthPct * activePageSize.widthPt;
                    const gH = guide.heightPct * activePageSize.heightPt;
                    const gX = guide.xPct * activePageSize.widthPt - gW / 2;
                    const gY = guide.yPct * activePageSize.heightPt - gH / 2;
                    return (
                      <g key={guide.id} style={{ cursor: 'pointer' }}>
                        <rect
                          data-guide-kind={guide.kind}
                          x={gX}
                          y={gY}
                          width={gW}
                          height={gH}
                          rx={3}
                          fill="rgba(29, 78, 216, 0.06)"
                          stroke="#2563eb"
                          strokeWidth={1.25}
                          strokeDasharray="5 3"
                        />
                        <text
                          x={guide.kind === 'check' ? gX + gW + 8 : gX + 6}
                          y={guide.kind === 'check' ? gY + gH * 0.72 : gY - 6}
                          fontSize={10.5}
                          fontWeight={600}
                          fill="#1e40af"
                          pointerEvents="none"
                        >
                          {getGuideLabel(guide.key, ui)}
                        </text>
                      </g>
                    );
                  })}

                {/* Placed stamps */}
                {pageStamps.map((stamp) => {
                  const pdfRect = normalizedToPdfRect(stamp, activePageSize);
                  const svgX = pdfRect.x;
                  const svgY = activePageSize.heightPt - pdfRect.y - pdfRect.height;
                  const isSelected = stamp.id === selectedStampId;
                  const imgHref =
                    stamp.kind === 'signature'
                      ? signatureAsset?.dataUrl
                      : stamp.kind === 'initials'
                        ? (initialsAsset?.dataUrl ?? signatureAsset?.dataUrl)
                        : undefined;

                  return (
                    <g
                      key={stamp.id}
                      onPointerDown={(e) => handleStampPointerDown(e, stamp)}
                      style={{ cursor: dragState?.stampId === stamp.id ? 'grabbing' : 'grab' }}
                    >
                      <rect
                        x={svgX}
                        y={svgY}
                        width={pdfRect.width}
                        height={pdfRect.height}
                        rx={3}
                        fill={isSelected ? 'rgba(37, 99, 235, 0.12)' : 'rgba(241, 245, 249, 0.35)'}
                        stroke={isSelected ? '#2563eb' : '#64748b'}
                        strokeWidth={isSelected ? 2 : 0.9}
                        strokeDasharray={isSelected ? 'none' : '4 2'}
                      />

                      {imgHref ? (
                        <image
                          href={imgHref}
                          x={svgX + 2}
                          y={svgY + 2}
                          width={Math.max(4, pdfRect.width - 4)}
                          height={Math.max(4, pdfRect.height - 4)}
                          preserveAspectRatio="xMidYMid meet"
                          pointerEvents="none"
                        />
                      ) : stamp.kind === 'check' ? (
                        <text
                          x={svgX + pdfRect.width / 2}
                          y={svgY + pdfRect.height * 0.78}
                          textAnchor="middle"
                          fontSize={Math.max(12, pdfRect.height * 0.8)}
                          fontWeight={700}
                          fill={stamp.color}
                          pointerEvents="none"
                        >
                          {ui.checkSymbol}
                        </text>
                      ) : (
                        <text
                          x={svgX + pdfRect.width / 2}
                          y={svgY + pdfRect.height / 2 + 4}
                          textAnchor="middle"
                          fontSize={Math.max(9, Math.min(20, pdfRect.height * 0.56))}
                          fill={stamp.color}
                          pointerEvents="none"
                        >
                          {stamp.kind === 'signature'
                            ? ui.kindSignature
                            : stamp.kind === 'initials'
                              ? ui.kindInitials
                              : (stamp.text ?? '').slice(0, 32)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {hasMissingSignatureAsset && (
              <div role="alert" className="row" style={{ gap: '0.45rem', color: '#b45309', justifyContent: 'flex-start' }}>
                <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{ui.missingSigAlert}</span>
              </div>
            )}
          </section>

          {/* Export Signed PDF Card */}
          <section className="panel stack">
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconFileDownload size={18} aria-hidden />
              {ui.exportTitle}
            </h2>

            <div className="pair" style={{ gap: '0.5rem' }}>
              <div className="stat">
                <span className="meta">{ui.statStamps}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(lang, stamps.length)}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statSignatures}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, stampCounts.signature + stampCounts.initials)}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statSizeBefore}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{selectedSizeLabel}</strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.statSizeAfter}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{signedSizeLabel}</strong>
              </div>
            </div>

            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.outputFilenameLabel}</span>
              <input
                type="text"
                value={outputFilename}
                placeholder={ui.outputFilenamePlaceholder}
                onChange={(e) => setOutputFilename(e.target.value)}
                dir="ltr"
              />
              <span className="meta">
                {ui.savedAsLabel}: <code dir="ltr">{resolvedOutputName}</code>
              </span>
            </label>

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!canExport}
                onClick={handleExportSignedPdf}
              >
                <IconFileDownload size={17} aria-hidden />
                {exporting ? ui.exportingBtn : ui.signDownloadBtn}
              </button>
              {stamps.length > 0 && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setStamps([]);
                    setSelectedStampId(null);
                  }}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clearAllStampsBtn}
                </button>
              )}
            </div>

            {!loadedPdf && <span className="meta">{ui.exportDisabledNoPdf}</span>}
            {loadedPdf && stamps.length === 0 && <span className="meta">{ui.exportDisabledNoStamps}</span>}

            {exportError && (
              <div role="alert" className="row" style={{ gap: '0.45rem', color: '#b91c1c', justifyContent: 'flex-start' }}>
                <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{exportError}</span>
              </div>
            )}
            {exportStatus && !exportError && (
              <div role="status" className="row" style={{ gap: '0.45rem', color: '#15803d', justifyContent: 'flex-start' }}>
                <IconCircleCheck size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span>{exportStatus}</span>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Placed Items Summary Table */}
      <section className="panel stack">
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.placedListTitle}</h2>
        {stamps.length === 0 ? (
          <p className="meta" style={{ margin: 0 }}>
            {ui.emptyTableNote}
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colKind}</th>
                  <th>{ui.colPage}</th>
                  <th>{ui.colCoords}</th>
                  <th>{ui.colScale}</th>
                  <th>{ui.colValue}</th>
                  <th>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {stamps.map((stamp) => {
                  const content =
                    stamp.kind === 'check'
                      ? ui.checkSymbol
                      : stamp.kind === 'text' || stamp.kind === 'date'
                        ? (stamp.text?.trim() || ui.emptyDash)
                        : ui.emptyDash;
                  return (
                    <tr
                      key={stamp.id}
                      style={{
                        background:
                          stamp.id === selectedStampId ? 'rgba(37, 99, 235, 0.08)' : undefined,
                      }}
                    >
                      <td>{getStampKindLabel(stamp.kind, ui)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, stamp.pageIndex + 1)}
                      </td>
                      <td style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                        {formatCoordPair(stamp.xPct, stamp.yPct)}
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {formatNumber(lang, stamp.scale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×
                      </td>
                      <td>{content}</td>
                      <td>
                        <div className="actions" style={{ gap: '0.35rem' }}>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => {
                              setSelectedStampId(stamp.id);
                              setActivePageIndex(stamp.pageIndex);
                            }}
                          >
                            {ui.selectStampBtn}
                          </button>
                          <button
                            type="button"
                            className="btn"
                            aria-label={ui.deleteStampBtn}
                            onClick={() => {
                              setStamps((prev) => removeStampItem(prev, stamp.id));
                              if (selectedStampId === stamp.id) setSelectedStampId(null);
                            }}
                          >
                            <IconTrash size={14} aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
