import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconArrowDown,
  IconArrowsShuffle,
  IconArrowUp,
  IconColumns,
  IconDownload,
  IconInfoCircle,
  IconLayoutColumns,
  IconLayoutGrid,
  IconPhoto,
  IconRotateClockwise2,
  IconSparkles,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ALIGN_ORDER,
  BACKGROUND_PRESET_ORDER,
  BOUNDS,
  buildCaptionLabel,
  buildOutputFilename,
  CAPTION_POSITION_ORDER,
  computeStitchLayout,
  DEFAULT_OPTIONS,
  EXPORT_FORMAT_ORDER,
  isAcceptedImageMime,
  isValidHexColor,
  LAYOUT_MODE_ORDER,
  MAX_DIMENSION_PRESETS,
  moveItem,
  nextRotation,
  removeItemById,
  resolveBackgroundColor,
  reverseItems,
  SAMPLE_SLIDES,
  SIZING_STRATEGY_ORDER,
  validateStitchOptions,
  type BackgroundPreset,
  type CaptionPosition,
  type CrossAlign,
  type ExportFormat,
  type LayoutMode,
  type SampleSlideSpec,
  type SizingStrategy,
  type StitchItem,
  type StitchLayout,
  type StitchOptions,
} from './stitcher';

type LoadedAsset = StitchItem & {
  thumbUrl: string;
  objectUrl: string | null;
  source: HTMLImageElement | HTMLCanvasElement | null;
  isSample: boolean;
};

type UploadNotice = {
  key: string;
  params?: Record<string, string>;
};

const MODE_KEYS: Record<LayoutMode, string> = {
  vertical: 'modeVertical',
  horizontal: 'modeHorizontal',
  grid: 'modeGrid',
};

const SIZING_KEYS: Record<SizingStrategy, string> = {
  'match-width': 'sizingMatchWidth',
  'match-height': 'sizingMatchHeight',
  'fit-largest': 'sizingFitLargest',
  'fit-smallest': 'sizingFitSmallest',
  original: 'sizingOriginal',
};

const ALIGN_KEYS: Record<CrossAlign, string> = {
  start: 'alignStart',
  center: 'alignCenter',
  end: 'alignEnd',
};

const BG_KEYS: Record<BackgroundPreset, string> = {
  transparent: 'bgTransparent',
  white: 'bgWhite',
  dark: 'bgDark',
  custom: 'bgCustom',
};

const CAPTION_KEYS: Record<CaptionPosition, string> = {
  none: 'captionNone',
  below: 'captionBelow',
  overlay: 'captionOverlay',
};

const FORMAT_KEYS: Record<ExportFormat, string> = {
  'image/png': 'formatPng',
  'image/jpeg': 'formatJpeg',
  'image/webp': 'formatWebp',
};

function interpolate(template: string, params: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(params)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

function isDarkHex(hex: string): boolean {
  if (!isValidHexColor(hex)) return false;
  const clean = hex.trim().slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.52;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  if (r <= 0.1) {
    ctx.rect(x, y, w, h);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderSampleSlideCanvas(spec: SampleSlideSpec, subtitle: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const grad = ctx.createLinearGradient(0, 0, spec.width, spec.height);
  grad.addColorStop(0, spec.bgStart);
  grad.addColorStop(1, spec.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, spec.width, spec.height);

  // Tasteful soft geometric motif
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = spec.accent;
  ctx.beginPath();
  ctx.arc(spec.width * 0.82, spec.height * 0.24, Math.min(spec.width, spec.height) * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.1;
  ctx.beginPath();
  ctx.arc(spec.width * 0.16, spec.height * 0.88, Math.min(spec.width, spec.height) * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp subtle horizon line
  ctx.save();
  ctx.strokeStyle = spec.accent;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, spec.height - 96);
  ctx.lineTo(spec.width - 42, spec.height - 96);
  ctx.stroke();
  ctx.restore();

  // Badge pill
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  traceRoundedRect(ctx, 42, 42, 76, 42, 21);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.badge, 80, 63);
  ctx.restore();

  // Title & dimensions
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const titleSize = Math.round(Math.min(spec.width, spec.height) * 0.085);
  ctx.font = `700 ${Math.max(26, titleSize)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(subtitle, 42, spec.height - 118);

  ctx.fillStyle = spec.accent;
  ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${spec.width} × ${spec.height} px  ·  ${spec.ratioLabel}`, 42, spec.height - 54);
  ctx.restore();

  return canvas;
}

function drawStitchToCanvas(
  canvas: HTMLCanvasElement,
  layout: StitchLayout,
  assets: readonly LoadedAsset[],
  options: StitchOptions,
  format: ExportFormat,
  renderScale = 1,
): void {
  const targetW = Math.max(1, Math.round(layout.width * renderScale));
  const targetH = Math.max(1, Math.round(layout.height * renderScale));
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, targetW, targetH);

  const resolvedBg = resolveBackgroundColor(options.backgroundPreset, options.backgroundColor, format);
  if (resolvedBg) {
    ctx.fillStyle = resolvedBg;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  const captionEnabled =
    options.captionPosition !== 'none' && (options.captionShowIndex || options.captionShowFilename);
  const darkBg = resolvedBg ? isDarkHex(resolvedBg) : false;
  const captionInk = darkBg ? '#f1f5f9' : '#0f172a';

  const assetMap = new Map<string, LoadedAsset>();
  for (const asset of assets) {
    assetMap.set(asset.id, asset);
  }

  for (const tile of layout.tiles) {
    const asset = assetMap.get(tile.id);
    if (!asset?.source) continue;

    const tx = tile.x * renderScale;
    const ty = tile.y * renderScale;
    const tw = tile.width * renderScale;
    const th = tile.height * renderScale;
    const tr = tile.radius * renderScale;

    ctx.save();
    traceRoundedRect(ctx, tx, ty, tw, th, tr);
    ctx.clip();

    // Draw rotated source centered inside tile box
    const cx = tx + tw / 2;
    const cy = ty + th / 2;
    ctx.save();
    ctx.translate(cx, cy);
    if (tile.rotation !== 0) {
      ctx.rotate((tile.rotation * Math.PI) / 180);
    }
    const swapped = tile.rotation === 90 || tile.rotation === 270;
    const drawW = swapped ? th : tw;
    const drawH = swapped ? tw : th;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.source, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    if (captionEnabled && options.captionPosition === 'overlay') {
      const label = buildCaptionLabel(
        tile.name,
        tile.index,
        options.captionShowIndex,
        options.captionShowFilename,
      );
      if (label) {
        const fontPx = Math.max(9, Math.round(layout.captionFontSize * renderScale));
        const barH = Math.round(fontPx * 1.9);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(tx, ty + th - barH, tw, barH);
        ctx.fillStyle = '#f8fafc';
        ctx.font = `600 ${fontPx}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, tx + tw / 2, ty + th - barH / 2, Math.max(20, tw - fontPx));
      }
    }

    ctx.restore();

    if (captionEnabled && options.captionPosition === 'below' && tile.captionHeight > 0) {
      const label = buildCaptionLabel(
        tile.name,
        tile.index,
        options.captionShowIndex,
        options.captionShowFilename,
      );
      if (label) {
        const fontPx = Math.max(9, Math.round(layout.captionFontSize * renderScale));
        const ch = tile.captionHeight * renderScale;
        ctx.save();
        ctx.fillStyle = captionInk;
        ctx.font = `600 ${fontPx}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, tx + tw / 2, ty + th + ch / 2, Math.max(20, tw - 4));
        ctx.restore();
      }
    }
  }

  if (options.dividerEnabled && layout.dividers.length > 0 && isValidHexColor(options.dividerColor)) {
    ctx.save();
    ctx.strokeStyle = options.dividerColor;
    for (const line of layout.dividers) {
      ctx.lineWidth = Math.max(1, line.width * renderScale);
      ctx.beginPath();
      ctx.moveTo(line.x1 * renderScale, line.y1 * renderScale);
      ctx.lineTo(line.x2 * renderScale, line.y2 * renderScale);
      ctx.stroke();
    }
    ctx.restore();
  }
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

function buildInitialSsrPlaceholders(): LoadedAsset[] {
  return SAMPLE_SLIDES.map((spec) => ({
    id: spec.id,
    name: spec.name,
    width: spec.width,
    height: spec.height,
    rotation: 0,
    thumbUrl: '',
    objectUrl: null,
    source: null,
    isSample: true,
  }));
}

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  const [assets, setAssets] = useState<LoadedAsset[]>(buildInitialSsrPlaceholders);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [options, setOptions] = useState<StitchOptions>(DEFAULT_OPTIONS);
  const [format, setFormat] = useState<ExportFormat>('image/png');
  const [qualityPct, setQualityPct] = useState<number>(92);
  const [uploadNotices, setUploadNotices] = useState<UploadNotice[]>([]);
  const [exportError, setExportError] = useState<string | null>(null);
  const [estimatedBytes, setEstimatedBytes] = useState<number | null>(null);
  const [isEstimating, setIsEstimating] = useState<boolean>(false);
  const [hasHydratedSamples, setHasHydratedSamples] = useState<boolean>(false);

  const sampleLabels = useMemo(
    () => [ui.sampleSlide1Label, ui.sampleSlide2Label, ui.sampleSlide3Label],
    [ui.sampleSlide1Label, ui.sampleSlide2Label, ui.sampleSlide3Label],
  );

  const revokeAssetUrl = useCallback((url: string | null) => {
    if (!url) return;
    if (objectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      objectUrlsRef.current.delete(url);
    }
  }, []);

  const buildSampleAssets = useCallback((): LoadedAsset[] => {
    return SAMPLE_SLIDES.map((spec, idx) => {
      const canvas = renderSampleSlideCanvas(spec, sampleLabels[idx] || spec.name);
      return {
        id: spec.id,
        name: spec.name,
        width: spec.width,
        height: spec.height,
        rotation: 0,
        thumbUrl: canvas.toDataURL('image/jpeg', 0.72),
        objectUrl: null,
        source: canvas,
        isSample: true,
      };
    });
  }, [sampleLabels]);

  // Paint sample demo canvases once mounted in browser (SSR-safe)
  useEffect(() => {
    if (hasHydratedSamples) return;
    setAssets(buildSampleAssets());
    setIsDemoMode(true);
    setHasHydratedSamples(true);
  }, [buildSampleAssets, hasHydratedSamples]);

  // Cleanup any created object URLs on unmount
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      for (const u of urls) {
        URL.revokeObjectURL(u);
      }
      urls.clear();
    };
  }, []);

  const validationErrors = useMemo(() => validateStitchOptions(options), [options]);
  const optionsValid = validationErrors.length === 0;

  const layout = useMemo(
    () => computeStitchLayout(assets, options),
    [assets, options],
  );

  const outputFilename = useMemo(
    () => buildOutputFilename(options.mode, assets.length, format, layout.width, layout.height),
    [assets.length, format, layout.height, layout.width, options.mode],
  );

  const hasAllSources = useMemo(
    () => assets.length > 0 && assets.every((a) => a.source !== null),
    [assets],
  );

  const showCheckerboard =
    options.backgroundPreset === 'transparent' && format !== 'image/jpeg';

  // Render scaled live preview canvas
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !hasAllSources || layout.width <= 0 || layout.height <= 0 || !optionsValid) {
      return;
    }
    const maxPreviewEdge = 1200;
    const scale = Math.min(1, maxPreviewEdge / Math.max(layout.width, layout.height));
    drawStitchToCanvas(canvas, layout, assets, options, format, scale);
  }, [assets, format, hasAllSources, layout, options, optionsValid]);

  // Debounced offscreen full-res encode to estimate exact file size
  useEffect(() => {
    if (!hasAllSources || layout.width <= 0 || layout.height <= 0 || !optionsValid) {
      setEstimatedBytes(null);
      setIsEstimating(false);
      return;
    }

    let cancelled = false;
    setIsEstimating(true);
    const timer = window.setTimeout(async () => {
      const offscreen = document.createElement('canvas');
      drawStitchToCanvas(offscreen, layout, assets, options, format, 1);
      const blob = await canvasToBlobAsync(offscreen, format, qualityPct / 100);
      if (cancelled) return;
      setEstimatedBytes(blob ? blob.size : null);
      setIsEstimating(false);
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [assets, format, hasAllSources, layout, options, optionsValid, qualityPct]);

  const handleLoadSampleTrio = useCallback(() => {
    for (const item of assets) {
      revokeAssetUrl(item.objectUrl);
    }
    setAssets(buildSampleAssets());
    setIsDemoMode(true);
    setUploadNotices([]);
    setExportError(null);
  }, [assets, buildSampleAssets, revokeAssetUrl]);

  const handleClearAll = useCallback(() => {
    for (const item of assets) {
      revokeAssetUrl(item.objectUrl);
    }
    setAssets([]);
    setIsDemoMode(false);
    setUploadNotices([]);
    setExportError(null);
    setEstimatedBytes(null);
  }, [assets, revokeAssetUrl]);

  const processFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      setExportError(null);
      const notices: UploadNotice[] = [];
      const unsupported: string[] = [];
      const tooLarge: string[] = [];
      const decodeFailed: string[] = [];

      const baseAssets = isDemoMode ? [] : assets;
      let remainingSlots = BOUNDS.maxFileCount - baseAssets.length;
      if (remainingSlots <= 0) {
        setUploadNotices([{ key: 'errorTooManyFiles' }]);
        return;
      }

      const loaded: LoadedAsset[] = [];

      for (const file of incoming) {
        if (remainingSlots <= 0) {
          notices.push({ key: 'errorTooManyFiles' });
          break;
        }
        if (!isAcceptedImageMime(file.type)) {
          unsupported.push(file.name);
          continue;
        }
        if (file.size > BOUNDS.maxFileSizeBytes) {
          tooLarge.push(file.name);
          continue;
        }

        const objectUrl = URL.createObjectURL(file);
        objectUrlsRef.current.add(objectUrl);

        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('decode'));
            el.src = objectUrl;
          });
          loaded.push({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name,
            width: img.naturalWidth || 1,
            height: img.naturalHeight || 1,
            rotation: 0,
            thumbUrl: objectUrl,
            objectUrl,
            source: img,
            isSample: false,
          });
          remainingSlots -= 1;
        } catch {
          revokeAssetUrl(objectUrl);
          decodeFailed.push(file.name);
        }
      }

      if (unsupported.length > 0) {
        notices.push({ key: 'errorUnsupportedFile', params: { names: unsupported.join(', ') } });
      }
      if (tooLarge.length > 0) {
        notices.push({ key: 'errorFileTooLarge', params: { names: tooLarge.join(', ') } });
      }
      if (decodeFailed.length > 0) {
        notices.push({ key: 'errorDecodeFailed', params: { names: decodeFailed.join(', ') } });
      }

      setUploadNotices(notices);

      if (loaded.length > 0) {
        if (isDemoMode) {
          for (const item of assets) {
            revokeAssetUrl(item.objectUrl);
          }
          setAssets(loaded);
          setIsDemoMode(false);
        } else {
          setAssets((prev) => [...prev, ...loaded]);
        }
      }
    },
    [assets, isDemoMode, revokeAssetUrl],
  );

  const handleMove = (index: number, direction: -1 | 1) => {
    setAssets((prev) => moveItem(prev, index, direction));
  };

  const handleRotate = (id: string) => {
    setAssets((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, rotation: nextRotation(item.rotation) } : item,
      ),
    );
  };

  const handleRemove = (id: string) => {
    const target = assets.find((a) => a.id === id);
    if (target) revokeAssetUrl(target.objectUrl);
    const next = removeItemById(assets, id);
    setAssets(next);
    if (next.length === 0) setIsDemoMode(false);
  };

  const handleReverse = () => {
    setAssets((prev) => reverseItems(prev));
  };

  const handleDownload = async () => {
    if (!hasAllSources || !optionsValid || layout.width <= 0 || layout.height <= 0) return;
    setExportError(null);
    const offscreen = document.createElement('canvas');
    drawStitchToCanvas(offscreen, layout, assets, options, format, 1);
    const blob = await canvasToBlobAsync(offscreen, format, qualityPct / 100);
    if (!blob) {
      setExportError(ui.errorExportFailed);
      return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = outputFilename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    setEstimatedBytes(blob.size);
  };

  function updateOption<K extends keyof StitchOptions>(key: K, value: StitchOptions[K]) {
    setOptions((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="stack" dir={dir}>
      {/* Dropzone & Queue Actions */}
      <section className="panel stack" aria-label={ui.imagesHeading}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files) {
              void processFiles(e.target.files);
            }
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
            if (e.dataTransfer?.files) {
              void processFiles(e.dataTransfer.files);
            }
          }}
          style={{
            border: `2px dashed ${isDragging ? 'var(--accent, #2563eb)' : 'var(--border, rgba(125,125,125,0.35))'}`,
            borderRadius: '0.85rem',
            padding: '1.25rem 1rem',
            textAlign: 'center',
            cursor: 'pointer',
            background: isDragging ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
            transition: 'border-color 140ms ease, background 140ms ease',
          }}
        >
          <div className="stack" style={{ gap: '0.35rem', alignItems: 'center' }}>
            <IconUpload size={26} aria-hidden="true" />
            <strong>{ui.dropzoneTitle}</strong>
            <span className="meta">{ui.dropzoneHint}</span>
          </div>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <IconPhoto size={18} aria-hidden="true" />
            {ui.addImagesBtn}
          </button>
          <button type="button" className="btn" onClick={handleLoadSampleTrio}>
            <IconSparkles size={18} aria-hidden="true" />
            {ui.loadSampleBtn}
          </button>
          <button
            type="button"
            className="btn"
            disabled={assets.length < 2}
            onClick={handleReverse}
          >
            <IconArrowsShuffle size={18} aria-hidden="true" />
            {ui.reverseOrderBtn}
          </button>
          <button
            type="button"
            className="btn"
            disabled={assets.length === 0}
            onClick={handleClearAll}
          >
            <IconTrash size={18} aria-hidden="true" />
            {ui.clearAllBtn}
          </button>
        </div>

        {isDemoMode && assets.length > 0 && (
          <div
            className="row"
            style={{
              gap: '0.5rem',
              justifyContent: 'flex-start',
              alignItems: 'center',
              fontSize: '0.9rem',
            }}
          >
            <IconInfoCircle size={17} aria-hidden="true" />
            <span className="meta">{ui.sampleNotice}</span>
          </div>
        )}

        {uploadNotices.length > 0 && (
          <div
            className="panel"
            role="alert"
            style={{ borderColor: 'var(--bad, #dc2626)', padding: '0.75rem 1rem' }}
          >
            <ul style={{ margin: 0, paddingInlineStart: '1.25rem' }}>
              {uploadNotices.map((notice, idx) => (
                <li key={`${notice.key}-${idx}`}>
                  {notice.params ? interpolate(ui[notice.key], notice.params) : ui[notice.key]}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {validationErrors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <strong>{ui.fixErrorsTitle}</strong>
          <ul style={{ margin: '0.45rem 0 0', paddingInlineStart: '1.25rem' }}>
            {validationErrors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Split Workspace: Controls + Preview */}
      <div className="split">
        {/* Left Controls Stack */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Image Queue */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div className="row" style={{ alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconPhoto size={19} aria-hidden="true" />
                {ui.imagesHeading}
              </h2>
              <span className="meta">
                {interpolate(ui.imagesCountLabel, { count: formatNumber(lang, assets.length) })}
              </span>
            </div>

            {assets.length === 0 ? (
              <div className="stack" style={{ gap: '0.25rem', padding: '0.5rem 0' }}>
                <strong>{ui.emptyQueueTitle}</strong>
                <span className="meta">{ui.emptyQueueBody}</span>
              </div>
            ) : (
              <div className="stack" style={{ gap: '0.5rem', maxHeight: '340px', overflowY: 'auto' }}>
                {assets.map((item, idx) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      padding: '0.45rem 0.55rem',
                      borderRadius: '0.6rem',
                      border: '1px solid var(--border, rgba(125,125,125,0.24))',
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        flexShrink: 0,
                        borderRadius: '0.4rem',
                        overflow: 'hidden',
                        display: 'grid',
                        placeItems: 'center',
                        background: 'rgba(125,125,125,0.12)',
                      }}
                    >
                      {item.thumbUrl ? (
                        <img
                          src={item.thumbUrl}
                          alt={item.name}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            transform: `rotate(${item.rotation}deg)`,
                          }}
                        />
                      ) : (
                        <IconPhoto size={20} aria-hidden="true" />
                      )}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '0.9rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {item.name}
                      </div>
                      <div className="meta" style={{ fontSize: '0.8rem' }} dir="ltr">
                        {`${item.width}×${item.height}`}
                        {item.rotation > 0
                          ? ` · ${interpolate(ui.rotatedTag, { deg: String(item.rotation) })}`
                          : ''}
                        {item.isSample ? ` · ${ui.sampleBadge}` : ''}
                      </div>
                    </div>

                    <div className="actions" style={{ gap: '0.25rem', flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={idx === 0}
                        aria-label={interpolate(ui.moveUpAria, { name: item.name })}
                        onClick={() => handleMove(idx, -1)}
                        style={{ padding: '0.35rem 0.45rem' }}
                      >
                        <IconArrowUp size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={idx === assets.length - 1}
                        aria-label={interpolate(ui.moveDownAria, { name: item.name })}
                        onClick={() => handleMove(idx, 1)}
                        style={{ padding: '0.35rem 0.45rem' }}
                      >
                        <IconArrowDown size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={interpolate(ui.rotateAria, { name: item.name })}
                        onClick={() => handleRotate(item.id)}
                        style={{ padding: '0.35rem 0.45rem' }}
                      >
                        <IconRotateClockwise2 size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        aria-label={interpolate(ui.removeAria, { name: item.name })}
                        onClick={() => handleRemove(item.id)}
                        style={{ padding: '0.35rem 0.45rem' }}
                      >
                        <IconTrash size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Layout & Sizing */}
          <section className="panel stack" style={{ gap: '0.85rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={19} aria-hidden="true" />
              {ui.layoutHeading}
            </h2>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.modeLabel}</span>
              <div className="actions" role="group" aria-label={ui.modeLabel} style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {LAYOUT_MODE_ORDER.map((mode) => {
                  const Icon =
                    mode === 'vertical'
                      ? IconLayoutColumns
                      : mode === 'horizontal'
                        ? IconColumns
                        : IconLayoutGrid;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={options.mode === mode}
                      className={`btn ${options.mode === mode ? 'primary' : ''}`}
                      onClick={() => {
                        setOptions((prev) => ({
                          ...prev,
                          mode,
                          sizing:
                            mode === 'horizontal' && prev.sizing === 'match-width'
                              ? 'match-height'
                              : mode === 'vertical' && prev.sizing === 'match-height'
                                ? 'match-width'
                                : prev.sizing,
                        }));
                      }}
                    >
                      <Icon size={16} aria-hidden="true" />
                      {ui[MODE_KEYS[mode]]}
                    </button>
                  );
                })}
              </div>
            </div>

            {options.mode === 'grid' && (
              <Range
                label={ui.columnsLabel}
                value={options.columns}
                min={BOUNDS.minColumns}
                max={BOUNDS.maxColumns}
                step={1}
                onChange={(val) => updateOption('columns', val)}
              />
            )}

            <div className="pair">
              <label htmlFor={`${uid}-sizing`}>
                <span>{ui.sizingLabel}</span>
                <select
                  id={`${uid}-sizing`}
                  value={options.sizing}
                  onChange={(e) => updateOption('sizing', e.target.value as SizingStrategy)}
                >
                  {SIZING_STRATEGY_ORDER.map((strategy) => (
                    <option key={strategy} value={strategy}>
                      {ui[SIZING_KEYS[strategy]]}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor={`${uid}-align`}>
                <span>{ui.alignLabel}</span>
                <select
                  id={`${uid}-align`}
                  value={options.align}
                  onChange={(e) => updateOption('align', e.target.value as CrossAlign)}
                >
                  {ALIGN_ORDER.map((align) => (
                    <option key={align} value={align}>
                      {ui[ALIGN_KEYS[align]]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {/* Spacing, Corners, Dividers, Background & Captions */}
          <section className="panel stack" style={{ gap: '0.85rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.styleHeading}</h2>

            <Range
              label={ui.gapLabel}
              value={options.gap}
              min={BOUNDS.minGap}
              max={BOUNDS.maxGap}
              step={2}
              unit={` ${ui.pxUnit}`}
              onChange={(val) => updateOption('gap', val)}
            />
            <Range
              label={ui.paddingLabel}
              value={options.padding}
              min={BOUNDS.minPadding}
              max={BOUNDS.maxPadding}
              step={2}
              unit={` ${ui.pxUnit}`}
              onChange={(val) => updateOption('padding', val)}
            />
            <Range
              label={ui.radiusLabel}
              value={options.radius}
              min={BOUNDS.minRadius}
              max={BOUNDS.maxRadius}
              step={2}
              unit={` ${ui.pxUnit}`}
              onChange={(val) => updateOption('radius', val)}
            />

            <div className="stack" style={{ gap: '0.5rem' }}>
              <label className="row" style={{ justifyContent: 'flex-start', gap: '0.55rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={options.dividerEnabled}
                  onChange={(e) => updateOption('dividerEnabled', e.target.checked)}
                />
                <span>{ui.dividerToggleLabel}</span>
              </label>

              {options.dividerEnabled && (
                <div className="pair">
                  <label htmlFor={`${uid}-div-color`}>
                    <span>{ui.dividerColorLabel}</span>
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                      <input
                        type="color"
                        aria-label={ui.dividerColorLabel}
                        value={isValidHexColor(options.dividerColor) ? options.dividerColor : '#cbd5e1'}
                        onChange={(e) => updateOption('dividerColor', e.target.value)}
                        style={{ width: 42, height: 34, padding: 2 }}
                      />
                      <input
                        id={`${uid}-div-color`}
                        type="text"
                        dir="ltr"
                        value={options.dividerColor}
                        onChange={(e) => updateOption('dividerColor', e.target.value)}
                      />
                    </div>
                  </label>
                  <label htmlFor={`${uid}-div-width`}>
                    <span>{ui.dividerWidthLabel}</span>
                    <input
                      id={`${uid}-div-width`}
                      type="number"
                      min={BOUNDS.minDividerWidth}
                      max={BOUNDS.maxDividerWidth}
                      step={1}
                      value={options.dividerWidth}
                      onChange={(e) => updateOption('dividerWidth', Number(e.target.value))}
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.backgroundLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {BACKGROUND_PRESET_ORDER.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={options.backgroundPreset === preset}
                    className={`btn ${options.backgroundPreset === preset ? 'primary' : ''}`}
                    onClick={() => updateOption('backgroundPreset', preset)}
                  >
                    {ui[BG_KEYS[preset]]}
                  </button>
                ))}
              </div>
              {options.backgroundPreset === 'custom' && (
                <label htmlFor={`${uid}-bg-hex`}>
                  <span>{ui.bgColorLabel}</span>
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <input
                      type="color"
                      aria-label={ui.bgColorLabel}
                      value={isValidHexColor(options.backgroundColor) ? options.backgroundColor : '#f8fafc'}
                      onChange={(e) => updateOption('backgroundColor', e.target.value)}
                      style={{ width: 42, height: 34, padding: 2 }}
                    />
                    <input
                      id={`${uid}-bg-hex`}
                      type="text"
                      dir="ltr"
                      value={options.backgroundColor}
                      onChange={(e) => updateOption('backgroundColor', e.target.value)}
                    />
                  </div>
                </label>
              )}
              {options.backgroundPreset === 'transparent' && format === 'image/jpeg' && (
                <span className="meta">{ui.bgJpegNote}</span>
              )}
            </div>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <label htmlFor={`${uid}-caption-pos`}>
                <span>{ui.captionPositionLabel}</span>
                <select
                  id={`${uid}-caption-pos`}
                  value={options.captionPosition}
                  onChange={(e) => updateOption('captionPosition', e.target.value as CaptionPosition)}
                >
                  {CAPTION_POSITION_ORDER.map((pos) => (
                    <option key={pos} value={pos}>
                      {ui[CAPTION_KEYS[pos]]}
                    </option>
                  ))}
                </select>
              </label>

              {options.captionPosition !== 'none' && (
                <>
                  <div className="actions" style={{ flexWrap: 'wrap', gap: '0.9rem' }}>
                    <label className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={options.captionShowIndex}
                        onChange={(e) => updateOption('captionShowIndex', e.target.checked)}
                      />
                      <span>{ui.captionShowIndexLabel}</span>
                    </label>
                    <label className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={options.captionShowFilename}
                        onChange={(e) => updateOption('captionShowFilename', e.target.checked)}
                      />
                      <span>{ui.captionShowFilenameLabel}</span>
                    </label>
                  </div>
                  <Range
                    label={ui.captionFontSizeLabel}
                    value={options.captionFontSize}
                    min={BOUNDS.minCaptionFontSize}
                    max={BOUNDS.maxCaptionFontSize}
                    step={1}
                    unit={` ${ui.pxUnit}`}
                    onChange={(val) => updateOption('captionFontSize', val)}
                  />
                </>
              )}
            </div>
          </section>

          {/* Max Output Dimension Guard */}
          <section className="panel stack" style={{ gap: '0.6rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.guardHeading}</h2>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
              {MAX_DIMENSION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={options.maxDimension === preset}
                  className={`btn ${options.maxDimension === preset ? 'primary' : ''}`}
                  onClick={() => updateOption('maxDimension', preset)}
                >
                  {interpolate(ui.maxDimPresetLabel, { size: formatNumber(lang, preset) })}
                </button>
              ))}
            </div>
            <label htmlFor={`${uid}-max-dim`}>
              <span>{ui.maxDimensionLabel}</span>
              <input
                id={`${uid}-max-dim`}
                type="number"
                min={BOUNDS.minMaxDimension}
                max={BOUNDS.maxMaxDimension}
                step={128}
                value={options.maxDimension}
                onChange={(e) => updateOption('maxDimension', Number(e.target.value))}
              />
            </label>
          </section>
        </div>

        {/* Right Live Preview & Export Stack */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Stats Bar */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                gap: '0.65rem',
              }}
            >
              <div className="stat">
                <span>{ui.statDimensions}</span>
                <strong dir="ltr">
                  {layout.width > 0
                    ? `${formatNumber(lang, layout.width)} × ${formatNumber(lang, layout.height)} ${ui.pxUnit}`
                    : ui.naValue}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statMegapixels}</span>
                <strong dir="ltr">
                  {layout.width > 0
                    ? `${formatNumber(lang, layout.megapixels, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${ui.mpUnit}`
                    : ui.naValue}
                </strong>
              </div>
              <div className="stat">
                <span>{ui.statAspectRatio}</span>
                <strong dir="ltr">{layout.aspectRatioLabel}</strong>
              </div>
              <div className="stat">
                <span>{ui.statFileSize}</span>
                <strong dir="ltr">
                  {isEstimating
                    ? ui.estimatingSize
                    : estimatedBytes !== null
                      ? formatBytes(lang, estimatedBytes)
                      : ui.naValue}
                </strong>
              </div>
            </div>

            {layout.wasCapped && (
              <div
                role="status"
                style={{
                  fontSize: '0.88rem',
                  padding: '0.5rem 0.7rem',
                  borderRadius: '0.5rem',
                  background: 'rgba(234, 179, 8, 0.14)',
                }}
              >
                {interpolate(ui.cappedWarning, {
                  scale: formatPercent(lang, layout.scaleFactor),
                  max: formatNumber(lang, options.maxDimension),
                  raw: `${formatNumber(lang, layout.rawWidth)} × ${formatNumber(lang, layout.rawHeight)} ${ui.pxUnit}`,
                })}
              </div>
            )}
          </section>

          {/* Live Preview Canvas */}
          <section className="panel stack" style={{ gap: '0.65rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.previewHeading}</h2>

            {assets.length === 0 ? (
              <div
                className="stack"
                style={{
                  alignItems: 'center',
                  textAlign: 'center',
                  padding: '2.5rem 1rem',
                  borderRadius: '0.75rem',
                  border: '1px dashed var(--border, rgba(125,125,125,0.3))',
                }}
              >
                <IconPhoto size={36} aria-hidden="true" />
                <strong>{ui.previewEmptyTitle}</strong>
                <span className="meta">{ui.previewEmptyBody}</span>
                <button type="button" className="btn primary" onClick={handleLoadSampleTrio}>
                  <IconSparkles size={17} aria-hidden="true" />
                  {ui.loadSampleBtn}
                </button>
              </div>
            ) : (
              <div
                style={{
                  borderRadius: '0.75rem',
                  padding: '0.75rem',
                  border: '1px solid var(--border, rgba(125,125,125,0.22))',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  overflow: 'auto',
                  maxHeight: '580px',
                  backgroundImage: showCheckerboard
                    ? 'repeating-conic-gradient(rgba(148,163,184,0.22) 0% 25%, transparent 0% 50%)'
                    : undefined,
                  backgroundSize: showCheckerboard ? '20px 20px' : undefined,
                }}
              >
                <canvas
                  ref={previewCanvasRef}
                  role="img"
                  aria-label={ui.previewCanvasAria}
                  style={{
                    maxWidth: '100%',
                    maxHeight: '540px',
                    width: 'auto',
                    height: 'auto',
                    display: 'block',
                    boxShadow: '0 6px 24px rgba(15, 23, 42, 0.14)',
                    borderRadius: '0.25rem',
                  }}
                />
              </div>
            )}

            {showCheckerboard && assets.length > 0 && (
              <span className="meta">{ui.transparentGridNote}</span>
            )}
          </section>

          {/* Export Panel */}
          <section className="panel stack" style={{ gap: '0.8rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.exportHeading}</h2>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.formatLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {EXPORT_FORMAT_ORDER.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    aria-pressed={format === fmt}
                    className={`btn ${format === fmt ? 'primary' : ''}`}
                    onClick={() => setFormat(fmt)}
                  >
                    {ui[FORMAT_KEYS[fmt]]}
                  </button>
                ))}
              </div>
            </div>

            {format !== 'image/png' && (
              <Range
                label={ui.qualityLabel}
                value={qualityPct}
                min={30}
                max={100}
                step={2}
                unit="%"
                onChange={setQualityPct}
              />
            )}

            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.exportFilenameLabel}</span>
              <code className="output" dir="ltr" style={{ fontSize: '0.86rem', wordBreak: 'break-all' }}>
                {outputFilename}
              </code>
            </div>

            {exportError && (
              <div role="alert" style={{ color: 'var(--bad, #dc2626)', fontWeight: 600 }}>
                {exportError}
              </div>
            )}

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!hasAllSources || !optionsValid || layout.width <= 0}
                onClick={() => {
                  void handleDownload();
                }}
              >
                <IconDownload size={18} aria-hidden="true" />
                {ui.downloadBtn}
              </button>
              <span className="meta">{ui.exportReadyNote}</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
