import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconEye,
  IconInfoCircle,
  IconLock,
  IconMaximize,
  IconPhoto,
  IconPhotoUp,
  IconRefresh,
  IconSparkles,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import { formatBytes, formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  ACCEPTED_EXTENSIONS,
  ACCEPTED_MIMES,
  buildOutputFilename,
  buildStepHalvingPlan,
  computeBatchSavings,
  computeTargetDimensions,
  createStoreZip,
  dedupeFilenames,
  DEFAULT_BG_HEX,
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATE,
  DEMO_PHOTO_SPECS,
  estimateOutputBytes,
  FIT_STRATEGIES,
  isValidHexColor,
  MAX_BATCH_FILES,
  MAX_PERCENT,
  MAX_PIXEL,
  MAX_QUALITY_PCT,
  MAX_TEMPLATE_LENGTH,
  MIN_PERCENT,
  MIN_PIXEL,
  MIN_QUALITY_PCT,
  normalizeHexColor,
  OUTPUT_FORMATS,
  RESIZE_MODES,
  RESIZE_PRESETS,
  resolveOutputFormat,
  validateBatchAdmission,
  validateFileMeta,
  validateResizeSettings,
  type ConcreteFormat,
  type DemoPhotoSpec,
  type ExactFitStrategy,
  type OutputFormat,
  type PresetId,
  type ResizeMode,
  type ResizeSettings,
  type TargetDimensions,
} from './resize';

type QueueItem = {
  id: string;
  name: string;
  sourceWidth: number;
  sourceHeight: number;
  sourceMime: ConcreteFormat;
  originalBytes: number;
  image: HTMLCanvasElement | HTMLImageElement;
  thumbUrl: string;
  objectUrl: string;
  isDemo: boolean;
};

type ExportProgress = {
  active: boolean;
  phase: 'idle' | 'resizing' | 'zipping' | 'done';
  done: number;
  total: number;
};

type MeasuredEntry = {
  settingsKey: string;
  bytes: number;
};

function createDemoCanvas(spec: DemoPhotoSpec): HTMLCanvasElement {
  const w = spec.width;
  const h = spec.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (spec.id === 'coastal') {
    const horizon = h * 0.6;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#1B3152');
    sky.addColorStop(0.45, '#4A6D8C');
    sky.addColorStop(0.78, '#DF9B78');
    sky.addColorStop(1, '#F6D8AA');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon + 2);

    const sun = ctx.createRadialGradient(w * 0.64, horizon * 0.72, 16, w * 0.64, horizon * 0.72, w * 0.28);
    sun.addColorStop(0, '#FFF6DE');
    sun.addColorStop(0.2, 'rgba(255, 224, 164, 0.8)');
    sun.addColorStop(1, 'rgba(255, 200, 140, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, horizon + 20);

    const sea = ctx.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, '#C78A79');
    sea.addColorStop(0.18, '#3B607D');
    sea.addColorStop(0.65, '#1D3750');
    sea.addColorStop(1, '#102033');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Distant headland
    ctx.fillStyle = '#243548';
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(w * 0.14, horizon - h * 0.14);
    ctx.lineTo(w * 0.26, horizon - h * 0.11);
    ctx.lineTo(w * 0.36, horizon - h * 0.04);
    ctx.lineTo(w * 0.44, horizon);
    ctx.closePath();
    ctx.fill();

    // Minimalist lighthouse on the headland
    ctx.fillStyle = '#F0ECE4';
    ctx.fillRect(w * 0.215, horizon - h * 0.185, w * 0.014, h * 0.075);
    ctx.fillStyle = '#C94B3B';
    ctx.fillRect(w * 0.213, horizon - h * 0.195, w * 0.018, h * 0.014);
    ctx.fillStyle = '#FFF0B8';
    ctx.fillRect(w * 0.218, horizon - h * 0.175, w * 0.008, h * 0.012);

    // Shimmering ocean ripples for downscaling detail
    for (let i = 0; i < 42; i++) {
      const t = i / 41;
      const y = horizon + 10 + Math.pow(t, 1.38) * (h - horizon - 26);
      const rw = w * (0.06 + 0.28 * Math.abs(Math.sin(i * 2.13)));
      const rx = w * 0.64 + Math.sin(i * 1.47) * (w * 0.22) - rw / 2;
      ctx.fillStyle = `rgba(255, 232, 192, ${(0.22 * (1 - t * 0.65)).toFixed(3)})`;
      ctx.fillRect(rx, y, rw, 1.5 + t * 2.4);
    }

    // Fine horizon grid accent
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(0, horizon - 1, w, 2);
  } else if (spec.id === 'atelier') {
    // Portrait architectural gallery interior
    const wall = ctx.createLinearGradient(0, 0, w, h);
    wall.addColorStop(0, '#EDE4D7');
    wall.addColorStop(0.55, '#DFD2C0');
    wall.addColorStop(1, '#C5B29A');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    // Floor plane
    const floor = ctx.createLinearGradient(0, h * 0.74, 0, h);
    floor.addColorStop(0, '#9E856C');
    floor.addColorStop(1, '#6E5A48');
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * 0.74, w, h * 0.26);

    // Tall sunlit arch window
    const archX = w * 0.5;
    const archW = w * 0.58;
    const archR = archW / 2;
    const archTopY = h * 0.26;
    const archBaseY = h * 0.74;
    const sky = ctx.createLinearGradient(archX - archR, archTopY - archR, archX + archR, archBaseY);
    sky.addColorStop(0, '#3C6E91');
    sky.addColorStop(0.55, '#89B2C9');
    sky.addColorStop(1, '#F5E4CA');
    ctx.fillStyle = sky;
    ctx.beginPath();
    ctx.moveTo(archX - archR, archBaseY);
    ctx.lineTo(archX - archR, archTopY);
    ctx.arc(archX, archTopY, archR, Math.PI, 0, false);
    ctx.lineTo(archX + archR, archBaseY);
    ctx.closePath();
    ctx.fill();

    // Window mullions
    ctx.fillStyle = '#38322E';
    ctx.fillRect(archX - 8, archTopY - archR, 16, archBaseY - (archTopY - archR));
    ctx.fillRect(archX - archR, h * 0.42, archW, 12);
    ctx.fillRect(archX - archR, h * 0.58, archW, 12);

    // Diagonal sunbeam across wall and floor
    ctx.fillStyle = 'rgba(255, 240, 212, 0.34)';
    ctx.beginPath();
    ctx.moveTo(archX - archR, h * 0.45);
    ctx.lineTo(archX + archR * 0.45, h * 0.45);
    ctx.lineTo(w * 0.28, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Sculptural terracotta planter & botanical silhouette
    ctx.fillStyle = '#B86646';
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h * 0.68);
    ctx.lineTo(w * 0.32, h * 0.68);
    ctx.lineTo(w * 0.285, h * 0.86);
    ctx.lineTo(w * 0.175, h * 0.86);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2E4F3E';
    const leafAngles = [-0.8, -0.45, -0.1, 0.25, 0.6];
    for (const a of leafAngles) {
      ctx.save();
      ctx.translate(w * 0.23, h * 0.68);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.085, w * 0.024, h * 0.085, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Minimalist framed artwork hint on right side
    ctx.strokeStyle = '#3B342E';
    ctx.lineWidth = 10;
    ctx.strokeRect(w * 0.82, h * 0.32, w * 0.13, h * 0.22);
    ctx.fillStyle = '#C77A57';
    ctx.fillRect(w * 0.84, h * 0.34, w * 0.09, h * 0.18);
  } else if (spec.id === 'ceramic') {
    // Clean square studio still-life with crisp shading & checker plinth lines
    const bg = ctx.createRadialGradient(w * 0.45, h * 0.38, w * 0.05, w * 0.5, h * 0.5, w * 0.72);
    bg.addColorStop(0, '#F7F5F2');
    bg.addColorStop(0.58, '#DCE2E8');
    bg.addColorStop(1, '#9BAAB8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Table surface
    const tableY = h * 0.69;
    const table = ctx.createLinearGradient(0, tableY, 0, h);
    table.addColorStop(0, '#E8ECF0');
    table.addColorStop(1, '#B8C3CE');
    ctx.fillStyle = table;
    ctx.fillRect(0, tableY, w, h - tableY);

    // Fine diagonal backdrop stripes for crisp step-halving verification
    ctx.strokeStyle = 'rgba(42, 62, 84, 0.06)';
    ctx.lineWidth = 3;
    for (let x = -h; x < w + h; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + tableY, tableY);
      ctx.stroke();
    }

    // Soft cast shadow
    const shadow = ctx.createRadialGradient(w * 0.58, tableY + h * 0.025, 20, w * 0.6, tableY + h * 0.025, w * 0.28);
    shadow.addColorStop(0, 'rgba(32, 48, 66, 0.34)');
    shadow.addColorStop(1, 'rgba(32, 48, 66, 0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(w * 0.3, tableY - 20, w * 0.58, h * 0.14);

    // Sculptural cobalt ceramic vessel
    const vaseGrad = ctx.createLinearGradient(w * 0.33, 0, w * 0.67, 0);
    vaseGrad.addColorStop(0, '#1C3F66');
    vaseGrad.addColorStop(0.32, '#356BA3');
    vaseGrad.addColorStop(0.55, '#6B9FD4');
    vaseGrad.addColorStop(0.84, '#244C7A');
    vaseGrad.addColorStop(1, '#122945');
    ctx.fillStyle = vaseGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.43, h * 0.26);
    ctx.lineTo(w * 0.57, h * 0.26);
    ctx.bezierCurveTo(w * 0.56, h * 0.36, w * 0.72, h * 0.43, w * 0.66, h * 0.69);
    ctx.lineTo(w * 0.34, h * 0.69);
    ctx.bezierCurveTo(w * 0.28, h * 0.43, w * 0.44, h * 0.36, w * 0.43, h * 0.26);
    ctx.closePath();
    ctx.fill();

    // Subtle matte rim highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.fillRect(w * 0.43, h * 0.26, w * 0.14, h * 0.012);

    // Brass sphere accent
    const orb = ctx.createRadialGradient(w * 0.3, h * 0.635, 10, w * 0.32, h * 0.655, w * 0.085);
    orb.addColorStop(0, '#FFEAB8');
    orb.addColorStop(0.42, '#D9A557');
    orb.addColorStop(1, '#6E4C20');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(w * 0.32, h * 0.65, w * 0.072, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Ultrawide desert canyon panorama
    const sky = ctx.createLinearGradient(0, 0, w, h * 0.65);
    sky.addColorStop(0, '#202642');
    sky.addColorStop(0.38, '#6B486B');
    sky.addColorStop(0.75, '#D47B5B');
    sky.addColorStop(1, '#F5C484');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun halo
    const halo = ctx.createRadialGradient(w * 0.78, h * 0.36, 12, w * 0.78, h * 0.36, w * 0.22);
    halo.addColorStop(0, '#FFF6DF');
    halo.addColorStop(0.3, 'rgba(255, 206, 138, 0.55)');
    halo.addColorStop(1, 'rgba(255, 206, 138, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Layered mesas
    const layers = [
      {
        color: '#6E4350',
        pts: [
          [0, 0.58], [0.12, 0.44], [0.22, 0.44], [0.28, 0.56], [0.42, 0.5],
          [0.54, 0.5], [0.6, 0.6], [0.74, 0.47], [0.85, 0.47], [0.92, 0.55], [1, 0.52],
        ],
      },
      {
        color: '#A1513F',
        pts: [
          [0, 0.7], [0.16, 0.56], [0.28, 0.56], [0.35, 0.66], [0.48, 0.62],
          [0.64, 0.62], [0.72, 0.72], [0.86, 0.59], [1, 0.61],
        ],
      },
      {
        color: '#5C2C26',
        pts: [
          [0, 0.84], [0.18, 0.74], [0.38, 0.78], [0.56, 0.72], [0.78, 0.81], [1, 0.73],
        ],
      },
      {
        color: '#2B1718',
        pts: [
          [0, 0.92], [0.24, 0.88], [0.48, 0.91], [0.74, 0.86], [1, 0.9],
        ],
      },
    ];

    for (const layer of layers) {
      ctx.fillStyle = layer.color;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (const [px, py] of layer.pts) {
        ctx.lineTo(w * px, h * py);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }

    // Fine contour strata lines
    ctx.strokeStyle = 'rgba(255, 224, 180, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = h * (0.64 + i * 0.045);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + (i % 2 === 0 ? 12 : -10));
      ctx.stroke();
    }
  }

  return canvas;
}

function createThumbUrl(source: HTMLCanvasElement | HTMLImageElement, maxEdge = 112): string {
  const sw = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth || 1;
  const sh = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight || 1;
  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  const tw = Math.max(1, Math.round(sw * scale));
  const th = Math.max(1, Math.round(sh * scale));
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, tw, th);
  return c.toDataURL('image/jpeg', 0.75);
}

function loadImageFile(file: File): Promise<{ img: HTMLImageElement; objectUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('decode_failed'));
    };
    img.src = objectUrl;
  });
}

function renderResizedToCanvas(
  canvas: HTMLCanvasElement,
  source: HTMLCanvasElement | HTMLImageElement,
  dims: TargetDimensions,
  targetFormat: ConcreteFormat,
  bgHex: string,
  maxPreviewEdge: number | null,
): number {
  const previewScale =
    maxPreviewEdge && Math.max(dims.targetWidth, dims.targetHeight) > maxPreviewEdge
      ? maxPreviewEdge / Math.max(dims.targetWidth, dims.targetHeight)
      : 1;

  const outW = Math.max(1, Math.round(dims.targetWidth * previewScale));
  const outH = Math.max(1, Math.round(dims.targetHeight * previewScale));
  const drawX = Math.round(dims.drawX * previewScale);
  const drawY = Math.round(dims.drawY * previewScale);
  const drawW = Math.max(1, Math.round(dims.drawWidth * previewScale));
  const drawH = Math.max(1, Math.round(dims.drawHeight * previewScale));

  const steps = buildStepHalvingPlan(dims.cropWidth, dims.cropHeight, drawW, drawH);

  // Extract crop region into initial working canvas if needed or multi-step downscaling
  let currentSource: HTMLCanvasElement | HTMLImageElement = source;
  let srcX = dims.cropX;
  let srcY = dims.cropY;
  let srcW = dims.cropWidth;
  let srcH = dims.cropHeight;

  const tempCanvases: HTMLCanvasElement[] = [];

  if (steps.length > 1) {
    for (let i = 0; i < steps.length - 1; i++) {
      const step = steps[i];
      const temp = document.createElement('canvas');
      temp.width = step.width;
      temp.height = step.height;
      const tctx = temp.getContext('2d');
      if (tctx) {
        tctx.imageSmoothingEnabled = true;
        tctx.imageSmoothingQuality = 'high';
        tctx.drawImage(currentSource, srcX, srcY, srcW, srcH, 0, 0, step.width, step.height);
      }
      tempCanvases.push(temp);
      currentSource = temp;
      srcX = 0;
      srcY = 0;
      srcW = step.width;
      srcH = step.height;
    }
  }

  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, outW, outH);
    const shouldFillBg = targetFormat === 'image/jpeg' || dims.needsPadFill;
    if (shouldFillBg) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, outW, outH);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(currentSource, srcX, srcY, srcW, srcH, drawX, drawY, drawW, drawH);
  }

  // Release temporary canvas backing stores immediately
  for (const temp of tempCanvases) {
    temp.width = 0;
    temp.height = 0;
  }

  return steps.length;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ConcreteFormat,
  qualityPct: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const q = format === 'image/png' ? undefined : qualityPct / 100;
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('blob_failed'));
      },
      format,
      q,
    );
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(href), 25000);
}

function formatMegapixels(lang: AppProps['lang'], pixels: number, unit: string): string {
  const mp = pixels / 1_000_000;
  return `${formatNumber(lang, mp, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${unit}`;
}

export default function App({ lang, ui, common }: AppProps) {
  const isRtl = getLocale(lang).dir === 'rtl';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const queueRef = useRef<QueueItem[]>([]);

  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [dragOver, setDragOver] = useState<boolean>(false);

  const [settings, setSettings] = useState<ResizeSettings>(DEFAULT_SETTINGS);
  const [activePreset, setActivePreset] = useState<PresetId | null>(null);
  const [bgHexInput, setBgHexInput] = useState<string>(DEFAULT_BG_HEX);
  const [measuredMap, setMeasuredMap] = useState<Record<string, MeasuredEntry>>({});

  const [alertMessage, setAlertMessage] = useState<string>('');
  const [previewPasses, setPreviewPasses] = useState<number>(1);
  const [progress, setProgress] = useState<ExportProgress>({
    active: false,
    phase: 'idle',
    done: 0,
    total: 0,
  });

  queueRef.current = queue;

  const settingsKey = useMemo(
    () =>
      [
        settings.mode,
        settings.percent,
        settings.width,
        settings.height,
        settings.longEdge,
        settings.fitStrategy,
        settings.preventUpscale ? '1' : '0',
        settings.format,
        settings.qualityPct,
        normalizeHexColor(bgHexInput, DEFAULT_BG_HEX),
      ].join('|'),
    [
      bgHexInput,
      settings.fitStrategy,
      settings.format,
      settings.height,
      settings.longEdge,
      settings.mode,
      settings.percent,
      settings.preventUpscale,
      settings.qualityPct,
      settings.width,
    ],
  );

  const resolvedSettings = useMemo<ResizeSettings>(
    () => ({
      ...settings,
      bgHex: bgHexInput,
    }),
    [bgHexInput, settings],
  );

  const validationIssues = useMemo(
    () => validateResizeSettings(resolvedSettings),
    [resolvedSettings],
  );

  const bgHexValid = isValidHexColor(bgHexInput);
  const normalizedBgHex = useMemo(
    () => normalizeHexColor(bgHexInput, DEFAULT_BG_HEX),
    [bgHexInput],
  );

  const loadDemoSet = useCallback(() => {
    const items: QueueItem[] = DEMO_PHOTO_SPECS.map((spec) => {
      const canvas = createDemoCanvas(spec);
      return {
        id: `demo-${spec.id}`,
        name: spec.name,
        sourceWidth: spec.width,
        sourceHeight: spec.height,
        sourceMime: spec.mime,
        originalBytes: spec.estimatedBytes,
        image: canvas,
        thumbUrl: createThumbUrl(canvas),
        objectUrl: '',
        isDemo: true,
      };
    });
    setQueue((prev) => {
      for (const old of prev) {
        if (old.objectUrl) URL.revokeObjectURL(old.objectUrl);
      }
      return items;
    });
    setSelectedId(items[0]?.id ?? '');
    setMeasuredMap({});
    setAlertMessage('');
    setProgress({ active: false, phase: 'idle', done: 0, total: 0 });
  }, []);

  useEffect(() => {
    loadDemoSet();
    return () => {
      for (const item of queueRef.current) {
        if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
      }
    };
  }, [loadDemoSet]);

  const updateSetting = useCallback(
    <K extends keyof ResizeSettings>(key: K, value: ResizeSettings[K]) => {
      setActivePreset(null);
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const applyPreset = useCallback((presetId: PresetId) => {
    const preset = RESIZE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePreset(presetId);
    setSettings((prev) => ({ ...prev, ...preset.settings }));
    setAlertMessage('');
  }, []);

  const handleReset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setBgHexInput(DEFAULT_BG_HEX);
    setActivePreset(null);
    setAlertMessage('');
    setProgress({ active: false, phase: 'idle', done: 0, total: 0 });
  }, []);

  const addFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setAlertMessage('');

      const realCount = queueRef.current.filter((item) => !item.isDemo).length;
      const admission = validateBatchAdmission(realCount, files.length, MAX_BATCH_FILES);
      const acceptedFiles = files.slice(0, admission.acceptedCount);
      const errors: string[] = [];

      if (admission.rejectedCount > 0) {
        errors.push(ui.errorBatchLimit);
      }

      const added: QueueItem[] = [];
      for (const file of acceptedFiles) {
        const meta = validateFileMeta(file.name, file.type, file.size);
        if (!meta.ok) {
          if (meta.error === 'empty') errors.push(ui.errorFileEmpty);
          else if (meta.error === 'too_large') errors.push(ui.errorFileTooLarge);
          else errors.push(ui.errorFileType);
          continue;
        }
        try {
          const loaded = await loadImageFile(file);
          const item: QueueItem = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            name: file.name,
            sourceWidth: loaded.img.naturalWidth || 1,
            sourceHeight: loaded.img.naturalHeight || 1,
            sourceMime: meta.normalizedMime,
            originalBytes: file.size,
            image: loaded.img,
            thumbUrl: createThumbUrl(loaded.img),
            objectUrl: loaded.objectUrl,
            isDemo: false,
          };
          added.push(item);
        } catch {
          errors.push(ui.errorFileDecode);
        }
      }

      if (added.length > 0) {
        setQueue((prev) => {
          const existingReal = prev.filter((item) => !item.isDemo);
          return [...existingReal, ...added].slice(0, MAX_BATCH_FILES);
        });
        setSelectedId(added[0].id);
        setProgress({ active: false, phase: 'idle', done: 0, total: 0 });
      }

      if (errors.length > 0) {
        setAlertMessage(errors[0]);
      }
    },
    [ui.errorBatchLimit, ui.errorFileDecode, ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType],
  );

  const handleRemoveItem = useCallback(
    (id: string) => {
      setQueue((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target?.objectUrl) URL.revokeObjectURL(target.objectUrl);
        const remaining = prev.filter((item) => item.id !== id);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id ?? '');
        }
        return remaining;
      });
      setMeasuredMap((prev) => {
        if (!(id in prev)) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    },
    [selectedId],
  );

  const handleClearQueue = useCallback(() => {
    for (const item of queueRef.current) {
      if (item.objectUrl) URL.revokeObjectURL(item.objectUrl);
    }
    setQueue([]);
    setSelectedId('');
    setMeasuredMap({});
    setProgress({ active: false, phase: 'idle', done: 0, total: 0 });
  }, []);

  const computedRows = useMemo(() => {
    const rawNames: string[] = [];
    const intermediate = queue.map((item) => {
      const dims = computeTargetDimensions(item.sourceWidth, item.sourceHeight, {
        ...settings,
        bgHex: normalizedBgHex,
      });
      const targetFormat = resolveOutputFormat(settings.format, item.sourceMime);
      const outputName = buildOutputFilename(
        item.name,
        settings.filenameTemplate,
        dims.targetWidth,
        dims.targetHeight,
        settings.format,
        item.sourceMime,
      );
      rawNames.push(outputName);

      const measured = measuredMap[item.id];
      const hasMeasured = Boolean(measured && measured.settingsKey === settingsKey);
      const outputBytes = hasMeasured
        ? measured.bytes
        : estimateOutputBytes(
            item.originalBytes,
            item.sourceWidth,
            item.sourceHeight,
            dims.targetWidth,
            dims.targetHeight,
            item.sourceMime,
            settings.format,
            settings.qualityPct,
          );

      return {
        item,
        dims,
        targetFormat,
        outputBytes,
        hasMeasured,
      };
    });

    const uniqueNames = dedupeFilenames(rawNames);
    return intermediate.map((row, idx) => ({
      ...row,
      outputName: uniqueNames[idx],
    }));
  }, [measuredMap, normalizedBgHex, queue, settings, settingsKey]);

  const batchSummary = useMemo(
    () =>
      computeBatchSavings(
        computedRows.map((row) => ({
          sourceWidth: row.item.sourceWidth,
          sourceHeight: row.item.sourceHeight,
          targetWidth: row.dims.targetWidth,
          targetHeight: row.dims.targetHeight,
          originalBytes: row.item.originalBytes,
          outputBytes: row.outputBytes,
          skippedUpscale: row.dims.skippedUpscale,
        })),
      ),
    [computedRows],
  );

  const allMeasured = computedRows.length > 0 && computedRows.every((r) => r.hasMeasured);

  const selectedRow = useMemo(
    () => computedRows.find((r) => r.item.id === selectedId) ?? computedRows[0] ?? null,
    [computedRows, selectedId],
  );

  // Live preview render for the selected queue item
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !selectedRow) return;
    const passes = renderResizedToCanvas(
      canvas,
      selectedRow.item.image,
      selectedRow.dims,
      selectedRow.targetFormat,
      normalizedBgHex,
      1000,
    );
    setPreviewPasses(passes);
  }, [normalizedBgHex, selectedRow]);

  const handleDownloadOne = useCallback(
    async (itemId: string) => {
      const row = computedRows.find((r) => r.item.id === itemId);
      if (!row) return;
      setAlertMessage('');
      try {
        const offscreen = document.createElement('canvas');
        renderResizedToCanvas(
          offscreen,
          row.item.image,
          row.dims,
          row.targetFormat,
          normalizedBgHex,
          null,
        );
        const blob = await canvasToBlob(offscreen, row.targetFormat, settings.qualityPct);
        offscreen.width = 0;
        offscreen.height = 0;
        setMeasuredMap((prev) => ({
          ...prev,
          [row.item.id]: { settingsKey, bytes: blob.size },
        }));
        triggerBlobDownload(blob, row.outputName);
      } catch {
        setAlertMessage(ui.errorExport);
      }
    },
    [computedRows, normalizedBgHex, settings.qualityPct, settingsKey, ui.errorExport],
  );

  const handleDownloadZip = useCallback(async () => {
    if (computedRows.length === 0 || progress.active) return;
    setAlertMessage('');
    const total = computedRows.length;
    setProgress({ active: true, phase: 'resizing', done: 0, total });

    const offscreen = document.createElement('canvas');
    const entries: { name: string; data: Uint8Array }[] = [];
    const nextMeasured: Record<string, MeasuredEntry> = {};

    try {
      for (let i = 0; i < total; i++) {
        const row = computedRows[i];
        renderResizedToCanvas(
          offscreen,
          row.item.image,
          row.dims,
          row.targetFormat,
          normalizedBgHex,
          null,
        );
        const blob = await canvasToBlob(offscreen, row.targetFormat, settings.qualityPct);
        const buf = await blob.arrayBuffer();
        entries.push({
          name: row.outputName,
          data: new Uint8Array(buf),
        });
        nextMeasured[row.item.id] = { settingsKey, bytes: blob.size };
        setProgress({ active: true, phase: 'resizing', done: i + 1, total });
        if (i + 1 < total) {
          await new Promise((resolve) => setTimeout(resolve, 16));
        }
      }

      setProgress({ active: true, phase: 'zipping', done: total, total });
      const zipBytes = createStoreZip(entries);
      const zipBlob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
      const archiveName = `resized-images-${total}.zip`;
      setMeasuredMap((prev) => ({ ...prev, ...nextMeasured }));
      triggerBlobDownload(zipBlob, archiveName);
      setProgress({ active: false, phase: 'done', done: total, total });
    } catch {
      setAlertMessage(ui.errorExport);
      setProgress({ active: false, phase: 'idle', done: 0, total: 0 });
    } finally {
      offscreen.width = 0;
      offscreen.height = 0;
    }
  }, [computedRows, normalizedBgHex, progress.active, settings.qualityPct, settingsKey, ui.errorExport]);

  const modeLabels: Record<ResizeMode, string> = {
    percent: ui.modePercent,
    width: ui.modeWidth,
    height: ui.modeHeight,
    'long-edge': ui.modeLongEdge,
    'fit-box': ui.modeFitBox,
    exact: ui.modeExact,
  };

  const strategyLabels: Record<ExactFitStrategy, string> = {
    cover: ui.strategyCover,
    contain: ui.strategyContain,
    stretch: ui.strategyStretch,
  };

  const formatLabels: Record<OutputFormat, string> = {
    original: ui.formatOriginal,
    'image/webp': ui.formatWebp,
    'image/jpeg': ui.formatJpeg,
    'image/png': ui.formatPng,
  };

  const presetLabels: Record<PresetId, string> = {
    'hd-1920': ui.presetHd1920,
    'blog-1200': ui.presetBlog1200,
    'email-800': ui.presetEmail800,
    'og-1200x630': ui.presetOg1200x630,
    'ig-square': ui.presetIgSquare,
    'ig-portrait': ui.presetIgPortrait,
    'uhd-4k': ui.presetUhd4k,
    'half-50': ui.presetHalf50,
  };

  const showQuality = settings.format !== 'image/png';
  const showBgFill =
    settings.format === 'image/jpeg' ||
    (settings.mode === 'exact' && settings.fitStrategy === 'contain');

  // SVG bar chart geometry
  const maxPixels = Math.max(1, batchSummary.totalOriginalPixels, batchSummary.totalTargetPixels);
  const maxBytes = Math.max(1, batchSummary.totalOriginalBytes, batchSummary.totalOutputBytes);
  const chartW = 540;
  const labelX = 12;
  const barX = 12;
  const barMaxW = 368;
  const valueX = barX + barMaxW + 12;

  const origPxBarW = Math.max(2, (batchSummary.totalOriginalPixels / maxPixels) * barMaxW);
  const dstPxBarW = Math.max(2, (batchSummary.totalTargetPixels / maxPixels) * barMaxW);
  const origByteBarW = Math.max(2, (batchSummary.totalOriginalBytes / maxBytes) * barMaxW);
  const dstByteBarW = Math.max(2, (batchSummary.totalOutputBytes / maxBytes) * barMaxW);

  const pxDeltaFraction =
    batchSummary.totalOriginalPixels > 0
      ? (batchSummary.totalTargetPixels - batchSummary.totalOriginalPixels) /
        batchSummary.totalOriginalPixels
      : 0;
  const byteDeltaFraction =
    batchSummary.totalOriginalBytes > 0
      ? (batchSummary.totalOutputBytes - batchSummary.totalOriginalBytes) /
        batchSummary.totalOriginalBytes
      : 0;

  return (
    <div className="split" dir={getLocale(lang).dir}>
      {/* Left column: Controls */}
      <div className="stack" style={{ minWidth: 0 }}>
        {/* Queue upload panel */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: 0 }}>
              <IconPhotoUp size={19} aria-hidden />
              {ui.queueHeading}
            </h2>
            <span className="meta">
              {formatNumber(lang, queue.length)} {ui.queueCountLabel}
            </span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files?.length) {
                void addFiles(e.dataTransfer.files);
              }
            }}
            style={{
              border: `2px dashed ${dragOver ? 'var(--blue)' : 'var(--border)'}`,
              background: dragOver ? 'var(--soft)' : 'var(--paper)',
              borderRadius: 12,
              padding: '16px 14px',
              textAlign: 'center',
              transition: 'border-color 120ms ease, background 120ms ease',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={[...ACCEPTED_MIMES, ...ACCEPTED_EXTENSIONS].join(',')}
              style={{ display: 'none' }}
              onChange={(e) => {
                if (e.target.files?.length) {
                  void addFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <p className="meta" style={{ margin: '0 0 10px' }}>
              {ui.dropPrompt}
            </p>
            <div className="actions" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={17} aria-hidden />
                {ui.addImagesButton}
              </button>
              <button type="button" className="btn" onClick={loadDemoSet}>
                <IconSparkles size={17} aria-hidden />
                {ui.restoreDemoButton}
              </button>
              {queue.length > 0 && (
                <button type="button" className="btn" onClick={handleClearQueue}>
                  <IconTrash size={17} aria-hidden />
                  {ui.clearQueueButton}
                </button>
              )}
            </div>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {ui.queueLimitHint}
          </p>
        </section>

        {/* Quick presets */}
        <section className="panel stack">
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <IconSparkles size={19} aria-hidden />
            {ui.presetsHeading}
          </h2>
          <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
            {RESIZE_PRESETS.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={active ? 'btn primary' : 'btn'}
                  aria-pressed={active}
                  onClick={() => applyPreset(preset.id)}
                >
                  {presetLabels[preset.id]}
                </button>
              );
            })}
          </div>
        </section>

        {/* Resize mode & dimensions */}
        <section className="panel stack">
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <IconMaximize size={19} aria-hidden />
            {ui.resizeHeading}
          </h2>

          <label>
            {ui.modeLabel}
            <select
              value={settings.mode}
              onChange={(e) => updateSetting('mode', e.target.value as ResizeMode)}
            >
              {RESIZE_MODES.map((m) => (
                <option key={m} value={m}>
                  {modeLabels[m]}
                </option>
              ))}
            </select>
          </label>

          {settings.mode === 'percent' && (
            <div className="stack">
              <Range
                label={ui.percentLabel}
                value={settings.percent}
                min={MIN_PERCENT}
                max={MAX_PERCENT}
                unit={ui.percentUnit}
                onChange={(val) => updateSetting('percent', val)}
              />
              <label>
                {ui.percentLabel}
                <input
                  type="number"
                  min={MIN_PERCENT}
                  max={MAX_PERCENT}
                  step={1}
                  value={settings.percent}
                  onChange={(e) => updateSetting('percent', Number(e.target.value))}
                />
              </label>
            </div>
          )}

          {settings.mode === 'width' && (
            <label>
              {ui.widthLabel}
              <input
                type="number"
                min={MIN_PIXEL}
                max={MAX_PIXEL}
                step={1}
                value={settings.width}
                onChange={(e) => updateSetting('width', Number(e.target.value))}
              />
            </label>
          )}

          {settings.mode === 'height' && (
            <label>
              {ui.heightLabel}
              <input
                type="number"
                min={MIN_PIXEL}
                max={MAX_PIXEL}
                step={1}
                value={settings.height}
                onChange={(e) => updateSetting('height', Number(e.target.value))}
              />
            </label>
          )}

          {settings.mode === 'long-edge' && (
            <label>
              {ui.longEdgeLabel}
              <input
                type="number"
                min={MIN_PIXEL}
                max={MAX_PIXEL}
                step={1}
                value={settings.longEdge}
                onChange={(e) => updateSetting('longEdge', Number(e.target.value))}
              />
            </label>
          )}

          {(settings.mode === 'fit-box' || settings.mode === 'exact') && (
            <div className="pair">
              <label>
                {ui.widthLabel}
                <input
                  type="number"
                  min={MIN_PIXEL}
                  max={MAX_PIXEL}
                  step={1}
                  value={settings.width}
                  onChange={(e) => updateSetting('width', Number(e.target.value))}
                />
              </label>
              <label>
                {ui.heightLabel}
                <input
                  type="number"
                  min={MIN_PIXEL}
                  max={MAX_PIXEL}
                  step={1}
                  value={settings.height}
                  onChange={(e) => updateSetting('height', Number(e.target.value))}
                />
              </label>
            </div>
          )}

          {settings.mode === 'exact' && (
            <label>
              {ui.fitStrategyLabel}
              <select
                value={settings.fitStrategy}
                onChange={(e) => updateSetting('fitStrategy', e.target.value as ExactFitStrategy)}
              >
                {FIT_STRATEGIES.map((s) => (
                  <option key={s} value={s}>
                    {strategyLabels[s]}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <input
              type="checkbox"
              checked={settings.preventUpscale}
              onChange={(e) => updateSetting('preventUpscale', e.target.checked)}
              style={{ width: 'auto' }}
            />
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconLock size={16} aria-hidden />
              {ui.upscaleGuardLabel}
            </span>
          </label>
          <p className="meta" style={{ margin: 0 }}>
            {ui.upscaleGuardHint}
          </p>
        </section>

        {/* Output & naming */}
        <section className="panel stack">
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <IconAdjustments size={19} aria-hidden />
            {ui.outputHeading}
          </h2>

          <label>
            {ui.formatLabel}
            <select
              value={settings.format}
              onChange={(e) => updateSetting('format', e.target.value as OutputFormat)}
            >
              {OUTPUT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {formatLabels[fmt]}
                </option>
              ))}
            </select>
          </label>

          {showQuality && (
            <Range
              label={ui.qualityLabel}
              value={settings.qualityPct}
              min={MIN_QUALITY_PCT}
              max={MAX_QUALITY_PCT}
              unit={ui.percentUnit}
              onChange={(val) => updateSetting('qualityPct', val)}
            />
          )}

          {showBgFill && (
            <div className="stack">
              <div className="pair">
                <label>
                  {ui.bgFillLabel}
                  <input
                    type="text"
                    value={bgHexInput}
                    placeholder={ui.bgHexPlaceholder}
                    dir="ltr"
                    maxLength={7}
                    onChange={(e) => setBgHexInput(e.target.value)}
                  />
                </label>
                <label>
                  {ui.bgFillLabel}
                  <input
                    type="color"
                    value={normalizedBgHex}
                    onChange={(e) => setBgHexInput(e.target.value.toUpperCase())}
                    style={{ height: 42, padding: 4 }}
                  />
                </label>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {ui.bgFillHint}
              </p>
            </div>
          )}

          <label>
            {ui.templateLabel}
            <input
              type="text"
              dir="ltr"
              maxLength={MAX_TEMPLATE_LENGTH}
              value={settings.filenameTemplate}
              placeholder={ui.templatePlaceholder}
              onChange={(e) => updateSetting('filenameTemplate', e.target.value)}
            />
          </label>
          <div className="actions" style={{ flexWrap: 'wrap', gap: 6 }}>
            {[
              { id: 'dims', val: DEFAULT_TEMPLATE, label: ui.templateChipDims },
              { id: 'resized', val: '{name}_resized', label: ui.templateChipResized },
              { id: 'web', val: '_web', label: ui.templateChipWeb },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={settings.filenameTemplate === chip.val ? 'btn primary' : 'btn'}
                onClick={() => updateSetting('filenameTemplate', chip.val)}
                dir="ltr"
              >
                {chip.label}
              </button>
            ))}
          </div>
          <p className="meta" style={{ margin: 0 }}>
            {ui.templateHint}
          </p>

          {validationIssues.length > 0 && (
            <div role="alert" className="panel" style={{ borderColor: 'var(--risk)', color: 'var(--risk)', padding: '10px 12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconAlertTriangle size={17} aria-hidden />
                <span>
                  {validationIssues.includes('percent')
                    ? ui.errorInvalidPercent
                    : validationIssues.includes('bgHex') || !bgHexValid
                      ? ui.errorInvalidHex
                      : ui.errorInvalidDimension}
                </span>
              </div>
            </div>
          )}

          {alertMessage && (
            <div role="alert" className="panel" style={{ borderColor: 'var(--risk)', color: 'var(--risk)', padding: '10px 12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <IconAlertTriangle size={17} aria-hidden />
                  {alertMessage}
                </span>
                <button
                  type="button"
                  className="btn"
                  aria-label={ui.dismissAlertAria}
                  onClick={() => setAlertMessage('')}
                  style={{ padding: '4px 8px' }}
                >
                  <IconX size={15} aria-hidden />
                </button>
              </div>
            </div>
          )}

          <div className="actions" style={{ flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn primary"
              disabled={computedRows.length === 0 || progress.active}
              onClick={() => void handleDownloadZip()}
            >
              <IconDownload size={18} aria-hidden />
              {ui.downloadZipButton}
            </button>
            <button type="button" className="btn" onClick={handleReset}>
              <IconRefresh size={17} aria-hidden />
              {ui.resetButton}
            </button>
          </div>

          {progress.phase !== 'idle' && (
            <p className="meta" role="status" aria-live="polite" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {progress.phase === 'done' && <IconCheck size={16} aria-hidden />}
              {progress.phase === 'resizing' && (
                <>
                  {ui.progressExporting} {formatNumber(lang, progress.done)} {ui.progressOf}{' '}
                  {formatNumber(lang, progress.total)}
                </>
              )}
              {progress.phase === 'zipping' && ui.progressZipping}
              {progress.phase === 'done' && ui.progressDone}
            </p>
          )}
        </section>
      </div>

      {/* Right column: Preview, Stats, Savings Chart, Queue Table */}
      <div className="stack" style={{ minWidth: 0 }}>
        {/* Live summary stats */}
        <div className="pair">
          <div className="stat">
            <span>{ui.statSelectedTransform}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
              {selectedRow
                ? `${selectedRow.item.sourceWidth}×${selectedRow.item.sourceHeight} → ${selectedRow.dims.targetWidth}×${selectedRow.dims.targetHeight}`
                : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statPixelChange}</span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
              {queue.length > 0 ? formatPercent(lang, pxDeltaFraction) : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>
              {ui.statBatchSize} ({allMeasured ? ui.statActualTag : ui.statEstimatedTag})
            </span>
            <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
              {queue.length > 0 ? formatBytes(lang, batchSummary.totalOutputBytes) : '—'}
            </strong>
          </div>
          <div className="stat">
            <span>{ui.statGuardCount}</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem' }}>
              {formatNumber(lang, batchSummary.resizedCount)} {ui.statResizedWord} ·{' '}
              {formatNumber(lang, batchSummary.skippedCount)} {ui.statSkippedWord}
            </strong>
          </div>
        </div>

        {/* Live preview canvas */}
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: 0 }}>
              <IconEye size={19} aria-hidden />
              {ui.previewHeading}
            </h2>
            {selectedRow && (
              <button
                type="button"
                className="btn"
                onClick={() => void handleDownloadOne(selectedRow.item.id)}
              >
                <IconDownload size={16} aria-hidden />
                {ui.downloadCurrentButton}
              </button>
            )}
          </div>

          {selectedRow ? (
            <>
              <div
                style={{
                  background: 'var(--paper)',
                  border: '1px solid var(--rule)',
                  borderRadius: 10,
                  padding: 12,
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  overflow: 'hidden',
                }}
              >
                <canvas
                  ref={previewCanvasRef}
                  aria-label={ui.previewCanvasAria}
                  style={{
                    maxWidth: '100%',
                    maxHeight: 340,
                    width: 'auto',
                    height: 'auto',
                    borderRadius: 6,
                    display: 'block',
                  }}
                />
              </div>

              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <span className="meta">
                  {ui.previewOutputLabel}:{' '}
                  <code className="output" dir="ltr">
                    {selectedRow.outputName}
                  </code>
                </span>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {ui.previewPassesLabel}: {formatNumber(lang, previewPasses)}
                </span>
              </div>
            </>
          ) : (
            <p className="meta" style={{ margin: 0 }}>
              {ui.previewEmpty}
            </p>
          )}
        </section>

        {/* Total batch savings SVG chart */}
        {queue.length > 0 && (
          <section className="panel stack">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: 0 }}>
              <IconPhoto size={19} aria-hidden />
              {ui.savingsChartHeading}
            </h2>
            <svg
              role="img"
              aria-label={ui.savingsChartAria}
              viewBox={`0 0 ${chartW} 188`}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            >
              {/* Section 1: Total pixels (MP) */}
              <text
                x={labelX}
                y={20}
                fill="var(--ink)"
                fontSize={13}
                fontWeight={600}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ui.chartPixelsLabel}
              </text>
              <text
                x={chartW - 12}
                y={20}
                textAnchor="end"
                fill={pxDeltaFraction <= 0 ? 'var(--green)' : 'var(--risk)'}
                fontSize={12}
                fontWeight={600}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {pxDeltaFraction <= 0 ? ui.chartSavedLabel : ui.chartIncreasedLabel}:{' '}
                {formatPercent(lang, Math.abs(pxDeltaFraction))}
              </text>

              <rect x={barX} y={30} width={barMaxW} height={18} rx={4} fill="var(--soft)" />
              <rect x={barX} y={30} width={origPxBarW} height={18} rx={4} fill="var(--slate)" />
              <text
                x={valueX}
                y={44}
                fill="var(--ink)"
                fontSize={12}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ui.chartOriginalLabel}: {formatMegapixels(lang, batchSummary.totalOriginalPixels, ui.mpUnit)}
              </text>

              <rect x={barX} y={56} width={barMaxW} height={18} rx={4} fill="var(--soft)" />
              <rect x={barX} y={56} width={dstPxBarW} height={18} rx={4} fill="var(--blue)" />
              <text
                x={valueX}
                y={70}
                fill="var(--ink)"
                fontSize={12}
                fontWeight={600}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ui.chartTargetLabel}: {formatMegapixels(lang, batchSummary.totalTargetPixels, ui.mpUnit)}
              </text>

              {/* Divider */}
              <line x1={12} y1={94} x2={chartW - 12} y2={94} stroke="var(--rule)" strokeWidth={1} />

              {/* Section 2: Total byte size */}
              <text
                x={labelX}
                y={116}
                fill="var(--ink)"
                fontSize={13}
                fontWeight={600}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ui.chartSizeLabel} ({allMeasured ? ui.statActualTag : ui.statEstimatedTag})
              </text>
              <text
                x={chartW - 12}
                y={116}
                textAnchor="end"
                fill={byteDeltaFraction <= 0 ? 'var(--green)' : 'var(--risk)'}
                fontSize={12}
                fontWeight={600}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {byteDeltaFraction <= 0 ? ui.chartSavedLabel : ui.chartIncreasedLabel}:{' '}
                {formatPercent(lang, Math.abs(byteDeltaFraction))}
              </text>

              <rect x={barX} y={126} width={barMaxW} height={18} rx={4} fill="var(--soft)" />
              <rect x={barX} y={126} width={origByteBarW} height={18} rx={4} fill="var(--slate)" />
              <text
                x={valueX}
                y={140}
                fill="var(--ink)"
                fontSize={12}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ui.chartOriginalLabel}: {formatBytes(lang, batchSummary.totalOriginalBytes)}
              </text>

              <rect x={barX} y={152} width={barMaxW} height={18} rx={4} fill="var(--soft)" />
              <rect x={barX} y={152} width={dstByteBarW} height={18} rx={4} fill="var(--green)" />
              <text
                x={valueX}
                y={166}
                fill="var(--ink)"
                fontSize={12}
                fontWeight={600}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ui.chartTargetLabel}: {formatBytes(lang, batchSummary.totalOutputBytes)}
              </text>
            </svg>
          </section>
        )}

        {/* Interactive queue table */}
        <section className="panel stack">
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <IconPhoto size={19} aria-hidden />
            {ui.tableHeading}
          </h2>

          {computedRows.length > 0 ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colImage}</th>
                    <th>{ui.colDimensions}</th>
                    <th>{ui.colAreaChange}</th>
                    <th>{ui.colSize}</th>
                    <th>{ui.colStatus}</th>
                    <th>{ui.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {computedRows.map((row) => {
                    const isSelected = selectedRow?.item.id === row.item.id;
                    const areaFraction = row.dims.areaChangePct / 100;
                    return (
                      <tr
                        key={row.item.id}
                        style={{
                          background: isSelected ? 'var(--soft)' : undefined,
                          cursor: 'pointer',
                        }}
                        onClick={() => setSelectedId(row.item.id)}
                      >
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 140 }}>
                            {row.item.thumbUrl && (
                              <img
                                src={row.item.thumbUrl}
                                alt={row.item.name}
                                width={40}
                                height={40}
                                style={{
                                  width: 40,
                                  height: 40,
                                  objectFit: 'cover',
                                  borderRadius: 6,
                                  flexShrink: 0,
                                  border: '1px solid var(--rule)',
                                }}
                              />
                            )}
                            <div style={{ minWidth: 0 }}>
                              <button
                                type="button"
                                className="btn"
                                aria-label={`${ui.selectItemAria}: ${row.item.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedId(row.item.id);
                                }}
                                style={{
                                  padding: 0,
                                  border: 'none',
                                  background: 'transparent',
                                  fontWeight: isSelected ? 700 : 500,
                                  color: 'var(--ink)',
                                  textAlign: isRtl ? 'right' : 'left',
                                  overflowWrap: 'anywhere',
                                }}
                              >
                                <span dir="ltr">{row.item.name}</span>
                              </button>
                              {row.item.isDemo && (
                                <div className="meta" style={{ fontSize: '0.78rem' }}>
                                  {ui.demoBadge}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td dir="ltr" style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                          {row.item.sourceWidth}×{row.item.sourceHeight} →{' '}
                          <strong>
                            {row.dims.targetWidth}×{row.dims.targetHeight}
                          </strong>
                        </td>
                        <td
                          dir="ltr"
                          style={{
                            whiteSpace: 'nowrap',
                            fontVariantNumeric: 'tabular-nums',
                            color: row.dims.areaChangePct < 0 ? 'var(--green)' : undefined,
                          }}
                        >
                          {row.dims.areaChangePct > 0 ? '+' : ''}
                          {formatPercent(lang, areaFraction)}
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                          <span dir="ltr">{formatBytes(lang, row.outputBytes)}</span>
                          <div className="meta" style={{ fontSize: '0.76rem' }}>
                            {row.hasMeasured ? ui.statusExact : ui.statusEstimated}
                          </div>
                        </td>
                        <td>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '3px 8px',
                              borderRadius: 999,
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              background: row.dims.skippedUpscale ? 'var(--paper)' : 'var(--soft)',
                              color: row.dims.skippedUpscale ? 'var(--slate)' : 'var(--blue)',
                              border: `1px solid ${row.dims.skippedUpscale ? 'var(--border)' : 'var(--blue)'}`,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {row.dims.skippedUpscale ? ui.statusSkipped : ui.statusResized}
                          </span>
                        </td>
                        <td>
                          <div className="actions" style={{ flexWrap: 'nowrap', gap: 6 }}>
                            <button
                              type="button"
                              className="btn"
                              aria-label={`${ui.downloadItemAria}: ${row.outputName}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDownloadOne(row.item.id);
                              }}
                              style={{ padding: '6px 8px' }}
                            >
                              <IconDownload size={15} aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="btn"
                              aria-label={`${ui.removeItemAria}: ${row.item.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveItem(row.item.id);
                              }}
                              style={{ padding: '6px 8px' }}
                            >
                              <IconTrash size={15} aria-hidden />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="meta" style={{ margin: 0 }}>
              {ui.previewEmpty}
            </p>
          )}
        </section>

        {/* Local privacy note */}
        <p className="meta" style={{ margin: 0, display: 'inline-flex', alignItems: 'flex-start', gap: 6 }}>
          <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{ui.privacyNote}</span>
        </p>
      </div>
    </div>
  );
}
