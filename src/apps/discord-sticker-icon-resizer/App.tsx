import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconCircleCheck,
  IconDownload,
  IconInfoCircle,
  IconMoon,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
  IconSun,
  IconUpload,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  AVATAR_SIZES,
  BOUNDS,
  buildDiscordFilename,
  checkDiscordCompliance,
  computeDrawRect,
  DEFAULT_OPTIONS,
  DISCORD_PRESETS,
  findOptimalQuality,
  FIT_ORDER,
  FORMAT_ORDER,
  formatKiB,
  isAcceptedInputFile,
  isValidHexColor,
  PRESET_ORDER,
  quantizeChannel,
  resolveEffectiveBackground,
  resolvePresetDimensions,
  SAMPLE_BASE_NAME,
  SAMPLE_SOURCE_SIZE,
  validateAssetOptions,
  type AssetOptions,
  type DiscordPresetId,
  type ExportFormat,
  type FitMode,
} from './discordAssets';

type LoadedSource = {
  name: string;
  width: number;
  height: number;
  source: HTMLImageElement | HTMLCanvasElement;
  objectUrl: string | null;
  isSample: boolean;
};

type AutoFitNotice = {
  tone: 'ok' | 'warn';
  key: string;
  params?: Record<string, string>;
};

const PRESET_LABEL_KEYS: Record<DiscordPresetId, string> = {
  sticker: 'presetSticker',
  emoji: 'presetEmoji',
  'server-icon': 'presetServerIcon',
  'server-banner': 'presetServerBanner',
  'invite-splash': 'presetInviteSplash',
  avatar: 'presetAvatar',
};

const FIT_LABEL_KEYS: Record<FitMode, string> = {
  contain: 'fitContain',
  cover: 'fitCover',
  stretch: 'fitStretch',
};

const FORMAT_LABEL_KEYS: Record<ExportFormat, string> = {
  'image/png': 'formatPng',
  'image/webp': 'formatWebp',
  'image/jpeg': 'formatJpeg',
};

const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), ' +
    'linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), ' +
    'linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), ' +
    'linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
} as const;

const PNG_QUANTIZE_STEPS: readonly number[] = [64, 32, 20, 14, 10, 8, 6, 4];

function interpolate(template: string, params: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(params)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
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
  if (r <= 0.2) {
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

function createSampleMascotCanvas(): HTMLCanvasElement {
  const size = SAMPLE_SOURCE_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cx = size / 2;
  const cy = size / 2 + 16;

  // Soft outer glow halo inside silhouette
  const halo = ctx.createRadialGradient(cx, cy - 10, 30, cx, cy, 200);
  halo.addColorStop(0, 'rgba(99, 102, 241, 0.26)');
  halo.addColorStop(1, 'rgba(99, 102, 241, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 198, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right stylized cat/fox ears
  const earGrad = ctx.createLinearGradient(120, 60, 390, 260);
  earGrad.addColorStop(0, '#7c3aed');
  earGrad.addColorStop(0.55, '#5865f2');
  earGrad.addColorStop(1, '#38bdf8');

  // Left ear outer
  ctx.fillStyle = earGrad;
  ctx.beginPath();
  ctx.moveTo(118, 224);
  ctx.quadraticCurveTo(96, 98, 134, 68);
  ctx.quadraticCurveTo(188, 92, 228, 152);
  ctx.closePath();
  ctx.fill();

  // Right ear outer
  ctx.beginPath();
  ctx.moveTo(394, 224);
  ctx.quadraticCurveTo(416, 98, 378, 68);
  ctx.quadraticCurveTo(324, 92, 284, 152);
  ctx.closePath();
  ctx.fill();

  // Inner ears
  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.moveTo(138, 192);
  ctx.quadraticCurveTo(126, 128, 144, 106);
  ctx.quadraticCurveTo(176, 124, 198, 162);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(374, 192);
  ctx.quadraticCurveTo(386, 128, 368, 106);
  ctx.quadraticCurveTo(336, 124, 314, 162);
  ctx.closePath();
  ctx.fill();

  // Main squircle-ish plush head
  const bodyGrad = ctx.createLinearGradient(104, 128, 408, 430);
  bodyGrad.addColorStop(0, '#6366f1');
  bodyGrad.addColorStop(0.55, '#5865f2');
  bodyGrad.addColorStop(1, '#4338ca');

  ctx.fillStyle = bodyGrad;
  traceRoundedRect(ctx, 98, 146, 316, 276, 128);
  ctx.fill();

  // Glossy forehead highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(cx - 28, 196, 92, 34, -0.14, 0, Math.PI * 2);
  ctx.fill();

  // Cream visor face mask
  ctx.fillStyle = '#f8fafc';
  traceRoundedRect(ctx, 134, 218, 244, 154, 74);
  ctx.fill();

  // Eyes (bright dark navy with crisp starlight reflections)
  const drawEye = (ex: number, ey: number) => {
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 26, 31, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main sparkle
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(ex, ey + 7, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(ex, ey - 2, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 9, ey - 11, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 9, ey + 8, 3.8, 0, Math.PI * 2);
    ctx.fill();
  };

  drawEye(202, 286);
  drawEye(310, 286);

  // Rosy cheek blushes
  ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
  ctx.beginPath();
  ctx.ellipse(166, 326, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(346, 326, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute cat smile
  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(234, 324);
  ctx.quadraticCurveTo(245, 342, 256, 326);
  ctx.quadraticCurveTo(267, 342, 278, 324);
  ctx.stroke();

  // Headset band + earcups
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, 276, 172, Math.PI * 1.07, Math.PI * 1.93);
  ctx.stroke();

  // Earcup badges
  const drawCup = (x: number) => {
    ctx.fillStyle = '#0f172a';
    traceRoundedRect(ctx, x - 24, 246, 48, 86, 20);
    ctx.fill();
    ctx.fillStyle = '#22d3ee';
    traceRoundedRect(ctx, x - 12, 264, 24, 50, 10);
    ctx.fill();
  };
  drawCup(88);
  drawCup(424);

  // Tiny floating sparkle star badge
  ctx.fillStyle = '#fbbf24';
  const sx = 398;
  const sy = 152;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 26);
  ctx.quadraticCurveTo(sx + 4, sy - 4, sx + 26, sy);
  ctx.quadraticCurveTo(sx + 4, sy + 4, sx, sy + 26);
  ctx.quadraticCurveTo(sx - 4, sy + 4, sx - 26, sy);
  ctx.quadraticCurveTo(sx - 4, sy - 4, sx, sy - 26);
  ctx.closePath();
  ctx.fill();

  return canvas;
}

function applyQuantization(canvas: HTMLCanvasElement, levels: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    data[i] = quantizeChannel(data[i], levels);
    data[i + 1] = quantizeChannel(data[i + 1], levels);
    data[i + 2] = quantizeChannel(data[i + 2], levels);
  }
  ctx.putImageData(imageData, 0, 0);
}

function renderDiscordAssetCanvas(
  canvas: HTMLCanvasElement,
  source: LoadedSource,
  options: AssetOptions,
  quantizeLevels: number | null,
): void {
  const dims = resolvePresetDimensions(options.presetId, options.avatarSize);
  const targetW = dims.width;
  const targetH = dims.height;

  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, targetW, targetH);

  const effectiveBg = resolveEffectiveBackground(
    options.backgroundMode,
    options.backgroundColor,
    options.format,
  );

  if (effectiveBg) {
    ctx.fillStyle = effectiveBg;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  const borderPx =
    options.stickerBorderPx > 0 && isValidHexColor(options.stickerBorderColor)
      ? Math.round(options.stickerBorderPx)
      : 0;

  const rect = computeDrawRect({
    sourceW: source.width,
    sourceH: source.height,
    targetW,
    targetH,
    fit: options.fit,
    paddingPct: options.paddingPct,
    panXPct: options.panXPct,
    panYPct: options.panYPct,
    zoom: options.zoom,
    cornerRadiusPct: options.cornerRadiusPct,
    borderReservePx: borderPx,
  });

  // Render clipped artwork onto sprite canvas first
  const sprite = document.createElement('canvas');
  sprite.width = targetW;
  sprite.height = targetH;
  const sCtx = sprite.getContext('2d');
  if (!sCtx) return;

  sCtx.save();
  traceRoundedRect(sCtx, rect.clipX, rect.clipY, rect.clipW, rect.clipH, rect.clipRadius);
  sCtx.clip();
  sCtx.imageSmoothingEnabled = true;
  sCtx.imageSmoothingQuality = 'high';
  sCtx.drawImage(source.source, rect.drawX, rect.drawY, rect.drawW, rect.drawH);
  sCtx.restore();

  // Optional vinyl die-cut outline ring from exact alpha silhouette
  if (borderPx > 0) {
    const silhouette = document.createElement('canvas');
    silhouette.width = targetW;
    silhouette.height = targetH;
    const silCtx = silhouette.getContext('2d');
    if (silCtx) {
      silCtx.fillStyle = options.stickerBorderColor.trim();
      silCtx.fillRect(0, 0, targetW, targetH);
      silCtx.globalCompositeOperation = 'destination-in';
      silCtx.drawImage(sprite, 0, 0);

      const rings: number[] = borderPx >= 6 ? [borderPx * 0.52, borderPx] : [borderPx];
      const steps = borderPx >= 8 ? 28 : 20;
      for (const radius of rings) {
        for (let i = 0; i < steps; i += 1) {
          const angle = (Math.PI * 2 * i) / steps;
          const ox = Math.cos(angle) * radius;
          const oy = Math.sin(angle) * radius;
          ctx.drawImage(silhouette, ox, oy);
        }
      }
    }
  }

  ctx.drawImage(sprite, 0, 0);

  if (options.format === 'image/png' && quantizeLevels !== null && quantizeLevels < 256) {
    applyQuantization(canvas, quantizeLevels);
  }
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  qualityPct: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (blob) => resolve(blob),
        format,
        format === 'image/png' ? undefined : qualityPct / 100,
      );
    } catch {
      resolve(null);
    }
  });
}

export default function App({ lang, ui }: AppProps) {
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [options, setOptions] = useState<AssetOptions>(DEFAULT_OPTIONS);
  const [source, setSource] = useState<LoadedSource | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [outputBytes, setOutputBytes] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [isMeasuring, setIsMeasuring] = useState<boolean>(false);
  const [mockupTheme, setMockupTheme] = useState<'dark' | 'light'>('dark');
  const [iconShape, setIconShape] = useState<'circle' | 'squircle'>('squircle');
  const [quantizeLevels, setQuantizeLevels] = useState<number | null>(null);
  const [autoFitNotice, setAutoFitNotice] = useState<AutoFitNotice | null>(null);
  const [isAutoFitting, setIsAutoFitting] = useState<boolean>(false);

  const revokeCurrentUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const loadSampleMascot = useCallback(() => {
    revokeCurrentUrl();
    const canvas = createSampleMascotCanvas();
    setSource({
      name: `${SAMPLE_BASE_NAME}.png`,
      width: canvas.width,
      height: canvas.height,
      source: canvas,
      objectUrl: null,
      isSample: true,
    });
    setUploadError(null);
    setExportError(null);
    setAutoFitNotice(null);
    setQuantizeLevels(null);
  }, [revokeCurrentUrl]);

  // Auto-load sample mascot emblem after browser mount (SSR-safe)
  useEffect(() => {
    loadSampleMascot();
    return () => {
      revokeCurrentUrl();
    };
  }, [loadSampleMascot, revokeCurrentUrl]);

  const activePreset = DISCORD_PRESETS[options.presetId];
  const targetDims = useMemo(
    () => resolvePresetDimensions(options.presetId, options.avatarSize),
    [options.avatarSize, options.presetId],
  );

  const validationErrors = useMemo(() => validateAssetOptions(options), [options]);
  const optionsValid = validationErrors.length === 0;

  const outputFilename = useMemo(
    () =>
      buildDiscordFilename(
        source?.name ?? SAMPLE_BASE_NAME,
        options.presetId,
        targetDims.width,
        targetDims.height,
        options.format,
      ),
    [options.format, options.presetId, source?.name, targetDims.height, targetDims.width],
  );

  const compliance = useMemo(() => {
    if (outputBytes === null) return null;
    return checkDiscordCompliance({
      presetId: options.presetId,
      avatarSize: options.avatarSize,
      format: options.format,
      outputBytes,
      outputWidth: targetDims.width,
      outputHeight: targetDims.height,
    });
  }, [options.avatarSize, options.format, options.presetId, outputBytes, targetDims.height, targetDims.width]);

  // Render live output canvas and compute exact encoded byte size
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !source || !optionsValid) {
      setOutputBytes(null);
      return;
    }

    renderDiscordAssetCanvas(canvas, source, options, quantizeLevels);

    let cancelled = false;
    setIsMeasuring(true);
    const timer = window.setTimeout(async () => {
      const blob = await canvasToBlobAsync(canvas, options.format, options.qualityPct);
      if (cancelled) return;
      setOutputBytes(blob ? blob.size : null);
      setIsMeasuring(false);
      try {
        setPreviewUrl(canvas.toDataURL('image/png'));
      } catch {
        setPreviewUrl('');
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [options, optionsValid, quantizeLevels, source]);

  const handleSelectPreset = (presetId: DiscordPresetId) => {
    const nextSpec = DISCORD_PRESETS[presetId];
    setAutoFitNotice(null);
    setQuantizeLevels(null);
    setOptions((prev) => ({
      ...prev,
      presetId,
      format: nextSpec.recommendedFormat,
      stickerBorderPx: nextSpec.supportsOutline ? prev.stickerBorderPx || 8 : 0,
      fit: presetId === 'server-banner' || presetId === 'invite-splash' ? 'cover' : 'contain',
      paddingPct: presetId === 'server-banner' || presetId === 'invite-splash' ? 0 : 6,
      backgroundMode:
        presetId === 'server-banner' || presetId === 'invite-splash'
          ? 'solid'
          : 'transparent',
    }));
  };

  const handleResetFraming = () => {
    const spec = DISCORD_PRESETS[options.presetId];
    setAutoFitNotice(null);
    setQuantizeLevels(null);
    setOptions((prev) => ({
      ...prev,
      fit:
        prev.presetId === 'server-banner' || prev.presetId === 'invite-splash'
          ? 'cover'
          : 'contain',
      paddingPct:
        prev.presetId === 'server-banner' || prev.presetId === 'invite-splash' ? 0 : 6,
      panXPct: 0,
      panYPct: 0,
      zoom: 1,
      cornerRadiusPct: 0,
      stickerBorderPx: spec.supportsOutline ? 8 : 0,
      stickerBorderColor: '#ffffff',
      qualityPct: 92,
    }));
  };

  const handleFile = useCallback(
    async (file: File) => {
      setUploadError(null);
      setExportError(null);
      setAutoFitNotice(null);
      setQuantizeLevels(null);

      if (!isAcceptedInputFile(file.type, file.name)) {
        setUploadError(ui.errorUnsupportedFile);
        return;
      }
      if (file.size > BOUNDS.maxUploadBytes) {
        setUploadError(ui.errorFileTooLarge);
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

        revokeCurrentUrl();
        objectUrlRef.current = nextUrl;
        const w = img.naturalWidth > 0 ? img.naturalWidth : 512;
        const h = img.naturalHeight > 0 ? img.naturalHeight : 512;
        setSource({
          name: file.name,
          width: w,
          height: h,
          source: img,
          objectUrl: nextUrl,
          isSample: false,
        });
      } catch {
        URL.revokeObjectURL(nextUrl);
        setUploadError(ui.errorDecodeFailed);
      }
    },
    [revokeCurrentUrl, ui.errorDecodeFailed, ui.errorFileTooLarge, ui.errorUnsupportedFile],
  );

  const handleAutoFit = async () => {
    if (!source || !optionsValid) return;
    setIsAutoFitting(true);
    setAutoFitNotice(null);

    try {
      const offscreen = document.createElement('canvas');
      if (options.format === 'image/png') {
        renderDiscordAssetCanvas(offscreen, source, options, null);
        const baseBlob = await canvasToBlobAsync(offscreen, 'image/png', 100);
        if (baseBlob && baseBlob.size <= activePreset.maxBytes) {
          setQuantizeLevels(null);
          setOutputBytes(baseBlob.size);
          setAutoFitNotice({
            tone: 'ok',
            key: 'autoFitApplied',
            params: { limit: activePreset.maxSizeLabel },
          });
          return;
        }

        let matchedLevels: number | null = null;
        let matchedBytes = baseBlob?.size ?? 0;
        for (const levels of PNG_QUANTIZE_STEPS) {
          renderDiscordAssetCanvas(offscreen, source, options, levels);
          const blob = await canvasToBlobAsync(offscreen, 'image/png', 100);
          if (!blob) continue;
          matchedBytes = blob.size;
          if (blob.size <= activePreset.maxBytes) {
            matchedLevels = levels;
            break;
          }
        }

        if (matchedLevels !== null) {
          setQuantizeLevels(matchedLevels);
          setOutputBytes(matchedBytes);
          setAutoFitNotice({
            tone: 'ok',
            key: 'autoFitQuantized',
            params: {
              levels: formatNumber(lang, matchedLevels),
              limit: activePreset.maxSizeLabel,
            },
          });
        } else {
          const lastLevel = PNG_QUANTIZE_STEPS[PNG_QUANTIZE_STEPS.length - 1];
          setQuantizeLevels(lastLevel);
          setOutputBytes(matchedBytes);
          setAutoFitNotice({
            tone: 'warn',
            key: 'autoFitFailed',
            params: { limit: activePreset.maxSizeLabel },
          });
        }
      } else {
        renderDiscordAssetCanvas(offscreen, source, options, null);
        const result = await findOptimalQuality(
          async (q) => {
            const blob = await canvasToBlobAsync(offscreen, options.format, q);
            return blob ? blob.size : activePreset.maxBytes + 1;
          },
          activePreset.maxBytes,
          options.qualityPct,
          BOUNDS.minQualityPct,
        );
        setOptions((prev) => ({ ...prev, qualityPct: result.qualityPct }));
        setOutputBytes(result.bytes);
        setAutoFitNotice({
          tone: result.withinLimit ? 'ok' : 'warn',
          key: result.withinLimit ? 'autoFitApplied' : 'autoFitFailed',
          params: { limit: activePreset.maxSizeLabel },
        });
      }
    } finally {
      setIsAutoFitting(false);
    }
  };

  const handleDownload = async () => {
    if (!source || !optionsValid) return;
    setExportError(null);
    const offscreen = document.createElement('canvas');
    renderDiscordAssetCanvas(offscreen, source, options, quantizeLevels);
    const blob = await canvasToBlobAsync(offscreen, options.format, options.qualityPct);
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
    setOutputBytes(blob.size);
  };

  const showCheckerboard =
    options.backgroundMode === 'transparent' && options.format !== 'image/jpeg';

  const isWidePreset =
    options.presetId === 'server-banner' || options.presetId === 'invite-splash';

  const isDarkMockup = mockupTheme === 'dark';
  const mockupColors = isDarkMockup
    ? {
        rail: '#1e1f22',
        chat: '#313338',
        header: '#2b2d31',
        surface: '#2b2d31',
        border: '#3f4147',
        text: '#dbdee1',
        muted: '#949ba4',
        author: '#f2f3f5',
        pillBg: 'rgba(88, 101, 242, 0.22)',
        pillBorder: '#5865f2',
        accent: '#ffffff',
      }
    : {
        rail: '#e3e5e8',
        chat: '#ffffff',
        header: '#f2f3f5',
        surface: '#f2f3f5',
        border: '#d4d7dc',
        text: '#313338',
        muted: '#5c5e66',
        author: '#060607',
        pillBg: 'rgba(88, 101, 242, 0.14)',
        pillBorder: '#5865f2',
        accent: '#060607',
      };

  const statusColor =
    compliance?.status === 'pass'
      ? 'var(--ok, #16a34a)'
      : compliance?.status === 'warn'
        ? '#d97706'
        : 'var(--bad, #dc2626)';

  const statusLabel =
    compliance?.status === 'pass'
      ? ui.statusPass
      : compliance?.status === 'warn'
        ? ui.statusWarn
        : ui.statusOver;

  const usagePctClamped = compliance ? Math.min(100, Math.round(compliance.usageFraction * 100)) : 0;

  return (
    <div className="stack" dir={dir}>
      {/* Upload Dropzone */}
      <section className="panel stack" aria-label={ui.dropzoneTitle}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif,.svg"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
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
            if (file) void handleFile(file);
          }}
          style={{
            border: `2px dashed ${isDragging ? '#5865f2' : 'var(--border, rgba(148,163,184,0.4))'}`,
            borderRadius: '0.85rem',
            padding: '1.1rem 1rem',
            textAlign: 'center',
            cursor: 'pointer',
            background: isDragging ? 'rgba(88, 101, 242, 0.1)' : 'transparent',
            transition: 'border-color 140ms ease, background 140ms ease',
          }}
        >
          <div className="stack" style={{ gap: '0.3rem', alignItems: 'center' }}>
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
            <IconPhotoUp size={18} aria-hidden="true" />
            {ui.uploadBtn}
          </button>
          <button type="button" className="btn" onClick={loadSampleMascot}>
            <IconSparkles size={18} aria-hidden="true" />
            {ui.loadSampleBtn}
          </button>
          <button type="button" className="btn" onClick={handleResetFraming}>
            <IconRefresh size={18} aria-hidden="true" />
            {ui.resetControlsBtn}
          </button>
          {source && (
            <span className="meta" style={{ marginInlineStart: 'auto' }}>
              {ui.sourceMetaLabel}:{' '}
              <span style={{ direction: 'ltr', unicodeBidi: 'isolate', fontVariantNumeric: 'tabular-nums' }}>
                {source.name} ({source.width}×{source.height})
              </span>
            </span>
          )}
        </div>

        {source?.isSample && (
          <div className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconInfoCircle size={16} aria-hidden="true" />
            <span className="meta">{ui.sampleNotice}</span>
          </div>
        )}

        {uploadError && (
          <div
            className="panel"
            role="alert"
            style={{ borderColor: 'var(--bad, #dc2626)', padding: '0.65rem 0.9rem' }}
          >
            {uploadError}
          </div>
        )}
      </section>

      {/* Preset Picker */}
      <section className="panel stack" style={{ gap: '0.7rem' }} aria-label={ui.presetHeading}>
        <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <IconPhoto size={19} aria-hidden="true" />
          {ui.presetHeading}
        </h2>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.55rem',
          }}
        >
          {PRESET_ORDER.map((presetId) => {
            const spec = DISCORD_PRESETS[presetId];
            const active = options.presetId === presetId;
            const dims = resolvePresetDimensions(presetId, options.avatarSize);
            return (
              <button
                key={presetId}
                type="button"
                className={active ? 'btn primary' : 'btn'}
                aria-pressed={active}
                onClick={() => handleSelectPreset(presetId)}
                style={{
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  textAlign: 'start',
                  gap: '0.18rem',
                  padding: '0.65rem 0.75rem',
                  height: 'auto',
                  minWidth: 0,
                }}
              >
                <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                  {ui[PRESET_LABEL_KEYS[presetId]]}
                </span>
                <span
                  style={{
                    fontSize: '0.76rem',
                    opacity: active ? 0.92 : 0.75,
                    direction: 'ltr',
                    unicodeBidi: 'isolate',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {interpolate(ui.presetMetaFmt, {
                    dims: `${dims.width}×${dims.height}`,
                    limit: spec.maxSizeLabel,
                  })}
                </span>
              </button>
            );
          })}
        </div>

        {activePreset.supportsAvatarToggle && (
          <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="meta">{ui.avatarSizeLabel}</span>
            {AVATAR_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                className={options.avatarSize === sz ? 'btn primary' : 'btn'}
                aria-pressed={options.avatarSize === sz}
                onClick={() => setOptions((prev) => ({ ...prev, avatarSize: sz }))}
                style={{ padding: '0.35rem 0.7rem', fontSize: '0.85rem' }}
              >
                {sz === 256 ? ui.avatarSize256 : ui.avatarSize512}
              </button>
            ))}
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

      {/* Main Split Workspace */}
      <div className="split">
        {/* Controls Column */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Framing & Die-cut */}
          <section className="panel stack" style={{ gap: '0.8rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconAdjustments size={19} aria-hidden="true" />
              {ui.framingHeading}
            </h2>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.fitLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                {FIT_ORDER.map((fit) => (
                  <button
                    key={fit}
                    type="button"
                    className={options.fit === fit ? 'btn primary' : 'btn'}
                    aria-pressed={options.fit === fit}
                    onClick={() => setOptions((prev) => ({ ...prev, fit }))}
                  >
                    {ui[FIT_LABEL_KEYS[fit]]}
                  </button>
                ))}
              </div>
            </div>

            <div className="pair" style={{ gap: '0.75rem' }}>
              <Range
                label={ui.paddingLabel}
                value={options.paddingPct}
                min={BOUNDS.minPaddingPct}
                max={BOUNDS.maxPaddingPct}
                step={1}
                unit={ui.unitPct}
                onChange={(v) => setOptions((prev) => ({ ...prev, paddingPct: v }))}
              />
              <Range
                label={ui.zoomLabel}
                value={options.zoom}
                min={BOUNDS.minZoom}
                max={BOUNDS.maxZoom}
                step={0.05}
                unit={ui.unitX}
                onChange={(v) => setOptions((prev) => ({ ...prev, zoom: v }))}
              />
            </div>

            <div className="pair" style={{ gap: '0.75rem' }}>
              <Range
                label={ui.panXLabel}
                value={options.panXPct}
                min={BOUNDS.minPanPct}
                max={BOUNDS.maxPanPct}
                step={1}
                unit={ui.unitPct}
                onChange={(v) => setOptions((prev) => ({ ...prev, panXPct: v }))}
              />
              <Range
                label={ui.panYLabel}
                value={options.panYPct}
                min={BOUNDS.minPanPct}
                max={BOUNDS.maxPanPct}
                step={1}
                unit={ui.unitPct}
                onChange={(v) => setOptions((prev) => ({ ...prev, panYPct: v }))}
              />
            </div>

            <Range
              label={ui.radiusLabel}
              value={options.cornerRadiusPct}
              min={BOUNDS.minRadiusPct}
              max={BOUNDS.maxRadiusPct}
              step={1}
              unit={ui.unitPct}
              onChange={(v) => setOptions((prev) => ({ ...prev, cornerRadiusPct: v }))}
            />

            {/* Background fill */}
            <div className="stack" style={{ gap: '0.45rem' }}>
              <span className="meta">{ui.backgroundLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                <button
                  type="button"
                  className={options.backgroundMode === 'transparent' ? 'btn primary' : 'btn'}
                  aria-pressed={options.backgroundMode === 'transparent'}
                  onClick={() => setOptions((prev) => ({ ...prev, backgroundMode: 'transparent' }))}
                >
                  {ui.bgTransparent}
                </button>
                <button
                  type="button"
                  className={options.backgroundMode === 'solid' ? 'btn primary' : 'btn'}
                  aria-pressed={options.backgroundMode === 'solid'}
                  onClick={() => setOptions((prev) => ({ ...prev, backgroundMode: 'solid' }))}
                >
                  {ui.bgSolid}
                </button>
              </div>
              {options.backgroundMode === 'solid' && (
                <div className="row" style={{ gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="color"
                    aria-label={ui.bgColorLabel}
                    value={isValidHexColor(options.backgroundColor) ? options.backgroundColor : '#5865f2'}
                    onChange={(e) => setOptions((prev) => ({ ...prev, backgroundColor: e.target.value }))}
                    style={{ width: '42px', height: '36px', padding: '2px', borderRadius: '0.4rem' }}
                  />
                  <input
                    type="text"
                    aria-label={ui.bgColorLabel}
                    value={options.backgroundColor}
                    maxLength={7}
                    onChange={(e) => setOptions((prev) => ({ ...prev, backgroundColor: e.target.value }))}
                    style={{ width: '112px', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                  />
                </div>
              )}
              {options.backgroundMode === 'transparent' && options.format === 'image/jpeg' && (
                <span className="meta">{ui.jpegAlphaNote}</span>
              )}
            </div>

            {/* Die-cut sticker border */}
            <div
              className="stack"
              style={{
                gap: '0.5rem',
                borderTop: '1px solid var(--border, rgba(148,163,184,0.28))',
                paddingTop: '0.75rem',
              }}
            >
              <strong style={{ fontSize: '0.95rem' }}>{ui.outlineHeading}</strong>
              <Range
                label={ui.outlineWidthLabel}
                value={options.stickerBorderPx}
                min={BOUNDS.minBorderPx}
                max={BOUNDS.maxBorderPx}
                step={1}
                unit={` ${ui.unitPx}`}
                onChange={(v) => setOptions((prev) => ({ ...prev, stickerBorderPx: v }))}
              />
              {options.stickerBorderPx > 0 && (
                <div className="row" style={{ gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="meta">{ui.outlineColorLabel}</span>
                  <input
                    type="color"
                    aria-label={ui.outlineColorLabel}
                    value={
                      isValidHexColor(options.stickerBorderColor)
                        ? options.stickerBorderColor
                        : '#ffffff'
                    }
                    onChange={(e) => setOptions((prev) => ({ ...prev, stickerBorderColor: e.target.value }))}
                    style={{ width: '42px', height: '36px', padding: '2px', borderRadius: '0.4rem' }}
                  />
                  <input
                    type="text"
                    aria-label={ui.outlineColorLabel}
                    value={options.stickerBorderColor}
                    maxLength={7}
                    onChange={(e) => setOptions((prev) => ({ ...prev, stickerBorderColor: e.target.value }))}
                    style={{ width: '112px', direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                  />
                </div>
              )}
              <span className="meta">
                {activePreset.supportsOutline ? ui.outlineHint : ui.outlineTipStickerOnly}
              </span>
            </div>
          </section>

          {/* Export & Compliance */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <IconDownload size={19} aria-hidden="true" />
              {ui.exportHeading}
            </h2>

            <div className="stack" style={{ gap: '0.35rem' }}>
              <span className="meta">{ui.formatLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                {FORMAT_ORDER.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    className={options.format === fmt ? 'btn primary' : 'btn'}
                    aria-pressed={options.format === fmt}
                    onClick={() => {
                      setAutoFitNotice(null);
                      if (fmt !== 'image/png') setQuantizeLevels(null);
                      setOptions((prev) => ({ ...prev, format: fmt }));
                    }}
                  >
                    {ui[FORMAT_LABEL_KEYS[fmt]]}
                  </button>
                ))}
              </div>
            </div>

            {options.format === 'image/png' ? (
              <span className="meta">{ui.pngLosslessNote}</span>
            ) : (
              <Range
                label={ui.qualityLabel}
                value={options.qualityPct}
                min={BOUNDS.minQualityPct}
                max={BOUNDS.maxQualityPct}
                step={1}
                unit={ui.unitPct}
                onChange={(v) => setOptions((prev) => ({ ...prev, qualityPct: v }))}
              />
            )}

            {options.presetId === 'sticker' && options.format !== 'image/png' && (
              <span className="meta" style={{ color: '#d97706' }}>
                {ui.stickerPngNote}
              </span>
            )}
            {options.presetId === 'server-icon' && options.format === 'image/webp' && (
              <span className="meta" style={{ color: '#d97706' }}>
                {ui.serverIconFormatNote}
              </span>
            )}

            <div className="stack" style={{ gap: '0.3rem' }}>
              <span className="meta">{ui.filenameLabel}</span>
              <code
                className="output"
                dir="ltr"
                style={{ fontSize: '0.84rem', wordBreak: 'break-all' }}
              >
                {outputFilename}
              </code>
            </div>

            {quantizeLevels !== null && options.format === 'image/png' && (
              <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="meta" style={{ fontWeight: 600 }}>
                  {interpolate(ui.quantizedBadge, { levels: formatNumber(lang, quantizeLevels) })}
                </span>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '0.28rem 0.65rem', fontSize: '0.82rem' }}
                  onClick={() => {
                    setQuantizeLevels(null);
                    setAutoFitNotice(null);
                  }}
                >
                  {ui.clearQuantizeBtn}
                </button>
              </div>
            )}

            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn primary"
                disabled={!source || !optionsValid}
                onClick={() => void handleDownload()}
              >
                <IconDownload size={18} aria-hidden="true" />
                {ui.downloadBtn}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!source || !optionsValid || isAutoFitting}
                onClick={() => void handleAutoFit()}
              >
                <IconCheck size={18} aria-hidden="true" />
                {ui.autoFitBtn}
              </button>
            </div>

            {autoFitNotice && (
              <div
                role="status"
                style={{
                  fontSize: '0.88rem',
                  color: autoFitNotice.tone === 'ok' ? 'var(--ok, #16a34a)' : '#d97706',
                }}
              >
                {autoFitNotice.params
                  ? interpolate(ui[autoFitNotice.key], autoFitNotice.params)
                  : ui[autoFitNotice.key]}
              </div>
            )}

            {exportError && (
              <div role="alert" style={{ color: 'var(--bad, #dc2626)', fontSize: '0.88rem' }}>
                {exportError}
              </div>
            )}
          </section>
        </div>

        {/* Live Preview & Discord Mockups Column */}
        <div className="stack" style={{ minWidth: 0 }}>
          {/* Compliance Card */}
          <section className="panel stack" style={{ gap: '0.65rem' }} aria-label={ui.complianceHeading}>
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.complianceHeading}</h2>
              {compliance && (
                <span
                  role="status"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    padding: '0.25rem 0.65rem',
                    borderRadius: '999px',
                    border: `1px solid ${statusColor}`,
                    color: statusColor,
                  }}
                >
                  {compliance.status === 'pass' ? (
                    <IconCircleCheck size={16} aria-hidden="true" />
                  ) : (
                    <IconAlertTriangle size={16} aria-hidden="true" />
                  )}
                  {statusLabel}
                </span>
              )}
            </div>

            <div className="pair" style={{ gap: '0.55rem' }}>
              <div className="stat">
                <span className="meta">{ui.exactDimsLabel}</span>
                <strong style={{ direction: 'ltr', unicodeBidi: 'isolate', fontVariantNumeric: 'tabular-nums' }}>
                  {targetDims.width} × {targetDims.height} {ui.unitPx}
                </strong>
              </div>
              <div className="stat">
                <span className="meta">{ui.estSizeLabel}</span>
                <strong style={{ direction: 'ltr', unicodeBidi: 'isolate', fontVariantNumeric: 'tabular-nums' }}>
                  {isMeasuring
                    ? ui.calculatingLabel
                    : outputBytes !== null
                      ? formatKiB(outputBytes)
                      : ui.naValue}
                </strong>
              </div>
            </div>

            {compliance && (
              <div className="stack" style={{ gap: '0.3rem' }}>
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.35rem', fontSize: '0.84rem' }}>
                  <span style={{ direction: 'ltr', unicodeBidi: 'isolate', fontVariantNumeric: 'tabular-nums' }}>
                    {interpolate(ui.usageLabel, {
                      used: formatKiB(compliance.outputBytes),
                      limit: activePreset.maxSizeLabel,
                      pct: formatPercent(lang, compliance.usageFraction),
                    })}
                  </span>
                  {compliance.overBytes > 0 && (
                    <span style={{ color: 'var(--bad, #dc2626)', fontWeight: 600 }}>
                      {interpolate(ui.overByLabel, { amount: formatKiB(compliance.overBytes) })}
                    </span>
                  )}
                </div>
                <div
                  style={{
                    width: '100%',
                    height: '8px',
                    borderRadius: '999px',
                    background: 'rgba(148,163,184,0.22)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${usagePctClamped}%`,
                      height: '100%',
                      background: statusColor,
                      transition: 'width 180ms ease',
                    }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Exact Output Canvas */}
          <section className="panel stack" style={{ gap: '0.6rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.previewHeading}</h2>
            <div
              style={{
                borderRadius: '0.85rem',
                padding: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--border, rgba(148,163,184,0.3))',
                minHeight: '220px',
                overflow: 'hidden',
                ...(showCheckerboard
                  ? CHECKERBOARD_STYLE
                  : {
                      background:
                        options.backgroundMode === 'solid' && isValidHexColor(options.backgroundColor)
                          ? options.backgroundColor
                          : '#ffffff',
                    }),
              }}
            >
              <canvas
                ref={previewCanvasRef}
                aria-label={ui.previewCanvasAria}
                style={{
                  maxWidth: '100%',
                  maxHeight: '320px',
                  width: 'auto',
                  height: 'auto',
                  display: 'block',
                  imageRendering:
                    targetDims.width <= 128 ? 'auto' : 'auto',
                }}
              />
            </div>
          </section>

          {/* Live Discord Dark & Light Chat Mockup */}
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.mockupHeading}</h2>
              <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={mockupTheme === 'dark' ? 'btn primary' : 'btn'}
                  aria-pressed={mockupTheme === 'dark'}
                  onClick={() => setMockupTheme('dark')}
                  style={{ padding: '0.32rem 0.65rem', fontSize: '0.82rem' }}
                >
                  <IconMoon size={15} aria-hidden="true" />
                  {ui.themeDark}
                </button>
                <button
                  type="button"
                  className={mockupTheme === 'light' ? 'btn primary' : 'btn'}
                  aria-pressed={mockupTheme === 'light'}
                  onClick={() => setMockupTheme('light')}
                  style={{ padding: '0.32rem 0.65rem', fontSize: '0.82rem' }}
                >
                  <IconSun size={15} aria-hidden="true" />
                  {ui.themeLight}
                </button>
              </div>
            </div>

            <div
              style={{
                borderRadius: '0.85rem',
                overflow: 'hidden',
                border: `1px solid ${mockupColors.border}`,
                display: 'flex',
                minWidth: 0,
              }}
            >
              {/* Server Rail (48px) */}
              <div
                aria-label={ui.mockupServerRailLabel}
                style={{
                  width: '68px',
                  flexShrink: 0,
                  background: mockupColors.rail,
                  padding: '0.85rem 0',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.6rem',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      insetInlineStart: 0,
                      width: '4px',
                      height: iconShape === 'squircle' ? '36px' : '10px',
                      borderStartEndRadius: '4px',
                      borderEndEndRadius: '4px',
                      background: mockupColors.accent,
                      transition: 'height 160ms ease',
                    }}
                  />
                  <button
                    type="button"
                    aria-label={ui.mockupServerTooltip}
                    onClick={() => setIconShape((prev) => (prev === 'circle' ? 'squircle' : 'circle'))}
                    style={{
                      width: '48px',
                      height: '48px',
                      padding: 0,
                      border: 'none',
                      cursor: 'pointer',
                      overflow: 'hidden',
                      background: '#5865f2',
                      borderRadius: iconShape === 'squircle' ? '16px' : '50%',
                      transition: 'border-radius 180ms ease',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {previewUrl && (
                      <img
                        src={previewUrl}
                        alt={ui.mockupServerTooltip}
                        width={48}
                        height={48}
                        style={{ width: '48px', height: '48px', objectFit: 'cover', display: 'block' }}
                      />
                    )}
                  </button>
                </div>

                {/* Idle / placeholder guild dots */}
                <span
                  aria-hidden="true"
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    background: isDarkMockup ? '#313338' : '#ffffff',
                    opacity: 0.7,
                  }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    background: isDarkMockup ? '#313338' : '#ffffff',
                    opacity: 0.45,
                  }}
                />
              </div>

              {/* Chat Canvas */}
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: mockupColors.chat,
                  color: mockupColors.text,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div
                  style={{
                    padding: '0.55rem 0.85rem',
                    background: mockupColors.header,
                    borderBottom: `1px solid ${mockupColors.border}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                    fontSize: '0.86rem',
                  }}
                >
                  <strong style={{ color: mockupColors.author }}># {ui.mockupChannelName}</strong>
                  <div className="actions" style={{ gap: '0.35rem' }}>
                    <button
                      type="button"
                      onClick={() => setIconShape('circle')}
                      aria-pressed={iconShape === 'circle'}
                      style={{
                        fontSize: '0.72rem',
                        padding: '0.18rem 0.45rem',
                        borderRadius: '4px',
                        border: `1px solid ${mockupColors.border}`,
                        background: iconShape === 'circle' ? '#5865f2' : 'transparent',
                        color: iconShape === 'circle' ? '#ffffff' : mockupColors.muted,
                        cursor: 'pointer',
                      }}
                    >
                      {ui.iconShapeCircle}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIconShape('squircle')}
                      aria-pressed={iconShape === 'squircle'}
                      style={{
                        fontSize: '0.72rem',
                        padding: '0.18rem 0.45rem',
                        borderRadius: '4px',
                        border: `1px solid ${mockupColors.border}`,
                        background: iconShape === 'squircle' ? '#5865f2' : 'transparent',
                        color: iconShape === 'squircle' ? '#ffffff' : mockupColors.muted,
                        cursor: 'pointer',
                      }}
                    >
                      {ui.iconShapeSquircle}
                    </button>
                  </div>
                </div>

                <div style={{ padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {/* Author line */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ color: mockupColors.author, fontSize: '0.92rem' }}>
                      {ui.mockupAuthorName}
                    </strong>
                    <span style={{ color: mockupColors.muted, fontSize: '0.72rem' }}>
                      {ui.mockupTimestamp}
                    </span>
                  </div>

                  {/* Inline 22px emoji */}
                  <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.45 }}>
                    {ui.mockupInlineBefore}{' '}
                    {previewUrl && (
                      <img
                        src={previewUrl}
                        alt={ui.mockupInlineLabel}
                        width={22}
                        height={22}
                        style={{
                          width: '22px',
                          height: '22px',
                          verticalAlign: 'middle',
                          objectFit: 'contain',
                          display: 'inline-block',
                        }}
                      />
                    )}{' '}
                    {ui.mockupInlineAfter}
                  </p>

                  {/* 160px Sticker OR 16:9 Wide Banner Preview */}
                  {isWidePreset ? (
                    <div className="stack" style={{ gap: '0.25rem' }}>
                      <span style={{ fontSize: '0.72rem', color: mockupColors.muted }}>
                        {ui.mockupWideLabel}
                      </span>
                      <div
                        style={{
                          width: '100%',
                          aspectRatio: '16 / 9',
                          borderRadius: '0.6rem',
                          overflow: 'hidden',
                          border: `1px solid ${mockupColors.border}`,
                          background: mockupColors.surface,
                        }}
                      >
                        {previewUrl && (
                          <img
                            src={previewUrl}
                            alt={ui.mockupSampleBannerText}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="stack" style={{ gap: '0.25rem' }}>
                      <span style={{ fontSize: '0.72rem', color: mockupColors.muted }}>
                        {ui.mockupStickerLabel}
                      </span>
                      {previewUrl && (
                        <img
                          src={previewUrl}
                          alt={ui.mockupStickerLabel}
                          width={160}
                          height={160}
                          style={{
                            width: '160px',
                            height: '160px',
                            maxWidth: '100%',
                            objectFit: 'contain',
                            display: 'block',
                          }}
                        />
                      )}
                    </div>
                  )}

                  {/* 32px Reaction pill */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <span
                      aria-label={ui.mockupReactionAria}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '0.5rem',
                        background: mockupColors.pillBg,
                        border: `1px solid ${mockupColors.pillBorder}`,
                      }}
                    >
                      {previewUrl && (
                        <img
                          src={previewUrl}
                          alt={ui.mockupReactionLabel}
                          width={32}
                          height={32}
                          style={{ width: '32px', height: '32px', objectFit: 'contain', display: 'block' }}
                        />
                      )}
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          color: isDarkMockup ? '#dee0fc' : '#4752c4',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        12
                      </span>
                    </span>
                    <span style={{ fontSize: '0.72rem', color: mockupColors.muted }}>
                      {ui.mockupInlineLabel} · {ui.mockupReactionLabel} · {ui.mockupServerRailLabel}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
