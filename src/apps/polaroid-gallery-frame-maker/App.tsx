import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  IconCalendar,
  IconDownload,
  IconPhotoUp,
  IconRestore,
  IconShieldCheck,
  IconSparkles,
} from '@tabler/icons-react';
import { Range } from '../../components/Controls';
import type { AppProps } from '../../lib/model';
import {
  ACCEPTED_EXTENSIONS,
  ACCEPTED_IMAGE_MIMES,
  BACKDROP_PRESETS,
  buildExportFilename,
  CAPTION_ALIGNS,
  CAPTION_FONTS,
  computeCaptionMetrics,
  computeCardLayout,
  computeDateStampMetrics,
  computeOutputCanvas,
  computePhotoDrawPlan,
  DEFAULT_BACKDROP_HEX,
  DEFAULT_BACKDROP_PAD_PCT,
  DEFAULT_BORDER_SCALE,
  DEFAULT_LONG_EDGE,
  DEFAULT_PAPER_HEX,
  DEFAULT_QUALITY_PCT,
  DEFAULT_TILT_DEG,
  DEFAULT_ZOOM,
  EXPORT_FORMATS,
  FIT_MODES,
  formatByteSize,
  formatFilmDateStamp,
  FRAME_STYLES,
  getCardEdgeStrokeColor,
  getContrastInkColor,
  getDoubleMatInnerColor,
  getRelativeLuminance,
  getSubtleLineColor,
  isLosslessExport,
  isValidHexColor,
  LONG_EDGE_PRESETS,
  MAX_BACKDROP_PAD_PCT,
  MAX_BORDER_SCALE,
  MAX_CAPTION_LENGTH,
  MAX_DATE_STAMP_LENGTH,
  MAX_PAN,
  MAX_QUALITY_PCT,
  MAX_TILT_DEG,
  MAX_ZOOM,
  MIN_BACKDROP_PAD_PCT,
  MIN_BORDER_SCALE,
  MIN_PAN,
  MIN_QUALITY_PCT,
  MIN_TILT_DEG,
  MIN_ZOOM,
  normalizeHexColor,
  PAPER_PRESETS,
  SAMPLE_HEIGHT,
  SAMPLE_IMAGE_NAME,
  SAMPLE_WIDTH,
  validateImageFileMeta,
  type CaptionAlign,
  type CaptionFont,
  type ExportFormat,
  type FitMode,
  type FrameStyle,
  type LongEdgePreset,
} from './frame';

type SourcePhoto = {
  name: string;
  width: number;
  height: number;
  image: HTMLCanvasElement | HTMLImageElement;
  isSample: boolean;
  objectUrl: string;
};

const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.18) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.18) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.18) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.18) 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
} as const;

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (radius <= 0.25) {
    ctx.rect(x, y, w, h);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Generates a deterministic fine-grain noise tile once so canvas rendering stays crisp and fast.
 */
function createGrainTile(size: number, alpha: number): HTMLCanvasElement | null {
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const ctx = tile.getContext('2d');
  if (!ctx) return null;
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;
  let seed = 0x51a7c3f1;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = seed >>> 24;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = alpha;
  }
  ctx.putImageData(imgData, 0, 0);
  return tile;
}

/**
 * Procedurally draws a warm minimalist coastal sunset & alpine headland sample photo.
 */
function createSamplePhotoCanvas(): HTMLCanvasElement {
  const w = SAMPLE_WIDTH;
  const h = SAMPLE_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const horizonY = h * 0.62;

  // Sky gradient — warm dusk apricot fading into dusty indigo zenith
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0.0, '#2B3A55');
  sky.addColorStop(0.28, '#53627C');
  sky.addColorStop(0.55, '#B67B6C');
  sky.addColorStop(0.78, '#E6A372');
  sky.addColorStop(1.0, '#F8D49B');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 2);

  // Soft sun halo
  const sunX = w * 0.56;
  const sunY = horizonY - h * 0.09;
  const halo = ctx.createRadialGradient(sunX, sunY, h * 0.02, sunX, sunY, h * 0.42);
  halo.addColorStop(0, 'rgba(255, 244, 210, 0.92)');
  halo.addColorStop(0.16, 'rgba(255, 215, 148, 0.58)');
  halo.addColorStop(0.45, 'rgba(244, 156, 104, 0.18)');
  halo.addColorStop(1, 'rgba(244, 156, 104, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, horizonY + 120);

  // Crisp low sun disk
  const disk = ctx.createLinearGradient(sunX, sunY - 68, sunX, sunY + 68);
  disk.addColorStop(0, '#FFF8DF');
  disk.addColorStop(1, '#FFD384');
  ctx.fillStyle = disk;
  ctx.beginPath();
  ctx.arc(sunX, sunY, h * 0.068, 0, Math.PI * 2);
  ctx.fill();

  // Delicate layered dusk clouds
  ctx.fillStyle = 'rgba(255, 224, 190, 0.22)';
  const drawCloud = (cx: number, cy: number, rx: number, ry: number): void => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(w * 0.22, h * 0.25, w * 0.16, h * 0.022);
  drawCloud(w * 0.29, h * 0.265, w * 0.11, h * 0.015);
  drawCloud(w * 0.78, h * 0.21, w * 0.18, h * 0.019);
  drawCloud(w * 0.67, h * 0.34, w * 0.14, h * 0.014);
  ctx.fillStyle = 'rgba(255, 200, 158, 0.18)';
  drawCloud(w * 0.38, h * 0.42, w * 0.2, h * 0.014);
  drawCloud(w * 0.84, h * 0.44, w * 0.12, h * 0.012);

  // Distant hazy ridge behind the sea
  ctx.fillStyle = '#7E6C73';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(w * 0.12, horizonY - h * 0.085);
  ctx.lineTo(w * 0.25, horizonY - h * 0.045);
  ctx.lineTo(w * 0.39, horizonY - h * 0.11);
  ctx.lineTo(w * 0.51, horizonY - h * 0.032);
  ctx.lineTo(w * 0.66, horizonY - h * 0.018);
  ctx.lineTo(w * 0.79, horizonY - h * 0.068);
  ctx.lineTo(w * 0.92, horizonY - h * 0.04);
  ctx.lineTo(w, horizonY - h * 0.07);
  ctx.lineTo(w, horizonY + 2);
  ctx.closePath();
  ctx.fill();

  // Ocean gradient
  const sea = ctx.createLinearGradient(0, horizonY, 0, h);
  sea.addColorStop(0.0, '#D49272');
  sea.addColorStop(0.18, '#8F6A6E');
  sea.addColorStop(0.45, '#4A5568');
  sea.addColorStop(0.78, '#2C3748');
  sea.addColorStop(1.0, '#1B2230');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Sun reflection shimmer streaks on the water
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const y = horizonY + 4 + Math.pow(t, 1.35) * (h - horizonY) * 0.85;
    const spread = 24 + t * w * 0.17;
    const offset = Math.sin(i * 2.7) * (6 + t * 24);
    const barH = 1.5 + t * 4.5;
    const barW = spread * (0.45 + 0.55 * Math.abs(Math.cos(i * 1.9)));
    const alpha = 0.68 * (1 - t * 0.72);
    ctx.fillStyle = `rgba(255, 224, 162, ${alpha.toFixed(3)})`;
    ctx.fillRect(sunX + offset - barW / 2, y, barW, barH);
  }

  // Midground headland silhouette on the left
  ctx.fillStyle = '#3E3C4C';
  ctx.beginPath();
  ctx.moveTo(0, horizonY - h * 0.02);
  ctx.quadraticCurveTo(w * 0.08, horizonY - h * 0.12, w * 0.21, horizonY - h * 0.06);
  ctx.quadraticCurveTo(w * 0.31, horizonY - h * 0.015, w * 0.39, horizonY + h * 0.015);
  ctx.lineTo(0, horizonY + h * 0.025);
  ctx.closePath();
  ctx.fill();

  // Foreground dark coastal bluff on the right + subtle headland on left bottom
  ctx.fillStyle = '#1E212B';
  ctx.beginPath();
  ctx.moveTo(w, h * 0.69);
  ctx.quadraticCurveTo(w * 0.90, h * 0.68, w * 0.81, h * 0.76);
  ctx.quadraticCurveTo(w * 0.73, h * 0.83, w * 0.60, h * 0.90);
  ctx.lineTo(w * 0.44, h);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Subtle silhouetted pines along the bluff ridge
  const pines: readonly { px: number; py: number; ph: number }[] = [
    { px: 0.84, py: 0.74, ph: 0.065 },
    { px: 0.87, py: 0.72, ph: 0.082 },
    { px: 0.91, py: 0.70, ph: 0.072 },
    { px: 0.95, py: 0.69, ph: 0.090 },
  ];
  ctx.fillStyle = '#181A22';
  for (const pine of pines) {
    const x = pine.px * w;
    const base = pine.py * h;
    const ph = pine.ph * h;
    ctx.beginPath();
    ctx.moveTo(x, base - ph);
    ctx.lineTo(x - ph * 0.26, base + 8);
    ctx.lineTo(x + ph * 0.26, base + 8);
    ctx.closePath();
    ctx.fill();
  }

  // Gentle shoreline foam curve at bottom-left
  ctx.fillStyle = '#161A24';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.84);
  ctx.quadraticCurveTo(w * 0.14, h * 0.88, w * 0.28, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Subtle atmospheric lens mist near horizon
  const mist = ctx.createLinearGradient(0, horizonY - 24, 0, horizonY + 34);
  mist.addColorStop(0, 'rgba(255, 226, 184, 0)');
  mist.addColorStop(0.5, 'rgba(255, 226, 184, 0.22)');
  mist.addColorStop(1, 'rgba(255, 226, 184, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizonY - 24, w, 58);

  return canvas;
}

function loadImageElement(file: File): Promise<{ img: HTMLImageElement; objectUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ img, objectUrl });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Decode failed'));
    };
    img.src = objectUrl;
  });
}

type RenderSceneParams = {
  canvas: HTMLCanvasElement;
  source: SourcePhoto;
  style: FrameStyle;
  longEdgePx: LongEdgePreset;
  borderScale: number;
  doubleMat: boolean;
  fitMode: FitMode;
  zoom: number;
  panX: number;
  panY: number;
  paperHex: string;
  filmGrain: boolean;
  vignette: boolean;
  backdropEnabled: boolean;
  backdropTransparent: boolean;
  backdropHex: string;
  backdropShadow: boolean;
  backdropPadPct: number;
  tiltDeg: number;
  caption: string;
  captionFont: CaptionFont;
  captionAlign: CaptionAlign;
  dateStampEnabled: boolean;
  dateStampText: string;
  grainTile: HTMLCanvasElement | null;
  paperTile: HTMLCanvasElement | null;
  flattenTransparentToColor: boolean;
};

function renderFramedCanvas(params: RenderSceneParams): void {
  const {
    canvas,
    source,
    style,
    longEdgePx,
    borderScale,
    doubleMat,
    fitMode,
    zoom,
    panX,
    panY,
    paperHex,
    filmGrain,
    vignette,
    backdropEnabled,
    backdropTransparent,
    backdropHex,
    backdropShadow,
    backdropPadPct,
    tiltDeg,
    caption,
    captionFont,
    captionAlign,
    dateStampEnabled,
    dateStampText,
    grainTile,
    paperTile,
    flattenTransparentToColor,
  } = params;

  const trimmedCaption = caption.trim();
  const card = computeCardLayout({
    style,
    sourceWidth: source.width,
    sourceHeight: source.height,
    longEdgePx,
    borderScale,
    doubleMat,
    hasCaption: trimmedCaption.length > 0,
  });

  const composition = computeOutputCanvas(card, {
    enabled: backdropEnabled,
    transparent: backdropTransparent && !flattenTransparentToColor,
    dropShadow: backdropShadow,
    tiltDeg,
    padPct: backdropPadPct,
  });

  canvas.width = composition.width;
  canvas.height = composition.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, composition.width, composition.height);

  // Studio backdrop (if enabled and not transparent)
  if (composition.hasBackdrop && !composition.isTransparent) {
    ctx.fillStyle = backdropHex;
    ctx.fillRect(0, 0, composition.width, composition.height);

    // Subtle soft studio radial spotlight on backdrop for realistic depth
    const backdropLum = getRelativeLuminance(backdropHex);
    const glow = ctx.createRadialGradient(
      composition.width * 0.5,
      composition.height * 0.42,
      composition.width * 0.08,
      composition.width * 0.5,
      composition.height * 0.5,
      Math.max(composition.width, composition.height) * 0.72,
    );
    if (backdropLum < 0.35) {
      glow.addColorStop(0, 'rgba(255,255,255,0.06)');
      glow.addColorStop(1, 'rgba(0,0,0,0.22)');
    } else {
      glow.addColorStop(0, 'rgba(255,255,255,0.28)');
      glow.addColorStop(1, 'rgba(0,0,0,0.06)');
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, composition.width, composition.height);
  }

  // Transform into centered card coordinate system
  ctx.save();
  ctx.translate(composition.cardCenterX, composition.cardCenterY);
  if (composition.rotationRad !== 0) {
    ctx.rotate(composition.rotationRad);
  }
  ctx.translate(-card.width / 2, -card.height / 2);

  // Soft studio drop shadow (two-stage ambient + contact shadow)
  if (composition.hasBackdrop && backdropShadow && composition.shadowBlur > 0) {
    ctx.save();
    drawRoundedRectPath(ctx, 0, 0, card.width, card.height, card.cornerRadius);
    ctx.shadowColor = `rgba(15, 20, 28, ${composition.shadowAlpha})`;
    ctx.shadowBlur = composition.shadowBlur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = composition.shadowOffsetY;
    ctx.fillStyle = paperHex;
    ctx.fill();

    // Tighter contact shadow underneath
    ctx.shadowColor = 'rgba(15, 20, 28, 0.14)';
    ctx.shadowBlur = Math.max(4, Math.round(composition.shadowBlur * 0.24));
    ctx.shadowOffsetY = Math.max(2, Math.round(composition.shadowOffsetY * 0.26));
    ctx.fill();
    ctx.restore();
  }

  // Card paper stock fill + clip
  ctx.save();
  drawRoundedRectPath(ctx, 0, 0, card.width, card.height, card.cornerRadius);
  ctx.fillStyle = paperHex;
  ctx.fill();
  ctx.clip();

  // Extremely subtle tactile paper tooth texture on the card stock
  if (paperTile) {
    const pattern = ctx.createPattern(paperTile, 'repeat');
    if (pattern) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, card.width, card.height);
      ctx.restore();
    }
  }

  // Subtle card edge sheen/border
  drawRoundedRectPath(ctx, 0.5, 0.5, card.width - 1, card.height - 1, card.cornerRadius);
  ctx.strokeStyle = getCardEdgeStrokeColor(paperHex);
  ctx.lineWidth = Math.max(1, card.bevelWidth);
  ctx.stroke();

  // Optional archival double mat background layer around photo window
  const win = card.window;
  if (card.style === 'gallery-mat' && card.isDoubleMat && card.innerMatInset > 0) {
    const inset = card.innerMatInset;
    ctx.fillStyle = getDoubleMatInnerColor(paperHex);
    ctx.fillRect(win.x - inset, win.y - inset, win.w + inset * 2, win.h + inset * 2);

    ctx.strokeStyle = getSubtleLineColor(paperHex);
    ctx.lineWidth = Math.max(1, card.bevelWidth);
    ctx.strokeRect(
      win.x - inset + 0.5,
      win.y - inset + 0.5,
      win.w + inset * 2 - 1,
      win.h + inset * 2 - 1,
    );
  }

  // Recessed photo aperture background (visible if contain mode has letterboxing)
  const apertureBg =
    getRelativeLuminance(paperHex) < 0.35 ? '#101012' : style === 'gallery-mat' ? '#F3F0EA' : '#EAE6DF';
  ctx.fillStyle = apertureBg;
  ctx.fillRect(win.x, win.y, win.w, win.h);

  // Clip photo rendering strictly to the window aperture
  ctx.save();
  ctx.beginPath();
  ctx.rect(win.x, win.y, win.w, win.h);
  ctx.clip();

  const plan = computePhotoDrawPlan(
    source.width,
    source.height,
    win,
    fitMode,
    zoom,
    panX,
    panY,
  );
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    source.image,
    plan.sx,
    plan.sy,
    plan.sw,
    plan.sh,
    plan.dx,
    plan.dy,
    plan.dw,
    plan.dh,
  );

  // Optional vintage corner vignette
  if (vignette) {
    const cx = win.x + win.w / 2;
    const cy = win.y + win.h / 2;
    const innerR = Math.min(win.w, win.h) * 0.36;
    const outerR = Math.hypot(win.w, win.h) * 0.56;
    const vig = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.68, 'rgba(18, 12, 8, 0.14)');
    vig.addColorStop(1, 'rgba(12, 8, 5, 0.44)');
    ctx.fillStyle = vig;
    ctx.fillRect(win.x, win.y, win.w, win.h);
  }

  // Optional analog film grain texture
  if (filmGrain && grainTile) {
    const pattern = ctx.createPattern(grainTile, 'repeat');
    if (pattern) {
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = pattern;
      ctx.fillRect(win.x, win.y, win.w, win.h);
      ctx.restore();
    }
  }

  // Optional vintage amber quartz film date stamp
  const stamp = dateStampText.trim();
  if (dateStampEnabled && stamp.length > 0) {
    const sm = computeDateStampMetrics(win);
    ctx.save();
    ctx.font = `700 ${sm.fontSize}px "Courier New", ui-monospace, monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(255, 86, 16, 0.72)';
    ctx.shadowBlur = sm.shadowBlur;
    ctx.fillStyle = '#FF7E21';
    ctx.fillText(stamp, sm.x, sm.y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFD29E';
    ctx.globalAlpha = 0.55;
    ctx.fillText(stamp, sm.x, sm.y);
    ctx.restore();
  }

  // Subtle recessed inner bevel shadow along photo aperture edges
  ctx.strokeStyle =
    style === 'gallery-mat' ? getSubtleLineColor(paperHex) : 'rgba(20, 20, 24, 0.16)';
  ctx.lineWidth = Math.max(1, card.bevelWidth * 1.4);
  ctx.strokeRect(win.x + 0.5, win.y + 0.5, win.w - 1, win.h - 1);

  ctx.restore(); // end aperture clip

  // Optional printed/handwritten caption on bottom chin
  if (trimmedCaption.length > 0) {
    const cm = computeCaptionMetrics(card, captionFont, captionAlign);
    ctx.save();
    ctx.font = cm.fontCss;
    ctx.fillStyle = getContrastInkColor(paperHex);
    ctx.textAlign = captionAlign;
    ctx.textBaseline = 'middle';
    ctx.fillText(trimmedCaption, cm.x, cm.y, cm.maxWidth);
    ctx.restore();
  }

  ctx.restore(); // end card clip
  ctx.restore(); // end card transform
}

export default function App({ ui, common }: AppProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const grainTileRef = useRef<HTMLCanvasElement | null>(null);
  const paperTileRef = useRef<HTMLCanvasElement | null>(null);

  const [source, setSource] = useState<SourcePhoto | null>(null);
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string>('');
  const [exportError, setExportError] = useState<string>('');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [estFileBytes, setEstFileBytes] = useState<number>(0);

  // Frame & crop state
  const [style, setStyle] = useState<FrameStyle>('polaroid');
  const [borderScale, setBorderScale] = useState<number>(DEFAULT_BORDER_SCALE);
  const [doubleMat, setDoubleMat] = useState<boolean>(true);
  const [fitMode, setFitMode] = useState<FitMode>('cover');
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);

  // Finish & atmosphere state
  const [paperHexInput, setPaperHexInput] = useState<string>(DEFAULT_PAPER_HEX);
  const [filmGrain, setFilmGrain] = useState<boolean>(false);
  const [vignette, setVignette] = useState<boolean>(false);

  // Studio backdrop & shadow state
  const [backdropEnabled, setBackdropEnabled] = useState<boolean>(true);
  const [backdropTransparent, setBackdropTransparent] = useState<boolean>(false);
  const [backdropShadow, setBackdropShadow] = useState<boolean>(true);
  const [backdropHexInput, setBackdropHexInput] = useState<string>(DEFAULT_BACKDROP_HEX);
  const [backdropPadPct, setBackdropPadPct] = useState<number>(DEFAULT_BACKDROP_PAD_PCT);
  const [tiltDeg, setTiltDeg] = useState<number>(DEFAULT_TILT_DEG);

  // Caption & date stamp state
  const [caption, setCaption] = useState<string>('');
  const [captionFont, setCaptionFont] = useState<CaptionFont>('serif');
  const [captionAlign, setCaptionAlign] = useState<CaptionAlign>('center');
  const [dateStampEnabled, setDateStampEnabled] = useState<boolean>(false);
  const [dateStampText, setDateStampText] = useState<string>(() => formatFilmDateStamp(new Date()));

  // Export state
  const [longEdgePx, setLongEdgePx] = useState<LongEdgePreset>(DEFAULT_LONG_EDGE);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('image/png');
  const [qualityPct, setQualityPct] = useState<number>(DEFAULT_QUALITY_PCT);

  const paperHexValid = isValidHexColor(paperHexInput);
  const paperHex = useMemo(
    () => normalizeHexColor(paperHexInput, DEFAULT_PAPER_HEX),
    [paperHexInput],
  );

  const backdropHexValid = isValidHexColor(backdropHexInput);
  const backdropHex = useMemo(
    () => normalizeHexColor(backdropHexInput, DEFAULT_BACKDROP_HEX),
    [backdropHexInput],
  );

  const loadSample = useCallback(() => {
    setFileError('');
    setExportError('');
    const sampleCanvas = createSamplePhotoCanvas();
    setSource((prev) => {
      if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
      return {
        name: SAMPLE_IMAGE_NAME,
        width: SAMPLE_WIDTH,
        height: SAMPLE_HEIGHT,
        image: sampleCanvas,
        isSample: true,
        objectUrl: '',
      };
    });
    setZoom(DEFAULT_ZOOM);
    setPanX(0);
    setPanY(0);
  }, []);

  // Initialize grain tiles & default procedural sunset sample photo on mount
  useEffect(() => {
    grainTileRef.current = createGrainTile(192, 180);
    paperTileRef.current = createGrainTile(128, 12);
    loadSample();
  }, [loadSample]);

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (source?.objectUrl) URL.revokeObjectURL(source.objectUrl);
    };
  }, [source?.objectUrl]);

  const handleFile = useCallback(
    async (file: File) => {
      setFileError('');
      setExportError('');
      const meta = validateImageFileMeta(file.name, file.type, file.size);
      if (!meta.ok) {
        if (meta.error === 'empty') setFileError(ui.errorFileEmpty);
        else if (meta.error === 'too_large') setFileError(ui.errorFileTooLarge);
        else setFileError(ui.errorFileType);
        return;
      }
      try {
        const loaded = await loadImageElement(file);
        setSource((prev) => {
          if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
          return {
            name: file.name,
            width: loaded.img.naturalWidth || 1200,
            height: loaded.img.naturalHeight || 800,
            image: loaded.img,
            isSample: false,
            objectUrl: loaded.objectUrl,
          };
        });
        setZoom(DEFAULT_ZOOM);
        setPanX(0);
        setPanY(0);
      } catch {
        setFileError(ui.errorImageDecode);
      }
    },
    [ui.errorFileEmpty, ui.errorFileTooLarge, ui.errorFileType, ui.errorImageDecode],
  );

  const handleResetAll = useCallback(() => {
    setStyle('polaroid');
    setBorderScale(DEFAULT_BORDER_SCALE);
    setDoubleMat(true);
    setFitMode('cover');
    setZoom(DEFAULT_ZOOM);
    setPanX(0);
    setPanY(0);
    setPaperHexInput(DEFAULT_PAPER_HEX);
    setFilmGrain(false);
    setVignette(false);
    setBackdropEnabled(true);
    setBackdropTransparent(false);
    setBackdropShadow(true);
    setBackdropHexInput(DEFAULT_BACKDROP_HEX);
    setBackdropPadPct(DEFAULT_BACKDROP_PAD_PCT);
    setTiltDeg(DEFAULT_TILT_DEG);
    setCaption('');
    setCaptionFont('serif');
    setCaptionAlign('center');
    setDateStampEnabled(false);
    setDateStampText(formatFilmDateStamp(new Date()));
    setLongEdgePx(DEFAULT_LONG_EDGE);
    setExportFormat('image/png');
    setQualityPct(DEFAULT_QUALITY_PCT);
    setExportError('');
  }, []);

  const srcWidth = source?.width ?? SAMPLE_WIDTH;
  const srcHeight = source?.height ?? SAMPLE_HEIGHT;

  const cardLayout = useMemo(
    () =>
      computeCardLayout({
        style,
        sourceWidth: srcWidth,
        sourceHeight: srcHeight,
        longEdgePx,
        borderScale,
        doubleMat,
        hasCaption: caption.trim().length > 0,
      }),
    [style, srcWidth, srcHeight, longEdgePx, borderScale, doubleMat, caption],
  );

  const composition = useMemo(
    () =>
      computeOutputCanvas(cardLayout, {
        enabled: backdropEnabled,
        transparent: backdropTransparent && exportFormat !== 'image/jpeg',
        dropShadow: backdropShadow,
        tiltDeg,
        padPct: backdropPadPct,
      }),
    [cardLayout, backdropEnabled, backdropTransparent, exportFormat, backdropShadow, tiltDeg, backdropPadPct],
  );

  const cropPlan = useMemo(
    () => computePhotoDrawPlan(srcWidth, srcHeight, cardLayout.window, fitMode, zoom, panX, panY),
    [srcWidth, srcHeight, cardLayout.window, fitMode, zoom, panX, panY],
  );

  const exportFilename = useMemo(
    () => buildExportFilename(source?.name ?? SAMPLE_IMAGE_NAME, style, exportFormat),
    [source?.name, style, exportFormat],
  );

  // Live preview render on canvas (capped smoothly for crisp Retina preview without stalling UI)
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !source) return;

    renderFramedCanvas({
      canvas,
      source,
      style,
      longEdgePx: 1000 as LongEdgePreset,
      borderScale,
      doubleMat,
      fitMode,
      zoom,
      panX,
      panY,
      paperHex,
      filmGrain,
      vignette,
      backdropEnabled,
      backdropTransparent,
      backdropHex,
      backdropShadow,
      backdropPadPct,
      tiltDeg,
      caption,
      captionFont,
      captionAlign,
      dateStampEnabled,
      dateStampText,
      grainTile: grainTileRef.current,
      paperTile: paperTileRef.current,
      flattenTransparentToColor: exportFormat === 'image/jpeg',
    });
  }, [
    source,
    style,
    borderScale,
    doubleMat,
    fitMode,
    zoom,
    panX,
    panY,
    paperHex,
    filmGrain,
    vignette,
    backdropEnabled,
    backdropTransparent,
    backdropHex,
    backdropShadow,
    backdropPadPct,
    tiltDeg,
    caption,
    captionFont,
    captionAlign,
    dateStampEnabled,
    dateStampText,
    exportFormat,
  ]);

  // Estimate exported file size debounced via lightweight preview blob measurement
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !source) {
      setEstFileBytes(0);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const quality = isLosslessExport(exportFormat) ? undefined : qualityPct / 100;
      canvas.toBlob(
        (blob) => {
          if (cancelled || !blob) return;
          const areaRatio =
            (composition.width * composition.height) /
            Math.max(1, canvas.width * canvas.height);
          // Scale estimate smoothly from preview canvas to selected full export resolution
          const scaledEstimate = Math.round(blob.size * Math.pow(areaRatio, 0.78));
          setEstFileBytes(scaledEstimate);
        },
        exportFormat,
        quality,
      );
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    source,
    style,
    borderScale,
    doubleMat,
    fitMode,
    zoom,
    panX,
    panY,
    paperHex,
    filmGrain,
    vignette,
    backdropEnabled,
    backdropTransparent,
    backdropHex,
    backdropShadow,
    backdropPadPct,
    tiltDeg,
    caption,
    captionFont,
    captionAlign,
    dateStampEnabled,
    dateStampText,
    exportFormat,
    qualityPct,
    composition.width,
    composition.height,
  ]);

  const handleDownload = useCallback(() => {
    if (!source) return;
    setIsExporting(true);
    setExportError('');

    const offscreen = document.createElement('canvas');
    try {
      renderFramedCanvas({
        canvas: offscreen,
        source,
        style,
        longEdgePx,
        borderScale,
        doubleMat,
        fitMode,
        zoom,
        panX,
        panY,
        paperHex,
        filmGrain,
        vignette,
        backdropEnabled,
        backdropTransparent,
        backdropHex,
        backdropShadow,
        backdropPadPct,
        tiltDeg,
        caption,
        captionFont,
        captionAlign,
        dateStampEnabled,
        dateStampText,
        grainTile: grainTileRef.current,
        paperTile: paperTileRef.current,
        flattenTransparentToColor: exportFormat === 'image/jpeg',
      });

      const quality = isLosslessExport(exportFormat) ? undefined : qualityPct / 100;
      offscreen.toBlob(
        (blob) => {
          offscreen.width = 0;
          offscreen.height = 0;
          setIsExporting(false);
          if (!blob) {
            setExportError(ui.errorExport);
            return;
          }
          setEstFileBytes(blob.size);
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = exportFilename;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 30000);
        },
        exportFormat,
        quality,
      );
    } catch {
      offscreen.width = 0;
      offscreen.height = 0;
      setIsExporting(false);
      setExportError(ui.errorExport);
    }
  }, [
    source,
    style,
    longEdgePx,
    borderScale,
    doubleMat,
    fitMode,
    zoom,
    panX,
    panY,
    paperHex,
    filmGrain,
    vignette,
    backdropEnabled,
    backdropTransparent,
    backdropHex,
    backdropShadow,
    backdropPadPct,
    tiltDeg,
    caption,
    captionFont,
    captionAlign,
    dateStampEnabled,
    dateStampText,
    exportFormat,
    qualityPct,
    exportFilename,
    ui.errorExport,
  ]);

  const styleLabels: Record<FrameStyle, { title: string; meta: string }> = {
    polaroid: { title: ui.stylePolaroid, meta: ui.stylePolaroidMeta },
    'square-instant': { title: ui.styleSquare, meta: ui.styleSquareMeta },
    'instax-mini': { title: ui.styleInstax, meta: ui.styleInstaxMeta },
    'gallery-mat': { title: ui.styleGallery, meta: ui.styleGalleryMeta },
  };

  const paperPresetLabels: Record<'white' | 'cream' | 'ivory' | 'obsidian', string> = {
    white: ui.paperWhite,
    cream: ui.paperCream,
    ivory: ui.paperIvory,
    obsidian: ui.paperObsidian,
  };

  const backdropPresetLabels: Record<'warm' | 'mist' | 'sand' | 'charcoal' | 'slate', string> = {
    warm: ui.backdropWarm,
    mist: ui.backdropMist,
    sand: ui.backdropSand,
    charcoal: ui.backdropCharcoal,
    slate: ui.backdropSlate,
  };

  const fontLabels: Record<CaptionFont, string> = {
    sans: ui.fontSans,
    serif: ui.fontSerif,
    mono: ui.fontMono,
    handwriting: ui.fontHandwriting,
  };

  const alignLabels: Record<CaptionAlign, string> = {
    left: ui.alignLeft,
    center: ui.alignCenter,
    right: ui.alignRight,
  };

  const formatLabels: Record<ExportFormat, string> = {
    'image/png': ui.formatPng,
    'image/jpeg': ui.formatJpeg,
    'image/webp': ui.formatWebp,
  };

  return (
    <div className="split">
      {/* Left column: Controls */}
      <div className="stack">
        {/* Source upload */}
        <div className="panel stack">
          <h2>{ui.sourceHeading}</h2>
          <div
            className={'drop' + (dragOver ? ' over' : '')}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files.length) void handleFile(e.dataTransfer.files[0]);
            }}
          >
            <IconPhotoUp size={30} color="var(--blue)" aria-hidden />
            <p>{source ? (source.isSample ? ui.sampleLoaded : source.name) : ui.dropPrompt}</p>
            {source && (
              <span className="meta" dir="ltr">
                {`${source.width} × ${source.height}${ui.pxUnit}`}
              </span>
            )}
            <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              <label>
                <span className="file-btn">
                  {ui.chooseFile}
                  <input
                    type="file"
                    accept={[...ACCEPTED_IMAGE_MIMES, ...ACCEPTED_EXTENSIONS].join(',')}
                    onChange={(e) => {
                      if (e.target.files?.length) void handleFile(e.target.files[0]);
                      e.target.value = '';
                    }}
                  />
                </span>
              </label>
              <button type="button" className="btn" onClick={loadSample}>
                <IconSparkles size={17} aria-hidden />
                {ui.loadSample}
              </button>
            </div>
            <span className="meta">{ui.formatsHint}</span>
          </div>
          {fileError && <p role="alert">{fileError}</p>}
        </div>

        {/* Frame Style & Crop */}
        <div className="panel stack">
          <h2>{ui.frameHeading}</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
              gap: 8,
            }}
          >
            {FRAME_STYLES.map((item) => {
              const active = style === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  className={active ? 'btn primary' : 'btn'}
                  onClick={() => setStyle(item)}
                  style={{
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 2,
                    padding: '10px 12px',
                    textAlign: 'start',
                    height: 'auto',
                  }}
                >
                  <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                    {styleLabels[item].title}
                  </span>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      opacity: active ? 0.9 : 0.72,
                      fontWeight: 400,
                    }}
                  >
                    {styleLabels[item].meta}
                  </span>
                </button>
              );
            })}
          </div>

          <Range
            label={ui.borderScaleLabel}
            min={MIN_BORDER_SCALE}
            max={MAX_BORDER_SCALE}
            step={0.05}
            value={borderScale}
            unit={ui.scaleUnit}
            onChange={setBorderScale}
          />

          {style === 'gallery-mat' && (
            <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}>
              <input
                type="checkbox"
                checked={doubleMat}
                onChange={(e) => setDoubleMat(e.target.checked)}
              />
              <span>{ui.doubleMatLabel}</span>
            </label>
          )}

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.fitModeLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {FIT_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={fitMode === mode}
                  className={fitMode === mode ? 'btn primary' : 'btn'}
                  onClick={() => setFitMode(mode)}
                >
                  {mode === 'cover' ? ui.fitCover : ui.fitContain}
                </button>
              ))}
            </div>
          </div>

          {fitMode === 'cover' && (
            <div className="stack" style={{ gap: 10 }}>
              <Range
                label={ui.zoomLabel}
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.05}
                value={zoom}
                unit={ui.scaleUnit}
                onChange={setZoom}
              />
              {cropPlan.canPanX && (
                <Range
                  label={ui.panXLabel}
                  min={MIN_PAN}
                  max={MAX_PAN}
                  step={1}
                  value={panX}
                  unit={ui.percentUnit}
                  onChange={setPanX}
                />
              )}
              {cropPlan.canPanY && (
                <Range
                  label={ui.panYLabel}
                  min={MIN_PAN}
                  max={MAX_PAN}
                  step={1}
                  value={panY}
                  unit={ui.percentUnit}
                  onChange={setPanY}
                />
              )}
            </div>
          )}
        </div>

        {/* Paper Finish & Atmosphere */}
        <div className="panel stack">
          <h2>{ui.finishHeading}</h2>
          <div className="stack" style={{ gap: 8 }}>
            <span className="meta">{ui.paperColorLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {PAPER_PRESETS.map((preset) => {
                const active = paperHex === preset.hex;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    className={active ? 'btn primary' : 'btn'}
                    onClick={() => setPaperHexInput(preset.hex)}
                    style={{ gap: 8 }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: '50%',
                        background: preset.hex,
                        border: '1px solid rgba(128,128,128,0.45)',
                        flexShrink: 0,
                      }}
                    />
                    {paperPresetLabels[preset.id]}
                  </button>
                );
              })}
            </div>
          </div>

          <label>
            {ui.customPaperHexLabel}
            <div className="row" style={{ gap: 8 }}>
              <input
                type="color"
                aria-label={ui.customPaperHexLabel}
                value={paperHex}
                onChange={(e) => setPaperHexInput(e.target.value.toUpperCase())}
                style={{ width: 48, height: 38, padding: 2, flexShrink: 0 }}
              />
              <input
                type="text"
                dir="ltr"
                value={paperHexInput}
                placeholder={ui.customPaperPlaceholder}
                onChange={(e) => setPaperHexInput(e.target.value)}
                style={{ flex: 1, minWidth: 0 }}
              />
            </div>
          </label>
          {!paperHexValid && <p role="alert">{ui.hexInvalidHint}</p>}

          <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}>
            <input
              type="checkbox"
              checked={filmGrain}
              onChange={(e) => setFilmGrain(e.target.checked)}
            />
            <span>{ui.grainToggle}</span>
          </label>

          <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}>
            <input
              type="checkbox"
              checked={vignette}
              onChange={(e) => setVignette(e.target.checked)}
            />
            <span>{ui.vignetteToggle}</span>
          </label>
        </div>

        {/* Studio Backdrop & Shadow */}
        <div className="panel stack">
          <h2>{ui.backdropHeading}</h2>
          <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}>
            <input
              type="checkbox"
              checked={backdropEnabled}
              onChange={(e) => setBackdropEnabled(e.target.checked)}
            />
            <span>{ui.backdropEnable}</span>
          </label>

          {backdropEnabled && (
            <>
              <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}>
                <input
                  type="checkbox"
                  checked={backdropTransparent}
                  onChange={(e) => setBackdropTransparent(e.target.checked)}
                />
                <span>{ui.backdropTransparent}</span>
              </label>

              <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}>
                <input
                  type="checkbox"
                  checked={backdropShadow}
                  onChange={(e) => setBackdropShadow(e.target.checked)}
                />
                <span>{ui.backdropShadow}</span>
              </label>

              {(!backdropTransparent || exportFormat === 'image/jpeg') && (
                <div className="stack" style={{ gap: 8 }}>
                  <span className="meta">{ui.backdropColorLabel}</span>
                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    {BACKDROP_PRESETS.map((preset) => {
                      const active = backdropHex === preset.hex;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={active}
                          className={active ? 'btn primary' : 'btn'}
                          onClick={() => setBackdropHexInput(preset.hex)}
                          style={{ gap: 8 }}
                        >
                          <span
                            aria-hidden="true"
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: '50%',
                              background: preset.hex,
                              border: '1px solid rgba(128,128,128,0.45)',
                              flexShrink: 0,
                            }}
                          />
                          {backdropPresetLabels[preset.id]}
                        </button>
                      );
                    })}
                  </div>
                  <label>
                    {ui.customBackdropHexLabel}
                    <div className="row" style={{ gap: 8 }}>
                      <input
                        type="color"
                        aria-label={ui.customBackdropHexLabel}
                        value={backdropHex}
                        onChange={(e) => setBackdropHexInput(e.target.value.toUpperCase())}
                        style={{ width: 48, height: 38, padding: 2, flexShrink: 0 }}
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={backdropHexInput}
                        onChange={(e) => setBackdropHexInput(e.target.value)}
                        style={{ flex: 1, minWidth: 0 }}
                      />
                    </div>
                  </label>
                  {!backdropHexValid && <p role="alert">{ui.hexInvalidHint}</p>}
                </div>
              )}

              <Range
                label={ui.backdropPadLabel}
                min={MIN_BACKDROP_PAD_PCT}
                max={MAX_BACKDROP_PAD_PCT}
                step={1}
                value={backdropPadPct}
                unit={ui.percentUnit}
                onChange={setBackdropPadPct}
              />

              <Range
                label={ui.tiltLabel}
                min={MIN_TILT_DEG}
                max={MAX_TILT_DEG}
                step={0.5}
                value={tiltDeg}
                unit={ui.degUnit}
                onChange={setTiltDeg}
              />
            </>
          )}
        </div>

        {/* Caption & Analog Date Stamp */}
        <div className="panel stack">
          <h2>{ui.captionHeading}</h2>
          <label>
            {ui.captionTextLabel}
            <input
              type="text"
              maxLength={MAX_CAPTION_LENGTH}
              value={caption}
              placeholder={ui.captionPlaceholder}
              onChange={(e) => setCaption(e.target.value)}
            />
          </label>

          <label>
            {ui.captionFontLabel}
            <select
              value={captionFont}
              onChange={(e) => setCaptionFont(e.target.value as CaptionFont)}
            >
              {CAPTION_FONTS.map((f) => (
                <option key={f} value={f}>
                  {fontLabels[f]}
                </option>
              ))}
            </select>
          </label>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.captionAlignLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {CAPTION_ALIGNS.map((align) => (
                <button
                  key={align}
                  type="button"
                  aria-pressed={captionAlign === align}
                  className={captionAlign === align ? 'btn primary' : 'btn'}
                  onClick={() => setCaptionAlign(align)}
                >
                  {alignLabels[align]}
                </button>
              ))}
            </div>
          </div>

          <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}>
            <input
              type="checkbox"
              checked={dateStampEnabled}
              onChange={(e) => setDateStampEnabled(e.target.checked)}
            />
            <span>{ui.dateStampEnable}</span>
          </label>

          {dateStampEnabled && (
            <div className="stack" style={{ gap: 8 }}>
              <label>
                {ui.dateStampTextLabel}
                <div className="row" style={{ gap: 8 }}>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={MAX_DATE_STAMP_LENGTH}
                    value={dateStampText}
                    placeholder={ui.dateStampPlaceholder}
                    onChange={(e) => setDateStampText(e.target.value)}
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setDateStampText(formatFilmDateStamp(new Date()))}
                  >
                    <IconCalendar size={16} aria-hidden />
                    {ui.dateStampToday}
                  </button>
                </div>
              </label>
            </div>
          )}
        </div>

        {/* Export Controls */}
        <div className="panel stack">
          <h2>{ui.exportHeading}</h2>
          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.longEdgeLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {LONG_EDGE_PRESETS.map((px) => (
                <button
                  key={px}
                  type="button"
                  aria-pressed={longEdgePx === px}
                  className={longEdgePx === px ? 'btn primary' : 'btn'}
                  onClick={() => setLongEdgePx(px)}
                >
                  <span dir="ltr">{`${px}${ui.pxUnit}`}</span>
                </button>
              ))}
            </div>
          </div>

          <label>
            {ui.formatLabel}
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
            >
              {EXPORT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {formatLabels[fmt]}
                </option>
              ))}
            </select>
          </label>

          {!isLosslessExport(exportFormat) && (
            <Range
              label={ui.qualityLabel}
              min={MIN_QUALITY_PCT}
              max={MAX_QUALITY_PCT}
              step={1}
              value={qualityPct}
              unit={ui.percentUnit}
              onChange={setQualityPct}
            />
          )}

          {backdropEnabled && backdropTransparent && exportFormat === 'image/jpeg' && (
            <p className="meta" role="status">
              {ui.jpegTransparentNote}
            </p>
          )}

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn primary"
              onClick={handleDownload}
              disabled={!source || isExporting}
            >
              <IconDownload size={18} aria-hidden />
              {isExporting ? ui.renderingLabel : ui.downloadButton}
            </button>
            <button type="button" className="btn" onClick={handleResetAll}>
              <IconRestore size={18} aria-hidden />
              {common.reset}
            </button>
          </div>
          {exportError && <p role="alert">{exportError}</p>}
        </div>
      </div>

      {/* Right column: Sticky Live Preview + Measurements */}
      <div className="stack">
        <div className="panel stack" style={{ position: 'sticky', top: 16 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0 }}>{ui.previewHeading}</h2>
            <span
              className="meta"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <IconShieldCheck size={16} aria-hidden />
              {ui.privacyBadge}
            </span>
          </div>

          <div
            style={{
              ...(backdropEnabled && backdropTransparent && exportFormat !== 'image/jpeg'
                ? CHECKERBOARD_STYLE
                : { background: 'rgba(148, 163, 184, 0.12)' }),
              borderRadius: 14,
              border: '1px solid var(--line, rgba(148,163,184,0.3))',
              padding: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 300,
              overflow: 'hidden',
            }}
          >
            <canvas
              ref={previewCanvasRef}
              aria-label={ui.previewCanvasAria}
              style={{
                maxWidth: '100%',
                maxHeight: '62vh',
                width: 'auto',
                height: 'auto',
                display: 'block',
                borderRadius: backdropEnabled ? 4 : 2,
              }}
            />
          </div>

          {/* Live Readout Stats */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: 10,
            }}
          >
            <div className="stat">
              <span className="meta">{ui.statOutputSize}</span>
              <strong dir="ltr">{`${composition.width} × ${composition.height}`}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statCardRatio}</span>
              <strong dir="ltr">{cardLayout.aspectRatioLabel}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statWindowSize}</span>
              <strong dir="ltr">{`${cardLayout.window.w} × ${cardLayout.window.h}`}</strong>
            </div>
            <div className="stat">
              <span className="meta">{ui.statEstFile}</span>
              <strong dir="ltr">{estFileBytes > 0 ? formatByteSize(estFileBytes) : '—'}</strong>
            </div>
          </div>

          {/* Detailed Geometry Table */}
          <div className="stack" style={{ gap: 8 }}>
            <h3>{ui.geometryHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colMetric}</th>
                    <th>{ui.colValue}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.rowOuterCard}</td>
                    <td dir="ltr">{`${cardLayout.width} × ${cardLayout.height}${ui.pxUnit}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowMargins}</td>
                    <td dir="ltr">
                      {`${cardLayout.topPad} / ${cardLayout.sidePad} / ${cardLayout.bottomPad} / ${cardLayout.sidePad}${ui.pxUnit}`}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowCanvasSize}</td>
                    <td dir="ltr">{`${composition.width} × ${composition.height}${ui.pxUnit}`}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowRotation}</td>
                    <td dir="ltr">
                      {`${composition.rotationDeg}${ui.degUnit} · ${composition.shadowBlur}${ui.pxUnit}`}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowCropRegion}</td>
                    <td dir="ltr">
                      {`(${Math.round(cropPlan.sx)}, ${Math.round(cropPlan.sy)}) · ${Math.round(cropPlan.sw)} × ${Math.round(cropPlan.sh)}${ui.pxUnit}`}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowExportFormat}</td>
                    <td>
                      <code className="output" dir="ltr">
                        {exportFilename}
                      </code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
