import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconCheck,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconFileDownload,
  IconInfoCircle,
  IconLayoutGrid,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ASPECT_PRESET_ORDER,
  ASPECT_PRESETS,
  BACKGROUND_SWATCHES,
  BOUNDS,
  buildStoredZip,
  buildZipFilename,
  computeGridSpec,
  computeGridTiles,
  computeImagePlacement,
  DEFAULT_OPTIONS,
  EXPORT_FORMAT_ORDER,
  FIT_MODE_ORDER,
  GRID_PRESET_ORDER,
  isAcceptedImageMime,
  isValidHexColor,
  sortTilesByUploadOrder,
  validateSplitterOptions,
  type AspectPresetId,
  type ExportFormat,
  type FitMode,
  type GridPresetId,
  type GridSpec,
  type GridTileSpec,
  type SplitterOptions,
  type ZipEntry,
} from './gridSplit';

type LoadedPhoto = {
  source: HTMLImageElement | HTMLCanvasElement;
  width: number;
  height: number;
  name: string;
  objectUrl: string | null;
  isSample: boolean;
};

type UploadError = {
  key: string;
  name?: string;
};

const GRID_LABEL_KEYS: Record<GridPresetId, string> = {
  '3x3': 'grid3x3',
  '3x2': 'grid3x2',
  '3x1': 'grid3x1',
  '3x4': 'grid3x4',
};

const ASPECT_LABEL_KEYS: Record<AspectPresetId, string> = {
  '1:1': 'aspect1x1',
  '4:5': 'aspect4x5',
  '3:4': 'aspect3x4',
};

const FIT_LABEL_KEYS: Record<FitMode, string> = {
  cover: 'fitCover',
  contain: 'fitContain',
};

const FORMAT_LABEL_KEYS: Record<ExportFormat, string> = {
  'image/jpeg': 'formatJpeg',
  'image/png': 'formatPng',
  'image/webp': 'formatWebp',
};

function interpolate(template: string, params: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(params)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

/**
 * Generates a rich, high-resolution geometric sunset & mountain lake canvas locally
 * so visitors immediately see a realistic Instagram mosaic grid and can export a real ZIP.
 */
function renderGeometricSampleCanvas(): HTMLCanvasElement {
  const size = BOUNDS.sampleWidth;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 1. Twilight-to-apricot sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, size * 0.64);
  sky.addColorStop(0, '#0f172a');
  sky.addColorStop(0.26, '#312e81');
  sky.addColorStop(0.55, '#7c3aed');
  sky.addColorStop(0.78, '#db2777');
  sky.addColorStop(1, '#fb923c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size * 0.64);

  // 2. Subtle geometric starfield in upper sky
  const stars: readonly [number, number, number, number][] = [
    [0.12, 0.08, 4.5, 0.72],
    [0.24, 0.14, 3, 0.55],
    [0.37, 0.06, 5, 0.85],
    [0.49, 0.12, 3, 0.5],
    [0.63, 0.07, 4.5, 0.75],
    [0.74, 0.15, 3.5, 0.6],
    [0.86, 0.09, 5, 0.82],
    [0.92, 0.21, 3, 0.52],
    [0.08, 0.22, 3.5, 0.58],
    [0.19, 0.26, 2.5, 0.45],
    [0.54, 0.21, 4, 0.68],
    [0.79, 0.25, 2.8, 0.48],
    [0.41, 0.19, 3, 0.52],
    [0.68, 0.18, 2.6, 0.42],
  ];
  for (const [sx, sy, sr, alpha] of stars) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(sx * size, sy * size, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Soft geometric halo rings & radiant sun disk
  const sunX = size * 0.5;
  const sunY = size * 0.46;
  const sunR = size * 0.16;

  ctx.save();
  ctx.fillStyle = 'rgba(253, 186, 116, 0.16)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 1.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(253, 224, 71, 0.2)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 1.42, 0, Math.PI * 2);
  ctx.fill();

  const sunGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
  sunGrad.addColorStop(0, '#fef08a');
  sunGrad.addColorStop(0.55, '#fb923c');
  sunGrad.addColorStop(1, '#e11d48');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Stylized architectural diagonal light beams
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.3);
  ctx.lineTo(size * 0.42, size * 0.54);
  ctx.lineTo(0, size * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size, size * 0.28);
  ctx.lineTo(size * 0.58, size * 0.54);
  ctx.lineTo(size, size * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. Distant ridge layer
  ctx.fillStyle = '#4c1d95';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.64);
  ctx.lineTo(0, size * 0.49);
  ctx.lineTo(size * 0.16, size * 0.39);
  ctx.lineTo(size * 0.33, size * 0.5);
  ctx.lineTo(size * 0.52, size * 0.42);
  ctx.lineTo(size * 0.71, size * 0.51);
  ctx.lineTo(size * 0.87, size * 0.37);
  ctx.lineTo(size, size * 0.48);
  ctx.lineTo(size, size * 0.64);
  ctx.closePath();
  ctx.fill();

  // 6. Midground sunlit geometric peaks
  const midGrad = ctx.createLinearGradient(0, size * 0.4, 0, size * 0.64);
  midGrad.addColorStop(0, '#312e81');
  midGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = midGrad;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.64);
  ctx.lineTo(0, size * 0.55);
  ctx.lineTo(size * 0.24, size * 0.44);
  ctx.lineTo(size * 0.46, size * 0.56);
  ctx.lineTo(size * 0.66, size * 0.45);
  ctx.lineTo(size * 0.82, size * 0.54);
  ctx.lineTo(size, size * 0.46);
  ctx.lineTo(size, size * 0.64);
  ctx.closePath();
  ctx.fill();

  // Warm rim highlights on peak slopes
  ctx.save();
  ctx.fillStyle = 'rgba(251, 146, 60, 0.28)';
  ctx.beginPath();
  ctx.moveTo(size * 0.24, size * 0.44);
  ctx.lineTo(size * 0.34, size * 0.495);
  ctx.lineTo(size * 0.27, size * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size * 0.66, size * 0.45);
  ctx.lineTo(size * 0.58, size * 0.5);
  ctx.lineTo(size * 0.64, size * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 7. Foreground dark mountain framing flanks
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.64);
  ctx.lineTo(0, size * 0.51);
  ctx.lineTo(size * 0.14, size * 0.57);
  ctx.lineTo(size * 0.29, size * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size, size * 0.64);
  ctx.lineTo(size, size * 0.52);
  ctx.lineTo(size * 0.86, size * 0.56);
  ctx.lineTo(size * 0.72, size * 0.64);
  ctx.closePath();
  ctx.fill();

  // 8. Mirror lake reflection
  const lake = ctx.createLinearGradient(0, size * 0.64, 0, size);
  lake.addColorStop(0, '#db2777');
  lake.addColorStop(0.24, '#6d28d9');
  lake.addColorStop(0.58, '#1e1b4b');
  lake.addColorStop(1, '#090d1a');
  ctx.fillStyle = lake;
  ctx.fillRect(0, size * 0.64, size, size * 0.36);

  // Shimmering sun reflection bands across the water
  for (let i = 0; i < 18; i += 1) {
    const t = i / 17;
    const y = size * (0.652 + t * 0.29);
    const barW = size * (0.28 - t * 0.14 + Math.sin(i * 1.9) * 0.045);
    const barH = 8 + t * 14;
    ctx.save();
    ctx.globalAlpha = 0.52 * (1 - t * 0.65);
    ctx.fillStyle = i < 5 ? '#fef08a' : i < 11 ? '#fdba74' : '#f472b6';
    ctx.fillRect((size - barW) / 2, y, barW, barH);
    ctx.restore();
  }

  // Crisp horizon line
  ctx.save();
  ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
  ctx.fillRect(0, size * 0.639, size, 4);
  ctx.restore();

  // Minimalist geometric foreground arch framing the bottom corners
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle corner dot accents so every grid tile feels balanced
  ctx.save();
  ctx.fillStyle = 'rgba(254, 243, 199, 0.35)';
  ctx.beginPath();
  ctx.arc(size * 0.12, size * 0.88, 12, 0, Math.PI * 2);
  ctx.arc(size * 0.88, size * 0.88, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return canvas;
}

function renderFullMosaicCanvas(
  photo: LoadedPhoto,
  spec: GridSpec,
  options: SplitterOptions,
  scale = 1,
): HTMLCanvasElement {
  const width = Math.max(1, Math.round(spec.canvasWidth * scale));
  const height = Math.max(1, Math.round(spec.canvasHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const bg = isValidHexColor(options.backgroundColor)
    ? options.backgroundColor
    : BOUNDS.defaultBackgroundColor;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const placement = computeImagePlacement(
    photo.width,
    photo.height,
    width,
    height,
    options.fitMode,
    options.panX,
    options.panY,
    options.zoom,
  );

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    photo.source,
    placement.drawX,
    placement.drawY,
    placement.drawWidth,
    placement.drawHeight,
  );

  return canvas;
}

function sliceTileCanvas(
  mosaic: HTMLCanvasElement,
  tile: GridTileSpec,
  scale: number,
): HTMLCanvasElement {
  const tw = Math.max(1, Math.round(tile.width * scale));
  const th = Math.max(1, Math.round(tile.height * scale));
  const tx = Math.round(tile.x * scale);
  const ty = Math.round(tile.y * scale);
  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(mosaic, tx, ty, tw, th, 0, 0, tw, th);
  return canvas;
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (blob) => resolve(blob),
        format,
        format === 'image/png' ? undefined : quality,
      );
    } catch {
      resolve(null);
    }
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const tileCanvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});

  const [options, setOptions] = useState<SplitterOptions>(DEFAULT_OPTIONS);
  const [photo, setPhoto] = useState<LoadedPhoto | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<UploadError | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [isPackingZip, setIsPackingZip] = useState<boolean>(false);

  const revokeCurrentObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const loadSamplePhoto = useCallback(() => {
    revokeCurrentObjectUrl();
    const canvas = renderGeometricSampleCanvas();
    setPhoto({
      source: canvas,
      width: canvas.width,
      height: canvas.height,
      name: ui.sampleTitleLabel,
      objectUrl: null,
      isSample: true,
    });
    setUploadError(null);
    setExportError(null);
    setExportSuccess(null);
  }, [revokeCurrentObjectUrl, ui.sampleTitleLabel]);

  // Auto-load scenic geometric sample canvas on client mount (SSR-safe)
  useEffect(() => {
    const canvas = renderGeometricSampleCanvas();
    setPhoto({
      source: canvas,
      width: canvas.width,
      height: canvas.height,
      name: ui.sampleTitleLabel,
      objectUrl: null,
      isSample: true,
    });
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [ui.sampleTitleLabel]);

  const gridSpec = useMemo(
    () => computeGridSpec(options.gridId, options.aspectId),
    [options.gridId, options.aspectId],
  );

  const visualTiles = useMemo(
    () => computeGridTiles(options.gridId, options.aspectId, options.format),
    [options.gridId, options.aspectId, options.format],
  );

  const uploadSequenceTiles = useMemo(() => sortTilesByUploadOrder(visualTiles), [visualTiles]);

  const zipFilename = useMemo(
    () => buildZipFilename(options.gridId, options.aspectId, options.format),
    [options.gridId, options.aspectId, options.format],
  );

  const validationErrors = useMemo(() => validateSplitterOptions(options), [options]);
  const optionsValid = validationErrors.length === 0;

  const placementPreview = useMemo(() => {
    if (!photo) return null;
    return computeImagePlacement(
      photo.width,
      photo.height,
      gridSpec.canvasWidth,
      gridSpec.canvasHeight,
      options.fitMode,
      options.panX,
      options.panY,
      options.zoom,
    );
  }, [gridSpec.canvasHeight, gridSpec.canvasWidth, options.fitMode, options.panX, options.panY, options.zoom, photo]);

  // Paint every live preview tile canvas efficiently whenever framing/layout/photo changes
  useEffect(() => {
    if (!photo || !optionsValid) return;

    const maxPreviewWidth = 1080;
    const previewScale = Math.min(1, maxPreviewWidth / gridSpec.canvasWidth);
    const mosaic = renderFullMosaicCanvas(photo, gridSpec, options, previewScale);

    for (const tile of visualTiles) {
      const target = tileCanvasRefs.current[tile.id];
      if (!target) continue;
      const tw = Math.max(1, Math.round(tile.width * previewScale));
      const th = Math.max(1, Math.round(tile.height * previewScale));
      if (target.width !== tw || target.height !== th) {
        target.width = tw;
        target.height = th;
      }
      const ctx = target.getContext('2d');
      if (!ctx) continue;
      ctx.clearRect(0, 0, tw, th);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const tx = Math.round(tile.x * previewScale);
      const ty = Math.round(tile.y * previewScale);
      ctx.drawImage(mosaic, tx, ty, tw, th, 0, 0, tw, th);
    }
  }, [gridSpec, options, optionsValid, photo, visualTiles]);

  const handleFileSelected = useCallback(
    async (file: File | null | undefined) => {
      if (!file) return;
      setExportError(null);
      setExportSuccess(null);

      if (!isAcceptedImageMime(file.type)) {
        setUploadError({ key: 'errorUnsupportedFile', name: file.name });
        return;
      }
      if (file.size > BOUNDS.maxFileSizeBytes) {
        setUploadError({ key: 'errorFileTooLarge', name: file.name });
        return;
      }

      const nextUrl = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('decode'));
          el.src = nextUrl;
        });
        revokeCurrentObjectUrl();
        objectUrlRef.current = nextUrl;
        setPhoto({
          source: img,
          width: img.naturalWidth || 1,
          height: img.naturalHeight || 1,
          name: file.name,
          objectUrl: nextUrl,
          isSample: false,
        });
        setOptions((prev) => ({ ...prev, panX: 0, panY: 0, zoom: 1 }));
        setUploadError(null);
      } catch {
        URL.revokeObjectURL(nextUrl);
        setUploadError({ key: 'errorDecodeFailed', name: file.name });
      }
    },
    [revokeCurrentObjectUrl],
  );

  const handleDownloadSingleTile = useCallback(
    async (tile: GridTileSpec) => {
      if (!photo) {
        setExportError(ui.errorNoImage);
        return;
      }
      if (!optionsValid) return;

      setExportError(null);
      setExportSuccess(null);
      const mosaic = renderFullMosaicCanvas(photo, gridSpec, options, 1);
      const tileCanvas = sliceTileCanvas(mosaic, tile, 1);
      const blob = await canvasToBlobAsync(tileCanvas, options.format, options.qualityPct / 100);
      if (!blob) {
        setExportError(ui.errorExportFailed);
        return;
      }
      triggerBlobDownload(blob, tile.filename);
    },
    [gridSpec, options, optionsValid, photo, ui.errorExportFailed, ui.errorNoImage],
  );

  const handleDownloadZip = useCallback(async () => {
    if (!photo) {
      setExportError(ui.errorNoImage);
      return;
    }
    if (!optionsValid || isPackingZip) return;

    setExportError(null);
    setExportSuccess(null);
    setIsPackingZip(true);

    try {
      const mosaic = renderFullMosaicCanvas(photo, gridSpec, options, 1);
      const entries: ZipEntry[] = [];

      for (const tile of uploadSequenceTiles) {
        const tileCanvas = sliceTileCanvas(mosaic, tile, 1);
        const blob = await canvasToBlobAsync(tileCanvas, options.format, options.qualityPct / 100);
        if (!blob) {
          setExportError(ui.errorExportFailed);
          return;
        }
        const buffer = await blob.arrayBuffer();
        entries.push({
          name: tile.filename,
          data: new Uint8Array(buffer),
        });
      }

      const zipBytes = buildStoredZip(entries);
      const zipBlob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
      triggerBlobDownload(zipBlob, zipFilename);

      setExportSuccess(
        interpolate(ui.downloadSuccess, {
          size: formatBytes(lang, zipBytes.length),
          count: formatNumber(lang, entries.length),
        }),
      );
    } catch {
      setExportError(ui.errorExportFailed);
    } finally {
      setIsPackingZip(false);
    }
  }, [
    gridSpec,
    isPackingZip,
    lang,
    options,
    optionsValid,
    photo,
    ui.downloadSuccess,
    ui.errorExportFailed,
    ui.errorNoImage,
    uploadSequenceTiles,
    zipFilename,
  ]);

  function updateOption<K extends keyof SplitterOptions>(key: K, value: SplitterOptions[K]) {
    setOptions((prev) => ({ ...prev, [key]: value }));
    setExportSuccess(null);
  }

  const handleResetFraming = () => {
    setOptions((prev) => ({
      ...prev,
      panX: 0,
      panY: 0,
      zoom: 1,
      fitMode: 'cover',
    }));
    setExportSuccess(null);
  };

  const formatTileBadge = (tile: GridTileSpec): string => {
    const orderStr = formatNumber(lang, tile.uploadOrder);
    if (tile.isFirst) {
      return interpolate(ui.uploadBadgeFirst, { order: orderStr });
    }
    if (tile.isLast) {
      return interpolate(ui.uploadBadgeLast, { order: orderStr });
    }
    return interpolate(ui.uploadBadgeMid, { order: orderStr });
  };

  return (
    <div className="stack" dir={dir}>
      {/* Source Upload Panel */}
      <section className="panel stack" aria-label={ui.sourceHeading} style={{ gap: '0.75rem' }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            void handleFileSelected(file);
            e.target.value = '';
          }}
        />

        <div
          role="button"
          tabIndex={0}
          aria-label={ui.dropzoneTitle}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer?.files?.[0];
            void handleFileSelected(file);
          }}
          style={{
            border: `2px dashed ${isDragging ? 'var(--accent, #2563eb)' : 'var(--border, rgba(125,125,125,0.35))'}`,
            borderRadius: '0.85rem',
            padding: '1.15rem 1rem',
            textAlign: 'center',
            cursor: 'pointer',
            background: isDragging ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
            transition: 'border-color 140ms ease, background 140ms ease',
          }}
        >
          <div className="stack" style={{ gap: '0.3rem', alignItems: 'center' }}>
            <IconUpload size={26} aria-hidden="true" />
            <strong>{ui.dropzoneTitle}</strong>
            <span className="meta">{ui.dropzoneHint}</span>
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <button
            type="button"
            className="btn primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <IconPhotoUp size={18} aria-hidden="true" />
            {ui.choosePhotoBtn}
          </button>
          <button type="button" className="btn" onClick={loadSamplePhoto}>
            <IconSparkles size={18} aria-hidden="true" />
            {ui.loadSampleBtn}
          </button>
          {photo && (
            <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
              {interpolate(ui.sourceSizeLabel, {
                width: formatNumber(lang, photo.width),
                height: formatNumber(lang, photo.height),
              })}
            </span>
          )}
        </div>

        {photo?.isSample && (
          <div
            className="row"
            style={{
              gap: '0.45rem',
              justifyContent: 'flex-start',
              alignItems: 'center',
              fontSize: '0.9rem',
            }}
          >
            <IconInfoCircle size={17} aria-hidden="true" />
            <span className="meta">{ui.sampleNotice}</span>
          </div>
        )}

        {uploadError && (
          <div
            className="panel"
            role="alert"
            style={{ borderColor: 'var(--bad, #dc2626)', padding: '0.65rem 0.9rem' }}
          >
            {uploadError.name
              ? interpolate(ui[uploadError.key], { name: uploadError.name })
              : ui[uploadError.key]}
          </div>
        )}
      </section>

      {validationErrors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <strong>{ui.fixErrorsTitle}</strong>
          <ul style={{ margin: '0.4rem 0 0', paddingInlineStart: '1.25rem' }}>
            {validationErrors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="split">
        {/* Left Controls */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Grid Layout & Ratio */}
          <section className="panel stack" style={{ gap: '0.8rem' }}>
            <h2
              style={{
                margin: 0,
                fontSize: '1.05rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconLayoutGrid size={19} aria-hidden="true" />
              {ui.gridHeading}
            </h2>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.gridPresetLabel}</span>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '0.4rem',
                }}
              >
                {GRID_PRESET_ORDER.map((presetId) => (
                  <button
                    key={presetId}
                    type="button"
                    aria-pressed={options.gridId === presetId}
                    className={`btn ${options.gridId === presetId ? 'primary' : ''}`}
                    style={{ justifyContent: 'center' }}
                    onClick={() => updateOption('gridId', presetId)}
                  >
                    {ui[GRID_LABEL_KEYS[presetId]]}
                  </button>
                ))}
              </div>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.aspectPresetLabel}</span>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                  gap: '0.4rem',
                }}
              >
                {ASPECT_PRESET_ORDER.map((aspectId) => {
                  const preset = ASPECT_PRESETS[aspectId];
                  return (
                    <button
                      key={aspectId}
                      type="button"
                      aria-pressed={options.aspectId === aspectId}
                      className={`btn ${options.aspectId === aspectId ? 'primary' : ''}`}
                      style={{
                        flexDirection: 'column',
                        gap: '0.1rem',
                        paddingBlock: '0.5rem',
                        justifyContent: 'center',
                      }}
                      onClick={() => updateOption('aspectId', aspectId)}
                    >
                      <span>{ui[ASPECT_LABEL_KEYS[aspectId]]}</span>
                      <span
                        style={{
                          fontSize: '0.74rem',
                          opacity: 0.82,
                          direction: 'ltr',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {interpolate(ui.tileDimsTag, {
                          w: formatNumber(lang, preset.tileWidth),
                          h: formatNumber(lang, preset.tileHeight),
                        })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Framing & Crop */}
          <section className="panel stack" style={{ gap: '0.8rem' }}>
            <div
              className="row"
              style={{ alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.05rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <IconAdjustments size={19} aria-hidden="true" />
                {ui.framingHeading}
              </h2>
              <button
                type="button"
                className="btn"
                style={{ paddingBlock: '0.3rem', paddingInline: '0.65rem', fontSize: '0.85rem' }}
                onClick={handleResetFraming}
              >
                <IconRefresh size={15} aria-hidden="true" />
                {ui.resetFramingBtn || common.reset}
              </button>
            </div>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.fitModeLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {FIT_MODE_ORDER.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={options.fitMode === mode}
                    className={`btn ${options.fitMode === mode ? 'primary' : ''}`}
                    onClick={() => updateOption('fitMode', mode)}
                  >
                    {ui[FIT_LABEL_KEYS[mode]]}
                  </button>
                ))}
              </div>
              <span className="meta">
                {options.fitMode === 'cover' ? ui.fitHintCover : ui.fitHintContain}
              </span>
            </div>

            <Range
              label={ui.panXLabel}
              value={options.panX}
              min={BOUNDS.panMin}
              max={BOUNDS.panMax}
              step={1}
              unit="%"
              onChange={(val) => updateOption('panX', val)}
            />

            <Range
              label={ui.panYLabel}
              value={options.panY}
              min={BOUNDS.panMin}
              max={BOUNDS.panMax}
              step={1}
              unit="%"
              onChange={(val) => updateOption('panY', val)}
            />

            <Range
              label={ui.zoomLabel}
              value={options.zoom}
              min={BOUNDS.zoomMin}
              max={BOUNDS.zoomMax}
              step={BOUNDS.zoomStep}
              unit="×"
              onChange={(val) => updateOption('zoom', val)}
            />

            <div className="stack" style={{ gap: '0.4rem' }}>
              <label htmlFor={`${uid}-bg-hex`}>
                <span>{ui.bgColorLabel}</span>
              </label>
              <div className="row" style={{ gap: '0.5rem', alignItems: 'center', justifyContent: 'flex-start' }}>
                <input
                  type="color"
                  aria-label={ui.bgColorPickerAria}
                  value={isValidHexColor(options.backgroundColor) ? options.backgroundColor : '#0f172a'}
                  onChange={(e) => updateOption('backgroundColor', e.target.value)}
                  style={{
                    width: '2.6rem',
                    height: '2.35rem',
                    padding: '0.15rem',
                    borderRadius: '0.45rem',
                    border: '1px solid var(--border, rgba(125,125,125,0.35))',
                    cursor: 'pointer',
                    background: 'transparent',
                  }}
                />
                <input
                  id={`${uid}-bg-hex`}
                  type="text"
                  aria-label={ui.bgColorInputAria}
                  value={options.backgroundColor}
                  onChange={(e) => updateOption('backgroundColor', e.target.value)}
                  maxLength={7}
                  style={{
                    width: '8rem',
                    direction: 'ltr',
                    fontVariantNumeric: 'tabular-nums',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  }}
                />
              </div>
              <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
                {BACKGROUND_SWATCHES.map((swatch) => {
                  const selected = options.backgroundColor.toLowerCase() === swatch.toLowerCase();
                  return (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={swatch}
                      aria-pressed={selected}
                      onClick={() => updateOption('backgroundColor', swatch)}
                      style={{
                        width: '1.85rem',
                        height: '1.85rem',
                        borderRadius: '999px',
                        backgroundColor: swatch,
                        border: selected
                          ? '3px solid var(--accent, #2563eb)'
                          : '1px solid rgba(148,163,184,0.65)',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          {/* Preview Overlays */}
          <section className="panel stack" style={{ gap: '0.55rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.previewOptionsHeading}</h2>
            <label
              className="row"
              style={{ gap: '0.55rem', justifyContent: 'flex-start', alignItems: 'center', cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                checked={options.showGridGap}
                onChange={(e) => updateOption('showGridGap', e.target.checked)}
              />
              <span>{ui.toggleGridGap}</span>
            </label>
            <label
              className="row"
              style={{ gap: '0.55rem', justifyContent: 'flex-start', alignItems: 'center', cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                checked={options.showUploadOrder}
                onChange={(e) => updateOption('showUploadOrder', e.target.checked)}
              />
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                {options.showUploadOrder ? (
                  <IconEye size={16} aria-hidden="true" />
                ) : (
                  <IconEyeOff size={16} aria-hidden="true" />
                )}
                {ui.toggleUploadOrder}
              </span>
            </label>
          </section>
        </div>

        {/* Right Live Preview & Export */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Stats Bar */}
          <section className="panel stack" style={{ gap: '0.65rem' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
                gap: '0.55rem',
              }}
            >
              <div className="stat">
                <span>{ui.statMosaicSize}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${formatNumber(lang, gridSpec.canvasWidth)} × ${formatNumber(lang, gridSpec.canvasHeight)} ${ui.pxUnit}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statTileSize}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${formatNumber(lang, gridSpec.tileWidth)} × ${formatNumber(lang, gridSpec.tileHeight)} ${ui.pxUnit}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statTileCount}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(lang, gridSpec.totalTiles)}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statMegapixels}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {`${formatNumber(lang, gridSpec.megapixels, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.mpUnit}`}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statAspectRatio}</span>
                <strong style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                  {gridSpec.aspectRatioLabel}
                </strong>
              </div>
            </div>
          </section>

          {/* Instagram Profile Grid Preview */}
          <section className="panel stack" style={{ gap: '0.7rem' }}>
            <div
              className="row"
              style={{ alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.05rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <IconPhoto size={19} aria-hidden="true" />
                {ui.previewHeading}
              </h2>
              {placementPreview && (
                <span
                  className="meta"
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    padding: '0.18rem 0.55rem',
                    borderRadius: '999px',
                    border: '1px solid var(--border, rgba(125,125,125,0.3))',
                  }}
                >
                  {placementPreview.isCropped ? ui.cropBadgeCropped : ui.cropBadgeFull}
                </span>
              )}
            </div>

            <span className="meta">{ui.previewSubtitle}</span>

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                padding: '0.75rem',
                borderRadius: '0.75rem',
                border: '1px solid var(--border, rgba(125,125,125,0.25))',
                background: 'rgba(15, 23, 42, 0.04)',
              }}
            >
              <div
                style={{
                  width: '100%',
                  maxWidth: '460px',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${gridSpec.cols}, minmax(0, 1fr))`,
                  gap: options.showGridGap ? `${BOUNDS.previewGapPx}px` : '0px',
                  background: options.showGridGap ? 'rgba(255, 255, 255, 0.92)' : 'transparent',
                  padding: options.showGridGap ? `${BOUNDS.previewGapPx}px` : '0px',
                  borderRadius: '0.4rem',
                  direction: 'ltr',
                  boxShadow: '0 8px 28px rgba(15, 23, 42, 0.14)',
                }}
              >
                {visualTiles.map((tile) => {
                  const badgeBg = tile.isFirst
                    ? 'rgba(22, 163, 74, 0.92)'
                    : tile.isLast
                      ? 'rgba(37, 99, 235, 0.92)'
                      : 'rgba(15, 23, 42, 0.78)';
                  return (
                    <div
                      key={tile.id}
                      style={{
                        position: 'relative',
                        width: '100%',
                        aspectRatio: `${tile.width} / ${tile.height}`,
                        overflow: 'hidden',
                        backgroundColor: isValidHexColor(options.backgroundColor)
                          ? options.backgroundColor
                          : '#0f172a',
                      }}
                    >
                      <canvas
                        ref={(el) => {
                          tileCanvasRefs.current[tile.id] = el;
                        }}
                        role="img"
                        aria-label={interpolate(ui.tileCanvasAria, {
                          order: formatNumber(lang, tile.uploadOrder),
                          row: formatNumber(lang, tile.row + 1),
                          col: formatNumber(lang, tile.col + 1),
                        })}
                        style={{
                          display: 'block',
                          width: '100%',
                          height: '100%',
                        }}
                      />
                      {options.showUploadOrder && (
                        <span
                          aria-label={interpolate(ui.uploadOrderBadgeAria, {
                            order: formatNumber(lang, tile.uploadOrder),
                            total: formatNumber(lang, gridSpec.totalTiles),
                          })}
                          style={{
                            position: 'absolute',
                            top: '0.35rem',
                            left: '0.35rem',
                            padding: '0.16rem 0.42rem',
                            borderRadius: '999px',
                            backgroundColor: badgeBg,
                            color: '#ffffff',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            lineHeight: 1.25,
                            direction: 'ltr',
                            fontVariantNumeric: 'tabular-nums',
                            pointerEvents: 'none',
                            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.3)',
                          }}
                        >
                          {formatTileBadge(tile)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {placementPreview && (
              <div className="meta" style={{ fontSize: '0.84rem', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                {`${ui.zoomLabel}: ${formatPercent(lang, options.zoom)} · X ${options.panX > 0 ? '+' : ''}${options.panX}% · Y ${options.panY > 0 ? '+' : ''}${options.panY}%`}
              </div>
            )}
          </section>

          {/* Export & ZIP Download */}
          <section className="panel stack" style={{ gap: '0.8rem' }}>
            <h2
              style={{
                margin: 0,
                fontSize: '1.05rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconFileDownload size={19} aria-hidden="true" />
              {ui.exportHeading}
            </h2>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.formatLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {EXPORT_FORMAT_ORDER.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    aria-pressed={options.format === fmt}
                    className={`btn ${options.format === fmt ? 'primary' : ''}`}
                    onClick={() => updateOption('format', fmt)}
                  >
                    {ui[FORMAT_LABEL_KEYS[fmt]]}
                  </button>
                ))}
              </div>
            </div>

            {options.format !== 'image/png' && (
              <Range
                label={ui.qualityLabel}
                value={options.qualityPct}
                min={BOUNDS.qualityMin}
                max={BOUNDS.qualityMax}
                step={BOUNDS.qualityStep}
                unit="%"
                onChange={(val) => updateOption('qualityPct', val)}
              />
            )}

            <div className="stack" style={{ gap: '0.25rem' }}>
              <span className="meta">{ui.zipFilenameLabel}</span>
              <code
                className="output"
                dir="ltr"
                style={{ fontSize: '0.86rem', wordBreak: 'break-all' }}
              >
                {zipFilename}
              </code>
            </div>

            {exportError && (
              <div role="alert" style={{ color: 'var(--bad, #dc2626)', fontWeight: 600 }}>
                {exportError}
              </div>
            )}

            {exportSuccess && (
              <div
                role="status"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  color: 'var(--good, #15803d)',
                  fontWeight: 600,
                }}
              >
                <IconCheck size={18} aria-hidden="true" />
                <span>{exportSuccess}</span>
              </div>
            )}

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!photo || !optionsValid || isPackingZip}
                onClick={() => {
                  void handleDownloadZip();
                }}
              >
                <IconFileDownload size={18} aria-hidden="true" />
                {isPackingZip ? ui.packingZip : ui.downloadZipBtn}
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Reverse Upload Sequence & Individual Tile Downloads */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.tilesHeading}</h2>
        <span className="meta">{ui.tilesHint}</span>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colOrder}</th>
                <th>{ui.colPosition}</th>
                <th>{ui.colFilename}</th>
                <th>{ui.colAction}</th>
              </tr>
            </thead>
            <tbody>
              {uploadSequenceTiles.map((tile) => (
                <tr key={tile.id}>
                  <td style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                    <strong>{`#${formatNumber(lang, tile.uploadOrder)}`}</strong>
                    {tile.isFirst && (
                      <span
                        className="meta"
                        style={{
                          marginInlineStart: '0.4rem',
                          color: 'var(--good, #15803d)',
                          fontWeight: 600,
                        }}
                      >
                        {ui.tagFirst}
                      </span>
                    )}
                    {tile.isLast && (
                      <span
                        className="meta"
                        style={{
                          marginInlineStart: '0.4rem',
                          color: 'var(--accent, #2563eb)',
                          fontWeight: 600,
                        }}
                      >
                        {ui.tagLast}
                      </span>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {interpolate(ui.positionValue, {
                      row: formatNumber(lang, tile.row + 1),
                      col: formatNumber(lang, tile.col + 1),
                    })}
                  </td>
                  <td>
                    <code dir="ltr" style={{ fontSize: '0.84rem' }}>
                      {tile.filename}
                    </code>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      disabled={!photo || !optionsValid}
                      aria-label={interpolate(ui.downloadTileAria, { name: tile.filename })}
                      style={{ paddingBlock: '0.28rem', paddingInline: '0.6rem', fontSize: '0.84rem' }}
                      onClick={() => {
                        void handleDownloadSingleTile(tile);
                      }}
                    >
                      <IconDownload size={15} aria-hidden="true" />
                      {ui.downloadTileBtn}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
