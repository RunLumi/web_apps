import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCheck,
  IconDownload,
  IconEye,
  IconFileDownload,
  IconInfoCircle,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
  IconStack2,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildOutputFilename,
  buildStoredZip,
  buildZipFilename,
  computeBatchSummary,
  computeSizeDelta,
  computeTargetDimensions,
  deduplicateFilenames,
  DEFAULT_SETTINGS,
  detectInputFormatLabel,
  FORMAT_EXT,
  FORMAT_MIME,
  FORMAT_ORDER,
  getMattePresetId,
  isSupportedInputMimeOrName,
  MATTE_PRESET_ORDER,
  MATTE_PRESETS,
  normalizeHexColor,
  RESIZE_MODE_ORDER,
  sniffAvifHeader,
  validateSettings,
  type BatchItemStatsInput,
  type ConversionSettings,
  type MattePresetId,
  type OutputFormat,
  type QueueItemStatus,
  type ResizeMode,
  type SettingsErrorCode,
} from './avifConvert';

type PreviewBackdrop = 'checker' | 'white' | 'dark';

type QueueItem = {
  id: string;
  file: File;
  name: string;
  formatLabel: string;
  isAnimatedAvif: boolean;
  inputBytes: number;
  width: number;
  height: number;
  originalUrl: string;
  status: QueueItemStatus;
  outputBlob?: Blob;
  outputUrl?: string;
  outputBytes?: number;
  outputWidth?: number;
  outputHeight?: number;
  outputFormat?: OutputFormat;
  outputMatteColor?: string;
  formatFallback?: boolean;
  errorKey?: 'decodeError' | 'encodeError';
};

type RejectedEntry = {
  name: string;
  reasonKey: 'rejectedUnsupported' | 'rejectedTooLarge' | 'rejectedQueueLimit';
};

const FORMAT_UI_KEYS: Record<OutputFormat, { label: string; hint: string }> = {
  png: { label: 'formatPng', hint: 'formatPngHint' },
  jpeg: { label: 'formatJpeg', hint: 'formatJpegHint' },
  webp: { label: 'formatWebp', hint: 'formatWebpHint' },
};

const RESIZE_UI_KEYS: Record<ResizeMode, string> = {
  original: 'resizeOriginal',
  'max-width': 'resizeMaxWidth',
  'max-height': 'resizeMaxHeight',
  'bounding-box': 'resizeBoundingBox',
  scale: 'resizeScale',
};

const MATTE_UI_KEYS: Record<MattePresetId, string> = {
  white: 'matteWhite',
  black: 'matteBlack',
  'light-gray': 'matteLightGray',
  custom: 'matteCustom',
};

const ERROR_UI_KEYS: Record<SettingsErrorCode, string> = {
  'quality-range': 'errQualityRange',
  'matte-hex': 'errMatteHex',
  'max-width-range': 'errMaxWidthRange',
  'max-height-range': 'errMaxHeightRange',
  'scale-range': 'errScaleRange',
  'prefix-length': 'errPrefixLength',
  'suffix-length': 'errSuffixLength',
};

const BACKDROP_UI_KEYS: Record<PreviewBackdrop, string> = {
  checker: 'previewBgChecker',
  white: 'previewBgWhite',
  dark: 'previewBgDark',
};

const BACKDROP_ORDER: readonly PreviewBackdrop[] = ['checker', 'white', 'dark'];

const CHECKER_STYLE: CSSProperties = {
  backgroundColor: '#f8fafc',
  backgroundImage:
    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), ' +
    'linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), ' +
    'linear-gradient(45deg, transparent 75%, #cbd5e1 75%), ' +
    'linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
  backgroundSize: '12px 12px',
  backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
};

function getBackdropStyle(backdrop: PreviewBackdrop): CSSProperties {
  if (backdrop === 'white') return { backgroundColor: '#ffffff' };
  if (backdrop === 'dark') return { backgroundColor: '#0f172a' };
  return CHECKER_STYLE;
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `img-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function fmtAbsPct(lang: AppProps['lang'], deltaBytes: number, inputBytes: number): string {
  if (inputBytes <= 0 || deltaBytes === 0) return formatPercent(lang, 0);
  const absFraction = Math.abs(deltaBytes) / inputBytes;
  return formatNumber(lang, absFraction, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function fmtSignedPct(lang: AppProps['lang'], deltaBytes: number, inputBytes: number): string {
  if (inputBytes <= 0 || deltaBytes === 0) return formatPercent(lang, 0);
  const formatted = fmtAbsPct(lang, deltaBytes, inputBytes);
  return deltaBytes < 0 ? `-${formatted}` : `+${formatted}`;
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function settingsFingerprint(settings: ConversionSettings): string {
  return JSON.stringify({
    format: settings.format,
    quality: settings.format === 'png' ? 'lossless' : settings.quality,
    matteColor: settings.format === 'jpeg' ? settings.matteColor.toUpperCase() : '',
    resize: settings.resize,
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode-failed'));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    } catch {
      resolve(null);
    }
  });
}

async function renderDemoSampleFile(kind: 'horizon' | 'emblem' | 'swatches'): Promise<File> {
  const canvas = document.createElement('canvas');
  let baseName = 'horizon-card';

  if (kind === 'horizon') {
    canvas.width = 960;
    canvas.height = 600;
    baseName = 'horizon-card';
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 960, 600);

      // Soft outer shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.roundRect(72, 68, 824, 472, 42);
      ctx.fill();

      // Main card clip
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(64, 56, 824, 472, 40);
      ctx.clip();

      // Sky gradient
      const sky = ctx.createLinearGradient(64, 56, 888, 528);
      sky.addColorStop(0, '#0ea5e9');
      sky.addColorStop(0.52, '#6366f1');
      sky.addColorStop(1, '#f43f5e');
      ctx.fillStyle = sky;
      ctx.fillRect(64, 56, 824, 472);

      // Glowing sun disc
      const sun = ctx.createRadialGradient(690, 195, 16, 690, 195, 118);
      sun.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      sun.addColorStop(0.5, 'rgba(253, 224, 71, 0.7)');
      sun.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(690, 195, 118, 0, Math.PI * 2);
      ctx.fill();

      // Layered geometric mountain ridges
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.moveTo(64, 420);
      ctx.lineTo(250, 260);
      ctx.lineTo(445, 370);
      ctx.lineTo(645, 235);
      ctx.lineTo(888, 390);
      ctx.lineTo(888, 528);
      ctx.lineTo(64, 528);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.beginPath();
      ctx.moveTo(64, 465);
      ctx.lineTo(310, 315);
      ctx.lineTo(540, 425);
      ctx.lineTo(755, 310);
      ctx.lineTo(888, 430);
      ctx.lineTo(888, 528);
      ctx.lineTo(64, 528);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      // Subtle glossy border
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(64, 56, 824, 472, 40);
      ctx.stroke();
    }
  } else if (kind === 'emblem') {
    canvas.width = 640;
    canvas.height = 640;
    baseName = 'brand-emblem';
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 640, 640);

      // Translucent outer aura
      const aura = ctx.createRadialGradient(320, 320, 90, 320, 320, 270);
      aura.addColorStop(0, 'rgba(20, 184, 166, 0.42)');
      aura.addColorStop(1, 'rgba(20, 184, 166, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(320, 320, 270, 0, Math.PI * 2);
      ctx.fill();

      // Outer ring
      const ring = ctx.createLinearGradient(120, 120, 520, 520);
      ring.addColorStop(0, '#0d9488');
      ring.addColorStop(0.5, '#2563eb');
      ring.addColorStop(1, '#7c3aed');
      ctx.fillStyle = ring;
      ctx.beginPath();
      ctx.arc(320, 320, 198, 0, Math.PI * 2);
      ctx.fill();

      // Inner translucent disc
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(320, 320, 154, 0, Math.PI * 2);
      ctx.fill();

      // Stylized hexagon mark
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        const px = 320 + Math.cos(angle) * 98;
        const py = 320 + Math.sin(angle) * 98;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(320, 320, 38, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    canvas.width = 720;
    canvas.height = 540;
    baseName = 'alpha-swatches';
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 720, 540);
      const discs: Array<{ x: number; y: number; r: number; color: string; alpha: number }> = [
        { x: 250, y: 215, r: 125, color: '#2563eb', alpha: 0.8 },
        { x: 470, y: 215, r: 125, color: '#ec4899', alpha: 0.72 },
        { x: 360, y: 345, r: 125, color: '#14b8a6', alpha: 0.76 },
      ];
      for (const disc of discs) {
        ctx.save();
        ctx.globalAlpha = disc.alpha;
        ctx.fillStyle = disc.color;
        ctx.beginPath();
        ctx.arc(disc.x, disc.y, disc.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(disc.x, disc.y, disc.r - 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  let blob = await canvasToBlob(canvas, 'image/avif', 0.85);
  let mime = 'image/avif';
  let ext = 'avif';

  if (!blob || blob.type !== 'image/avif') {
    blob = await canvasToBlob(canvas, 'image/webp', 0.9);
    mime = 'image/webp';
    ext = 'webp';
  }
  if (!blob || blob.type !== mime) {
    blob = await canvasToBlob(canvas, 'image/png');
    mime = 'image/png';
    ext = 'png';
  }
  if (!blob) {
    throw new Error('sample-generation-failed');
  }
  return new File([blob], `${baseName}.${ext}`, { type: mime, lastModified: Date.now() });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}

function SummaryComparisonSvg({
  lang,
  inputBytes,
  outputBytes,
  ui,
}: {
  lang: AppProps['lang'];
  inputBytes: number;
  outputBytes: number;
  ui: Record<string, string>;
}) {
  const maxVal = Math.max(1, inputBytes, outputBytes);
  const trackX = 82;
  const trackW = 240;
  const inW = Math.max(4, Math.round((inputBytes / maxVal) * trackW));
  const outW = Math.max(4, Math.round((outputBytes / maxVal) * trackW));
  const saved = outputBytes <= inputBytes;

  return (
    <svg
      role="img"
      aria-label={ui.summaryChartAria}
      viewBox="0 0 420 76"
      style={{ width: '100%', height: 'auto', display: 'block', maxWidth: '100%', direction: 'ltr' }}
    >
      <text
        x={trackX - 10}
        y={24}
        textAnchor="end"
        fill="currentColor"
        fillOpacity={0.78}
        fontSize={12}
        fontWeight={600}
      >
        {ui.chartInputLabel}
      </text>
      <rect x={trackX} y={10} width={trackW} height={20} rx={6} fill="currentColor" fillOpacity={0.08} />
      <rect x={trackX} y={10} width={inW} height={20} rx={6} fill="#64748b" />
      <text
        x={trackX + trackW + 10}
        y={24}
        textAnchor="start"
        fill="currentColor"
        fillOpacity={0.85}
        fontSize={11.5}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatBytes(lang, inputBytes)}
      </text>

      <text
        x={trackX - 10}
        y={58}
        textAnchor="end"
        fill="currentColor"
        fillOpacity={0.78}
        fontSize={12}
        fontWeight={600}
      >
        {ui.chartOutputLabel}
      </text>
      <rect x={trackX} y={44} width={trackW} height={20} rx={6} fill="currentColor" fillOpacity={0.08} />
      <rect x={trackX} y={44} width={outW} height={20} rx={6} fill={saved ? '#0f766e' : '#d97706'} />
      <text
        x={trackX + trackW + 10}
        y={58}
        textAnchor="start"
        fill="currentColor"
        fillOpacity={0.92}
        fontSize={11.5}
        fontWeight={600}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatBytes(lang, outputBytes)}
      </text>
    </svg>
  );
}

export default function App({ lang, ui }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';
  const fileInputId = useId();
  const resizeSelectId = useId();
  const maxWidthId = useId();
  const maxHeightId = useId();
  const matteHexId = useId();
  const prefixId = useId();
  const suffixId = useId();

  const [items, setItems] = useState<QueueItem[]>([]);
  const [settings, setSettings] = useState<ConversionSettings>(DEFAULT_SETTINGS);
  const [matteHexInput, setMatteHexInput] = useState(DEFAULT_SETTINGS.matteColor);
  const [maxWidthInput, setMaxWidthInput] = useState(String(DEFAULT_SETTINGS.resize.maxWidth));
  const [maxHeightInput, setMaxHeightInput] = useState(String(DEFAULT_SETTINGS.resize.maxHeight));
  const [isDragging, setIsDragging] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [isGeneratingSamples, setIsGeneratingSamples] = useState(false);
  const [isBuildingZip, setIsBuildingZip] = useState(false);
  const [avifDecodeFailed, setAvifDecodeFailed] = useState(false);
  const [rejected, setRejected] = useState<RejectedEntry[]>([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusIsError, setStatusIsError] = useState(false);
  const [lastConvertedFingerprint, setLastConvertedFingerprint] = useState<string | null>(null);
  const [expandedPreviews, setExpandedPreviews] = useState<Record<string, boolean>>({});
  const [previewBackdrop, setPreviewBackdrop] = useState<PreviewBackdrop>('checker');

  const itemsRef = useRef<QueueItem[]>(items);
  itemsRef.current = items;

  const liveUrlsRef = useRef<Set<string>>(new Set());

  const trackUrl = useCallback((url: string): string => {
    liveUrlsRef.current.add(url);
    return url;
  }, []);

  const revokeTrackedUrl = useCallback((url?: string): void => {
    if (!url) return;
    if (liveUrlsRef.current.has(url)) {
      liveUrlsRef.current.delete(url);
    }
    URL.revokeObjectURL(url);
  }, []);

  useEffect(() => {
    const urls = liveUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const settingsErrors = useMemo(() => validateSettings(settings), [settings]);
  const hasSettingsErrors = settingsErrors.length > 0;
  const activeMattePreset = useMemo(() => getMattePresetId(settings.matteColor), [settings.matteColor]);
  const currentFingerprint = useMemo(() => settingsFingerprint(settings), [settings]);

  const targetFilenames = useMemo(() => {
    const raw = items.map((item) => buildOutputFilename(item.name, settings.format, settings.filename));
    return deduplicateFilenames(raw);
  }, [items, settings.format, settings.filename]);

  const targetFilenameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (let i = 0; i < items.length; i += 1) {
      map.set(items[i].id, targetFilenames[i]);
    }
    return map;
  }, [items, targetFilenames]);

  const sampleFilenamePreview = useMemo(() => {
    const sampleSource = items[0]?.name || ui.sampleFilePlaceholder;
    return buildOutputFilename(sampleSource, settings.format, settings.filename);
  }, [items, ui.sampleFilePlaceholder, settings.format, settings.filename]);

  const summary = useMemo(() => {
    const statsInput: BatchItemStatsInput[] = items.map((item) => ({
      id: item.id,
      name: item.name,
      inputBytes: item.inputBytes,
      outputBytes: item.outputBytes,
      status: item.status,
    }));
    return computeBatchSummary(statsInput);
  }, [items]);

  const settingsDirty =
    summary.doneCount > 0 &&
    lastConvertedFingerprint !== null &&
    lastConvertedFingerprint !== currentFingerprint;

  const ingestFiles = useCallback(
    async (fileList: readonly File[]) => {
      if (fileList.length === 0) return;

      const existingCount = itemsRef.current.length;
      let slotsLeft = Math.max(0, BOUNDS.maxQueueFiles - existingCount);
      const nextRejected: RejectedEntry[] = [];
      const accepted: QueueItem[] = [];
      let sawAvifDecodeFailure = false;

      for (const file of fileList) {
        if (!isSupportedInputMimeOrName(file.type, file.name)) {
          nextRejected.push({ name: file.name, reasonKey: 'rejectedUnsupported' });
          continue;
        }
        if (file.size > BOUNDS.maxFileBytes) {
          nextRejected.push({ name: file.name, reasonKey: 'rejectedTooLarge' });
          continue;
        }
        if (slotsLeft <= 0) {
          nextRejected.push({ name: file.name, reasonKey: 'rejectedQueueLimit' });
          continue;
        }

        slotsLeft -= 1;

        let headerWidth = 0;
        let headerHeight = 0;
        let headerInfo = undefined;
        try {
          const slice = await file.slice(0, 65536).arrayBuffer();
          headerInfo = sniffAvifHeader(new Uint8Array(slice));
          if (headerInfo.isAvif && headerInfo.width && headerInfo.height) {
            headerWidth = headerInfo.width;
            headerHeight = headerInfo.height;
          }
        } catch {
          headerInfo = undefined;
        }

        const formatLabel = detectInputFormatLabel(file.type, file.name, headerInfo);
        const isAvifFile = formatLabel === 'AVIF' || formatLabel === 'AVIS';
        const originalUrl = trackUrl(URL.createObjectURL(file));

        let width = headerWidth;
        let height = headerHeight;
        let status: QueueItemStatus = 'ready';
        let errorKey: 'decodeError' | undefined;

        try {
          const img = await loadImageElement(originalUrl);
          width = img.naturalWidth || img.width || headerWidth || 512;
          height = img.naturalHeight || img.height || headerHeight || 512;
        } catch {
          status = 'error';
          errorKey = 'decodeError';
          if (isAvifFile) {
            sawAvifDecodeFailure = true;
          }
        }

        accepted.push({
          id: makeId(),
          file,
          name: file.name,
          formatLabel,
          isAnimatedAvif: Boolean(headerInfo?.isAnimated),
          inputBytes: file.size,
          width,
          height,
          originalUrl,
          status,
          errorKey,
        });
      }

      if (sawAvifDecodeFailure) {
        setAvifDecodeFailed(true);
      }

      setRejected(nextRejected);

      if (accepted.length > 0) {
        setItems((prev) => [...prev, ...accepted]);
        setStatusIsError(false);
      }
    },
    [trackUrl],
  );

  const handleGenerateSamples = useCallback(async () => {
    if (isGeneratingSamples || isConverting) return;
    setIsGeneratingSamples(true);
    setStatusIsError(false);
    try {
      const files = await Promise.all([
        renderDemoSampleFile('horizon'),
        renderDemoSampleFile('emblem'),
        renderDemoSampleFile('swatches'),
      ]);
      await ingestFiles(files);
      setStatusMessage(ui.demoGeneratedMessage);
    } catch {
      setStatusIsError(true);
      setStatusMessage(ui.encodeError);
    } finally {
      setIsGeneratingSamples(false);
    }
  }, [ingestFiles, isConverting, isGeneratingSamples, ui.demoGeneratedMessage, ui.encodeError]);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      const dropped = Array.from(e.dataTransfer.files);
      void ingestFiles(dropped);
    },
    [ingestFiles],
  );

  const handleRemoveItem = useCallback(
    (id: string) => {
      setItems((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target) {
          revokeTrackedUrl(target.originalUrl);
          revokeTrackedUrl(target.outputUrl);
        }
        return prev.filter((item) => item.id !== id);
      });
      setExpandedPreviews((prev) => {
        if (!(id in prev)) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    },
    [revokeTrackedUrl],
  );

  const handleClearQueue = useCallback(() => {
    for (const item of itemsRef.current) {
      revokeTrackedUrl(item.originalUrl);
      revokeTrackedUrl(item.outputUrl);
    }
    setItems([]);
    setExpandedPreviews({});
    setRejected([]);
    setLastConvertedFingerprint(null);
    setStatusMessage('');
    setStatusIsError(false);
  }, [revokeTrackedUrl]);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setMatteHexInput(DEFAULT_SETTINGS.matteColor);
    setMaxWidthInput(String(DEFAULT_SETTINGS.resize.maxWidth));
    setMaxHeightInput(String(DEFAULT_SETTINGS.resize.maxHeight));
  }, []);

  const handleMattePresetSelect = useCallback((preset: MattePresetId) => {
    if (preset === 'custom') return;
    const hex = MATTE_PRESETS[preset];
    setMatteHexInput(hex);
    setSettings((prev) => ({ ...prev, matteColor: hex }));
  }, []);

  const handleMatteHexChange = useCallback((raw: string) => {
    setMatteHexInput(raw);
    const normalized = normalizeHexColor(raw);
    setSettings((prev) => ({
      ...prev,
      matteColor: normalized ?? raw.trim(),
    }));
  }, []);

  const handleMaxWidthChange = useCallback((raw: string) => {
    setMaxWidthInput(raw);
    const trimmed = raw.trim();
    const num = trimmed === '' ? Number.NaN : Number(trimmed);
    setSettings((prev) => ({
      ...prev,
      resize: { ...prev.resize, maxWidth: num },
    }));
  }, []);

  const handleMaxHeightChange = useCallback((raw: string) => {
    setMaxHeightInput(raw);
    const trimmed = raw.trim();
    const num = trimmed === '' ? Number.NaN : Number(trimmed);
    setSettings((prev) => ({
      ...prev,
      resize: { ...prev.resize, maxHeight: num },
    }));
  }, []);

  const handleConvertAll = useCallback(async () => {
    const snapshot = itemsRef.current;
    if (snapshot.length === 0 || hasSettingsErrors || isConverting) return;

    const runSettings = settings;
    const runFingerprint = settingsFingerprint(runSettings);
    setIsConverting(true);
    setStatusIsError(false);

    let failedCount = 0;

    for (let idx = 0; idx < snapshot.length; idx += 1) {
      const current = itemsRef.current.find((it) => it.id === snapshot[idx].id);
      if (!current) continue;

      setStatusMessage(`${ui.batchProgressMessage} ${idx + 1}/${snapshot.length}…`);
      setItems((prev) =>
        prev.map((it) =>
          it.id === current.id
            ? { ...it, status: 'converting', errorKey: undefined }
            : it,
        ),
      );

      try {
        const img = await loadImageElement(current.originalUrl);
        const natW = img.naturalWidth || img.width || current.width || 512;
        const natH = img.naturalHeight || img.height || current.height || 512;
        const dims = computeTargetDimensions(natW, natH, runSettings.resize);

        const canvas = document.createElement('canvas');
        canvas.width = dims.width;
        canvas.height = dims.height;

        const ctx = canvas.getContext('2d', { alpha: runSettings.format !== 'jpeg' });
        if (!ctx) {
          throw new Error('encode-failed');
        }

        if (runSettings.format === 'jpeg') {
          ctx.fillStyle = runSettings.matteColor;
          ctx.fillRect(0, 0, dims.width, dims.height);
        } else {
          ctx.clearRect(0, 0, dims.width, dims.height);
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, dims.width, dims.height);

        const targetMime = FORMAT_MIME[runSettings.format];
        const qualityArg = runSettings.format === 'png' ? undefined : runSettings.quality / 100;
        const blob = await canvasToBlob(canvas, targetMime, qualityArg);

        if (!blob) {
          throw new Error('encode-failed');
        }

        const formatFallback =
          runSettings.format === 'webp' &&
          Boolean(blob.type) &&
          blob.type !== 'image/webp';

        const nextUrl = trackUrl(URL.createObjectURL(blob));

        setItems((prev) =>
          prev.map((it) => {
            if (it.id !== current.id) return it;
            revokeTrackedUrl(it.outputUrl);
            return {
              ...it,
              width: natW,
              height: natH,
              status: 'done',
              outputBlob: blob,
              outputUrl: nextUrl,
              outputBytes: blob.size,
              outputWidth: dims.width,
              outputHeight: dims.height,
              outputFormat: runSettings.format,
              outputMatteColor: runSettings.format === 'jpeg' ? runSettings.matteColor : undefined,
              formatFallback,
              errorKey: undefined,
            };
          }),
        );
      } catch (err) {
        failedCount += 1;
        const isDecode = err instanceof Error && err.message === 'decode-failed';
        if (isDecode && (current.formatLabel === 'AVIF' || current.formatLabel === 'AVIS')) {
          setAvifDecodeFailed(true);
        }
        setItems((prev) =>
          prev.map((it) =>
            it.id === current.id
              ? {
                  ...it,
                  status: 'error',
                  errorKey: isDecode ? 'decodeError' : 'encodeError',
                }
              : it,
          ),
        );
      }
    }

    setLastConvertedFingerprint(runFingerprint);
    setIsConverting(false);
    if (failedCount > 0) {
      setStatusIsError(true);
      setStatusMessage(ui.batchDoneWithErrors);
    } else {
      setStatusIsError(false);
      setStatusMessage(ui.batchDoneMessage);
    }
  }, [
    hasSettingsErrors,
    isConverting,
    revokeTrackedUrl,
    settings,
    trackUrl,
    ui.batchDoneMessage,
    ui.batchDoneWithErrors,
    ui.batchProgressMessage,
  ]);

  const handleDownloadSingle = useCallback(
    (item: QueueItem) => {
      if (!item.outputBlob) return;
      const fallbackName = buildOutputFilename(item.name, item.outputFormat ?? settings.format, settings.filename);
      const filename = targetFilenameMap.get(item.id) ?? fallbackName;
      const actualName =
        item.formatFallback && !filename.toLowerCase().endsWith('.png')
          ? filename.replace(/\.[^.]+$/, '') + '.png'
          : filename;
      triggerBlobDownload(item.outputBlob, actualName);
    },
    [settings.filename, settings.format, targetFilenameMap],
  );

  const handleDownloadZip = useCallback(async () => {
    const completed: Array<QueueItem & { outputBlob: Blob }> = itemsRef.current.filter(
      (item): item is QueueItem & { outputBlob: Blob } =>
        item.status === 'done' && Boolean(item.outputBlob),
    );
    if (completed.length === 0 || isBuildingZip) return;

    setIsBuildingZip(true);
    setStatusIsError(false);
    try {
      const entries = await Promise.all(
        completed.map(async (item) => {
          const baseName =
            targetFilenameMap.get(item.id) ??
            buildOutputFilename(item.name, item.outputFormat ?? settings.format, settings.filename);
          const finalName =
            item.formatFallback && !baseName.toLowerCase().endsWith('.png')
              ? baseName.replace(/\.[^.]+$/, '') + '.png'
              : baseName;
          const buffer = await item.outputBlob.arrayBuffer();
          return {
            name: finalName,
            data: new Uint8Array(buffer),
            modifiedAt: new Date(),
          };
        }),
      );

      const zipBytes = buildStoredZip(entries);
      const zipBlob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
      const zipName = buildZipFilename(settings.format, entries.length);
      triggerBlobDownload(zipBlob, zipName);
      setStatusMessage(`${ui.zipReadyMessage} ${zipName} (${formatBytes(lang, zipBytes.byteLength)})`);
    } catch {
      setStatusIsError(true);
      setStatusMessage(ui.zipErrorMessage);
    } finally {
      setIsBuildingZip(false);
    }
  }, [isBuildingZip, lang, settings.filename, settings.format, targetFilenameMap, ui.zipErrorMessage, ui.zipReadyMessage]);

  const togglePreview = useCallback((id: string) => {
    setExpandedPreviews((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const netSaved = summary.netDeltaBytes < 0;
  const netExpanded = summary.netDeltaBytes > 0;
  const mattePresetsNoCustom: readonly Exclude<MattePresetId, 'custom'>[] = MATTE_PRESET_ORDER.filter(
    (id): id is Exclude<MattePresetId, 'custom'> => id !== 'custom',
  );

  return (
    <div className="split" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* LEFT COLUMN: UPLOAD & SETTINGS */}
      <div className="stack">
        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <IconPhotoUp size={20} aria-hidden="true" />
              {ui.uploadHeading}
            </h2>
            <span className="meta" style={{ fontSize: '0.78rem' }}>
              {ui.localOnlyHint}
            </span>
          </div>

          <div
            onDragEnter={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            style={{
              border: isDragging ? '2px dashed #2563eb' : '2px dashed rgba(100, 116, 139, 0.45)',
              backgroundColor: isDragging ? 'rgba(37, 99, 235, 0.06)' : 'rgba(148, 163, 184, 0.05)',
              borderRadius: '12px',
              padding: '22px 16px',
              textAlign: 'center',
              transition: 'border-color 0.15s ease, background-color 0.15s ease',
            }}
          >
            <input
              id={fileInputId}
              type="file"
              multiple
              accept=".avif,.webp,.png,.jpg,.jpeg,.gif,.bmp,image/avif,image/webp,image/png,image/jpeg,image/gif,image/bmp"
              onChange={(e) => {
                const selected = e.target.files ? Array.from(e.target.files) : [];
                void ingestFiles(selected);
                e.target.value = '';
              }}
              style={{ display: 'none' }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
              <IconUpload size={28} aria-hidden="true" style={{ opacity: 0.75 }} />
              <div style={{ fontWeight: 600 }}>{ui.dropzonePrompt}</div>
              <div className="meta" style={{ fontSize: '0.82rem' }}>{ui.dropzoneHint}</div>
              <div className="actions" style={{ justifyContent: 'center', marginTop: '4px' }}>
                <label htmlFor={fileInputId} className="btn primary" style={{ cursor: 'pointer' }}>
                  <IconUpload size={17} aria-hidden="true" />
                  {ui.browseFilesBtn}
                </label>
                <button
                  type="button"
                  className="btn"
                  disabled={isGeneratingSamples || isConverting}
                  onClick={() => void handleGenerateSamples()}
                >
                  <IconSparkles size={17} aria-hidden="true" />
                  {isGeneratingSamples ? ui.generatingSamplesLabel : ui.generateSamplesBtn}
                </button>
              </div>
            </div>
          </div>

          {avifDecodeFailed && (
            <div
              role="alert"
              style={{
                border: '1px solid rgba(217, 119, 6, 0.45)',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                borderRadius: '10px',
                padding: '10px 12px',
                fontSize: '0.82rem',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{ui.avifUnsupportedWarning}</span>
            </div>
          )}

          {rejected.length > 0 && (
            <div
              role="alert"
              style={{
                border: '1px solid rgba(217, 119, 6, 0.45)',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                borderRadius: '10px',
                padding: '10px 12px',
              }}
            >
              <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.88rem' }}>
                  <IconAlertTriangle size={16} aria-hidden="true" />
                  {ui.rejectedFilesTitle}
                </strong>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                  onClick={() => setRejected([])}
                >
                  {ui.dismissAlert}
                </button>
              </div>
              <ul style={{ margin: '6px 0 0', paddingInlineStart: '18px', fontSize: '0.82rem' }}>
                {rejected.map((entry, idx) => (
                  <li key={`${entry.name}-${idx}`}>
                    <code dir="ltr">{entry.name}</code> — {ui[entry.reasonKey]}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <IconAdjustments size={20} aria-hidden="true" />
              {ui.settingsHeading}
            </h2>
            <button
              type="button"
              className="btn"
              style={{ padding: '5px 10px', fontSize: '0.8rem' }}
              onClick={handleResetSettings}
            >
              <IconRefresh size={15} aria-hidden="true" />
              {ui.resetSettingsBtn}
            </button>
          </div>

          <div className="stack" style={{ gap: '8px' }}>
            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.formatLabel}</div>
            <div className="actions" role="group" aria-label={ui.formatLabel}>
              {FORMAT_ORDER.map((fmt) => {
                const active = settings.format === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    aria-pressed={active}
                    className={active ? 'btn primary' : 'btn'}
                    onClick={() => setSettings((prev) => ({ ...prev, format: fmt }))}
                  >
                    {ui[FORMAT_UI_KEYS[fmt].label]}
                  </button>
                );
              })}
            </div>
            <div className="meta" style={{ fontSize: '0.82rem' }}>
              {ui[FORMAT_UI_KEYS[settings.format].hint]}
            </div>
          </div>

          {settings.format === 'png' ? (
            <div
              className="meta"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(148, 163, 184, 0.08)',
                fontSize: '0.82rem',
              }}
            >
              <IconInfoCircle size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{ui.pngLosslessNote}</span>
            </div>
          ) : (
            <Range
              label={ui.qualityLabel}
              value={settings.quality}
              min={BOUNDS.minQuality}
              max={BOUNDS.maxQuality}
              step={1}
              unit="%"
              onChange={(quality) => setSettings((prev) => ({ ...prev, quality }))}
            />
          )}

          {settings.format === 'jpeg' && (
            <div
              className="stack"
              style={{
                gap: '10px',
                padding: '12px',
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.25)',
                backgroundColor: 'rgba(148, 163, 184, 0.04)',
              }}
            >
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.matteHeading}</div>
              <div className="actions" role="group" aria-label={ui.matteHeading}>
                {mattePresetsNoCustom.map((preset) => {
                  const hex = MATTE_PRESETS[preset];
                  const active = activeMattePreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={active}
                      className={active ? 'btn primary' : 'btn'}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      onClick={() => handleMattePresetSelect(preset)}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '13px',
                          height: '13px',
                          borderRadius: '3px',
                          backgroundColor: hex,
                          border: '1px solid rgba(15, 23, 42, 0.35)',
                          display: 'inline-block',
                        }}
                      />
                      {ui[MATTE_UI_KEYS[preset]]}
                    </button>
                  );
                })}
              </div>

              <div className="pair" style={{ alignItems: 'end' }}>
                <label htmlFor={matteHexId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
                  <span>{ui.matteHexLabel}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="color"
                      aria-label={ui.matteCustom}
                      value={/^#[0-9a-fA-F]{6}$/.test(settings.matteColor) ? settings.matteColor : '#FFFFFF'}
                      onChange={(e) => {
                        const upper = e.target.value.toUpperCase();
                        setMatteHexInput(upper);
                        setSettings((prev) => ({ ...prev, matteColor: upper }));
                      }}
                      style={{ width: '40px', height: '36px', padding: '2px', borderRadius: '6px', cursor: 'pointer' }}
                    />
                    <input
                      id={matteHexId}
                      type="text"
                      dir="ltr"
                      value={matteHexInput}
                      onChange={(e) => handleMatteHexChange(e.target.value)}
                      placeholder="#FFFFFF"
                      style={{ width: '100%', fontFamily: 'monospace' }}
                    />
                  </div>
                </label>
                <div className="meta" style={{ fontSize: '0.8rem', paddingBottom: '6px' }}>
                  {ui.matteHint}
                </div>
              </div>
            </div>
          )}

          <div className="stack" style={{ gap: '10px' }}>
            <label htmlFor={resizeSelectId} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.resizeModeLabel}</span>
              <select
                id={resizeSelectId}
                value={settings.resize.mode}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    resize: { ...prev.resize, mode: e.target.value as ResizeMode },
                  }))
                }
              >
                {RESIZE_MODE_ORDER.map((mode) => (
                  <option key={mode} value={mode}>
                    {ui[RESIZE_UI_KEYS[mode]]}
                  </option>
                ))}
              </select>
            </label>

            {(settings.resize.mode === 'max-width' || settings.resize.mode === 'bounding-box') && (
              <div className={settings.resize.mode === 'bounding-box' ? 'pair' : undefined}>
                <label htmlFor={maxWidthId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.85rem' }}>
                  <span>{ui.maxWidthLabel}</span>
                  <input
                    id={maxWidthId}
                    type="number"
                    min={BOUNDS.minDimension}
                    max={BOUNDS.maxDimension}
                    step={1}
                    value={maxWidthInput}
                    onChange={(e) => handleMaxWidthChange(e.target.value)}
                  />
                </label>
                {settings.resize.mode === 'bounding-box' && (
                  <label htmlFor={maxHeightId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.85rem' }}>
                    <span>{ui.maxHeightLabel}</span>
                    <input
                      id={maxHeightId}
                      type="number"
                      min={BOUNDS.minDimension}
                      max={BOUNDS.maxDimension}
                      step={1}
                      value={maxHeightInput}
                      onChange={(e) => handleMaxHeightChange(e.target.value)}
                    />
                  </label>
                )}
              </div>
            )}

            {settings.resize.mode === 'max-height' && (
              <label htmlFor={maxHeightId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.85rem' }}>
                <span>{ui.maxHeightLabel}</span>
                <input
                  id={maxHeightId}
                  type="number"
                  min={BOUNDS.minDimension}
                  max={BOUNDS.maxDimension}
                  step={1}
                  value={maxHeightInput}
                  onChange={(e) => handleMaxHeightChange(e.target.value)}
                />
              </label>
            )}

            {settings.resize.mode === 'scale' && (
              <Range
                label={ui.scalePctLabel}
                value={settings.resize.scalePct}
                min={BOUNDS.minScalePct}
                max={BOUNDS.maxScalePct}
                step={5}
                unit="%"
                onChange={(scalePct) =>
                  setSettings((prev) => ({
                    ...prev,
                    resize: { ...prev.resize, scalePct },
                  }))
                }
              />
            )}

            {(settings.resize.mode === 'max-width' ||
              settings.resize.mode === 'max-height' ||
              settings.resize.mode === 'bounding-box') && (
              <div className="meta" style={{ fontSize: '0.8rem' }}>
                {ui.resizeNoUpscaleHint}
              </div>
            )}
          </div>

          <div className="stack" style={{ gap: '8px' }}>
            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{ui.filenameHeading}</div>
            <div className="pair">
              <label htmlFor={prefixId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
                <span>{ui.prefixLabel}</span>
                <input
                  id={prefixId}
                  type="text"
                  dir="ltr"
                  maxLength={BOUNDS.maxPrefixSuffixLen}
                  placeholder={ui.prefixPlaceholder}
                  value={settings.filename.prefix}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      filename: { ...prev.filename, prefix: e.target.value },
                    }))
                  }
                />
              </label>
              <label htmlFor={suffixId} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
                <span>{ui.suffixLabel}</span>
                <input
                  id={suffixId}
                  type="text"
                  dir="ltr"
                  maxLength={BOUNDS.maxPrefixSuffixLen}
                  placeholder={ui.suffixPlaceholder}
                  value={settings.filename.suffix}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      filename: { ...prev.filename, suffix: e.target.value },
                    }))
                  }
                />
              </label>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.filename.lowercase}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    filename: { ...prev.filename, lowercase: e.target.checked },
                  }))
                }
              />
              <span>{ui.lowercaseLabel}</span>
            </label>
            <div className="row" style={{ alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.82rem' }}>
              <span className="meta">{ui.filenamePreviewLabel}:</span>
              <code className="output" dir="ltr" style={{ padding: '2px 8px', fontSize: '0.82rem' }}>
                {sampleFilenamePreview}
              </code>
            </div>
          </div>

          {hasSettingsErrors && (
            <div
              role="alert"
              style={{
                border: '1px solid rgba(220, 38, 38, 0.45)',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                borderRadius: '10px',
                padding: '10px 12px',
              }}
            >
              <strong style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.88rem' }}>
                <IconAlertTriangle size={16} aria-hidden="true" />
                {ui.fixErrorsTitle}
              </strong>
              <ul style={{ margin: '6px 0 0', paddingInlineStart: '18px', fontSize: '0.82rem' }}>
                {settingsErrors.map((code) => (
                  <li key={code}>{ui[ERROR_UI_KEYS[code]]}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              disabled={items.length === 0 || hasSettingsErrors || isConverting}
              onClick={() => void handleConvertAll()}
            >
              <IconArrowsExchange size={18} aria-hidden="true" />
              {isConverting
                ? ui.convertingBtn
                : summary.doneCount > 0
                  ? ui.reconvertAllBtn
                  : ui.convertAllBtn}
            </button>
            <button
              type="button"
              className={summary.doneCount > 0 ? 'btn primary' : 'btn'}
              disabled={summary.doneCount === 0 || isBuildingZip || isConverting}
              onClick={() => void handleDownloadZip()}
            >
              <IconFileDownload size={18} aria-hidden="true" />
              {isBuildingZip ? ui.buildingZipBtn : ui.downloadZipBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={items.length === 0 || isConverting}
              onClick={handleClearQueue}
            >
              <IconTrash size={17} aria-hidden="true" />
              {ui.clearQueueBtn}
            </button>
          </div>
        </section>
      </div>

      {/* RIGHT COLUMN: SUMMARY KPIS & QUEUE */}
      <div className="stack">
        <section className="panel stack">
          <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconStack2 size={20} aria-hidden="true" />
            {ui.summaryHeading}
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '10px',
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statInputTotal}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {summary.totalFiles > 0 ? formatBytes(lang, summary.totalInputBytes) : ui.statNoneYet}
              </strong>
            </div>

            <div className="stat">
              <span className="meta">{ui.statOutputTotal}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {summary.doneCount > 0 ? formatBytes(lang, summary.totalOutputBytes) : ui.statNoneYet}
              </strong>
            </div>

            <div className="stat">
              <span className="meta">{ui.statNetChange}</span>
              <strong
                style={{
                  fontVariantNumeric: 'tabular-nums',
                  color:
                    summary.doneCount === 0
                      ? undefined
                      : netSaved
                        ? '#0f766e'
                        : netExpanded
                          ? '#b45309'
                          : undefined,
                }}
              >
                {summary.doneCount > 0
                  ? fmtSignedPct(lang, summary.netDeltaBytes, summary.convertedInputBytes)
                  : ui.statNoneYet}
              </strong>
            </div>

            <div className="stat">
              <span className="meta">{ui.statConverted}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {summary.totalFiles > 0
                  ? `${fmtInt(lang, summary.doneCount)} / ${fmtInt(lang, summary.totalFiles)}`
                  : ui.statNoneYet}
              </strong>
            </div>
          </div>

          {summary.largestSaving && (
            <div
              className="row"
              style={{
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '6px',
                fontSize: '0.84rem',
                padding: '8px 10px',
                borderRadius: '8px',
                backgroundColor: 'rgba(15, 118, 110, 0.08)',
              }}
            >
              <span style={{ fontWeight: 600 }}>{ui.statLargestSaving}:</span>
              <span>
                <code dir="ltr">{summary.largestSaving.name}</code>{' '}
                <strong style={{ color: '#0f766e', fontVariantNumeric: 'tabular-nums' }}>
                  −{formatBytes(lang, summary.largestSaving.savedBytes)} (
                  {formatNumber(lang, summary.largestSaving.savedFraction, {
                    style: 'percent',
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                  )
                </strong>
              </span>
            </div>
          )}

          {summary.doneCount > 0 && (
            <SummaryComparisonSvg
              lang={lang}
              inputBytes={summary.convertedInputBytes}
              outputBytes={summary.totalOutputBytes}
              ui={ui}
            />
          )}

          {settingsDirty && (
            <div
              role="status"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                fontSize: '0.82rem',
                padding: '8px 10px',
                borderRadius: '8px',
                backgroundColor: 'rgba(245, 158, 11, 0.12)',
                color: '#92400e',
              }}
            >
              <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{ui.settingsChangedHint}</span>
            </div>
          )}

          {statusMessage && (
            <div
              role={statusIsError ? 'alert' : 'status'}
              aria-live="polite"
              style={{
                fontSize: '0.84rem',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                color: statusIsError ? '#b91c1c' : '#0f766e',
              }}
            >
              {statusIsError ? (
                <IconAlertTriangle size={16} aria-hidden="true" />
              ) : (
                <IconCheck size={16} aria-hidden="true" />
              )}
              <span>{statusMessage}</span>
            </div>
          )}
        </section>

        <section className="panel stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <IconPhoto size={20} aria-hidden="true" />
              {ui.queueHeading}
            </h2>
            <span className="meta" style={{ fontSize: '0.84rem', fontVariantNumeric: 'tabular-nums' }}>
              {fmtInt(lang, items.length)} {ui.queueCountSuffix}
            </span>
          </div>

          {items.length === 0 ? (
            <div
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                borderRadius: '10px',
                border: '1px dashed rgba(148, 163, 184, 0.35)',
                backgroundColor: 'rgba(148, 163, 184, 0.04)',
              }}
            >
              <IconPhoto size={34} aria-hidden="true" style={{ opacity: 0.45, marginBottom: '8px' }} />
              <div style={{ fontWeight: 600, marginBottom: '6px' }}>{ui.emptyQueueTitle}</div>
              <div className="meta" style={{ fontSize: '0.85rem', maxWidth: '420px', margin: '0 auto 14px' }}>
                {ui.emptyQueueBody}
              </div>
              <button
                type="button"
                className="btn primary"
                disabled={isGeneratingSamples || isConverting}
                onClick={() => void handleGenerateSamples()}
              >
                <IconSparkles size={17} aria-hidden="true" />
                {isGeneratingSamples ? ui.generatingSamplesLabel : ui.generateSamplesBtn}
              </button>
            </div>
          ) : (
            <div className="stack" style={{ gap: '12px' }}>
              {items.map((item) => {
                const targetName = targetFilenameMap.get(item.id) ?? item.name;
                const displayTargetName =
                  item.formatFallback && !targetName.toLowerCase().endsWith('.png')
                    ? targetName.replace(/\.[^.]+$/, '') + '.png'
                    : targetName;

                const delta =
                  item.status === 'done' && typeof item.outputBytes === 'number'
                    ? computeSizeDelta(item.inputBytes, item.outputBytes)
                    : null;

                const previewDims =
                  item.width > 0 && item.height > 0
                    ? computeTargetDimensions(item.width, item.height, settings.resize)
                    : null;

                const isPreviewOpen = Boolean(expandedPreviews[item.id]);

                let statusLabel = ui.statusReady;
                let statusBg = 'rgba(100, 116, 139, 0.14)';
                let statusColor = '#334155';
                if (item.status === 'converting') {
                  statusLabel = ui.statusConverting;
                  statusBg = 'rgba(37, 99, 235, 0.14)';
                  statusColor = '#1d4ed8';
                } else if (item.status === 'done') {
                  statusLabel = ui.statusDone;
                  statusBg = 'rgba(15, 118, 110, 0.14)';
                  statusColor = '#0f766e';
                } else if (item.status === 'error') {
                  statusLabel = ui.statusError;
                  statusBg = 'rgba(220, 38, 38, 0.14)';
                  statusColor = '#b91c1c';
                }

                return (
                  <article
                    key={item.id}
                    style={{
                      border: '1px solid rgba(148, 163, 184, 0.3)',
                      borderRadius: '10px',
                      padding: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      backgroundColor: 'rgba(255, 255, 255, 0.02)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        gap: '12px',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div
                        style={{
                          ...CHECKER_STYLE,
                          width: '68px',
                          height: '68px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          border: '1px solid rgba(148, 163, 184, 0.35)',
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <img
                          src={item.originalUrl}
                          alt={item.name}
                          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                        />
                      </div>

                      <div style={{ flex: '1 1 200px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <strong
                            dir="ltr"
                            style={{
                              fontSize: '0.92rem',
                              overflowWrap: 'anywhere',
                            }}
                          >
                            {item.name}
                          </strong>
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: '4px',
                              backgroundColor: 'rgba(37, 99, 235, 0.12)',
                              color: '#1d4ed8',
                            }}
                          >
                            {item.formatLabel}
                          </span>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              padding: '2px 7px',
                              borderRadius: '999px',
                              backgroundColor: statusBg,
                              color: statusColor,
                            }}
                          >
                            {statusLabel}
                          </span>
                        </div>

                        <div className="meta" style={{ fontSize: '0.8rem', overflowWrap: 'anywhere' }}>
                          {ui.targetNameLabel}: <code dir="ltr">{displayTargetName}</code>
                        </div>

                        <div
                          className="meta"
                          style={{
                            fontSize: '0.8rem',
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '10px',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          <span>
                            {ui.dimensionsLabel}:{' '}
                            {item.width > 0 ? `${item.width}×${item.height}` : ui.statNoneYet}
                            {item.outputWidth && item.outputHeight
                              ? ` → ${item.outputWidth}×${item.outputHeight}`
                              : previewDims && previewDims.scaled
                                ? ` → ${previewDims.width}×${previewDims.height}`
                                : ''}
                          </span>
                          <span>
                            {ui.fileSizeLabel}: {formatBytes(lang, item.inputBytes)}
                            {typeof item.outputBytes === 'number'
                              ? ` → ${formatBytes(lang, item.outputBytes)}`
                              : ''}
                          </span>
                        </div>

                        {delta && (
                          <div>
                            <span
                              style={{
                                display: 'inline-block',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                fontVariantNumeric: 'tabular-nums',
                                backgroundColor:
                                  delta.direction === 'saved'
                                    ? 'rgba(15, 118, 110, 0.14)'
                                    : delta.direction === 'expanded'
                                      ? 'rgba(217, 119, 6, 0.16)'
                                      : 'rgba(100, 116, 139, 0.14)',
                                color:
                                  delta.direction === 'saved'
                                    ? '#0f766e'
                                    : delta.direction === 'expanded'
                                      ? '#b45309'
                                      : '#334155',
                              }}
                            >
                              {delta.direction === 'saved'
                                ? `${ui.deltaSavedPrefix} ${fmtAbsPct(lang, delta.deltaBytes, item.inputBytes)}`
                                : delta.direction === 'expanded'
                                  ? `${ui.deltaExpandedPrefix} ${fmtAbsPct(lang, delta.deltaBytes, item.inputBytes)}`
                                  : ui.deltaSame}
                            </span>
                          </div>
                        )}

                        {item.isAnimatedAvif && (
                          <div className="meta" style={{ fontSize: '0.78rem', color: '#1d4ed8' }}>
                            {ui.avifAnimatedNote}
                          </div>
                        )}

                        {item.formatFallback && (
                          <div className="meta" style={{ fontSize: '0.78rem', color: '#b45309' }}>
                            {ui.webpFallbackNote}
                          </div>
                        )}

                        {item.status === 'error' && item.errorKey && (
                          <div role="alert" style={{ fontSize: '0.8rem', color: '#b91c1c' }}>
                            {ui[item.errorKey]}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="actions" style={{ flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn"
                        aria-expanded={isPreviewOpen}
                        onClick={() => togglePreview(item.id)}
                      >
                        <IconEye size={16} aria-hidden="true" />
                        {isPreviewOpen ? ui.hidePreviewBtn : ui.previewBtn}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={item.status !== 'done' || !item.outputBlob}
                        onClick={() => handleDownloadSingle(item)}
                      >
                        <IconDownload size={16} aria-hidden="true" />
                        {ui.downloadFileBtn}
                        {item.outputFormat ? ` .${item.formatFallback ? 'png' : FORMAT_EXT[item.outputFormat]}` : ''}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeFileBtn} ${item.name}`}
                        onClick={() => handleRemoveItem(item.id)}
                      >
                        <IconTrash size={16} aria-hidden="true" />
                        {ui.removeFileBtn}
                      </button>
                    </div>

                    {isPreviewOpen && (
                      <div
                        className="stack"
                        style={{
                          paddingTop: '10px',
                          borderTop: '1px solid rgba(148, 163, 184, 0.25)',
                          gap: '10px',
                        }}
                      >
                        <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                          <span className="meta" style={{ fontSize: '0.78rem' }}>{ui.previewBgLabel}</span>
                          <div className="actions" role="group" aria-label={ui.previewBgLabel} style={{ gap: '6px' }}>
                            {BACKDROP_ORDER.map((bg) => (
                              <button
                                key={bg}
                                type="button"
                                aria-pressed={previewBackdrop === bg}
                                className={previewBackdrop === bg ? 'btn primary' : 'btn'}
                                style={{ padding: '3px 9px', fontSize: '0.76rem' }}
                                onClick={() => setPreviewBackdrop(bg)}
                              >
                                {ui[BACKDROP_UI_KEYS[bg]]}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="pair" style={{ gap: '10px' }}>
                          <div className="stack" style={{ gap: '6px' }}>
                            <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.8rem' }}>
                              <strong>{ui.originalLabel}</strong>
                              <span className="meta">{formatBytes(lang, item.inputBytes)}</span>
                            </div>
                            <div
                              style={{
                                ...getBackdropStyle(previewBackdrop),
                                borderRadius: '8px',
                                border: '1px solid rgba(148, 163, 184, 0.35)',
                                padding: '8px',
                                minHeight: '140px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <img
                                src={item.originalUrl}
                                alt={`${ui.originalLabel}: ${item.name}`}
                                style={{ maxWidth: '100%', maxHeight: '220px', objectFit: 'contain', display: 'block' }}
                              />
                            </div>
                            <div className="meta" style={{ fontSize: '0.76rem' }}>{ui.previewCheckerHint}</div>
                          </div>

                          <div className="stack" style={{ gap: '6px' }}>
                            <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.8rem' }}>
                              <strong>{ui.convertedLabel}</strong>
                              <span className="meta">
                                {typeof item.outputBytes === 'number'
                                  ? formatBytes(lang, item.outputBytes)
                                  : ui.notConvertedYet}
                              </span>
                            </div>
                            <div
                              style={{
                                ...(item.outputMatteColor
                                  ? { backgroundColor: item.outputMatteColor }
                                  : getBackdropStyle(previewBackdrop)),
                                borderRadius: '8px',
                                border: '1px solid rgba(148, 163, 184, 0.35)',
                                padding: '8px',
                                minHeight: '140px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {item.outputUrl ? (
                                <img
                                  src={item.outputUrl}
                                  alt={`${ui.convertedLabel}: ${displayTargetName}`}
                                  style={{ maxWidth: '100%', maxHeight: '220px', objectFit: 'contain', display: 'block' }}
                                />
                              ) : (
                                <span
                                  className="meta"
                                  style={{
                                    fontSize: '0.82rem',
                                    backgroundColor: 'rgba(255,255,255,0.88)',
                                    padding: '4px 10px',
                                    borderRadius: '6px',
                                    color: '#334155',
                                  }}
                                >
                                  {ui.notConvertedYet}
                                </span>
                              )}
                            </div>
                            <div className="meta" style={{ fontSize: '0.76rem' }}>
                              {item.outputMatteColor ? (
                                <>
                                  {ui.previewMatteHint}: <code dir="ltr">{item.outputMatteColor}</code>
                                </>
                              ) : (
                                ui.previewCheckerHint
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
